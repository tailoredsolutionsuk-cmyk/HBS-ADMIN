import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { neon } from '@neondatabase/serverless';

const input = process.argv[2];
const mode = process.argv[3] || 'plan';
if (!input) throw new Error('Pass the private source CSV path. Never commit the CSV.');
const snapshot = JSON.parse(parse(readFileSync(input, 'utf8'), { columns: true })[0].hbs_snapshot);
if (snapshot.source !== 'attzqiigxybufiglhalt') throw new Error('Unexpected source database');
if (!snapshot.tables?.length || snapshot.tables.some(t=>!Array.isArray(t.rows))) throw new Error('Snapshot is missing table records; export was left unused.');
const qi = (s) => '"' + s.replaceAll('"', '""') + '"';
const literal = (s) => "'" + s.replaceAll("'", "''") + "'";
const statements = [
  `create schema if not exists auth`,
  `do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$`,
  `do $$ begin create role anon nologin; exception when duplicate_object then null; end $$`,
  `do $$ begin create role service_role nologin; exception when duplicate_object then null; end $$`,
  `create table if not exists auth.users(id uuid primary key, email text)`,
  `comment on table auth.users is 'Identity references only. Passwords, sessions and sign-in remain in the original Supabase Auth project.'`,
  `create or replace function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$`,
  `create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt()->>'sub','')::uuid $$`,
  `create or replace function auth.role() returns text language sql stable as $$ select auth.jwt()->>'role' $$`,
  `grant usage on schema auth to authenticated`,
  `grant execute on function auth.jwt(),auth.uid(),auth.role() to authenticated`,
];
for (const e of snapshot.enums) statements.push(`create type public.${qi(e.name)} as enum (${e.labels.map(literal).join(',')})`);
const identitySequences = new Set(snapshot.tables.flatMap(t=>t.columns.filter(c=>c.identity).map(c=>`${t.name}_${c.name}_seq`)));
for (const s of snapshot.sequences.filter(s=>!identitySequences.has(s.sequencename))) {
  const max = Number.isSafeInteger(s.max_value) ? s.max_value : '9223372036854775807';
  const min = Number.isSafeInteger(s.min_value) ? s.min_value : '-9223372036854775808';
  statements.push(`create sequence public.${qi(s.sequencename)} as ${s.data_type} increment ${s.increment_by} minvalue ${min} maxvalue ${max} start ${s.start_value} cache ${s.cache_size} ${s.cycle ? 'cycle' : 'no cycle'}`);
}
for (const table of snapshot.tables) {
  const columns = table.columns.map(c => `${qi(c.name)} ${c.type}${c.generated ? ` generated always as (${c.default}) stored` : c.identity ? ` generated ${c.identity === 'a' ? 'always' : 'by default'} as identity` : c.default ? ` default ${c.default}` : ''}${c.not_null ? ' not null' : ''}`);
  statements.push(`create table public.${qi(table.name)} (${columns.join(',')})`);
}
const after = [];
for (const c of [...snapshot.constraints].sort((a,b)=>Number(a.type==='f')-Number(b.type==='f'))) after.push(`alter table public.${qi(c.table)} add constraint ${qi(c.name)} ${c.definition}`);
for (const i of snapshot.indexes) after.push(i.definition);
const portableFunctions=snapshot.functions.filter(f => !['rls_auto_enable','hbs_crm_export'].includes(f.name));
for (const f of portableFunctions) after.push(f.definition);
// This website-only trigger sends a Make notification. It stays on the source
// website database; copying it into a preview would duplicate external sends.
for (const trigger of snapshot.triggers.filter(t=>t.name!=='mechanic_bookings_to_make')) after.push(trigger.definition);
for (const table of snapshot.tables) {
  if (table.rls) after.push(`alter table public.${qi(table.name)} enable row level security`);
  if (table.force_rls) after.push(`alter table public.${qi(table.name)} force row level security`);
}
for (const p of snapshot.policies) after.push(`create policy ${qi(p.policyname)} on public.${qi(p.tablename)} as ${p.permissive} for ${p.cmd} to ${p.roles.map(r => r === 'public' ? 'public' : qi(r)).join(',')}${p.qual ? ` using (${p.qual})` : ''}${p.with_check ? ` with check (${p.with_check})` : ''}`);
after.push(`grant usage on schema public to authenticated`, `grant select,insert,update,delete on all tables in schema public to authenticated`, `grant usage,select on all sequences in schema public to authenticated`, `grant authenticated to current_user with inherit false`);
after.push(`create schema if not exists crm`, `create table if not exists crm.website_sync_state(id boolean primary key default true check(id),cursor jsonb not null default '{}',lease uuid,lease_until timestamptz,last_success timestamptz,last_error text)`, `insert into crm.website_sync_state(id) values(true) on conflict do nothing`, `alter sequence public.page_views_id_seq increment -1 minvalue -2147483648 maxvalue -1 start -1 restart -1`);
mkdirSync('db/neon', { recursive: true });
writeFileSync('db/neon/schema.sql', '-- HBS Admin schema snapshot; no customer records or credentials. Auth remains in Supabase.\n' + [...statements, ...after].join(';\n') + ';\n');
const manifest = { source: snapshot.source, exportedAt: snapshot.exported_at, tables: snapshot.tables.map(t => ({ name: t.name, rows: t.rows.length, rls: t.rls })), functions: portableFunctions.map(f=>f.name), identities: snapshot.identities.length };
writeFileSync('db/neon/migration-manifest.json', JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({ tables: snapshot.tables.length, rows: snapshot.tables.reduce((sum,t)=>sum+t.rows.length,0), functions: manifest.functions.length, identities: snapshot.identities.length, mode }));
if (mode === 'plan') process.exit(0);
if (!['restore','verify'].includes(mode)) throw new Error('Unknown mode');
const url = process.env.HBS_CRM_DATABASE_URL;
if (!url) throw new Error('HBS_CRM_DATABASE_URL is required');
if (!process.env.NEON_EXPECTED_HOST || new URL(url).hostname !== process.env.NEON_EXPECTED_HOST) throw new Error('Destination must match NEON_EXPECTED_HOST');
const direct = new URL(url); direct.hostname = direct.hostname.replace('-pooler.', '.');
const sql = neon(direct.toString());
if (mode === 'restore') {
  const existing = await sql`select tablename from pg_tables where schemaname='public'`;
  if (existing.length) throw new Error('Destination public schema must be empty; existing data was left unchanged.');
  const identity = sql.query(`insert into auth.users(id,email) select id,email from jsonb_to_recordset($1::jsonb) as x(id uuid,email text)`, [JSON.stringify(snapshot.identities)]);
  const inserts = snapshot.tables.filter(t=>t.rows.length).map(t=>{
    const cols = t.columns.filter(c=>!c.generated).map(c=>qi(c.name)).join(',');
    return sql.query(`insert into public.${qi(t.name)}(${cols}) overriding system value select ${cols} from jsonb_populate_recordset(null::public.${qi(t.name)},$1::jsonb)`, [JSON.stringify(t.rows)]);
  });
  const sequences = snapshot.sequences.filter(s=>s.last_value!==null).map(s=>sql.query(`select setval($1::regclass,$2,true)`,[`public.${qi(s.sequencename)}`,s.last_value]));
  await sql.transaction([...statements.map(s=>sql.query(s,[])),identity,...inserts,...sequences,...after.map(s=>sql.query(s,[]))]);
  console.log('Restored schema, records, RLS, constraints, functions and triggers in one transaction.');
}
const differences=[];
const canonical = value => JSON.stringify(value, (_key,item) => item && typeof item==='object' && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b))) : item);
for (const t of snapshot.tables) {
  const rows = await sql.query(`select to_jsonb(t) as record from public.${qi(t.name)} t`,[]);
  const normalise = row => Object.fromEntries(t.columns.filter(c=>!c.generated).map(c=>{
    let value=row[c.name];
    if(value!==null && /timestamp/.test(c.type)) value=new Date(value).toISOString();
    return [c.name,value];
  }));
  const expected=t.rows.map(r=>canonical(normalise(r))).sort();
  const actual=rows.map(r=>canonical(normalise(r.record))).sort();
  if (canonical(expected)!==canonical(actual)) differences.push({table:t.name,expected:t.rows.length,actual:rows.length,contentMatches:false});
}
if(differences.length) throw new Error(JSON.stringify(differences));
console.log(`All ${snapshot.tables.length} tables match the source snapshot in row count and complete stored record contents (generated columns are recalculated).`);
