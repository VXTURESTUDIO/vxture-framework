import { PlatformProtocolError, samePlatformContext, withinPlatformSignal, type PlatformContext, type PlatformTransport } from "../platform/transport.js";
import type { createProviderVisibility } from "../platform/provider.js";
import type { createAtlasClient } from "../platform/atlas.js";
import type { createRunosClient } from "../platform/runos.js";
import type { createCommercialClient } from "../platform/commercial.js";
import type { createEntitlementClient } from "../platform/entitlements.js";
import type { createWorkforceDirectory } from "../platform/workforce.js";
import type { ProbeDefinition, ProbeEvidence } from "./probes.js";
import { randomUUID } from "node:crypto";
import type { createCustomerProtocolRuntime, OboRequest } from "../customer.js";

export interface StandardProbeClients {
  readonly transport:PlatformTransport;
  /** Trusted independent acceptance scope; never supplied by the browser. */
  readonly acceptanceContext?:PlatformContext;
  readonly provider?:ReturnType<typeof createProviderVisibility>;
  readonly atlas?:ReturnType<typeof createAtlasClient>;
  readonly runos?:ReturnType<typeof createRunosClient>;
  readonly commercial?:ReturnType<typeof createCommercialClient>;
  readonly entitlements?:ReturnType<typeof createEntitlementClient>;
  readonly workforce?:ReturnType<typeof createWorkforceDirectory>;
}
export interface StandardProbeBinding {
  /** Returns only declared configuration readiness, never secret values or endpoint topology. */
  configuration(context:PlatformContext):Promise<Readonly<Record<string,boolean>>>;
  /** C1 current session must include central revocation/status verification in the host adapter. */
  identity(context:PlatformContext):Promise<{readonly state:"authenticated"|"anonymous"|"unavailable";readonly revision:string}>;
  /** Independent customer C1 acceptance session; employee session is never a substitute. */
  customerIdentity?(context:PlatformContext):Promise<{readonly state:"authenticated"|"anonymous"|"unavailable";readonly revision:string}>;
  /** Server-only isolated customer acceptance session, authorized by the employee context.
   * The shared protocol validates issuer/audience/actor; the host owns registration identity.
   */
  customerExchange?(context:PlatformContext):Promise<{readonly runtime:Pick<ReturnType<typeof createCustomerProtocolRuntime>,"exchangeObo">;readonly request:OboRequest}>;
  /** Client instances are bound to this exact verified scope; no cross-product singleton. */
  clients(context:PlatformContext,id?:string):Promise<StandardProbeClients>;
}
const success=(code:string,references:Readonly<Record<string,string>>={}):ProbeEvidence=>({outcome:"succeeded",code,references});
function failure(error:unknown):ProbeEvidence{
  if(error instanceof PlatformProtocolError){
    if(["denied","unauthenticated","conflict"].includes(error.code))return {outcome:"failed",code:error.code,references:{}};
    return {outcome:"unknown",code:error.code,references:{}};
  }
  return {outcome:"unknown",code:"probe_unavailable",references:{}};
}
/** Read-only built-ins. No model generation, paid tool invocation, write or tenant administration. */
export function createStandardProbeDefinitions(binding:StandardProbeBinding,enabled:readonly ("configuration"|"identity"|"c2"|"c3"|"atlas"|"runos"|"workforce"|"provider")[]):readonly ProbeDefinition[]{
  if(new Set(enabled).size!==enabled.length||enabled.some(id=>!["configuration","identity","c2","c3","atlas","runos","workforce","provider"].includes(id)))throw Error("Invalid standard probe directory");
  const definitions:ProbeDefinition[]=[];
  function add(id:string,stage:ProbeDefinition["stage"],execute:(context:PlatformContext,signal:AbortSignal)=>Promise<ProbeEvidence>,revision="1"){
    definitions.push(Object.freeze({id,revision,stage,effect:"read",timeoutMs:15000,async execute(context:PlatformContext,input:Readonly<Record<string,unknown>>,signal:AbortSignal){
      if(Object.keys(input).length)return {outcome:"failed" as const,code:"unexpected_probe_input",references:{}};
      try{signal.throwIfAborted();const result=await withinPlatformSignal(()=>execute(context,signal),signal);signal.throwIfAborted();return result;}catch(error){return failure(error);}
    }}));
  }
  async function clients(context:PlatformContext,signal:AbortSignal,id:string){const c=await withinPlatformSignal(()=>binding.clients(context,id),signal);if(!samePlatformContext(c.acceptanceContext??context,await withinPlatformSignal(()=>c.transport.current(),signal)))throw new PlatformProtocolError("context_changed","commercial.entitlements");return c;}
  if(enabled.includes("configuration"))add("framework.configuration","configuration",async(context,signal)=>{const readiness=await withinPlatformSignal(()=>binding.configuration(context),signal);if(!readiness||typeof readiness!=="object"||Array.isArray(readiness)||Object.keys(readiness).length===0||Object.keys(readiness).length>100||Object.values(readiness).some(v=>typeof v!=="boolean"))return {outcome:"unknown",code:"configuration_unavailable",references:{}};return Object.values(readiness).every(Boolean)?success("configuration_present"): {outcome:"failed",code:"configuration_incomplete",references:{}};});
  if(enabled.includes("identity"))add("framework.c1.identity","authorization",async(context,signal)=>{if(!binding.customerIdentity)return {outcome:"unknown",code:"customer_identity_binding_required",references:{}};const read=binding.customerIdentity.bind(binding);const r=await withinPlatformSignal(()=>read(context),signal);if(!r.revision||typeof r.revision!=="string"||r.revision.length>128)return {outcome:"unknown",code:"identity_unavailable",references:{}};return r.state==="authenticated"?success("identity_current",{revision:r.revision}):{outcome:r.state==="anonymous"?"failed":"unknown",code:r.state==="anonymous"?"sign_in_required":"identity_unavailable",references:{}};});
  if(enabled.includes("identity"))add("framework.c1.exchange","authorization",async(context,signal)=>{
    if(!binding.customerExchange)return {outcome:"unknown",code:"customer_exchange_binding_required",references:{}};
    const bound=await withinPlatformSignal(()=>binding.customerExchange!(context),signal);
    // Never put the subject token or exchanged ticket into probe input, logs or receipt evidence.
    const request=Object.freeze({...bound.request});
    const ticket=await withinPlatformSignal(()=>bound.runtime.exchangeObo(request),signal);
    if(ticket.mode!=="obo"||ticket.scope!=="tool:vxture"||ticket.audience!=="vxture"||ticket.subject!==request.subject||ticket.organizationId!==request.organizationId||ticket.workspaceId!==request.workspaceId||!Number.isFinite(ticket.expiresAt)||ticket.expiresAt<=Date.now()/1000)return {outcome:"failed",code:"customer_exchange_binding_mismatch",references:{}};
    return success("customer_exchange_verified");
  });
  if(enabled.includes("c2"))add("framework.c2.entitlements","authorization",async(context,signal)=>{const c=await clients(context,signal,"framework.c2.entitlements");if(!c.entitlements)return {outcome:"failed",code:"module_not_configured",references:{}};await c.entitlements.read(signal);return success("entitlement_read_confirmed");});
  if(enabled.includes("c3"))add("framework.c3.provisioning","authorization",async(context,signal)=>{const c=await clients(context,signal,"framework.c3.provisioning");if(!c.commercial)return {outcome:"failed",code:"module_not_configured",references:{}};const page=await c.commercial.scanProvisioning(async()=>{},{signal});return page.applicable?success("provisioning_read_confirmed"):{outcome:"failed",code:"lifecycle_not_applicable",references:{}};});
  if(enabled.includes("atlas"))add("framework.atlas.catalog","authorization",async(context,signal)=>{const c=await clients(context,signal,"framework.atlas.catalog");if(!c.atlas)return {outcome:"failed",code:"module_not_configured",references:{}};const contract=await c.atlas.contract({signal});await c.atlas.routes({signal});await c.atlas.models({signal});return success("atlas_contract_models_and_routes",{contract:contract.fingerprint});});
  if(enabled.includes("runos"))add("framework.runos.manifest","authorization",async(context,signal)=>{const c=await clients(context,signal,"framework.runos.manifest");if(!c.runos)return {outcome:"failed",code:"module_not_configured",references:{}};const m=await c.runos.manifest({signal});const catalog=await c.runos.enumerate({limit:100},{taskId:"acceptance-discovery-"+randomUUID(),signal,timeoutMs:15000});if(!catalog.ok)return {outcome:"failed",code:catalog.code,references:{}};return success("runos_manifest_and_catalog_confirmed",{protocol:m.version,count:String(catalog.items.length)});},"2");
  if(enabled.includes("workforce"))add("framework.workforce.eligibility","authorization",async(context,signal)=>{const c=await clients(context,signal,"framework.workforce.eligibility");if(!c.workforce)return {outcome:"failed",code:"module_not_configured",references:{}};const r=await c.workforce.access(signal);return r.authorized?success("workforce_eligible",{revision:r.revision}):{outcome:"failed",code:"product_qualification_required",references:{revision:r.revision}};});
  if(enabled.includes("workforce"))add("framework.workforce.members","authorization",async(context,signal)=>{const c=await clients(context,signal,"framework.workforce.members");if(!c.workforce)return {outcome:"failed",code:"module_not_configured",references:{}};await c.workforce.members(100,signal);return success("workforce_directory_complete");});
  if(enabled.includes("provider"))add("framework.provider.visibility","authorization",async(context,signal)=>{const c=await clients(context,signal,"framework.provider.visibility");if(!c.provider)return {outcome:"failed",code:"module_not_configured",references:{}};const view=await c.provider.resolve(signal);if(!samePlatformContext(c.acceptanceContext??context,view.context))throw new PlatformProtocolError("context_changed","provider.visible-set");return success("provider_visibility_resolved",{observedAt:view.refreshedAt,count:String(view.resources.length)});});
  return Object.freeze(definitions);
}
