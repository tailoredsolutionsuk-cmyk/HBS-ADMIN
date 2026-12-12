import { neon } from '@neondatabase/serverless';
const usesNeon = () => process.env.CRM_DATABASE_PROVIDER === 'neon';

type Row = Record<string,unknown>;
let pending: Promise<void> | undefined;
// The database lease coordinates concurrent serverless instances. A failed batch
// never advances the cursor; repeated reads never overwrite CRM outreach changes.
async function sync() {
  if(!usesNeon() || !process.env.HBS_WEBSITE_SYNC_KEY) return;
  const sql=neon(process.env.HBS_CRM_DATABASE_URL!);
  const lease=crypto.randomUUID();
  const state=await sql`update crm.website_sync_state set lease=${lease},lease_until=now()+interval '5 minutes' where id=true and (lease_until is null or lease_until<now()) and (last_success is null or last_success<now()-interval '60 seconds') returning cursor`;
  if(!state.length) return;
  let cursor=state[0].cursor;
  try {
    for(let batch=0;batch<10;batch++) {
      const response=await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/hbs_crm_export`,{method:'POST',headers:{apikey:process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,'content-type':'application/json'},body:JSON.stringify({p_key:process.env.HBS_WEBSITE_SYNC_KEY,p_after:cursor}),cache:'no-store',signal:AbortSignal.timeout(12000)});
      if(!response.ok) throw new Error(`WEBSITE_SYNC_SOURCE_${response.status}`);
      const data=await response.json() as Record<string,Row[]>;
      const writes=[];
      for(const table of ['leads','page_views','alert_events']) {
        const rows=data[table];
        if(!Array.isArray(rows) || rows.length>500) throw new Error('WEBSITE_SYNC_INVALID_BATCH');
        if(rows.length) writes.push(sql.query(`insert into public."${table}" select * from jsonb_populate_recordset(null::public."${table}",$1::jsonb) on conflict(id) do nothing`,[JSON.stringify(rows)]));
      }
      const lead=data.leads.at(-1),view=data.page_views.at(-1),alert=data.alert_events.at(-1);
      cursor={...cursor,...lead?{lead_at:lead.created_at,lead_id:lead.id}:{},...view?{view_id:view.id}:{},...alert?{alert_at:alert.created_at,alert_id:alert.id}:{}};
      writes.push(sql.query('update crm.website_sync_state set cursor=$1::jsonb,last_success=now(),last_error=null where id=true and lease=$2',[JSON.stringify(cursor),lease]));
      await sql.transaction(writes);
      if(Object.values(data).every(rows=>rows.length<500)) break;
    }
  } catch(error) {
    await sql`update crm.website_sync_state set last_error=${error instanceof Error?error.message:'WEBSITE_SYNC_FAILED'} where id=true and lease=${lease}`;
    throw error;
  } finally {
    await sql`update crm.website_sync_state set lease=null,lease_until=null where id=true and lease=${lease}`;
  }
}
export async function syncWebsiteData() {
  pending ??= sync().finally(()=>{pending=undefined;});
  return pending;
}
export async function websiteSyncHealth() {
  if(!usesNeon() || !process.env.HBS_WEBSITE_SYNC_KEY) return {configured:false,ready:false,lastSuccess:null,error:null};
  const sql=neon(process.env.HBS_CRM_DATABASE_URL!);
  const [state]=await sql`select last_success,last_error from crm.website_sync_state where id=true`;
  return {configured:true,ready:Boolean(state?.last_success&&!state?.last_error),lastSuccess:state?.last_success||null,error:state?.last_error||null};
}

