import { parseSessionSnapshot, type SessionSnapshot } from "../contracts/index.js";

export class SessionClientError extends Error {
  constructor(readonly code: "unavailable" | "stale" | "invalid_response" | "disposed" | "limited", readonly retryAfterSeconds: number | null = null) { super(`Session client: ${code}`); }
}
interface EventStream { readonly readyState: number; addEventListener(type: string, listener: () => void): void; close(): void }
export interface CustomerSessionClientOptions {
  readonly sessionPath?: string; readonly accessPath?: string; readonly eventsPath?: string;
  /** Display-only snapshot from this product's verified server session. */
  readonly initialSnapshot?: SessionSnapshot;
  readonly transport?: typeof fetch; readonly openEvents?: (path: string) => EventStream;
}
export interface AccessPresentation { readonly status: "open" | "closed"; readonly reason: string | null; readonly dataAccess: boolean }
/** Same-origin presentation coordinator. Its snapshots are never authorization. */
export function createCustomerSessionClient(options: CustomerSessionClientOptions = {}) {
  return createPlaneSessionClient("customer", options);
}
export function createWorkforceSessionClient(options: CustomerSessionClientOptions = {}) {
  return createPlaneSessionClient("workforce", options);
}
function createPlaneSessionClient(plane: "customer" | "workforce", options: CustomerSessionClientOptions) {
  const prefix = plane === "workforce" ? "/operations/auth" : "/auth";
  const paths = { session: options.sessionPath ?? prefix + "/session", access: options.accessPath ?? (plane === "workforce" ? "/api/operations/access" : "/api/access"), events: options.eventsPath ?? prefix + "/events" };
  for (const path of Object.values(paths)) if (!/^\/(?!\/)[A-Za-z0-9/_-]+$/.test(path)) throw new SessionClientError("invalid_response");
  const request = options.transport ?? globalThis.fetch.bind(globalThis);
  const open = options.openEvents ?? (typeof EventSource === "undefined" ? undefined : (path: string) => new EventSource(path));
  function parseSnapshot(value: unknown): SessionSnapshot {
    try {
      const parsed = parseSessionSnapshot(value);
      if (parsed.plane === plane) return parsed;
    } catch {}
    throw new SessionClientError("invalid_response");
  }
  let epoch = 0, disposed = false;
  let snapshot = options.initialSnapshot === undefined ? null : parseSnapshot(options.initialSnapshot);
  let pending: { promise: Promise<SessionSnapshot>; epoch: number } | null = null;
  let pendingAccess: { promise: Promise<AccessPresentation>; epoch: number } | null = null;
  let limitedUntil = 0;
  let stream: EventStream | null = null;
  const controllers = new Set<AbortController>(), listeners = new Set<() => void>(), drafts = new Map<string, string>();
  const alive = () => { if (disposed) throw new SessionClientError("disposed"); };
  const closeStream = () => { stream?.close(); stream = null; };
  const cancel = () => { epoch++; pending = null; pendingAccess = null; for (const c of controllers) c.abort(); controllers.clear(); closeStream(); };
  const connect = () => {
    if (disposed || !listeners.size || snapshot?.status !== "authenticated" || !open || stream && stream.readyState !== 2) return;
    const source = open(paths.events); stream = source;
    source.addEventListener("revoked", () => {
      if (stream !== source || disposed) return;
      cancel(); drafts.clear();
      snapshot = parseSessionSnapshot({ schemaVersion: 1, plane, status: "anonymous", scopeKey: null, person: null, ...(plane === "customer" ? { workspace: null } : {}) });
      for (const listener of listeners) listener();
    });
  };
  const target = typeof window === "undefined" ? null : window;
  async function readJson(path: string, generation: number, acceptedStatuses: readonly number[] = []): Promise<unknown> {
    alive();
    if (Date.now() < limitedUntil) throw new SessionClientError("limited", Math.max(1, Math.ceil((limitedUntil - Date.now()) / 1000)));
    const controller = new AbortController(); controllers.add(controller);
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await request(path, { credentials: "same-origin", cache: "no-store", redirect: "error", signal: controller.signal });
      if (disposed || epoch !== generation) throw new SessionClientError(disposed ? "disposed" : "stale");
      if (response.status === 429) {
        const header = response.headers.get("retry-after");
        const seconds = header !== null && /^\d+$/.test(header) ? Number(header) : 5;
        const retry = Math.max(1, Math.min(seconds, 120)); limitedUntil = Date.now() + retry * 1000;
        throw new SessionClientError("limited", retry);
      }
      if (!response.ok && !acceptedStatuses.includes(response.status)) throw new SessionClientError("unavailable");
      const result = await response.json();
      if (disposed || epoch !== generation) throw new SessionClientError(disposed ? "disposed" : "stale");
      return result;
    } catch (error) {
      if (disposed || epoch !== generation) throw new SessionClientError(disposed ? "disposed" : "stale");
      throw error instanceof SessionClientError ? error : new SessionClientError("unavailable");
    } finally { clearTimeout(timeout); controllers.delete(controller); }
  }
  const draftKey = (conversation: string) => {
    alive();
    if (snapshot?.status !== "authenticated" || !snapshot.scopeKey || !conversation || conversation.length > 256) throw new SessionClientError("invalid_response");
    return JSON.stringify([snapshot.scopeKey, conversation]);
  };
  return Object.freeze({
    read(): Promise<SessionSnapshot> {
      alive(); if (pending?.epoch === epoch) return pending.promise;
      const generation = epoch;
      const promise = (async () => {
        const next = parseSnapshot(await readJson(paths.session, generation));
        if (snapshot?.scopeKey !== next.scopeKey) cancel();
        snapshot = next; connect(); return next;
      })();
      const entry = { promise, epoch: generation }; pending = entry;
      void promise.finally(() => { if (pending === entry) pending = null; }).catch(() => {});
      return promise;
    },
    readAccess(): Promise<AccessPresentation> {
      alive(); if (pendingAccess?.epoch === epoch) return pendingAccess.promise;
      const generation = epoch;
      const promise = (async () => {
        const raw = await readJson(paths.access, generation, [401, 403]) as Record<string, unknown> | null;
        const reasons = plane === "customer" ? [null, "sign-in", "workspace", "seat", "subscription"] : [null, "sign-in", "staff-unassigned"];
        if (!raw || !["open", "closed"].includes(String(raw.status)) || !reasons.includes(raw.reason as string | null) || typeof raw.dataAccess !== "boolean") throw new SessionClientError("invalid_response");
        return Object.freeze({ status: raw.status as "open" | "closed", reason: raw.reason as string | null, dataAccess: raw.dataAccess });
      })();
      const entry = { promise, epoch: generation }; pendingAccess = entry;
      void promise.finally(() => { if (pendingAccess === entry) pendingAccess = null; }).catch(() => {});
      return promise;
    },
    current(): SessionSnapshot | null { alive(); return snapshot; },
    reset(): void { alive(); cancel(); snapshot = null; },
    subscribe(listener: () => void): () => void {
      alive(); const first = listeners.size === 0; listeners.add(listener);
      if (first) { target?.addEventListener("online", connect); target?.addEventListener("focus", connect); }
      connect();
      return () => { listeners.delete(listener); if (!listeners.size) { closeStream(); target?.removeEventListener("online", connect); target?.removeEventListener("focus", connect); } };
    },
    saveDraft(conversation: string, text: string): void {
      if (typeof text !== "string" || text.length > 100000) throw new SessionClientError("invalid_response");
      if (drafts.size >= 100 && !drafts.has(draftKey(conversation))) throw new SessionClientError("unavailable");
      drafts.set(draftKey(conversation), text);
    },
    readDraft(conversation: string): string { return drafts.get(draftKey(conversation)) ?? ""; },
    dispose(): void { cancel(); snapshot = null; drafts.clear(); listeners.clear(); disposed = true; target?.removeEventListener("online", connect); target?.removeEventListener("focus", connect); },
  });
}
