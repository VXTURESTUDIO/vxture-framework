import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { createFrameworkRuntime, type RuntimeIdentity } from "./runtime.js";
import { withinPlatformSignal } from "./platform/transport.js";

export type CustomerErrorCode = "invalid_input" | "invalid_response" | "unavailable" | "invalid_grant" | "disposed";
/** Deliberately contains no upstream body, cause, token or arbitrary message. */
export class CustomerProtocolError extends Error {
  readonly code: CustomerErrorCode;
  constructor(code: CustomerErrorCode) {
    const safe = ["invalid_input", "invalid_response", "unavailable", "invalid_grant", "disposed"].includes(code) ? code : "unavailable";
    super(`Customer protocol: ${safe}`); this.code = safe as CustomerErrorCode; this.name = "CustomerProtocolError";
  }
  get retryable(): boolean { return this.code === "unavailable"; }
}
type ObjectValue = Record<string, unknown>;
function object(value: unknown): ObjectValue {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new CustomerProtocolError("invalid_response");
  return value as ObjectValue;
}
function text(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 16384 && !/[\u0000-\u001f]/.test(value);
}
function nullableText(value: unknown): value is string | null { return value === null || text(value); }
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

export interface CustomerScope { readonly subject: string; readonly organizationId: string; readonly workspaceId: string }
export interface CommercialEnvelope {
  readonly workspace_id: string; readonly product: string; readonly status: string | null;
  readonly tier: string | null; readonly bundled: boolean; readonly trial_ends_at: string | null;
  readonly current_period_end: string | null; readonly cancel_at_period_end: boolean;
  readonly data_retention_until: string | null; readonly limits: Readonly<Record<string, number>>;
  readonly quota_pools: readonly { readonly metric: string; readonly limit: number; readonly remaining: number; readonly priority: number; readonly enforcement?: "soft" | "hard" }[];
}
/** Same strict parser for network and cache; additive fields/status values remain compatible. */
export function parseCommercialEnvelope(raw: unknown, workspaceId: string, product: string): CommercialEnvelope {
  const o = object(raw), limits = object(o.limits);
  if (o.workspace_id !== workspaceId || o.product !== product || !text(workspaceId) || !text(product) ||
    !nullableText(o.status) || !nullableText(o.tier) || typeof o.bundled !== "boolean" ||
    !nullableText(o.trial_ends_at) || !nullableText(o.current_period_end) || !nullableText(o.data_retention_until) ||
    typeof o.cancel_at_period_end !== "boolean" || !Object.values(limits).every(finite) || !Array.isArray(o.quota_pools)) {
    throw new CustomerProtocolError("invalid_response");
  }
  const pools = o.quota_pools.map(rawPool => {
    const p = object(rawPool);
    if (!text(p.metric) || !finite(p.limit) || !finite(p.remaining) || !finite(p.priority) || p.enforcement !== undefined && p.enforcement !== "soft" && p.enforcement !== "hard") throw new CustomerProtocolError("invalid_response");
    return Object.freeze({ metric: p.metric, limit: p.limit, remaining: p.remaining, priority: p.priority, ...(p.enforcement === "soft" || p.enforcement === "hard" ? { enforcement: p.enforcement } : {}) });
  });
  return Object.freeze({ workspace_id: workspaceId, product, status: o.status, tier: o.tier, bundled: o.bundled,
    trial_ends_at: o.trial_ends_at, current_period_end: o.current_period_end, cancel_at_period_end: o.cancel_at_period_end,
    data_retention_until: o.data_retention_until, limits: Object.freeze({ ...limits } as Record<string, number>), quota_pools: Object.freeze(pools) });
}

