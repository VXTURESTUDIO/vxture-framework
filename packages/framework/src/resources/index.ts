import type { Plane } from "../contracts/index.js";
export type ResourceState = "loading" | "ready" | "unknown" | "unavailable" | "unsupported";
export interface ResourceMetric {
    readonly metric: string;
    readonly label: string;
    readonly unit: string;
    readonly kind: "limit" | "counter" | "gauge";
}
export interface ResourceReading extends ResourceMetric {
    readonly state: ResourceState;
    readonly value: string | null;
    readonly limit: string | null;
    readonly used: string | null;
    readonly remaining: string | null;
    readonly reserved: string | null;
    readonly unlimited: boolean;
    readonly source: string;
    readonly observedAt: string | null;
}
export interface ResourceReport {
    readonly schemaVersion: 1;
    readonly plane: Plane;
    readonly scopeKey: string;
    readonly receivedAt: string;
    readonly readings: readonly ResourceReading[];
}
export function isExactDecimal(value: unknown): value is string { return typeof value === "string" && value.length <= 100 && /^-?(0|[1-9][0-9]*)(\.[0-9]+)?$/.test(value); }
export function validateResourceMetrics(metrics: readonly ResourceMetric[]): void {
    if (!Array.isArray(metrics) || metrics.length > 100)
        throw new Error("Invalid resource metrics");
    const seen = new Set<string>();
    for (const m of metrics) {
        if (!m || typeof m !== 'object' || Object.keys(m).sort().join() !== 'kind,label,metric,unit' || typeof m.metric !== 'string' || !/^[a-z][a-z0-9_.:-]{0,127}$/.test(m.metric) || seen.has(m.metric) ||
            typeof m.label !== 'string' || !m.label || m.label.length > 256 || typeof m.unit !== 'string' || !m.unit || m.unit.length > 64 || /[\u0000-\u001f]/.test(m.label + m.unit) || !['limit', 'counter', 'gauge'].includes(m.kind))
            throw new Error("Invalid resource metrics");
        seen.add(m.metric);
    }
}
export function parseResourceReport(raw: unknown, plane: Plane, scopeKey: string): ResourceReport {
    const fail = (): never => { throw new Error("Invalid resource report"); };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        return fail();
    const r = raw as Record<string, unknown>;
    if (!['customer', 'workforce'].includes(plane) || Object.keys(r).sort().join() !== 'plane,readings,receivedAt,schemaVersion,scopeKey' || r.schemaVersion !== 1 || r.plane !== plane || r.scopeKey !== scopeKey ||
        typeof r.scopeKey !== 'string' || !r.scopeKey || r.scopeKey.length > 256 || typeof r.receivedAt !== 'string' || !Number.isFinite(Date.parse(r.receivedAt)) || !Array.isArray(r.readings) || r.readings.length > 100)
        return fail();
    const readings = r.readings.map(rawItem => {
        if (!rawItem || typeof rawItem !== 'object' || Array.isArray(rawItem))
            return fail();
        const m = rawItem as ResourceReading;
        if (Object.keys(m).sort().join() !== 'kind,label,limit,metric,observedAt,remaining,reserved,source,state,unit,unlimited,used,value')
            return fail();
        validateResourceMetrics([{ metric: m.metric, label: m.label, unit: m.unit, kind: m.kind }]);
        if (!['loading', 'ready', 'unknown', 'unavailable', 'unsupported'].includes(m.state) || typeof m.unlimited !== 'boolean' || typeof m.source !== 'string' || !m.source || m.source.length > 256 || /[\u0000-\u001f\u007f]/.test(m.source) ||
            !(m.observedAt === null || typeof m.observedAt === 'string' && Number.isFinite(Date.parse(m.observedAt))) ||
            ![m.value, m.limit, m.used, m.remaining, m.reserved].every(v => v === null || isExactDecimal(v)) || m.state !== 'ready' && [m.value, m.limit, m.used, m.remaining, m.reserved].some(v => v !== null) ||
            m.state === 'ready' && m.value === null && !m.unlimited || m.limit !== null && m.limit.startsWith('-') ||
            m.unlimited && (m.limit !== null || m.state !== 'ready' || m.kind !== 'limit' || m.value !== null))
            return fail();
        return Object.freeze({ ...m });
    });
    if (new Set(readings.map(m => m.metric)).size !== readings.length)
        return fail();
    return Object.freeze({ schemaVersion: 1, plane, scopeKey, receivedAt: r.receivedAt, readings: Object.freeze(readings) });
}
export type HistoryKind = "usage" | "costs";
export interface HistoryQuery {
    readonly from: string;
    readonly to: string;
    readonly limit?: number;
    readonly cursor?: string;
    readonly task_id?: string;
    readonly provider?: string;
    readonly metric?: string;
    readonly group_by?: string;
}
export interface UsageRecord {
    readonly reservationId: string;
    readonly executionId: string;
    readonly taskId: string;
    readonly callId: string;
    readonly occurredAt: string;
    readonly quotaStatus: string;
    readonly costStatus: string;
    readonly measurements: readonly {
        readonly metric: string;
        readonly unit: string;
        readonly amount: string;
    }[];
}
export interface CostRecord {
    readonly key: string;
    readonly unit: string | null;
    readonly rawAmount: string | null;
    readonly creditsMicro: string;
    readonly snapshotAt: string;
    readonly amounts: readonly {
        readonly currency: string | null;
        readonly estimated: string | null;
        readonly confirmed: string | null;
        readonly pendingCount: string;
    }[];
}
export interface HistoryPage {
    readonly schemaVersion: 1;
    readonly plane: "workforce";
    readonly scopeKey: string;
    readonly kind: HistoryKind;
    readonly source: "accounts:operations-history";
    readonly items: readonly (UsageRecord | CostRecord)[];
    readonly nextCursor: string | null;
}
export function validateHistoryQuery(kind: HistoryKind, input: unknown): HistoryQuery {
    const fail = (): never => { throw new Error("Invalid history query"); };
    if (!input || typeof input !== 'object' || Array.isArray(input) || !['usage', 'costs'].includes(kind))
        return fail();
    const q = input as Record<string, unknown>;
    const allowed = ['from', 'to', 'limit', 'cursor', 'task_id', ...(kind === 'usage' ? ['provider', 'metric'] : ['group_by'])];
    if (Object.keys(q).some(k => !allowed.includes(k)))
        return fail();
    const date = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.000)?Z$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().replace('.000Z', 'Z') === v.replace('.000Z', 'Z');
    if (q.group_by !== undefined && !['day', 'month', 'provider'].includes(String(q.group_by)))
        return fail();
    if (!date(q.from) || !date(q.to) || Date.parse(q.to) <= Date.parse(q.from) || Date.parse(q.to) - Date.parse(q.from) > (kind === 'usage' ? 31 : 366) * 86400000 || q.limit !== undefined && (!Number.isSafeInteger(q.limit) || Number(q.limit) < 1 || Number(q.limit) > 100))
        return fail();
    for (const k of ['cursor', 'task_id', 'provider', 'metric', 'group_by'])
        if (q[k] !== undefined && (typeof q[k] !== 'string' || !q[k] || q[k].length > 512 || /[\u0000-\u001f\u007f]/.test(q[k] as string)))
            return fail();
    return Object.freeze({ ...q }) as unknown as HistoryQuery;
}
export function parseHistoryPage(raw: unknown, scopeKey: string, kind: HistoryKind): HistoryPage {
    const fail = (): never => { throw new Error("Invalid history page"); };
    const rec = (v: unknown): Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : fail();
    const keys = (v: Record<string, unknown>, expected: string) => { if (Object.keys(v).sort().join() !== expected.split(',').sort().join())
        fail(); };
    const str = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 512 && !/[\u0000-\u001f\u007f]/.test(v);
    const date = (v: unknown) => str(v) && Number.isFinite(Date.parse(v));
    const nullableDecimal = (v: unknown) => v === null || isExactDecimal(v);
    const r = rec(raw);
    keys(r, 'schemaVersion,plane,scopeKey,kind,source,items,nextCursor');
    if (!['usage', 'costs'].includes(kind) || r.schemaVersion !== 1 || r.plane !== 'workforce' || r.scopeKey !== scopeKey || !str(scopeKey) || r.kind !== kind || r.source !== 'accounts:operations-history' || !(r.nextCursor === null || str(r.nextCursor)) || !Array.isArray(r.items) || r.items.length > 100)
        return fail();
    const items = r.items.map(v => {
        const i = rec(v);
        if (kind === 'usage') {
            keys(i, 'reservationId,executionId,taskId,callId,occurredAt,quotaStatus,costStatus,measurements');
            if (![i.reservationId, i.executionId, i.taskId, i.callId].every(str) || !date(i.occurredAt) || !['reserved', 'settled', 'released', 'pending', 'overage'].includes(String(i.quotaStatus)) || !['pending', 'confirmed'].includes(String(i.costStatus)) || !Array.isArray(i.measurements) || i.measurements.length > 100)
                return fail();
            const measurements = i.measurements.map(v => { const m = rec(v); keys(m, 'metric,unit,amount'); if (!str(m.metric) || !str(m.unit) || !isExactDecimal(m.amount) || m.amount.startsWith('-'))
                return fail(); return Object.freeze({ ...m }); });
            return Object.freeze({ ...i, measurements: Object.freeze(measurements) });
        }
        keys(i, 'key,unit,rawAmount,creditsMicro,snapshotAt,amounts');
        if (!str(i.key) || !(i.unit === null || str(i.unit)) || !nullableDecimal(i.rawAmount) || !isExactDecimal(i.creditsMicro) || !date(i.snapshotAt) || !Array.isArray(i.amounts) || i.amounts.length > 100)
            return fail();
        const amounts = i.amounts.map(v => { const a = rec(v); keys(a, 'currency,estimated,confirmed,pendingCount'); if (!(a.currency === null || str(a.currency)) || !nullableDecimal(a.estimated) || !nullableDecimal(a.confirmed) || typeof a.pendingCount !== 'string' || !/^(0|[1-9][0-9]{0,99})$/.test(a.pendingCount))
            return fail(); return Object.freeze({ ...a }); });
        return Object.freeze({ ...i, amounts: Object.freeze(amounts) });
    });
    return Object.freeze({ ...r, items: Object.freeze(items) }) as unknown as HistoryPage;
}
