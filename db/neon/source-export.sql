-- Run ONLY on the existing HBS website Supabase project attzqiigxybufiglhalt.
-- Read-only export of new website events. Existing website tables and writes stay intact.
-- Provision the hashed bridge key separately in hbs_private.crm_export_keys.
create schema if not exists hbs_private;
create table if not exists hbs_private.crm_export_keys (id boolean primary key default true check(id), key_hash text not null);
alter table hbs_private.crm_export_keys enable row level security;
revoke all on hbs_private.crm_export_keys from public,anon,authenticated;
create or replace function public.hbs_crm_export(p_key text,p_after jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare result jsonb;
begin
  if not exists(select 1 from hbs_private.crm_export_keys where id and key_hash=encode(sha256(convert_to(p_key,'UTF8')),'hex')) then
    raise exception 'Invalid bridge credential' using errcode='42501';
  end if;
  select jsonb_build_object(
    'leads',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at,r.id) from (
      select * from public.leads where (created_at,id) > (coalesce((p_after->>'lead_at')::timestamptz,'1970-01-01'),coalesce((p_after->>'lead_id')::uuid,'00000000-0000-0000-0000-000000000000')) order by created_at,id limit 500
    ) r),'[]'::jsonb),
    'page_views',coalesce((select jsonb_agg(to_jsonb(r) order by r.id) from (
      select * from public.page_views where id>coalesce((p_after->>'view_id')::bigint,0) order by id limit 500
    ) r),'[]'::jsonb),
    'alert_events',coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at,r.id) from (
      select * from public.alert_events where (created_at,id) > (coalesce((p_after->>'alert_at')::timestamptz,'1970-01-01'),coalesce(p_after->>'alert_id','')) order by created_at,id limit 500
    ) r),'[]'::jsonb)
  ) into result;
  return result;
end $$;
revoke all on function public.hbs_crm_export(text,jsonb) from public;
grant execute on function public.hbs_crm_export(text,jsonb) to anon;
notify pgrst,'reload schema';
