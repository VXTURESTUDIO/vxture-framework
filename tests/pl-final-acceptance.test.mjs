import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRegisteredHttpBinding,createPlatformTransport,createWorkforceDirectory} from '../packages/framework-server/dist/platform/index.js';
import {createProbeCoordinator,createOperationsReportService,createOperationsReportHttpHandler,createAcceptanceExecutorDefinitions,prepareAcceptanceInput,parseAcceptanceSample} from '../packages/framework-server/dist/integration/index.js';
const context={plane:'workforce',partition:'isolated-partition',scopeKey:'scope-a',generation:1,bindingRevision:'binding-1'};
const actor={context,subject:'opr_'+randomUUID(),stamp:'authority-1',allowed:true};
function store(){const rows=new Map();return {rows,async reserve(value){const previous=[...rows.values()].find(r=>r.requestId===value.requestId&&r.definition===value.definition&&r.subject===value.subject);if(previous)return {created:false,receipt:previous};rows.set(value.id,value);return {created:true,receipt:value};},async transition(id,_context,_expected,next,previous){if(JSON.stringify(rows.get(id))!==JSON.stringify(previous))return false;rows.set(id,next);return true;},async read(id){return rows.get(id)??null;},async findRequest(_context,id,subject,requestId){return [...rows.values()].find(r=>r.definition===id&&r.subject===subject&&r.requestId===requestId)??null;}};}
const evidence={outcome:'succeeded',code:'isolated_verified',references:{}};
test('duplicate original intent runs once; changed input conflicts; original receipt survives coordinator replacement',async()=>{
 let calls=0;const persistence=store(),definition={id:'sample.read',revision:'1',stage:'authorization',effect:'read',timeoutMs:500,execute:async()=>{calls++;await new Promise(r=>setTimeout(r,15));return evidence;}};
 const authority={resolve:async()=>actor,permit:async()=>true};
 const first=createProbeCoordinator([definition],persistence,authority);
 await Promise.all([first.run(definition.id,{value:1},'original1',true),first.run(definition.id,{value:1},'original1',true)]);
 assert.equal(calls,1);await assert.rejects(first.run(definition.id,{value:2},'original1',true),{code:'conflict'});
 const restarted=createProbeCoordinator([definition],persistence,authority);assert.equal((await restarted.findRequest(definition.id,'original1')).state,'succeeded');assert.equal(calls,1);
});
test('receipt persistence failure never exposes success; cancelled request never executes',async()=>{
 const persistence=store();let calls=0;const definition={id:'sample.read',revision:'1',stage:'authorization',effect:'read',timeoutMs:500,execute:async()=>{calls++;return evidence;}};
 const transition=persistence.transition;persistence.transition=async(...args)=>{if(args[3].state==='succeeded')throw Error('storage offline');return transition(...args);};
 const coordinator=createProbeCoordinator([definition],persistence,{resolve:async()=>actor,permit:async()=>true});
 assert.equal((await coordinator.run(definition.id,{},'original1',true)).state,'receipt_pending');
 const controller=new AbortController();controller.abort();await assert.rejects(coordinator.run(definition.id,{},'original2',true,controller.signal));assert.equal(calls,1);
});
test('report HTTP rejects paid checks even with confirmation and valid employee security',async()=>{
 let calls=0;const definition={id:'atlas.chat',revision:'5',stage:'exercise',effect:'billable',timeoutMs:500,execute:async()=>{calls++;return evidence;}};
 const coordinator=createProbeCoordinator([definition],store(),{resolve:async()=>actor,permit:async()=>true});
 const report=createOperationsReportService({authority:async()=>actor,configured:async()=>['atlas.chat'],runtime:async()=>({})},[definition],coordinator);
 const handler=createOperationsReportHttpHandler(report,{authorize:async()=>{}});
 const response=await handler(new Request('http://localhost/report',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:'atlas.chat',requestId:'original1',confirmed:true})}));
 assert.equal(response.status,400);assert.equal(calls,0);
});
test('paid executor missing or denied cost authorization performs zero model calls',async()=>{
 for(const granted of [undefined,false]){
  let calls=0;const binding={targets:async()=>[{id:'target',label:'Isolated model',selector:'fixture-model',selectorKind:'model'}],clients:async()=>({atlas:{chat:async()=>{calls++;throw Error('must not dispatch');}}}),...(granted===undefined?{}:{permitExecution:async()=>granted})};
  const input=await prepareAcceptanceInput(binding,'atlas.model',{target:'target',sample:JSON.stringify({prompt:'test',limit:16,stream:false})},context,new AbortController().signal);
  const definition=createAcceptanceExecutorDefinitions(binding).find(d=>d.id==='atlas.model');
  const result=await definition.execute(context,input,new AbortController().signal,{receiptId:randomUUID(),requestId:'original1'});
  assert.equal(result.outcome,'failed');assert.match(result.code,/cost_authorization/);assert.equal(calls,0);
 }
});
test('all eight input profiles reject injected product identity and malformed facts',()=>{
 const samples={
  'c3.ack':{expectation:'ready'},'c3.report':{amount:'1',factKey:'fact-key1',expectation:'accepted'},'c3.reserve':{amount:'1',factKey:'fact-key1',expectation:'quota_refused'},'c3.gauge':{value:'1',observedAt:new Date().toISOString()},
  'atlas.chat':{prompt:'test',limit:16,stream:false},'atlas.model':{prompt:'test',limit:16,stream:false},'atlas.data':{operation:'embed',texts:['test']},'runos.execution':{arguments:{value:1}},
 };
 for(const [id,sample] of Object.entries(samples)){
  assert.equal(parseAcceptanceSample(id,{target:'allowed',sample:JSON.stringify(sample)}).target,'allowed');
  assert.throws(()=>parseAcceptanceSample(id,{target:'allowed',sample:JSON.stringify({...sample,productCode:'injected'})}),{code:'invalid_input'});
 }
 assert.throws(()=>parseAcceptanceSample('atlas.data',{target:'allowed',sample:JSON.stringify({operation:'parse',task:'ocr',pages:[{pageIndex:0,imageBase64:'not-an-image'}]})}),{code:'invalid_input'});
});

test('registered workforce adds only trusted subject token and product attribution; client validates product echo',async()=>{
 const original=globalThis.fetch,product=randomUUID();let calls=0;
 globalThis.fetch=async request=>{calls++;const body=await request.json();assert.equal(body.product_id,product);assert.equal(body.subject_token,'isolated-token');return Response.json({product_id:product,subject:actor.subject,authorized:true,role:'owner',revision:'1',owner_missing:false});};
 const transport=createPlatformTransport(createRegisteredHttpBinding({current:async()=>context,origin:async()=>'http://127.0.0.1:46555',authorize:async(_op,_context,request)=>new Request(request.url,{method:'POST',headers:{...Object.fromEntries(request.headers),authorization:'Basic aXNvbGF0ZWQ6Zml4dHVyZQ=='},body:JSON.stringify({...await request.json(),product_id:product,subject_token:'isolated-token'}),signal:request.signal})}),['workforce.access']);
 try{const directory=createWorkforceDirectory(transport,{matchesProduct:async value=>value===product,subject:async()=>actor.subject,environment:async()=>'stable'});assert.equal((await directory.access()).authorized,true);assert.equal(calls,1);}finally{transport.dispose();globalThis.fetch=original;}
});
