export class WriteError extends Error {
    readonly code: "invalid_input" | "denied" | "conflict" | "precondition" | "revision_conflict" | "unavailable" | "unknown_outcome" | "disposed";
    readonly retryAfterSeconds: number | null;
    constructor(code: WriteError["code"], retryAfterSeconds: number | null = null) {
        const safe = ["invalid_input","denied","conflict","precondition","revision_conflict","unavailable","unknown_outcome","disposed"].includes(code) ? code : "unavailable";
        super("Write: " + safe); this.code = safe as WriteError["code"];
        this.retryAfterSeconds = retryAfterSeconds === null ? null : Number.isFinite(retryAfterSeconds) ? Math.max(1,Math.min(120,Math.ceil(retryAfterSeconds))) : null;
    }
}
export function trustedBase(raw: string): string {
    let u: URL;
    try {
        u = new URL(raw);
    }
    catch {
        throw new WriteError('invalid_input');
    }
    if (u.username || u.password || u.search || u.hash || u.pathname !== '/' || u.protocol !== 'https:' && !(u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)))
        throw new WriteError('invalid_input');
    return u.origin;
}
export async function boundedBytes(body: ReadableStream<Uint8Array> | null, maximum: number): Promise<Uint8Array> {
    const reader = body?.getReader();
    if (!reader)
        throw new WriteError('invalid_input');
    const chunks: Uint8Array[] = [];
    let total = 0;
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; void reader.cancel().catch(() => { }); }, 8000);
    try {
        while (true) {
            const next = await reader.read();
            if (timedOut)
                throw new WriteError('unavailable');
            if (next.done)
                break;
            total += next.value.byteLength;
            if (total > maximum)
                throw new WriteError('invalid_input');
            chunks.push(next.value);
        }
    }
    finally {
        clearTimeout(timer);
        await reader.cancel().catch(() => { });
    }
    return Buffer.concat(chunks);
}
export async function boundedJson(response: Response, maximum = 131072): Promise<Record<string, unknown>> {
    try {
        const raw: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await boundedBytes(response.body, maximum)));
        if (!raw || typeof raw !== 'object' || Array.isArray(raw))
            throw Error();
        return raw as Record<string, unknown>;
    }
    catch {
        throw new WriteError('unavailable');
    }
}
