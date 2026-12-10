import { DIAGNOSTIC_WORKBENCH, OPERATIONS_DIAGNOSTIC_CHECKS, type CapabilityVerificationContext, type CapabilityVerificationInput, type CapabilityVerificationTarget, type DiagnosticObservation } from "@vxturestudio/app-framework/contracts";
import { parsePlatformContext, samePlatformContext, snapshotProtocolJson, withinPlatformSignal, type PlatformContext } from "../platform/transport.js";
import { ProbeError, type createProbeCoordinator } from "./probes.js";
export interface VerificationHost {
 authority():Promise<{readonly context:PlatformContext;readonly subject:string;readonly stamp:string;readonly allowed:boolean}>;
 /** Safe display projection only; trusted host owns acceptance scope and budget authorization. */
 prepare(id:string,context:PlatformContext,signal:AbortSignal):Promise<CapabilityVerificationContext>;
  describe?(id:string,target:string,context:PlatformContext,signal:AbortSignal):Promise<CapabilityVerificationTarget>;
 /** Validate target against current authorization and parse the operation-specific sample.
  * Returns only executor business input. The probe authority separately enforces permission/budget.
  */
 input(id:string,input:CapabilityVerificationInput,context:PlatformContext,signal:AbortSignal):Promise<Readonly<Record<string,unknown>>>;
}
const requestKey=(value:string)=>/^[A-Za-z0-9_-]{8,128}$/.test(value);
/** Links workbench inputs to existing durable probes, not a second executor or receipt store. */
export function createCapabilityVerificationService(host:VerificationHost,coordinator:ReturnType<typeof createProbeCoordinator>){
 const definition=(id:string)=>{const check=OPERATIONS_DIAGNOSTIC_CHECKS.find(c=>c.id===id),d=coordinator.definitions.find(d=>d.id===id);if(!check||!DIAGNOSTIC_WORKBENCH[id]||!d||d.effect!==check.effect)throw new ProbeError("invalid_input");return d;};
 async function current(signal:AbortSignal){const raw=snapshotProtocolJson(await withinPlatformSignal(()=>host.authority(),signal),8192) as Awaited<ReturnType<VerificationHost["authority"]>>;
  if(raw.allowed!==true||typeof raw.subject!=="string"||!raw.subject.length||raw.subject.length>512||typeof raw.stamp!=="string"||!raw.stamp.length||raw.stamp.length>512)throw new ProbeError("denied");
  const context=parsePlatformContext(raw.context);if(context.plane!=="workforce")throw new ProbeError("denied");return {...raw,context};
 }
 async function unchanged(a:Awaited<ReturnType<typeof current>>,signal:AbortSignal){const b=await current(signal);if(a.subject!==b.subject||a.stamp!==b.stamp||!samePlatformContext(a.context,b.context))throw new ProbeError("conflict");}
 async function prepare(id:string,a:Awaited<ReturnType<typeof current>>,signal:AbortSignal){
  const value=snapshotProtocolJson(await withinPlatformSignal(()=>host.prepare(id,a.context,signal),signal),131072) as CapabilityVerificationContext;
  if(value.scopeKey!==a.context.scopeKey||value.generation!==a.context.generation||typeof value.scopeLabel!=="string"||!value.scopeLabel.length||value.scopeLabel.length>512||typeof value.budgetLabel!=="string"||value.budgetLabel.length>1024||typeof value.ready!=="boolean"||!Array.isArray(value.options)||value.options.length>5000||value.options.some(o=>!o||typeof o.id!=="string"||!o.id.length||o.id.length>512||typeof o.label!=="string"||!o.label.length||o.label.length>512)||new Set(value.options.map(o=>o.id)).size!==value.options.length)throw new ProbeError("unavailable");
  await unchanged(a,signal);return Object.freeze({...value,canReconcile:definition(id).canReconcile,canDescribe:Boolean(host.describe)});
 }
 const deadline=(signal:AbortSignal|undefined,ms:number)=>signal?AbortSignal.any([signal,AbortSignal.timeout(ms)]):AbortSignal.timeout(ms);
 return Object.freeze({
  async prepare(id:string,signal?:AbortSignal){definition(id);const active=deadline(signal,15000),a=await current(active);return prepare(id,a,active);},
  async describe(id:string,target:string,signal?:AbortSignal):Promise<CapabilityVerificationTarget>{
   definition(id);if(typeof target!=="string"||!target.length||target.length>512)throw new ProbeError("invalid_input");if(!host.describe)throw new ProbeError("unavailable");
   const active=deadline(signal,60000),a=await current(active),ready=await prepare(id,a,active);
   if(!ready.options.some(o=>o.id===target))throw new ProbeError("denied");
   const value=snapshotProtocolJson(await withinPlatformSignal(()=>host.describe!(id,target,a.context,active),active),196608) as CapabilityVerificationTarget;
   if(!value||value.id!==target||typeof value.label!=="string"||!value.label.length||value.label.length>512||value.operation!==undefined&&(typeof value.operation!=="string"||value.operation.length>128)||value.version!==undefined&&(typeof value.version!=="string"||value.version.length>128)||!(value.inputSchema===null||typeof value.inputSchema==="boolean"||typeof value.inputSchema==="object"&&!Array.isArray(value.inputSchema)))throw new ProbeError("unavailable");
   await unchanged(a,active);return Object.freeze({id:value.id,label:value.label,inputSchema:value.inputSchema,...(value.operation?{operation:value.operation}:{}),...(value.version?{version:value.version}:{})});
  },
  async run(id:string,raw:CapabilityVerificationInput,scope:{readonly scopeKey:string;readonly generation:number},requestId:string,confirmed:boolean,signal?:AbortSignal):Promise<DiagnosticObservation>{
   definition(id);if(!requestKey(requestId)||confirmed!==true)throw new ProbeError("invalid_input");
   let input:CapabilityVerificationInput;try{input=snapshotProtocolJson(raw,id==="atlas.data"?8*1024*1024:32768) as CapabilityVerificationInput;if(Object.keys(input).some(k=>!["target","sample"].includes(k))||typeof input.target!=="string"||typeof input.sample!=="string"||!input.sample.trim()||input.sample.length>(id==="atlas.data"?6*1024*1024:4096))throw Error();scope=snapshotProtocolJson(scope,4096) as typeof scope;}catch{throw new ProbeError("invalid_input");}
   const active=deadline(signal,120000),a=await current(active);if(scope.scopeKey!==a.context.scopeKey||scope.generation!==a.context.generation)throw new ProbeError("conflict");
   const ready=await prepare(id,a,active);if(!ready.ready||!ready.options.some(o=>o.id===input.target))throw new ProbeError("denied");
   const parsed=snapshotProtocolJson(await withinPlatformSignal(()=>host.input(id,input,a.context,active),active),id==="atlas.data"?8*1024*1024:65536) as Readonly<Record<string,unknown>>;
   if(!parsed||typeof parsed!=="object"||Array.isArray(parsed)||Object.keys(parsed).some(k=>/^(?:product|productCode|product_id|clientId|client_id|endpoint|origin|authorization|token|secret|subject|subject_token|plane|workspace_id|workspaceId|tenant_id|tenantId)$/.test(k)))throw new ProbeError("invalid_input");
   await unchanged(a,active);
   const receipt=await withinPlatformSignal(()=>coordinator.run(id,parsed,requestId,true,active),active);
   await unchanged(a,active);
   return Object.freeze({id,requestId,state:receipt.state==="reserved"||receipt.state==="running"?"running":receipt.state==="succeeded"?"passed":receipt.state==="failed"?"failed":"unknown",observedAt:receipt.observedAt,receiptId:receipt.id,detail:receipt.evidence?.code??"receipt_pending"});
  },
  async reconcile(id:string,requestId:string,signal?:AbortSignal):Promise<DiagnosticObservation|null>{
   definition(id);if(!requestKey(requestId))throw new ProbeError("invalid_input");const active=deadline(signal,120000),a=await current(active);
   const original=await withinPlatformSignal(()=>coordinator.findRequest(id,requestId),active);await unchanged(a,active);if(!original)return null;
   const receipt=await withinPlatformSignal(()=>coordinator.reconcile(original.id,id,active),active);await unchanged(a,active);
   return Object.freeze({id,requestId,state:receipt.state==="reserved"||receipt.state==="running"?"running":receipt.state==="succeeded"?"passed":receipt.state==="failed"?"failed":"unknown",observedAt:receipt.observedAt,receiptId:receipt.id,detail:receipt.evidence?.code??"receipt_pending"});
  },
  async recover(id:string,requestId:string,signal?:AbortSignal):Promise<DiagnosticObservation|null>{
   definition(id);if(!requestKey(requestId))throw new ProbeError("invalid_input");const active=deadline(signal,15000),a=await current(active);
   const receipt=await withinPlatformSignal(()=>coordinator.findRequest(id,requestId),active);await unchanged(a,active);
   if(!receipt)return null;
   return Object.freeze({id,requestId,state:receipt.state==="reserved"||receipt.state==="running"?"running":receipt.state==="succeeded"?"passed":receipt.state==="failed"?"failed":"unknown",observedAt:receipt.observedAt,receiptId:receipt.id,detail:receipt.evidence?.code??"receipt_pending"});
  },
 });
}
