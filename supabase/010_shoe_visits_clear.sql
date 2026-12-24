-- 访问一览：开发者账号可以清空记录。只多一个删除功能，不改表和现有数据；判断是谁的办法和查看时一样。
create function inventory_v3_visits_private.clear_opens() returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); n integer;
begin
 if u is null or not exists(select 1 from inventory_v3_visits_private.owner_binding b where b.id=1 and b.owner_id=u) then return jsonb_build_object('status','locked'); end if;
 delete from inventory_v3_visits_private.open_events where opened_at<=pg_catalog.clock_timestamp();
 get diagnostics n=row_count;
 return jsonb_build_object('status','ok','deleted',n);
end $$;
create function public.inventory_v3_visit_clear() returns jsonb language sql set search_path='' as $$ select inventory_v3_visits_private.clear_opens() $$;
revoke all on function inventory_v3_visits_private.clear_opens(),public.inventory_v3_visit_clear() from public,anon,authenticated;
grant execute on function inventory_v3_visits_private.clear_opens(),public.inventory_v3_visit_clear() to authenticated;
