import { neon } from '@neondatabase/serverless';
import { compileRequest, databaseResponse } from './neon-query.ts';
import manifest from '../../db/neon/migration-manifest.json' with { type: 'json' };

export type Identity = { sub: string; email?: string; [key: string]: unknown };
export async function syncNeonIdentity(user: {id:string;email?:string}) {
  if(process.env.CRM_DATABASE_PROVIDER!=='neon') return;
  const sql=neon(process.env.HBS_CRM_DATABASE_URL!);
  await sql`insert into auth.users(id,email) values(${user.id}::uuid,${user.email || null}) on conflict(id) do update set email=excluded.email`;
}
type Context = { service: true } | { service: false; identity: () => Promise<Identity> };
const tables = new Set(manifest.tables.map(t=>t.name));
const functions = new Set(['convert_lead_to_client','builder_rate_limit','builder_claim_job','builder_count_view','client_portal_rate_limit','onboarding_mutate','record_client_portal_login','crm_outreach_dashboard']);

export function createNeonTransport(context: Context): typeof fetch {
  return async (input, init) => {
    const url = new URL(typeof input==='string' ? input : input instanceof URL ? input.toString() : input.url);
    if (url.origin !== 'https://hbs-neon.internal') throw new Error('Unexpected database transport origin');
    try {
      const connection = process.env.HBS_CRM_DATABASE_URL;
      if (!connection) throw new Error('NEON_DATABASE_NOT_CONFIGURED');
      const method = init?.method || 'GET';
      const headers = new Headers(init?.headers);
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      const plan = compileRequest(url,method,headers,body,tables,functions);
      const sql = neon(connection);
      const identity = context.service ? null : await context.identity();
      if (identity && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identity.sub)) throw new Error('AUTH_REQUIRED');
      if (!context.service && plan.scalar && url.pathname.split('/').at(-1)!=='convert_lead_to_client') throw new Error('SERVICE_ACCESS_REQUIRED');
      const claims = identity ? { ...identity, role:'authenticated' } : { role:'service_role' };
      const queries = [];
      if (identity) queries.push(sql.query('insert into auth.users(id,email) values($1::uuid,$2) on conflict(id) do update set email=excluded.email',[identity.sub,typeof identity.email==='string'?identity.email:null]));
      queries.push(sql.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(claims)]));
      if (identity) queries.push(sql.query("select set_config('role','authenticated',true)",[]));
      if (plan.count && method!=='HEAD') queries.push(sql.query(plan.count.text,plan.count.values));
      // Let Postgres encode rows exactly as JSON APIs do: SQL DATE stays
      // YYYY-MM-DD and numeric values retain their JSON types. Driver Date
      // conversion otherwise turns dates into timestamps and breaks CRM forms.
      queries.push(sql.query(`with response as (${plan.statement.text}) select to_jsonb(response) as record from response`,plan.statement.values));
      const result = await sql.transaction(queries);
      const rows = (result.at(-1) as {record:Record<string,unknown>}[]).map(row=>row.record);
      const count = method==='HEAD' ? Number(rows[0]?.count || 0) : plan.count ? Number((result.at(-2) as {count:number}[])[0]?.count || 0) : undefined;
      return databaseResponse(plan,method==='HEAD'?[]:rows,count);
    } catch (error) {
      const err = error as {code?:string;message?:string;detail?:string};
      // Return database errors using the existing PostgREST contract. Do not log credentials or payloads.
      return Response.json({code:err.code || 'NEON_QUERY_FAILED',message:err.message || 'Database request failed',details:err.detail || null,hint:null},{status:err.code==='42501'?403:400});
    }
  };
}


