import test from 'node:test';import assert from 'node:assert/strict';
const entry=process.env.AI_CONTROLLER_ENTRY??'../packages/ai-framework/dist/controller/index.js';
const {createAiController}=await import(entry);
const scope={productId:'test',deploymentId:'local',plane:'customer',key:'a',generation:1};
const snapshot=(s=scope)=>({schemaVersion:1,scope:s,conversationId:'c',runId:'r',revision:1,status:'running',lastSeq:0,cursor:null,modelCompleted:false,cancellation:'none',confirmation:null,messages:[],artifacts:[]});
const receipt=(lease,outcome)=>({schemaVersion:1,scope:lease.command.scope,intentId:lease.command.intentId,draftVersion:lease.command.expectedDraftVersion,outcome});
test('AF04 submission locks synchronously; committed receipt alone clears text',()=>{
 const c=createAiController(scope);c.edit('question');const lease=c.beginSubmission('intent');assert.throws(()=>c.beginSubmission('duplicate'));assert.equal(c.getSnapshot().draft.text,'question');
 c.settleSubmission(lease.token,receipt(lease,'committed'));assert.equal(c.getSnapshot().draft.text,'');assert.throws(()=>c.settleSubmission(lease.token,receipt(lease,'committed')));
 c.edit('next question');const next=c.beginSubmission('next');assert.notEqual(next.token,lease.token);assert.equal(c.unknown(lease.token,'submit'),false);assert.equal(c.getSnapshot().draft.status,'submitting');
});
test('AF04 unknown submission preserves draft and blocks resend until original receipt',()=>{
 const c=createAiController(scope);c.edit('keep');const lease=c.beginSubmission('i');c.unknown(lease.token,'submit');assert.equal(c.getSnapshot().draft.status,'outcome-unknown');assert.throws(()=>c.beginSubmission('retry'));assert.throws(()=>c.edit('lost'));
 c.settleSubmission(lease.token,receipt(lease,'not-committed'));assert.equal(c.getSnapshot().draft.text,'keep');assert.equal(c.getSnapshot().draft.status,'failed');
});
test('AF04 scope and ABA changes reject late receipts, history and events',()=>{
 const c=createAiController(scope);c.edit('secret');const send=c.beginSubmission('i'),history=c.beginHistory();c.enterScope({...scope,key:'b'});
 assert.equal(c.getSnapshot().draft.text,'');assert.equal(c.getSnapshot().access,'revalidating');assert.equal(c.settleSubmission(send.token,receipt(send,'committed')),false);assert.equal(c.settleHistory(history,[]),false);
 c.enterScope(scope);c.setAccess('ready');assert.equal(c.settleSubmission(send.token,receipt(send,'committed')),false);
});
test('AF04 task switching never silently discards dirty or unresolved input',()=>{
 const c=createAiController(scope);c.edit('draft');assert.throws(()=>c.selectConversation('other'));assert.throws(()=>c.installRun(c.currentToken(),snapshot()));assert.equal(c.getSnapshot().draft.text,'draft');
 c.edit('');c.selectConversation('c');assert.equal(c.getSnapshot().conversationId,'c');
});
test('AF04 cancellation request is not completion; disconnect does not cancel',()=>{
 const c=createAiController(scope);c.installRun(c.currentToken(),snapshot());const lease=c.beginCancel('cancel');assert.equal(c.getSnapshot().run.snapshot.status,'running');assert.throws(()=>c.beginCancel('again'));c.disconnect();assert.equal(c.getSnapshot().run.snapshot.cancellation,'none');assert.equal(c.getSnapshot().run.cancelRequest,'requested');
 c.unknown(lease.token,'cancel');assert.equal(c.getSnapshot().run.sync,'recovery-required');
});
test('AF04 confirmation expiry and single intent are enforced before callbacks',()=>{
 const c=createAiController(scope),s=snapshot();s.status='awaiting-confirmation';s.confirmation={id:'confirm',operationId:'op',version:1,intentId:'i',expiresAt:100,summary:'Review',state:'pending'};c.installRun(c.currentToken(),s);
 assert.throws(()=>c.beginConfirmation('approve',100));c.beginConfirmation('reject',99);assert.throws(()=>c.beginConfirmation('approve',99));assert.equal(c.getSnapshot().run.snapshot.confirmation.state,'pending');
});
test('AF04 latest history request wins, scope/duplicates are rejected',()=>{
 const c=createAiController(scope),first=c.beginHistory(),last=c.beginHistory();assert.equal(c.settleHistory(first,[]),false);const row={schemaVersion:1,scope,id:'c',revision:1,title:'Title',updatedAt:1};assert.throws(()=>c.settleHistory(last,[row,row]));assert.throws(()=>c.settleHistory(last,[{...row,scope:{...scope,plane:'workforce'}}]));assert.equal(c.settleHistory(last,[row]),true);
});
test('AF04 revoked/disposed sessions clear visible content and invalidate leases',()=>{
 const c=createAiController(scope);c.installRun(c.currentToken(),snapshot());const token=c.currentToken();c.setAccess('denied');assert.equal(c.getSnapshot().run,null);assert.equal(c.receive(token,{}),false);assert.throws(()=>c.edit('not allowed'));c.dispose();assert.throws(()=>c.setAccess('ready'));assert.equal(c.getSnapshot().access,'denied');
});
