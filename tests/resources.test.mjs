import assert from 'node:assert/strict';
import test from 'node:test';
import { customerResourceReport, workforceResourceReport } from '../packages/framework-server/dist/index.js';
import { parseResourceReport, validateHistoryQuery, parseHistoryPage } from '../packages/framework/dist/resources/index.js';
import { createResourceClient } from '../packages/framework/dist/client/index.js';
const metric={metric:'credits',label:'AI credits',unit:'credits',kind:'counter'};
const raw={workspace_id:'w',product:'p',limits:{},quota_pools:[]};
const report=()=>customerResourceReport(raw,'w','p','scope',[metric]);
test('resource missing, zero, negative remaining and unlimited are distinct',()=>{
  assert.equal(report().readings[0].state,'unknown');
  const read=remaining=>customerResourceReport({...raw,quota_pools:[{metric:'credits',remaining,limit:10}]},'w','p','scope',[metric]).readings[0];
  assert.equal(read(0).value,'0');assert.equal(read(-2).value,'-2');assert.equal(read(undefined).state,'unknown');
  const unlimited=customerResourceReport({...raw,limits:{credits:-1}},'w','p','scope',[{...metric,kind:'limit'}]).readings[0];assert.equal(unlimited.unlimited,true);assert.equal(unlimited.value,null);
  assert.equal(customerResourceReport(raw,'w','p','scope',[{...metric,kind:'gauge'}]).readings[0].state,'unsupported');
  assert.throws(()=>read(Number.MAX_SAFE_INTEGER+1));assert.throws(()=>customerResourceReport(raw,'other','p','scope',[metric]));
});
test('pool arithmetic uses exact decimal values without floating addition',()=>{
  const r=customerResourceReport({...raw,quota_pools:[{metric:'credits',remaining:0.1,limit:1},{metric:'credits',remaining:0.2,limit:1}]},'w','p','scope',[metric]);assert.equal(r.readings[0].remaining,'0.3');assert.equal(r.readings[0].observedAt,null);
});
const context={product_id:'id',environment:'stable',enabled:false,ready:false,execution_available:false,quotas:{items:[{metric:'credits',kind:'counter',unit:'credits',configured:true,metering_available:true,current:{limit:'999999999999999999999.1'},used:'0',reserved:null,remaining:'999999999999999999999.1'}],nextCursor:null}};
test('staff read-only data remains available when execution is disabled; decimals and null preserved',()=>{
  const r=workforceResourceReport(context,'id','stable','scope',[metric]);assert.equal(r.readings[0].value,'999999999999999999999.1');assert.equal(r.readings[0].reserved,null);
  for(const change of [{product_id:'other'},{environment:'beta'},{quotas:{...context.quotas,nextCursor:'partial'}}])assert.throws(()=>workforceResourceReport({...context,...change},'id','stable','scope',[metric]));
  const missing=structuredClone(context);delete missing.quotas.items[0].remaining;assert.equal(workforceResourceReport(missing,'id','stable','scope',[metric]).readings[0].state,'unknown');
});
test('browser DTO rejects credential extras, mismatched scope, inconsistent state and repeated metrics',()=>{
  const r=report();for(const change of [{accessToken:'secret'},{scopeKey:'other'},{plane:'workforce'},{readings:[...r.readings,...r.readings]}])assert.throws(()=>parseResourceReport({...r,...change},'customer','scope'));
  for(const change of [{unlimited:true},{value:'0'},{source:{}}])assert.throws(()=>parseResourceReport({...r,readings:[{...r.readings[0],...change}]},'customer','scope'));
});
const query={from:'2026-11-01T00:00:00Z',to:'2026-11-02T00:00:00Z'};
test('history queries have bounded ranges and no subject/product selectors',()=>{
  assert.equal(validateHistoryQuery('usage',query).from,query.from);
  for(const change of [{product_id:'other'},{subject_token:'secret'},{limit:101},{limit:'10'},{to:'2027-11-02T00:00:00Z'},{from:'2026-02-30T00:00:00Z'},{cursor:''}])assert.throws(()=>validateHistoryQuery('usage',{...query,...change}));
  assert.throws(()=>validateHistoryQuery('usage',{...query,group_by:'day'}));
});
test('resource client rejects late scope response and coalesces only current requests',async()=>{
  let finish,calls=0;const client=createResourceClient('customer',async()=>{calls++;return new Promise(r=>finish=r);});client.enter('scope');const first=client.resources();const duplicate=client.resources();await Promise.resolve();assert.equal(calls,1);client.enter('new');finish(Response.json(report()));await assert.rejects(first,e=>e.code==='stale');await assert.rejects(duplicate,e=>e.code==='stale');client.dispose();assert.throws(()=>client.enter('scope'));
});
test('resource client reports unavailable and validates browser plane instead of presenting empty results',async()=>{
 const client=createResourceClient('customer',async()=>Response.json({error:'PRIVATE_CANARY'},{status:503}));client.enter('scope');await assert.rejects(client.resources(),e=>e.code==='unavailable'&&!e.message.includes('CANARY'));assert.throws(()=>client.history('usage',query));client.dispose();
 const bad=createResourceClient('workforce',async()=>Response.json(report()));bad.enter('scope');await assert.rejects(bad.resources(),e=>e.code==='invalid_response');bad.dispose();
});
test('rate limiting is per resource client and never retries automatically',async()=>{
 let calls=0;const c=createResourceClient('customer',async()=>{calls++;return new Response(null,{status:429,headers:{'retry-after':'999'}});});c.enter('scope');await assert.rejects(c.resources(),e=>e.code==='limited'&&e.retryAfterSeconds===120);await assert.rejects(c.resources(),e=>e.code==='limited');assert.equal(calls,1);c.dispose();
});
test('cost records preserve currencies and unknown monetary amounts, refuse secret fields',()=>{
 const p={schemaVersion:1,plane:'workforce',scopeKey:'scope',kind:'costs',source:'accounts:operations-history',nextCursor:null,items:[{key:'day',unit:null,rawAmount:null,creditsMicro:'90071992547409930',snapshotAt:'2026-11-01T00:00:00Z',amounts:[{currency:'USD',estimated:null,confirmed:'0.01',pendingCount:'1'},{currency:'CNY',estimated:'1.00',confirmed:null,pendingCount:'0'}]}]};assert.deepEqual(parseHistoryPage(p,'scope','costs').items,p.items);p.items[0].token='secret';assert.throws(()=>parseHistoryPage(p,'scope','costs'));
});

