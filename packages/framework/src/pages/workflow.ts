import type { Plane } from "../contracts/index.js";
export interface WorkflowContext {
    readonly plane: Plane;
    readonly scopeKey: string;
    readonly generation: number;
}
export interface WorkflowRecord {
    readonly id: string;
    readonly revision: string;
}
export interface WorkflowQuery {
    readonly q: string;
    readonly status: string;
    readonly sort: "updated" | "title";
    readonly page: number;
}
export interface WorkflowPage<T> {
    readonly items: readonly T[];
    readonly total: number;
    readonly page: number;
    readonly pageSize: number;
}
export type WorkflowKind = "save" | "execute";
export type WorkflowStatus = "running" | "succeeded" | "failed" | "rejected" | "unknown";
export interface WorkflowRequest {
    readonly id: string;
    readonly revision: string;
    readonly requestId: string;
    readonly kind: WorkflowKind;
}
export interface WorkflowReceipt<T, O> extends WorkflowRequest, WorkflowContext {
    readonly status: WorkflowStatus;
    readonly progress: number;
    readonly item?: T;
    readonly output?: O;
    readonly message?: string;
}
export type WorkflowErrorCode = "denied" | "missing" | "unavailable" | "conflict";
/** Host adapters map their business protocol to these controlled outcomes. No platform endpoint is implied. */
export class WorkflowError extends Error {
    constructor(readonly code: WorkflowErrorCode) { super("Workflow: " + code); }
}
export interface WorkflowAdapter<T, D, O> {
    list(context: WorkflowContext, query: WorkflowQuery, signal: AbortSignal): Promise<WorkflowPage<T>>;
    read(context: WorkflowContext, id: string, signal: AbortSignal): Promise<T>;
    save(context: WorkflowContext, request: WorkflowRequest, draft: D, signal: AbortSignal): Promise<WorkflowReceipt<T, O>>;
    execute(context: WorkflowContext, request: WorkflowRequest, signal: AbortSignal): Promise<WorkflowReceipt<T, O>>;
    receipt(context: WorkflowContext, request: WorkflowRequest, signal: AbortSignal): Promise<WorkflowReceipt<T, O> | null>;
}
export interface WorkflowDraft<D> {
    readonly revision: string;
    readonly value: D;
}
/** A host supplies durable, scope-isolated persistence. Journal writes must succeed before a command dispatch. */
export interface WorkflowPersistence<D> {
    requests(context: WorkflowContext): readonly WorkflowRequest[];
    remember(context: WorkflowContext, request: WorkflowRequest): void;
    forget(context: WorkflowContext, requestId: string): void;
    draft(context: WorkflowContext, id: string): WorkflowDraft<D> | null;
    writeDraft(context: WorkflowContext, id: string, draft: WorkflowDraft<D> | null): void;
}
export interface WorkflowModel<T, D, O> {
    parseRecord(raw: unknown): T;
    parseDraft(raw: unknown): D;
    parseOutput(raw: unknown): O;
    draft(item: T): D;
    validate(draft: D): Readonly<Record<string, string>>;
}
type ReadState<T> = {
    readonly status: "idle" | "loading" | "ready" | WorkflowErrorCode;
    readonly data: T | null;
};
export interface WorkflowSnapshot<T, D, O> {
    readonly context: WorkflowContext;
    readonly query: WorkflowQuery;
    readonly collection: ReadState<WorkflowPage<T>>;
    readonly record: ReadState<T>;
    readonly draft: WorkflowDraft<D> | null;
    readonly dirty: boolean;
    readonly fields: Readonly<Record<string, string>>;
    readonly command: WorkflowReceipt<T, O> | null;
    readonly busy: boolean;
    readonly error: WorkflowErrorCode | "invalid" | "pending" | "persistence" | null;
}
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/;
const validId = (id: unknown): id is string => typeof id === "string" && idPattern.test(id);
const validRevision = (value: unknown): value is string => typeof value === "string" && /^(0|[1-9][0-9]{0,18})$/.test(value);
const clone = <T>(value: T): T => structuredClone(value);
function freeze<T>(value: T): T { if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value))
        freeze(child);
} return value; }
const terminal = (status: WorkflowStatus) => status === "succeeded" || status === "failed" || status === "rejected";
export const DEFAULT_WORKFLOW_QUERY: WorkflowQuery = Object.freeze({ q: "", status: "all", sort: "updated", page: 1 });
const validQuery = (query: WorkflowQuery) => typeof query.q === "string" && query.q.length <= 120 && typeof query.status === "string" && /^[a-zA-Z0-9_-]{1,40}$/.test(query.status) && ["updated", "title"].includes(query.sort) && Number.isSafeInteger(query.page) && query.page > 0 && query.page <= 9999;
/** Only declared state is projected into links; no arbitrary return URL is accepted. */
export function parseWorkflowQuery(params: URLSearchParams, statuses: readonly string[]): WorkflowQuery {
    const rawPage = params.get("page") ?? "1", rawQuery = params.get("q") ?? "";
    return Object.freeze({ q: rawQuery.replace(/[\u0000-\u001f\u007f]/g, "").slice(0, 120), status: statuses.includes(params.get("status") ?? "") ? params.get("status")! : "all", sort: params.get("sort") === "title" ? "title" : "updated", page: /^[1-9][0-9]{0,3}$/.test(rawPage) ? Number(rawPage) : 1 });
}
export type WorkflowView = "collection" | "detail" | "edit" | "execution" | "result";
export function workflowHref(base: string, view: WorkflowView, query: WorkflowQuery, id?: string, requestId?: string): string {
    if (!validQuery(query) || !/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+$/.test(base) || !["collection", "detail", "edit", "execution", "result"].includes(view) || id !== undefined && !validId(id) || requestId !== undefined && !validId(requestId))
        throw Error("Invalid workflow route");
    if (view !== "collection" && !id)
        throw Error("Missing workflow object");
    const search = new URLSearchParams();
    if (query.q)
        search.set("q", query.q.slice(0, 120));
    if (query.status !== "all")
        search.set("status", query.status);
    if (query.sort !== "updated")
        search.set("sort", query.sort);
    if (query.page > 1)
        search.set("page", String(query.page));
    if (id)
        search.set("record", id);
    if (requestId)
        search.set("request", requestId);
    return base + (view === "collection" ? "" : "/" + view) + (search.size ? "?" + search : "");
}
/** Application coordination only: host-owned records, permissions, persistence and transactions. */
export function createRecordWorkflow<T extends WorkflowRecord, D, O>(options: {
    context: WorkflowContext;
    adapter: WorkflowAdapter<T, D, O>;
    model: WorkflowModel<T, D, O>;
    persistence: WorkflowPersistence<D>;
    requestId: () => string;
}) {
    const { adapter, model, persistence } = options;
    const context = Object.freeze({ plane: options.context.plane, scopeKey: options.context.scopeKey, generation: options.context.generation });
    if (!["customer", "workforce"].includes(context.plane) || !context.scopeKey || context.scopeKey.length > 256 || !Number.isSafeInteger(context.generation) || context.generation < 1)
        throw Error("Invalid workflow context");
    let state: WorkflowSnapshot<T, D, O> = freeze({ context, query: DEFAULT_WORKFLOW_QUERY, collection: { status: "idle", data: null }, record: { status: "idle", data: null }, draft: null, dirty: false, fields: {}, command: null, busy: false, error: null });
    let disposed = false, listSequence = 0, recordSequence = 0, selected: string | null = null;
    const listeners = new Set<() => void>(), controllers = new Map<string, AbortController>();
    const emit = (patch: Partial<typeof state>) => { if (!disposed) {
        state = freeze({ ...state, ...clone(patch) });
        for (const listener of listeners)
            listener();
    } };
    const alive = () => { if (disposed)
        throw Error("Disposed workflow"); };
    const begin = (lane: string) => { controllers.get(lane)?.abort(); const controller = new AbortController(); controllers.set(lane, controller); return controller; };
    const code = (error: unknown): WorkflowErrorCode => error instanceof WorkflowError ? error.code : "unavailable";
    const record = (raw: unknown, id?: string) => { const item = model.parseRecord(raw); if (!validId(item.id) || !validRevision(item.revision) || id && item.id !== id)
        throw Error("Invalid workflow record"); return clone(item); };
    function pending(id: string) {
        const requests = persistence.requests(context);
        if (!Array.isArray(requests) || requests.length > 100)
            throw Error("Invalid workflow journal");
        for (const request of requests)
            if (!validId(request.id) || !validId(request.requestId) || !validRevision(request.revision) || !["save", "execute"].includes(request.kind))
                throw Error("Invalid workflow journal");
        return requests.find(request => request.id === id);
    }
    function receipt(raw: WorkflowReceipt<T, O>, request: WorkflowRequest): WorkflowReceipt<T, O> {
        if (!raw || raw.plane !== context.plane || raw.scopeKey !== context.scopeKey || raw.generation !== context.generation || raw.id !== request.id || raw.requestId !== request.requestId || raw.kind !== request.kind || !validRevision(raw.revision) || !["running", "succeeded", "failed", "rejected", "unknown"].includes(raw.status) || !Number.isFinite(raw.progress) || raw.progress < 0 || raw.progress > 100)
            throw Error("Invalid workflow receipt");
        if (BigInt(raw.revision) < BigInt(request.revision))
            throw Error("Stale workflow receipt");
        const item = raw.item === undefined ? undefined : record(raw.item, request.id);
        if (item && item.revision !== raw.revision || raw.status === "succeeded" && (raw.progress !== 100 || !item || request.kind === "execute" && raw.output === undefined))
            throw Error("Incomplete workflow receipt");
        return clone({ ...context, id: request.id, requestId: request.requestId, kind: request.kind, revision: raw.revision, status: raw.status, progress: raw.progress, ...(item ? { item } : {}), ...(raw.output !== undefined ? { output: model.parseOutput(raw.output) } : {}), ...(typeof raw.message === "string" && raw.message.length <= 500 ? { message: raw.message } : {}) });
    }
    function accept(result: WorkflowReceipt<T, O>) {
        if (disposed || selected !== result.id)
            return;
        const previous = state.command;
        if (previous?.requestId === result.requestId && (terminal(previous.status) || result.progress < previous.progress))
            return;
        if (result.item) {
            const current = state.record.data;
            if (!current || BigInt(result.item.revision) >= BigInt(current.revision)) {
                const draft = { revision: result.item.revision, value: clone(model.draft(result.item)) };
                const syncDraft = result.kind === "save" && result.status === "succeeded" || !state.dirty;
                if (syncDraft)
                    persistence.writeDraft(context, result.id, null);
                emit({ record: { status: "ready", data: result.item }, ...(syncDraft ? { draft, dirty: false } : {}) });
            }
        }
        if (terminal(result.status))
            persistence.forget(context, result.requestId);
        emit({ command: result, error: result.status === "rejected" ? "conflict" : null });
    }
    async function load(id: string) {
        alive();
        if (!validId(id)) {
            recordSequence++; begin("read").abort(); selected = null;
            emit({ record: { status: "missing", data: null }, draft: null, dirty: false, command: null, fields: {}, error: null });
            return;
        }
        const sequence = ++recordSequence, controller = begin("read"), changed = selected !== id;
        selected = id;
        emit({ record: { status: "loading", data: null }, ...(changed ? { draft: null, dirty: false, command: null, fields: {}, error: null } : {}) });
        try {
            const item = record(await adapter.read(context, id, controller.signal), id);
            if (disposed || sequence !== recordSequence || controller.signal.aborted)
                return;
            const saved = persistence.draft(context, id), draft = saved ? { revision: saved.revision, value: model.parseDraft(saved.value) } : { revision: item.revision, value: model.draft(item) };
            if (!validRevision(draft.revision))
                throw Error("Invalid persisted draft");
            const request = pending(id);
            emit({ record: { status: "ready", data: item }, draft, dirty: !!saved, error: saved && saved.revision !== item.revision ? "conflict" : null, ...(changed && request ? { command: { ...request, ...context, status: "unknown", progress: 0 } } : {}) });
        }
        catch (error) {
            if (!disposed && sequence === recordSequence && !controller.signal.aborted)
                emit({ record: { status: code(error), data: null }, error: null });
        }
    }
    async function command(kind: WorkflowKind) {
        alive();
        const item = state.record.data;
        if (state.busy || !item || state.record.status !== "ready")
            return false;
        if (kind === "save" && !state.draft)
            return false;
        if (kind === "execute" && state.dirty) {
            emit({ error: "invalid" });
            return false;
        }
        const fields = kind === "save" ? model.validate(state.draft!.value) : {};
        if (Object.keys(fields).length) {
            emit({ fields, error: "invalid" });
            return false;
        }
        let request: WorkflowRequest;
        try {
            if (pending(item.id)) {
                emit({ error: "pending" });
                return false;
            }
            if (state.draft && state.draft.revision !== item.revision) {
                emit({ error: "conflict" });
                return false;
            }
            request = { id: item.id, revision: item.revision, requestId: options.requestId(), kind };
            if (!validId(request.requestId))
                throw Error();
            persistence.remember(context, clone(request));
        }
        catch {
            emit({ error: "persistence" });
            return false;
        }
        const controller = begin("command"), sequence = recordSequence;
        emit({ busy: true, fields: {}, error: null, command: { ...context, ...request, status: "running", progress: 0 } });
        let dispatched = false;
        try {
            // Journal is durable before the first host call. No automatic replay exists here.
            dispatched = true;
            const result = kind === "save" ? await adapter.save(context, request, clone(state.draft!.value), controller.signal) : await adapter.execute(context, request, controller.signal);
            if (!disposed && selected === item.id && sequence === recordSequence)
                accept(receipt(result, request));
        }
        catch (error) {
            if (!disposed && selected === item.id && sequence === recordSequence) {
                if (error instanceof WorkflowError && ["denied", "conflict", "missing"].includes(error.code)) {
                    try {
                        persistence.forget(context, request.requestId);
                        emit({ error: error.code, command: { ...context, ...request, status: "rejected", progress: 0 } });
                    }
                    catch {
                        emit({ error: "persistence", command: { ...context, ...request, status: "unknown", progress: 0 } });
                    }
                }
                else
                    emit({ error: null, command: { ...context, ...request, status: dispatched ? "unknown" : "rejected", progress: 0 } });
            }
        }
        finally {
            if (!disposed)
                emit({ busy: false });
        }
        return true;
    }
    return Object.freeze({
        getSnapshot: () => state,
        subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
        async list(query: WorkflowQuery) {
            alive();
            if (!validQuery(query)) throw Error("Invalid workflow query");
            const sequence = ++listSequence, controller = begin("list");
            emit({ query, collection: { status: "loading", data: null } });
            try {
                const result = await adapter.list(context, clone(query), controller.signal);
                if (disposed || sequence !== listSequence || controller.signal.aborted)
                    return;
                if (!result || !Array.isArray(result.items) || result.items.length > 100 || !Number.isSafeInteger(result.total) || result.total < 0 || !Number.isSafeInteger(result.page) || result.page < 1 || !Number.isSafeInteger(result.pageSize) || result.pageSize < 1 || result.pageSize > 100)
                    throw Error();
                const items = result.items.map(item => record(item));
                if (new Set(items.map(item => item.id)).size !== items.length)
                    throw Error();
                emit({ collection: { status: "ready", data: { ...result, items } } });
            }
            catch (error) {
                if (!disposed && sequence === listSequence && !controller.signal.aborted)
                    emit({ collection: { status: code(error), data: null } });
            }
        },
        open: load,
        edit(value: D) {
            alive();
            if (!state.draft || !selected || state.busy || state.command && !terminal(state.command.status))
                return;
            const draft = { ...state.draft, value: model.parseDraft(value) };
            try {
                persistence.writeDraft(context, selected, clone(draft));
                emit({ draft, dirty: true, fields: {}, error: null });
            }
            catch {
                emit({ error: "persistence" });
            }
        },
        /** Explicit comparison/confirmation in the UI is required before rebasing a stale draft. */
        rebase(discard = false) {
            alive();
            const item = state.record.data;
            if (!item || !state.draft || state.busy)
                return;
            const draft = { revision: item.revision, value: discard ? model.draft(item) : state.draft.value };
            try {
                persistence.writeDraft(context, item.id, discard ? null : clone(draft));
                emit({ draft, dirty: !discard, error: null, fields: {} });
            }
            catch {
                emit({ error: "persistence" });
            }
        },
        save: () => command("save"), execute: () => command("execute"),
        async recover(requestId?: string, kind: WorkflowKind = "execute") {
            alive();
            const item = state.record.data;
            if (!item || state.busy)
                return;
            let request: WorkflowRequest;
            try {
                const saved = pending(item.id);
                request = saved ?? { id: item.id, revision: "0", requestId: requestId ?? "", kind };
                if (!validId(request.requestId) || requestId && saved && requestId !== saved.requestId)
                    throw Error();
            }
            catch {
                emit({ error: "persistence" });
                return;
            }
            const controller = begin("receipt"), sequence = recordSequence;
            emit({ busy: true, error: null });
            try {
                const raw = await adapter.receipt(context, request, controller.signal);
                if (disposed || sequence !== recordSequence || controller.signal.aborted)
                    return;
                if (raw)
                    accept(receipt(raw, request));
                else
                    emit({ command: { ...request, ...context, status: "unknown", progress: state.command?.progress ?? 0 } });
            }
            catch {
                if (!disposed && sequence === recordSequence && !controller.signal.aborted)
                    emit({ command: { ...request, ...context, status: "unknown", progress: state.command?.progress ?? 0 } });
            }
            finally {
                if (!disposed)
                    emit({ busy: false });
            }
        },
        dispose() { disposed = true; for (const controller of controllers.values())
            controller.abort(); listeners.clear(); },
    });
}
export type RecordWorkflow<T extends WorkflowRecord, D, O> = ReturnType<typeof createRecordWorkflow<T, D, O>>;
