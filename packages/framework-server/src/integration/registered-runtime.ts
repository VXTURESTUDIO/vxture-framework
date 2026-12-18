import { createRegisteredHttpBinding, type RegisteredPlatformHost } from "../platform/http-binding.js";
import { createPlatformTransport, parsePlatformContext, samePlatformContext, snapshotProtocolJson, withinPlatformSignal, type PlatformContext, type PlatformOperation } from "../platform/transport.js";
import { createCommercialClient, type CommercialBinding } from "../platform/commercial.js";
import { createEntitlementClient, type EntitlementBinding } from "../platform/entitlements.js";
import { createAtlasClient } from "../platform/atlas.js";
import type { AtlasContract } from "../platform/atlas-parsers.js";
import { createRunosClient } from "../platform/runos.js";
import { createWorkforceDirectory, type WorkforceBinding } from "../platform/workforce.js";
import { createProviderVisibility, type ProviderVisibilityBinding } from "../platform/provider.js";
import { createStandardProbeDefinitions, type StandardProbeBinding, type StandardProbeClients } from "./standard.js";
import { createPostgresPlatformAcceptance } from "./postgres-runtime.js";
import { ProbeError } from "./probes.js";

type PostgresOptions = Parameters<typeof createPostgresPlatformAcceptance>[0];
export interface RegisteredAcceptanceBinding {
  readonly host: RegisteredPlatformHost;
  readonly operations: readonly PlatformOperation[];
  readonly commercial?: CommercialBinding;
  readonly entitlements?: EntitlementBinding;
  readonly workforce?: WorkforceBinding;
  readonly provider?: ProviderVisibilityBinding;
  readonly atlas?: AtlasContract;
  readonly runos?: boolean;
}
export interface RegisteredAcceptanceOptions extends Omit<PostgresOptions, "readDefinitions" | "catalog" | "execution"> {
  /** Resolve from the verified employee's acceptance policy. May return an independent customer
   * scope for C2/C3, but never reuse employee credentials for that scope. Called on every lookup.
   */
  binding(context: PlatformContext, signal: AbortSignal, checkId?: string): Promise<RegisteredAcceptanceBinding>;
  readonly standard: Omit<StandardProbeBinding, "clients">;
  readonly enabled: Parameters<typeof createStandardProbeDefinitions>[1];
  readonly catalog: Omit<PostgresOptions["catalog"], "clients">;
  readonly execution: Omit<PostgresOptions["execution"], "clients">;
}
/** One request-scoped composition: vault HTTP -> clients -> live catalog -> PG receipts/budget
 * -> authenticated same-origin handlers. No global actor, DDL or network activity at creation.
 */