test('synchronous transport failure never pins rejected pending read forever',async()=>{
 let calls=0;const c=createResourceClient('customer',()=>{calls++;throw Error('PRIVATE_CANARY');});c.enter('scope');await assert.rejects(c.resources(),e=>e.code==='unavailable');await assert.rejects(c.resources(),e=>e.code==='unavailable');assert.equal(calls,2);c.dispose();
});
test('browser transport rejects oversized and malformed bodies without reflecting contents',async()=>{
 for(const body of ['{"secret":"PRIVATE_CANARY"','x'.repeat(131073)]){const c=createResourceClient('customer',async()=>new Response(body));c.enter('scope');await assert.rejects(c.resources(),e=>e.code==='invalid_response'&&!e.message.includes('CANARY'));c.dispose();}
});
test('customer small scientific notation uses an exact decimal representation',()=>{
 const r=customerResourceReport({...raw,quota_pools:[{metric:'credits',remaining:1e-7,limit:1}]},'w','p','scope',[metric]);assert.equal(r.readings[0].value,'0.0000001');
});

test('scope cleared before deferred transport does not send a request',async()=>{
 let calls=0;const c=createResourceClient('customer',async()=>{calls++;return Response.json(report());});c.enter('scope');const pending=c.resources();c.clear();await assert.rejects(pending,e=>e.code==='stale');assert.equal(calls,0);c.dispose();
});
