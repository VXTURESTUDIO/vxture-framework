import {createHash,randomUUID} from 'node:crypto';
import {parseScope,sameScope,parseSubmitCommand,parseCancelCommand,parseConfirmationCommand,parseRunSnapshot,parseEvent,createRunProjection,applyEvent,requestCancellation,createConfirmationCommand,terminal} from '@vxturestudio/ai-framework/contracts';
import type {AiScope,RunSnapshot,SubmissionReceipt,Conversation} from '@vxturestudio/ai-framework/contracts';
import {AiServerError,type AiActor,type Operation,type ScopeDocument,type StoredRun,type StoredAction,type AiRuntimeConfig,type AiRuntimePorts,type CommandKind,type Command,type EventInput} from './types.js';
const fail=(code:ConstructorParameters<typeof AiServerError>[0]):never=>{throw new AiServerError(code);};
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
function id(raw:unknown):string{if(typeof raw!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/.test(raw))return fail('invalid');return raw;}
function integer(raw:number){if(!Number.isSafeInteger(raw)||raw<0)fail('invalid');return raw;}
export function createAiServer(config:AiRuntimeConfig,ports:AiRuntimePorts){
 const binding=Object.freeze({productId:id(config.productId),deploymentId:id(config.deploymentId),namespace:id(config.namespace)});
 const now=()=>{const value=(ports.clock??Date.now)();if(!Number.isSafeInteger(value)||value<1)fail('unavailable');return value;};
 function actor(raw:AiActor):AiActor{const scope=parseScope(raw.scope);if(scope.productId!==binding.productId||scope.deploymentId!==binding.deploymentId)fail('denied');return Object.freeze({principal:id(raw.principal),scope});}
 const key=(a:AiActor)=>'ai:'+hash([binding.namespace,a.principal,a.scope]);
 async function allowed(a:AiActor,op:Operation,run:RunSnapshot|null){if(await ports.authorize(a,op,run)!==true)fail('denied');}
 function decode(raw:string|null,scope:AiScope):ScopeDocument{
  if(raw===null)return {schemaVersion:1,scope,runs:[],actions:[],rejected:[],audit:[]};
  if(raw.length>16777216)fail('unavailable');
  const d=JSON.parse(raw) as ScopeDocument;
  if(d.schemaVersion!==1||!sameScope(parseScope(d.scope),scope)||!Array.isArray(d.runs)||d.runs.length>64||!Array.isArray(d.actions)||!Array.isArray(d.rejected)||d.actions.length+d.rejected.length>256||!Array.isArray(d.audit)||d.audit.length>512)fail('unavailable');
  for(const r of d.runs){r.snapshot=parseRunSnapshot(r.snapshot);if(!sameScope(r.snapshot.scope,scope)||r.events.length>128)fail('unavailable');for(const e of r.events){const event=parseEvent(e);if(event.runId!==r.snapshot.runId||!sameScope(event.scope,scope))fail('unavailable');}}
  for(const a of d.actions){const c=a.kind==='submit'?parseSubmitCommand(a.command):a.kind==='cancel'?parseCancelCommand(a.command):a.kind==='confirm'?parseConfirmationCommand(a.command):fail('unavailable');if(hash(c)!==a.digest||!sameScope(c.scope,scope)||!['queued','claimed','done','unknown'].includes(a.state)||!d.runs.some(r=>r.snapshot.runId===a.runId)||a.state==='claimed'&&(typeof a.token!=='string'||!Number.isSafeInteger(a.claimedAt)))fail('unavailable');}
  for(const a of d.rejected){const c=a.kind==='submit'?parseSubmitCommand(a.command):a.kind==='cancel'?parseCancelCommand(a.command):a.kind==='confirm'?parseConfirmationCommand(a.command):fail('unavailable');if(hash(c)!==a.digest||!sameScope(c.scope,scope))fail('unavailable');}
  if(new Set(d.runs.map(r=>r.snapshot.runId)).size!==d.runs.length||new Set([...d.actions,...d.rejected].map(a=>a.command.intentId)).size!==d.actions.length+d.rejected.length)fail('unavailable');
  return d;
 }
 async function read(a:AiActor){const record=await ports.store.load(key(a));return {version:record?.version??0,document:decode(record?.value??null,a.scope)};}
 function find(d:ScopeDocument,runId:string){return d.runs.find(r=>r.snapshot.runId===runId)??fail('not-found');}
 async function mutate<T>(a:AiActor,op:Operation,runId:string|null,change:(d:ScopeDocument)=>T,pickTarget?:(d:ScopeDocument)=>RunSnapshot|null):Promise<T>{
  await allowed(a,op,null);
  const {version,document:d}=await read(a);const target=runId?find(d,runId).snapshot:pickTarget?.(d)??null;
  await allowed(a,op,target);
  const result=change(d),entry={id:randomUUID(),at:now(),operation:op,runId};
  await ports.audit(a,Object.freeze(entry));await allowed(a,op,target);
  d.audit.push(entry);d.audit=d.audit.slice(-512);
  const value=JSON.stringify(d);if(value.length>16777216)fail('capacity');
  if(!await ports.store.compareExchange(key(a),version,value))fail('conflict');
  return result;
 }
 function append(r:StoredRun,eventInput:EventInput){
  const s=r.snapshot,uid=randomUUID();const event=parseEvent({schemaVersion:1,scope:s.scope,conversationId:s.conversationId,runId:s.runId,eventId:uid,seq:s.lastSeq+1,revision:s.revision+1,cursor:uid,occurredAt:now(),...eventInput});
  const projection=createRunProjection(s);const prepared=event.type==='cancel.accepted'?requestCancellation(projection,event.payload.intentId).projection:projection;
  const result=applyEvent(prepared,event);if(result.disposition!=='applied')fail('conflict');r.snapshot=result.projection.snapshot;r.events.push(event);r.events=r.events.slice(-128);return r.snapshot;
 }
 function submission(command:Command){if(!('expectedDraftVersion' in command))return fail('invalid');return command;}
 function receipt(action:StoredAction):SubmissionReceipt{const c=submission(action.command);return {schemaVersion:1,scope:c.scope,intentId:c.intentId,draftVersion:c.expectedDraftVersion,outcome:'committed'};}
 function commandTarget(d:ScopeDocument,c:Command){const previous=d.actions.find(x=>x.command.intentId===c.intentId);return previous?find(d,previous.runId).snapshot:c.conversationId?[...d.runs].reverse().find(r=>r.snapshot.conversationId===c.conversationId)?.snapshot??null:null;}
 async function command(rawActor:AiActor,kind:CommandKind,raw:unknown){
  const a=actor(rawActor),c=kind==='submit'?parseSubmitCommand(raw):kind==='cancel'?parseCancelCommand(raw):parseConfirmationCommand(raw);
  if(!sameScope(a.scope,c.scope))fail('denied');
  if(kind==='submit'&&'expectedDraftVersion'in c&&c.options&&await ports.authorizeOptions?.(a,c)!==true)fail('denied');
  if(kind==='submit'&&'expectedDraftVersion'in c&&c.attachments?.length&&await ports.authorizeAttachments?.(a,c)!==true)fail('denied');
  return mutate(a,kind==='confirm'?'confirm':kind==='cancel'?'cancel':'submit',kind==='submit'?null:('runId' in c?c.runId:null),d=>{
   const previous=d.actions.find(x=>x.command.intentId===c.intentId);
   if(d.rejected.some(x=>x.command.intentId===c.intentId))fail('conflict');
   if(previous){if(previous.kind!==kind||previous.digest!==hash(c))fail('conflict');const run=find(d,previous.runId).snapshot;return {receipt:kind==='submit'?receipt(previous):{intentId:c.intentId,outcome:kind==='confirm'?'resolved':'accepted'},snapshot:run};}
   if(d.actions.length+d.rejected.length>=256)fail('capacity');
   let r:StoredRun;
   if(kind==='submit'){
    const s=submission(c);if(d.runs.length>=64)fail('capacity');
    const conversationId=s.conversationId??randomUUID();
    const runs=d.runs.filter(v=>v.snapshot.conversationId===conversationId);
    if(s.conversationId&&!runs.length)fail('not-found');
    if(runs.some(v=>!terminal(v.snapshot.status)||d.actions.some(x=>x.runId===v.snapshot.runId&&['queued','claimed','unknown'].includes(x.state))))fail('conflict');
    const previousMessages=runs.flatMap(row=>row.snapshot.messages.filter(m=>m.role!=="system"));const seenMessages=new Map(previousMessages.map(m=>[m.id,m]));const inherited=[...seenMessages.values()].slice(-100);
    r={snapshot:parseRunSnapshot({schemaVersion:1,scope:a.scope,conversationId,runId:randomUUID(),revision:1,status:'queued',lastSeq:0,cursor:null,modelCompleted:false,cancellation:'none',confirmation:null,messages:[...inherited,{id:randomUUID(),revision:1,role:'user',state:'complete',text:s.text,...(s.attachments?.length?{attachments:s.attachments}:{})}],artifacts:[]}),events:[],submitIntent:c.intentId};d.runs.push(r);
   }else{
    if(!('runId' in c))return fail('invalid');r=find(d,c.runId);if(r.snapshot.conversationId!==c.conversationId||r.snapshot.revision!==c.expectedRevision)fail('conflict');
    if(kind==='confirm'){
     const confirmation=parseConfirmationCommand(c);const expected=createConfirmationCommand(createRunProjection(r.snapshot),confirmation.decision,now());if(hash(expected)!==hash(c))fail('conflict');
     append(r,{type:'confirmation.resolved',payload:{id:confirmation.confirmationId,version:confirmation.confirmationVersion,intentId:confirmation.intentId,state:confirmation.decision==='approve'?'approved':'rejected'}});
    }else {append(r,{type:'cancel.accepted',payload:{intentId:c.intentId}});for(const action of d.actions)if(action.runId===r.snapshot.runId&&action.kind!=='cancel'&&action.state==='queued')action.state='done';}
   }
   const action:StoredAction={id:randomUUID(),kind,digest:hash(c),command:c,runId:r.snapshot.runId,state:'queued',token:null,claimedAt:null};d.actions.push(action);
   return {receipt:kind==='submit'?receipt(action):{intentId:c.intentId,outcome:kind==='confirm'?'resolved':'accepted'},snapshot:r.snapshot};
  },d=>commandTarget(d,c));
 }
 async function snapshot(rawActor:AiActor,runId:string){const a=actor(rawActor);await allowed(a,'read',null);const r=find((await read(a)).document,id(runId));await allowed(a,'read',r.snapshot);return r.snapshot;}
 /** Bounded scope-local history; each run is authorized before any title is returned. */
 async function history(rawActor:AiActor){const a=actor(rawActor);await allowed(a,'read',null);const d=(await read(a)).document,rows:{conversation:Conversation;runId:string}[]=[];const seen=new Set<string>();
  for(const row of [...d.runs].reverse()){const snapshot=row.snapshot;await allowed(a,'read',snapshot);if(seen.has(snapshot.conversationId))continue;seen.add(snapshot.conversationId);const first=d.runs.find(r=>r.snapshot.conversationId===snapshot.conversationId)!;const user=first.snapshot.messages.find(m=>m.role==='user');rows.push({conversation:{schemaVersion:1,scope:a.scope,id:snapshot.conversationId,revision:snapshot.revision,title:(user?.text||user?.attachments?.[0]?.name||'Conversation').slice(0,256),updatedAt:row.events.at(-1)?.occurredAt??d.audit.find(e=>e.runId===snapshot.runId)?.at??1},runId:snapshot.runId});}
  await allowed(a,'read',null);return rows;
 }
 async function events(rawActor:AiActor,runId:string,cursor:string|null){
  const a=actor(rawActor);await allowed(a,'read',null);const r=find((await read(a)).document,id(runId));await allowed(a,'read',r.snapshot);
  if(cursor===r.snapshot.cursor)return {reset:false,snapshot:r.snapshot,events:[]};
  const index=cursor===null?-1:r.events.findIndex(e=>e.cursor===id(cursor));
  const reset=cursor!==null&&index<0||cursor===null&&r.events[0]?.seq!==1&&r.snapshot.lastSeq!==0;
  return {reset,snapshot:r.snapshot,events:reset?[]:r.events.slice(index+1)};
 }
 async function reconcileCommand(rawActor:AiActor,kind:CommandKind,raw:unknown){
  const a=actor(rawActor),c=kind==='submit'?parseSubmitCommand(raw):kind==='cancel'?parseCancelCommand(raw):parseConfirmationCommand(raw);if(!sameScope(a.scope,c.scope))fail('denied');
  return mutate(a,'reconcile','runId' in c?c.runId:null,d=>{
   const action=d.actions.find(x=>x.command.intentId===c.intentId),rejected=d.rejected.find(x=>x.command.intentId===c.intentId),found=action??rejected;
   if(found&&(found.kind!==kind||found.digest!==hash(c)))fail('conflict');
   // Absence alone is not proof: atomically fence a request still in flight.
   if(!found){if(d.actions.length+d.rejected.length>=256)fail('capacity');d.rejected.push({kind,digest:hash(c),command:c});}
   const s=action?find(d,action.runId).snapshot:'runId' in c?find(d,c.runId).snapshot:null;
   return {receipt:kind==='submit'?{schemaVersion:1,scope:c.scope,intentId:c.intentId,draftVersion:submission(c).expectedDraftVersion,outcome:action?'committed':'not-committed'} as SubmissionReceipt:{intentId:c.intentId,outcome:action?kind==='confirm'?'resolved':'accepted':kind==='confirm'?'not-committed':'not-accepted'},snapshot:s};
  },d=>commandTarget(d,c));
 }
 async function reconcileSubmission(a:AiActor,c:unknown){const result=await reconcileCommand(a,'submit',c);return {...result,receipt:result.receipt as SubmissionReceipt};}
 async function executeNext(rawActor:AiActor,signal:AbortSignal=new AbortController().signal){
  const a=actor(rawActor);let selected:StoredAction|null=null;
  // Cancellation must reach a product's abort port while the original executor is awaiting work.
  // Other work never overtakes a claimed/unknown action; cancellation itself is still claimed once.
  const nextAction=(d:ScopeDocument)=>d.actions.find(x=>x.state==='queued'&&!d.actions.some(y=>y.runId===x.runId&&(y.state==='unknown'||y.state==='claimed'&&(x.kind!=='cancel'||y.kind==='cancel'))));
  await mutate(a,'execute',null,d=>{
   const action=nextAction(d);
   if(!action)return;const r=find(d,action.runId);if(terminal(r.snapshot.status)){action.state='done';return;}
   action.state='claimed';action.token=randomUUID();action.claimedAt=now();selected=structuredClone(action);
  },d=>{const next=nextAction(d);return next?find(d,next.runId).snapshot:null;});
  const action=selected as StoredAction|null;if(!action)return false;
  const transition=async(input:EventInput)=>mutate(a,'execute',action.runId,d=>{const current=d.actions.find(x=>x.id===action.id)??fail('not-found');if(current.state!=='claimed'||current.token!==action.token)fail('conflict');if(signal.aborted)fail('recovery-required');return append(find(d,action.runId),input);});
  try{
   if(signal.aborted)fail('recovery-required');
   if(action.kind==='submit')await transition({type:'run.status',payload:{status:'running'}});
   const run=await snapshot(a,action.runId);await allowed(a,'execute',run);
   if(action.kind==='confirm'){
    const c=parseConfirmationCommand(action.command),confirmation=run.confirmation;
    if(run.status!=='running'||!confirmation||confirmation.id!==c.confirmationId||confirmation.version!==c.confirmationVersion||confirmation.intentId!==c.intentId||confirmation.state!==(c.decision==='approve'?'approved':'rejected')||c.decision==='approve'&&now()>=confirmation.expiresAt)fail('recovery-required');
   }
   const document=(await read(a)).document,original=document.actions.find(item=>item.kind==='submit'&&item.runId===action.runId)??fail('not-found'),originalSubmission=parseSubmitCommand(original.command);
   if(action.kind!=='cancel'&&originalSubmission.options&&await ports.authorizeOptions?.(a,originalSubmission)!==true)fail('denied');
    if(action.kind!=='cancel'&&originalSubmission.attachments?.length&&await ports.authorizeAttachments?.(a,originalSubmission)!==true)fail('denied');
   await ports.execute({actor:a,run,kind:action.kind,command:action.command,submission:originalSubmission,idempotencyKey:hash([key(a),action.id]),signal,emit:transition});
   await mutate(a,'execute',action.runId,d=>{const current=d.actions.find(x=>x.id===action.id)??fail('not-found');if(current.state!=='claimed'||current.token!==action.token)fail('conflict');const s=find(d,action.runId).snapshot;if(!terminal(s.status)&&s.status!=='awaiting-confirmation')fail('recovery-required');current.state='done';});
  }catch{
   // No retry or takeover: unknown external effects require product reconciliation.
   try{await mutate(a,'reconcile',action.runId,d=>{const current=d.actions.find(x=>x.id===action.id)??fail('not-found');if(current.state!=='claimed'||current.token!==action.token)fail('conflict');current.state='unknown';current.token=null;const r=find(d,action.runId);if(!terminal(r.snapshot.status)&&r.snapshot.status!=='outcome-unknown')append(r,{type:'run.status',payload:{status:'outcome-unknown'}});});}catch{/* Durable claimed state remains fenced if authority/storage is unavailable. */}
  }
  return true;
 }
 /** Explicit product evidence only; never resumes dispatch. CAS fences the original worker. */
 async function reconcileRun(rawActor:AiActor,runId:string,expectedRevision:number,resolved:unknown){
  const a=actor(rawActor),s=parseRunSnapshot(resolved);integer(expectedRevision);
  return mutate(a,'reconcile',id(runId),d=>{const r=find(d,runId);if(!sameScope(a.scope,s.scope)||s.runId!==runId||s.conversationId!==r.snapshot.conversationId||r.snapshot.revision!==expectedRevision||s.lastSeq<=r.snapshot.lastSeq||s.revision<=expectedRevision||!terminal(s.status))fail('conflict');const pending=d.actions.filter(x=>x.runId===runId&&['claimed','unknown'].includes(x.state));if(!pending.length)fail('conflict');r.snapshot=s;r.events=[];for(const p of pending){p.state='done';p.token=null;}return s;});
 }
 return Object.freeze({submit:(a:AiActor,c:unknown)=>command(a,'submit',c),confirm:(a:AiActor,c:unknown)=>command(a,'confirm',c),cancel:(a:AiActor,c:unknown)=>command(a,'cancel',c),snapshot,history,events,reconcileSubmission,reconcileCancel:(a:AiActor,c:unknown)=>reconcileCommand(a,'cancel',c),reconcileConfirmation:(a:AiActor,c:unknown)=>reconcileCommand(a,'confirm',c),executeNext,reconcileRun});
}
export type AiServer=ReturnType<typeof createAiServer>;
