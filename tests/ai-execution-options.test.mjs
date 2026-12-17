import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAiExecutionOptions,parseSubmitCommand,needsAiConfirmation} from '../packages/ai-framework/dist/contracts/index.js';
import {createAiController} from '../packages/ai-framework/dist/controller/index.js';
import {createAiServer} from '../packages/ai-framework-server/dist/index.js';
const scope={productId:'test',deploymentId:'local',plane:'customer',key:'space',generation:1},actor={principal:'person',scope};
const options={confirmationMode:'ask_always',skillIds:['summarize']};
const command=(intentId='submit')=>({schemaVersion:1,scope,conversationId:null,expectedDraftVersion:2,intentId,text:'Review the report',options});
function fixture(authorizeOptions){const values=new Map(),calls=[];const runtime=createAiServer({productId:'test',deploymentId:'local',namespace:'execution-options'},{store:{load:async key=>values.get(key)??null,compareExchange:async(key,expected,value)=>{if((values.get(key)?.version??0)!==expected)return false;values.set(key,{version:expected+1,value});return true;}},authorize:async()=>true,authorizeOptions,audit:async()=>{},execute:async context=>{calls.push(context);if(context.kind==='cancel'){await context.emit({type:'run.status',payload:{status:'cancelled'}});return;}if(context.kind==='submit'&&context.submission.options?.confirmationMode==='ask_always'){await context.emit({type:'confirmation.required',payload:{id:'review',operationId:'sample-finalize',version:1,intentId:'approve',expiresAt:Date.now()+60000,summary:'Confirm local sample',state:'pending'}});return;}await context.emit({type:'run.status',payload:{status:'succeeded'}});}});return {runtime,calls};}

test('execution options are bounded, exact, unique and backward compatible with old submissions',()=>{
 assert.deepEqual(parseAiExecutionOptions(options),options);assert.ok(Object.isFrozen(parseAiExecutionOptions(options).skillIds));
 const old={...command()};delete old.options;assert.deepEqual(parseSubmitCommand(old),old);
 for(const value of [{...options,confirmationMode:'unknown'},{...options,skillIds:['same','same']},{...options,skillIds:Array.from({length:9},(_,i)=>'s'+i)},{...options,skillIds:['../file']},{...options,extra:true},undefined])assert.throws(()=>parseAiExecutionOptions(value));
});
test('mode changes affect confirmation only; mandatory host confirmation is never bypassed',()=>{
 assert.equal(needsAiConfirmation('ask_always','low'),true);assert.equal(needsAiConfirmation('ask_high_risk','low'),false);assert.equal(needsAiConfirmation('ask_high_risk','high'),true);assert.equal(needsAiConfirmation('autonomous','high'),false);assert.equal(needsAiConfirmation('autonomous','low',true),true);
});
test('the immutable submission lease captures mode and skills without editing or autosending the draft',()=>{
 const controller=createAiController(scope),selection={confirmationMode:'ask_high_risk',skillIds:['checklist']};controller.edit('Keep prompt');const lease=controller.beginSubmission('one',selection);selection.skillIds.push('summarize');
 assert.equal(lease.command.text,'Keep prompt');assert.deepEqual(lease.command.options.skillIds,['checklist']);assert.equal(controller.getSnapshot().draft.status,'submitting');assert.throws(()=>controller.beginSubmission('two',options));
});
test('options require a host validator and unknown skill/mode requests cannot queue work',async()=>{
 const unsupported=fixture();await assert.rejects(unsupported.runtime.submit(actor,command()),error=>error.code==='denied');assert.equal(unsupported.calls.length,0);
 const limited=fixture(async(_actor,c)=>c.options?.confirmationMode==='ask_always'&&c.options.skillIds.every(id=>id==='summarize'));
 await assert.rejects(limited.runtime.submit(actor,{...command(),options:{...options,skillIds:['unknown']}}),error=>error.code==='denied');
 await assert.rejects(limited.runtime.submit(actor,{...command(),options:{...options,confirmationMode:'autonomous'}}),error=>error.code==='denied');
});
test('same intent with changed skills conflicts and original settings survive reconciliation and explicit approval',async()=>{
 const f=fixture(async()=>true),submitted=await f.runtime.submit(actor,command());
 await assert.rejects(f.runtime.submit(actor,{...command(),options:{...options,skillIds:['checklist']}}),error=>error.code==='conflict');
 assert.equal((await f.runtime.reconcileSubmission(actor,command())).receipt.outcome,'committed');await f.runtime.executeNext(actor);const pending=await f.runtime.snapshot(actor,submitted.snapshot.runId);assert.equal(pending.status,'awaiting-confirmation');
 const c=pending.confirmation;await f.runtime.confirm(actor,{schemaVersion:1,scope,conversationId:pending.conversationId,runId:pending.runId,expectedRevision:pending.revision,intentId:c.intentId,confirmationId:c.id,operationId:c.operationId,confirmationVersion:c.version,decision:'approve'});await f.runtime.executeNext(actor);
 assert.deepEqual(f.calls.map(call=>call.submission.options),[options,options]);assert.equal((await f.runtime.snapshot(actor,pending.runId)).status,'succeeded');
});
test('revoked option authority fences execution and still permits an explicit cancellation',async()=>{
 let allowed=true;const f=fixture(async()=>allowed),submitted=await f.runtime.submit(actor,command());allowed=false;await f.runtime.executeNext(actor);assert.equal(f.calls.length,0);assert.equal((await f.runtime.snapshot(actor,submitted.snapshot.runId)).status,'outcome-unknown');
 // A separate queued run can be cancelled after settings authority is revoked.
 const g=fixture(async()=>allowed);allowed=true;const queued=await g.runtime.submit(actor,command());allowed=false;await g.runtime.cancel(actor,{schemaVersion:1,scope,conversationId:queued.snapshot.conversationId,runId:queued.snapshot.runId,expectedRevision:queued.snapshot.revision,intentId:'cancel'});await g.runtime.executeNext(actor);assert.equal(g.calls[0].kind,'cancel');assert.equal((await g.runtime.snapshot(actor,queued.snapshot.runId)).status,'cancelled');
});
