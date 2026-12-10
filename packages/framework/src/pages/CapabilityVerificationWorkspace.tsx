"use client";
import { useContext, useEffect, useRef, useState } from "react";
import { VerificationSampleFields } from "./VerificationSampleFields.js";
import { DiagnosticsClientError } from "../client/diagnostics.js";
import type { DiagnosticRecoveryRecord } from "../client/diagnostic-recovery.js";
import { ShellInspectorContext } from "../shell/inspector-context.js";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent, WorkbenchLayout, Button, Icon, NativeSelect, SectionHeader, StatusBadge, DialogForm, Field, FieldGroup, FieldLabel } from "@vxture/design-system";
import { diagnosticExplanation, diagnosticSource, DIAGNOSTIC_WORKBENCH, OPERATIONS_DIAGNOSTIC_CHECKS, type CapabilityVerificationContext, type CapabilityVerificationInput, type CapabilityVerificationTarget, type DiagnosticObservation, type DiagnosticWorkbench, retainDiagnosticObservation } from "../contracts/diagnostics.js";
export interface CapabilityVerificationAdapter {
  /** Host resolves the employee authority, acceptance scope, available targets and budget. */
  prepare(id:string,signal:AbortSignal):Promise<CapabilityVerificationContext>;
  describe?(id:string,target:string,signal:AbortSignal):Promise<CapabilityVerificationTarget>;
  recover?(id:string,requestId:string,signal:AbortSignal):Promise<DiagnosticObservation|null>;
  reconcile?(id:string,requestId:string,signal:AbortSignal):Promise<DiagnosticObservation|null>;
  pendingRecovery?():readonly DiagnosticRecoveryRecord[];
  acknowledgeRecovery?(id:string,requestId:string):void;
  /** Host must validate sample schema/target, scope revision and budget before invoking a durable probe. */
  run(id:string,input:CapabilityVerificationInput,context:CapabilityVerificationContext,requestId:string,confirmed:boolean,signal:AbortSignal):Promise<DiagnosticObservation>;
}
const workbenches:readonly {id:DiagnosticWorkbench;title:string;description:string;target:string;sample:string}[]=[
  {id:"metering",title:"\u8ba1\u91cf\u9a8c\u8bc1",description:"\u4f7f\u7528\u5df2\u767b\u8bb0\u4e1a\u52a1\u4e8b\u5b9e\uff0c\u6838\u5bf9\u4e0a\u62a5\u3001\u5e42\u7b49\u4e0e\u5e73\u53f0\u56de\u6267\u3002",target:"\u8ba1\u91cf\u9879\u76ee",sample:"\u4e1a\u52a1\u4e8b\u5b9e\u6837\u672c"},
  {id:"quota",title:"\u989d\u5ea6\u9a8c\u8bc1",description:"\u9a8c\u8bc1\u6267\u884c\u524d\u989d\u5ea6\u68c0\u67e5\u4e0e\u62d2\u7edd\u8def\u5f84\uff0c\u62d2\u7edd\u540e\u4e0d\u6267\u884c\u4e1a\u52a1\u3002",target:"\u989d\u5ea6\u9879\u76ee",sample:"\u989d\u5ea6\u8bf7\u6c42\u6837\u672c"},
  {id:"resources",title:"\u8d44\u6e90\u9a8c\u8bc1",description:"\u6838\u5bf9\u5b9e\u9645\u7528\u91cf\u3001\u91c7\u96c6\u65f6\u95f4\u548c\u5e73\u53f0\u6c34\u4f4d\uff0c\u68c0\u67e5\u65e7\u6570\u636e\u8986\u76d6\u89c4\u5219\u3002",target:"\u8d44\u6e90\u9879\u76ee",sample:"\u7528\u91cf\u4e0e\u91c7\u96c6\u65f6\u95f4\u6837\u672c"},
  {id:"models",title:"\u6a21\u578b\u9a8c\u8bc1",description:"\u5206\u522b\u9a8c\u6536\u6a21\u578b\u8def\u7531\u3001\u6307\u5b9a\u6a21\u578b\u4e0e\u6570\u636e\u5904\u7406\u80fd\u529b\u3002",target:"\u6388\u6743\u6a21\u578b\u6216\u8def\u7531",sample:"\u6a21\u578b\u8bf7\u6c42\u6837\u672c"},
  {id:"tools",title:"\u5de5\u5177\u9a8c\u8bc1",description:"\u4f7f\u7528\u6388\u6743\u5de5\u5177\u53ca\u5176\u8f93\u5165\u89c4\u8303\uff0c\u533a\u5206\u6267\u884c\u7ed3\u679c\u4e0e\u6280\u80fd\u5206\u53d1\u3002",target:"\u6388\u6743\u5de5\u5177",sample:"\u5de5\u5177\u8f93\u5165\u6837\u672c"},
];
const states={not_configured:"\u672a\u63a5\u5165",not_checked:"\u672a\u68c0\u67e5",running:"\u68c0\u67e5\u4e2d",passed:"\u5df2\u6838\u9a8c",failed:"\u672a\u901a\u8fc7",unknown:"\u7ed3\u679c\u672a\u77e5"} as const;
export function CapabilityVerificationWorkspace({workbench,checkId,observations,scopeKey,generation,adapter,busy,onSelect,onResult,onBusy}:{
  workbench:DiagnosticWorkbench;checkId?:string|undefined;observations:ReadonlyMap<string,DiagnosticObservation>;scopeKey?:string|undefined;generation?:number|undefined;
  adapter?:CapabilityVerificationAdapter|undefined;busy:boolean;onSelect:(workbench:DiagnosticWorkbench,id:string)=>void;onResult:(result:DiagnosticObservation)=>void;onBusy:(busy:boolean)=>void;
}){
  const inspectorTarget = useContext(ShellInspectorContext);
  const section=workbenches.find(w=>w.id===workbench)??workbenches[0]!;
  const checks=OPERATIONS_DIAGNOSTIC_CHECKS.filter(c=>DIAGNOSTIC_WORKBENCH[c.id]===section.id);
  const check=checks.find(c=>c.id===checkId)??checks[0]!;
  const [context,setContext]=useState<CapabilityVerificationContext|null>(null),[target,setTarget]=useState(""),[sample,setSample]=useState(""),[loading,setLoading]=useState(false),[message,setMessage]=useState("");
  const [confirmation,setConfirmation]=useState(false);
  const [recoveryObservation,setRecoveryObservation]=useState<DiagnosticObservation|null>(null);
  const [recoveryRequests,setRecoveryRequests]=useState<readonly DiagnosticRecoveryRecord[]>([]),[recoveryBlocked,setRecoveryBlocked]=useState(false);
  const pending=useRef<AbortController|null>(null);
  const confirmedInput=useRef<{context:CapabilityVerificationContext;target:string;sample:string;targetInfo:CapabilityVerificationTarget|null}|null>(null);
  const pollBudgets=useRef(new Map<string,{attempts:number}>());
  const callbacks=useRef({onBusy,onResult});callbacks.current={onBusy,onResult:acceptResult};
  const observationsRef=useRef(observations);observationsRef.current=observations;
  // Scope/check transitions cancel old work; no late response may write into a new workspace.
  useEffect(()=>{
    setRecoveryObservation(null);setContext(null);setTarget("");setSample("");setMessage("");setConfirmation(false);confirmedInput.current=null;setLoading(false);setRecoveryRequests([]);setRecoveryBlocked(false);
    if(scopeKey&&generation!==undefined&&adapter?.pendingRecovery){
      try{const records=adapter.pendingRecovery().filter(r=>r.channel==="verification"&&r.id===check.id&&r.scopeKey===scopeKey&&r.generation===generation).slice().sort((a,b)=>Date.parse(a.startedAt)-Date.parse(b.startedAt));
        setRecoveryRequests(records);const latest=records[records.length-1];if(latest&&!observationsRef.current.get(check.id)?.requestId)callbacks.current.onResult({id:check.id,state:"unknown",observedAt:null,detail:"original_request_recovery_required",requestId:latest.requestId});
      }catch{setRecoveryBlocked(true);setMessage("\u539f\u8bf7\u6c42\u8bb0\u5f55\u6682\u4e0d\u53ef\u8bfb\uff0c\u8bf7\u5148\u6062\u590d\u8bb0\u5f55\uff0c\u907f\u514d\u91cd\u590d\u6267\u884c\u3002");}
    }
    return()=>{pending.current?.abort();pending.current=null;callbacks.current.onBusy(false);};
  },[check.id,scopeKey,generation,adapter]);
  const [targetInfo,setTargetInfo]=useState<CapabilityVerificationTarget|null>(null),[describing,setDescribing]=useState(false);
  useEffect(()=>{
    setTargetInfo(null);setDescribing(false);
    if(check.id!=="runos.execution"||!context?.canDescribe||!target||!adapter?.describe)return;
    const controller=new AbortController();setDescribing(true);
    void adapter.describe(check.id,target,AbortSignal.any([controller.signal,AbortSignal.timeout(60000)])).then(value=>{
      if(controller.signal.aborted)return;if(value.id!==target)throw Error();setTargetInfo(value);
    }).catch(()=>{if(!controller.signal.aborted)setMessage("\u5de5\u5177\u8f93\u5165\u89c4\u8303\u8bfb\u53d6\u5931\u8d25\uff0c\u8bf7\u91cd\u65b0\u8bfb\u53d6\u9a8c\u6536\u8303\u56f4\u3002");}).finally(()=>{if(!controller.signal.aborted)setDescribing(false);});
    return()=>controller.abort();
  },[check.id,target,context,adapter]);
  const observation=recoveryObservation??observations.get(check.id);
  function acceptResult(result:DiagnosticObservation){
    setRecoveryObservation(previous=>previous&&previous.requestId===result.requestId?retainDiagnosticObservation([previous],result)[0]!:previous);
    onResult(result);
  }
  // Query only the durable original receipt. This never retries a business command or paid call.
  useEffect(()=>{
    const requestId=observation?.requestId,state=observation?.state;
    if(!adapter?.recover||!requestId||!scopeKey||generation===undefined||!["running","unknown"].includes(state??""))return;
    const key=JSON.stringify([check.id,scopeKey,generation,requestId]);
    if(!pollBudgets.current.has(key))pollBudgets.current.set(key,{attempts:0});
    const budget=pollBudgets.current.get(key)!;
    const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
    const poll=async()=>{
      if(controller.signal.aborted||budget.attempts>=6)return;budget.attempts++;
      try{const result=await adapter.recover!(check.id,requestId,AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]));
        if(controller.signal.aborted)return;
        if(result&&result.id===check.id&&result.requestId===requestId&&Object.hasOwn(states,result.state)){
          callbacks.current.onResult(result);if(result.state==="passed"||result.state==="failed")return;
        }
      }catch{/* Keep the original unknown state; querying failure never authorizes re-execution. */}
      if(!controller.signal.aborted&&budget.attempts<6)timer=setTimeout(()=>void poll(),3000);
    };
    timer=setTimeout(()=>void poll(),1500);
    return()=>{controller.abort();if(timer!==undefined)clearTimeout(timer);};
  },[adapter,check.id,scopeKey,generation,observation?.requestId,observation?.state]);
  const valid=!recoveryBlocked&&recoveryRequests.length===0&&!(check.id==="runos.execution"&&context?.canDescribe&&(!targetInfo||describing))&&context?.ready&&context.scopeKey===scopeKey&&context.generation===generation&&context.options.some(o=>o.id===target);
  async function prepare(){
    if(!adapter||busy||loading||pending.current)return;
    setLoading(true);onBusy(true);setMessage("");setContext(null);const controller=new AbortController();pending.current=controller;
    try{const value=await adapter.prepare(check.id,AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]));
      if(!value.scopeLabel||!value.budgetLabel||value.scopeKey!==scopeKey||value.generation!==generation||!Array.isArray(value.options)||value.options.some(o=>!o.id||!o.label))throw Error();
      if(controller.signal.aborted)return;setContext(value);setTarget(value.options[0]?.id??"");
    }catch{if(controller.signal.aborted)return;setMessage("\u65e0\u6cd5\u8bfb\u53d6\u5f53\u524d\u6388\u6743\u76ee\u5f55\u3001\u9a8c\u6536\u8303\u56f4\u6216\u9884\u7b97\uff0c\u8bf7\u91cd\u65b0\u8bfb\u53d6\u3002");}finally{if(pending.current===controller){pending.current=null;if(!controller.signal.aborted){setLoading(false);onBusy(false);}}}
  }
  async function execute(confirmed=false){
    if(!adapter||!context||!valid||busy||loading||pending.current||!sample.trim()||["running","unknown"].includes(observation?.state??""))return;
    if(!confirmed){confirmedInput.current={context,target,sample,targetInfo};setConfirmation(true);return;}
    const approved=confirmedInput.current;confirmedInput.current=null;
    setConfirmation(false);
    if(!approved||approved.context!==context||approved.target!==target||approved.sample!==sample||approved.targetInfo!==targetInfo){setMessage("\u76ee\u6807\u6216\u6837\u672c\u5df2\u53d8\u66f4\uff0c\u8bf7\u91cd\u65b0\u786e\u8ba4\u3002");return;}
    setRecoveryObservation(null);setLoading(true);onBusy(true);setMessage("");const requestId=crypto.randomUUID();const controller=new AbortController();pending.current=controller;
    acceptResult({id:check.id,state:"running",observedAt:new Date().toISOString(),detail:"verification_running",requestId});
    try{const result=await adapter.run(check.id,{target,sample},context,requestId,true,AbortSignal.any([controller.signal,AbortSignal.timeout(120000)]));
      if(controller.signal.aborted)return;if(result.id!==check.id||result.requestId!==requestId||!Object.hasOwn(states,result.state))throw Error();acceptResult(result);if(adapter.pendingRecovery){try{setRecoveryRequests(adapter.pendingRecovery().filter(r=>r.channel==="verification"&&r.id===check.id&&r.scopeKey===scopeKey&&r.generation===generation));}catch{setRecoveryBlocked(true);setMessage("\u56de\u6267\u5df2\u53d6\u5f97\uff0c\u6062\u590d\u8bb0\u5f55\u6682\u4e0d\u53ef\u8bfb\u3002");}}
    }catch(error){if(controller.signal.aborted||error instanceof DiagnosticsClientError&&error.code==="stale")return;if(error instanceof DiagnosticsClientError&&(error.code==="invalid_input"||error.code==="not_dispatched"||error.code==="recovery_unavailable")){if(error.code==="recovery_unavailable")setRecoveryBlocked(true);acceptResult({id:check.id,requestId,state:"failed",observedAt:new Date().toISOString(),detail:error.code==="not_dispatched"?"request_not_dispatched":error.code==="invalid_input"?"input_rejected_before_dispatch":"recovery_journal_unavailable"});return;}const known=observationsRef.current.get(check.id);if(known?.requestId===requestId&&["passed","failed"].includes(known.state))return;acceptResult({id:check.id,requestId,state:"unknown",observedAt:new Date().toISOString(),detail:"\u539f\u8bf7\u6c42 "+requestId+" \u7684\u7ed3\u679c\u5f85\u5bf9\u8d26\uff1b\u4e0d\u8981\u91cd\u590d\u6267\u884c\u3002"});setMessage("\u6267\u884c\u7ed3\u679c\u5c1a\u672a\u786e\u8ba4\uff0c\u8bf7\u6309\u539f\u8bf7\u6c42\u67e5\u8be2\u56de\u6267\u3002");}
    finally{if(pending.current===controller){pending.current=null;if(!controller.signal.aborted){if(adapter.pendingRecovery){try{setRecoveryRequests(adapter.pendingRecovery().filter(r=>r.channel==="verification"&&r.id===check.id&&r.scopeKey===scopeKey&&r.generation===generation));}catch{setRecoveryBlocked(true);}}setLoading(false);onBusy(false);}}}
  }
  async function recover(reconcile=false){
    const lookup=reconcile?adapter?.reconcile:adapter?.recover;
    if(!lookup||!observation?.requestId||busy||loading||pending.current)return;
    setLoading(true);onBusy(true);setMessage("");const controller=new AbortController();pending.current=controller;
    try{const result=await lookup.call(adapter,check.id,observation.requestId,AbortSignal.any([controller.signal,AbortSignal.timeout(reconcile?120000:15000)]));
      if(controller.signal.aborted)return;
      if(result){if(result.id!==check.id||result.requestId!==observation.requestId||!Object.hasOwn(states,result.state))throw Error();acceptResult(result);}
      else setMessage("\u5c1a\u672a\u627e\u5230\u539f\u8bf7\u6c42\u56de\u6267\uff1b\u8fd9\u4e0d\u4ee3\u8868\u672a\u6267\u884c\uff0c\u8bf7\u52ff\u91cd\u65b0\u53d1\u8d77\u3002");
    }catch{if(!controller.signal.aborted)setMessage("\u539f\u8bf7\u6c42\u7ed3\u679c\u6682\u4e0d\u53ef\u8bfb\uff0c\u8bf7\u7a0d\u540e\u91cd\u65b0\u67e5\u8be2\u3002");}
    finally{if(pending.current===controller){pending.current=null;if(!controller.signal.aborted){setLoading(false);onBusy(false);}}}
  }
  return <div className="flex flex-col gap-xl">
    <SectionHeader size="default" icon="list-checks" title={<span className="flex items-center gap-sm"><span>{section.title}</span>{diagnosticSource(check.id)&&<StatusBadge tone="info">{diagnosticSource(check.id)}</StatusBadge>}</span>} description={section.description} />
    <WorkbenchLayout inspectorTarget={inspectorTarget} mainLabel={"\u9a8c\u8bc1\u914d\u7f6e\u4e0e\u6267\u884c"} inspectorLabel={"\u9a8c\u8bc1\u8fdb\u5c55"} main={<div className="flex flex-col gap-lg"><FieldGroup><Field><FieldLabel htmlFor="verification-check">{"\u9a8c\u8bc1\u9879\u76ee"}</FieldLabel><NativeSelect id="verification-check" value={check.id} disabled={loading||busy} onChange={e=>onSelect(section.id,e.target.value)}>{checks.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</NativeSelect></Field></FieldGroup>
        <SectionHeader family="title" size="default" icon="shield-check" title={"\u9a8c\u6536\u4e0a\u4e0b\u6587"} level={3} divider={false} action={<Button variant="outline" disabled={!adapter||!scopeKey||generation===undefined||busy||loading} onClick={prepare}><Icon name="list-checks" size="sm" />{loading?"\u8bfb\u53d6\u4e2d\u2026":"\u8bfb\u53d6\u9a8c\u6536\u8303\u56f4"}</Button>} />
        {context?<div className="flex flex-col gap-sm"><p className="text-title-default">{context.scopeLabel}</p><p className="text-body-small text-muted-foreground">{context.budgetLabel}</p>{!context.ready&&<StatusBadge tone="warning">{"\u5f53\u524d\u8303\u56f4\u4e0d\u53ef\u6267\u884c"}</StatusBadge>}</div>:<p role="status" className="text-body-small text-muted-foreground">{adapter?"\u8bf7\u5148\u8bfb\u53d6\u9a8c\u6536\u8303\u56f4\uff0c\u786e\u8ba4\u6388\u6743\u76ee\u6807\u548c\u9884\u7b97\u3002":"\u9a8c\u8bc1\u670d\u52a1\u5c1a\u672a\u63a5\u5165\uff0c\u5f53\u524d\u53ef\u67e5\u770b\u9a8c\u6536\u8981\u6c42\uff0c\u6682\u4e0d\u53ef\u6267\u884c\u3002"}</p>}
        <FieldGroup><Field><FieldLabel htmlFor="verification-target">{section.target}</FieldLabel><NativeSelect id="verification-target" value={target} disabled={!context||loading||busy} onChange={e=>setTarget(e.target.value)}><option value="">{"\u8bf7\u9009\u62e9\u6388\u6743\u9879\u76ee"}</option>{context?.options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</NativeSelect></Field></FieldGroup>
        <SectionHeader family="title" size="default" level={3} divider={false} icon="terminal" title={section.sample} />
        <VerificationSampleFields key={check.id+":"+scopeKey+":"+generation+":"+target+":"+Boolean(targetInfo)} inputSchema={targetInfo?.inputSchema} id={check.id} disabled={!context||loading||busy} onChange={setSample} />
        {check.id==="runos.execution"&&describing&&<p role="status" className="text-body-small text-muted-foreground">{"\u6b63\u5728\u8bfb\u53d6\u6388\u6743\u5de5\u5177\u7684\u8f93\u5165\u89c4\u8303\u2026"}</p>}
        {targetInfo?.inputSchema!==undefined&&targetInfo.inputSchema!==null&&<Accordion><AccordionItem value="tool-input-contract"><AccordionTrigger>{"\u5de5\u5177\u8f93\u5165\u89c4\u8303"}</AccordionTrigger><AccordionContent><p className="text-body-small text-muted-foreground">{[targetInfo.operation,targetInfo.version].filter(Boolean).join(" / ")}</p><pre className="whitespace-pre-wrap break-words font-mono text-body-small">{JSON.stringify(targetInfo.inputSchema,null,2)}</pre></AccordionContent></AccordionItem></Accordion>}

        <p className="text-body-small text-muted-foreground">{"\u5bbf\u4e3b\u6309\u80fd\u529b\u8f93\u5165\u89c4\u8303\u6821\u9a8c\u6837\u672c\uff1b\u6267\u884c\u524d\u590d\u6838\u6743\u9650\u3001\u9a8c\u6536\u8303\u56f4\u4e0e\u9884\u7b97\u3002"}</p>
        <div className="flex justify-end"><Button disabled={!valid||!sample.trim()||busy||loading||["unknown","running"].includes(observation?.state??"")} onClick={()=>void execute()}><Icon name="terminal" size="sm" />{loading?"\u5904\u7406\u4e2d\u2026":"\u6267\u884c\u9a8c\u8bc1"}</Button></div>
        {message&&<p role="status" className="text-body-small text-warning-text">{message}</p>}
      </div>} inspector={<div className="flex flex-col gap-xl" aria-live="polite">
      <SectionHeader family="title" size="sm" iconSize="sm" icon="clipboard" title={"\u6267\u884c\u7ed3\u8bba"} level={3} divider={false} titleSuffix={<StatusBadge tone={observation?.state==="passed"?"success":observation?.state==="failed"?"danger":observation?.state==="unknown"?"warning":"neutral"}>{states[observation?.state??"not_checked"]}</StatusBadge>} />
      <p className="text-body">{observation?diagnosticExplanation(observation):!adapter?"\u670d\u52a1\u672a\u63a5\u5165\uff0c\u5c1a\u4e0d\u80fd\u6267\u884c":"\u5c1a\u672a\u6267\u884c\uff0c\u5148\u5b8c\u6210\u5de6\u4fa7\u914d\u7f6e"}</p>
      <SectionHeader family="title" size="sm" iconSize="sm" icon="workflow" title={"\u6267\u884c\u8fdb\u5c55"} level={3} divider={false} />
      <ol className="flex flex-col gap-md text-body-small">{[{label:"\u63a5\u5165\u72b6\u6001",value:scopeKey?"\u5df2\u8bfb\u53d6":"\u5f85\u81ea\u52a8\u9884\u68c0"},{label:"\u9a8c\u6536\u8303\u56f4",value:context?context.scopeLabel:"\u5f85\u8bfb\u53d6"},{label:"\u6388\u6743\u76ee\u6807",value:context?.options.find(o=>o.id===target)?.label??"\u5f85\u9009\u62e9"},{label:"\u6267\u884c\u8bf7\u6c42",value:observation?.requestId??"\u5c1a\u672a\u53d1\u8d77"},{label:"\u6700\u7ec8\u56de\u6267",value:observation?.receiptId??"\u5c1a\u672a\u53d6\u5f97"}].map(item=><li key={item.label} className="flex flex-col gap-2xs border-l border-dashed border-border pl-md"><span className="text-muted-foreground">{item.label}</span><span className="break-words">{item.value}</span></li>)}</ol>
      {observation&&<div className="flex flex-col gap-sm"><p className="break-words text-body-small">{diagnosticExplanation(observation)}</p><p className="text-body-small text-muted-foreground">{observation.observedAt??"\u5c1a\u672a\u89c2\u6d4b\u5230\u7ec8\u6001"}</p></div>}
      {observation&&["unknown","running"].includes(observation.state)&&<Button variant="outline" disabled={!adapter?.recover||busy||loading} onClick={()=>void recover()}><Icon name="refresh" size="sm" />{"\u67e5\u8be2\u539f\u8bf7\u6c42"}</Button>}
      {observation&&["unknown","running"].includes(observation.state)&&context?.canReconcile&&adapter?.reconcile&&<Button variant="ghost" disabled={busy||loading} onClick={()=>void recover(true)}><Icon name="shield-check" size="sm" />{"\u67e5\u8be2\u5e73\u53f0\u539f\u8bf7\u6c42"}</Button>}
      {recoveryRequests.length>0&&<FieldGroup><Field><FieldLabel htmlFor="verification-recovery">{"\u539f\u8bf7\u6c42\u8bb0\u5f55"}</FieldLabel><NativeSelect id="verification-recovery" disabled={busy||loading} value={recoveryRequests.some(r=>r.requestId===observation?.requestId)?observation!.requestId:""} onChange={event=>{if(event.target.value)setRecoveryObservation({id:check.id,state:"unknown",observedAt:null,detail:"original_request_recovery_required",requestId:event.target.value});}}><option value="">{"\u9009\u62e9\u539f\u8bf7\u6c42"}</option>{recoveryRequests.map(r=><option key={r.requestId} value={r.requestId}>{r.startedAt+" \u00b7 "+r.requestId}</option>)}</NativeSelect></Field></FieldGroup>}
      {observation?.requestId&&["passed","failed"].includes(observation.state)&&adapter?.acknowledgeRecovery&&recoveryRequests.some(r=>r.requestId===observation.requestId)&&<Button variant="ghost" disabled={busy||loading} onClick={()=>{try{adapter.acknowledgeRecovery!(check.id,observation.requestId!);setRecoveryRequests(old=>old.filter(r=>r.requestId!==observation.requestId));}catch{setRecoveryBlocked(true);setMessage("\u6062\u590d\u8bb0\u5f55\u6682\u4e0d\u53ef\u5199\u3002");}}}><Icon name="check" size="sm" />{"\u786e\u8ba4\u5df2\u8bfb\u56de\u6267"}</Button>}
      <Accordion><AccordionItem value="requirements"><AccordionTrigger className="text-title-sm">{"\u9a8c\u6536\u8981\u6c42\u4e0e\u534f\u8bae"}</AccordionTrigger><AccordionContent><div className="flex flex-col gap-md"><p className="text-body">{check.purpose}</p><p className="text-body-small text-muted-foreground">{check.expected}</p><p className="break-words font-mono text-body-small text-muted-foreground">{check.contract}</p></div></AccordionContent></AccordionItem></Accordion>
      </div>} />
    <DialogForm open={confirmation} onOpenChange={setConfirmation} title={"\u786e\u8ba4\u6267\u884c\u9a8c\u8bc1"} description={"\u672c\u6b21\u9a8c\u8bc1\u53ef\u80fd\u4ea7\u751f\u771f\u5b9e\u5199\u5165\u6216\u8d39\u7528\uff0c\u4e0d\u4f1a\u81ea\u52a8\u91cd\u8bd5\u3002"} submitLabel={"\u786e\u8ba4\u6267\u884c"} cancelLabel={"\u53d6\u6d88"} submitDisabled={!valid||!sample||busy||loading} onSubmit={event=>{event.preventDefault();void execute(true);}}><p className="text-body">{check.label}</p><p className="text-body-small text-muted-foreground">{context?.scopeLabel+" \u00b7 "+context?.budgetLabel}</p></DialogForm>
  </div>;
}
