import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecordWorkflow, WorkflowError, parseWorkflowQuery, workflowHref, DEFAULT_WORKFLOW_QUERY as query } from '../packages/framework/dist/pages/index.js';
const context={plane:'customer',scopeKey:'workspace-one',generation:1};
const item=(id='one',revision='1')=>({id,revision,title:'Plan',actions:'First\nSecond'});
const model={parseRecord:raw=>{if(typeof raw?.title!=='string')throw Error();return raw;},parseDraft:raw=>{if(typeof raw?.title!=='string')throw Error();return raw;},parseOutput:raw=>{if(!Array.isArray(raw?.actions))throw Error();return raw;},draft:r=>({title:r.title,actions:r.actions}),validate:d=>d.title.trim()?{}:{title:'Title required'}};
function persistence(){const values=new Map(),key=(c,id)=>JSON.stringify(c)+id;return {requests:c=>structuredClone(values.get(key(c,'requests'))??[]),remember(c,r){values.set(key(c,'requests'),[...this.requests(c),structuredClone(r)]);},forget(c,id){values.set(key(c,'requests'),this.requests(c).filter(r=>r.requestId!==id));},draft:(c,id)=>structuredClone(values.get(key(c,id))??null),writeDraft(c,id,value){values.set(key(c,id),structuredClone(value));}};}
function fixture(overrides={},storage=persistence(),scope=context){let record=item(),calls=0,last=null;const adapter={async list(c,q){return {items:[record],total:1,page:q.page,pageSize:3};},async read(c,id){return {...record,id};},async save(c,r,d){calls++;last=r;record={...record,...d,revision:String(Number(record.revision)+1)};return {...c,...r,status:'succeeded',progress:100,revision:record.revision,item:record};},async execute(c,r){calls++;last=r;return {...c,...r,status:'running',progress:25,item:record};},async receipt(c,r){return {...c,...r,status:'succeeded',progress:100,revision:'2',item:{...record,revision:'2'},output:{actions:['First','Second']}};},...overrides};let keys=0;const controller=createRecordWorkflow({context:scope,adapter,model,persistence:storage,requestId:()=>`request-${++keys}`});return {controller,storage,adapter,calls:()=>calls,last:()=>last};}

