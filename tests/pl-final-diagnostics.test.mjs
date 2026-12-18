import test from 'node:test';
import assert from 'node:assert/strict';
import {createOperationsDiagnosticsClient,createAcceptanceBrowserRuntime,createDiagnosticRecoveryJournal} from '../packages/framework/dist/client/index.js';
import {retainDiagnosticObservation,currentDiagnosticObservations,diagnosticExplanation} from '../packages/framework/dist/contracts/index.js';
const storage=()=>{const rows=new Map();return {get length(){return rows.size;},key:i=>[...rows.keys()][i]??null,getItem:k=>rows.get(k)??null,setItem:(k,v)=>rows.set(k,v),removeItem:k=>rows.delete(k)};};
const reply=(id,requestId,state='passed')=>({id,requestId,state,observedAt:'2026-12-10T10:00:00.000Z',detail:state==='passed'?'verified':'outcome_unconfirmed'});
const context={scopeKey:'scope-a',generation:1};
test('durable final outranks local pending clock; late running cannot regress final',()=>{
 const pending={...reply('atlas.chat','original1','running'),observedAt:'2026-12-10T11:00:00.000Z'};
 const final=reply('atlas.chat','original1');
 assert.equal(retainDiagnosticObservation([pending],final)[0].state,'passed');
 assert.equal(retainDiagnosticObservation([final],pending)[0].state,'passed');
 assert.equal(currentDiagnosticObservations([{...final,requestId:undefined,state:'not_checked'}],[pending]).get('atlas.chat').state,'running');
 assert.match(diagnosticExplanation({...final,detail:'runos_skill_distributed'}),/Skill/);
});
test('CSRF-await cancellation never dispatches and removes only definitely unsent record',async()=>{
 const journal=createDiagnosticRecoveryJournal(storage());let dispatched=0;
 const client=createOperationsDiagnosticsClient({reportPath:'/report',verificationPath:'/verification',journal,csrf:()=>new Promise(()=>{}),transport:async()=>{dispatched++;throw Error();}});
 client.enter(context.scopeKey,1);const controller=new AbortController();
 const result=client.verification.run('atlas.chat',{target:'allowed',sample:'sample'},context,'original1',true,controller.signal);
 controller.abort();await assert.rejects(result,{code:'not_dispatched'});assert.equal(dispatched,0);assert.equal(client.pendingRecovery().length,0);
});
test('failed journal prevents dispatch; sent response loss retains original metadata and 404 never clears it',async()=>{
 let dispatched=0;const bad={...storage(),setItem(){throw Error('blocked');}};
 const options={reportPath:'/report',verificationPath:'/verification',csrf:async()=>'csrf',transport:async()=>{dispatched++;throw Error('lost');}};
 const failed=createOperationsDiagnosticsClient({...options,journal:createDiagnosticRecoveryJournal(bad)});failed.enter(context.scopeKey,1);
 await assert.rejects(failed.run('c1.registration','original1',true,new AbortController().signal),{code:'recovery_unavailable'});assert.equal(dispatched,0);
 const journal=createDiagnosticRecoveryJournal(storage());
 const client=createOperationsDiagnosticsClient({...options,journal,transport:async()=>{dispatched++;if(dispatched===1)throw Error('response lost');return new Response(null,{status:404});}});client.enter(context.scopeKey,1);
 await assert.rejects(client.run('c1.registration','original2',true,new AbortController().signal),{code:'unknown_outcome'});
 assert.equal(await client.recover('c1.registration','original2',new AbortController().signal),null);assert.equal(client.pendingRecovery()[0].requestId,'original2');assert.equal(dispatched,2);
});
test('identical enter preserves in-flight work; user switch rejects late reply and isolates journal',async()=>{
 let release;const response=new Promise(resolve=>{release=resolve;});
 const runtime=createAcceptanceBrowserRuntime({reportPath:'/report',verificationPath:'/verification',storage:storage(),csrf:async()=>'csrf',transport:async()=>response});
 runtime.enter('a'.repeat(32),context);const first=runtime.adapter;
 const work=first.run('c1.registration','original1',true,new AbortController().signal);
 runtime.enter('a'.repeat(32),context);assert.equal(runtime.adapter,first);
 await new Promise(resolve=>setImmediate(resolve));runtime.enter('b'.repeat(32),context);
 const rejection=assert.rejects(work,{code:'stale'});release(Response.json(reply('c1.registration','original1')));await rejection;
 assert.deepEqual(runtime.adapter.pendingRecovery(),[]);runtime.dispose();
});

test('multiple original intents remain separate; failed removal cannot authorize forgetting a sent request',()=>{
 const memory=storage(),journal=createDiagnosticRecoveryJournal(memory),base={...context,id:'atlas.chat',startedAt:'2026-12-10T10:00:00Z',channel:'verification'};
 journal.record({...base,requestId:'original1'});journal.record({...base,requestId:'original2'});
 assert.equal(journal.list(context.scopeKey,1).length,2);
 const blocked=createDiagnosticRecoveryJournal({...memory,removeItem(){}});
 assert.throws(()=>blocked.complete(context.scopeKey,1,'atlas.chat','original1'),/removal unconfirmed/);
 assert.equal(journal.list(context.scopeKey,1).length,2);
 journal.complete(context.scopeKey,1,'atlas.chat','original1');assert.equal(journal.list(context.scopeKey,1)[0].requestId,'original2');
});
