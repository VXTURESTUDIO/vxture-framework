/** Scoped AI lifecycle composition. Transport, persistence, identity and tools remain host-owned. */
import {createAiController, type AiController, type AiCommandLease} from './index.js';
import {parseScope,sameScope,parseDraft,parseRunProjection,parseRunSnapshot,parseConversation,parseSubmitCommand,parseCancelCommand,parseConfirmationCommand,terminal,type AiScope,type Draft,type RunProjection,type Conversation,type RunSnapshot,type SubmitCommand,type CancelCommand,type ConfirmationCommand} from '../contracts/index.js';
export interface AiDiscussion {readonly key:string;readonly label:string;readonly revision:string|null}
export interface AiHistoryEntry {readonly conversation:Conversation;readonly runId:string;readonly discussion:AiDiscussion}
export interface AiSessionAdapter {
 submit(command:SubmitCommand,discussion:AiDiscussion,signal:AbortSignal):Promise<{receipt:unknown;snapshot:RunSnapshot}>;
 cancel(command:CancelCommand,signal:AbortSignal):Promise<{receipt:unknown;snapshot:RunSnapshot}>;
 confirm(command:ConfirmationCommand,signal:AbortSignal):Promise<{receipt:unknown;snapshot:RunSnapshot}>;
 reconcileSubmit(command:SubmitCommand,signal:AbortSignal):Promise<{receipt:unknown;snapshot:RunSnapshot|null}>;
 reconcileCancel(command:CancelCommand,signal:AbortSignal):Promise<{receipt:unknown;snapshot:RunSnapshot}>;
 reconcileConfirmation(command:ConfirmationCommand,signal:AbortSignal):Promise<{receipt:unknown;snapshot:RunSnapshot}>;
 snapshot(runId:string,signal:AbortSignal):Promise<RunSnapshot>;
 history(signal:AbortSignal):Promise<readonly AiHistoryEntry[]>;
}
type Pending={readonly kind:'submit';readonly command:SubmitCommand}|{readonly kind:'cancel';readonly command:CancelCommand}|{readonly kind:'confirmation';readonly command:ConfirmationCommand};
export interface AiSavedView {readonly draft:Draft;readonly run:RunProjection|null;readonly pending:Pending|null;readonly discussion:AiDiscussion}
export interface AiSessionJournal {read(scope:AiScope):{readonly active:string;readonly views:Readonly<Record<string,AiSavedView>>}|null;write(scope:AiScope,value:{readonly active:string;readonly views:Readonly<Record<string,AiSavedView>>}):void}
export interface AiSessionState {readonly status:'loading'|'ready'|'unavailable';readonly busy:boolean;readonly error:string|null;readonly discussion:AiDiscussion;readonly history:readonly AiHistoryEntry[]}
const freeze=<T>(v:T):T=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.freeze(v);for(const child of Object.values(v))freeze(child);}return v;};
function discussion(raw:AiDiscussion):AiDiscussion{if(!raw||typeof raw.key!=='string'||!raw.key||raw.key.length>160||typeof raw.label!=='string'||!raw.label||raw.label.length>256||raw.revision!==null&&(typeof raw.revision!=='string'||raw.revision.length>128))throw Error('Invalid discussion');return freeze({...raw});}
/** One controller per verified scope. Modes never own transport or dispatch commands on mount. */
export function createAiSession(options:{scope:AiScope;adapter:AiSessionAdapter;journal:AiSessionJournal;discussion:AiDiscussion}){
 const scope=parseScope(options.scope),adapter=options.adapter,controller=createAiController(scope),listeners=new Set<()=>void>(),controllers=new Set<AbortController>();let active='$new',views:Record<string,AiSavedView>=Object.create(null),pending:Pending|null=null,disposed=false,initialized=false,writing=false,busy=false,epoch=0;
 let initialization:Promise<void>|null=null;
 let state:AiSessionState=freeze({status:'loading',busy:false,error:null,discussion:discussion(options.discussion),history:[]});
 const emit=(patch:Partial<AiSessionState>)=>{if(disposed)return;state=freeze({...state,...structuredClone(patch)});for(const f of listeners)f();};
 const signal=()=>{const current=epoch,abort=new AbortController();controllers.add(abort);return {current,abort,done:()=>controllers.delete(abort),accept:()=>!disposed&&epoch===current&&!abort.signal.aborted};};
 function save(){if(!initialized||writing||disposed)return;const current=controller.getSnapshot();if(!pending&&(current.draft.status==='submitting'||current.run?.cancelRequest!=='none'&&current.run?.cancelRequest!==undefined||current.run?.confirmationRequest!=='none'&&current.run?.confirmationRequest!==undefined))return;
  views[active]={draft:current.draft,run:current.run,pending,discussion:state.discussion};options.journal.write(scope,{active,views});
 }
 const unsubscribe=controller.subscribe(()=>{if(initialized&&!writing){try{save();}catch{emit({error:'storage'});writing=true;try{controller.setAccess('denied');}finally{writing=false;}}}});
 function validated(raw:ReturnType<AiSessionJournal['read']>){if(!raw||typeof raw.active!=='string'||!raw.views||Object.keys(raw.views).length>64||!Object.hasOwn(raw.views,raw.active))throw Error('Invalid AI journal');
  const parsed:Record<string,AiSavedView>=Object.create(null);for(const [key,value]of Object.entries(raw.views)){const draft=parseDraft(value.draft),run=value.run===null?null:parseRunProjection(value.run),focus=discussion(value.discussion);if(!sameScope(draft.scope,scope)||key!==(draft.conversationId??'$new')||run&&(!sameScope(run.snapshot.scope,scope)||run.snapshot.conversationId!==draft.conversationId))throw Error('AI journal scope mismatch');let command:Pending|null=null;
   if(value.pending){const p=value.pending;if(p.kind==='submit')command={kind:p.kind,command:parseSubmitCommand(p.command)};else if(p.kind==='cancel')command={kind:p.kind,command:parseCancelCommand(p.command)};else if(p.kind==='confirmation')command={kind:p.kind,command:parseConfirmationCommand(p.command)};else throw Error();if(!sameScope(command.command.scope,scope)||command.kind==='submit'&&(command.command.intentId!==draft.intentId||command.command.expectedDraftVersion!==draft.version||command.command.text!==draft.text||JSON.stringify(command.command.attachments??[])!==JSON.stringify(draft.attachments??[]))||command.kind!=='submit'&&command.command.runId!==run?.snapshot.runId)throw Error('AI journal command mismatch');}
   parsed[key]={draft,run,pending:command,discussion:focus};
  }return {active:raw.active,views:parsed};
 }
 async function initializeOnce(){if(initialized||disposed)return;try{const saved=options.journal.read(scope);if(saved){const value=validated(saved);active=value.active;views=value.views;const current=views[active]!;pending=current.pending;emit({discussion:current.discussion});controller.selectConversation(current.draft.conversationId);controller.restoreDraft(current.draft);
    if(current.run){const fresh=parseRunSnapshot(await adapter.snapshot(current.run.snapshot.runId,new AbortController().signal));if(disposed)return;if(!sameScope(fresh.scope,scope)||fresh.conversationId!==current.draft.conversationId)throw Error();controller.restoreProjection(current.run);if(!pending)controller.recover(controller.currentToken(),fresh);}
   }initialized=true;emit({status:'ready'});if(pending)await recover();else save();
  }catch{if(!disposed){initialized=true;emit({status:'unavailable',error:'restore'});controller.setAccess('denied');}}
 }
 function runAllowed(){return initialized&&!disposed&&!busy&&state.status==='ready'&&controller.getSnapshot().access==='ready';}
 function install(snapshot:RunSnapshot,token:number){const prior=active;if(!controller.installRun(token,snapshot))throw Error('Stale AI response');active=snapshot.conversationId;if(prior==='$new')delete views[prior];}
 function finish(result:{receipt:unknown;snapshot:RunSnapshot|null},kind:Pending['kind'],token:number){
  writing=true;try{if(kind==='submit'){if(!controller.settleSubmission(token,result.receipt))return;if(result.snapshot)install(result.snapshot,token);}
  else {if(!result.snapshot)throw Error();controller.recover(token,result.snapshot,kind==='cancel'?result.receipt:null,kind==='confirmation'?result.receipt:null);}}finally{writing=false;}
  // Unknown receipts must retain the original command and fence further writes.
  const current=controller.getSnapshot();if(current.draft.status==='outcome-unknown'||current.run&&current.run.sync!=='current')return;
  pending=null;save();
 }
 async function dispatch<T extends SubmitCommand|CancelCommand|ConfirmationCommand>(kind:Pending['kind'],lease:AiCommandLease<T>){if(!runAllowed()||pending)throw Error('AI session busy');busy=true;emit({busy:true,error:null});pending={kind,command:lease.command} as Pending;try{save();}catch{pending=null;busy=false;emit({busy:false,error:'storage'});controller.setAccess('denied');return;}
  const task=signal();try{const result=kind==='submit'?await adapter.submit(lease.command as SubmitCommand,state.discussion,task.abort.signal):kind==='cancel'?await adapter.cancel(lease.command as CancelCommand,task.abort.signal):await adapter.confirm(lease.command as ConfirmationCommand,task.abort.signal);if(!task.accept())return;finish(result,kind,lease.token);}
  catch{if(task.accept()){try{controller.unknown(lease.token,kind);}catch{}emit({error:'unknown'});try{save();}catch{emit({error:'storage'});}}}
  finally{task.done();busy=false;if(task.accept())emit({busy:false});}
 }
 async function recover(){if(!runAllowed())return;busy=true;emit({busy:true,error:null});const task=signal();try{const token=controller.currentToken();if(pending){const p=pending;const result=p.kind==='submit'?await adapter.reconcileSubmit(p.command,task.abort.signal):p.kind==='cancel'?await adapter.reconcileCancel(p.command,task.abort.signal):await adapter.reconcileConfirmation(p.command,task.abort.signal);if(!task.accept())return;finish(result,p.kind,token);}else{const run=controller.getSnapshot().run;if(run){const snapshot=await adapter.snapshot(run.snapshot.runId,task.abort.signal);if(!task.accept())return;controller.recover(token,snapshot);save();}}}
  catch{if(task.accept()){controller.disconnect();emit({error:'recovery'});}}
  finally{task.done();busy=false;if(task.accept())emit({busy:false});}
 }
 async function history(){if(!runAllowed())return;const lease=controller.beginHistory(),task=signal();try{const rows=await adapter.history(task.abort.signal);if(!task.accept())return;if(rows.length>64)throw Error();for(const row of rows){const conv=parseConversation(row.conversation);if(!sameScope(conv.scope,scope)||typeof row.runId!=='string')throw Error();discussion(row.discussion);}controller.settleHistory(lease,rows.map(r=>r.conversation));emit({history:rows});}catch{if(task.accept())controller.settleHistory(lease,null);}finally{task.done();}}
 async function select(id:string|null,focus=options.discussion){if(!runAllowed()||pending)return;const previous=controller.getSnapshot();if(previous.run&&(!terminal(previous.run.snapshot.status)||previous.run.sync!=='current')){emit({error:'running'});return;}try{save();}catch{emit({error:'storage'});return;}const key=id??'$new',entry=views[key],row=state.history.find(r=>r.conversation.id===id);if(id&&!entry&&!row){emit({error:'missing'});return;}epoch++;busy=true;emit({busy:true});writing=true;
  try{controller.edit('');controller.setAttachments([]);controller.selectConversation(id);active=key;emit({discussion:entry?.discussion??row?.discussion??discussion(focus),error:null});if(entry)controller.restoreDraft(entry.draft);const runId=entry?.run?.snapshot.runId??row?.runId;if(runId){const task=signal();const fresh=await adapter.snapshot(runId,task.abort.signal);task.done();if(!task.accept())return;controller.restoreRun(fresh);}save();}
  catch{emit({error:'restore'});controller.setAccess('denied');}finally{writing=false;busy=false;emit({busy:false});try{save();}catch{emit({error:'storage'});}}
 }
 return Object.freeze({controller,getSnapshot:()=>state,subscribe(f:()=>void){listeners.add(f);return()=>{listeners.delete(f);};},initialize(){return initialization??=initializeOnce();},recover,history,select,
  submit:(lease:AiCommandLease<SubmitCommand>)=>dispatch('submit',lease),cancel:(lease:AiCommandLease<CancelCommand>)=>dispatch('cancel',lease),confirm:(lease:AiCommandLease<ConfirmationCommand>)=>dispatch('confirmation',lease),
  setDiscussion(focus:AiDiscussion){if(!runAllowed())return;const current=controller.getSnapshot();if(current.conversationId||current.draft.text||current.draft.attachments?.length||pending||current.run)return;emit({discussion:discussion(focus)});save();},
  disconnect(){if(!disposed)controller.disconnect();},dispose(){if(disposed)return;try{save();}catch{}disposed=true;epoch++;for(const abort of controllers)abort.abort();controllers.clear();unsubscribe();controller.dispose();listeners.clear();},
 });
}
export type AiSession=ReturnType<typeof createAiSession>;
