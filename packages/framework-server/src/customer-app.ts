import type { ProductRoutePolicy } from '@vxturestudio/app-framework/contracts';
import { parseStaffCommand, parseMutationPreconditions, parseStaffEventPage, isRevision, type StaffCommand, type MutationPreconditions, type StaffEventPage } from "@vxturestudio/app-framework/mutations";
import { WriteError, boundedBytes } from "./write-core.js";
import type { WorkforceWritePorts } from "./staff-writes.js";
import { validateResourceMetrics, validateHistoryQuery, type ResourceMetric, type HistoryKind, type HistoryQuery } from "@vxturestudio/app-framework/resources";
import { ResourceAccessError, customerResourceReport, workforceResourceReport, projectHistoryPage, resourceScopeKey } from "./resources.js";
import { createHash, randomBytes } from "node:crypto";
import { CustomerProtocolError, createPlaneProtocolRuntime } from "./customer.js";
import { createRedisCommercialCache, type RedisEvalPort } from "./commercial-cache.js";
import { createRedisRpStore } from "./rp-store.js";
import { createOidcClient, isCustomerScopeId, LEGACY_CALLBACK_TTL_SECONDS, type OidcAuthorizationStart, type OidcAuthorizeInput, type CustomerScopeChoice, validateCustomerClaims, validateWorkforceClaims } from "./oidc.js";
import { createWorkforceAuthority, WorkforceError, type WorkforcePolicy } from "./workforce-authority.js";
import type { RuntimeIdentity } from "./runtime.js";
import type { JWTPayload } from "jose";
import type { ServerSession, CommercialEnvelope, CustomerScope } from "./customer.js";
import type { RpStore, ScopeSwitchHandshake } from "./rp-store.js";
import { withinPlatformSignal } from "./platform/transport.js";
import { evaluateAccess, parseProductRoutePolicy, isProductPlanePath, productLocalPath, safePlaneReturnTo, productPlane, SESSION_NAVIGATION_MEDIA, workforceProfileAvatar, workforceProfilePhone, type AccessDecision } from "@vxturestudio/app-framework/contracts";

export interface BoundAppConfig {
  readonly routePolicy?: ProductRoutePolicy;
  readonly plane: "customer" | "workforce";
  readonly environment: RuntimeIdentity["environment"];
  readonly appOrigin: string;
  readonly cookieName: string;
  readonly sessionTtlSeconds?: number;
}
/** Registration and credentials stay in trusted host adapters. All RP/Web handling lives in this module. */
export interface BoundAppPorts {
  /** Recheck the immutable host binding generation; revoke the App when it changes. */
  readonly current: () => Promise<boolean>;
  readonly store: RpStore;
  readonly protocols: ReturnType<typeof createPlaneProtocolRuntime>;
  readonly oidc: Pick<ReturnType<typeof createOidcClient>, "verify" | "exchangeCode" | "profile"> & {
    authorize(input: OidcAuthorizeInput): Promise<string>;
    startAuthorization?(input: OidcAuthorizeInput): Promise<OidcAuthorizationStart>;
    customerScopeChoices?(token: string): Promise<readonly CustomerScopeChoice[]>;
    logout(state: string): Promise<string>;
    /** Validate the fixed client audience and workforce claims without retaining client registration here. */
    claims(claims: JWTPayload, purpose: "session" | "logout"): Promise<boolean>;
  };
  readonly authority?: ReturnType<typeof createWorkforceAuthority>;
  readonly policy?: WorkforcePolicy;
  readonly writes?: WorkforceWritePorts;
  readonly customer?: {
    /** Preferred composition checks central revocation on requests; legacy adapters may omit it. */
    central?(session: ServerSession): Promise<boolean>;
    access(session: ServerSession, scope: CustomerScope): Promise<{ commercial: CommercialEnvelope; allowed: boolean }>;
    resources(commercial: CommercialEnvelope, workspace: string, scope: string): ReturnType<typeof customerResourceReport>;
  };
  readonly workforceResources?: (raw: unknown, scope: string) => ReturnType<typeof workforceResourceReport>;
  readonly workforceHistory?: (raw: unknown, scope: string, kind: HistoryKind, query: HistoryQuery) => ReturnType<typeof projectHistoryPage>;
}

