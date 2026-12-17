/** Browser-safe command and receipt contracts. They never establish authority. */
export type StaffCommand = {
    readonly action: "grant";
    readonly subject: string;
    readonly role: "owner" | "member";
    readonly reason: string;
} | {
    readonly action: "revoke";
    readonly subject: string;
    readonly reason: string;
} | {
    readonly action: "transfer";
    readonly subject: string;
    readonly previous_owner_role: "member" | "revoked";
    readonly reason: string;
};
export interface MutationPreconditions {
    readonly revision: string;
    readonly idempotencyKey: string;
}
export interface MutationReceipt {
    readonly schemaVersion: 1;
    readonly plane: "workforce";
    readonly scopeKey: string;
    readonly status: "committed";
    readonly revision: string;
    readonly idempotencyKey: string;
}
export interface StaffEvent {
    readonly eventId: string;
    readonly revision: string;
    readonly action: string;
    readonly occurredAt: string;
    readonly subject: string | null;
}
export interface StaffEventPage {
    readonly schemaVersion: 1;
    readonly plane: "workforce";
    readonly scopeKey: string;
    readonly items: readonly StaffEvent[];
    readonly nextCursor: string | null;
}
export const isRevision = (v: unknown): v is string => typeof v === 'string' && /^(0|[1-9][0-9]{0,18})$/.test(v) && BigInt(v) <= 9223372036854775807n;
export const isIdempotencyKey = (v: unknown): v is string => typeof v === 'string' && /^[\x21-\x7e]{1,128}$/.test(v);
export const isOperator = (v: unknown): v is string => typeof v === 'string' && /^opr_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
export function parseStaffCommand(raw: unknown): StaffCommand {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        throw Error('Invalid staff command');
    const r = raw as Record<string, unknown>, fields = r.action === 'grant' ? ['action', 'subject', 'role', 'reason'] : r.action === 'revoke' ? ['action', 'subject', 'reason'] : r.action === 'transfer' ? ['action', 'subject', 'previous_owner_role', 'reason'] : [];
    if (!fields.length || Object.keys(r).sort().join() !== fields.sort().join() || !isOperator(r.subject) || typeof r.reason !== 'string' || !r.reason.trim() || r.reason.trim().length > 500 || /[\u0000-\u001f\u007f]/.test(r.reason) || r.action === 'grant' && !['owner', 'member'].includes(String(r.role)) || r.action === 'transfer' && !['member', 'revoked'].includes(String(r.previous_owner_role)))
        throw Error('Invalid staff command');
    return Object.freeze({ ...r, reason: r.reason.trim() }) as unknown as StaffCommand;
}
export function parseMutationPreconditions(raw: unknown): MutationPreconditions {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        throw Error('Invalid mutation preconditions');
    const r = raw as Record<string, unknown>;
    if (Object.keys(r).sort().join() !== 'idempotencyKey,revision' || !isRevision(r.revision) || !isIdempotencyKey(r.idempotencyKey))
        throw Error('Invalid mutation preconditions');
    return Object.freeze({ revision: r.revision, idempotencyKey: r.idempotencyKey });
}
export function parseMutationReceipt(raw: unknown, scopeKey: string, key: string): MutationReceipt {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        throw Error('Invalid mutation receipt');
    const r = raw as Record<string, unknown>;
    if (typeof scopeKey !== 'string' || !scopeKey || scopeKey.length > 256 || !isIdempotencyKey(key) || Object.keys(r).sort().join() !== 'idempotencyKey,plane,revision,schemaVersion,scopeKey,status' || r.schemaVersion !== 1 || r.plane !== 'workforce' || r.scopeKey !== scopeKey || r.idempotencyKey !== key || r.status !== 'committed' || !isRevision(r.revision))
        throw Error('Invalid mutation receipt');
    return Object.freeze({ ...r }) as unknown as MutationReceipt;
}
export function parseStaffEventPage(raw: unknown, scopeKey: string, after: string, limit = 100): StaffEventPage {
    if (typeof scopeKey !== 'string' || !scopeKey || scopeKey.length > 256 || !isRevision(after) || !Number.isSafeInteger(limit) || limit < 1 || limit > 100 || !raw || typeof raw !== 'object' || Array.isArray(raw))
        throw Error('Invalid staff events');
    const r = raw as Record<string, unknown>;
    if (Object.keys(r).sort().join() !== 'items,nextCursor,plane,schemaVersion,scopeKey' || r.schemaVersion !== 1 || r.plane !== 'workforce' || r.scopeKey !== scopeKey || !Array.isArray(r.items) || r.items.length > limit || !(r.nextCursor === null || isRevision(r.nextCursor)))
        throw Error('Invalid staff events');
    let previous = BigInt(after);
    const seen = new Set<string>();
    const items = r.items.map(raw => {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw))
            throw Error('Invalid staff event');
        const e = raw as StaffEvent;
        if (Object.keys(e).sort().join() !== 'action,eventId,occurredAt,revision,subject' || typeof e.eventId !== 'string' || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(e.eventId) || seen.has(e.eventId) || !isRevision(e.revision) || BigInt(e.revision) <= previous || !['operations.grant', 'operations.revoke', 'operations.transfer', 'operations.recover', 'operations.configure'].includes(e.action) || typeof e.occurredAt !== 'string' || !Number.isFinite(Date.parse(e.occurredAt)) || !(e.subject === null || isOperator(e.subject)))
            throw Error('Invalid staff event');
        seen.add(e.eventId);
        previous = BigInt(e.revision);
        return Object.freeze({ ...e });
    });
    if (r.nextCursor !== null && (!items.length || r.nextCursor !== items.at(-1)!.revision))
        throw Error('Invalid staff cursor');
    return Object.freeze({ schemaVersion: 1, plane: 'workforce', scopeKey, items: Object.freeze(items), nextCursor: r.nextCursor as string | null });
}
