"use client";
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from 'react';
import { AgentAvatar, Banner, Button, Icon, Input, Popover, PopoverContent, PopoverTrigger,
  ShellPanelRow, ShellPanelSection, ShellPanelToolbar, ShellPanelContext, StatusBadge,
  ConversationComposer, ConversationComposerActions, ConversationMessage, ConversationOperation, ConversationProgress, ConversationTranscript,
  InputGroupTextarea, useInputSuggestion, ViewLayout, PanelCard, EmptyState, DetailList, DetailRow } from '@vxture/design-system';
import { terminal, type Message, type RunStatus, type SubmitCommand, type CancelCommand, type ConfirmationCommand } from '../contracts/index.js';
import type { AiController, AiCommandLease } from '../controller/index.js';
import {AiAttachmentComposer,AiAttachmentRows,type AiAttachmentControls} from './attachment-controls.js';
export type {AiAttachmentControls} from './attachment-controls.js';
import {AiModeMenu,AiSkillPicker,isModeEnabled,type AiExecutionControls} from './execution-controls.js';
export type {AiExecutionControls} from './execution-controls.js';

export interface AiPanelLabels {
  readonly title:string; readonly history:string; readonly historySearch:string; readonly historyEmpty:string; readonly historyUnavailable:string;
  readonly loading:string; readonly newConversation:string; readonly context:string; readonly noContext:string;
  readonly greeting:string; readonly greetingHint:string; readonly input:string; readonly send:string; readonly acceptSuggestion?:string;
  readonly submitUnknown:string; readonly submitFailed:string; readonly denied:string; readonly revalidating:string;
  readonly recover:string; readonly disconnected:string; readonly recoveryRequired:string; readonly modelCompleted:string;
  readonly approve:string; readonly reject:string; readonly expired:string; readonly confirmation:string; readonly confirming:string;
  readonly slowProgress?:string;
  readonly cancel:string; readonly cancelling:string; readonly artifact:string; readonly newMessages:string;
  readonly sample:string; readonly sampleHint?:string; readonly moreHistory:string; readonly unsent:string; readonly moreActions?:string;
  readonly roles:Readonly<Record<Message['role'],string>>; readonly statuses:Readonly<Record<RunStatus,string>>;
}
export const EN_AI_LABELS:AiPanelLabels=Object.freeze({title:'Assistant',history:'Task history',historySearch:'Search tasks',historyEmpty:'No tasks yet',historyUnavailable:'Task history unavailable',loading:'Loading',newConversation:'New conversation',context:'Discussion focus',noContext:'No page context',greeting:'What shall we work on?',greetingHint:'Describe your goal, or continue a task from history.',input:'Message',send:'Send message',submitUnknown:'Submission outcome unknown. Check the original intent before sending again.',submitFailed:'Message was not committed. Your draft is preserved.',denied:'AI access unavailable',revalidating:'Checking current access',recover:'Check status',disconnected:'Connection interrupted; the task may still be running.',recoveryRequired:'Reconciliation required before further actions.',modelCompleted:'Response generated; the task is still running.',approve:'Approve',reject:'Reject',expired:'Confirmation expired',confirmation:'Review operation',confirming:'Confirmation submitted',cancel:'Request cancellation',cancelling:'Cancellation requested',artifact:'Open artifact',newMessages:'New messages',sample:'Sample data',moreHistory:'Load more tasks',unsent:'Save or explicitly discard the draft before switching tasks.',roles:{user:'You',assistant:'Assistant',tool:'Tool result',system:'Notice'},statuses:{queued:'Queued',running:'Running','awaiting-confirmation':'Awaiting confirmation',cancelling:'Cancelling',succeeded:'Completed',partial:'Partially completed',failed:'Failed',cancelled:'Cancelled','outcome-unknown':'Outcome unknown'}});
export interface AiPanelProps {
  readonly controller:AiController; readonly labels?:AiPanelLabels; readonly agentName:string;
  readonly toolbarTitle?:string;
  readonly autoFocusComposer?:boolean;
  /** Host-supplied preview text. Accepting it edits the draft without submitting. */
  readonly suggestedPrompt?:string;
  readonly onEscape?:()=>void;
  readonly contextLabel?:string; readonly contextActions?:ReactNode; readonly headerActions?:ReactNode;
  /** Host-owned execution policy/control, never a cosmetic model-mode switch. */
  readonly headerStatus?:ReactNode;
  readonly headerLeadingActions?:ReactNode;
  /** Framework confirmation modes and host skills. Selections are frozen into the next command. */
  readonly execution?:AiExecutionControls;
  readonly attachments?:AiAttachmentControls;
  /** Presentation-only affordance for future model or route selection. */
  readonly modelSettingsPlaceholder?:{readonly label:string;readonly hint:string};
  readonly voicePlaceholder?:{readonly label:string;readonly hint:string};
  readonly composerTools?:ReactNode; readonly sample?:boolean;
  /** Host journal preserves each conversation draft before switching. */
  readonly preserveDrafts?:boolean;
  readonly busy?:boolean;
  readonly artifactStates?:Readonly<Record<string,string>>;
  /** Product-reviewed operation details/diff; never model-supplied executable markup. */
  readonly confirmationDetails?:ReactNode;
  readonly now:number; readonly createIntent:()=>string;
  /** Dispatch completion is not a receipt. The host settles using controller methods. */
  readonly onSubmit:(lease:AiCommandLease<SubmitCommand>)=>void|Promise<void>;
  readonly onCancel?:(lease:AiCommandLease<CancelCommand>)=>void|Promise<void>;
  readonly onConfirm?:(lease:AiCommandLease<ConfirmationCommand>)=>void|Promise<void>;
  readonly onRecover?:()=>void; readonly onHistory?:()=>void; readonly hasMoreHistory?:boolean;
  readonly onMoreHistory?:()=>void; readonly onSelectConversation?:(id:string)=>void;
  readonly onNewConversation?:()=>void; readonly onArtifact?:(reference:string)=>void;
  /** Trusted product renderer. Return null to omit an entry. By default, system records stay out of the transcript. */
  readonly renderMessage?:(message:Message)=>ReactNode;
}
const PROGRESS_NOTICE_DELAY_MS=30_000;
const MAX_COMPOSER_LENGTH=32_768;

