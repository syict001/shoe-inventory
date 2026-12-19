-- Extend the public test discussion board without changing existing replies.
begin;
set local lock_timeout='5s';
create table warehouse_test_auth.public_issue_topics (
 issue_key text primary key default gen_random_uuid()::text,
 title text not null check(length(title) between 1 and 120),
 body text not null default '' check(length(body)<=800),
 created_at timestamptz not null default clock_timestamp()
);
alter table warehouse_test_auth.public_issue_topics enable row level security;
revoke all on warehouse_test_auth.public_issue_topics from public,anon,authenticated;
insert into warehouse_test_auth.public_issue_topics(issue_key,title,body) values
 ('freight-reconciliation','发货运费怎么对账？','现在只记在发货单，不自动进对账。待确认：店铺承担的运费是否单列为支出；客户自己承担的运费不扣店铺利润。'),
 ('carton-reconciliation','要不要按箱对账？','已经可以按箱查库存。待确认：是否还需要在采购单按箱核对双数、单价和小计；付款目前仍按整张采购单记。');
alter table warehouse_test_auth.public_issue_replies
 drop constraint public_issue_replies_issue_key_check,
 add foreign key (issue_key) references warehouse_test_auth.public_issue_topics(issue_key);

create function public.inventory_v3_test_issue_topics()
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',t.issue_key,'title',t.title,'body',t.body,
  'replies',coalesce(r.replies,'[]'::jsonb)) order by t.created_at desc,t.issue_key),'[]'::jsonb)
 from (select * from warehouse_test_auth.public_issue_topics order by created_at desc, issue_key limit 100) t
 left join lateral (select jsonb_agg(jsonb_build_object('answer',x.answer,'time',x.created_at) order by x.id) replies
  from (select q.id,q.answer,q.created_at from warehouse_test_auth.public_issue_replies q
   where q.issue_key=t.issue_key order by q.id desc limit 50) x) r on true;
$$;

create function public.inventory_v3_test_issue_create(p_title text,p_body text default '')
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare title_text text:=btrim(coalesce(p_title,'')); body_text text:=btrim(coalesce(p_body,'')); item_id text;
begin
 if length(title_text) not between 1 and 120 or length(body_text)>800 then return jsonb_build_object('status','invalid'); end if;
 perform pg_advisory_xact_lock(hashtext('shoe-v3-test-issue-new'));
 select issue_key into item_id from warehouse_test_auth.public_issue_topics
  where title=title_text and body=body_text and created_at>=clock_timestamp()-interval '1 minute' limit 1;
 if found then return jsonb_build_object('status','saved','id',item_id); end if;
 if (select count(*) from warehouse_test_auth.public_issue_topics where created_at>=clock_timestamp()-interval '10 minutes')>=20
  then return jsonb_build_object('status','rate'); end if;
 insert into warehouse_test_auth.public_issue_topics(title,body) values(title_text,body_text) returning issue_key into item_id;
 return jsonb_build_object('status','saved','id',item_id);
end
$$;

create or replace function public.inventory_v3_test_issue_reply(p_issue text,p_answer text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare answer_text text:=btrim(coalesce(p_answer,''));
begin
 if length(answer_text) not between 1 and 800 or length(coalesce(p_issue,'')) not between 1 and 40
   or not exists(select 1 from warehouse_test_auth.public_issue_topics where issue_key=p_issue)
  then return jsonb_build_object('status','invalid'); end if;
 perform pg_advisory_xact_lock(hashtext('shoe-v3-test-issue-reply'),hashtext(p_issue));
 if exists(select 1 from warehouse_test_auth.public_issue_replies
  where issue_key=p_issue and answer=answer_text and created_at>=clock_timestamp()-interval '1 minute')
  then return jsonb_build_object('status','saved'); end if;
 if (select count(*) from (select 1 from warehouse_test_auth.public_issue_replies where issue_key=p_issue
   and created_at>=clock_timestamp()-interval '10 minutes' order by id desc limit 20) r)>=20
  then return jsonb_build_object('status','rate'); end if;
 insert into warehouse_test_auth.public_issue_replies(issue_key,answer) values(p_issue,answer_text);
 return jsonb_build_object('status','saved');
end
$$;
revoke all on function public.inventory_v3_test_issue_topics(),public.inventory_v3_test_issue_create(text,text) from public,anon,authenticated;
grant execute on function public.inventory_v3_test_issue_topics(),public.inventory_v3_test_issue_create(text,text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
