import type { ConfigurationPgPool } from "../operations/configuration-postgres.js";
import { createOperationsHttpSecurity, type OperationsHttpHost } from "../operations/http-security.js";
import { parsePlatformContext, samePlatformContext, snapshotProtocolJson } from "../platform/transport.js";
import { createPostgresProbeStore, probeSchemaSql } from "./probes-postgres.js";
import { createPostgresProbeBudget, probeBudgetSchemaSql, type ProbeBudgetPolicy } from "./budget-postgres.js";
import { createCatalogPlatformAcceptanceRuntime } from "./runtime.js";
import { ProbeError, type ProbeAuthority, type ProbeDefinition } from "./probes.js";

type RuntimeOptions=Parameters<typeof createCatalogPlatformAcceptanceRuntime>[0];
/** One authoritative actor/scope source for report, prepare, execution and persistent budget. */
export interface AcceptanceAuthorityHost {
 current():ReturnType<RuntimeOptions["verificationAuthority"]>;
 allow(definition:ProbeDefinition,authority:Awaited<ReturnType<AcceptanceAuthorityHost["current"]>>):Promise<boolean>;
 /** Attempt budget only; paid execution additionally requires a trusted cost subject and upstream budget. */
 policy(definition:ProbeDefinition,authority:Awaited<ReturnType<AcceptanceAuthorityHost["current"]>>):Promise<ProbeBudgetPolicy>;
}
/** Construct per authenticated request when ports capture a session; share the PG pool, not an actor.
 * Returns reviewed migration SQL but never applies DDL, mounts routes or executes probes.
 */
export function createPostgresPlatformAcceptance(options:Omit<RuntimeOptions,"store"|"authority"|"security"|"verificationAuthority"|"reportHost">&{
 readonly pool:ConfigurationPgPool;readonly schema:string;readonly host:AcceptanceAuthorityHost;
 readonly http:OperationsHttpHost;
 readonly report:Omit<RuntimeOptions["reportHost"],"authority">;
}){
 const current=async()=>{
  const value=snapshotProtocolJson(await options.host.current(),8192) as Awaited<ReturnType<AcceptanceAuthorityHost["current"]>>;
  const context=parsePlatformContext(value.context);
  if(value.allowed!==true||context.plane!=="workforce"||typeof value.subject!=="string"||!value.subject.length||value.subject.length>512||typeof value.stamp!=="string"||!value.stamp.length||value.stamp.length>512)throw new ProbeError("denied");
  return Object.freeze({...value,context});
 };
 const same=(a:Awaited<ReturnType<typeof current>>,b:Awaited<ReturnType<typeof current>>)=>a.subject===b.subject&&a.stamp===b.stamp&&samePlatformContext(a.context,b.context);
 const authorized=async(definition:ProbeDefinition)=>{
  const before=await current();if(await options.host.allow(definition,before)!==true)throw new ProbeError("denied");
  if(!same(before,await current()))throw new ProbeError("conflict");return before;
 };
 const store=createPostgresProbeStore(options.pool,options.schema);
 const budget=createPostgresProbeBudget(options.pool,options.schema,{async current(definition){
  const authority=await authorized(definition),policy=snapshotProtocolJson(await options.host.policy(definition,authority),4096) as ProbeBudgetPolicy;
  if(!same(authority,await current()))throw new ProbeError("conflict");
  return {context:authority.context,subject:authority.subject,policy};
 }});
 const authority:ProbeAuthority={resolve:authorized,permit:(definition,requestId)=>budget.permit(definition,requestId)};
 const security=createOperationsHttpSecurity(options.http);
 // Report refresh invokes read definitions without reserving an exercise receipt. Apply the same
 // per-definition authority here, as well as in the coordinator's explicit execution path.
 const readDefinitions=options.readDefinitions.map(definition=>Object.freeze({...definition,async execute(context:Parameters<ProbeDefinition["execute"]>[0],input:Parameters<ProbeDefinition["execute"]>[1],signal:AbortSignal,execution?:Parameters<ProbeDefinition["execute"]>[3]){
  const before=await authorized(definition);if(!samePlatformContext(before.context,context))throw new ProbeError("conflict");signal.throwIfAborted();
  const result=await definition.execute(context,input,signal,execution);
  if(!same(before,await authorized(definition)))throw new ProbeError("conflict");signal.throwIfAborted();return result;
 }}));
 const runtime=createCatalogPlatformAcceptanceRuntime({catalog:options.catalog,execution:options.execution,readDefinitions,
  store,authority,security,verificationAuthority:current,
  reportHost:{authority:current,configured:context=>options.report.configured(context),runtime:context=>options.report.runtime(context)},
 });
 return Object.freeze({...runtime,migrationSql:probeSchemaSql(options.schema)+"\n"+probeBudgetSchemaSql(options.schema)});
}
