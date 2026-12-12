-- Read-only export. Run in attzqiigxybufiglhalt's SQL editor, download CSV,
-- and keep the resulting customer-data file outside Git.
select jsonb_build_object(
 'source','attzqiigxybufiglhalt','exported_at',now(),
 'tables',(select jsonb_agg(jsonb_build_object(
   'name',c.relname,'rls',c.relrowsecurity,'force_rls',c.relforcerowsecurity,
   'columns',(select jsonb_agg(jsonb_build_object('name',a.attname,'type',format_type(a.atttypid,a.atttypmod),'default',pg_get_expr(d.adbin,d.adrelid),'identity',a.attidentity,'generated',a.attgenerated,'not_null',a.attnotnull) order by a.attnum)
     from pg_attribute a left join pg_attrdef d on d.adrelid=a.attrelid and d.adnum=a.attnum where a.attrelid=c.oid and a.attnum>0 and not a.attisdropped),
   'rows',(select data::jsonb from xmltable('/table/row' passing query_to_xml(format('select coalesce(jsonb_agg(to_jsonb(r)),''[]''::jsonb)::text as data from public.%I r',c.relname),false,true,'') columns data text path 'data'))
 ) order by c.relname) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r'),
 'enums',(select coalesce(jsonb_agg(to_jsonb(e)),'[]'::jsonb) from (select t.typname as name,array_agg(e.enumlabel order by e.enumsortorder) as labels from pg_type t join pg_enum e on e.enumtypid=t.oid join pg_namespace n on n.oid=t.typnamespace where n.nspname='public' group by t.typname) e),
 'sequences',(select coalesce(jsonb_agg(to_jsonb(s)),'[]'::jsonb) from pg_sequences s where schemaname='public'),
 'constraints',(select coalesce(jsonb_agg(jsonb_build_object('name',co.conname,'table',c.relname,'type',co.contype,'definition',pg_get_constraintdef(co.oid,true))),'[]'::jsonb) from pg_constraint co join pg_class c on c.oid=co.conrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public'),
 'indexes',(select coalesce(jsonb_agg(jsonb_build_object('name',ic.relname,'definition',pg_get_indexdef(i.indexrelid))),'[]'::jsonb) from pg_index i join pg_class c on c.oid=i.indrelid join pg_namespace n on n.oid=c.relnamespace join pg_class ic on ic.oid=i.indexrelid where n.nspname='public' and not exists(select 1 from pg_constraint co where co.conindid=i.indexrelid)),
 'functions',(select coalesce(jsonb_agg(jsonb_build_object('name',p.proname,'definition',pg_get_functiondef(p.oid))),'[]'::jsonb) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind in ('f','p')),
 'triggers',(select coalesce(jsonb_agg(jsonb_build_object('name',t.tgname,'definition',pg_get_triggerdef(t.oid,true))),'[]'::jsonb) from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and not t.tgisinternal),
 'policies',(select coalesce(jsonb_agg(to_jsonb(p)),'[]'::jsonb) from pg_policies p where schemaname='public'),
 'views',(select coalesce(jsonb_agg(jsonb_build_object('name',c.relname,'definition',pg_get_viewdef(c.oid,true),'options',c.reloptions)),'[]'::jsonb) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='v'),
 'identities',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'email',email)),'[]'::jsonb) from auth.users)
) as hbs_snapshot;
