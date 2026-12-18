import { createProbeCoordinator, type ProbeAuthority, type ProbeDefinition, type ProbeStore } from "./probes.js";
import { createOperationsReportService, type OperationsReportHost } from "./report.js";
import { createOperationsReportHttpHandler } from "./report-http.js";
import { createCapabilityVerificationService, type VerificationHost } from "./verification.js";
import { createCapabilityVerificationHttpHandler } from "./verification-http.js";
import { createAcceptanceExecutorDefinitions, prepareAcceptanceInput, type AcceptanceExecutorBinding } from "./executors.js";
import type { ProbeHttpSecurity } from "./http.js";
import { createAcceptanceCatalog, type AcceptanceCatalogBinding } from "./catalog.js";
/** Product embeds this runtime. No routes are mounted, DDL applied or probes run at construction. */
export function createPlatformAcceptanceRuntime(options:{
 readonly reportHost:OperationsReportHost;
 readonly verificationHost:Omit<VerificationHost,"input">;
 readonly execution:AcceptanceExecutorBinding;
 readonly readDefinitions:readonly ProbeDefinition[];
 readonly store:ProbeStore;readonly authority:ProbeAuthority;readonly security:ProbeHttpSecurity;
}){
 const definitions=[...options.readDefinitions,...createAcceptanceExecutorDefinitions(options.execution)];
 const coordinator=createProbeCoordinator(definitions,options.store,options.authority);
 const report=createOperationsReportService(options.reportHost,definitions,coordinator);
 const verification=createCapabilityVerificationService({
  authority:()=>options.verificationHost.authority(),
  prepare:(id,context,signal)=>options.verificationHost.prepare(id,context,signal),
  ...(options.verificationHost.describe?{describe:(id:string,target:string,context:Parameters<NonNullable<VerificationHost["describe"]>>[2],signal:AbortSignal)=>options.verificationHost.describe!(id,target,context,signal)}:{}),
  async input(id,input,context,signal){return prepareAcceptanceInput(options.execution,id,input,context,signal);},
 },coordinator);
 return Object.freeze({coordinator,report,verification,
  reportHttp:createOperationsReportHttpHandler(report,options.security),
  verificationHttp:createCapabilityVerificationHttpHandler(verification,options.security),
 });
}

/** Complete live-directory composition; product supplies authority/persistence, not dropdown copies. */
export function createCatalogPlatformAcceptanceRuntime(options:Omit<Parameters<typeof createPlatformAcceptanceRuntime>[0],"verificationHost"|"execution">&{
 readonly catalog:AcceptanceCatalogBinding;
 readonly verificationAuthority:VerificationHost["authority"];
 readonly execution:Omit<AcceptanceExecutorBinding,"targets">;
}){
 const catalog=createAcceptanceCatalog(options.catalog),ports=options.execution;
 const execution:AcceptanceExecutorBinding={targets:catalog.targets,clients:(id,context,signal)=>ports.clients(id,context,signal),
  ...(ports.permitExecution?{permitExecution:(...args:Parameters<NonNullable<AcceptanceExecutorBinding["permitExecution"]>>)=>ports.permitExecution!(...args)}:{}),
  ...(ports.permitConversation?{permitConversation:(input:Parameters<NonNullable<AcceptanceExecutorBinding["permitConversation"]>>[0],context:Parameters<NonNullable<AcceptanceExecutorBinding["permitConversation"]>>[1],signal:AbortSignal)=>ports.permitConversation!(input,context,signal)}:{}),
  ...(ports.provisioningFact?{provisioningFact:(target:string,context:Parameters<NonNullable<AcceptanceExecutorBinding["provisioningFact"]>>[1],signal:AbortSignal)=>ports.provisioningFact!(target,context,signal)}:{}),
  ...(ports.reconcile?{reconcile:(receipt:Parameters<NonNullable<AcceptanceExecutorBinding["reconcile"]>>[0],signal:AbortSignal)=>ports.reconcile!(receipt,signal)}:{}),
 };
 return createPlatformAcceptanceRuntime({reportHost:options.reportHost,readDefinitions:options.readDefinitions,store:options.store,authority:options.authority,security:options.security,
  verificationHost:{authority:()=>options.verificationAuthority(),prepare:catalog.prepare,describe:catalog.describe},execution});
}
