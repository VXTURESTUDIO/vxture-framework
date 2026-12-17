import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createAcceptanceExecutorDefinitions,prepareAcceptanceInput} from '../packages/framework-server/dist/integration/index.js';
const context={plane:'workforce',partition:'isolated',scopeKey:'scope',generation:1,bindingRevision:'1'};
const signal=()=>new AbortController().signal;
async function execute(binding,id,sample){
 const input=await prepareAcceptanceInput(binding,id,{target:'target',sample:JSON.stringify(sample)},context,signal());
 return createAcceptanceExecutorDefinitions(binding).find(d=>d.id===id).execute(context,input,signal(),{receiptId:randomUUID(),requestId:randomUUID()});
}
test('two-turn tool continuation reserves the whole budget before dispatch and retains tool attribution',async()=>{
 const requests=[],permits=[];
 const binding={targets:async()=>[{id:'target',label:'Model',selector:'model',selectorKind:'model'}],permitExecution:async permit=>{permits.push(permit);return true;},clients:async()=>({atlas:{chat:async request=>{
  assert.equal(permits.length,1);assert.equal(permits[0].calls,2);requests.push(request);
  if(requests.length===1)return {modelCode:'model',message:{role:'assistant',content:'',toolCalls:[{id:'echo-call',name:'framework_acceptance_echo',arguments:{value:'framework-acceptance-echo'}}]}};
  assert.equal(request.messages.at(-1).toolCallId,'echo-call');assert.equal(request.toolChoice,'none');
  return {modelCode:'model',message:{role:'assistant',content:'framework-acceptance-echo'}};
 }}})};
 const result=await execute(binding,'atlas.model',{prompt:'test',limit:16,stream:false,scenario:'tool-roundtrip'});
 assert.equal(result.outcome,'succeeded');assert.equal(requests.length,2);assert.notEqual(requests[0].requestId,requests[1].requestId);
 assert.equal(requests[0].taskId,requests[1].taskId);assert.match(permits[0].inputFingerprint,/^[a-f0-9]{64}$/);
});
test('conversation stops after malformed tool reply or terminal stream error',async()=>{
 for(const stream of [false,true]){
  let calls=0;
  const atlas={chat:async()=>{calls++;return {modelCode:'model',message:{role:'assistant',content:'',toolCalls:[{id:'bad',name:'wrong',arguments:{}}]}};},async *stream(){calls++;yield {type:'error',terminal:true,code:'upstream_failed'};}};
  const binding={targets:async()=>[{id:'target',label:'Model',selector:'model',selectorKind:'model'}],permitExecution:async()=>true,clients:async()=>({atlas})};
  if(stream)await assert.rejects(execute(binding,'atlas.model',{prompt:'test',limit:16,stream,scenario:'tool-roundtrip'}));
  else assert.equal((await execute(binding,'atlas.model',{prompt:'test',limit:16,stream,scenario:'tool-roundtrip'})).code,'atlas_tool_call_mismatch');
  assert.equal(calls,1);
 }
});
test('reasoning continuation preserves the opaque envelope server-side without leaking it into receipt evidence',async()=>{
 const opaque={providerState:{sealed:'isolated-opaque-state'}},requests=[];
 const binding={targets:async()=>[{id:'target',label:'Model',selector:'model',selectorKind:'model'}],permitExecution:async permit=>permit.calls===2,clients:async()=>({atlas:{chat:async request=>{
  requests.push(request);if(requests.length===2)assert.deepEqual(JSON.parse(JSON.stringify(request.messages.at(-2).reasoning)),opaque);
  return {modelCode:'model',message:{role:'assistant',content:'answer',reasoning:opaque}};
 }}})};
 const result=await execute(binding,'atlas.model',{prompt:'test',limit:16,stream:false,scenario:'reasoning-continuation'});
 assert.equal(result.outcome,'succeeded');assert.equal(requests.length,2);assert.ok(!JSON.stringify(result).includes('isolated-opaque-state'));
});
test('late target revocation discards a successful model response without a second call',async()=>{
 let revoked=false,calls=0;
 const binding={targets:async()=>revoked?[]:[{id:'target',label:'Model',selector:'model',selectorKind:'model'}],permitExecution:async()=>true,clients:async()=>({atlas:{chat:async()=>{calls++;revoked=true;return {id:'completion',modelCode:'model',message:{role:'assistant',content:'late'}};}}})};
 await assert.rejects(execute(binding,'atlas.model',{prompt:'test',limit:16,stream:false}),{code:'denied'});assert.equal(calls,1);
});
test('Runos validates resolved schemas and pins invocation; missing distribution digest stays unknown',async()=>{
 for(const scenario of ['input','async-schema','output','distribution']){
  let invoked=0,reports=0;
  const object={type:'object',properties:{value:{type:'string'}},required:['value'],additionalProperties:false};
  const runos={resolve:async()=>({ok:true,data:{version:'1.2.3',contract:{operations:[{operation:'execute',inputSchema:scenario==='async-schema'?{$async:true,...object}:object,outputSchema:object}]}}}),
   invoke:async(_selector,_operation,_args,options,version)=>{invoked++;assert.equal(version,'1.2.3');return {ok:true,data:scenario==='output'?{value:42}:{value:'valid'},meta:{version,callId:options.callId,resultKind:scenario==='distribution'?'distributed':'executed',deliveryDigest:null,deliveryDigestFormat:null,resourceCount:null}};},
   reportOutcome:async(outcome)=>{reports++;assert.equal(outcome,'failure');return {ok:true,data:{acknowledged:true}};}};
  const binding={targets:async()=>[{id:'target',label:'Tool',selector:'tool',operation:'execute',version:'stable'}],permitExecution:async()=>true,clients:async()=>({runos})};
  const action=()=>execute(binding,'runos.execution',{arguments:{value:scenario==='input'?42:'valid'}});
  if(scenario==='async-schema')await assert.rejects(action(),{code:'unavailable'});
  else assert.equal((await action()).code,{input:'runos_input_schema_mismatch',output:'runos_output_schema_mismatch',distribution:'runos_distribution_integrity_unconfirmed'}[scenario]);
  assert.equal(invoked,['input','async-schema'].includes(scenario)?0:1);assert.equal(reports,scenario==='output'?1:0);
 }
});
