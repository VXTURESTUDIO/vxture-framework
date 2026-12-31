import type { Plane } from "@vxturestudio/app-framework/contracts";

/** No product IDs, endpoints or credential material belong in a framework binding. */
export interface PlatformContext {
  readonly plane: Plane;
  readonly partition: string;
  readonly scopeKey: string;
  readonly generation: number;
  readonly bindingRevision: string;
}
export const PLATFORM_OPERATIONS = {
  "provider.visible-set": { method: "GET", path: "/platform/sharing/visible-set", effect: "query" },
  "commercial.entitlements": { method: "GET", path: "/platform/entitlements", effect: "query" },
  "commercial.access": { method: "GET", path: "/platform/product-access", effect: "query" },
  "commercial.roster": { method: "GET", path: "/platform/product-roster", effect: "query" },
  "commercial.entitlements-batch": { method: "GET", path: "/platform/entitlements", effect: "query" },
  "commercial.provisioning": { method: "GET", path: "/platform/provisioning", effect: "query" },
  "commercial.ack": { method: "POST", path: "/provisioning/ack", effect: "command" },
  "commercial.consume": { method: "POST", path: "/usage/consume", effect: "command" },
  "commercial.gauge": { method: "PUT", path: "/usage/gauge", effect: "command" },
  "workforce.access": { method: "POST", path: "/oidc/operations/access", effect: "query" },
  "workforce.members": { method: "POST", path: "/oidc/operations/members", effect: "query" },
  "workforce.events": { method: "POST", path: "/oidc/operations/events", effect: "query" },
  "workforce.context": { method: "POST", path: "/oidc/operations/context", effect: "query" },
  "workforce.usage": { method: "POST", path: "/oidc/operations/usage/query", effect: "query" },
  "workforce.costs": { method: "POST", path: "/oidc/operations/costs/query", effect: "query" },
  "workforce.task-grants-create": { method: "POST", path: "/oidc/operations/task-grants/create", effect: "command" },
  "workforce.task-grants-read": { method: "POST", path: "/oidc/operations/task-grants/read", effect: "query" },
  "workforce.task-grants-revoke": { method: "POST", path: "/oidc/operations/task-grants/revoke", effect: "command" },
  "workforce.execution-ticket": { method: "POST", path: "/oidc/token", effect: "command" },
  "workforce.inventory-token": { method: "POST", path: "/oidc/operations/metering-token", effect: "query" },
  "inventory.report": { method: "PUT", path: "/usage/operations/gauge", effect: "command" },
  "inventory.capacity": { method: "GET", path: "/usage/operations/gauges", effect: "query" },
  "atlas.models": { method: "GET", path: "/v1/models", effect: "query" },
  "atlas.routes": { method: "GET", path: "/v1/model-routes", effect: "query" },
  "atlas.contract": { method: "GET", path: "/.well-known/vxture-contract", effect: "query" },
  "atlas.embed": { method: "POST", path: "/v1/embed", effect: "command" },
  "atlas.parse": { method: "POST", path: "/v1/parse", effect: "command" },
  "atlas.rerank": { method: "POST", path: "/v1/rerank", effect: "command" },
  "atlas.chat": { method: "POST", path: "/v1/chat", effect: "command" },
  "runos.manifest": { method: "GET", path: "/.well-known/vxture-tools", effect: "query" },
  "runos.mcp": { method: "POST", path: "/v1/mcp", effect: "command" },
} as const;
for (const descriptor of Object.values(PLATFORM_OPERATIONS)) Object.freeze(descriptor);
Object.freeze(PLATFORM_OPERATIONS);
export type PlatformOperation = keyof typeof PLATFORM_OPERATIONS;
export type ProtocolCode = "invalid_input" | "invalid_response" | "unauthenticated" | "denied" | "conflict" | "unavailable" | "unknown_outcome" | "cancelled" | "context_changed" | "disposed";
export class PlatformProtocolError extends Error {
  constructor(readonly code: ProtocolCode, readonly operation: PlatformOperation, readonly status: number | null = null) {
    super("Platform " + operation + ": " + code);
  }
}
export interface PlatformRequest {
  readonly operation: PlatformOperation;
  readonly method: "GET" | "POST" | "PUT";
  readonly path: string;
  readonly context: PlatformContext;
  readonly query: Readonly<Record<string, string>>;
  readonly body: unknown;
  readonly headers: Readonly<Record<string, string>>;
  readonly signal: AbortSignal;
}
export interface TrustedPlatformBinding {
  /** Returns a safe projection backed by a host-verified context. */
  current(): Promise<PlatformContext>;
  /** Host binds endpoint, product attribution and auth; follows no redirects. */
  dispatch(request: PlatformRequest): Promise<Response>;
}
export interface PlatformCall {
  /** Pin a trusted scope selected before an asynchronous authorization check. Never sent on the wire. */
  readonly expectedContext?: PlatformContext;
  readonly body?: unknown;
  readonly query?: Readonly<Record<string, string>>;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
}
const text = (value: unknown) => typeof value === "string" && value.length > 0 && value.length <= 512 && !/[\u0000-\u0020\u007f]/.test(value);
function context(value: PlatformContext): PlatformContext {
  if (!value || !["customer", "workforce"].includes(value.plane) || !text(value.partition) || !text(value.scopeKey) || !text(value.bindingRevision) || !Number.isSafeInteger(value.generation) || value.generation < 1) throw Error("Invalid platform context");
  return Object.freeze({ plane: value.plane, partition: value.partition, scopeKey: value.scopeKey, generation: value.generation, bindingRevision: value.bindingRevision });
}
export function parsePlatformContext(value: unknown): PlatformContext { return context(value as PlatformContext); }
export function samePlatformContext(a: PlatformContext, b: PlatformContext): boolean {
  return a.plane === b.plane && a.partition === b.partition && a.scopeKey === b.scopeKey && a.generation === b.generation && a.bindingRevision === b.bindingRevision;
}
/** Waiting is bounded even when a host transport ignores AbortSignal. */
export async function withinPlatformSignal<T>(work: () => Promise<T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted();
  let rejectAbort: (reason: unknown) => void = () => {};
  const cancelled = new Promise<never>((_resolve, reject) => { rejectAbort = reject; });
  const abort = () => rejectAbort(new Error("Platform wait cancelled"));
  signal.addEventListener("abort", abort, { once: true });
  try { signal.throwIfAborted(); return await Promise.race([work(), cancelled]); }
  finally { signal.removeEventListener("abort", abort); }
}
/** Snapshot data before the first await; prototypes, getters and mutable caller state stay out. */
export function snapshotProtocolJson(raw: unknown, maximum = 8 * 1024 * 1024): unknown {
  let nodes = 0;
  const visit = (value: unknown, depth: number): unknown => {
    if (++nodes > 100000 || depth > 32) throw Error("Protocol payload too complex");
    if (value === null || typeof value === "boolean" || typeof value === "string") return value;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (Array.isArray(value)) return Object.freeze(value.map(entry => visit(entry, depth + 1)));
    if (!value || typeof value !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw Error("Invalid protocol value");
    const result: Record<string, unknown> = Object.create(null);
    for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(value))) {
      if (!descriptor.enumerable) continue;
      if (!("value" in descriptor) || ["__proto__", "constructor", "prototype"].includes(key)) throw Error("Invalid protocol property");
      result[key] = visit(descriptor.value, depth + 1);
    }
    return Object.freeze(result);
  };
  const result = visit(raw, 0);
  if (!Number.isSafeInteger(maximum) || maximum < 1 || Buffer.byteLength(JSON.stringify(result)) > maximum) throw Error("Protocol payload too large");
  return result;
}
export function createPlatformTransport(binding: TrustedPlatformBinding, operations: readonly PlatformOperation[]) {
  const allowed = new Set(operations);
  if (!allowed.size || [...allowed].some(id => !Object.hasOwn(PLATFORM_OPERATIONS, id))) throw Error("Invalid platform operation directory");
  const pending = new Set<AbortController>();
  let disposed = false;
  const guard = (id: PlatformOperation) => { if (disposed) throw new PlatformProtocolError("disposed", id); };
  return Object.freeze({
    async current() { if (disposed) throw Error("Platform transport disposed"); return context(await withinPlatformSignal(() => binding.current(), AbortSignal.timeout(10000))); },
    async request(id: PlatformOperation, input: PlatformCall = {}) {
      guard(id);
      if (!allowed.has(id)) throw new PlatformProtocolError("denied", id);
      const spec = PLATFORM_OPERATIONS[id];
      const suppliedSignal = input.signal;
      const timeout = input.timeoutMs ?? 10000;
      if (!Number.isSafeInteger(timeout) || timeout < 1 || timeout > 300000) throw new PlatformProtocolError("invalid_input", id);
      const deadline = AbortSignal.timeout(timeout);
      const initialSignal = suppliedSignal ? AbortSignal.any([deadline, suppliedSignal]) : deadline;
      let body: unknown;
      let expected:PlatformContext|undefined;
      let headers: Record<string, string>, query: Record<string, string>;
      try {
        body = snapshotProtocolJson(input.body ?? null, 16 * 1024 * 1024);
        expected=input.expectedContext===undefined?undefined:context(snapshotProtocolJson(input.expectedContext,4096) as PlatformContext);
        headers = { ...input.headers }; query = { ...input.query };
      } catch { throw new PlatformProtocolError("invalid_input", id); }
      let before: PlatformContext;
      try { before = context(await withinPlatformSignal(() => binding.current(), initialSignal)); }
      catch { throw new PlatformProtocolError(initialSignal.aborted ? "cancelled" : "unavailable", id); }
      guard(id);
      if(expected&&!samePlatformContext(expected,before))throw new PlatformProtocolError("context_changed",id);
      if ((id.startsWith("workforce.") || id.startsWith("inventory.")) && before.plane !== "workforce" || id.startsWith("commercial.") && before.plane !== "customer") throw new PlatformProtocolError("denied", id);
      const permitted = new Set(["accept", "content-type", "mcp-protocol-version", "idempotency-key", "if-match", "x-request-id"]);
      if (Object.entries(headers).some(([key, value]) => !permitted.has(key.toLowerCase()) || typeof value !== "string" || /[\r\n]/.test(value) || value.length > 1024)) throw new PlatformProtocolError("invalid_input", id);
      if (Object.entries(query).some(([key, value]) => !text(key) || typeof value !== "string" || value.length > 2048 || /[\u0000-\u001f]/.test(value))) throw new PlatformProtocolError("invalid_input", id);
      const controller = new AbortController(); pending.add(controller);
      const signal = AbortSignal.any([controller.signal, initialSignal]);
      let dispatched = false;
      let received: Response | null = null;
      try {
        guard(id); signal.throwIfAborted();
        dispatched = true;
        const response = await withinPlatformSignal(async () => {
          const result = await binding.dispatch(Object.freeze({ operation: id, method: spec.method, path: spec.path, context: before, query: Object.freeze(query), body, headers: Object.freeze(headers), signal }));
          if (signal.aborted) { void result.body?.cancel().catch(() => {}); signal.throwIfAborted(); }
          received = result;
          return result;
        }, signal);
        guard(id);
        if (!samePlatformContext(before, context(await withinPlatformSignal(() => binding.current(), signal)))) {
          void response.body?.cancel().catch(() => {});
          throw new PlatformProtocolError(spec.effect === "command" ? "unknown_outcome" : "context_changed", id);
        }
        if (response.status >= 300 && response.status < 400 || response.redirected) throw new PlatformProtocolError("invalid_response", id, response.status);
        // Body consumers must keep checking this lease until the final byte.
        return Object.freeze({ response, context: before, signal,
          async assertCurrent() {
            const changed = spec.effect === "command" ? "unknown_outcome" : "context_changed";
            if (disposed) throw new PlatformProtocolError(changed, id);
            if (!samePlatformContext(before, context(await withinPlatformSignal(() => binding.current(), signal)))) throw new PlatformProtocolError(changed, id);
          },
          release() { pending.delete(controller); },
          cancel() { controller.abort(); pending.delete(controller); },
        });
      } catch (error) {
        controller.abort();
        const response = received as Response | null;
        void response?.body?.cancel().catch(() => {});
        pending.delete(controller);
        if (error instanceof PlatformProtocolError) {
          if (dispatched && spec.effect === "command" && ["disposed","context_changed","invalid_response"].includes(error.code)) throw new PlatformProtocolError("unknown_outcome",id,error.status);
          throw error;
        }
        throw new PlatformProtocolError(dispatched && spec.effect === "command" ? "unknown_outcome" : signal.aborted ? "cancelled" : "unavailable", id);
      }
    },
    dispose() { disposed = true; for (const controller of pending) controller.abort(); pending.clear(); },
  });
}
export type PlatformTransport = ReturnType<typeof createPlatformTransport>;
export type PlatformLease = Awaited<ReturnType<PlatformTransport["request"]>>;

