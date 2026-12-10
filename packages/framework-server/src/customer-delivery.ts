import { createHash } from "node:crypto";
import { createOidcClient, type OidcClientConfig } from "./oidc.js";
import { WriteError, trustedBase } from "./write-core.js";
import { createRegisteredHttpBinding } from "./platform/http-binding.js";
import { isIdempotencyKey } from "@vxturestudio/app-framework/mutations";
import { withinPlatformSignal, snapshotProtocolJson, createPlatformTransport, platformJson, type PlatformOperation } from "./platform/transport.js";
export interface UsageFact {
    readonly workspaceId: string;
    readonly metric: string;
    readonly amount: string;
    readonly idempotencyKey: string;
    readonly endUserId?: string;
}
export interface UsageReceipt {
    readonly eventId: string | null;
    readonly gated: boolean;
    readonly replayed: boolean;
}
export interface UsageOutbox {
    /** Must persist atomically with product business facts and reject same scope/key with changed payload. */
    readonly record: (namespace: string, fact: UsageFact) => Promise<void>;
    readonly pending: (namespace: string, limit: number) => Promise<readonly UsageFact[]>;
    /** Compare the full immutable fact; never mark by an unscoped key. */
    readonly confirm: (namespace: string, fact: UsageFact, receipt: UsageReceipt) => Promise<void>;
}
export interface CustomerDeliveryConfig extends OidcClientConfig {
    readonly plane: "customer";
    readonly platformBaseUrl: string;
    readonly environment: "stable" | "beta";
    readonly deploymentId: string;
}
export const isWorkspace = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
export function parseUsageFact(raw: unknown): UsageFact {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        throw new WriteError('invalid_input');
    const f = raw as UsageFact;
    if (Object.keys(f).some(k => !['workspaceId', 'metric', 'amount', 'idempotencyKey', 'endUserId'].includes(k)) || !isWorkspace(f.workspaceId) || typeof f.metric !== 'string' || !/^[a-z][a-z0-9_.-]{0,63}$/.test(f.metric) || typeof f.amount !== 'string' || !/^[1-9][0-9]{0,17}$/.test(f.amount) || BigInt(f.amount) > 9223372036854775807n || !isIdempotencyKey(f.idempotencyKey) || f.endUserId !== undefined && !isWorkspace(f.endUserId))
        throw new WriteError('invalid_input');
    return Object.freeze({ ...f });
}
/** Internal workers only. This factory mounts no browser route and performs no automatic retry. */
/** @deprecated New hosts use createRegisteredCustomerDelivery with a registration/vault binding. */
export function createCustomerDeliveryClient(input: CustomerDeliveryConfig, authorization: () => Promise<string>) {
    const cfg = Object.freeze({ ...input });
    const base = trustedBase(cfg.platformBaseUrl);
    if (cfg.plane !== 'customer' || !['stable', 'beta'].includes(cfg.environment) || typeof cfg.deploymentId !== 'string' || !cfg.deploymentId || cfg.deploymentId.length > 256)
        throw new WriteError('invalid_input');
    const oidc = createOidcClient(cfg, authorization);
    let disposed = false;
    const guard = () => { if (disposed)
        throw new WriteError('disposed'); };
    const namespace = createHash('sha256').update(JSON.stringify([cfg.issuer, cfg.clientId, cfg.productCode, cfg.environment, cfg.deploymentId])).digest('hex');
    async function request(path: string, workspace: string | null, body?: Record<string, unknown>) {
        guard();
        const url = new URL(path, base), operation: PlatformOperation = url.pathname === "/usage/consume" ? "commercial.consume" : url.pathname === "/provisioning/ack" ? "commercial.ack" : "commercial.provisioning";
        const context = Object.freeze({ plane: "customer" as const, partition: namespace, scopeKey: createHash("sha256").update(JSON.stringify([namespace, workspace])).digest("hex"), generation: 1, bindingRevision: cfg.deploymentId });
        let dispatched = false;
        const transport = createPlatformTransport(createRegisteredHttpBinding({
            async current() { guard(); return context; }, origin: async () => base,
            async authorize(_operation, _context, prepared) {
                const ticket = await oidc.exchangeService(workspace, workspace === null ? 'provisioning-read' : 'workspace');
                guard(); const headers = new Headers(prepared.headers); headers.set("authorization", "Bearer " + ticket.token);
                dispatched = body !== undefined;
                return new Request(prepared, { headers });
            },
        }), [operation]);
        try {
            const query: Record<string,string> = {}; for (const [key,value] of url.searchParams) query[key]=value;
            const lease = await transport.request(operation, { ...(body === undefined ? { query } : { body }), timeoutMs: 8000 });
            if (lease.response.status !== 200) { const status = lease.response.status; lease.cancel(); throw new WriteError(dispatched && status >= 500 ? 'unknown_outcome' : 'unavailable'); }
            const raw = await platformJson(lease, operation);
            if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new WriteError(dispatched ? "unknown_outcome" : "unavailable");
            guard(); return raw as Record<string,unknown>;
        } catch (error) {
            if (error instanceof WriteError) {
                if (dispatched && ['disposed', 'unavailable'].includes(error.code)) throw new WriteError('unknown_outcome');
                throw error;
            }
            throw new WriteError(dispatched ? 'unknown_outcome' : 'unavailable');
        } finally { transport.dispose(); }
    }
    return Object.freeze({ namespace,
        async report(input: UsageFact): Promise<UsageReceipt> {
            guard();
            if (cfg.environment !== 'stable')
                throw new WriteError('denied');
            const fact = parseUsageFact(input);
            const r = await request('/usage/consume', fact.workspaceId, { workspace_id: fact.workspaceId, product: cfg.productCode, metric: fact.metric, amount: fact.amount, idempotency_key: fact.idempotencyKey, intent: 'report', ...(fact.endUserId === undefined ? {} : { end_user_id: fact.endUserId }) });
            if (r.event_id !== undefined && !isWorkspace(r.event_id) || typeof r.gated !== 'boolean' || r.replayed !== undefined && typeof r.replayed !== 'boolean')
                throw new WriteError('unknown_outcome');
            return Object.freeze({ eventId: typeof r.event_id === 'string' ? r.event_id : null, gated: r.gated, replayed: r.replayed === true });
        },
        async list(cursor: string | null) {
            guard();
            if (cursor !== null && (typeof cursor !== 'string' || !cursor || cursor.length > 512 || /[\u0000-\u001f]/.test(cursor)))
                throw new WriteError('invalid_input');
            const params = new URLSearchParams({ limit: '100', ...(cursor === null ? {} : { cursor }) });
            return request('/platform/provisioning?' + params, null);
        },
        async acknowledge(event: {
            readonly workspaceId: string;
            readonly seq: number;
            readonly deliveryId?: string;
        }) {
            guard();
            if (cfg.environment !== 'stable' || !isWorkspace(event.workspaceId) || !Number.isSafeInteger(event.seq) || event.seq < 1 || (event.deliveryId !== undefined && !isWorkspace(event.deliveryId)))
                throw new WriteError('invalid_input');
            const r = await request('/provisioning/ack', event.workspaceId, { workspace_id: event.workspaceId, product: cfg.productCode, status: 'ready', seq: event.seq, release_channel: 'stable', ...(event.deliveryId === undefined ? {} : { delivery_id: event.deliveryId }) });
            if (r.workspace_id !== event.workspaceId || r.product !== cfg.productCode || typeof r.acked_at !== 'string' || !Number.isFinite(Date.parse(r.acked_at)) || typeof r.replayed !== 'boolean' || r.binding !== 'bound' || r.seq !== event.seq || r.current_seq !== event.seq || r.release_channel !== 'stable')
                throw new WriteError('unknown_outcome');
        },
        dispose() { disposed = true; }
    });
}
/** At-least-once report delivery: durable fact key is reused, never reserve or execute. */
export async function flushUsageOutbox(client: {readonly namespace:string;report(input:UsageFact):Promise<UsageReceipt>}, store: UsageOutbox, invalidate: (workspace: string) => Promise<void>, limit = 50, signal?: AbortSignal) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100)
        throw new WriteError('invalid_input');
    const reading = signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000);
    const rows = snapshotProtocolJson(await withinPlatformSignal(() => store.pending(client.namespace, limit), reading), 1048576) as readonly UsageFact[];
    if (!Array.isArray(rows) || rows.length > limit)
        throw new WriteError('unavailable');
    let confirmed = 0, deferred = 0, gated = 0, replayed = 0;
    for (const raw of rows) {
        signal?.throwIfAborted();
        const fact = parseUsageFact(raw);
        const active = signal ? AbortSignal.any([signal, AbortSignal.timeout(25000)]) : AbortSignal.timeout(25000);
        const wait = <T>(work: () => Promise<T>) => withinPlatformSignal(work, active);
        try {
            const receipt = await wait(() => client.report(fact));
            if (!receipt || !(receipt.eventId === null || isWorkspace(receipt.eventId)) || typeof receipt.gated !== "boolean" || typeof receipt.replayed !== "boolean") throw new WriteError("unknown_outcome");
            await wait(() => invalidate(fact.workspaceId));
            await wait(() => store.confirm(client.namespace, fact, receipt));
            confirmed++;
            if (receipt.gated)
                gated++;
            if (receipt.replayed)
                replayed++;
        }
        catch {
            deferred++;
        }
    }
    return Object.freeze({ scanned: rows.length, confirmed, deferred, gated, replayed });
}
