import test from 'node:test';
import assert from 'node:assert/strict';
import { compileRequest, databaseResponse, splitList } from '../lib/database/neon-query.ts';
const tables = new Set(['leads','clients','checklist_items']);
const rpc = new Set(['convert_lead_to_client']);
function compile(query = '', method = 'GET', body?: unknown, headers: Record<string,string> = {}) {
  return compileRequest(new URL(`https://hbs-neon.internal/rest/v1/leads?${query}`),method,new Headers(headers),body,tables,rpc);
}
test('filters bind values and identifiers reject SQL injection',()=>{
  const hostile = "Robert'); drop table clients; --";
  const plan = compile(`name=eq.${encodeURIComponent(hostile)}&order=created_at.desc&limit=20`);
  assert.equal(plan.statement.values[0],hostile);
  assert.ok(!plan.statement.text.includes(hostile));
  assert.throws(()=>compile('select=id;drop table clients'));
  assert.throws(()=>compile('order=id.desc;drop'));
  assert.throws(()=>compile('id=unsupported.1'));
  assert.throws(()=>compileRequest(new URL('https://hbs-neon.internal/rest/v1/pg_roles'),'GET',new Headers(),undefined,tables,rpc));
});
test('quoted lists and nested boolean groups remain intact',()=>{
  assert.deepEqual(splitList('"A,B",C,and(a.eq.1,b.eq.2)'),['"A,B"','C','and(a.eq.1,b.eq.2)']);
  const plan=compile('or=(name.eq."A,B",and(status.eq.New,email.not.is.null))&id=in.("a,b",c)');
  assert.match(plan.statement.text,/ or /); assert.match(plan.statement.text,/ and /);
  assert.deepEqual(plan.statement.values.slice(0,4),['A,B','New','a,b','c']);
  assert.throws(()=>compile('or=(name.eq."unterminated)'));
});
test('count parameters do not include pagination or mutation values',()=>{
  const plan=compile('status=eq.New&limit=3&offset=6','GET',undefined,{prefer:'count=exact'});
  assert.deepEqual(plan.count?.values,['New']); assert.deepEqual(plan.statement.values,['New',3,6]);
  const head=compile('status=eq.New','HEAD',undefined,{prefer:'count=exact'});
  assert.deepEqual(head.statement.values,['New']);
});
test('writes are typed, bounded and preserve database defaults',()=>{
  const insert=compile('select=id','POST',{name:'Example',email:'x@example.test'},{prefer:'return=representation'});
  assert.match(insert.statement.text,/jsonb_populate_recordset/);
  assert.ok(!insert.statement.text.includes('created_at'));
  assert.throws(()=>compile('','PATCH',{status:'Won'}));
  assert.throws(()=>compile('','DELETE'));
  assert.throws(()=>compile('','POST',[{name:'A'},{email:'B'}]));
  const update=compile('id=eq.abc','PATCH',{notes:'quoted \" value'});
  assert.deepEqual(update.statement.values,['abc',JSON.stringify({notes:'quoted \" value'})]);
  const upsert=compile('on_conflict=id','POST',{id:'abc',name:'Example'},{prefer:'resolution=merge-duplicates'});
  assert.match(upsert.statement.text,/where true on conflict \("id"\) do update/);
});
test('singular, count and minimal responses match query builder expectations',async()=>{
  const plan=compile('','GET',undefined,{accept:'application/vnd.pgrst.object+json',prefer:'count=exact'});
  assert.equal(databaseResponse(plan,[],0).status,406);
  const response=databaseResponse(plan,[{id:'a'}],1);
  assert.deepEqual(await response.json(),{id:'a'}); assert.equal(response.headers.get('content-range'),'0-0/1');
  assert.equal(databaseResponse(compile('id=eq.a','DELETE'),[]).status,204);
});
