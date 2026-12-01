import { createHash } from "node:crypto";
import { parseHistoryPage, isExactDecimal, validateResourceMetrics, parseResourceReport, type ResourceMetric, type ResourceReading, type ResourceReport } from "@vxturestudio/product-framework/resources";
import { CustomerProtocolError } from "./customer.js";
export class ResourceAccessError extends Error {
    constructor(readonly status: 401 | 403 | 409) { super('Resource access denied'); }
}
export const resourceScopeKey = (values: readonly unknown[]) => createHash('sha256').update(JSON.stringify(values)).digest('hex');
function record(raw: unknown): Record<string, unknown> { if (!raw || typeof raw !== 'object' || Array.isArray(raw))
    throw new CustomerProtocolError('invalid_response'); return raw as Record<string, unknown>; }
function number(raw: unknown): string | null {
    if (raw === null || raw === undefined)
        return null;
    if (typeof raw !== 'number' || !Number.isFinite(raw) || Math.abs(raw) > Number.MAX_SAFE_INTEGER)
        throw new CustomerProtocolError('invalid_response');
    let value = String(raw);
    if (value.includes('e')) {
        const [mantissa, exponent] = value.split('e'), negative = mantissa!.startsWith('-'), parts = (negative ? mantissa!.slice(1) : mantissa!).split('.'), digits = parts.join(''), point = parts[0]!.length + Number(exponent);
        value = (negative ? '-' : '') + (point <= 0 ? '0.' + '0'.repeat(-point) + digits : point >= digits.length ? digits + '0'.repeat(point - digits.length) : digits.slice(0, point) + '.' + digits.slice(point));
    }
    if (!isExactDecimal(value))
        throw new CustomerProtocolError('invalid_response');
    return value;
}
function decimal(raw: unknown): string | null { if (raw === null || raw === undefined)
    return null; if (!isExactDecimal(raw))
    throw new CustomerProtocolError('invalid_response'); return raw; }
