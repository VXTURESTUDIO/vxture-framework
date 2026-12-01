import { createHash } from "node:crypto";
import { createOidcClient, type OidcClientConfig } from "./oidc.js";
import { WriteError, trustedBase, boundedJson } from "./write-core.js";
import { isIdempotencyKey } from "@vxturestudio/product-framework/mutations";
export interface UsageFact {
    readonly workspaceId: string;
    readonly metric: string;
    readonly amount: string;
    readonly idempotencyKey: string;
    readonly endUserId?: string;
}
export interface UsageReceipt {
    readonly eventId: string;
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
    if (Object.keys(f).some(k => !['workspaceId', 'metric', 'amount', 'idempotencyKey', 'endUserId'].includes(k)) || !isWorkspace(f.workspaceId) || typeof f.metric !== 'string' || !/^[a-z][a-z0-9_.:-]{0,127}$/.test(f.metric) || typeof f.amount !== 'string' || !/^[1-9][0-9]{0,18}$/.test(f.amount) || BigInt(f.amount) > 9223372036854775807n || !isIdempotencyKey(f.idempotencyKey) || f.endUserId !== undefined && !isWorkspace(f.endUserId))
        throw new WriteError('invalid_input');
    return Object.freeze({ ...f });
}
/** Internal workers only. This factory mounts no browser route and performs no automatic retry. */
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
        let dispatched = false;
        try {
            const ticket = await oidc.exchangeService(workspace, workspace === null ? 'provisioning-read' : 'workspace');
            guard();
            dispatched = body !== undefined;
            const response = await fetch(base + path, { method: body === undefined ? 'GET' : 'POST', headers: { authorization: 'Bearer ' + ticket.token, accept: 'application/json', ...(body === undefined ? {} : { 'content-type': 'application/json' }) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }), redirect: 'error', ...{ cache: 'no-store' as const }, signal: AbortSignal.timeout(8000) });
            guard();
            if (response.status !== 200)
                throw new WriteError(dispatched && response.status >= 500 ? 'unknown_outcome' : 'unavailable');
            const raw = await boundedJson(response);
            guard();
            return raw;
        }
        catch (error) {
            if (error instanceof WriteError) {
                if (dispatched && ['disposed', 'unavailable'].includes(error.code))
                    throw new WriteError('unknown_outcome');
                throw error;
            }
            throw new WriteError(dispatched ? 'unknown_outcome' : 'unavailable');
        }
    }
    return Object.freeze({ namespace,
        async report(input: UsageFact): Promise<UsageReceipt> {
            guard();
            if (cfg.environment !== 'stable')
                throw new WriteError('denied');
            const fact = parseUsageFact(input);
            const r = await request('/usage/consume', fact.workspaceId, { workspace_id: fact.workspaceId, product: cfg.productCode, metric: fact.metric, amount: fact.amount, idempotency_key: fact.idempotencyKey, intent: 'report', ...(fact.endUserId === undefined ? {} : { end_user_id: fact.endUserId }) });
            if (typeof r.event_id !== 'string' || !isWorkspace(r.event_id) || typeof r.gated !== 'boolean' || r.replayed !== undefined && typeof r.replayed !== 'boolean')
                throw new WriteError('unknown_outcome');
            return Object.freeze({ eventId: r.event_id, gated: r.gated, replayed: r.replayed === true });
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
            readonly deliveryId: string;
        }) {
            guard();
            if (cfg.environment !== 'stable' || !isWorkspace(event.workspaceId) || !Number.isSafeInteger(event.seq) || event.seq < 1 || !isIdempotencyKey(event.deliveryId))
                throw new WriteError('invalid_input');
            const r = await request('/provisioning/ack', event.workspaceId, { workspace_id: event.workspaceId, product: cfg.productCode, status: 'ready', delivery_id: event.deliveryId, detail: { seq: event.seq } });
            if (r.workspace_id !== event.workspaceId || r.product !== cfg.productCode || typeof r.acked_at !== 'string' || !Number.isFinite(Date.parse(r.acked_at)) || typeof r.replayed !== 'boolean')
                throw new WriteError('unknown_outcome');
        },
        dispose() { disposed = true; }
    });
}
/** At-least-once report delivery: durable fact key is reused, never reserve or execute. */
export async function flushUsageOutbox(client: ReturnType<typeof createCustomerDeliveryClient>, store: UsageOutbox, invalidate: (workspace: string) => Promise<void>, limit = 50) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100)
        throw new WriteError('invalid_input');
    const rows = await store.pending(client.namespace, limit);
    if (!Array.isArray(rows) || rows.length > limit)
        throw new WriteError('unavailable');
    let confirmed = 0, deferred = 0, gated = 0, replayed = 0;
    for (const raw of rows) {
        const fact = parseUsageFact(raw);
        try {
            const receipt = await client.report(fact);
            await invalidate(fact.workspaceId);
            await store.confirm(client.namespace, fact, receipt);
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
