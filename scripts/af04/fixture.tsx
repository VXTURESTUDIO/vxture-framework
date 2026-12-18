"use client";
import {useEffect,useState} from 'react';
import {ThemeProvider,useTheme,Button,Input,NativeSelect,StatusBadge} from '@vxture/design-system';
import {AiPanel} from '@vxturestudio/ai-framework/react';
import {createAiController} from '@vxturestudio/ai-framework/controller';
import {AuxiliaryHost,type AuxiliaryPresentation} from '@vxturestudio/app-framework/auxiliary/react';
const scope={productId:'demo',deploymentId:'local',plane:'customer' as const,key:'scope',generation:1};
const controller=createAiController(scope);let counter=0;const commands:unknown[]=[];
function snapshot(kind='running') {return {schemaVersion:1,scope:controller.getSnapshot().scope,conversationId:'conversation',runId:'run',revision:1,status:kind,lastSeq:0,cursor:null,modelCompleted:false,cancellation:'none',confirmation:kind==='awaiting-confirmation'?{id:'confirmation',operationId:'operation',version:1,intentId:'approval',expiresAt:2000,summary:'Save the reviewed product draft. The product must authorize this operation.',state:'pending'}:null,messages:[{id:'answer',revision:1,role:'assistant',state:'complete',text:'I reviewed the material. Please verify the proposed change before continuing.\n\n<script>window.bad=true</script>'}],artifacts:[{id:'artifact',revision:1,state:'ready',title:'Reviewed draft',reference:'opaque-reference'}]};}
function Fixture(){const [open,setOpen]=useState(true),[mode,setMode]=useState<AuxiliaryPresentation>('dock'),[width,setWidth]=useState<'narrow'|'wide'>('narrow'),[scenario,setScenario]=useState('success'),[now,setNow]=useState(1000),[path,setPath]=useState('Current product page'),[action,setAction]=useState('');const theme=useTheme();
 const submit=(lease:any)=>{
  commands.push(lease);(window as any).af04.last=lease;if(scenario==='manual')return;
  const command=lease.command;
  if('text' in command){
   if(scenario==='unknown'){controller.unknown(lease.token,'submit');return;}
   controller.settleSubmission(lease.token,{schemaVersion:1,scope:command.scope,intentId:command.intentId,draftVersion:command.expectedDraftVersion,outcome:scenario==='rejected'?'not-committed':'committed'});
   if(scenario!=='rejected'){const sample=snapshot('succeeded');controller.installRun(lease.token,{...sample,runId:command.intentId,modelCompleted:true});}return;
  }
  const emit=(type:string,payload:unknown)=>{const s=controller.getSnapshot().run!.snapshot;const id='sample-event-'+(++counter);controller.receive(lease.token,{schemaVersion:1,scope:s.scope,conversationId:s.conversationId,runId:s.runId,eventId:id,seq:s.lastSeq+1,revision:s.revision+1,cursor:id,occurredAt:1000,type,payload});};
  if('confirmationId' in command){emit('confirmation.resolved',{id:command.confirmationId,version:command.confirmationVersion,intentId:command.intentId,state:command.decision==='approve'?'approved':'rejected'});emit('run.status',{status:command.decision==='approve'?'succeeded':'partial'});}
  else {emit('cancel.accepted',{intentId:command.intentId});emit('run.status',{status:'cancelled'});}
 };
 const load=(kind='running')=>{controller.setAccess('denied');controller.setAccess('ready');controller.installRun(controller.currentToken(),snapshot(kind));};
 useEffect(()=>{(window as any).af04={controller,commands,setOpen,setMode,setWidth,setScenario,setNow,setPath,theme,load,unknown:()=>{const v=(window as any).af04.last;controller.unknown(v.token,'submit');},settle:(outcome:string)=>{const v=(window as any).af04.last;controller.settleSubmission(v.token,{schemaVersion:1,scope:v.command.scope,intentId:v.command.intentId,draftVersion:v.command.expectedDraftVersion,outcome});}};},[theme,scenario]);
 const panel=<AiPanel controller={controller} agentName="Xiaoying" contextLabel={path} now={now} sample createIntent={()=>'intent-'+(++counter)} onSubmit={submit} onCancel={submit} onConfirm={submit} onRecover={()=>setAction('reconcile')} onArtifact={v=>setAction(v)}
   headerActions={<><Button variant="ghost" aria-label="Toggle assistant width" onClick={()=>setWidth(v=>v==='narrow'?'wide':'narrow')}>{width}</Button>{mode!=='drawer'&&<Button variant="ghost" size="icon-default" aria-label="Close assistant region" onClick={()=>setOpen(false)}>{'\u00d7'}</Button>}</>}
   onHistory={()=>{const lease=controller.beginHistory();controller.settleHistory(lease,[{schemaVersion:1,scope:controller.getSnapshot().scope,id:'history-1',revision:1,title:'Review project plan',updatedAt:1},{schemaVersion:1,scope:controller.getSnapshot().scope,id:'history-2',revision:1,title:'Very long task title '.repeat(8),updatedAt:2}]);}}/>;
 return <div style={{height:'100dvh',display:'flex',flexDirection:'column'}}>
 <header className="flex flex-wrap items-center gap-xs border-b border-border p-xs"><strong className="text-label-medium">AI Framework</strong><StatusBadge icon={false}>Developer sample</StatusBadge><Button aria-label="Open assistant" onClick={()=>setOpen(v=>!v)}>Assistant</Button>{(['dock','drawer','page'] as const).map(v=><Button key={v} variant={mode===v?'secondary':'ghost'} onClick={()=>setMode(v)}>{v}</Button>)}<NativeSelect aria-label="Sample outcome" value={scenario} onChange={e=>setScenario(e.target.value)}><option value="success">Committed sample</option><option value="unknown">Unknown outcome</option><option value="rejected">Not committed</option><option value="manual">Manual receipts</option></NativeSelect><Button variant="outline" onClick={()=>load('awaiting-confirmation')}>Review sample</Button><Button variant="outline" onClick={()=>load('running')}>Running sample</Button></header>
 <AuxiliaryHost width={width} showHeading={false} open={open} presentation={mode} title="Assistant region" description="Product-owned AI content" closeLabel="Close assistant region" onOpenChange={setOpen} returnFocus={()=>document.querySelector('[aria-label="Open assistant"]')} content={panel}>
 <section className="p-lg"><h1 className="text-heading-1">Product workspace</h1><p className="text-body text-muted-foreground">The product page stays mounted while the assistant changes presentation.</p><Input aria-label="Product draft" defaultValue="Unsaved product work"/><output aria-label="Action">{action}</output></section>
 </AuxiliaryHost></div>;
}
export default function AiDeveloperPage(){return <ThemeProvider defaultMode="light"><Fixture/></ThemeProvider>;}
/** The product host owns global preferences; standalone harness keeps its isolated provider. */
export function AiDeveloperContent(){return <Fixture/>;}
