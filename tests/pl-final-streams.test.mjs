import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlatformTransport,createAtlasClient,createRunosClient} from '../packages/framework-server/dist/platform/index.js';
const context={plane:'customer',partition:'isolated',scopeKey:'scope',generation:1,bindingRevision:'1'};
const request={modelCode:'model',taskId:'isolated-task',messages:[{role:'user',content:'test'}]};
const frame=value=>'data: '+(typeof value==='string'?value:JSON.stringify(value))+'\n\n';
test('Atlas wire stream requires complete done receipt and terminator; fragmented UTF8 remains intact',async()=>{
 const done={type:'done',modelCode:'model',usage:{promptTokens:1,completionTokens:2,totalTokens:3}};
 for(const scenario of ['valid','missing-terminator','missing-receipt','after-done']){
  const payload=frame({type:'text',delta:'\u5b8c\u6210'})+(scenario==='missing-receipt'?'':frame(done))+(scenario==='after-done'?frame({type:'text',delta:'late'}):'')+(scenario==='missing-terminator'?'':frame('[DONE]'));
  const bytes=new TextEncoder().encode(payload);let calls=0;
  const transport=createPlatformTransport({current:async()=>context,dispatch:async()=>{calls++;return new Response(new ReadableStream({start(controller){for(let i=0;i<bytes.length;i+=2)controller.enqueue(bytes.slice(i,i+2));controller.close();}}),{headers:{'content-type':'text/event-stream'}});}},['atlas.chat']);
  try{const collect=async()=>{const events=[];for await(const event of createAtlasClient(transport).stream(request))events.push(event);return events;};
   if(scenario==='valid'){const events=await collect();assert.equal(events[0].delta,'\u5b8c\u6210');assert.equal(events.at(-1).usage.totalTokens,3);}
   else await assert.rejects(collect(),{code:'unknown_outcome'});assert.equal(calls,1);
  }finally{transport.dispose();}
 }
});
test('Atlas revocation during stream consumption discards the terminal receipt',async()=>{
 let active=context;
 const transport=createPlatformTransport({current:async()=>active,dispatch:async()=>new Response(frame({type:'text',delta:'partial'})+frame({type:'done',modelCode:'model'})+frame('[DONE]'),{headers:{'content-type':'text/event-stream'}})},['atlas.chat']);
 try{const iterator=createAtlasClient(transport).stream(request);assert.equal((await iterator.next()).value.type,'text');active={...context,generation:2};await assert.rejects(iterator.next());}finally{transport.dispose();}
});
test('Runos rejects RPC identity mismatch and corrupt Skill delivery metadata without another invocation',async()=>{
 for(const scenario of ['rpc-id','skill-digest']){
  let invocations=0;
  const transport=createPlatformTransport({current:async()=>context,dispatch:async request=>{
   if(request.operation==='runos.manifest')return Response.json({service:'runos',transport:{kind:'mcp-streamable-http',path:'/v1/mcp',mcp_versions:['2025-11-25']},tools:['runos_discover','runos_resolve','runos_invoke','runos_report_outcome'].map(name=>({name}))});
   invocations++;return Response.json({jsonrpc:'2.0',id:scenario==='rpc-id'?'wrong-id':request.body.id,result:{content:[{type:'text',text:'Instructions'}],structuredContent:{_meta:{vxture:{call_id:'isolated-call',version_resolved:'1.0.0',result_kind:'distributed',delivery_digest:'0'.repeat(64),delivery_digest_format:'skill-package-v1',resource_count:0}}}}});
  }},['runos.manifest','runos.mcp']);
  try{await assert.rejects(createRunosClient(transport).invoke('isolated.skill','distribute',{}, {taskId:'isolated-task',callId:'isolated-call'},'1.0.0'),{code:'unknown_outcome'});assert.equal(invocations,1);}finally{transport.dispose();}
 }
});