function plainKey(event:KeyboardEvent) {
  return !event.altKey&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey;
}

function handledKey(event:KeyboardEvent) {
  return event.defaultPrevented||event.nativeEvent.isComposing||event.nativeEvent.keyCode===229;
}

export function AiPanel(props:AiPanelProps) {
  const {controller,agentName,now}=props,labels=props.labels??EN_AI_LABELS;
  const state=useSyncExternalStore(controller.subscribe,controller.getSnapshot,controller.getSnapshot);
  // Identity remounts only the AI view; product pages and the controller stay host-owned.
  const identity=JSON.stringify([state.scope,state.conversationId]);
  return <PanelView key={identity} {...props} labels={labels} agentName={agentName} now={now}/>;
}
function PanelView(props:AiPanelProps & {readonly labels:AiPanelLabels}) {
  const {controller,labels:l}=props,state=useSyncExternalStore(controller.subscribe,controller.getSnapshot,controller.getSnapshot);
  const {run,draft}=state, snapshot=run?.snapshot;
  const [attachmentBusy,setAttachmentBusy]=useState(false);
  const [historyOpen,setHistoryOpen]=useState(false),[filter,setFilter]=useState(''),[bottom,setBottom]=useState(true),[switchWarning,setSwitchWarning]=useState(false);
  const transcript=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null),composing=useRef(false);
  const [recalledId,setRecalledId]=useState<string|null>(null);
  const prompts=snapshot?.messages.filter(message=>message.role==='user'&&message.state==='complete'&&message.text.trim())??[];
  const recalledIndex=recalledId===null?-1:prompts.findIndex(message=>message.id===recalledId);
  const text=prompts[recalledIndex]?.text??draft.text;
  const ready=state.access==='ready', unresolved=!!run&&(!terminal(run.snapshot.status)||run.sync!=='current');
  const locked=!ready||!!props.busy||['submitting','outcome-unknown'].includes(draft.status);
  const modeUnavailable=props.execution && !isModeEnabled(props.execution,props.execution.value.confirmationMode);
  const sendDisabled=locked||unresolved||attachmentBusy||modeUnavailable||(!text.trim()&&!draft.attachments?.length)||draft.context!=='current';
  const following=useRef(true);
  useEffect(()=>{
    if(!props.autoFocusComposer||!ready) return;
    const frame=requestAnimationFrame(()=>input.current?.focus({preventScroll:true}));
    return ()=>cancelAnimationFrame(frame);
  },[props.autoFocusComposer,ready]);
  useEffect(()=>{const el=transcript.current;if(el&&following.current)el.scrollTop=el.scrollHeight;},[snapshot?.revision]);
  const dispatch=<T extends SubmitCommand|CancelCommand|ConfirmationCommand,>(kind:'submit'|'cancel'|'confirmation',action:()=>AiCommandLease<T>,callback:(lease:AiCommandLease<T>)=>void|Promise<void>)=>{
    const lease=action();
    try { void Promise.resolve(callback(lease)).catch(()=>{try{controller.unknown(lease.token,kind);}catch{/* A matching receipt may already have settled. */}}); }
    catch {try{controller.unknown(lease.token,kind);}catch{/* No re-dispatch. */}}
  };
  const send=()=>{
    if(sendDisabled) return;
    if(recalledIndex>=0) {
      controller.edit(text);
      setRecalledId(null);
    }
    input.current?.focus({preventScroll:true});
    dispatch('submit',()=>controller.beginSubmission(props.createIntent(),props.execution?.value),props.onSubmit);
  };
  const handleComposerKey=(event:KeyboardEvent<HTMLTextAreaElement>)=>{
    const field=event.currentTarget;
    if(field.readOnly||handledKey(event)) return;
    if(event.key==='Enter'&&!event.shiftKey&&!event.altKey) {
      event.preventDefault();
      if(!event.repeat) field.form?.requestSubmit();
      return;
    }
    if(!plainKey(event)||field.selectionStart!==field.selectionEnd) return;
    const atEnd=field.selectionEnd===field.value.length;
    const caret=field.selectionStart;
    const previous=event.key==='ArrowUp'&&prompts.length>0&&
      (!field.value.slice(0,caret).includes('\n')||recalledIndex>=0&&atEnd);
    const next=event.key==='ArrowDown'&&recalledIndex>=0&&!field.value.slice(caret).includes('\n');
    if(!previous&&!next) return;
    event.preventDefault();
    const index=previous?Math.max(0,(recalledIndex<0?prompts.length:recalledIndex)-1):recalledIndex+1;
    const prompt=prompts[index];
    setRecalledId(prompt?.id??null);
    const nextText=prompt?.text??draft.text;
    if(nextText===field.value) field.setSelectionRange(nextText.length,nextText.length);
  };
  const composer=useInputSuggestion({
    value:ready?text:'',
    disabled:!ready||draft.status==='outcome-unknown',
    readOnly:locked,
    suggestion:!unresolved&&!attachmentBusy&&!draft.attachments?.length&&draft.context==='current'
      ? props.suggestedPrompt?.trim().slice(0,MAX_COMPOSER_LENGTH)??''
      : '',
    onValueChange(value) {
      setRecalledId(null);
      controller.edit(value);
    },
    onKeyDown:handleComposerKey,
  });
  const canSwitch=()=>{if((draft.text||draft.attachments?.length)&&!props.preserveDrafts||unresolved||locked||attachmentBusy){setSwitchWarning(true);return false;}setSwitchWarning(false);return true;};
  const confirmation=snapshot?.confirmation,expired=!!confirmation&&props.now>=confirmation.expiresAt;
  const pendingConfirmation=confirmation?.state==='pending';
  const confirmationDisabled=!ready||!!props.busy||run?.sync!=='current'||run?.confirmationRequest!=='none'||run?.cancelRequest!=='none'||expired;
  const messages=snapshot?.messages.flatMap(message=>{
    const content=props.renderMessage?props.renderMessage(message):message.role==='system'?null:message.text;
    return content===null||content===undefined?[]:[{message,content}];
  })??[];
  const progress=snapshot?.status;
  const reportingProgress=run?.sync==='current'&&(progress==='queued'||progress==='running'||progress==='cancelling');
  const progressKey=reportingProgress&&snapshot?JSON.stringify([snapshot.runId,snapshot.revision,progress]):null;
  const [slowProgressKey,setSlowProgressKey]=useState<string|null>(null);
  useEffect(()=>{
    if(!progressKey) return;
    const timer=setTimeout(()=>setSlowProgressKey(progressKey),PROGRESS_NOTICE_DELAY_MS);
    return ()=>clearTimeout(timer);
  },[progressKey]);
  const slowProgress=progressKey!==null&&slowProgressKey===progressKey;
  const interrupted=run&&run.sync!=='current';
  const needsAttention=progress==='failed'||progress==='partial'||progress==='outcome-unknown';
  const progressText=progress==='outcome-unknown'?l.statuses[progress]
    :interrupted?(run.sync==='disconnected'?l.disconnected:l.recoveryRequired)
    :slowProgress?(l.slowProgress??'No new progress for 30 seconds. The outcome is not yet confirmed.')
    :reportingProgress&&progress==='running'&&snapshot?.modelCompleted?l.modelCompleted
    :progress&&(reportingProgress||needsAttention||progress==='cancelled')?l.statuses[progress]
    :null;
  const progressLine=progressText&&<ConversationProgress state={interrupted||slowProgress||needsAttention?'attention':reportingProgress?'running':'waiting'}>
    {progressText}
  </ConversationProgress>;
  const lastMessage=messages.at(-1)?.message;
  const replyWithProgress=lastMessage?.role==='assistant'?lastMessage.id:undefined;
  const operationNotice=expired?l.expired:run?.confirmationRequest==='submitting'?l.confirming:null;
  const operationStatus=operationNotice?null:l.statuses['awaiting-confirmation'];
  const showCancel=props.onCancel&&progress&&!terminal(progress)&&progress!=='outcome-unknown';
  const cancelAction=showCancel?<Button variant="outline"
    disabled={!!props.busy||run?.sync!=='current'||run.cancelRequest!=='none'||snapshot.cancellation!=='none'||run.confirmationRequest!=='none'}
    onClick={()=>dispatch('cancel',()=>controller.beginCancel(props.createIntent()),props.onCancel!)}>{run?.cancelRequest==='requested'?l.cancelling:l.cancel}</Button>:null;
  const finishScroll=()=>{const el=transcript.current;if(el)el.scrollTop=el.scrollHeight;following.current=true;setBottom(true);};
  const leadingComposerActions=<>
    {ready&&props.execution&&<AiSkillPicker config={props.execution} disabled={locked||unresolved||attachmentBusy}/>}
    {ready&&props.composerTools}
    {composer.canAccept&&<Button type="button" variant="ghost" size="sm"
      onClick={()=>{if(composer.acceptSuggestion()) input.current?.focus({preventScroll:true});}}>
      {l.acceptSuggestion??'Use suggestion'}
    </Button>}
  </>;
  const trailingComposerActions=<>
    {props.modelSettingsPlaceholder&&<Button type="button" variant="ghost" size="icon-default" aria-label={props.modelSettingsPlaceholder.label} aria-disabled="true" title={props.modelSettingsPlaceholder.hint}><Icon name="settings" size="sm"/></Button>}
    {props.voicePlaceholder&&<Button type="button" variant="ghost" size="icon-default" aria-label={props.voicePlaceholder.label} aria-disabled="true" title={props.voicePlaceholder.hint}><Icon name="microphone" size="sm"/></Button>}
    <Button type="submit" size="icon-default" aria-label={l.send} title={l.send} disabled={sendDisabled}
      onKeyDown={event=>{if(event.key==='Enter'&&event.repeat&&!handledKey(event)) event.preventDefault();}}>
      <Icon name="arrow-up" size="sm"/>
    </Button>
  </>;
  return <section className="vx-ai-panel" aria-label={l.title} data-ai-plane={state.scope.plane} data-sample={props.sample||undefined}
    onKeyDown={event=>{
      if(!props.onEscape||event.key!=='Escape'||!plainKey(event)||handledKey(event)||composing.current||
        !(event.target instanceof HTMLElement)||!event.currentTarget.contains(event.target)||event.target.closest('select')) return;
      event.preventDefault();
      event.stopPropagation();
      if(!event.repeat) props.onEscape();
    }}>
    <ShellPanelToolbar variant="conversation" title={props.toolbarTitle??props.agentName} overflowLabel={l.moreActions??'More actions'} lead={<AgentAvatar size="md" state={snapshot&&!terminal(snapshot.status)?'working':'completed'}/>}
      titleAside={<>{props.execution&&<AiModeMenu config={props.execution} disabled={locked||unresolved}/>}{props.headerStatus}</>} actions={<>
        {props.headerLeadingActions}
        <Button variant="ghost" size="icon-default" aria-label={l.newConversation} disabled={!ready||locked||unresolved} onClick={()=>{if(canSwitch()){if(props.onNewConversation)props.onNewConversation();else controller.selectConversation(null);}}}><Icon name="plus" size="sm"/></Button>
        <Popover open={historyOpen} onOpenChange={v=>{setHistoryOpen(v);if(v)props.onHistory?.();}}>
          <PopoverTrigger  render={<Button variant="ghost" size="icon-default" aria-label={l.history} disabled={!ready}><Icon name="list" size="sm"/></Button>} />
          <PopoverContent width="md" align="end" aria-label={l.history}>
            {switchWarning&&<Banner tone="warning" title={l.unsent}/>}
            <Input value={filter} aria-label={l.historySearch} onChange={e=>setFilter(e.target.value)}/>
            <div className="vx-ai-history"><ShellPanelSection title={l.history}>
              {state.historyStatus==='loading'?<p className="text-body-small">{l.loading}</p>:state.historyStatus==='unavailable'?<p role="status" className="text-body-small">{l.historyUnavailable}</p>:state.history.filter(row=>row.title.toLowerCase().includes(filter.toLowerCase())).map(row=><ShellPanelRow key={row.id} label={<span className="vx-ai-history-title">{row.title}</span>} active={state.conversationId===row.id} onClick={()=>{if(canSwitch()){setHistoryOpen(false);if(props.onSelectConversation)props.onSelectConversation(row.id);else controller.selectConversation(row.id);}}}/>)}
              {state.historyStatus==='ready'&&!state.history.length&&<p className="text-body-small text-muted-foreground">{l.historyEmpty}</p>}
            </ShellPanelSection></div>
            {props.hasMoreHistory&&props.onMoreHistory&&<Button variant="ghost" onClick={props.onMoreHistory}>{l.moreHistory}</Button>}
          </PopoverContent>
        </Popover>{props.headerActions}
      </>}/>
    <ShellPanelContext lead={<Icon name="map-pin" size="sm"/>} title={props.contextLabel} actions={<>{props.contextActions}{props.sample&&<StatusBadge title={l.sampleHint??l.sample} icon={false}>{l.sample}</StatusBadge>}</>}>{l.context}: {props.contextLabel||l.noContext}</ShellPanelContext>
    {!ready?<div className="vx-ai-body"><Banner tone="warning" title={state.access==='denied'?l.denied:l.revalidating}/></div>:<>
      <ConversationTranscript ref={transcript} aria-label={l.title} aria-live="off" aria-keyshortcuts="Escape"
        onKeyDown={event=>{
          if(event.target!==event.currentTarget||event.key!=='Escape'||!plainKey(event)||handledKey(event)||input.current?.disabled) return;
          event.preventDefault();
          input.current?.focus({preventScroll:true});
        }} onScroll={()=>{const el=transcript.current;if(el){const value=el.scrollHeight-el.scrollTop-el.clientHeight<32;following.current=value;setBottom(value);}}}>
        {switchWarning&&<Banner tone="warning" title={l.unsent}/>}
        {!snapshot&&!messages.length&&<div className="vx-ai-greeting"><Icon name="sparkles" size="lg"/><h3 className="text-heading-3">{l.greeting}</h3><p className="text-body text-muted-foreground">{l.greetingHint}</p></div>}
        {messages.map(({message,content})=><ConversationMessage key={message.id} role={message.role}
          author={message.role==='assistant'?props.agentName:l.roles[message.role]}
          footer={message.id===replyWithProgress?progressLine:undefined}
          attachments={message.attachments?.length?<AiAttachmentRows files={message.attachments}/>:undefined}>
          {content}
        </ConversationMessage>)}

        {draft.status==='outcome-unknown'&&<Banner tone="warning" title={l.submitUnknown}/>}
        {draft.status==='failed'&&<Banner tone="warning" title={l.submitFailed}/>}
        {!replyWithProgress&&progressLine}
        {!pendingConfirmation&&cancelAction&&<div className="vx-ai-run">{cancelAction}</div>}
        {pendingConfirmation&&<ConversationOperation title={l.confirmation} summary={confirmation.summary}
          {...(operationStatus?{status:operationStatus}:{})}
          {...(operationNotice?{notice:operationNotice}:{})}
          tone={expired?'neutral':'warning'}
          actions={expired?cancelAction:<>
            <Button disabled={confirmationDisabled||!props.onConfirm} onClick={()=>dispatch('confirmation',()=>controller.beginConfirmation('approve',props.now),props.onConfirm!)}>{l.approve}</Button>
            <Button variant="outline" disabled={confirmationDisabled||!props.onConfirm} onClick={()=>dispatch('confirmation',()=>controller.beginConfirmation('reject',props.now),props.onConfirm!)}>{l.reject}</Button>
            {cancelAction}
          </>}>
          {props.confirmationDetails}
        </ConversationOperation>}
        {!!snapshot?.artifacts.length&&<ShellPanelSection>{snapshot.artifacts.map(a=><ShellPanelRow key={a.id} label={a.title} value={props.artifactStates?.[a.state]??a.state} disabled={!props.onArtifact||!a.reference||!['ready','partial'].includes(a.state)} onClick={()=>{if(a.reference&&['ready','partial'].includes(a.state))props.onArtifact?.(a.reference);}}/>)}</ShellPanelSection>}
      </ConversationTranscript>
      {!bottom&&<Button variant="secondary" onClick={finishScroll}>{l.newMessages}</Button>}
      {props.onRecover&&(run?.sync!=='current'&&!!run||draft.status==='outcome-unknown')&&<Button variant="outline" onClick={props.onRecover}>{l.recover}</Button>}
    </>}
    <form className="vx-ai-composer" onSubmit={e=>{e.preventDefault();send();}}>
      <ConversationComposer aria-label={l.input}>
      <InputGroupTextarea {...composer.inputProps} ref={input} aria-label={l.input}
        aria-keyshortcuts={'Enter Control+Enter Meta+Enter ArrowUp ArrowDown'+(composer.canAccept?' ArrowRight':'')}
        placeholder={composer.inputProps.placeholder??l.input} maxLength={MAX_COMPOSER_LENGTH} rows={3}
        onCompositionStart={()=>{composing.current=true;}} onCompositionEnd={()=>{composing.current=false;}}
        onKeyDown={event=>{if(!composing.current) composer.inputProps.onKeyDown(event);}}/>
      {props.attachments?<AiAttachmentComposer controller={controller} config={props.attachments} disabled={locked||unresolved} onBusy={setAttachmentBusy} trailing={trailingComposerActions}>{leadingComposerActions}</AiAttachmentComposer>:<ConversationComposerActions leading={leadingComposerActions} trailing={trailingComposerActions}/>}
      </ConversationComposer>
    </form>
  </section>;
}
/** Compact run reference; opening a view never sends, resumes or cancels the task. */
export function AiTaskReference({controller,onOpen,labels=EN_AI_LABELS}:{readonly controller:AiController;readonly onOpen:()=>void;readonly labels?:AiPanelLabels}){
 const state=useSyncExternalStore(controller.subscribe,controller.getSnapshot,controller.getSnapshot),run=state.run?.snapshot;
 if(!run||state.access!=='ready')return null;
 return <Button type="button" variant="ghost" onClick={onOpen}><AgentAvatar size="sm" state={!terminal(run.status)?'working':'completed'}/>{labels.statuses[run.status]}</Button>;
}

