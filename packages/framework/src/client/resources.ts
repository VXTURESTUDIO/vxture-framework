import type { Plane } from "../contracts/index.js";
import { parseResourceReport, parseHistoryPage, validateHistoryQuery, type HistoryKind, type HistoryQuery, type ResourceReport, type HistoryPage } from "../resources/index.js";
export class ResourceClientError extends Error {
    constructor(readonly code: "unavailable" | "stale" | "disposed" | "invalid_response" | "limited", readonly retryAfterSeconds: number | null = null) { super("Resources: " + code); }
}
export function createResourceClient(plane: Plane, transport: typeof fetch = globalThis.fetch.bind(globalThis)) {
    if (plane !== 'customer' && plane !== 'workforce')
        throw new ResourceClientError('invalid_response');
    let scope: string | null = null, generation = 0, disposed = false, limitedUntil = 0;
    const controllers = new Set<AbortController>(), pending = new Map<string, Promise<ResourceReport | HistoryPage>>();
    function cancel() { generation++; for (const c of controllers)
        c.abort(); controllers.clear(); pending.clear(); }
    function alive() { if (disposed)
        throw new ResourceClientError('disposed'); }
    async function read(path: string, parser: (raw: unknown, key: string) => ResourceReport | HistoryPage) {
        alive();
        if (!scope)
            throw new ResourceClientError('stale');
        if (limitedUntil > Date.now())
            throw new ResourceClientError('limited', Math.ceil((limitedUntil - Date.now()) / 1000));
        const found = pending.get(path);
        if (found)
            return found;
        const key = scope, epoch = generation, controller = new AbortController();
        controllers.add(controller);
        const timer = setTimeout(() => controller.abort(), 8000);
        const work = (async () => {
            await Promise.resolve();
            try {
                if(disposed || scope !== key || generation !== epoch)throw new ResourceClientError('stale');
                const response = await transport(path, { credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal: controller.signal });
                if (disposed || scope !== key || generation !== epoch)
                    throw new ResourceClientError('stale');
                if (response.status === 429) {
                    const raw = response.headers.get('retry-after'), seconds = raw && /^[0-9]+$/.test(raw) ? Math.min(120, Math.max(1, Number(raw))) : 5;
                    limitedUntil = Date.now() + seconds * 1000;
                    throw new ResourceClientError('limited', seconds);
                }
                if (!response.ok)
                    throw new ResourceClientError('unavailable');
                const reader = response.body?.getReader();
                if (!reader)
                    throw new ResourceClientError('invalid_response');
                let text = '', bytes = 0;
                const decoder = new TextDecoder();
                try {
                    while (true) {
                        const next = await reader.read();
                        if (next.done)
                            break;
                        bytes += next.value.byteLength;
                        if (bytes > 131072)
                            throw new ResourceClientError('invalid_response');
                        text += decoder.decode(next.value, { stream: true });
                    }
                    text += decoder.decode();
                }
                finally {
                    await reader.cancel().catch(() => { });
                }
                let raw: unknown;
                try {
                    raw = JSON.parse(text);
                }
                catch {
                    throw new ResourceClientError('invalid_response');
                }
                if (disposed || scope !== key || generation !== epoch)
                    throw new ResourceClientError('stale');
                try {
                    return parser(raw, key);
                }
                catch {
                    throw new ResourceClientError('invalid_response');
                }
            }
            catch (error) {
                if (disposed || generation !== epoch)
                    throw new ResourceClientError('stale');
                throw error instanceof ResourceClientError ? error : new ResourceClientError('unavailable');
            }
            finally {
                clearTimeout(timer);
                controllers.delete(controller);
                if (generation === epoch)
                    pending.delete(path);
            }
        })();
        pending.set(path, work);
        return work;
    }
    return Object.freeze({
        enter(scopeKey: string) { alive(); if (typeof scopeKey !== 'string' || !scopeKey || scopeKey.length > 256)
            throw new ResourceClientError('invalid_response'); cancel(); scope = scopeKey; limitedUntil = 0; },
        clear() { alive(); cancel(); scope = null; limitedUntil = 0; },
        resources() { return read(plane === 'customer' ? '/api/resources' : '/api/operations/resources', (raw, key) => parseResourceReport(raw, plane, key)) as Promise<ResourceReport>; },
        history(kind: HistoryKind, input: HistoryQuery) { alive(); if (plane !== 'workforce')
            throw new ResourceClientError('invalid_response'); const q = validateHistoryQuery(kind, input); const params = new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])); return read('/api/operations/' + kind + '?' + params, (raw, key) => parseHistoryPage(raw, key, kind)) as Promise<HistoryPage>; },
        dispose() { cancel(); scope = null; disposed = true; }
    });
}
