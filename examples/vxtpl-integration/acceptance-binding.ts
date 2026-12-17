import { createPlatformAcceptanceRuntime, createStandardProbeDefinitions } from "@vxturestudio/app-framework-server/integration";
import type { StandardProbeBinding, OperationsReportHost, VerificationHost, AcceptanceExecutorBinding, ProbeStore, ProbeAuthority, ProbeHttpSecurity } from "@vxturestudio/app-framework-server/integration";
/** Product-owned composition. Supply existing session/vault/pool adapters at the product root.
 * Does not import Framework source paths, mount routes, apply DDL or publish packages.
 */
export function bindProductAcceptance(ports:{
 standard:StandardProbeBinding;report:OperationsReportHost;verification:Omit<VerificationHost,"input">;
 execution:AcceptanceExecutorBinding;store:ProbeStore;authority:ProbeAuthority;security:ProbeHttpSecurity;
}){
 return createPlatformAcceptanceRuntime({
  reportHost:ports.report,verificationHost:ports.verification,execution:ports.execution,
  readDefinitions:createStandardProbeDefinitions(ports.standard,["configuration","identity","c2","c3","atlas","runos","workforce"]),
  store:ports.store,authority:ports.authority,security:ports.security,
 });
}

/** Preferred live-directory assembly, including scope-safe filtering and pinned Runos versions. */
export { createCatalogPlatformAcceptanceRuntime } from "@vxturestudio/app-framework-server/integration";
export { createPostgresPlatformAcceptance } from "@vxturestudio/app-framework-server/integration";

/** Existing inbox/outbox stores can migrate without introducing product config into the core. */
export { createRegisteredProvisioningRuntime, createRegisteredCustomerDelivery } from "@vxturestudio/app-framework-server/platform";