export interface AiWorkspaceLabels {
 readonly emptyTitle:string;readonly emptyDescription:string;readonly progress:string;readonly task:string;readonly focus:string;
 readonly noTask:string;readonly artifacts:string;readonly noArtifacts:string;
}
const EN_WORKSPACE_LABELS:AiWorkspaceLabels={emptyTitle:'Your work will stay here',emptyDescription:'Review analysis, drafts and task progress here while continuing the discussion alongside.',progress:'Execution progress',task:'Current task',focus:'Discussion focus',noTask:'No task created',artifacts:'Work products',noArtifacts:'Work products will appear when this task produces them.'};
/** A read-only projection of the same controller. Product renderers own artifact content. */
export function AiWorkspace({controller,labels=EN_WORKSPACE_LABELS,panelLabels=EN_AI_LABELS,contextLabel,artifactContent,onArtifact,artifactStates}:{
 readonly controller:AiController;readonly labels?:AiWorkspaceLabels;readonly panelLabels?:AiPanelLabels;readonly contextLabel?:string;
 readonly artifactContent?:ReactNode;readonly onArtifact?:(reference:string)=>void;readonly artifactStates?:Readonly<Record<string,string>>;
}){
 const state=useSyncExternalStore(controller.subscribe,controller.getSnapshot,controller.getSnapshot),run=state.run?.snapshot;
 if(state.access!=='ready')return <Banner tone="warning" title={state.access==='denied'?panelLabels.denied:panelLabels.revalidating}/>;
 if(!run)return <EmptyState variant="inline" icon="squares-four" title={labels.emptyTitle} description={labels.emptyDescription}/>;
 return <ViewLayout>
  <PanelCard title={labels.progress} icon="clock" titleSuffix={<StatusBadge icon={false} tone={run.status==='failed'?'danger':run.status==='succeeded'?'success':'neutral'}>{panelLabels.statuses[run.status]}</StatusBadge>}>
   <DetailList><DetailRow label={labels.task}>{(run.messages.find(message=>message.role==='user')?.text||run.messages.find(message=>message.role==='user')?.attachments?.[0]?.name||labels.noTask)}</DetailRow><DetailRow label={labels.focus}>{contextLabel??panelLabels.noContext}</DetailRow></DetailList>
   {state.run?.sync!=='current'&&<Banner tone="warning" title={state.run?.sync==='disconnected'?panelLabels.disconnected:panelLabels.recoveryRequired}/>}
  </PanelCard>
  <PanelCard title={labels.artifacts} icon="file-text">
   {artifactContent??(run.artifacts.length?<ShellPanelSection>{run.artifacts.map(item=><ShellPanelRow key={item.id} label={item.title} value={artifactStates?.[item.state]??item.state} disabled={!onArtifact||!item.reference||!['ready','partial'].includes(item.state)} onClick={()=>{if(item.reference&&['ready','partial'].includes(item.state))onArtifact?.(item.reference);}}/>)}</ShellPanelSection>:<p className="text-body-small text-muted-foreground">{labels.noArtifacts}</p>)}
  </PanelCard>
 </ViewLayout>;
}