export interface CustomerAppConfig extends RuntimeIdentity {
  readonly routePolicy?: ProductRoutePolicy;
  readonly resourceMetrics?: readonly ResourceMetric[];
  readonly plane: "customer"; readonly deploymentId: string; readonly appOrigin: string;
  readonly redirectUri: string; readonly postLogoutRedirectUri: string; readonly platformBaseUrl: string;
  readonly cookieName?: string; readonly sessionTtlSeconds?: number;
}
export interface CustomerAppPorts { readonly redis: RedisEvalPort; readonly authorization: () => Promise<string> }
export interface WorkforceAppConfig extends Omit<CustomerAppConfig, "plane" | "platformBaseUrl"> { readonly plane: "workforce"; readonly productId: string }
export interface WorkforceAppPorts extends CustomerAppPorts { readonly policy: WorkforcePolicy; readonly writes?: WorkforceWritePorts }
const random = () => randomBytes(32).toString("base64url");
const opaque = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{43}$/.test(v);
export function safeProductReturnTo(raw: string | null | undefined): string {
  try { return productLocalPath(raw ?? "/").href; } catch { return "/"; }
}
function originUrl(raw: string): URL {
  let url: URL;
  try { url = new URL(raw); } catch { throw new CustomerProtocolError("invalid_input"); }
  if (url.username || url.password || url.hash || !["https:", "http:"].includes(url.protocol) ||
    url.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) throw new CustomerProtocolError("invalid_input");
  return url;
}
/** @deprecated Compatibility config assembly. Prefer createBoundPlaneApp and host-scoped protocol bindings. */
export function createCustomerApp(input: CustomerAppConfig, ports: CustomerAppPorts) {
  if (input.plane !== "customer") throw new CustomerProtocolError("invalid_input");
  return createPlaneApp(input, ports);
}
/** @deprecated Compatibility config assembly. Shares the bound App handler core. */
export function createWorkforceApp(input: WorkforceAppConfig, ports: WorkforceAppPorts) {
  if (input.plane !== "workforce" || !ports.policy || typeof ports.policy.permits !== "function" || typeof ports.policy.audit !== "function") throw new CustomerProtocolError("invalid_input");
  return createPlaneApp(input, ports);
}
function createPlaneApp(input: CustomerAppConfig | WorkforceAppConfig, ports: CustomerAppPorts | WorkforceAppPorts) {
  const metrics = Object.freeze((input.resourceMetrics??[]).map(m=>Object.freeze({...m})));
  validateResourceMetrics(metrics);
  const cfg = Object.freeze({ ...input, resourceMetrics:metrics, routePolicy:parseProductRoutePolicy(input.routePolicy) });
  const workforce = cfg.plane === "workforce";
  const authPrefix = workforce ? "/operations/auth" : "/auth";
  const returnTo = (value: string | null) => safePlaneReturnTo(cfg.plane, value, cfg.routePolicy);
  const origin = originUrl(cfg.appOrigin);
  const redirect = originUrl(cfg.redirectUri), afterLogout = originUrl(cfg.postLogoutRedirectUri);
  const platform = cfg.plane === "customer" ? originUrl(cfg.platformBaseUrl) : null;
  if (origin.href !== origin.origin + "/" || redirect.origin !== origin.origin || redirect.pathname !== authPrefix + "/callback" || redirect.search ||
    afterLogout.origin !== origin.origin || platform?.search || returnTo(afterLogout.pathname) !== afterLogout.pathname) throw new CustomerProtocolError("invalid_input");
  const secure = origin.protocol === "https:";
  const cookieName = cfg.cookieName ?? (secure ? "__Host-" : "") + `vx_${cfg.productCode}_${workforce ? "workforce" : "session"}`;
  if (!/^(?:__Host-)?[A-Za-z0-9_-]{1,64}$/.test(cookieName) || secure !== cookieName.startsWith("__Host-")) throw new CustomerProtocolError("invalid_input");
  const ttl = cfg.sessionTtlSeconds ?? 2592000;
  const store = createRedisRpStore(ports.redis, ttl);
  const oidc = createOidcClient(cfg, ports.authorization);
  const authority = cfg.plane === "workforce" ? createWorkforceAuthority(cfg.issuer, cfg.clientId, cfg.productId, ports.authorization) : null;
  if('writes' in ports&&ports.writes&&(typeof ports.writes.verifyStepUp!=='function'||typeof ports.writes.audit!=='function'))throw new WriteError('invalid_input');
  const writes = 'writes' in ports && ports.writes ? Object.freeze({verifyStepUp:ports.writes.verifyStepUp.bind(ports.writes),audit:ports.writes.audit.bind(ports.writes)}) : null;
  const policy = "policy" in ports ? Object.freeze({ permits: ports.policy.permits.bind(ports.policy), audit: ports.policy.audit.bind(ports.policy) }) : null;
  const protocols = createPlaneProtocolRuntime({ productCode: cfg.productCode, issuer: cfg.issuer, clientId: cfg.clientId, plane: cfg.plane,
    environment: cfg.environment, configGeneration: cfg.configGeneration }, cfg.deploymentId, {
    sessions: store, refresh: oidc.refresh, exchangeObo: oidc.exchangeObo, commercialCache: createRedisCommercialCache(ports.redis),
  });
  return createBoundPlaneApp({ plane: cfg.plane, environment: cfg.environment, appOrigin: cfg.appOrigin, cookieName, sessionTtlSeconds: ttl }, {
    current: async () => true,
    store, protocols, oidc: {
      verify: oidc.verify, exchangeCode: oidc.exchangeCode, profile: oidc.profile, claims: oidc.claims,
      authorize: oidc.authorize,
      startAuthorization: oidc.startAuthorization,
      logout: state => oidc.logout(state, cfg.postLogoutRedirectUri),
    }, ...(authority ? { authority } : {}), ...(policy ? { policy } : {}), ...(writes ? { writes } : {}),
    ...(cfg.plane === "customer" ? { customer: {
      central: oidc.central,
      async access(session: ServerSession, scope: CustomerScope) {
        const ticket = await protocols.exchangeObo({ ...scope, subjectToken: session.accessToken });
        const platformBaseUrl = cfg.plane === "customer" ? cfg.platformBaseUrl : "";
        async function read(path: string, organization: boolean) {
          const response = await fetch(platformBaseUrl.replace(/\/$/, "") + path, { headers: { authorization: `Bearer ${ticket.token}`, accept: "application/json" },
            ...{cache: "no-store" as const}, redirect: "error", signal: AbortSignal.timeout(8000) });
          if (!response.ok) throw new CustomerProtocolError("unavailable");
          const body = await response.json() as Record<string, unknown>;
          if (!body || body.workspace_id !== scope.workspaceId || body.product !== cfg.productCode || organization && body.org_id !== scope.organizationId) throw new CustomerProtocolError("invalid_response");
          return body;
        }
        const query = new URLSearchParams({ workspace_id: scope.workspaceId, product: cfg.productCode });
        const commercial = await protocols.readCommercial(scope.workspaceId, () => read("/platform/entitlements?" + query.toString(), false));
        const seat = await read("/platform/product-access", true);
        if (seat.subject !== session.subject || typeof seat.allowed !== "boolean") throw new CustomerProtocolError("invalid_response");
        return { commercial, allowed: seat.allowed };
      },
      resources: (commercial: CommercialEnvelope, workspace: string, scope: string) => customerResourceReport(commercial, workspace, cfg.productCode, scope, metrics),
    } } : {
      workforceResources: (raw: unknown, scope: string) => workforceResourceReport(raw, cfg.productId, cfg.environment, scope, metrics),
      workforceHistory: (raw: unknown, scope: string, kind: HistoryKind, query: HistoryQuery) => projectHistoryPage(raw, cfg.productId, cfg.environment, scope, kind, query),
    }),
  });
}

