-- Separate nickname, issue description and proposed solution. Earlier submissions remain readable.
begin;
set local lock_timeout='5s';
alter table warehouse_test_auth.public_issue_topics
 add column asked_by text check(length(asked_by) between 1 and 32),
 add column solution text not null default '' check(length(solution)<=800);
alter table warehouse_test_auth.public_issue_replies
 add column answered_by text check(length(answered_by) between 1 and 32);

update warehouse_test_auth.public_issue_topics
 set solution='建议把店铺实际承担的运费单列为物流支出；客户自己付给快递的运费不计入店铺支出。'
 where issue_key='freight-reconciliation';
update warehouse_test_auth.public_issue_topics
 set solution='建议只按箱显示箱号、双数、单价和小计，付款仍按整张采购单记。'
 where issue_key='carton-reconciliation';
update warehouse_test_auth.public_issue_topics
 set body='发货详情的商品行没有显示这批货来自哪家供货商。一张单可能包含多家供货商的商品。',
  solution='按商品行显示实际出库批次对应的供货商，一张单有多家就分别显示。'
 where issue_key='98cae7a3-35a0-4fcd-afd3-7df1c9b16a20' and title='发货单详情没有显示供货商';

create or replace function public.inventory_v3_test_issue_topics()
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',t.issue_key,'title',t.title,'body',t.body,'asked_by',t.asked_by,'solution',t.solution,'time',t.created_at,
  'replies',coalesce(r.replies,'[]'::jsonb)) order by t.created_at desc,t.issue_key),'[]'::jsonb)
 from (select * from warehouse_test_auth.public_issue_topics order by created_at desc, issue_key limit 100) t
 left join lateral (select jsonb_agg(jsonb_build_object('answer',x.answer,'answered_by',x.answered_by,'time',x.created_at) order by x.id) replies
  from (select q.id,q.answer,q.answered_by,q.created_at from warehouse_test_auth.public_issue_replies q
   where q.issue_key=t.issue_key order by q.id desc limit 50) x) r on true;
$$;

create function public.inventory_v3_test_issue_create_named(p_title text,p_body text,p_author text,p_solution text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare title_text text:=btrim(coalesce(p_title,'')); body_text text:=btrim(coalesce(p_body,'')); item_id text; author_text text:=btrim(coalesce(p_author,'')); solution_text text:=btrim(coalesce(p_solution,''));
begin
 if length(title_text) not between 1 and 120 or length(body_text) not between 1 and 800 or length(author_text) not between 1 and 32 or length(solution_text)>800 then return jsonb_build_object('status','invalid'); end if;
 perform pg_advisory_xact_lock(hashtext('shoe-v3-test-issue-new'));
 select issue_key into item_id from warehouse_test_auth.public_issue_topics
  where title=title_text and body=body_text and asked_by=author_text and solution=solution_text and created_at>=clock_timestamp()-interval '1 minute' limit 1;
 if found then return jsonb_build_object('status','saved','id',item_id); end if;
 if (select count(*) from warehouse_test_auth.public_issue_topics where created_at>=clock_timestamp()-interval '10 minutes')>=20
  then return jsonb_build_object('status','rate'); end if;
 insert into warehouse_test_auth.public_issue_topics(title,body,asked_by,solution) values(title_text,body_text,author_text,solution_text) returning issue_key into item_id;
 return jsonb_build_object('status','saved','id',item_id);
end
$$;

create function public.inventory_v3_test_issue_reply_named(p_issue text,p_answer text,p_author text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare answer_text text:=btrim(coalesce(p_answer,'')); author_text text:=btrim(coalesce(p_author,''));
begin
 if length(answer_text) not between 1 and 800 or length(author_text) not between 1 and 32 or length(coalesce(p_issue,'')) not between 1 and 40
   or not exists(select 1 from warehouse_test_auth.public_issue_topics where issue_key=p_issue)
  then return jsonb_build_object('status','invalid'); end if;
 perform pg_advisory_xact_lock(hashtext('shoe-v3-test-issue-reply'),hashtext(p_issue));
 if exists(select 1 from warehouse_test_auth.public_issue_replies
  where issue_key=p_issue and answer=answer_text and answered_by=author_text and created_at>=clock_timestamp()-interval '1 minute')
  then return jsonb_build_object('status','saved'); end if;
 if (select count(*) from (select 1 from warehouse_test_auth.public_issue_replies where issue_key=p_issue
   and created_at>=clock_timestamp()-interval '10 minutes' order by id desc limit 20) r)>=20
  then return jsonb_build_object('status','rate'); end if;
 insert into warehouse_test_auth.public_issue_replies(issue_key,answer,answered_by) values(p_issue,answer_text,author_text);
 return jsonb_build_object('status','saved');
end
$$;
revoke all on function public.inventory_v3_test_issue_create_named(text,text,text,text),public.inventory_v3_test_issue_reply_named(text,text,text) from public,anon,authenticated;
grant execute on function public.inventory_v3_test_issue_create_named(text,text,text,text),public.inventory_v3_test_issue_reply_named(text,text,text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