export function createRegisteredPlatformAcceptance(options: RegisteredAcceptanceOptions) {
  const transports = new Set<ReturnType<typeof createPlatformTransport>>();
  const scopes = new Map<string, PlatformContext>();
  let disposed = false;
  const alive = () => { if (disposed) throw new ProbeError("unavailable"); };
  const authoritySnapshot = async () => {
    alive();
    const raw = snapshotProtocolJson(await options.host.current(), 8192) as Awaited<ReturnType<RegisteredAcceptanceOptions["host"]["current"]>>;
    const context = parsePlatformContext(raw.context);
    if (raw.allowed !== true || context.plane !== "workforce" || typeof raw.subject !== "string" || !raw.subject.length || raw.subject.length > 512 || typeof raw.stamp !== "string" || !raw.stamp.length || raw.stamp.length > 512) throw new ProbeError("denied");
    alive(); return Object.freeze({ subject: raw.subject, stamp: raw.stamp, context });
  };
  async function clients(context: PlatformContext, signal: AbortSignal, checkId?: string): Promise<StandardProbeClients> {
    alive(); context = parsePlatformContext(context);
    const authority = await withinPlatformSignal(authoritySnapshot, signal);
    if (!samePlatformContext(context, authority.context)) throw new ProbeError("denied");
    const selected = await withinPlatformSignal(() => options.binding(context, signal, checkId), signal);
    alive();
    let acceptanceContext: PlatformContext | undefined;
    const registered: RegisteredPlatformHost = {
      async current() {
        alive();
        const matches = (latest: Awaited<ReturnType<typeof authoritySnapshot>>) => latest.subject === authority.subject && latest.stamp === authority.stamp && samePlatformContext(context, latest.context);
        if (!matches(await authoritySnapshot())) throw new ProbeError("conflict");
        const value = parsePlatformContext(await selected.host.current());
        if (!matches(await authoritySnapshot())) throw new ProbeError("conflict");
        if (acceptanceContext && !samePlatformContext(acceptanceContext, value)) throw new ProbeError("conflict");
        return value;
      },
      origin: (operation, scope) => selected.host.origin(operation, scope),
      authorize: (operation, scope, request) => selected.host.authorize(operation, scope, request),
    };
    const binding = createRegisteredHttpBinding(registered, selected.atlas ? { atlasContract: selected.atlas } : {});
    const transport = createPlatformTransport(binding, selected.operations);
    transports.add(transport);
    // The selected transport can have a customer acceptance plane. The employee authority stays
    // separate and is checked again before returning it; each transport pins its own live scope.
    try {
      acceptanceContext = await transport.current();
      const key = checkId ?? "default", previous = scopes.get(key);
      if (previous && !samePlatformContext(previous, acceptanceContext)) throw new ProbeError("conflict");
      scopes.set(key, acceptanceContext);
      const after = await withinPlatformSignal(authoritySnapshot, signal);
      if (authority.subject !== after.subject || authority.stamp !== after.stamp || !samePlatformContext(context, after.context)) throw new ProbeError("conflict");
      alive();
      return Object.freeze({ transport, acceptanceContext,
        ...(selected.commercial ? { commercial: createCommercialClient(transport, selected.commercial) } : {}),
        ...(selected.entitlements ? { entitlements: createEntitlementClient(transport, selected.entitlements) } : {}),
        ...(selected.workforce ? { workforce: createWorkforceDirectory(transport, selected.workforce) } : {}),
        ...(selected.provider ? { provider: createProviderVisibility(transport, selected.provider) } : {}),
        ...(selected.atlas ? { atlas: createAtlasClient(transport, selected.atlas) } : {}),
        ...(selected.runos === true ? { runos: createRunosClient(transport) } : {}),
      });
    } catch (error) { transport.dispose(); transports.delete(transport); throw error; }
  }
  const standard: StandardProbeBinding = {
    configuration: context => options.standard.configuration(context),
    identity: context => options.standard.identity(context),
    ...(options.standard.customerIdentity ? { customerIdentity: (context: PlatformContext) => options.standard.customerIdentity!(context) } : {}),
    ...(options.standard.customerExchange ? { customerExchange: (context: PlatformContext) => options.standard.customerExchange!(context) } : {}),
    clients: (context, id) => clients(context, AbortSignal.timeout(15000), id),
  };
  const runtime = createPostgresPlatformAcceptance({ pool: options.pool, schema: options.schema, host: options.host, http: options.http, report: options.report,
    readDefinitions: createStandardProbeDefinitions(standard, options.enabled),
    catalog: { clients, allow: (id, target, context, signal) => options.catalog.allow(id, target, context, signal),
      presentation: (id, context, signal) => options.catalog.presentation(id, context, signal),
      ...(options.catalog.additional ? { additional: (id: string, context: PlatformContext, signal: AbortSignal) => options.catalog.additional!(id, context, signal) } : {}),
    },
    execution: { clients: (id, context, signal) => clients(context, signal, id),
      ...(options.execution.permitExecution ? { async permitExecution(...args: Parameters<NonNullable<RegisteredAcceptanceOptions["execution"]["permitExecution"]>>) {
        const [input, context, signal] = args, before = await withinPlatformSignal(authoritySnapshot, signal);
        if (!samePlatformContext(before.context, context)) throw new ProbeError("conflict");
        const approved = await withinPlatformSignal(() => options.execution.permitExecution!(input, context, signal), signal);
        const after = await withinPlatformSignal(authoritySnapshot, signal);
        if (before.subject !== after.subject || before.stamp !== after.stamp || !samePlatformContext(before.context, after.context)) throw new ProbeError("conflict");
        return approved === true;
      } } : {}),
      ...(options.execution.permitConversation ? { permitConversation: (...args: Parameters<NonNullable<RegisteredAcceptanceOptions["execution"]["permitConversation"]>>) => options.execution.permitConversation!(...args) } : {}),
      ...(options.execution.provisioningFact ? { provisioningFact: (...args: Parameters<NonNullable<RegisteredAcceptanceOptions["execution"]["provisioningFact"]>>) => options.execution.provisioningFact!(...args) } : {}),
      ...(options.execution.reconcile ? { reconcile: (...args: Parameters<NonNullable<RegisteredAcceptanceOptions["execution"]["reconcile"]>>) => options.execution.reconcile!(...args) } : {}),
    },
  });
  return Object.freeze({ ...runtime,
    dispose() { disposed = true; for (const transport of transports) transport.dispose(); transports.clear(); scopes.clear(); },
  });
}