export function protocolRecord(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw Error("Invalid protocol record");
  return raw as Record<string, unknown>;
}
export async function platformJson(lease: PlatformLease, operation: PlatformOperation, maximum = 1048576): Promise<unknown> {
  const response = lease.response;
  try {
    const reader = response.body?.getReader();
    if (!reader) throw Error();
    let size = 0; const chunks: Uint8Array[] = [];
    const abort = () => { void reader.cancel().catch(() => {}); };
    lease.signal.addEventListener("abort", abort, { once: true });
    try {
      while (true) { lease.signal.throwIfAborted(); const next = await withinPlatformSignal(() => reader.read(), lease.signal); lease.signal.throwIfAborted(); if (next.done) break;
        size += next.value.byteLength; if (size > maximum) throw Error(); chunks.push(next.value); }
      await lease.assertCurrent();
      return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
    } finally { lease.signal.removeEventListener("abort", abort); void reader.cancel().catch(() => {}); }
  } catch (error) {
    if (error instanceof PlatformProtocolError) throw error;
    throw new PlatformProtocolError(PLATFORM_OPERATIONS[operation].effect === "command" ? "unknown_outcome" : "invalid_response", operation, response.status);
  } finally { lease.release(); }
}
export function requirePlatformStatus(lease: PlatformLease, operation: PlatformOperation, accepted: readonly number[] = [200]): void {
  const status = lease.response.status;
  if (accepted.includes(status)) return;
  lease.cancel();
  const effect = PLATFORM_OPERATIONS[operation].effect;
  throw new PlatformProtocolError(status === 401 ? "unauthenticated" : status === 403 ? "denied" : status === 409 || status === 412 ? "conflict" : effect === "command" && status >= 500 ? "unknown_outcome" : "unavailable", operation, status);
}