export interface ServerSession {
  readonly subject: string; readonly accessToken: string; readonly idToken: string;
  readonly refreshToken: string | null; readonly accessExpiresAt: number;
  readonly sid?: string;
}
export interface SessionPort {
  read(namespace: string, sessionId: string): Promise<ServerSession | null>;
  acquire(namespace: string, sessionId: string, owner: string, leaseMs: number): Promise<boolean>;
  release(namespace: string, sessionId: string, owner: string): Promise<void>;
  /** Atomic compare/replace; missing/revoked sessions MUST NOT be recreated. */
  rotate(namespace: string, sessionId: string, previous: ServerSession, next: ServerSession): Promise<boolean>;
  /** Atomic compare/delete; never deletes a newer rotated session. */
  remove(namespace: string, sessionId: string, expectedRefreshToken: string | null): Promise<void>;
}
export interface VerifiedTicket {
  readonly token: string; readonly expiresAt: number;
  readonly audience: string; readonly product: string; readonly mode: "obo"; readonly scope: "tool:vxture";
  readonly subject: string; readonly organizationId: string; readonly workspaceId: string;
}
export interface OboRequest extends CustomerScope { readonly subjectToken: string }
export interface CommercialCachePort {
  /** Reserve a fresh marker on a miss, returning the current cached value or marker. */
  readOrReserve(key: string, marker: string, ttlSeconds: number): Promise<string>;
  /** Atomic compare/replace marker with value, preserving the original TTL. */
  writeIfCurrent(key: string, marker: string, value: string): Promise<boolean>;
  invalidate(key: string): Promise<void>;
  /** Read fence without creating a miss marker; needed by the registered C2 adapter. */
  isCurrent?(key: string, expected: string): Promise<boolean>;
  /** Remove only this request's failed miss marker, never a concurrent fill. */
  deleteIfCurrent?(key:string,expected:string):Promise<boolean>;
}
export interface CustomerProtocolPorts {
  readonly sessions: SessionPort;
  /** Host validates refreshed JWTs, issuer/audience/exp/nonce policy and subject before returning. */
  readonly refresh: (previous: ServerSession) => Promise<ServerSession>;
  /** Host obtains and validates the ticket under this runtime's own product credentials. No service fallback. */
  readonly exchangeObo: (request: Readonly<OboRequest>) => Promise<VerifiedTicket>;
  readonly commercialCache: CommercialCachePort;
}

/** Host-owned registration checks. Namespace must change on registration, plane or credential generation changes. */
export interface BoundProtocolPorts extends CustomerProtocolPorts {
  readonly current: () => Promise<boolean>;
  readonly matchesProduct: (product: string) => boolean;
}

