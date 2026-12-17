"use client";
import {useEffect,useRef,useState} from 'react';
import {ThemeProvider,Button,Input,StatusBadge} from '@vxture/design-system';
import {AiPanel} from '@vxturestudio/ai-framework/react';
import {createAiController} from '@vxturestudio/ai-framework/controller';
import {AuxiliaryHost,type AuxiliaryPresentation} from '@vxturestudio/app-framework/auxiliary/react';
import type {AiCommandLease} from '@vxturestudio/ai-framework/controller';
import {terminal} from '@vxturestudio/ai-framework/contracts';
import type {SubmitCommand,CancelCommand,ConfirmationCommand,RunSnapshot} from '@vxturestudio/ai-framework/contracts';
const scope={productId:'developer-sample',deploymentId:'local',plane:'customer' as const,key:'sample',generation:1};
export default function AiServerDeveloperPage(){return <ThemeProvider defaultMode="light"><Content/></ThemeProvider>;}
/** Product-host entry inherits its one global preference provider. */
export function AiServerDeveloperContent(){return <Content/>;}
function Content(){
 const [controller]=useState(()=>createAiController(scope)),[mode,setMode]=useState<AuxiliaryPresentation>('dock'),[open,setOpen]=useState(true),[now,setNow]=useState(Date.now()),[connection,setConnection]=useState(0),[error,setError]=useState('');
 const source=useRef<EventSource|null>(null),lastSubmit=useRef<AiCommandLease<SubmitCommand>|null>(null),lastCancel=useRef<CancelCommand|null>(null),lastConfirm=useRef<ConfirmationCommand|null>(null),stopped=useRef(false),currentRun=useRef<string|null>(null);
 const base='/api/ai-sample/';
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);stopped.current=false;return()=>{stopped.current=true;clearInterval(timer);source.current?.close();};},[]);
 async function call(operation:string,command:unknown){const response=await fetch(base+operation,{method:'POST',headers:{'content-type':'application/json','x-sample-csrf':'developer-sample'},body:JSON.stringify(command)});if(!response.ok)throw Error('Request failed ('+response.status+')');return response.json();}
 function follow(snapshot:RunSnapshot){
  source.current?.close();currentRun.current=snapshot.runId;if(terminal(snapshot.status)||snapshot.status==='outcome-unknown')return;const token=controller.currentToken(),url=base+'events?runId='+encodeURIComponent(snapshot.runId)+(snapshot.cursor?'&cursor='+encodeURIComponent(snapshot.cursor):'');
  const next=new EventSource(url);source.current=next;setConnection(v=>v+1);
  next.addEventListener('ai',event=>{if(stopped.current||controller.currentToken()!==token)return;try{controller.receive(token,JSON.parse((event as MessageEvent).data));const status=controller.getSnapshot().run?.snapshot.status;if(status&&(terminal(status)||status==='outcome-unknown'))next.close();}catch{controller.disconnect();next.close();}});
  next.addEventListener('reset',event=>{if(stopped.current||controller.currentToken()!==token)return;const data=JSON.parse((event as MessageEvent).data);recoverSnapshot(data.snapshot);});
  next.addEventListener('unavailable',()=>{if(controller.currentToken()===token)controller.disconnect();next.close();});
  next.onerror=()=>{if(controller.currentToken()===token)controller.disconnect();next.close();};
 }
 function recoverSnapshot(snapshot:RunSnapshot,cancelReceipt:unknown=null,confirmationReceipt:unknown=null){const state=controller.getSnapshot();if(!state.run)return;const cancel=state.run.cancelIntentId?{intentId:state.run.cancelIntentId,outcome:snapshot.cancellation==='accepted'||['succeeded','partial','failed','cancelled'].includes(snapshot.status)?'accepted':'unknown'}:null;
  const confirmation=state.run.confirmationRequest!=='none'&&state.run.snapshot.confirmation?{intentId:state.run.snapshot.confirmation.intentId,outcome:snapshot.confirmation?.state!=='pending'?'resolved':'unknown'}:null;
  controller.recover(controller.currentToken(),snapshot,cancelReceipt??cancel,confirmationReceipt??confirmation);
 }
 const submit=async(lease:AiCommandLease<SubmitCommand>)=>{lastSubmit.current=lease;setError('');const result=await call('submit',lease.command);if(stopped.current)return;controller.settleSubmission(lease.token,result.receipt);controller.installRun(lease.token,result.snapshot);follow(result.snapshot);void call('step',{}).catch(()=>{if(!stopped.current)controller.disconnect();});};
 const action=async(kind:'cancel'|'confirm',lease:AiCommandLease<CancelCommand|ConfirmationCommand>)=>{if(kind==='cancel')lastCancel.current=lease.command;else lastConfirm.current=lease.command as ConfirmationCommand;const result=await call(kind,lease.command);if(stopped.current)return;recoverSnapshot(result.snapshot);follow(result.snapshot);void call('step',{}).catch(()=>{if(!stopped.current)controller.disconnect();});};
 async function recover(){try{const state=controller.getSnapshot();if(state.draft.status==='outcome-unknown'&&lastSubmit.current){const lease=lastSubmit.current,result=await call('reconcile',lease.command);if(stopped.current)return;controller.settleSubmission(lease.token,result.receipt);if(result.snapshot){controller.installRun(lease.token,result.snapshot);follow(result.snapshot);}return;}if(currentRun.current){const response=await fetch(base+'snapshot?runId='+encodeURIComponent(currentRun.current));if(!response.ok)throw Error('Snapshot unavailable');const snapshot=await response.json();if(stopped.current)return;let cancelReceipt=null,confirmationReceipt=null;if(state.run?.cancelIntentId&&lastCancel.current)cancelReceipt=(await call('reconcile-cancel',lastCancel.current)).receipt;if(state.run?.confirmationRequest!=='none'&&lastConfirm.current)confirmationReceipt=(await call('reconcile-confirmation',lastConfirm.current)).receipt;recoverSnapshot(snapshot,cancelReceipt,confirmationReceipt);follow(snapshot);}}catch{setError('Reconciliation unavailable; no command was resent.');}}
 const panel=<AiPanel controller={controller} agentName="Xiaoying" now={now} sample contextLabel="AF05 local BFF sample" createIntent={()=>crypto.randomUUID()} onSubmit={submit} onConfirm={lease=>action('confirm',lease)} onCancel={lease=>action('cancel',lease)} onRecover={()=>void recover()}/>;
 return <div style={{height:'100dvh',display:'flex',flexDirection:'column'}}><header className="flex flex-wrap items-center gap-xs border-b border-border p-xs"><strong className="text-label">AI Server Framework</strong><StatusBadge icon={false}>Local HTTP + SQLite sample</StatusBadge><Button onClick={()=>setOpen(v=>!v)} aria-label="Open server assistant">Assistant</Button>{(['dock','drawer','page'] as const).map(v=><Button key={v} variant={mode===v?'secondary':'ghost'} onClick={()=>setMode(v)}>{v}</Button>)}<Button variant="outline" onClick={()=>{source.current?.close();controller.disconnect();}}>Disconnect stream</Button><Button variant="outline" onClick={()=>void recover()}>Reconnect with snapshot</Button><output className="text-body-small" aria-label="Stream connections">{connection}</output></header>
 {error&&<p role="alert" className="text-body-small">{error}</p>}
 <AuxiliaryHost open={open} presentation={mode} title="AI server assistant" description="Local sample without model costs" closeLabel="Close server assistant" onOpenChange={setOpen} returnFocus={()=>document.querySelector('[aria-label="Open server assistant"]')} content={panel} showHeading={false}><section className="p-lg"><h1 className="text-heading-1">AI server developer sample</h1><p className="text-body">Send a message to review a local task. Use unknown to exercise uncertain execution. The sample invokes no model or business tool.</p><Input aria-label="Server product draft" defaultValue="Unsaved product work"/></section></AuxiliaryHost></div>;
}