/** Preferred shared App assembly; construct one instance per immutable host binding generation. */
export function createBoundPlaneApp(input: BoundAppConfig, ports: BoundAppPorts) {
  const cfg = Object.freeze({ plane: input.plane, environment: input.environment, appOrigin: input.appOrigin,
    cookieName: input.cookieName, sessionTtlSeconds: input.sessionTtlSeconds, routePolicy:parseProductRoutePolicy(input.routePolicy) });
  if (!["customer", "workforce"].includes(cfg.plane) || !["stable", "beta"].includes(cfg.environment)) throw new CustomerProtocolError("invalid_input");
  const workforce = cfg.plane === "workforce", origin = originUrl(cfg.appOrigin), secure = origin.protocol === "https:";
  const cookieName = cfg.cookieName, ttl = cfg.sessionTtlSeconds ?? 2592000;
  if (origin.href !== origin.origin + "/" || !/^(?:__Host-)?[A-Za-z0-9_-]{1,64}$/.test(cookieName) || secure !== cookieName.startsWith("__Host-") || !Number.isSafeInteger(ttl) || ttl < 60 || ttl > 2592000) throw new CustomerProtocolError("invalid_input");
  const { authPrefix, accessPath } = productPlane(cfg.plane);
  const returnTo = (value: string | null) => safePlaneReturnTo(cfg.plane, value, cfg.routePolicy);
  const { store, protocols, oidc } = ports;
  const authority = ports.authority ?? null, policy = ports.policy ?? null, writes = ports.writes ?? null;
  if (!/^[a-f0-9]{64}$/.test(protocols.namespace) || workforce && (!authority || !policy || ports.customer || typeof policy.permits !== "function" || typeof policy.audit !== "function" || typeof ports.workforceResources !== "function" || typeof ports.workforceHistory !== "function") || !workforce && (!ports.customer || authority || policy || writes || ports.workforceResources || ports.workforceHistory)) throw new CustomerProtocolError("invalid_input");
  const namespace = protocols.namespace;
  let disposed = false;
  const streams = new Set<() => void>();
  const current = ports.current.bind(ports);
  const guard = async () => {
    if (disposed) throw new CustomerProtocolError("disposed");
    if (await withinPlatformSignal(current, AbortSignal.timeout(10000)) !== true) throw new CustomerProtocolError("unavailable");
    if (disposed) throw new CustomerProtocolError("disposed");
  };
  const cookie = (name: string, value: string, maxAge: number) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
  function readCookie(req: Request, name: string): string | null {
    const matches = (req.headers.get("cookie") ?? "").split(";").map(v => v.trim()).filter(v => v.startsWith(name + "="));
    return matches.length === 1 ? matches[0]!.slice(name.length + 1) : null;
  }
  const reply = (status: number, body: unknown = null, extra: Record<string, string> = {}) => new Response(body === null ? null : JSON.stringify(body), { status,
    headers: { "cache-control": "no-store", "referrer-policy": "no-referrer", ...(body === null ? {} : { "content-type": "application/json" }), ...extra } });
  const move = (location: string) => reply(303, null, { location });
  const navigate = (request: Request, location: string) => request.headers.get("accept") === SESSION_NAVIGATION_MEDIA
    ? reply(200, { location }, { "content-type": SESSION_NAVIGATION_MEDIA })
    : move(location);
  const sameOrigin = (req: Request) => req.headers.get("origin") === origin.origin || !req.headers.get("origin") && ["same-origin", "none"].includes(req.headers.get("sec-fetch-site") ?? "");
  async function boundedBody(req: Request, maximum: number): Promise<string> {
    if (Number(req.headers.get("content-length")) > maximum) throw new CustomerProtocolError("invalid_input");
    const reader = req.body?.getReader(); if (!reader) return "";
    const decoder = new TextDecoder(); let body = "", bytes = 0;
    try { while (true) { const result = await reader.read(); if (result.done) break; bytes += result.value.byteLength;
      if (bytes > maximum) throw new CustomerProtocolError("invalid_input"); body += decoder.decode(result.value, { stream: true }); }
      return body + decoder.decode();
    } finally { await reader.cancel().catch(() => {}); }
  }
  async function serverContext(req: Request) {
    await guard();
    const url = new URL(req.url);
    if (url.origin !== origin.origin || !isProductPlanePath(cfg.plane, url.pathname + url.search, cfg.routePolicy)) return null;
    const id = readCookie(req, cookieName);
    if (!opaque(id)) return null;
    const session = await protocols.freshSession(id);
    if (!session) return null;
    let claims;
    try { claims = await oidc.verify(session.accessToken); } catch (error) {
      if (error instanceof CustomerProtocolError && error.code === "invalid_response") return null;
      throw error;
    }
    await guard();
    if (!sessionClaims(session, claims)) return null;
    if (await oidc.claims(claims, "session") !== true) return null;
    if (!workforce && ports.customer?.central && await ports.customer.central(session) !== true) {
      if (session.sid) await store.revoke(namespace, session.sid, "central-" + session.sid);
      return null;
    }
    if (workforce) {
      if (!authority || !await authority.central(session)) { if (session.sid) await store.revoke(namespace, session.sid, "central-" + session.sid); return null; }
    }
    const latest = await store.read(namespace, id);
    if (!latest) return null;
    if (latest.accessToken !== session.accessToken || latest.subject !== session.subject || latest.sid !== session.sid) throw new CustomerProtocolError("unavailable");
    await guard();
    return { id, session, claims };
  }
  // Check the fixed identity domain even for custom trusted OIDC adapters.
  function sessionClaims(session: ServerSession, claims: JWTPayload): boolean {
    if (!Number.isSafeInteger(session.accessExpiresAt) || session.accessExpiresAt <= Date.now() / 1000 || claims.sub !== session.subject || typeof session.sid !== "string" || !session.sid || claims.sid !== session.sid || typeof claims.aud !== "string") return false;
    try {
      // The adapter checks the fixed registered audience separately via oidc.claims.
      if (workforce) validateWorkforceClaims(claims, claims.aud); else validateCustomerClaims(claims, claims.aud);
      return true;
    } catch { return false; }
  }
  async function startLogin(params: URLSearchParams, scopeSwitch?: { request: Request; identity: ScopeSwitchHandshake }): Promise<Response> {
    const state = random(), binding = random(), verifier = random(), nonce = random();
    const silent = !!scopeSwitch || params.get("silent") === "1" && params.get("switch") !== "1";
    const input: OidcAuthorizeInput = {
      state, nonce, challenge: createHash("sha256").update(verifier).digest("base64url"),
      ...(silent ? { prompt: "none" } : params.get("switch") === "1" ? { prompt: "login" } : {}),
      ...(scopeSwitch ? { scopeHint: { organizationId: scopeSwitch.identity.organizationId, workspaceId: scopeSwitch.identity.workspaceId } } : {}),
    };
    const { authorizationUrl, callbackTtlSeconds } = oidc.startAuthorization
      ? await oidc.startAuthorization(input)
      : { authorizationUrl: await oidc.authorize(input), callbackTtlSeconds: LEGACY_CALLBACK_TTL_SECONDS };
    if (!Number.isSafeInteger(callbackTtlSeconds) || callbackTtlSeconds <= 0)
      throw new CustomerProtocolError("invalid_response");
    await guard();
    await store.putHandshake(namespace, state, {
      verifier, binding, nonce, silent, returnTo: returnTo(params.get("returnTo")),
      ...(scopeSwitch ? { scopeSwitch: scopeSwitch.identity } : {}),
    }, callbackTtlSeconds);
    await guard();
    const res = scopeSwitch ? navigate(scopeSwitch.request, authorizationUrl) : move(authorizationUrl);
    res.headers.append("set-cookie", cookie(`${cookieName}_oidc_${state}`, binding, callbackTtlSeconds));
    return res;
  }
  async function customerScopes(req: Request) {
    if (!oidc.customerScopeChoices || !store.replaceForScopeSwitch) return reply(503);
    const before = await serverContext(req);
    if (!before) return reply(401);
    const choices = await oidc.customerScopeChoices(before.session.accessToken);
    const after = await serverContext(req);
    if (!after || before.id !== after.id || before.session.accessToken !== after.session.accessToken) return reply(409);
    return reply(200, { choices, active: { organizationId: after.claims.active_org ?? null, workspaceId: after.claims.active_workspace ?? null } });
  }
  async function switchCustomerScope(req: Request) {
    if (!sameOrigin(req)) return reply(403);
    if (req.headers.get("content-type")?.split(";")[0]?.trim() !== "application/x-www-form-urlencoded") return reply(415);
    if (!oidc.customerScopeChoices || !store.replaceForScopeSwitch) return reply(503);
    const params = new URLSearchParams(await boundedBody(req, 2048));
    const organizationId = params.get("organizationId"), workspaceId = params.get("workspaceId");
    if (!isCustomerScopeId(organizationId) || !isCustomerScopeId(workspaceId) ||
      [...params.keys()].some(key => !["organizationId", "workspaceId", "returnTo"].includes(key) || params.getAll(key).length !== 1)) return reply(400);
    const context = await serverContext(req);
    if (!context) return reply(401);
    const choices = await oidc.customerScopeChoices(context.session.accessToken);
    if (!choices.some(choice => choice.organizationId === organizationId && choice.workspaceId === workspaceId)) return reply(403);
    const after = await serverContext(req);
    if (!after || after.id !== context.id || after.session.accessToken !== context.session.accessToken) return reply(409);
    if (context.claims.active_org === organizationId && context.claims.active_workspace === workspaceId) return navigate(req, returnTo(params.get("returnTo")));
    return startLogin(params, { request: req, identity: {
      organizationId, workspaceId, subject: context.session.subject, sid: context.session.sid!, previousId: context.id,
    } });
  }
  async function callback(req: Request): Promise<Response> {
    const query = new URL(req.url).searchParams, state = query.get("state");
    if (!opaque(state) || query.getAll("state").length !== 1) return reply(400, { error: "invalid_callback" });
    const bindingName = `${cookieName}_oidc_${state}`, binding = readCookie(req, bindingName);
    if (!opaque(binding)) return reply(400, { error: "invalid_callback" });
    const handshake = await store.takeHandshake(namespace, state, binding); await guard();
    const finish = (response: Response) => { response.headers.append("set-cookie", cookie(bindingName, "", 0)); return response; };
    const fail = (status: number, error: string) => finish(reply(status, {
      error, ...(handshake ? { returnTo: handshake.returnTo } : {}),
    }));
    if (!handshake || query.getAll("code").length > 1 || query.getAll("error").length > 1 || query.has("code") && query.has("error")) return fail(400, "invalid_callback");
    const error = query.get("error");
    if (error) {
      if (handshake.scopeSwitch) return fail(409, "scope_switch_unavailable");
      if (handshake.silent && ["login_required", "interaction_required", "consent_required", "account_selection_required"].includes(error)) {
        return finish(move(handshake.returnTo));
      }
      return fail(400, error === "access_denied" ? "cancelled" : "invalid_callback");
    }
    const code = query.get("code");
    if (!code || code.length > 8192) return fail(400, "invalid_callback");
    try {
      const session = await oidc.exchangeCode(code, handshake.verifier, handshake.nonce); await guard();
      const claims = await oidc.verify(session.accessToken); await guard();
      if (!sessionClaims(session, claims) || await oidc.claims(claims, "session") !== true) return fail(400, "authentication_failed");
      if (authority && !await authority.central(session)) return fail(400, "session_revoked");
      if (!workforce && ports.customer?.central && await ports.customer.central(session) !== true) return fail(400, "session_revoked");
      const id = random();
      const target = handshake.scopeSwitch;
      if (target) {
        if (workforce || readCookie(req, cookieName) !== target.previousId || session.subject !== target.subject || session.sid !== target.sid ||
          claims.active_org !== target.organizationId || claims.active_workspace !== target.workspaceId ||
          !await store.replaceForScopeSwitch?.(namespace, target.previousId, id, session)) {
          return fail(409, "scope_switch_unavailable");
        }
      } else if (!await store.put(namespace, id, session)) return fail(400, "session_revoked");
      await guard();
      const response = move(handshake.returnTo); response.headers.append("set-cookie", cookie(cookieName, id, ttl)); return finish(response);
    } catch (error) { return fail(error instanceof CustomerProtocolError && error.retryable ? 503 : 400, "authentication_failed"); }
  }
  async function resolveAccess(req: Request) {
    const context = await serverContext(req);
    if (!context) return { context: null, httpStatus: 401, decision: Object.freeze({ state: "login", plane: cfg.plane, reason: "sign-in" } as const), presentation: { status: "closed" as const, reason: "sign-in", dataAccess: false } };
    const { session, claims } = context;
    const identity = { state: "authenticated" as const, plane: cfg.plane, scopeKey: createHash("sha256").update(JSON.stringify([namespace, context.id, session.subject, session.sid, claims.active_org ?? null, claims.active_workspace ?? null])).digest("hex"), generation: 1 };
    const conditions = { identity, permission: "allowed" as const, resource: "allowed" as const, constraint: "allowed" as const };
    if (authority) {
      const association = await authority.access(session); await guard();
      const after = await serverContext(req);
      if (!after || after.id !== context.id || after.session.accessToken !== session.accessToken) throw new CustomerProtocolError("unavailable");
      const decision = evaluateAccess({ ...conditions, plane: "workforce", eligibility: association.authorized ? { state: "allowed", revision: association.revision } : { state: "denied", reason: "unassigned" } });
      return { context, association, httpStatus: 200, decision, presentation: { status: association.authorized ? "open" as const : "closed" as const,
        reason: association.authorized ? null : "staff-unassigned", dataAccess: association.authorized } };
    }
    const organizationId = claims.active_org, workspaceId = claims.active_workspace;
    if (typeof organizationId !== "string" || !organizationId || typeof workspaceId !== "string" || !workspaceId) return { context, httpStatus: 403, decision: evaluateAccess({ ...conditions, plane: "customer", workspace: "denied", productAccess: "allowed", entitlement: "allowed" }), presentation: { status: "closed" as const, reason: "workspace", dataAccess: false } };
    const result = await ports.customer!.access(session, { subject: session.subject, organizationId, workspaceId });
    const commercial = result.commercial, allowed = result.allowed;
    if (typeof allowed !== "boolean" || commercial.workspace_id !== workspaceId) throw new CustomerProtocolError("invalid_response");
    const after = await serverContext(req);
    if (!after || after.id !== context.id || after.session.accessToken !== session.accessToken || after.claims.active_org !== organizationId || after.claims.active_workspace !== workspaceId) throw new CustomerProtocolError("unavailable");
    await guard();
    // No tier/catalog decisions are re-derived: platform facts, independent UI/data axes.
    const decision = evaluateAccess({ ...conditions, plane: "customer", workspace: "allowed", productAccess: allowed ? "allowed" : "denied", entitlement: commercial.tier !== null ? "allowed" : "denied" });
    return { context, commercial, httpStatus: 200, decision, presentation: { status: allowed && commercial.tier !== null ? "open" as const : "closed" as const, reason: !allowed ? "seat" : commercial.tier === null ? "subscription" : null,
      dataAccess: allowed && (commercial.tier !== null || commercial.bundled) } };
  }
  async function backchannel(req: Request): Promise<Response> {
    if (req.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/x-www-form-urlencoded") return reply(415);
    const raw = await boundedBody(req, 12288);
    const form = new URLSearchParams(raw), token = form.get("logout_token");
    if (!token || token.length > 8192 || form.getAll("logout_token").length !== 1) return reply(400);
    const claims = await oidc.verify(token), now = Date.now() / 1000;
    const event = (claims.events as Record<string, unknown> | undefined)?.["http://schemas.openid.net/event/backchannel-logout"];
    if (await oidc.claims(claims, "logout") !== true || claims.nonce !== undefined || !event || typeof event !== "object" || Array.isArray(event) ||
      typeof claims.iat !== "number" || claims.iat > now + 60 || typeof claims.exp !== "number" || claims.exp <= claims.iat || claims.exp - claims.iat > 300 ||
      typeof claims.jti !== "string" || !claims.jti || claims.jti.length > 512 || typeof claims.sid !== "string" || !claims.sid || claims.sid.length > 512) return reply(400);
    await store.revoke(namespace, claims.sid, claims.jti); return reply(204);
  }
  async function events(req: Request): Promise<Response> {
    if (!sameOrigin(req) || new URL(req.url).search) return reply(403);
    const id = readCookie(req, cookieName);
    if (!opaque(id)) return reply(204);
    const initial = await store.read(namespace, id);
    if (!initial) return new Response("event: revoked\ndata: {}\n\n", { headers: { "content-type": "text/event-stream", "cache-control": "no-store" } });
    await guard(); if (streams.size >= 256) return reply(503);
    const encoder = new TextEncoder();
    let cancelStream = () => {};
    const stream = new ReadableStream<Uint8Array>({ start(controller) {
      let closed = false, polling = false, cancelled = false;
      const close = () => { if (closed) return; closed = true; clearInterval(timer); streams.delete(close); req.signal.removeEventListener("abort", close); if (!cancelled) controller.close(); };
      const check = async () => {
        if (polling || closed) return; polling = true;
        try {
          await guard();
          const live = await serverContext(req);
          await guard();
          if (closed) return;
          if (!live) { controller.enqueue(encoder.encode("event: revoked\ndata: {}\n\n")); close(); }
          else controller.enqueue(encoder.encode(": heartbeat\n\n"));
        } catch { if (!closed) close(); } finally { polling = false; }
      };
      const timer = setInterval(() => { void check(); }, 1000);
      cancelStream = () => { cancelled = true; close(); }; streams.add(close); req.signal.addEventListener("abort", close, { once: true });
      if (req.signal.aborted) close(); else void check();
    }, cancel() { cancelStream(); } });
    return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" } });
  }
  const scopeOf = (context: NonNullable<Awaited<ReturnType<typeof serverContext>>>) => resourceScopeKey([namespace,context.session.subject,context.claims.active_org??null,context.claims.active_workspace??null]);
  async function staffRead<T>(req: Request, action: string, read: (session: NonNullable<Awaited<ReturnType<typeof serverContext>>>["session"], scope: string) => Promise<T>) {
    const before=await app.requirePermission(req,action);
    if(!before||!authority)throw new WorkforceError("denied");
    const value=await read(before.session,scopeOf(before));
    const after=await app.requirePermission(req,action);
    if(!after||after.id!==before.id||after.session.accessToken!==before.session.accessToken||after.association.revision!==before.association.revision||after.association.role!==before.association.role)throw new WorkforceError("conflict");
    await guard();return value;
  }
  const app = Object.freeze({
    namespace, cookieName,
    async mutateStaff(req: Request, rawCommand: StaffCommand, rawPreconditions: MutationPreconditions) {
      if(!authority||!writes||cfg.plane!=='workforce'||cfg.environment!=='stable'||req.method!=='POST'||!sameOrigin(req))throw new WriteError('denied');
      let command:StaffCommand,preconditions:MutationPreconditions;
      try{command=parseStaffCommand(rawCommand);}catch{throw new WriteError('invalid_input');}
      try{preconditions=parseMutationPreconditions(rawPreconditions);}catch{throw new WriteError('precondition');}
      const action='members.'+command.action;
      const context=await app.requirePermission(req,action,command.subject);
      if(!context||context.association.role!=='owner')throw new WriteError('denied');
      if(context.association.revision!==preconditions.revision)throw new WriteError('revision_conflict');
      const event={productId:context.association.productId,subject:context.session.subject,action,target:command.subject,operationId:createHash('sha256').update(JSON.stringify([namespace,context.session.subject,preconditions.idempotencyKey])).digest('hex'),revision:preconditions.revision};
      try{
        if(await writes.verifyStepUp({subject:context.session.subject,sessionId:context.session.sid!,action,target:command.subject,revision:preconditions.revision})!==true){await writes.audit({...event,result:'denied'});throw new WriteError('denied');}
        await writes.audit({...event,result:'attempt'});
        const latest=await app.requirePermission(req,action,command.subject);
        if(!latest||latest.id!==context.id||latest.session.accessToken!==context.session.accessToken||latest.association.role!=='owner'||latest.association.revision!==preconditions.revision)throw new WriteError('conflict');
      }catch(error){throw error instanceof WriteError?error:new WriteError('unavailable');}
      let revision:string;
      try{revision=await authority.mutate(context.session,command,preconditions);}
      catch(error){const failure=error instanceof WriteError?error:new WriteError('unknown_outcome');try{await writes.audit({...event,result:failure.code==='unknown_outcome'?'unknown':'denied'});}catch{throw new WriteError('unknown_outcome');}throw failure;}
      try{
        const current=await serverContext(req);
        if(!current||current.id!==context.id||current.session.accessToken!==context.session.accessToken)throw new WriteError('unknown_outcome');
        await writes.audit({...event,revision,result:'committed'});await guard();
        return Object.freeze({schemaVersion:1 as const,plane:'workforce' as const,scopeKey:scopeOf(context),status:'committed' as const,revision,idempotencyKey:preconditions.idempotencyKey});
      }catch{throw new WriteError('unknown_outcome');}
    },
    async staffEvents(req: Request, after: string, limit=100): Promise<StaffEventPage> {
      if(!authority||cfg.plane!=='workforce'||!isRevision(after)||!Number.isSafeInteger(limit)||limit<1||limit>100)throw new WriteError('invalid_input');
      const context=await app.requirePermission(req,'members.events');
      if(!context||context.association.role!=='owner')throw new WriteError('denied');
      const raw=await authority.events(context.session,after,limit);
      if(!Array.isArray(raw.items))throw new WriteError('unavailable');
      let page:StaffEventPage;try{page=parseStaffEventPage({schemaVersion:1,plane:'workforce',scopeKey:scopeOf(context),items:raw.items.map((r:Record<string,unknown>)=>({eventId:r.event_id,revision:r.revision,action:r.action,occurredAt:r.occurred_at,subject:r.subject})),nextCursor:raw.nextCursor},scopeOf(context),after,limit);}catch{throw new WriteError('unavailable');}
      const latest=await app.requirePermission(req,'members.events');
      if(!latest||latest.id!==context.id||latest.session.accessToken!==context.session.accessToken||latest.association.role!=='owner'||latest.association.revision!==context.association.revision)throw new WriteError('conflict');await guard();return page;
    },
    async resources(req: Request) {
      if(workforce&&cfg.plane==='workforce'&&authority) return staffRead(req,'resources.read',async(session,scope)=>ports.workforceResources!(await authority.context(session),scope));
      const before=await resolveAccess(req);
      if(!before.context)throw new ResourceAccessError(401);
      if(!before.presentation.dataAccess||!('commercial' in before)||!before.commercial)throw new ResourceAccessError(403);
      const report=ports.customer!.resources(before.commercial,String(before.context.claims.active_workspace),scopeOf(before.context));
      const after=await resolveAccess(req);
      if(!after.context||!after.presentation.dataAccess||after.context.id!==before.context.id||after.context.session.accessToken!==before.context.session.accessToken||scopeOf(after.context)!==report.scopeKey)throw new ResourceAccessError(409);
      await guard();return report;
    },
    async history(req: Request, kind: HistoryKind, input: HistoryQuery) {
      if(!authority||cfg.plane!=='workforce')throw new WorkforceError('denied');
      let query: HistoryQuery;try{query=validateHistoryQuery(kind,input);}catch{throw new CustomerProtocolError('invalid_input');}
      return staffRead(req,kind+'.read',async(session,scope)=>ports.workforceHistory!(await authority.history(session,kind,query),scope,kind,query));
    },
    /** Server-only context; never serialize the session or claims wholesale. */
    serverContext,
    /** Entry projection uses the same fresh facts as protected APIs; it grants no business action. */
    async entryAccess(req: Request): Promise<AccessDecision> {
      try { return (await resolveAccess(req)).decision; }
      catch { return Object.freeze({ state: "unavailable", plane: cfg.plane, reason: "identity-unavailable" }); }
    },
    async requirePermission(req: Request, action: string, resource: string | null = null) {
      if (!authority || !policy || !/^[a-z][a-z0-9_.:-]{0,127}$/.test(action) || resource !== null && (typeof resource !== "string" || !resource || resource.length > 512 || /[\u0000-\u001f\u007f]/.test(resource))) throw new WorkforceError("denied");
      if (!["GET", "HEAD"].includes(req.method) && !sameOrigin(req)) throw new WorkforceError("denied");
      try {
        const context = await serverContext(req); if (!context) return null;
        const association = await authority.access(context.session);
        let permitted = association.authorized && await policy.permits(association, action, resource) === true;
        await guard();
        if (permitted) {
          const after = await authority.access(context.session);
          if (!after.authorized || after.revision !== association.revision || after.role !== association.role) throw new WorkforceError("conflict");
          const latest = await store.read(namespace, context.id);
          if (!latest) permitted = false;
          else if (latest.accessToken !== context.session.accessToken) throw new WorkforceError("conflict");
        }
        await policy.audit(Object.freeze({ plane: "workforce", productId: association.productId, subject: association.subject, action, resource, result: permitted ? "allowed" : "denied", revision: association.revision }));
        if (!permitted) return null;
        await guard(); return Object.freeze({ ...context, association });
      } catch (error) { throw error instanceof WorkforceError ? new WorkforceError(error.code) : new WorkforceError("unavailable"); }
    },
    async members(req: Request) {
      if (!authority || !policy || cfg.plane !== "workforce") throw new WorkforceError("denied");
      try { return await staffRead(req, "members.read", session => authority.members(session)); }
      catch (error) { throw error instanceof WorkforceError ? new WorkforceError(error.code) : new WorkforceError("unavailable"); }
    },
    /** Rechecks server facts for every business request. Browser snapshots never satisfy this gate. */
    async requireAccess(req: Request, surface: "ui" | "data") {
      if (workforce) throw new WorkforceError("denied");
      if (surface !== "ui" && surface !== "data") throw new CustomerProtocolError("invalid_input");
      try {
        const result = await resolveAccess(req);
        return result.context && (surface === "ui" ? result.presentation.status === "open" : result.presentation.dataAccess) ? result.context : null;
      } catch (error) { throw new CustomerProtocolError(error instanceof CustomerProtocolError ? error.code : "unavailable"); }
    },
    invalidateCommercial: protocols.invalidateCommercial,
    /** For a route already mounted by the product BFF. Never derive the public origin from Host/Forwarded. */
    handleMounted(req: Request): Promise<Response> {
      const internal = new URL(req.url);
      return app.handle(new Request(new URL(internal.pathname + internal.search, origin.origin), req));
    },
    async handle(req: Request): Promise<Response> {
      try {
        await guard(); const url = new URL(req.url);
        if (url.origin !== origin.origin) return reply(400);
        const route = url.pathname;
        if (req.method === "GET" && route === authPrefix + "/login") return await startLogin(url.searchParams);
        if (!workforce && req.method === "GET" && route === "/api/tenant-context/options") {
          return url.search ? reply(400) : await customerScopes(req);
        }
        if (!workforce && req.method === "POST" && route === "/auth/switch-tenant") return url.search ? reply(400) : await switchCustomerScope(req);
        if (req.method === "GET" && route === authPrefix + "/callback") return await callback(req);
        if (req.method === "POST" && route === authPrefix + "/backchannel-logout") return await backchannel(req);
        if (req.method === "GET" && route === authPrefix + "/events") return await events(req);
        if(workforce&&route==='/api/operations/members/mutate'&&req.method==='POST'){
          if(url.search||!sameOrigin(req))throw new WriteError('denied');
          if(req.headers.get('content-type')?.split(';')[0]?.trim()!=='application/json')return reply(415);
          let body:Record<string,unknown>;try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await boundedBytes(req.body,8192)));if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).sort().join()!=='command')throw Error();}catch{throw new WriteError('invalid_input');}
          const revision=req.headers.get('if-match'),key=req.headers.get('idempotency-key');
          if(!revision||!/^"(0|[1-9][0-9]*)"$/.test(revision))throw new WriteError('precondition');
          return reply(200,await app.mutateStaff(req,body.command as StaffCommand,{revision:revision.slice(1,-1),idempotencyKey:key as string}));
        }
        if(workforce&&route==='/api/operations/members/events'&&req.method==='GET'){
          if([...url.searchParams.keys()].some(k=>!['after','limit'].includes(k))||url.searchParams.getAll('after').length!==1||url.searchParams.getAll('limit').length>1)throw new WriteError('invalid_input');
          const size=url.searchParams.get('limit');if(size!==null&&!/^[1-9][0-9]{0,2}$/.test(size))throw new WriteError('invalid_input');
          return reply(200,await app.staffEvents(req,url.searchParams.get('after')!,size===null?100:Number(size)));
        }
        if(req.method==='GET'&&route===(workforce?'/api/operations/resources':'/api/resources')) {
          if(url.search)throw new CustomerProtocolError('invalid_input');
          return reply(200,await app.resources(req));
        }
        if(req.method==='GET'&&workforce&&['/api/operations/usage','/api/operations/costs'].includes(route)) {
          const query:Record<string,unknown>={};for(const [key,value] of url.searchParams){if(key in query)throw new CustomerProtocolError('invalid_input');query[key]=key==='limit'&&/^[1-9][0-9]{0,2}$/.test(value)?Number(value):value;}
          return reply(200,await app.history(req,route.endsWith('/usage')?'usage':'costs',query as unknown as HistoryQuery));
        }
        if (req.method === "GET" && route === accessPath) { if (url.search) return reply(400, { error: "invalid_input" }); const result = await resolveAccess(req); return reply(result.httpStatus, { ...result.presentation, decision: result.decision }); }
        if (req.method === "GET" && route === authPrefix + "/session") {
          const ctx = await serverContext(req);
          if (!ctx) return reply(200, { schemaVersion: 1, plane: cfg.plane, status: "anonymous", scopeKey: null, person: null, ...(workforce ? {} : { workspace: null }) });
          const profile = await oidc.profile(ctx.session.accessToken, ctx.session.subject); await guard();
          const latest = await store.read(namespace, ctx.id);
          if (!latest || latest.accessToken !== ctx.session.accessToken) throw new CustomerProtocolError("unavailable");
          const name = typeof profile?.name === "string" ? profile.name.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 256) || "Member" : "Member";
          const scopeKey = createHash("sha256").update(JSON.stringify([namespace, ctx.session.subject, ctx.claims.active_org ?? null, ctx.claims.active_workspace ?? null])).digest("hex");
          if (workforce) {
            const avatarSrc = workforceProfileAvatar(profile?.picture);
            const phoneNumber = typeof ctx.claims.scope === "string" && ctx.claims.scope.split(/\s+/).includes("phone")
              ? workforceProfilePhone(profile?.phone_number) : undefined;
            return reply(200, { schemaVersion: 1, plane: "workforce", status: "authenticated", scopeKey,
              person: { displayName: name, ...(avatarSrc ? { avatarSrc } : {}), ...(phoneNumber ? { phoneNumber } : {}) } });
          }
          return reply(200, { schemaVersion: 1, plane: "customer", status: "authenticated", scopeKey, person: { displayName: name }, workspace: null });
        }
        if (req.method === "POST" && route === authPrefix + "/logout") {
          if (!sameOrigin(req)) return reply(403);
          const id = readCookie(req, cookieName);
          if (opaque(id)) await store.destroy(namespace, id);
          // Local sign-out succeeds even when the upstream end-session endpoint is unavailable.
          let location = workforce ? "/operations" : "/";
          try { location = await oidc.logout(random()); } catch { /* Local session is already destroyed. */ }
          await guard();
          const res = navigate(req, location); res.headers.append("set-cookie", cookie(cookieName, "", 0)); return res;
        }
        return reply(404);
      } catch (error) { return reply(error instanceof WriteError ? ({invalid_input:400,denied:403,conflict:409,precondition:428,revision_conflict:412,unavailable:503,unknown_outcome:503,disposed:503}[error.code]) : error instanceof ResourceAccessError ? error.status : error instanceof WorkforceError ? error.code === "denied" ? 403 : error.code === "conflict" ? 409 : error.code === "invalid_response" ? 400 : 503 : error instanceof CustomerProtocolError && ["invalid_response", "invalid_grant", "invalid_input"].includes(error.code) ? 400 : 503, { error: error instanceof WriteError ? error.code : error instanceof ResourceAccessError ? "denied" : error instanceof CustomerProtocolError || error instanceof WorkforceError ? error.code : "unavailable" }); }
    },
    dispose() { disposed = true; for (const close of [...streams]) close(); protocols.dispose(); },
  });
  return app;
}
