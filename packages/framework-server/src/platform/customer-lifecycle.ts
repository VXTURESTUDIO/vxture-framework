import { flushUsageOutbox, type UsageOutbox, type UsageFact } from "../customer-delivery.js";
import type { BoundProvisioningPorts, ProvisioningInbox, ProvisioningEffects } from "../provisioning.js";
import type { CommercialCachePort } from "../customer.js";
import { createRegisteredCustomerDelivery, type RegisteredUsageDeliveryHost } from "./usage-delivery-adapter.js";
import { createRegisteredProvisioningRuntime } from "./provisioning-adapter.js";
import { createEntitlementCacheInvalidator } from "./entitlements.js";
import { withinPlatformSignal } from "./transport.js";

export interface CustomerLifecycleOptions {
  readonly namespace: string;
  readonly environment: "stable" | "beta";
  readonly cache: CommercialCachePort;
  readonly inbox: ProvisioningInbox & Required<Pick<ProvisioningInbox, "renew">>;
  /** Must be atomic with business facts. A separate Redis write after PG commit is not atomic. */
  readonly outbox: UsageOutbox;
  readonly effects: Pick<ProvisioningEffects, "apply">;
  readonly transport: RegisteredUsageDeliveryHost;
  readonly webhook: Pick<BoundProvisioningPorts, "verify" | "event" | "reconciliationEvent">;
  /** Exact same opaque workspace partition used by EntitlementBinding.cachePartition. */
  cachePartition(workspaceId: string): Promise<string>;
}
/** One background lifecycle: effect commit -> C2 invalidate -> ACK; report -> invalidate -> confirm.
 * No timer, automatic DDL, credentials or concrete product registration at construction.
 */
export function createCustomerLifecycle(options: CustomerLifecycleOptions) {
  if (typeof options.inbox.renew !== "function") throw Error("Owned provisioning lease renewal required");
  const namespace = options.namespace, environment = options.environment;
  const cache = createEntitlementCacheInvalidator(options.cache), partition = options.cachePartition.bind(options);
  const outbox = options.outbox, apply = options.effects.apply.bind(options.effects);
  let disposed = false, flushing: Promise<Awaited<ReturnType<typeof flushUsageOutbox>>> | null = null;
  const guard = () => { if (disposed) throw Error("Customer lifecycle disposed"); };
  const invalidate = async (workspace: string) => {
    guard(); const value = await withinPlatformSignal(() => partition(workspace), AbortSignal.timeout(10000));
    guard(); await cache.invalidate(value); guard();
  };
  const receiver = createRegisteredProvisioningRuntime({ namespace, environment }, {
    transport: options.transport, inbox: options.inbox, effects: { apply, invalidate }, webhook: options.webhook,
  });
  const delivery = createRegisteredCustomerDelivery(namespace, options.transport);
  return Object.freeze({
    namespace,
    handle: (request: Request) => { guard(); return receiver.handle(request); },
    drain: (limit = 50) => { guard(); return receiver.drain(limit); },
    reconcile: (maximumPages = 100) => { guard(); return receiver.reconcile(maximumPages); },
    /** Only use when the supplied outbox participates in the host's business transaction. */
    record: async (fact: UsageFact) => { guard(); if (environment !== "stable") throw Error("Stable usage required"); await outbox.record(namespace, fact); guard(); },
    flush(limit = 50, signal?: AbortSignal) {
      guard(); if (environment !== "stable") throw Error("Stable usage required");
      // Single worker per instance. Distributed store/idempotency rules remain authoritative.
      if (flushing) return flushing;
      flushing = flushUsageOutbox(delivery, outbox, invalidate, limit, signal).finally(() => { flushing = null; });
      return flushing;
    },
    dispose() { disposed = true; receiver.dispose(); delivery.dispose(); },
  });
}
