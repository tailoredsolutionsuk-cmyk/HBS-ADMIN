import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { PostgrestClient } from '@supabase/postgrest-js';
import { createNeonTransport } from '../lib/database/neon-transport.ts';

// Intentionally restricted to the disposable migration branch, never production.
const connection=process.env.HBS_CRM_DATABASE_URL;
if(!connection || new URL(connection).hostname!=='ep-misty-water-bj1mgw0l-pooler.c-3.eu-west-2.aws.neon.tech') throw new Error('Migration branch connection required');
const sql=neon(connection);
const db=new PostgrestClient('https://hbs-neon.internal/rest/v1',{fetch:createNeonTransport({service:true})});
function check(result: {error:unknown}) { assert.equal(result.error,null,JSON.stringify(result.error)); }
const [owner]=await sql`select u.user_id,u.role,a.email from public.admin_users u join auth.users a on a.id=u.user_id limit 1`;
assert.ok(owner);
const admin=new PostgrestClient('https://hbs-neon.internal/rest/v1',{fetch:createNeonTransport({service:false,identity:async()=>({sub:owner.user_id,email:owner.email})})});
const outsider=new PostgrestClient('https://hbs-neon.internal/rest/v1',{fetch:createNeonTransport({service:false,identity:async()=>({sub:'00000000-0000-4000-8000-000000000001',email:'neon-isolation@example.invalid'})})});
const taskId=`neon-verification-${randomUUID()}`;
const leadId=randomUUID();
try {
  const clients=await admin.from('clients').select('id,business_name',{count:'exact'}).order('business_name').limit(20); check(clients);
  assert.equal(clients.count,6); assert.equal(clients.data?.length,6);
  const denied=await outsider.from('clients').select('id'); check(denied); assert.deepEqual(denied.data,[]);
  const forbidden=await outsider.from('checklist_items').insert({id:taskId,title:'Must be denied'}).select('id');
  assert.ok(forbidden.error); assert.equal(forbidden.error.code,'42501');
  const created=await admin.from('checklist_items').insert({id:taskId,client_id:clients.data![0].id,title:'Neon preview verification',due_date:'2026-12-12'}).select('id,title,status,done,due_date').single(); check(created);
  assert.equal(created.data?.due_date,'2026-12-12');
  assert.equal(created.data?.status,'todo'); assert.equal(created.data?.done,false);
  const completed=await admin.from('checklist_items').update({done:true,status:'done'}).eq('id',taskId).select('done,status').single(); check(completed); assert.equal(completed.data?.done,true);
  const head=await admin.from('checklist_items').select('id',{count:'exact',head:true}).eq('id',taskId); check(head); assert.equal(head.count,1);
  const maybe=await admin.from('checklist_items').select('id').eq('id',`${taskId}-absent`).maybeSingle(); check(maybe); assert.equal(maybe.data,null);
  const upsert=await db.from('checklist_items').upsert({id:taskId,title:'Neon verification updated'},{onConflict:'id'}).select('id,title').single(); check(upsert);
  const searched=await admin.from('checklist_items').select('id').or(`id.eq.${taskId},title.eq.Never matching title`); check(searched); assert.equal(searched.data?.length,1);
  const lead=await admin.from('leads').insert({id:leadId,name:'Neon test',email:'neon-test@example.invalid',phone:'00000000000',business_name:'Neon migration verification',help_needed:'Verification only'}).select('id').single(); check(lead);
  const filtered=await admin.from('leads').select('id').in('id',[leadId]).not('email','is',null).range(0,9); check(filtered); assert.equal(filtered.data?.length,1);
  const limit=await db.rpc('builder_rate_limit',{p_key:taskId,p_limit:5,p_seconds:60}); check(limit); assert.equal(limit.data,true);
  const dashboard=await db.rpc('crm_outreach_dashboard',{}); check(dashboard); assert.equal(typeof dashboard.data,'object');
  const jobs=await db.rpc('builder_claim_job',{p_token:randomUUID(),p_owner:owner.user_id}); check(jobs); assert.deepEqual(jobs.data,[]);
  const clientMembership=await sql`select user_id,email,client_id from public.client_portal_users where disabled=false limit 1`;
  if(clientMembership.length) {
    const user=clientMembership[0];
    const portal=new PostgrestClient('https://hbs-neon.internal/rest/v1',{fetch:createNeonTransport({service:false,identity:async()=>({sub:user.user_id,email:user.email})})});
    const scoped=await portal.from('clients').select('id'); check(scoped); assert.deepEqual(scoped.data?.map(r=>r.id),[user.client_id]);
    const otherTasks=await portal.from('checklist_items').select('id,client_id'); check(otherTasks); assert.ok(otherTasks.data?.every(r=>r.client_id===user.client_id));
  }
  console.log('Verified: admin reads, outsider RLS denial, client isolation, task create/update/count/upsert, lead create/filter, RPCs and default values.');
} finally {
  for(const [table,id] of [['checklist_items',taskId],['leads',leadId],['builder_limits',taskId]]) {
    const key=table==='builder_limits'?'key':'id';
    const result=await db.from(table).delete().eq(key,id); check(result);
  }
  await sql`delete from auth.users where id='00000000-0000-4000-8000-000000000001' and email='neon-isolation@example.invalid'`;
}