/** @deprecated Registration-bearing compatibility assembly; prefer createBoundProtocolRuntime. */
export function createCustomerProtocolRuntime(identity: RuntimeIdentity, deploymentId: string, ports: CustomerProtocolPorts) {
  if (identity.plane !== "customer") throw new CustomerProtocolError("invalid_input");
  return createPlaneProtocolRuntime(identity, deploymentId, ports);
}
/** Internal shared coordination; callers select a fixed plane at construction. */
export function createPlaneProtocolRuntime(identity: RuntimeIdentity, deploymentId: string, ports: CustomerProtocolPorts) {
  const base = createFrameworkRuntime(identity);
  if (!text(deploymentId) || deploymentId.length > 256) {
    base.dispose(); throw new CustomerProtocolError("invalid_input");
  }
  const cfg = base.identity;
  const namespace = digest([cfg.productCode, cfg.issuer, cfg.clientId, cfg.plane, cfg.environment, cfg.configGeneration, deploymentId]);
  const runtime = createBoundProtocolRuntime(namespace, { sessions: ports.sessions, commercialCache: ports.commercialCache,
    current: async () => true, refresh: ports.refresh.bind(ports), exchangeObo: ports.exchangeObo.bind(ports), matchesProduct: product => product === cfg.productCode });
  return Object.freeze({ ...runtime, dispose() { runtime.dispose(); base.dispose(); } });
}
/** Shared coordination core. Retains an opaque partition, never a product registration configuration. */
export function createBoundProtocolRuntime(namespace: string, ports: BoundProtocolPorts) {
  if (!/^[a-f0-9]{64}$/.test(namespace) || typeof ports.matchesProduct !== "function" || typeof ports.current !== "function") throw new CustomerProtocolError("invalid_input");
  const matchesProduct = ports.matchesProduct.bind(ports);
  const current = ports.current.bind(ports);
  const stillCurrent = () => withinPlatformSignal(current, AbortSignal.timeout(10000));
  const commercial = (raw: unknown, workspace: string) => {
    const value = object(raw);
    if (!text(value.product) || matchesProduct(value.product) !== true) throw new CustomerProtocolError("invalid_response");
    return parseCommercialEnvelope(value, workspace, value.product);
  };
  const dependencies = Object.freeze({ refresh: ports.refresh.bind(ports), exchangeObo: ports.exchangeObo.bind(ports),
    sessions: Object.freeze({ read: ports.sessions.read.bind(ports.sessions), acquire: ports.sessions.acquire.bind(ports.sessions),
      release: ports.sessions.release.bind(ports.sessions), rotate: ports.sessions.rotate.bind(ports.sessions), remove: ports.sessions.remove.bind(ports.sessions) }),
    commercialCache: Object.freeze({ readOrReserve: ports.commercialCache.readOrReserve.bind(ports.commercialCache),
      writeIfCurrent: ports.commercialCache.writeIfCurrent.bind(ports.commercialCache), invalidate: ports.commercialCache.invalidate.bind(ports.commercialCache) }) });
  const refreshes = new Map<string, Promise<ServerSession | null>>();
  const tickets = new Map<string, VerifiedTicket>();
  const exchanges = new Map<string, Promise<VerifiedTicket>>();
  let disposed = false;
  const alive = () => { if (disposed) throw new CustomerProtocolError("disposed"); };
  const sanitize = (error: unknown): CustomerProtocolError => error instanceof CustomerProtocolError ? new CustomerProtocolError(error.code) : new CustomerProtocolError("unavailable");
  async function guarded<T>(work: () => Promise<T>): Promise<T> {
    alive();
    try {
      if (await stillCurrent() !== true) throw new CustomerProtocolError("unavailable");
      alive(); const value = await work(); alive();
      if (await stillCurrent() !== true) throw new CustomerProtocolError("unavailable");
      alive(); return value;
    } catch (error) { throw sanitize(error); }
  }
  const session = (value: ServerSession | null): ServerSession | null => {
    if (value === null) return null;
    if (!text(value.subject) || !text(value.accessToken) || !text(value.idToken) || !nullableText(value.refreshToken) || !finite(value.accessExpiresAt)) throw new CustomerProtocolError("invalid_response");
    if (value.sid !== undefined && !text(value.sid)) throw new CustomerProtocolError("invalid_response");
    return Object.freeze({ subject: value.subject, accessToken: value.accessToken, idToken: value.idToken, refreshToken: value.refreshToken, accessExpiresAt: value.accessExpiresAt,
      ...(value.sid === undefined ? {} : { sid: value.sid }) });
  };
  const nearExpiry = (s: ServerSession) => s.refreshToken !== null && s.accessExpiresAt - Date.now() / 1000 <= 60;
  async function refreshUnderLease(id: string): Promise<ServerSession | null> {
    const owner = randomUUID(), deadline = Date.now() + 6500;
    let wait = 70;
    do {
      alive();
      const current = session(await dependencies.sessions.read(namespace, id));
      if (!current || !nearExpiry(current)) return current;
      if (await dependencies.sessions.acquire(namespace, id, owner, 16000)) {
        try {
          alive();
          const previous = session(await dependencies.sessions.read(namespace, id));
          if (!previous || !nearExpiry(previous)) return previous;
          let next: ServerSession | null;
          try { next = session(await dependencies.refresh(previous)); } catch (error) {
            alive();
            const latest = session(await dependencies.sessions.read(namespace, id));
            if (!latest || (latest.refreshToken !== previous.refreshToken && !nearExpiry(latest))) return latest;
            if (error instanceof CustomerProtocolError && error.code === "invalid_grant") {
              await dependencies.sessions.remove(namespace, id, previous.refreshToken); return null;
            }
            throw error;
          }
          alive();
          if (!next || next.subject !== previous.subject || next.accessExpiresAt <= Date.now() / 1000 + 60) throw new CustomerProtocolError("invalid_response");
          if (await stillCurrent() !== true) throw new CustomerProtocolError("unavailable");
          alive();
          if (await dependencies.sessions.rotate(namespace, id, previous, next) === true) return next;
          return session(await dependencies.sessions.read(namespace, id));
        } finally { await dependencies.sessions.release(namespace, id, owner).catch(() => undefined); }
      }
      await delay(wait); wait = Math.min(wait * 2, 450);
    } while (Date.now() < deadline);
    throw new CustomerProtocolError("unavailable");
  }
  const commercialKey = (workspace: string) => {
    if (!text(workspace)) throw new CustomerProtocolError("invalid_input");
    // Commercial view is workspace-wide, never a cached seat decision.
    return namespace + ":c2:" + digest(workspace);
  };
  return Object.freeze({
    namespace,
    freshSession(id: string): Promise<ServerSession | null> {
      return guarded(async () => {
        if (!text(id)) throw new CustomerProtocolError("invalid_input");
        const current = session(await dependencies.sessions.read(namespace, id));
        if (!current || !nearExpiry(current)) return current;
        let pending = refreshes.get(id);
        if (!pending) { pending = refreshUnderLease(id).finally(() => refreshes.delete(id)); refreshes.set(id, pending); }
        return pending;
      });
    },
    async exchangeObo(input: OboRequest): Promise<VerifiedTicket> {
      if (!input || Object.keys(input).length !== 4 || !["subject", "organizationId", "workspaceId", "subjectToken"].every(key => Object.hasOwn(input, key)) ||
          ![input.subject, input.organizationId, input.workspaceId, input.subjectToken].every(text)) throw new CustomerProtocolError("invalid_input");
      const request = Object.freeze({ subject: input.subject, organizationId: input.organizationId, workspaceId: input.workspaceId, subjectToken: input.subjectToken });
      return guarded(async () => {
        const key = digest(["vxture", "tool:vxture", "obo", request]);
        const cached = tickets.get(key);
        if (cached && cached.expiresAt > Date.now() / 1000 + 30 && matchesProduct(cached.product) === true) return cached;
        tickets.delete(key);
        let pending = exchanges.get(key);
        if (!pending) {
          pending = (async () => {
            const reply = await dependencies.exchangeObo(request); alive();
            if (!reply || !text(reply.token) || !finite(reply.expiresAt) || reply.expiresAt <= Date.now() / 1000 + 30 ||
              reply.expiresAt > Date.now() / 1000 + 360 || reply.audience !== "vxture" || !text(reply.product) || matchesProduct(reply.product) !== true ||
              reply.mode !== "obo" || reply.scope !== "tool:vxture" || reply.subject !== request.subject ||
              reply.organizationId !== request.organizationId || reply.workspaceId !== request.workspaceId) throw new CustomerProtocolError("invalid_response");
            const verified: VerifiedTicket = Object.freeze({ token: reply.token, expiresAt: reply.expiresAt, audience: reply.audience,
              product: reply.product, mode: reply.mode, scope: reply.scope, subject: reply.subject, organizationId: reply.organizationId, workspaceId: reply.workspaceId });
            if (tickets.size >= 256) tickets.delete(tickets.keys().next().value!);
            tickets.set(key, verified); return verified;
          })().finally(() => exchanges.delete(key));
          exchanges.set(key, pending);
        }
        return pending;
      });
    },
    readCommercial(workspace: string, load: () => Promise<unknown>): Promise<CommercialEnvelope> {
      return guarded(async () => {
        const key = commercialKey(workspace);
        for (let attempt = 0; attempt < 2; attempt++) {
          const marker = "loading:" + randomUUID();
          const raw = await dependencies.commercialCache.readOrReserve(key, marker, 45); alive();
          if (!raw.startsWith("loading:")) {
            try { return commercial(JSON.parse(raw), workspace); }
            catch { await dependencies.commercialCache.invalidate(key); continue; }
          }
          if (raw !== marker) throw new CustomerProtocolError("unavailable");
          const result = commercial(await load(), workspace); alive();
          if (await dependencies.commercialCache.writeIfCurrent(key, marker, JSON.stringify(result)) === true) return result;
        }
        throw new CustomerProtocolError("unavailable");
      });
    },
    invalidateCommercial(workspace: string): Promise<void> { return guarded(() => dependencies.commercialCache.invalidate(commercialKey(workspace))); },
    dispose(): void { disposed = true; tickets.clear(); exchanges.clear(); refreshes.clear(); },
  });
}
