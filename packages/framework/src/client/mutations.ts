import { parseStaffCommand, parseMutationPreconditions, parseMutationReceipt, parseStaffEventPage, isRevision, type StaffCommand, type MutationPreconditions, type MutationReceipt, type StaffEventPage } from "../mutations/index.js";
export class MutationClientError extends Error {
    constructor(readonly code: "denied" | "conflict" | "precondition" | "revision_conflict" | "limited" | "unavailable" | "unknown_outcome" | "stale" | "busy" | "disposed", readonly retryAfterSeconds: number | null = null) { super('Mutation: ' + code); }
}
/** No retries, new keys, service fallback, permission cache or event-derived authority. */
export function createStaffMutationClient(transport: typeof fetch = globalThis.fetch.bind(globalThis)) {
    let scope: string | null = null, generation = 0, disposed = false, busy = false;
    const controllers = new Set<AbortController>();
    const alive = () => { if (disposed)
        throw new MutationClientError('disposed'); };
    const cancel = () => { generation++; for (const c of controllers)
        c.abort(); controllers.clear(); busy = false; };
    async function json(response: Response) { const reader = response.body?.getReader(); if (!reader)
        throw Error(); let text = '', bytes = 0; const decoder = new TextDecoder('utf-8', { fatal: true }); try {
        while (true) {
            const n = await reader.read();
            if (n.done)
                break;
            bytes += n.value.byteLength;
            if (bytes > 131072)
                throw Error();
            text += decoder.decode(n.value, { stream: true });
        }
        text += decoder.decode();
        return JSON.parse(text) as unknown;
    }
    finally {
        await reader.cancel().catch(() => { });
    } }
    return Object.freeze({
        enter(key: string) { alive(); if (typeof key !== 'string' || !key || key.length > 256)
            throw new MutationClientError('stale'); cancel(); scope = key; },
        clear() { alive(); cancel(); scope = null; },
        async mutate(rawCommand: StaffCommand, rawPreconditions: MutationPreconditions): Promise<MutationReceipt> {
            alive();
            if (!scope)
                throw new MutationClientError('stale');
            if (busy)
                throw new MutationClientError('busy');
            const command = parseStaffCommand(rawCommand), preconditions = parseMutationPreconditions(rawPreconditions), key = scope, epoch = generation;
            const controller = new AbortController();
            controllers.add(controller);
            busy = true;
            let dispatched = false;
            const timer = setTimeout(() => controller.abort(), 8000);
            try {
                await Promise.resolve();
                if (disposed || generation !== epoch)
                    throw new MutationClientError('stale');
                dispatched = true;
                const response = await transport('/api/operations/members/mutate', { method: 'POST', credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal: controller.signal, headers: { 'content-type': 'application/json', 'if-match': '"' + preconditions.revision + '"', 'idempotency-key': preconditions.idempotencyKey }, body: JSON.stringify({ command }) });
                if (disposed || generation !== epoch || scope !== key)
                    throw new MutationClientError('unknown_outcome');
                if (response.status !== 200) {
                    const code = response.status === 412 ? 'revision_conflict' : response.status === 428 ? 'precondition' : response.status === 409 ? 'conflict' : [400, 401, 403, 404, 415].includes(response.status) ? 'denied' : response.status === 429 ? 'limited' : 'unknown_outcome';
                    const raw = response.headers.get('retry-after');
                    const seconds = code === 'limited' ? (raw && /^[0-9]+$/.test(raw) ? Math.max(1, Math.min(120, Number(raw))) : 5) : null;
                    throw new MutationClientError(code, seconds);
                }
                let receipt: MutationReceipt;
                try {
                    receipt = parseMutationReceipt(await json(response), key, preconditions.idempotencyKey);
                    if(BigInt(receipt.revision)<=BigInt(preconditions.revision))throw new MutationClientError('unknown_outcome');
                }
                catch {
                    throw new MutationClientError('unknown_outcome');
                }
                if (disposed || generation !== epoch || scope !== key)
                    throw new MutationClientError('unknown_outcome');
                return receipt;
            }
            catch (error) {
                throw error instanceof MutationClientError ? error : new MutationClientError(dispatched ? 'unknown_outcome' : 'unavailable');
            }
            finally {
                clearTimeout(timer);
                controllers.delete(controller);
                if (generation === epoch)
                    busy = false;
            }
        },
        async events(after: string, limit = 100): Promise<StaffEventPage> {
            alive();
            if (!scope)
                throw new MutationClientError('stale');
            if (!isRevision(after) || !Number.isSafeInteger(limit) || limit < 1 || limit > 100)
                throw new MutationClientError('precondition');
            const key = scope, epoch = generation, controller = new AbortController();
            controllers.add(controller);
            const timer = setTimeout(() => controller.abort(), 8000);
            try {
                const response = await transport('/api/operations/members/events?' + new URLSearchParams({ after, limit: String(limit) }), { credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal: controller.signal });
                if (!response.ok)
                    throw new MutationClientError([401, 403].includes(response.status) ? 'denied' : 'unavailable');
                const raw = await json(response);
                if (disposed || epoch !== generation || scope !== key)
                    throw new MutationClientError('stale');
                return parseStaffEventPage(raw, key, after, limit);
            }
            catch (error) {
                throw error instanceof MutationClientError ? error : new MutationClientError('unavailable');
            }
            finally {
                clearTimeout(timer);
                controllers.delete(controller);
            }
        },
        dispose() { cancel(); disposed = true; scope = null; }
    });
}
