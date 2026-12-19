-- Public feedback on the two test issue descriptions only. Never stores account or ledger data.
begin;
create table warehouse_test_auth.public_issue_replies (
 id bigint generated always as identity primary key,
 issue_key text not null check (issue_key in ('freight-reconciliation','carton-reconciliation')),
 answer text not null check (length(answer) between 1 and 800),
 created_at timestamptz not null default clock_timestamp()
);
alter table warehouse_test_auth.public_issue_replies enable row level security;
revoke all on warehouse_test_auth.public_issue_replies from public,anon,authenticated;
create index public_issue_replies_by_issue on warehouse_test_auth.public_issue_replies(issue_key,id desc);

create function public.inventory_v3_test_issue_replies()
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(jsonb_build_object('issue',r.issue_key,'answer',r.answer,'time',r.created_at)
   order by r.id desc),'[]'::jsonb)
 from (select * from warehouse_test_auth.public_issue_replies order by id desc limit 100) r;
$$;

create function public.inventory_v3_test_issue_reply(p_issue text,p_answer text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare answer_text text:=btrim(coalesce(p_answer,''));
begin
 if p_issue is null or p_issue not in ('freight-reconciliation','carton-reconciliation') or length(answer_text) not between 1 and 800 then
  return jsonb_build_object('status','invalid');
 end if;
 -- Serialize a simple shared throttle. Public visitors cannot change/delete prior replies.
 perform pg_advisory_xact_lock(hashtext('shoe-v3-test-issue-reply'),hashtext(p_issue));
 if exists(select 1 from warehouse_test_auth.public_issue_replies
   where issue_key=p_issue and answer=answer_text and created_at>=clock_timestamp()-interval '1 minute') then
  return jsonb_build_object('status','saved');
 end if;
 if (select count(*) from (select 1 from warehouse_test_auth.public_issue_replies
  where issue_key=p_issue and created_at>=clock_timestamp()-interval '10 minutes' order by id desc limit 20) recent)>=20 then
  return jsonb_build_object('status','rate');
 end if;
 insert into warehouse_test_auth.public_issue_replies(issue_key,answer) values(p_issue,answer_text);
 return jsonb_build_object('status','saved');
end
$$;

revoke all on function public.inventory_v3_test_issue_replies(),public.inventory_v3_test_issue_reply(text,text) from public,anon,authenticated;
grant execute on function public.inventory_v3_test_issue_replies(),public.inventory_v3_test_issue_reply(text,text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
