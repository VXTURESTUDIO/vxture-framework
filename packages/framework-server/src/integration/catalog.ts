import { createHash, randomUUID } from "node:crypto";
import type { CapabilityVerificationContext, CapabilityVerificationTarget } from "@vxturestudio/app-framework/contracts";
import { DIAGNOSTIC_WORKBENCH } from "@vxturestudio/app-framework/contracts";
import { parsePlatformContext, protocolRecord, samePlatformContext, snapshotProtocolJson, withinPlatformSignal, type PlatformContext } from "../platform/transport.js";
import type { StandardProbeClients } from "./standard.js";
import type { AcceptanceTarget } from "./executors.js";
import { ProbeError } from "./probes.js";
import { acceptanceContractFingerprint } from "./schema.js";
export interface AcceptanceCatalogBinding {
 /** Clients resolve an independently authorized acceptance scope; employee credentials never substitute. */
 clients(context:PlatformContext,signal:AbortSignal,id?:string):Promise<StandardProbeClients>;
 /** Required local policy narrows the upstream directory for this specific verification.
  * For metrics it also confirms counter/gauge intent; upstream visibility alone grants no execution.
  */
 allow(id:string,target:AcceptanceTarget,context:PlatformContext,signal:AbortSignal):Promise<boolean>;
 /** Committed local provisioning fixtures or an explicitly registered data route not discoverable upstream.
  * No browser selectors, credentials or product registration may enter this directory.
  */
 additional?(id:string,context:PlatformContext,signal:AbortSignal):Promise<readonly AcceptanceTarget[]>;
 presentation(id:string,context:PlatformContext,signal:AbortSignal):Promise<{readonly scopeLabel:string;readonly budgetLabel:string;readonly ready:boolean}>;
}
const targetId=(id:string,selector:string,operation?:string,version?:string)=>"target-"+createHash("sha256").update(JSON.stringify([id,selector,operation??null,version??null])).digest("hex");
const valid=(t:AcceptanceTarget)=>t&&typeof t.id==="string"&&t.id.length>0&&t.id.length<=512&&typeof t.label==="string"&&t.label.length>0&&t.label.length<=512&&typeof t.selector==="string"&&t.selector.length>0&&t.selector.length<=256&&(t.operation===undefined||typeof t.operation==="string"&&t.operation.length>0&&t.operation.length<=128)&&(t.version===undefined||typeof t.version==="string"&&t.version.length>0&&t.version.length<=128)&&(t.selectorKind===undefined||["model","endpoint","taskProfile"].includes(t.selectorKind))&&(t.contractFingerprint===undefined||typeof t.contractFingerprint==="string"&&/^[a-f0-9]{64}$/.test(t.contractFingerprint));
/** Derive real selectors from live client directories; no handwritten model/operation dropdown arrays. */
export function createAcceptanceCatalog(binding:AcceptanceCatalogBinding){
 async function targets(id:string,context:PlatformContext,signal:AbortSignal):Promise<readonly AcceptanceTarget[]>{
  if(!DIAGNOSTIC_WORKBENCH[id])throw new ProbeError("invalid_input");
  context=parsePlatformContext(context);
  const clients=await withinPlatformSignal(()=>binding.clients(context,signal,id),signal);
  const unchanged=async()=>{if(!samePlatformContext(clients.acceptanceContext??context,await withinPlatformSignal(()=>clients.transport.current(),signal)))throw new ProbeError("conflict");};
  await unchanged();
  const candidates:AcceptanceTarget[]=[];
  if(id==="atlas.chat"){
   if(!clients.atlas)throw new ProbeError("unavailable");
   const routes=await clients.atlas.routes({signal});
   for(const route of routes.endpoints)if(route.state==="active"&&route.category==="chat")candidates.push({id:targetId(id,route.endpointCode),label:route.endpointCode,selector:route.endpointCode,selectorKind:"endpoint"});
  }else if(id==="atlas.model"||id==="atlas.data"){
   if(!clients.atlas)throw new ProbeError("unavailable");
   const models=await clients.atlas.models({signal});
   for(const model of models){
    if(model.state!=="active"||model.deprecatedAt!==null)continue;
    const operation=model.modelType==="embedding"?"embed":model.modelType==="rerank"?"rerank":null;
    if(id==="atlas.model"&&model.modelType!=="chat"||id==="atlas.data"&&!operation)continue;
    candidates.push({id:targetId(id,model.modelCode,operation??undefined,model.behaviorVersion),label:model.modelName,selector:model.modelCode,selectorKind:"model",version:model.behaviorVersion,...(id==="atlas.data"?{operation:operation!}:{})});
   }
  }else if(id==="runos.execution"){
   if(!clients.runos)throw new ProbeError("unavailable");
   const taskId="acceptance-catalog-"+randomUUID();
   const catalog=await clients.runos.enumerate({limit:100},{taskId,signal});if(!catalog.ok)throw new ProbeError("unavailable");
   if(catalog.items.length>5000)throw new ProbeError("unavailable");
   let resolvedCount=0;
   for(const capability of catalog.items){
    const summaries=capability.operations.map(protocolRecord);
    const selected:AcceptanceTarget[]=[];
    for(const summary of summaries){
     if(typeof summary.operation!=="string"||!summary.operation.length||summary.operation.length>128)throw new ProbeError("unavailable");
     const target={id:targetId(id,capability.capability_id,summary.operation),label:capability.title+" / "+summary.operation,selector:capability.capability_id,operation:summary.operation,version:"stable"};
     if(await withinPlatformSignal(()=>binding.allow(id,target,context,signal),signal)===true)selected.push(target);
    }
    if(!selected.length)continue;
    if(++resolvedCount>100)throw new ProbeError("unavailable");
    const resolved=await clients.runos.resolve(capability.capability_id,{taskId,signal},"stable");if(!resolved.ok)throw new ProbeError("unavailable");
    const data=protocolRecord(resolved.data),contract=protocolRecord(data.contract);
    if(typeof data.version!=="string"||!Array.isArray(contract.operations))throw new ProbeError("unavailable");
    const operations=contract.operations.map(protocolRecord);
    const contractFingerprint=acceptanceContractFingerprint(contract);
    for(const target of selected){if(!operations.some(o=>o.operation===target.operation))throw new ProbeError("conflict");candidates.push({...target,id:targetId(id,target.selector,target.operation,data.version+"@"+contractFingerprint),version:data.version,contractFingerprint});}
   }
  }else if(id!=="c3.ack"){
   if(!clients.entitlements)throw new ProbeError("unavailable");
   const view=await clients.entitlements.read(signal),metrics=new Set(view.quota_pools.map(pool=>pool.metric));
   for(const metric of metrics)candidates.push({id:targetId(id,metric),label:metric,selector:metric});
  }
  if(binding.additional){const extra=snapshotProtocolJson(await withinPlatformSignal(()=>binding.additional!(id,context,signal),signal),1048576) as readonly AcceptanceTarget[];if(!Array.isArray(extra)||extra.length>5000)throw new ProbeError("unavailable");candidates.push(...extra);}
  if(id.startsWith("atlas.")){
   if(!clients.atlas)throw new ProbeError("unavailable");
   const contractFingerprint=acceptanceContractFingerprint(await clients.atlas.contract({signal}));
   for(let index=0;index<candidates.length;index++){
    const target=candidates[index]!;
    candidates[index]={...target,contractFingerprint,id:targetId(id,target.selector,target.operation,(target.version??"")+"@"+contractFingerprint)};
   }
  }
  if(candidates.length>5000||candidates.some(t=>!valid(t))||new Set(candidates.map(t=>t.id)).size!==candidates.length)throw new ProbeError("unavailable");
  const allowed:AcceptanceTarget[]=[];
  for(const raw of candidates){const target=Object.freeze({...raw});if(await withinPlatformSignal(()=>binding.allow(id,target,context,signal),signal)===true)allowed.push(target);}
  await unchanged();signal.throwIfAborted();return Object.freeze(allowed);
 }
 return Object.freeze({targets,
  async describe(id:string,targetId:string,context:PlatformContext,signal:AbortSignal):Promise<CapabilityVerificationTarget>{
   const target=(await targets(id,context,signal)).find(t=>t.id===targetId);if(!target)throw new ProbeError("denied");
   const display={id:target.id,label:target.label,...(target.operation?{operation:target.operation}:{}),...(target.version?{version:target.version}:{})};
   if(id!=="runos.execution")return Object.freeze({...display,inputSchema:null});
   const clients=await withinPlatformSignal(()=>binding.clients(context,signal,id),signal);if(!clients.runos)throw new ProbeError("unavailable");
   const result=await clients.runos.resolve(target.selector,{taskId:"acceptance-contract-"+randomUUID(),signal},target.version);
   if(!result.ok)throw new ProbeError("unavailable");const contract=protocolRecord(result.data.contract);
   if(target.contractFingerprint!==acceptanceContractFingerprint(contract)||!Array.isArray(contract.operations))throw new ProbeError("conflict");
   const operation=contract.operations.map(protocolRecord).find(o=>o.operation===target.operation);if(!operation)throw new ProbeError("conflict");
   const schema=snapshotProtocolJson(operation.inputSchema,131072);
   if(typeof schema!=="boolean"&&(!schema||typeof schema!=="object"||Array.isArray(schema)))throw new ProbeError("unavailable");
   if(!samePlatformContext(clients.acceptanceContext??context,await withinPlatformSignal(()=>clients.transport.current(),signal)))throw new ProbeError("conflict");
   return Object.freeze({...display,inputSchema:schema as CapabilityVerificationTarget["inputSchema"]});
  },
  async prepare(id:string,context:PlatformContext,signal:AbortSignal):Promise<CapabilityVerificationContext>{
   const items=await targets(id,context,signal),display=snapshotProtocolJson(await withinPlatformSignal(()=>binding.presentation(id,context,signal),signal),4096) as Awaited<ReturnType<AcceptanceCatalogBinding["presentation"]>>;
   if(typeof display.scopeLabel!=="string"||!display.scopeLabel.length||display.scopeLabel.length>512||typeof display.budgetLabel!=="string"||!display.budgetLabel.length||display.budgetLabel.length>1024||typeof display.ready!=="boolean")throw new ProbeError("unavailable");
   return Object.freeze({scopeKey:context.scopeKey,generation:context.generation,scopeLabel:display.scopeLabel,budgetLabel:display.budgetLabel,ready:display.ready&&items.length>0,options:Object.freeze(items.map(t=>Object.freeze({id:t.id,label:t.label})))});
  },
 });
}