function sum(values: readonly string[]): string {
    const scale = Math.max(0, ...values.map(v => (v.split('.')[1] ?? '').length));
    const total = values.reduce((n, value) => { const negative = value.startsWith('-'), [whole, fraction = ''] = (negative ? value.slice(1) : value).split('.'); const scaled = BigInt(whole!) * 10n ** BigInt(scale) + BigInt(fraction.padEnd(scale, '0') || '0'); return n + (negative ? -scaled : scaled); }, 0n);
    const sign = total < 0n ? '-' : '', digits = (total < 0n ? -total : total).toString().padStart(scale + 1, '0');
    return scale ? sign + digits.slice(0, -scale) + '.' + digits.slice(-scale) : sign + digits;
}
const blank = (m: ResourceMetric, state: ResourceReading['state'], source: string): ResourceReading => ({ ...m, state, source, value: null, limit: null, used: null, remaining: null, reserved: null, unlimited: false, observedAt: null });
export function customerResourceReport(raw: unknown, workspace: string, product: string, scopeKey: string, metrics: readonly ResourceMetric[]): ResourceReport {
    validateResourceMetrics(metrics);
    const root = record(raw);
    if (root.workspace_id !== workspace || root.product !== product || !Array.isArray(root.quota_pools))
        throw new CustomerProtocolError('invalid_response');
    const limits = record(root.limits);
    const readings = metrics.map(m => {
        const empty = blank(m, 'unknown', 'platform:c2');
        if (m.kind === 'gauge')
            return blank(m, 'unsupported', 'product:gauge-not-configured');
        if (m.kind === 'limit') {
            const cap = number(limits[m.metric]);
            if (cap === null)
                return empty;
            if (cap === '-1')
                return { ...empty, state: 'ready' as const, unlimited: true };
            if (cap.startsWith('-'))
                throw new CustomerProtocolError('invalid_response');
            return { ...empty, state: 'ready' as const, value: cap, limit: cap };
        }
        const pools = (root.quota_pools as unknown[]).map(record).filter(p => p.metric === m.metric);
        if (!pools.length)
            return empty;
        const remaining = pools.map(p => number(p.remaining)), caps = pools.map(p => number(p.limit));
        if (remaining.some(v => v === null) || caps.some(v => v === null))
            return empty;
        if (caps.some(v => v!.startsWith('-')))
            throw new CustomerProtocolError('invalid_response');
        const left = sum(remaining as string[]), cap = sum(caps as string[]);
        return { ...empty, state: 'ready' as const, value: left, remaining: left, limit: cap };
    });
    return parseResourceReport({ schemaVersion: 1, plane: 'customer', scopeKey, receivedAt: new Date().toISOString(), readings }, 'customer', scopeKey);
}
export function workforceResourceReport(raw: unknown, productId: string, environment: string, scopeKey: string, metrics: readonly ResourceMetric[]): ResourceReport {
    validateResourceMetrics(metrics);
    const root = record(raw), page = record(root.quotas);
    if (root.product_id !== productId || root.environment !== environment || !['enabled', 'ready', 'execution_available'].every(k => typeof root[k] === 'boolean') || page.nextCursor !== null || !Array.isArray(page.items) || page.items.length > 100)
        throw new CustomerProtocolError('invalid_response');
    const quotas = page.items.map(record);
    if (new Set(quotas.map(q => q.metric)).size !== quotas.length)
        throw new CustomerProtocolError('invalid_response');
    const readings = metrics.map(m => {
        const empty = blank(m, 'unknown', 'accounts:operations-context'), q = quotas.find(q => q.metric === m.metric);
        if (!q)
            return empty;
        if (q.unit !== null && q.unit !== undefined && q.unit !== m.unit || !['counter', 'gauge'].includes(String(q.kind)) || typeof q.configured !== 'boolean' || typeof q.metering_available !== 'boolean')
            throw new CustomerProtocolError('invalid_response');
        if (m.kind === 'gauge' && q.kind !== 'gauge' || m.kind === 'counter' && q.kind !== 'counter')
            throw new CustomerProtocolError('invalid_response');
        const configuration = q.current ?? q.configuration;
        const cap = configuration === undefined || configuration === null ? null : decimal(record(configuration).limit);
        if (cap !== null && cap.startsWith('-'))
            throw new CustomerProtocolError('invalid_response');
        const used = decimal(q.used), remaining = decimal(q.remaining), reserved = decimal(q.reserved), value = m.kind === 'gauge' ? decimal(q.value) : m.kind === 'limit' ? cap : remaining;
        if (!q.metering_available && m.kind !== 'limit' || !q.configured && m.kind === 'limit' || value === null)
            return empty;
        return { ...empty, state: 'ready' as const, value, limit: cap, used, remaining, reserved };
    });
    return parseResourceReport({ schemaVersion: 1, plane: 'workforce', scopeKey, receivedAt: new Date().toISOString(), readings }, 'workforce', scopeKey);
}
export function projectHistoryPage(raw: unknown, productId: string, environment: string, scopeKey: string, kind: import("@vxturestudio/product-framework/resources").HistoryKind, query: import("@vxturestudio/product-framework/resources").HistoryQuery) {
    const r = record(raw);
    if (!Array.isArray(r.items) || r.items.length > (query.limit ?? 100) || !(r.nextCursor === null || typeof r.nextCursor === 'string' && r.nextCursor.length > 0 && r.nextCursor.length <= 512) || query.cursor !== undefined && r.nextCursor === query.cursor)
        throw new CustomerProtocolError('invalid_response');
    const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
    const items = r.items.map(raw => {
        const i = record(raw);
        if (kind === 'usage') {
            if (query.provider !== undefined && i.reporter !== query.provider || typeof i.occurred_at !== 'string' || !Number.isFinite(Date.parse(i.occurred_at)) || Date.parse(i.occurred_at) < Date.parse(query.from) || Date.parse(i.occurred_at) >= Date.parse(query.to) || i.product_id !== productId || i.environment !== environment || !uuid.test(String(i.reservation_id)) || !uuid.test(String(i.execution_id)) || query.task_id !== undefined && i.task_id !== query.task_id || !Array.isArray(i.measurements))
                throw new CustomerProtocolError('invalid_response');
            if (query.metric !== undefined && !i.measurements.some(raw => record(raw).metric === query.metric))
                throw new CustomerProtocolError('invalid_response');
            return { reservationId: i.reservation_id, executionId: i.execution_id, taskId: i.task_id, callId: i.call_id, occurredAt: i.occurred_at, quotaStatus: i.quota_status, costStatus: i.cost_status, measurements: i.measurements.map(raw => { const m = record(raw); return { metric: m.metric, unit: m.unit, amount: m.amount }; }) };
        }
        if (i.product_id !== undefined && i.product_id !== productId || i.environment !== undefined && i.environment !== environment || !Array.isArray(i.amounts))
            throw new CustomerProtocolError('invalid_response');
        return { key: i.key, unit: i.unit, rawAmount: i.raw_amount, creditsMicro: i.credits_micro, snapshotAt: i.snapshot_at, amounts: i.amounts.map(raw => { const a = record(raw); return { currency: a.currency, estimated: a.estimated, confirmed: a.confirmed, pendingCount: a.pending_count }; }) };
    });
    try {
        return parseHistoryPage({ schemaVersion: 1, plane: 'workforce', scopeKey, kind, source: 'accounts:operations-history', items, nextCursor: r.nextCursor }, scopeKey, kind);
    }
    catch {
        throw new CustomerProtocolError('invalid_response');
    }
}