test('workflow routes preserve only bounded list state and reject arbitrary return destinations',()=>{
  const q=parseWorkflowQuery(new URLSearchParams('q=plan&status=ready&page=2&sort=title&returnTo=https://foreign.example'),['ready']);
  assert.equal(workflowHref('/frame/work','edit',q,'one'),'/frame/work/edit?q=plan&status=ready&sort=title&page=2&record=one');
  assert.deepEqual(parseWorkflowQuery(new URLSearchParams('q=%00plan&status=foreign&page=-1&sort=unsafe'),['ready']),{q:'plan',status:'all',page:1,sort:'updated'});
  for(const base of ['//foreign','https://foreign','/frame/work?returnTo=foreign','/frame/../operations'])assert.throws(()=>workflowHref(base,'detail',q,'one'));
  assert.throws(()=>workflowHref('/frame/work','detail',q));
  assert.throws(()=>workflowHref('/frame/work','result',q,'one','bad/request'));
  assert.throws(()=>workflowHref('/frame/work','collection',{...q,page:0}));
});
test('invalid object navigation cancels a late prior read and receipts project only the declared envelope',async()=>{
  let resolve;const f=fixture({read:()=>new Promise(done=>{resolve=done;})});const pending=f.controller.open('one');await f.controller.open('bad/id');resolve(item());await pending;assert.equal(f.controller.getSnapshot().record.status,'missing');assert.equal(f.controller.getSnapshot().draft,null);
  const second=fixture({execute:async(c,r)=>({...c,...r,status:'succeeded',progress:100,revision:'2',item:item('one','2'),output:{actions:['A']},unexpectedSecret:'must-not-cross'})});await second.controller.open('one');await second.controller.execute();assert.equal(Object.hasOwn(second.controller.getSnapshot().command,'unexpectedSecret'),false);
});
test('historical results stay tied to their own version without rolling a newer record or draft back',async()=>{
  const f=fixture({read:async()=>item('one','5'),receipt:async(c,r)=>({...c,...r,status:'succeeded',progress:100,revision:'3',item:{...item('one','3'),title:'Historical title'},output:{actions:['Historical action']}})});
  await f.controller.open('one');await f.controller.recover('historical-request');const state=f.controller.getSnapshot();assert.equal(state.record.data.revision,'5');assert.equal(state.draft.revision,'5');assert.equal(state.command.item.title,'Historical title');assert.equal(state.command.revision,'3');
});
test('query and object reads reject late completions and expose explicit denied/missing states',async()=>{
  const reads=new Map(),lists=new Map();const f=fixture({read:(c,id,signal)=>new Promise(resolve=>reads.set(id,{resolve,signal})),list:(c,q,signal)=>new Promise(resolve=>lists.set(q.q,{resolve,signal}))});
  const a=f.controller.open('one'),b=f.controller.open('two');assert.equal(reads.get('one').signal.aborted,true);
  reads.get('two').resolve(item('two'));await b;reads.get('one').resolve(item());await a;assert.equal(f.controller.getSnapshot().record.data.id,'two');
  const first=f.controller.list({...query,q:'old'}),second=f.controller.list({...query,q:'new'});
  lists.get('new').resolve({items:[item('two')],total:1,page:1,pageSize:3});await second;lists.get('old').resolve({items:[item()],total:1,page:1,pageSize:3});await first;assert.equal(f.controller.getSnapshot().collection.data.items[0].id,'two');
  f.adapter.read=async()=>{throw new WorkflowError('denied');};await f.controller.open('one');assert.equal(f.controller.getSnapshot().record.status,'denied');
  await f.controller.open('../foreign');assert.equal(f.controller.getSnapshot().record.status,'missing');
});
test('validation, conflict, reload and explicit draft rebase form one CAS save path',async()=>{
  let revision='1';const f=fixture({read:async()=>item('one',revision),save:async(c,r,d)=>{if(r.revision!==revision)throw new WorkflowError('conflict');revision=String(Number(revision)+1);return {...c,...r,status:'succeeded',progress:100,revision,item:{...item('one',revision),...d}};}});
  await f.controller.open('one');f.controller.edit({title:'',actions:'A'});assert.equal(await f.controller.save(),false);assert.equal(f.controller.getSnapshot().fields.title,'Title required');
  f.controller.edit({title:'My draft',actions:'A'});revision='2';await f.controller.save();assert.equal(f.controller.getSnapshot().error,'conflict');assert.equal(f.controller.getSnapshot().draft.value.title,'My draft');
  await f.controller.open('one');assert.equal(f.controller.getSnapshot().draft.revision,'1');assert.equal(f.controller.getSnapshot().record.data.revision,'2');assert.equal(await f.controller.save(),false);
  f.controller.rebase();assert.equal(f.controller.getSnapshot().draft.revision,'2');await f.controller.save();assert.equal(f.controller.getSnapshot().record.data.revision,'3');assert.equal(f.controller.getSnapshot().dirty,false);assert.equal(f.storage.draft(context,'one'),null);
});
test('unknown execution survives a new controller and queries exactly the original request without replay',async()=>{
  let writes=0,request;const storage=persistence(),f=fixture({execute:async(c,r)=>{writes++;request=r;throw Error('response lost');}},storage);
  await f.controller.open('one');await f.controller.execute();assert.equal(f.controller.getSnapshot().command.status,'unknown');assert.equal(await f.controller.execute(),false);assert.equal(writes,1);f.controller.dispose();
  let queried;const second=fixture({receipt:async(c,r)=>{queried=r;return {...c,...r,status:'succeeded',progress:100,revision:'2',item:item('one','2'),output:{actions:['A']}};}},storage);await second.controller.open('one');assert.equal(second.controller.getSnapshot().command.status,'unknown');await second.controller.recover();assert.deepEqual(queried,request);assert.equal(writes,1);assert.equal(second.controller.getSnapshot().command.status,'succeeded');assert.equal(storage.requests(context).length,0);
});
test('unknown save retains its local draft across refresh and accepts only its correlated receipt',async()=>{
  const storage=persistence(),f=fixture({save:async()=>{throw Error();}},storage);await f.controller.open('one');f.controller.edit({title:'New plan',actions:'A'});await f.controller.save();f.controller.dispose();
  const second=fixture({},storage);await second.controller.open('one');assert.equal(second.controller.getSnapshot().draft.value.title,'New plan');
  second.adapter.receipt=async(c,r)=>({...c,...r,plane:'workforce',status:'succeeded',progress:100,revision:'2',item:item('one','2')});await second.controller.recover();assert.equal(second.controller.getSnapshot().command.status,'unknown');assert.equal(storage.requests(context).length,1);
  second.adapter.receipt=async(c,r)=>({...c,...r,status:'succeeded',progress:100,revision:'2',item:{...item('one','2'),title:'New plan'}});await second.controller.recover();assert.equal(second.controller.getSnapshot().dirty,false);assert.equal(second.controller.getSnapshot().record.data.title,'New plan');
});
test('storage failure blocks dispatch, terminal persistence failure remains recoverable and snapshots cannot be mutated',async()=>{
  const storage=persistence(),f=fixture({},storage);await f.controller.open('one');const snapshot=f.controller.getSnapshot();assert.throws(()=>{snapshot.record.data.title='Foreign';},TypeError);
  storage.remember=()=>{throw Error();};assert.equal(await f.controller.execute(),false);assert.equal(f.calls(),0);assert.equal(f.controller.getSnapshot().error,'persistence');
  const s=persistence(),g=fixture({},s);await g.controller.open('one');g.controller.edit({title:'New',actions:'A'});s.writeDraft=()=>{throw Error();};await g.controller.save();assert.equal(g.controller.getSnapshot().command.status,'unknown');assert.equal(s.requests(context).length,1);
});
test('busy commands cannot double dispatch; receipt progress and terminal outcomes never regress',async()=>{
  let resolve,writes=0;const f=fixture({execute:(c,r)=>{writes++;return new Promise(done=>{resolve=()=>done({...c,...r,status:'running',progress:70,item:item()});});}});await f.controller.open('one');const pending=f.controller.execute();assert.equal(await f.controller.execute(),false);resolve();await pending;assert.equal(writes,1);
  f.adapter.receipt=async(c,r)=>({...c,...r,status:'running',progress:25});await f.controller.recover();assert.equal(f.controller.getSnapshot().command.progress,70);
  f.adapter.receipt=async(c,r)=>({...c,...r,status:'failed',progress:100,revision:'2',item:item('one','2')});await f.controller.recover();assert.equal(f.controller.getSnapshot().command.status,'failed');assert.equal(f.controller.getSnapshot().draft.revision,'2');
  await f.controller.recover(f.controller.getSnapshot().command.requestId);assert.equal(f.controller.getSnapshot().command.status,'failed');
});
test('scope, plane and generation separate drafts; disposal drops late writes and no automatic retry is scheduled',async()=>{
  const storage=persistence(),first=fixture({},storage);await first.controller.open('one');first.controller.edit({title:'Private',actions:'A'});
  for(const scope of [{...context,plane:'workforce'},{...context,scopeKey:'workspace-two'},{...context,generation:2}]){const next=fixture({},storage,scope);await next.controller.open('one');assert.equal(next.controller.getSnapshot().dirty,false);assert.equal(next.controller.getSnapshot().draft.value.title,'Plan');next.controller.dispose();}
  let resolve;const late=fixture({save:(c,r,d)=>new Promise(done=>{resolve=()=>done({...c,...r,status:'succeeded',progress:100,revision:'2',item:{...item('one','2'),...d}});})},storage);await late.controller.open('one');const save=late.controller.save();late.controller.dispose();resolve();await save;assert.equal(storage.requests(context).length,1);assert.equal(storage.draft(context,'one').value.title,'Private');
});
