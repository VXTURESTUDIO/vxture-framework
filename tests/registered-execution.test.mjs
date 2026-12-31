import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlatformTransport,createRegisteredHttpBinding,platformJson} from '../packages/framework-server/dist/platform/index.js';
const context={plane:'workforce',partition:'registration',scopeKey:'task',generation:1,bindingRevision:'1'};
const requestBody={grant_type:'urn:ietf:params:oauth:grant-type:token-exchange',scope:'operations:execute',audience:'atlas',task_id:'task',run_id:'task',call_id:'call'};
function fixture(t,overrides={}){
 const host={current:async()=>context,origin:async()=> 'https://accounts.example',authorize:async(operation,_context,request)=>{
  const headers=new Headers(request.headers);headers.set('authorization',operation.startsWith('inventory.')?'Bearer fixture.ticket':'Basic Zml4dHVyZTpzZWNyZXQ=');
  if(operation==='workforce.execution-ticket'){const fields=new URLSearchParams(await request.text());fields.set('task_grant_id','grant');return new Request(request.url,{method:request.method,headers,body:fields,signal:request.signal});}
  return new Request(request,{headers});
 },...overrides};
 const transport=createPlatformTransport(createRegisteredHttpBinding(host),['workforce.execution-ticket','workforce.task-grants-read','inventory.report','inventory.capacity']);
 t.after(()=>transport.dispose());return transport;
}
test('registered execution uses the fixed form operation and preserves exact task intent',async t=>{
 let count=0;
 t.mock.method(globalThis,'fetch',async request=>{count++;assert.equal(request.url,'https://accounts.example/oidc/token');assert.equal(request.method,'POST');assert.equal(request.headers.get('content-type'),'application/x-www-form-urlencoded');assert.deepEqual(Object.fromEntries(new URLSearchParams(await request.text())),{...requestBody,task_grant_id:'grant'});return Response.json({access_token:'fixture'});});
 const transport=fixture(t),lease=await transport.request('workforce.execution-ticket',{body:requestBody});assert.deepEqual(await platformJson(lease,'workforce.execution-ticket'),{access_token:'fixture'});assert.equal(count,1);
});
test('registered execution rejects changed task intent, duplicate form fields and non-string inputs before network dispatch',async t=>{
 t.mock.method(globalThis,'fetch',async()=>assert.fail('unexpected dispatch'));
 for(const body of ['task_id=other&task_grant_id=grant','task_id=task&task_id=other']){
  const transport=fixture(t,{authorize:async(_op,_context,request)=>new Request(request.url,{method:'POST',headers:{...Object.fromEntries(request.headers),authorization:'Basic Zml4dHVyZTpzZWNyZXQ='},body})});
  await assert.rejects(transport.request('workforce.execution-ticket',{body:requestBody}));
 }
 await assert.rejects(fixture(t).request('workforce.execution-ticket',{body:{...requestBody,task_id:{untrusted:true}}}));
});
test('inventory is fixed to the workforce plane and requires a separate bearer operation',async t=>{
 const customer=fixture(t,{current:async()=>({...context,plane:'customer'})});
 await assert.rejects(customer.request('inventory.capacity'),{code:'denied'});
 let calls=0;t.mock.method(globalThis,'fetch',async request=>{calls++;assert.equal(request.url,'https://accounts.example/usage/operations/gauge');assert.equal(request.method,'PUT');assert.equal(request.headers.get('authorization'),'Bearer fixture.ticket');return Response.json({receipt:'retained'});});
 const lease=await fixture(t).request('inventory.report',{body:{metric:'storage.bytes',value:'0',observed_at:'2026-12-31T00:00:00.000Z'}});
 assert.equal((await platformJson(lease,'inventory.report')).receipt,'retained');assert.equal(calls,1);
});
test('revocation after a command dispatch returns unknown outcome and does not replay',async t=>{
 let generation=1,calls=0;const transport=fixture(t,{current:async()=>({...context,generation})});
 t.mock.method(globalThis,'fetch',async()=>{calls++;generation++;return Response.json({receipt:'committed'});});
 await assert.rejects(transport.request('inventory.report',{body:{metric:'storage.bytes',value:'1'}}),{code:'unknown_outcome'});assert.equal(calls,1);
});
