import { createHash } from "node:crypto";
import { DIAGNOSTIC_WORKBENCH, type CapabilityVerificationInput } from "@vxturestudio/app-framework/contracts";
import { protocolRecord, snapshotProtocolJson, withinPlatformSignal, type PlatformContext } from "../platform/transport.js";
import type { createCommercialClient } from "../platform/commercial.js";
import type { createAtlasClient, AtlasChatInput } from "../platform/atlas.js";
import type { AtlasParsePage, AtlasParseTask } from "../platform/atlas-data.js";
import type { createRunosClient } from "../platform/runos.js";
import { ProbeError, type ProbeDefinition, type ProbeEvidence, type ProbeReceipt } from "./probes.js";
import { acceptanceContractFingerprint, compileAcceptanceSchema } from "./schema.js";
import { executeAtlasConversation } from "./atlas-conversation.js";
export interface AcceptanceTarget {
 readonly id:string;readonly label:string;
 /** Host-held authorized service selector, not product registration or secret material. */
 readonly selector:string;readonly operation?:string;readonly version?:string;
 readonly selectorKind?:"model"|"endpoint"|"taskProfile";
 readonly contractFingerprint?:string;
}
export interface AcceptanceExecutorBinding {
 /** Required for every paid model/tool exercise. Reserve against a trusted cost subject, exact
  * target and immutable input before dispatch. Attempt-count budgets do not satisfy this gate.
  */
 permitExecution?(input:{readonly id:string;readonly target:AcceptanceTarget;readonly taskId:string;readonly calls:1|2;readonly inputFingerprint:string;readonly inputBytes:number;readonly maximumOutputTokensPerCall?:number},context:PlatformContext,signal:AbortSignal):Promise<boolean>;
 /** Atomically authorize/reserve the entire two-call scenario before either call. False/missing denies.
  * Separate from attempt count: bind cost subject, target, receipt, per-call token limit and expiry.
  */
 permitConversation?(input:{readonly id:string;readonly target:AcceptanceTarget;readonly taskId:string;readonly scenario:"tool-roundtrip"|"reasoning-continuation";readonly calls:2;readonly maximumOutputTokensPerCall:number},context:PlatformContext,signal:AbortSignal):Promise<boolean>;
 /** Host's committed provisioning ledger. No browser-supplied sequence or success declaration. */
 provisioningFact?(targetId:string,context:PlatformContext,signal:AbortSignal):Promise<{readonly workspaceId:string;readonly seq:number;readonly deliveryId?:string;readonly revision:string;readonly effectCommitted:boolean}>;
 /** Authoritative lookup only. Must not invoke the original business action again. */
 reconcile?(receipt:ProbeReceipt,signal:AbortSignal):Promise<ProbeEvidence|null>;
 /** Must match the employee's registered acceptance scope and live authorization. */
 targets(id:string,context:PlatformContext,signal:AbortSignal):Promise<readonly AcceptanceTarget[]>;
 /** Clients may use an independently authorized customer acceptance scope; never forward employee auth to C2/C3. */
 clients(id:string,context:PlatformContext,signal:AbortSignal):Promise<{commercial?:ReturnType<typeof createCommercialClient>;atlas?:ReturnType<typeof createAtlasClient>;runos?:ReturnType<typeof createRunosClient>}>;
}
const exact=(r:Record<string,unknown>,keys:readonly string[])=>{if(Object.keys(r).some(k=>!keys.includes(k)))throw new ProbeError("invalid_input");};
const imageSample=(value:unknown):boolean=>{
 if(typeof value!=="string"||!value.length||value.length>1400000||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))return false;
 const bytes=Buffer.from(value,"base64");
 if(bytes.length>1024*1024||bytes.toString("base64")!==value)return false;
 return bytes.length>=8&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255||bytes.length>=12&&bytes.subarray(0,4).toString()==="RIFF"&&bytes.subarray(8,12).toString()==="WEBP";
};
const nonempty=(v:unknown,max=4096):v is string=>typeof v==="string"&&v.trim().length>0&&v.length<=max;
async function authorizedTarget(binding:AcceptanceExecutorBinding,id:string,context:PlatformContext,targetId:string,signal:AbortSignal):Promise<AcceptanceTarget>{
 const raw=snapshotProtocolJson(await withinPlatformSignal(()=>binding.targets(id,context,signal),signal),1048576) as readonly AcceptanceTarget[];
 if(!Array.isArray(raw)||raw.length>5000||raw.some(t=>!t||!nonempty(t.id,512)||!nonempty(t.label,512)||!nonempty(t.selector,256)||t.operation!==undefined&&!nonempty(t.operation,128)||t.version!==undefined&&!nonempty(t.version,128)||t.selectorKind!==undefined&&!["model","endpoint","taskProfile"].includes(t.selectorKind)||t.contractFingerprint!==undefined&&(typeof t.contractFingerprint!=="string"||! /^[a-f0-9]{64}$/.test(t.contractFingerprint)))||new Set(raw.map(t=>t.id)).size!==raw.length)throw new ProbeError("unavailable");
 const target=raw.find(t=>t.id===targetId);if(!target)throw new ProbeError("denied");return target;
}
// Labels are presentation-only. Opaque target IDs must not silently change service selectors.
const targetFingerprint=(t:AcceptanceTarget)=>createHash("sha256").update(JSON.stringify([t.id,t.selector,t.operation??null,t.version??null,...(t.selectorKind?[t.selectorKind]:[]),...(t.contractFingerprint?[t.contractFingerprint]:[])])).digest("hex");
/** Resolve and seal trusted target semantics before the coordinator fingerprints the command. */
export async function prepareAcceptanceInput(binding:AcceptanceExecutorBinding,id:string,input:CapabilityVerificationInput,context:PlatformContext,signal:AbortSignal):Promise<Readonly<Record<string,unknown>>>{
 const parsed=parseAcceptanceSample(id,input),target=await authorizedTarget(binding,id,context,String(parsed.target),signal);
 return Object.freeze({...parsed,targetFingerprint:targetFingerprint(target)});
}
/** Concrete JSON sample profiles. Endpoint, identity, model/metric/tool attribution never comes from sample. */
export function parseAcceptanceSample(id:string,input:CapabilityVerificationInput):Readonly<Record<string,unknown>> {
 if(!DIAGNOSTIC_WORKBENCH[id]||!nonempty(input.target,512)||!nonempty(input.sample,id==="atlas.data"?6*1024*1024:4096))throw new ProbeError("invalid_input");
 let r:Record<string,unknown>;try{r=protocolRecord(snapshotProtocolJson(JSON.parse(input.sample),id==="atlas.data"?8*1024*1024:32768));}catch{throw new ProbeError("invalid_input");}
 if(id==="c3.ack"){
  exact(r,["expectation"]);if(r.expectation!=="ready")throw new ProbeError("invalid_input");
 }else if(id==="c3.report"||id==="c3.reserve"){
  exact(r,["amount","factKey","expectation"]);
  if(typeof r.amount!=="string"||!/^[1-9][0-9]{0,17}$/.test(r.amount)||!nonempty(r.factKey,128)||!/^[A-Za-z0-9_.:-]{8,128}$/.test(r.factKey)||!["accepted","quota_refused"].includes(String(r.expectation))||id==="c3.report"&&r.expectation!=="accepted")throw new ProbeError("invalid_input");
 }else if(id==="c3.gauge"){
  exact(r,["value","observedAt"]);if(typeof r.value!=="string"||!/^(0|[1-9][0-9]{0,18})$/.test(r.value)||BigInt(r.value)>9223372036854775807n||!nonempty(r.observedAt,64)||!Number.isFinite(Date.parse(r.observedAt)))throw new ProbeError("invalid_input");
 }else if(id==="atlas.chat"||id==="atlas.model"){
  exact(r,["prompt","limit","stream","scenario"]);if(!nonempty(r.prompt)||!Number.isSafeInteger(r.limit)||Number(r.limit)<1||Number(r.limit)>1024||typeof r.stream!=="boolean"||r.scenario!==undefined&&!["tool-roundtrip","reasoning-continuation"].includes(String(r.scenario)))throw new ProbeError("invalid_input");
 }else if(id==="atlas.data"){
  exact(r,["operation","texts","query","candidates","task","pages"]);
  if(r.operation==="embed"){exact(r,["operation","texts"]);if(!Array.isArray(r.texts)||!r.texts.length||r.texts.length>16||r.texts.some(t=>!nonempty(t,2048)))throw new ProbeError("invalid_input");}
  else if(r.operation==="rerank"){exact(r,["operation","query","candidates"]);if(!nonempty(r.query,2048)||!Array.isArray(r.candidates)||!r.candidates.length||r.candidates.length>16||r.candidates.some(c=>!c||typeof c!=="object"||!nonempty(c.id,128)||!nonempty(c.text,2048)||Object.keys(c).some(k=>!["id","text"].includes(k))))throw new ProbeError("invalid_input");}
  else if(r.operation==="parse"){exact(r,["operation","task","pages"]);if(!["layout","ocr","table","formula"].includes(String(r.task))||!Array.isArray(r.pages)||!r.pages.length||r.pages.length>4||r.pages.some(p=>!p||!Number.isSafeInteger(p.pageIndex)||p.pageIndex<0||!imageSample(p.imageBase64)||Object.keys(p).some(k=>!["pageIndex","imageBase64"].includes(k))))throw new ProbeError("invalid_input");}
  else throw new ProbeError("invalid_input");
  if(r.operation==="parse"&&new Set((r.pages as {pageIndex:number}[]).map(p=>p.pageIndex)).size!==(r.pages as unknown[]).length)throw new ProbeError("invalid_input");
 }else if(id==="runos.execution"){
  exact(r,["arguments"]);protocolRecord(r.arguments);
 }else throw new ProbeError("invalid_input");
 return Object.freeze({target:input.target,sample:r});
}
/** Concrete execution profiles reuse the protocol clients and durable coordinator. */
export function createAcceptanceExecutorDefinitions(binding:AcceptanceExecutorBinding):readonly ProbeDefinition[]{
 return Object.freeze(["c3.ack","c3.report","c3.reserve","c3.gauge","atlas.chat","atlas.model","atlas.data","runos.execution"].map(id=>Object.freeze({
  ...(binding.reconcile?{reconcile:(receipt:ProbeReceipt,signal:AbortSignal)=>binding.reconcile!(receipt,signal)}:{}),
  id,revision:id==="c3.ack"?"1":id==="atlas.chat"||id==="atlas.model"?"5":id==="atlas.data"?"5":id==="runos.execution"?"4":"2",stage:"exercise" as const,effect:id.startsWith("c3.")?"write" as const:"billable" as const,timeoutMs:120000,...(id==="atlas.data"?{maximumInputBytes:8*1024*1024}:{}),
  async execute(context:PlatformContext,input:Readonly<Record<string,unknown>>,signal:AbortSignal,execution?:{readonly receiptId:string;readonly requestId:string}):Promise<ProbeEvidence>{
   if(!execution||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(execution.receiptId))throw new ProbeError("invalid_input");
   exact(input as Record<string,unknown>,["target","sample","targetFingerprint"]);if(!nonempty(input.target,512)||typeof input.targetFingerprint!=="string"||! /^[a-f0-9]{64}$/.test(input.targetFingerprint))throw new ProbeError("invalid_input");
   // Re-parse after persistence so direct coordinator consumers cannot bypass input validation.
   const parsed=parseAcceptanceSample(id,{target:input.target,sample:JSON.stringify(input.sample)}),sample=protocolRecord(parsed.sample);
   const target=await authorizedTarget(binding,id,context,input.target,signal);
   if(targetFingerprint(target)!==input.targetFingerprint)throw new ProbeError("conflict");
   if(id==="atlas.model"&&target.selectorKind!==undefined&&target.selectorKind!=="model"||id==="atlas.chat"&&target.selectorKind==="model")throw new ProbeError("denied");
   const clients=await withinPlatformSignal(()=>binding.clients(id,context,signal),signal);
   const task="acceptance-"+execution.receiptId;
   const assertTarget=async()=>{signal.throwIfAborted();const current=await authorizedTarget(binding,id,context,target.id,signal);if(targetFingerprint(current)!==input.targetFingerprint)throw new ProbeError("conflict");};
   if(id.startsWith("atlas.")||id==="runos.execution"){
    const serialized=JSON.stringify(sample);
    const permit=Object.freeze({id,target,taskId:task,calls:sample.scenario?2 as const:1 as const,inputFingerprint:createHash("sha256").update(serialized).digest("hex"),inputBytes:Buffer.byteLength(serialized),...(id==="atlas.chat"||id==="atlas.model"?{maximumOutputTokensPerCall:Number(sample.limit)}:{})});
    if(!binding.permitExecution||await withinPlatformSignal(()=>binding.permitExecution!(permit,context,signal),signal)!==true)return {outcome:"failed",code:binding.permitExecution?"cost_authorization_denied":"cost_authorization_not_configured",references:{task}};
    await assertTarget();
   }
   const success=(code:string,references:Record<string,string>={}):ProbeEvidence=>({outcome:"succeeded",code,references});
   if(id==="c3.ack"){
    if(!clients.commercial||!binding.provisioningFact)throw new ProbeError("unavailable");
    const read=async()=>{
     const fact=snapshotProtocolJson(await withinPlatformSignal(()=>binding.provisioningFact!(target.id,context,signal),signal),4096) as Awaited<ReturnType<NonNullable<AcceptanceExecutorBinding["provisioningFact"]>>>;
     if(!fact||fact.workspaceId!==target.selector||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(fact.workspaceId)||!Number.isSafeInteger(fact.seq)||fact.seq<1||!nonempty(fact.revision,128)||typeof fact.effectCommitted!=="boolean"||fact.deliveryId!==undefined&&! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(fact.deliveryId))throw new ProbeError("denied");return fact;
    };
    const fact=await read();if(!fact.effectCommitted)throw new ProbeError("denied");
    const receipt=await clients.commercial.acknowledge({seq:fact.seq,status:"ready",...(fact.deliveryId?{deliveryId:fact.deliveryId}:{})},{signal,expectedWorkspaceId:fact.workspaceId});
    const after=await read();if(!after.effectCommitted||after.seq!==fact.seq||after.deliveryId!==fact.deliveryId||after.revision!==fact.revision)return {outcome:"unknown",code:"provisioning_changed_after_ack",references:{seq:String(fact.seq)}};
    return success("provisioning_ack_confirmed",{seq:String(receipt.seq),ackedAt:receipt.ackedAt});
   }
   if(id==="c3.report"||id==="c3.reserve"){
    if(!clients.commercial)throw new ProbeError("unavailable");
    const idempotencyKey="acceptance-"+createHash("sha256").update(JSON.stringify([id,context.partition,context.scopeKey,target.selector,sample.factKey])).digest("hex");
    const receipt=await clients.commercial[id==="c3.report"?"report":"reserve"]({metric:target.selector,amount:String(sample.amount),idempotencyKey},{signal});
    if(id==="c3.report"&&receipt.accepted){
      try{const replay=await clients.commercial.report({metric:target.selector,amount:String(sample.amount),idempotencyKey},{signal});
        if(!replay.accepted||!replay.replayed||receipt.eventId!==replay.eventId)return {outcome:"failed",code:"usage_replay_mismatch",references:{idempotencyKey,...(receipt.eventId?{eventId:receipt.eventId}:{})}};
        return success("usage_report_and_replay_confirmed",{idempotencyKey,...(receipt.eventId?{eventId:receipt.eventId}:{})});
      }catch{return {outcome:"unknown",code:"usage_replay_unconfirmed",references:{idempotencyKey,...(receipt.eventId?{eventId:receipt.eventId}:{})}};}
    }
    const matches=sample.expectation==="quota_refused"?!receipt.accepted&&receipt.consumed===0:receipt.accepted;
    return {outcome:matches?"succeeded":"failed",code:matches?"usage_expectation_confirmed":"usage_expectation_mismatch",references:{idempotencyKey,...(receipt.eventId?{eventId:receipt.eventId}:{})}};
   }
   if(id==="c3.gauge"){
    if(!clients.commercial)throw new ProbeError("unavailable");const receipt=await clients.commercial.gauge({metric:target.selector,value:String(sample.value),observedAt:String(sample.observedAt)},{signal});
    if(!receipt.applied&&Date.parse(receipt.observedAt)<Date.parse(String(sample.observedAt)))return {outcome:"failed",code:"gauge_timestamp_mismatch",references:{}};return success(receipt.applied?"gauge_applied":"gauge_retained_newer",{observedAt:receipt.observedAt,value:receipt.value});
   }
   if(id==="atlas.data"){
    if(!clients.atlas||target.operation!==sample.operation)throw new ProbeError("denied");
    const base={...(target.selectorKind==="endpoint"?{endpointCode:target.selector}:target.selectorKind==="taskProfile"?{taskProfile:target.selector}:{modelCode:target.selector}),taskId:task};
    if(sample.operation==="embed"){const result=await clients.atlas.embed({...base,texts:sample.texts as string[]},{signal});await assertTarget();return success("atlas_embedding_completed",{task,model:result.modelCode,dimension:String(result.dimension)});}
    if(sample.operation==="rerank"){const result=await clients.atlas.rerank({...base,query:String(sample.query),candidates:sample.candidates as {id:string;text:string}[]},{signal});await assertTarget();return success("atlas_rerank_completed",{task,model:result.modelCode,count:String(result.scores.length)});}
    const result=await clients.atlas.parse({...base,task:sample.task as AtlasParseTask,pages:sample.pages as AtlasParsePage[]},{signal});await assertTarget();return success("atlas_parse_completed",{task,model:result.modelCode,count:String(result.pages.length)});
   }
   if(id.startsWith("atlas.")){
    if(!clients.atlas)throw new ProbeError("unavailable");
    const request:AtlasChatInput={...(id==="atlas.model"?{modelCode:target.selector}:target.selectorKind==="endpoint"?{endpointCode:target.selector}:{taskProfile:target.selector}),taskId:task,usageType:"test",messages:[{role:"user",content:String(sample.prompt)}],maxTokens:Number(sample.limit)};
    if(sample.scenario){
     const scenario=sample.scenario as "tool-roundtrip"|"reasoning-continuation";
     // Compatibility policy can further narrow the whole-scenario reservation, never replace it.
     if(binding.permitConversation&&await withinPlatformSignal(()=>binding.permitConversation!({id,target,taskId:task,scenario,calls:2,maximumOutputTokensPerCall:Number(sample.limit)},context,signal),signal)!==true)throw new ProbeError("denied");
     return executeAtlasConversation(clients.atlas,request,scenario,Boolean(sample.stream),signal,assertTarget);
    }
    if(sample.stream){let done=false,model="";for await(const event of clients.atlas.stream(request,{signal})){if(event.type==="error"&&event.terminal)return {outcome:"failed",code:event.code,references:{task}};if(event.type==="done"){done=true;model=event.modelCode;if(id==="atlas.model"&&model!==target.selector)return {outcome:"unknown",code:"atlas_model_binding_mismatch",references:{task}};}}await assertTarget();return {outcome:done?"succeeded":"unknown",code:done?"atlas_stream_completed":"atlas_stream_incomplete",references:{task,model}};}
    const result=await clients.atlas.chat(request,{signal});await assertTarget();if(id==="atlas.model"&&result.modelCode!==target.selector)return {outcome:"unknown",code:"atlas_model_binding_mismatch",references:{task}};return success("atlas_json_completed",{task,model:result.modelCode,completion:result.id});
   }
   if(!clients.runos||!nonempty(target.operation,128))throw new ProbeError("unavailable");
   const resolved=await clients.runos.resolve(target.selector,{taskId:task,callId:task,signal},target.version??"stable");
   if(!resolved.ok)return {outcome:"failed",code:resolved.code,references:{task}};
   const contract=protocolRecord(resolved.data.contract);
   if(target.contractFingerprint&&acceptanceContractFingerprint(contract)!==target.contractFingerprint)throw new ProbeError("conflict");
   if(!Array.isArray(contract.operations))throw new ProbeError("unavailable");
   const operations=contract.operations.map(protocolRecord),operation=operations.find(raw=>raw.operation===target.operation);
   if(!operation||operations.filter(raw=>raw.operation===target.operation).length!==1)throw new ProbeError("denied");
   const validateInput=compileAcceptanceSchema(operation.inputSchema),validateOutput=compileAcceptanceSchema(operation.outputSchema);
   const args=protocolRecord(sample.arguments);
   if(!validateInput(args))return {outcome:"failed",code:"runos_input_schema_mismatch",references:{task}};
   // Invoke exactly the version just resolved, even for a host-supplied stable target.
   const resolvedVersion=String(resolved.data.version);
   if(!resolvedVersion||target.version&&!["stable","latest"].includes(target.version)&&target.version!==resolvedVersion)throw new ProbeError("conflict");
   await assertTarget();
   const result=await clients.runos.invoke(target.selector,target.operation,args,{taskId:task,callId:task,signal},resolvedVersion);
   await assertTarget();
   if(!result.ok)return {outcome:result.code.startsWith("CALLER_")?"failed":"unknown",code:result.code,references:{task}};
   if(result.meta.version!==resolvedVersion||result.meta.callId!==task)return {outcome:"unknown",code:"runos_execution_binding_mismatch",references:{task}};
   if(result.meta.resultKind==="executed"&&!validateOutput(result.data)){
    try{const reported=await clients.runos.reportOutcome("failure",{taskId:task,callId:task,signal},{capabilitiesUsed:[target.selector],note:"Acceptance output schema mismatch"});
     if(!reported.ok||!reported.data.acknowledged)return {outcome:"unknown",code:"runos_contract_failure_report_unconfirmed",references:{task,version:resolvedVersion}};
    }catch{return {outcome:"unknown",code:"runos_contract_failure_report_unconfirmed",references:{task,version:resolvedVersion}};}
    return {outcome:"failed",code:"runos_output_schema_mismatch",references:{task,version:resolvedVersion}};
   }
   // Report execution outcome, but do not claim a distributed Skill's business work has run.
   if(result.meta.resultKind==="executed"){
    try{const reported=await clients.runos.reportOutcome("success",{taskId:task,callId:task,signal},{capabilitiesUsed:[target.selector]});if(!reported.ok||!reported.data.acknowledged)return {outcome:"unknown",code:"runos_outcome_report_unconfirmed",references:{task}};}
    catch{return {outcome:"unknown",code:"runos_outcome_report_unconfirmed",references:{task}};}
   }
   await assertTarget();
   // Distribution is not evidence that the distributed instructions were executed.
   if(result.meta.resultKind==="distributed"&&(!result.meta.deliveryDigest||result.meta.deliveryDigestFormat!=="skill-package-v1"||result.meta.resourceCount===null))return {outcome:"unknown",code:"runos_distribution_integrity_unconfirmed",references:{task}};
   return success(result.meta.resultKind==="distributed"?"runos_skill_distributed":"runos_tool_executed",{task,...(result.meta.deliveryDigest?{deliveryDigest:result.meta.deliveryDigest}:{})});
  },
 })));
}
