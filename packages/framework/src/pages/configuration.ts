import { ConfigurationError, defineConfigurationRegistry, validateConfigurationValues, configurationValue, type ConfigurationRegistry, type ConfigurationValue, type ConfigurationValues, type EffectiveConfiguration } from "../contracts/configuration.js";
import type { WorkflowContext } from "./workflow.js";
export interface ConfigurationPresentation {
    readonly label: string;
    readonly description: string;
    readonly group: string;
}
export interface ConfigurationDocument {
    readonly context: WorkflowContext;
    readonly level: "product" | "workspace";
    readonly scope: string;
    readonly label: string;
    readonly revision: number;
    readonly registry: ConfigurationRegistry;
    readonly presentation: Readonly<Record<string, ConfigurationPresentation>>;
    readonly values: ConfigurationValues;
    readonly effective: EffectiveConfiguration;
    readonly canManage: boolean;
}
export interface ConfigurationHistoryItem {
    readonly revision: number;
    readonly values: ConfigurationValues;
    readonly createdAt: string;
    readonly createdBy: string;
    readonly note: string;
    readonly restoredFrom: number | null;
}
export interface EditorConfigurationCommand {
    readonly target: {
        readonly level: string;
        readonly scope: string;
    };
    readonly expectedRevision: number;
    readonly requestId: string;
    readonly values?: ConfigurationValues;
    readonly restoreRevision?: number;
    readonly note: string;
}
export interface EditorConfigurationPreview {
    readonly token: string;
    readonly expiresAt: number;
    readonly before: EffectiveConfiguration;
    readonly after: EffectiveConfiguration;
    readonly changes: readonly {
        readonly key: string;
        readonly before: ConfigurationValue | null;
        readonly after: ConfigurationValue | null;
    }[];
}
export interface ConfigurationEditorAdapter {
    read(signal: AbortSignal): Promise<ConfigurationDocument>;
    history(signal: AbortSignal): Promise<readonly ConfigurationHistoryItem[]>;
    preview(command: EditorConfigurationCommand, signal: AbortSignal): Promise<EditorConfigurationPreview>;
    apply(command: EditorConfigurationCommand, token: string, signal: AbortSignal): Promise<{
        readonly revision: number;
    }>;
    reconcile(command: EditorConfigurationCommand, signal: AbortSignal): Promise<{
        readonly revision: number;
    } | null>;
}
export interface ConfigurationEditorStore {
    read(context: WorkflowContext): {
        readonly draft: {
            readonly revision: number;
            readonly values: ConfigurationValues;
        } | null;
        readonly pending: EditorConfigurationCommand | null;
    };
    write(context: WorkflowContext, value: ReturnType<ConfigurationEditorStore["read"]>): void;
}
export interface ConfigurationEditorState {
    readonly status: "loading" | "ready" | "denied" | "unavailable";
    readonly document: ConfigurationDocument | null;
    readonly values: ConfigurationValues;
    readonly baseRevision: number;
    readonly dirty: boolean;
    readonly note: string;
    readonly history: readonly ConfigurationHistoryItem[];
    readonly historyStatus: "loading" | "ready" | "unavailable";
    readonly preview: {
        readonly command: EditorConfigurationCommand;
        readonly result: EditorConfigurationPreview;
    } | null;
    readonly pending: EditorConfigurationCommand | null;
    readonly busy: boolean;
    readonly error: string | null;
    readonly savedRevision: number | null;
}
const clone = <T>(v: T): T => structuredClone(v);
function frozen<T>(v: T): T { if (v && typeof v === "object" && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const child of Object.values(v))
        frozen(child);
} return v; }
const sameContext = (a: WorkflowContext, b: WorkflowContext) => a?.plane === b.plane && a.scopeKey === b.scopeKey && a.generation === b.generation;
const isRevision = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v < Number.MAX_SAFE_INTEGER;
function effective(raw: EffectiveConfiguration, registry: ConfigurationRegistry): void {
    if (!raw || raw.schemaRevision !== registry.revision || !raw.values || !raw.explanations || Object.keys(raw.values).length !== Object.keys(registry.definitions).length) throw Error();
    for (const [key, definition] of Object.entries(registry.definitions)) {
        configurationValue(definition, raw.values[key]);
        const explanation = raw.explanations[key];
        if (!explanation || explanation.consumer !== definition.consumer || explanation.timing !== definition.timing || !Array.isArray(explanation.chain) || explanation.chain.length > 100) throw Error();
        configurationValue(definition, explanation.value);
        for (const step of explanation.chain) {
            if (!definition.layers.includes(step.level) || typeof step.scope !== "string" || !step.scope || !isRevision(step.revision) || typeof step.constrained !== "boolean") throw Error();
            configurationValue(definition, step.requested); configurationValue(definition, step.effective);
        }
    }
}
function validCommand(command: EditorConfigurationCommand, doc: ConfigurationDocument): void {
    if (!command || command.target?.level !== doc.level || command.target.scope !== doc.scope || !isRevision(command.expectedRevision) || !/^[A-Za-z0-9_-]{8,128}$/.test(command.requestId) || typeof command.note !== "string" || !command.note.trim() || command.note.length > 2000 || (command.values === undefined) === (command.restoreRevision === undefined)) throw Error();
    if (command.values !== undefined) validateConfigurationValues(doc.registry, doc.level, command.values);
    else if (!isRevision(command.restoreRevision) || command.restoreRevision < 1 || command.restoreRevision > command.expectedRevision) throw Error();
}
/** Configuration-specific coordinator reuses the server preview/CAS/receipt contract. No endpoints or business keys. */
export function createConfigurationEditor(options: {
    context: WorkflowContext;
    adapter: ConfigurationEditorAdapter;
    store: ConfigurationEditorStore;
    requestId: () => string;
}) {
    const { adapter, store } = options, context = frozen({ ...options.context });
    if (!["customer", "workforce"].includes(context.plane) || typeof context.scopeKey !== "string" || !context.scopeKey || !isRevision(context.generation)) throw Error("Invalid configuration context");
    let disposed = false, sequence = 0, active: AbortController | null = null;
    let state: ConfigurationEditorState = frozen({ status: "loading", document: null, values: {}, baseRevision: 0, dirty: false, note: "", history: [], historyStatus: "loading", preview: null, pending: null, busy: false, error: null, savedRevision: null });
    const listeners = new Set<() => void>();
    const emit = (patch: Partial<ConfigurationEditorState>) => { if (!disposed) {
        state = frozen({ ...state, ...clone(patch) });
        for (const listener of listeners)
            listener();
    } };
    const persistence = (pending = state.pending, values = state.values, revision = state.baseRevision, dirty = state.dirty) => store.write(context, { pending, draft: dirty ? { revision, values } : null });
    const allowed = () => !disposed && state.status === "ready" && state.document?.canManage && !state.busy && !state.pending;
    async function load(afterCommit = false) {
        if (disposed || state.busy && !afterCommit)
            return;
        const epoch = ++sequence;
        active?.abort();
        const abort = active = new AbortController();
        emit({ status: "loading", preview: null, error: null });
        try {
            const doc = clone(await adapter.read(abort.signal));
            if (disposed || epoch !== sequence || abort.signal.aborted)
                return;
            if (!sameContext(doc.context, context) || doc.level !== (context.plane === 'workforce' ? 'product' : 'workspace') || !doc.scope || !Number.isSafeInteger(doc.revision) || doc.revision < 0 || typeof doc.canManage !== "boolean")
                throw Error();
            const registry = defineConfigurationRegistry(doc.registry);
            validateConfigurationValues(registry, doc.level, doc.values);
            effective(doc.effective, registry);
            if (!doc.presentation || Object.values(doc.presentation).some(v => !v || typeof v.label !== "string" || typeof v.description !== "string" || typeof v.group !== "string")) throw Error();
            const saved = store.read(context);
            if (!saved || saved.draft && !isRevision(saved.draft.revision)) throw Error();
            if (saved.pending) validCommand(saved.pending, doc);
            const values = saved.draft ? validateConfigurationValues(registry, doc.level, saved.draft.values) : doc.values, revision = saved.draft?.revision ?? doc.revision;
            emit({ status: "ready", document: { ...doc, registry }, values, baseRevision: revision, dirty: !!saved.draft, pending: saved.pending, error: revision !== doc.revision ? "conflict" : null, historyStatus: "loading" });
            try {
                const history = await adapter.history(abort.signal);
                if (disposed || epoch !== sequence || abort.signal.aborted)
                    return;
                if (!Array.isArray(history) || history.length > 100 || history.some((v, i) => !Number.isSafeInteger(v.revision) || v.revision < 1 || i > 0 && v.revision >= history[i - 1]!.revision))
                    throw Error();
                emit({ history, historyStatus: "ready" });
            }
            catch {
                if (!disposed && epoch === sequence && !abort.signal.aborted)
                    emit({ history: [], historyStatus: "unavailable" });
            }
        }
        catch (error) {
            if (!disposed && epoch === sequence && !abort.signal.aborted)
                emit({ status: error instanceof ConfigurationError && error.code === "denied" ? "denied" : "unavailable", document: null, values: {}, preview: null, error: null });
        }
    }
    async function preview(restoreRevision?: number) {
        if (!allowed())
            return;
        const doc = state.document!;
        if (!state.note.trim()) {
            emit({ error: "note_required" });
            return;
        }
        if (state.baseRevision !== doc.revision) {
            emit({ error: "conflict" });
            return;
        }
        const command: EditorConfigurationCommand = { target: { level: doc.level, scope: doc.scope }, expectedRevision: doc.revision, requestId: options.requestId(), note: state.note.trim(), ...(restoreRevision === undefined ? { values: state.values } : { restoreRevision }) };
        try { validCommand(command, doc); } catch { emit({ error: "invalid_value" }); return; }
        const epoch = sequence, abort = new AbortController();
        active = abort;
        emit({ busy: true, error: null, preview: null });
        try {
            const result = await adapter.preview(clone(command), abort.signal);
            if (disposed || epoch !== sequence)
                return;
            if (!result || typeof result.token !== "string" || !Number.isFinite(result.expiresAt) || !result.token.length || result.token.length > 512 || !Array.isArray(result.changes) || result.changes.length > 1000)
                throw Error();
            effective(result.before, doc.registry); effective(result.after, doc.registry);
            for (const change of result.changes) {
                const definition = doc.registry.definitions[change.key];
                if (!definition || !definition.layers.includes(doc.level)) throw Error();
                if (change.before !== null) configurationValue(definition, change.before);
                if (change.after !== null) configurationValue(definition, change.after);
            }
            emit({ preview: { command, result } });
        }
        catch (error) {
            if (!disposed && epoch === sequence)
                emit({ error: error instanceof ConfigurationError ? error.code : "unavailable" });
        }
        finally {
            if (!disposed && epoch === sequence)
                emit({ busy: false });
        }
    }
    async function recover() {
        if (disposed || !state.pending || state.busy)
            return;
        const command = state.pending, epoch = sequence, abort = new AbortController();
        active = abort;
        emit({ busy: true, error: null });
        try {
            const result = await adapter.reconcile(clone(command), abort.signal);
            if (disposed || epoch !== sequence)
                return;
            if (result) {
                if (!Number.isSafeInteger(result.revision) || result.revision !== command.expectedRevision + 1)
                    throw Error();
                persistence(null, {}, 0, false);
                emit({ pending: null, dirty: false, preview: null, savedRevision: result.revision });
                await load(true);
            }
        }
        catch (error) {
            if (!disposed && epoch === sequence)
                emit({ error: error instanceof ConfigurationError ? error.code : "unavailable" });
        }
        finally {
            if (!disposed)
                emit({ busy: false });
        }
    }
    return Object.freeze({ getSnapshot: () => state, subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }, load,
        edit(key: string, value: ConfigurationValue | undefined) { if (!allowed())
            return; const doc = state.document!, next = { ...state.values }; try {
            if (!Object.hasOwn(doc.registry.definitions, key) || !doc.registry.definitions[key]!.layers.includes(doc.level))
                throw new ConfigurationError("forbidden_layer");
            if (value === undefined)
                delete next[key];
            else
                next[key] = value;
            const values = validateConfigurationValues(doc.registry, doc.level, next);
            persistence(null, values, state.baseRevision, true);
            emit({ values, dirty: true, preview: null, error: null, savedRevision: null });
        }
        catch (error) {
            emit({ error: error instanceof ConfigurationError ? error.code : "storage" });
        } },
        note(value: string) { if (state.busy || state.pending)
            return; emit({ note: value.slice(0, 2000), preview: null, error: null }); }, preview,
        discard() { if (!allowed())
            return; try {
            persistence(null, {}, 0, false);
            emit({ values: state.document!.values, baseRevision: state.document!.revision, dirty: false, preview: null, error: null });
        }
        catch {
            emit({ error: "storage" });
        } },
        rebase() { if (!allowed())
            return; try {
            persistence(null, state.values, state.document!.revision, true);
            emit({ baseRevision: state.document!.revision, preview: null, error: null });
        }
        catch {
            emit({ error: "storage" });
        } },
        cancelPreview() { if (!state.busy)
            emit({ preview: null }); },
        async apply() {
            if (!allowed() || !state.preview)
                return;
            const plan = state.preview, epoch = sequence;
            if (plan.result.expiresAt <= Date.now()) {
                emit({ error: "expired", preview: null });
                return;
            }
            try {
                persistence(plan.command);
            }
            catch {
                emit({ error: "storage" });
                return;
            }
            emit({ pending: plan.command, busy: true, error: null });
            const abort = new AbortController();
            active = abort;
            try {
                const result = await adapter.apply(clone(plan.command), plan.result.token, abort.signal);
                if (disposed || epoch !== sequence)
                    return;
                if (!Number.isSafeInteger(result.revision) || result.revision !== plan.command.expectedRevision + 1)
                    throw Error();
                persistence(null, {}, 0, false);
                emit({ pending: null, preview: null, dirty: false, savedRevision: result.revision });
                await load(true);
            }
            catch (error) {
                if (!disposed && epoch === sequence) {
                    if (error instanceof ConfigurationError && ["denied", "conflict", "invalid_value", "unchanged"].includes(error.code)) {
                        try {
                            persistence(null);
                            emit({ pending: null, preview: null, error: error.code });
                        }
                        catch {
                            emit({ error: "storage" });
                        }
                    }
                    else
                        emit({ preview: null, error: "unknown_outcome" });
                }
            }
            finally {
                if (!disposed)
                    emit({ busy: false });
            }
        }, recover, dispose() { disposed = true; sequence++; active?.abort(); listeners.clear(); },
    });
}
export type ConfigurationEditor = ReturnType<typeof createConfigurationEditor>;
