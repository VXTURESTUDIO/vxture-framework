import type { CustomerScope, ServerSession, CommercialCachePort } from "../customer.js";
import { createRegisteredHttpBinding, type RegisteredPlatformHost } from "./http-binding.js";
import { createPlatformTransport, platformJson, protocolRecord, requirePlatformStatus, samePlatformContext, withinPlatformSignal, snapshotProtocolJson } from "./transport.js";
import { createCachedEntitlementClient, type EntitlementBinding } from "./entitlements.js";

export interface CustomerAccessHost {
  /** Resolve the verified session's OBO registration; credentials stay in the host/vault. */
  binding(session: ServerSession, scope: CustomerScope): Promise<{
    readonly host: RegisteredPlatformHost;
    readonly entitlements: EntitlementBinding;
    matches(scope: CustomerScope): Promise<boolean>;
  }>;
}
/** C2 subscription and per-person seat remain separate facts. Never cache the seat decision.
 * Fixed endpoints reuse the registered HTTP mechanism; host does not implement network protocols.
 */
export function createRegisteredCustomerAccess(host: CustomerAccessHost, cache: CommercialCachePort) {
  return Object.freeze({ async access(session: ServerSession, scope: CustomerScope) {
    session = snapshotProtocolJson(session, 131072) as ServerSession;
    scope = snapshotProtocolJson(scope, 8192) as CustomerScope;
    const signal = AbortSignal.timeout(15000);
    const selected = await withinPlatformSignal(() => host.binding(session, scope), signal);
    if (!selected.entitlements.cachePartition) throw Error("Shared workspace entitlement cache partition required");
    if (session.subject !== scope.subject || await withinPlatformSignal(() => selected.matches(scope), signal) !== true) throw Error("Customer access binding mismatch");
    const transport = createPlatformTransport(createRegisteredHttpBinding(selected.host), ["commercial.entitlements", "commercial.access"]);
    try {
      const context = await transport.current();
      if (context.plane !== "customer") throw Error("Customer plane required");
      const commercial = await createCachedEntitlementClient(transport, selected.entitlements, cache).read(signal);
      const lease = await transport.request("commercial.access", { signal, expectedContext: context });
      requirePlatformStatus(lease, "commercial.access");
      const seat = protocolRecord(await platformJson(lease, "commercial.access"));
      if (seat.workspace_id !== scope.workspaceId || seat.org_id !== scope.organizationId || seat.subject !== scope.subject || typeof seat.product !== "string" || typeof seat.allowed !== "boolean" || await withinPlatformSignal(() => selected.entitlements.matches(scope.workspaceId, String(seat.product)), signal) !== true) throw Error("Customer seat mismatch");
      if (commercial.workspace_id !== scope.workspaceId || seat.product !== commercial.product || !samePlatformContext(context, await transport.current()) || await withinPlatformSignal(() => selected.matches(scope), signal) !== true) throw Error("Customer context changed");
      signal.throwIfAborted(); return Object.freeze({ commercial, allowed: seat.allowed });
    } finally { transport.dispose(); }
  } });
}
