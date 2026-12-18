import {tables,edges} from './format.mjs';

// Staging DDL generator. Do not expose either private schema through the Data API.
// External callers can only use the two scoped, security-invoker RPCs.
export function schemaSQL(environment){
 if(!['test','prod'].includes(environment))throw Error('unknown environment');
 const schema=environment==='test'?'shoe_test':'shoe_prod';
 const prefix=schema+'.';
 const rpc='inventory_v3_secure_'+environment+'_';
 // Only trusted app_metadata can grant the separate test environment.
 const claim = "coalesce(((select auth.jwt())->'app_metadata'->>'inventory_env'),'prod')='"+environment+"'";
 const member = environment==='test' ? " and exists(select 1 from shoe_test.access where user_id=(select auth.uid()))" : "";
 const scopeCheck = environment==='test' ? "(" + claim + " or coalesce(((select auth.jwt())->'app_metadata'->>'inventory_env'),'prod')='prod')" + member : claim;
 const membership = environment==='test' ? `create table shoe_test.access (
  user_id uuid primary key references auth.users(id) on delete cascade
 );
 alter table shoe_test.access enable row level security;
 revoke all on shoe_test.access from public,anon,authenticated;
 grant select on shoe_test.access to authenticated;
 create policy see_own_membership on shoe_test.access for select to authenticated using (user_id=(select auth.uid()));` : "";
 const permitted="owner_id=(select auth.uid()) and not coalesce(((select auth.jwt())->>'is_anonymous')='true',false) and ("+scopeCheck+")";
 const bodyCheck="body ~ '^[A-Za-z0-9+/]{16}[.][A-Za-z0-9+/]+=*$'";
 const storage=tables.map(t=>{
  const links=Object.keys(edges[t]??{}).map(k=>k+' text');
  return 'create table '+prefix+t+' (owner_id uuid not null references '+prefix+'head(owner_id) on delete cascade, id text not null check(length(id) between 1 and 256), body text not null check('+bodyCheck+'), '+(links.length?links.join(',')+', ':'')+'primary key(owner_id,id));';
 }).join('\n');
 const links=tables.flatMap(t=>Object.entries(edges[t]??{}).map(([col,link])=>'alter table '+prefix+t+' add foreign key(owner_id,'+col+') references '+prefix+link+'(owner_id,id) deferrable initially deferred;\ncreate index on '+prefix+t+'(owner_id,'+col+');')).join('\n');
 const grants=['head',...tables].map(t=>`
 alter table ${prefix}${t} enable row level security;
 revoke all on ${prefix}${t} from public, anon, authenticated;
 grant select, insert, update, delete on ${prefix}${t} to authenticated;
 create policy owner_only on ${prefix}${t} for all to authenticated using (${permitted}) with check (${permitted});`).join('\n');
 const reading=tables.map(t=>{
  const ls=Object.keys(edges[t]??{}).map(k=>"'"+k+"',"+k);
  const json=ls.length?'jsonb_build_object('+ls.join(',')+')':"'{}'::jsonb";
  return ` select result || jsonb_build_object('${t}',coalesce(jsonb_agg(jsonb_build_object('id',id,'body',body,'links',${json})),'[]'::jsonb)) into result from ${prefix}${t} where owner_id=account;`;
 }).join('\n');
 const deletions=tables.slice().reverse().map(t=>'delete from '+prefix+t+' where owner_id=account;').join('\n');
 const writing=tables.map(t=>{
   const refs=Object.keys(edges[t]??{});
   return ` insert into ${prefix}${t}(owner_id,id,body${refs.length?','+refs.join(','):''})
   select account,r->>'id',r->>'body'${refs.map(k=>",r->'links'->>'"+k+"'").join('')} from jsonb_array_elements(p_payload->'rows'->'${t}') q(r);`;
 }).join('\n');
 const checks=tables.map(t=>"jsonb_typeof(p_payload->'rows'->'"+t+"') is distinct from 'array'").join(' or ');
 const identity="if account is null or coalesce((auth.jwt()->>'is_anonymous')='true',false) or not ("+scopeCheck+") then raise exception 'account is not allowed in this environment' using errcode='42501'; end if;";
 return `begin;
 create schema ${schema};
 revoke all on schema ${schema} from public,anon,authenticated;
 grant usage on schema ${schema} to authenticated;
 ${membership}
 create table ${schema}.head (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  revision integer not null check(revision>=1),
  write_id uuid not null,
  salt text not null check(salt ~ '^[A-Za-z0-9+/]{22}==$'),
  manifest text not null check(manifest ~ '^[A-Za-z0-9+/]{16}[.][A-Za-z0-9+/]+=*$')
 );
 ${storage}
 ${links}
 ${grants}
 create function public.${rpc}load(p_revision integer default null) returns jsonb
 language plpgsql security invoker set search_path=pg_catalog,${schema} as $body$
 declare account uuid:=auth.uid(); h ${schema}.head%rowtype; result jsonb:='{}'::jsonb;
 begin
  ${identity}
  select * into h from ${schema}.head where owner_id=account for share;
  if not found then return null; end if;
  if h.revision=p_revision then return jsonb_build_object('same',true,'revision',h.revision); end if;
  ${reading}
  return jsonb_build_object('revision',h.revision,'write_id',h.write_id,'payload',jsonb_build_object('version',1,'salt',h.salt,'manifest',h.manifest,'rows',result));
 end;
 $body$;
 revoke all on function public.${rpc}load(integer) from public,anon,authenticated;
 grant execute on function public.${rpc}load(integer) to authenticated;

 create function public.${rpc}save(p_expected integer,p_write_id uuid,p_payload jsonb) returns jsonb
 language plpgsql security invoker set search_path=pg_catalog,${schema} as $body$
 declare account uuid:=auth.uid(); h ${schema}.head%rowtype; inserted integer;
 begin
  ${identity}
  if p_expected is null or p_expected<0 or p_expected>=2147483647 or p_write_id is null
   or p_payload is null or octet_length(p_payload::text)>16777216
   or p_payload->>'version' is distinct from '1' or jsonb_typeof(p_payload->'rows') is distinct from 'object'
   or not (p_payload ?& array['salt','manifest']) or ${checks}
   then raise exception 'invalid encrypted payload' using errcode='22023'; end if;
  if p_expected=0 then
   insert into ${schema}.head(owner_id,revision,write_id,salt,manifest)
   values(account,1,p_write_id,p_payload->>'salt',p_payload->>'manifest') on conflict(owner_id) do nothing;
   get diagnostics inserted=row_count;
  else inserted=0; end if;
  select * into h from ${schema}.head where owner_id=account for update;
  if inserted=0 then
   if found and h.write_id=p_write_id then return jsonb_build_object('status','saved','revision',h.revision); end if;
   if not found or h.revision<>p_expected then return jsonb_build_object('status','conflict'); end if;
   if h.salt is distinct from (p_payload->>'salt') then raise exception 'data key rotation not supported' using errcode='22023'; end if;
   update ${schema}.head set revision=p_expected+1,write_id=p_write_id,manifest=p_payload->>'manifest' where owner_id=account;
   ${deletions}
  end if;
  ${writing}
  return jsonb_build_object('status','saved','revision',p_expected+1);
 end;
 $body$;
 revoke all on function public.${rpc}save(integer,uuid,jsonb) from public,anon,authenticated;
 grant execute on function public.${rpc}save(integer,uuid,jsonb) to authenticated;
 commit;`;
}
