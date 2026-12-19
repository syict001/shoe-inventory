
begin;
create table warehouse_test_auth.shipment_evidence (
 sale_id text primary key check(length(sale_id) between 1 and 120),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 logistics_note text not null check(length(logistics_note)<=500),
 photo_jpeg bytea check(octet_length(photo_jpeg) between 4 and 240000),
 check(length(logistics_note)>0 or photo_jpeg is not null)
);
alter table warehouse_test_auth.shipment_evidence enable row level security;
revoke all on warehouse_test_auth.shipment_evidence from public,anon,authenticated;

create function public.inventory_v3_warehouse_test_ship_evidence(
 p_sale text,p_revision integer,p_note text,p_photo_base64 text
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare note text:=btrim(coalesce(p_note,'')); photo bytea; result jsonb;
begin
 -- Keep this lock until the shipment and evidence both commit.
 perform 1 from warehouse_test_auth.accounts where actor_id=auth.uid() for share;
 if not public.inventory_v3_warehouse_test_session() then
  raise exception using errcode='42501',message='active test warehouse login required';
 end if;
 if length(note)>500 then return jsonb_build_object('status','note_too_long'); end if;
 if nullif(p_photo_base64,'') is not null then
  if length(p_photo_base64)>320000 or p_photo_base64 !~ '^[A-Za-z0-9+/]+={0,2}$' then
   return jsonb_build_object('status','invalid_photo');
  end if;
  begin photo:=decode(p_photo_base64,'base64');
  exception when invalid_parameter_value or data_exception then
   return jsonb_build_object('status','invalid_photo');
  end;
  if octet_length(photo) not between 4 and 240000
    or substring(photo from 1 for 3)<>decode('ffd8ff','hex')
    or substring(photo from octet_length(photo)-1 for 2)<>decode('ffd9','hex') then
   return jsonb_build_object('status','invalid_photo');
  end if;
 end if;
 result:=public.inventory_v3_warehouse_test_ship(p_sale,p_revision);
 if result->>'status'='saved' and (length(note)>0 or photo is not null) then
  insert into warehouse_test_auth.shipment_evidence(sale_id,created_by,logistics_note,photo_jpeg)
   values(p_sale,auth.uid(),note,photo);
 end if;
 return result;
end
$$;

create function public.inventory_v3_warehouse_test_evidence(p_sale text)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare current_actor uuid:=auth.uid();
begin
 if not public.inventory_v3_warehouse_test_session() and not exists (
   select 1 from warehouse_test_auth.owners o join auth.sessions s on s.user_id=o.id
   where o.id=current_actor and s.id::text=auth.jwt()->>'session_id'
 ) then raise exception using errcode='42501',message='test evidence access denied';
 end if;
 return (select jsonb_build_object('note',e.logistics_note,'photo',replace(encode(e.photo_jpeg,'base64'),chr(10),''))
  from warehouse_test_auth.shipment_evidence e where e.sale_id=p_sale);
end
$$;
revoke all on function public.inventory_v3_warehouse_test_ship_evidence(text,integer,text,text),
 public.inventory_v3_warehouse_test_evidence(text) from public,anon,authenticated;
grant execute on function public.inventory_v3_warehouse_test_ship_evidence(text,integer,text,text),
 public.inventory_v3_warehouse_test_evidence(text) to authenticated;
notify pgrst,'reload schema';
commit;
