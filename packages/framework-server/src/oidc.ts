import { createRemoteJWKSet, jwtVerify, errors, type JWTPayload, type JWTVerifyGetKey } from "jose";
import { CustomerProtocolError, type ServerSession, type OboRequest, type VerifiedTicket } from "./customer.js";
import type { OidcNetworkBinding } from "./oidc-network.js";
import { withinPlatformSignal } from "./platform/transport.js";
import { createHash } from "node:crypto";
const noStore = { cache: "no-store" as const };
export const LEGACY_CALLBACK_TTL_SECONDS = 600;


export interface OidcClientConfig { readonly issuer: string; readonly clientId: string; readonly productCode: string; readonly redirectUri: string; readonly plane?: "customer" | "workforce";
  /** Set only when the workforce client registration grants the standard phone scope. */
  readonly requestWorkforcePhone?: boolean;
}
export const isCustomerScopeId = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

export interface CustomerScopeChoice {
  readonly organizationId: string;
  readonly workspaceId: string;
  readonly organizationName: string;
  readonly organizationShortName: string;
  readonly workspaceName: string;
  readonly kind: "organization" | "personal";
  readonly isDefault?: boolean;
}

interface ScopeHint {
  readonly organizationId: string;
  readonly workspaceId: string;
}

export interface OidcAuthorizeInput {
  readonly state: string;
  readonly nonce: string;
  readonly challenge: string;
  readonly prompt?: "none" | "login";
  readonly scopeHint?: ScopeHint;
}

export interface OidcAuthorizationStart {
  readonly authorizationUrl: string;
  readonly callbackTtlSeconds: number;
}

export interface VerifiedResourceTicket extends Omit<VerifiedTicket, "scope"> { readonly scope: string }
/** Customer sessions cannot be employee identities or delegated service/resource tickets. */
export function validateCustomerClaims(claims: JWTPayload, clientId: string): void {
  if (claims.aud !== clientId || typeof claims.sub !== "string" || !claims.sub || /^opr_/i.test(claims.sub) ||
    claims.userType !== undefined && claims.userType !== "tenant_user" || claims.realm !== undefined && claims.realm !== "tenant" ||
    ["act", "mode"].some(key => claims[key] !== undefined) || !Number.isSafeInteger(claims.exp) || Number(claims.exp) <= Date.now() / 1000) throw new CustomerProtocolError("invalid_response");
}
export function validateWorkforceClaims(claims: JWTPayload, clientId: string): void {
  if (typeof claims.sub !== "string" || !/^opr_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(claims.sub) || claims.userType !== "operator" ||
    claims.realm !== undefined && claims.realm !== "workforce" || claims.aud !== clientId ||
    typeof claims.scope !== "string" || !claims.scope.split(" ").includes("openid") || !Array.isArray(claims.roles) || claims.roles.some(r => typeof r !== "string") ||
    typeof claims.sid !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(claims.sid) || typeof claims.jti !== "string" || !claims.jti ||
    !Number.isSafeInteger(claims.exp) || Number(claims.exp) <= Date.now() / 1000 ||
    ["active_org", "active_workspace", "org_id", "workspace_id", "tenant_id", "act", "mode"].some(k => claims[k] !== undefined)) throw new CustomerProtocolError("invalid_response");
}
function safeUrl(raw: string, issuer: string): string {
  let url: URL;
  try { url = new URL(raw); } catch { throw new CustomerProtocolError("invalid_response"); }
  if (url.origin !== new URL(issuer).origin || url.username || url.password || url.hash) throw new CustomerProtocolError("invalid_response");
  return url.href;
}
export function basicClientAuthorization(clientId: string, credential: string): string {
  if (!clientId || !credential) throw new CustomerProtocolError("unavailable");
  return "Basic " + Buffer.from(`${encodeURIComponent(clientId)}:${encodeURIComponent(credential)}`).toString("base64");
}
/** @deprecated Identity-bearing compatibility assembly. Prefer createBoundOidcClient. */
export function createOidcClient(config: OidcClientConfig, authorization: () => Promise<string>, network?: OidcNetworkBinding) {
  return createOidcOperations(config, authorization, network);
}
/** Single protocol implementation used by both compatibility and operation-scoped entry points. */
function createOidcOperations(config: OidcClientConfig, authorization: () => Promise<string>, network?: OidcNetworkBinding) {
  const cfg = Object.freeze({ ...config });
  if (cfg.plane !== undefined && cfg.plane !== "customer" && cfg.plane !== "workforce") throw new CustomerProtocolError("invalid_input");
  let trustedIssuer: URL, redirect: URL;
  try { trustedIssuer = new URL(cfg.issuer); redirect = new URL(cfg.redirectUri); } catch { throw new CustomerProtocolError("invalid_input"); }
  if (trustedIssuer.origin !== cfg.issuer || trustedIssuer.username || trustedIssuer.password || !cfg.clientId || !cfg.productCode ||
    trustedIssuer.protocol !== "https:" && !(trustedIssuer.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(trustedIssuer.hostname)) ||
    redirect.username || redirect.password || redirect.hash) throw new CustomerProtocolError("invalid_input");
  let metadata: Promise<Record<string, unknown>> | undefined;
  let metadataRefreshAt = Infinity;
  let resolver: JWTVerifyGetKey | undefined;
  const send = (url: string, init: RequestInit) => network ? network.request(url, init) : fetch(url, { ...init, credentials: "omit", redirect: "error" });
  async function discovery(): Promise<Record<string, unknown>> {
    if (Date.now() >= metadataRefreshAt) metadata = undefined;
    if (!metadata) {
      metadataRefreshAt = Infinity;
      metadata = (async () => {
        try {
          const response = await send(cfg.issuer + "/.well-known/openid-configuration", { ...noStore, redirect: "error", signal: AbortSignal.timeout(5000) });
          if (!response.ok) throw new Error();
          const raw = await readJson(response);
          if (raw.issuer !== cfg.issuer || !Array.isArray(raw.id_token_signing_alg_values_supported) || !raw.id_token_signing_alg_values_supported.includes("RS256")) throw new CustomerProtocolError("invalid_response");
          for (const field of ["authorization_endpoint", "token_endpoint", "jwks_uri", "userinfo_endpoint", "end_session_endpoint"]) {
            if (typeof raw[field] !== "string") throw new CustomerProtocolError("invalid_response");
            safeUrl(raw[field], cfg.issuer);
          }
          // Old issuers can advertise the preparation endpoint after a rolling upgrade.
          if (raw.vxture_login_start_endpoint === undefined) metadataRefreshAt = Date.now() + 60_000;
          return Object.freeze(raw);
        } catch (error) { metadata = undefined; throw error instanceof CustomerProtocolError ? error : new CustomerProtocolError("unavailable"); }
      })();
    }
    return metadata;
  }
  async function readJson(response: Response): Promise<Record<string, unknown>> {
    const reader = response.body?.getReader(); if (!reader) throw new CustomerProtocolError("invalid_response");
    let text = "", bytes = 0; const decoder = new TextDecoder();
    try { while (true) { const result = await reader.read(); if (result.done) break; bytes += result.value.byteLength;
      if (bytes > 65536) throw new CustomerProtocolError("invalid_response"); text += decoder.decode(result.value, { stream: true }); }
      text += decoder.decode();
    } finally { await reader.cancel().catch(() => {}); }
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { throw new CustomerProtocolError("invalid_response"); }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new CustomerProtocolError("invalid_response");
    return raw as Record<string, unknown>;
  }
  async function authorizeUrl(input: OidcAuthorizeInput): Promise<URL> {
    if (![input.state, input.nonce, input.challenge].every(v => /^[A-Za-z0-9_-]{43}$/.test(v)) ||
      input.prompt !== undefined && !["none", "login"].includes(input.prompt)) throw new CustomerProtocolError("invalid_input");
    const scope = input.scopeHint;
    if (scope && (cfg.plane === "workforce" || input.prompt !== "none" || !isCustomerScopeId(scope.organizationId) || !isCustomerScopeId(scope.workspaceId))) throw new CustomerProtocolError("invalid_input");
    const info = await discovery();
    const url = new URL(String(info.authorization_endpoint));
    url.search = new URLSearchParams({ client_id: cfg.clientId, response_type: "code", redirect_uri: cfg.redirectUri,
      scope: cfg.plane === "workforce" && !cfg.requestWorkforcePhone ? "openid profile email" : "openid profile email phone", state: input.state, nonce: input.nonce,
      code_challenge: input.challenge, code_challenge_method: "S256", ...(input.prompt ? { prompt: input.prompt } : {}),
      ...(scope ? { tenant_hint: scope.organizationId, workspace_hint: scope.workspaceId } : {}) }).toString();
    return url;
  }
  async function verify(token: string, audience = cfg.clientId): Promise<JWTPayload> {
    if (typeof token !== "string" || token.length > 32768 || token.split(".").length !== 3) throw new CustomerProtocolError("invalid_response");
    try {
      const info = await discovery();
      resolver ??= network ? network.keys(String(info.jwks_uri)) : createRemoteJWKSet(new URL(String(info.jwks_uri)), { timeoutDuration: 5000, cooldownDuration: 0, cacheMaxAge: 600000 });
      const { payload } = await jwtVerify(token, resolver, { issuer: cfg.issuer, audience, algorithms: ["RS256"], requiredClaims: ["exp"], clockTolerance: 60 });
      return Object.freeze(payload);
    } catch (error) {
      if (error instanceof CustomerProtocolError) throw error;
      if (error instanceof errors.JOSEError && ["ERR_JWT_EXPIRED", "ERR_JWT_INVALID", "ERR_JWT_CLAIM_VALIDATION_FAILED", "ERR_JWS_INVALID",
        "ERR_JWS_SIGNATURE_VERIFICATION_FAILED", "ERR_JOSE_ALG_NOT_ALLOWED"].includes(error.code)) throw new CustomerProtocolError("invalid_response");
      throw new CustomerProtocolError("unavailable");
    }
  }
  async function post(body: URLSearchParams): Promise<Record<string, unknown>> {
    try {
      const info = await discovery();
      const auth = await authorization();
      if (typeof auth !== "string" || !/^Basic [A-Za-z0-9+/]+=*$/.test(auth)) throw new CustomerProtocolError("unavailable");
      const response = await send(String(info.token_endpoint), { method: "POST", headers: { authorization: auth, "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
        body, ...noStore, redirect: "error", signal: AbortSignal.timeout(5000) });
      let raw: Record<string, unknown>;
      try { raw = await readJson(response); } catch { throw new CustomerProtocolError(response.ok ? "invalid_response" : "unavailable"); }
      if (!response.ok) {
        const code = raw?.error ?? raw?.message;
        throw new CustomerProtocolError(response.status === 400 && code === "invalid_grant" ? "invalid_grant" : response.status === 429 || response.status >= 500 ? "unavailable" : "invalid_response");
      }
      if (!raw || Array.isArray(raw) || typeof raw.access_token !== "string" || !raw.access_token || raw.token_type !== "Bearer") throw new CustomerProtocolError("invalid_response");
      return raw;
    } catch (error) { throw error instanceof CustomerProtocolError ? new CustomerProtocolError(error.code) : new CustomerProtocolError("unavailable"); }
  }
  async function tokens(raw: Record<string, unknown>, previous?: ServerSession, nonce?: string): Promise<ServerSession> {
    const accessToken = String(raw.access_token), idToken = raw.id_token === undefined ? previous?.idToken : raw.id_token;
    if (typeof idToken !== "string" || typeof raw.refresh_token !== "undefined" && (typeof raw.refresh_token !== "string" || !raw.refresh_token)) throw new CustomerProtocolError("invalid_response");
    const access = await verify(accessToken);
    if (cfg.plane === "workforce") validateWorkforceClaims(access, cfg.clientId);
    else validateCustomerClaims(access, cfg.clientId);
    // The old ID token is not revalidated after expiry on refresh; it is only a stored hint.
    const id = previous && raw.id_token === undefined ? null : await verify(idToken);
    const subject = previous?.subject ?? id?.sub;
    const sid = previous?.sid ?? id?.sid;
    if (typeof subject !== "string" || !subject || typeof sid !== "string" || !sid || sid.length > 512 || access.sub !== subject ||
      (id && (id.sub !== subject || id.sid !== sid || id.aud !== cfg.clientId)) || (nonce !== undefined && id?.nonce !== nonce) ||
      (access.sid !== undefined && access.sid !== sid) || (cfg.plane !== "workforce" && access.realm !== undefined && access.realm !== "tenant") || typeof access.exp !== "number" || access.exp <= Date.now() / 1000) throw new CustomerProtocolError("invalid_response");
    return Object.freeze({ subject, accessToken, idToken, refreshToken: raw.refresh_token as string | undefined ?? previous?.refreshToken ?? null, accessExpiresAt: access.exp, sid });
  }
  /** Request-driven revocation check. Passive framework reads never claim user activity. */
  async function centralStatus(session: ServerSession) {
      if (typeof session.sid !== "string" || !session.sid || session.sid.length > 512) throw new CustomerProtocolError("invalid_input");
      const auth = await authorization();
      if (typeof auth !== "string" || !/^Basic [A-Za-z0-9+/]+=*$/.test(auth)) throw new CustomerProtocolError("unavailable");
      const response = await send(cfg.issuer + "/oidc/session/status", { method: "POST", headers: { authorization: auth, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ sid: session.sid, active: false }), ...noStore, redirect: "error", signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw new CustomerProtocolError("unavailable");
      const value = await readJson(response);
      if (value.valid === false) return Object.freeze({ valid: false, nextCheckAt: 0 });
      if (value.valid !== true || !Number.isSafeInteger(value.next_check_at) || Number(value.next_check_at) <= Date.now() / 1000) throw new CustomerProtocolError("invalid_response");
      return Object.freeze({ valid: true, nextCheckAt: Number(value.next_check_at) });
  }
  async function exchangeResource(request: OboRequest, audience: string): Promise<VerifiedResourceTicket> {
    request = Object.freeze({ subject: request?.subject, subjectToken: request?.subjectToken, organizationId: request?.organizationId, workspaceId: request?.workspaceId });
    if (cfg.plane === "workforce" || !/^[a-z][a-z0-9_-]{0,63}$/.test(audience) || !request || [request.subject, request.subjectToken, request.organizationId, request.workspaceId].some(value => typeof value !== "string" || !value || value.length > 32768)) throw new CustomerProtocolError("invalid_input");
    const scope = "tool:" + audience;
    const raw = await post(new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:token-exchange", audience, scope,
      subject_token: request.subjectToken, subject_token_type: "urn:ietf:params:oauth:token-type:access_token" }));
    const claims = await verify(String(raw.access_token), audience), actor = claims.act as Record<string, unknown> | undefined;
    if (claims.aud !== audience || actor?.sub !== cfg.productCode || claims.mode !== "obo" || claims.scope !== scope || claims.sub !== request.subject || claims.org_id !== request.organizationId || claims.workspace_id !== request.workspaceId || !Number.isSafeInteger(claims.exp) || Number(claims.exp) <= Date.now()/1000 || Number(claims.exp) > Date.now()/1000+360) throw new CustomerProtocolError("invalid_response");
    return Object.freeze({ token: String(raw.access_token), expiresAt: Number(claims.exp), audience, product: cfg.productCode, mode: "obo", scope,
      subject: request.subject, organizationId: request.organizationId, workspaceId: request.workspaceId });
  }
  return Object.freeze({
    exchangeResource,
    discovery, verify, centralStatus,
    central: async (session: ServerSession) => (await centralStatus(session)).valid,
    async customerScopeChoices(token: string): Promise<readonly CustomerScopeChoice[]> {
      if (cfg.plane === "workforce") throw new CustomerProtocolError("invalid_input");
      const endpoint = new URL(cfg.issuer + "/oidc/tenant-context/options");
      endpoint.searchParams.set("limit", "100");
      const signal = AbortSignal.timeout(8000);
      const choices: CustomerScopeChoice[] = [];
      const cursors = new Set<string>(), keys = new Set<string>();
      for (let page = 0; page < 20; page++) {
        const response = await send(endpoint.href, {
          headers: { authorization: "Bearer " + token, accept: "application/json" }, ...noStore, redirect: "error", signal,
        });
        if (!response.ok) throw new CustomerProtocolError("unavailable");
        const result = await readJson(response);
        if (result.authorization !== "membership_only" || !Array.isArray(result.items) || result.items.length > 100) throw new CustomerProtocolError("invalid_response");
        for (const item of result.items) {
          const org = item?.tenant_id, workspace = item?.workspace?.id, kind = item?.type;
          if (!isCustomerScopeId(org) || !isCustomerScopeId(workspace) || !["organization", "personal"].includes(kind)) throw new CustomerProtocolError("invalid_response");
          const key = org + ":" + workspace;
          if (keys.has(key)) throw new CustomerProtocolError("invalid_response");
          keys.add(key);
          const label = (raw: unknown) => typeof raw === "string" ? raw.replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, 256) : "";
          const organizationName = label(item.name);
          const organizationShortName = label(item.display_name);
          const workspaceName = label(item.workspace.name);
          if (!organizationName || !workspaceName) throw new CustomerProtocolError("invalid_response");
          choices.push({ organizationId: org, workspaceId: workspace, organizationName, organizationShortName, workspaceName, kind,
            ...(item.is_default === true && item.workspace.is_default === true ? { isDefault: true } : {}) });
        }
        if (result.nextCursor === null) return choices;
        if (typeof result.nextCursor !== "string" || !result.nextCursor || result.nextCursor.length > 512 || cursors.has(result.nextCursor)) throw new CustomerProtocolError("invalid_response");
        cursors.add(result.nextCursor);
        endpoint.searchParams.set("cursor", result.nextCursor);
      }
      throw new CustomerProtocolError("unavailable");
    },
    async authorize(input: OidcAuthorizeInput) {
      return (await authorizeUrl(input)).href;
    },
    async startAuthorization(input: OidcAuthorizeInput): Promise<OidcAuthorizationStart> {
      const url = await authorizeUrl(input);
      const endpoint = (await discovery()).vxture_login_start_endpoint;
      if (input.prompt === "none" || endpoint === undefined)
        return { authorizationUrl: url.href, callbackTtlSeconds: LEGACY_CALLBACK_TTL_SECONDS };
      try {
        if (typeof endpoint !== "string") throw new CustomerProtocolError("invalid_response");
        const target = safeUrl(endpoint, cfg.issuer);
        const auth = await authorization();
        if (typeof auth !== "string" || !/^Basic [A-Za-z0-9+/]+=*$/.test(auth))
          throw new CustomerProtocolError("unavailable");
        const response = await send(target, {
          method: "POST",
          headers: { authorization: auth, "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
          body: url.searchParams.toString(),
          ...noStore, redirect: "error", signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) throw new CustomerProtocolError("unavailable");
        const result = await readJson(response);
        const ttl = result.callback_ttl_seconds;
        if (typeof result.authorization_url !== "string" || typeof ttl !== "number" ||
          !Number.isSafeInteger(ttl) || ttl <= 0) throw new CustomerProtocolError("invalid_response");
        const location = new URL(safeUrl(result.authorization_url, cfg.issuer));
        if (location.pathname !== url.pathname || location.searchParams.get("client_id") !== cfg.clientId ||
          !location.searchParams.get("request_id") || [...location.searchParams.keys()].some(key =>
            !["client_id", "request_id"].includes(key) || location.searchParams.getAll(key).length !== 1))
          throw new CustomerProtocolError("invalid_response");
        return { authorizationUrl: location.href, callbackTtlSeconds: ttl };
      } catch (error) {
        throw error instanceof CustomerProtocolError ? error : new CustomerProtocolError("unavailable");
      }
    },
    async logout(state: string, postLogoutRedirectUri: string) {
      const target = new URL(postLogoutRedirectUri);
      if (!/^[A-Za-z0-9_-]{43}$/.test(state) || target.origin !== redirect.origin || target.username || target.password || target.hash) throw new CustomerProtocolError("invalid_input");
      const info = await discovery(), url = new URL(String(info.end_session_endpoint));
      url.search = new URLSearchParams({ client_id: cfg.clientId, post_logout_redirect_uri: target.href, state }).toString();
      return url.href;
    },
    async claims(claims: JWTPayload, purpose: "session" | "logout") {
      if (claims.aud !== cfg.clientId) return false;
      if (purpose === "session" && cfg.plane === "workforce") validateWorkforceClaims(claims, cfg.clientId);
      if (purpose === "session" && cfg.plane !== "workforce") validateCustomerClaims(claims, cfg.clientId);
      return true;
    },
    async exchangeService(workspaceId: string | null, purpose: "workspace" | "provisioning-read", audience: "vxture" | "atlas" | "runos" = "vxture") {
      if(cfg.plane==='workforce'||!['vxture','atlas','runos'].includes(audience)||purpose==='provisioning-read'&&audience!=='vxture'||!['workspace','provisioning-read'].includes(purpose)||purpose==='workspace'&&(typeof workspaceId!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(workspaceId))||purpose==='provisioning-read'&&workspaceId!==null)throw new CustomerProtocolError('invalid_input');
      const scope=purpose==='workspace'?'tool:'+audience:'provisioning:read';
      const raw=await post(new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:token-exchange',audience,scope,...(workspaceId===null?{}:{workspace_id:workspaceId})}));
      const claims=await verify(String(raw.access_token),audience),actor=claims.act as Record<string,unknown>|undefined;
      if(claims.aud!==audience||actor?.sub!==cfg.productCode||claims.mode!=='service'||claims.scope!==scope||claims.sub!==undefined||['delegated','realm','userType','active_org','active_workspace'].some(key=>claims[key]!==undefined)||!Number.isSafeInteger(claims.iat)||!Number.isSafeInteger(claims.exp)||Number(claims.iat)>Date.now()/1000+30||Number(claims.exp)<=Date.now()/1000||Number(claims.exp)<=Number(claims.iat)||Number(claims.exp)-Number(claims.iat)>300||purpose==='workspace'&&claims.workspace_id!==workspaceId||purpose==='provisioning-read'&&[claims.workspace_id,claims.org_id,claims.tenant_id].some(v=>v!==undefined))throw new CustomerProtocolError('invalid_response');
      return Object.freeze({token:String(raw.access_token),expiresAt:claims.exp as number});
    },
    async exchangeCode(code: string, verifier: string, nonce: string): Promise<ServerSession> {
      return tokens(await post(new URLSearchParams({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: cfg.redirectUri })), undefined, nonce);
    },
    async refresh(previous: ServerSession): Promise<ServerSession> {
      if (!previous.refreshToken) throw new CustomerProtocolError("invalid_grant");
      return tokens(await post(new URLSearchParams({ grant_type: "refresh_token", refresh_token: previous.refreshToken })), previous);
    },
    async exchangeObo(request: OboRequest): Promise<VerifiedTicket> {
      const value = await exchangeResource(request, "vxture");
      return Object.freeze({ ...value, scope: "tool:vxture" as const });
    },
    async profile(accessToken: string, subject: string): Promise<Record<string, unknown> | null> {
      try {
        const info = await discovery();
        const response = await send(String(info.userinfo_endpoint), { headers: { authorization: `Bearer ${accessToken}` }, ...noStore, redirect: "error", signal: AbortSignal.timeout(2000) });
        const body = await readJson(response);
        return response.ok && body?.sub === subject ? body : null;
      } catch { return null; }
    },
  });
}

/** Host resolves a registration only for the duration of one operation. Never return raw secret material. */
export interface OidcRegistrationHost {
  binding(): Promise<{
    readonly namespace: string;
    readonly registration: OidcClientConfig;
    readonly postLogoutRedirectUri: string;
    readonly authorization: () => Promise<string>;
    readonly network?: OidcNetworkBinding;
  }>;
  /** Must check the same immutable registration/credential generation, including plane and deployment. */
  current(namespace: string): Promise<boolean>;
}
/** Preferred OIDC facade. Captures only an opaque generation and host methods, not registration or keys.
 * Discovery/JWKS state is operation-scoped; hosts may cache keys in their pinned network adapter.
 */
export function createBoundOidcClient(namespace: string, plane: "customer" | "workforce", host: OidcRegistrationHost) {
  if (!/^[a-f0-9]{64}$/.test(namespace) || !["customer", "workforce"].includes(plane)) throw new CustomerProtocolError("invalid_input");
  const binding = host.binding.bind(host), current = host.current.bind(host);
  const centralChecks = new Map<string, number>();
  const centralPending = new Map<string, Promise<boolean>>();
  let disposed = false;
  const check = async (signal: AbortSignal) => {
    if (disposed) throw new CustomerProtocolError("disposed");
    if (await withinPlatformSignal(() => current(namespace), signal) !== true) throw new CustomerProtocolError("unavailable");
    if (disposed) throw new CustomerProtocolError("disposed");
  };
  async function use<T>(run: (client: ReturnType<typeof createOidcOperations>, logout: string) => Promise<T>): Promise<T> {
    const signal = AbortSignal.timeout(15000);
    try {
      await check(signal);
      const value = await withinPlatformSignal(binding, signal);
      if (value.namespace !== namespace || (value.registration.plane ?? "customer") !== plane) throw new CustomerProtocolError("unavailable");
      const authorization = value.authorization.bind(value);
      const client = createOidcOperations(value.registration, async () => { await check(signal); return withinPlatformSignal(authorization, signal); }, value.network);
      await check(signal);
      const result = await withinPlatformSignal(() => run(client, value.postLogoutRedirectUri), signal);
      await check(signal); return result;
    } catch (error) { throw new CustomerProtocolError(error instanceof CustomerProtocolError ? error.code : "unavailable"); }
  }
  return Object.freeze({
    verify: (token: string, audience?: string) => use(client => client.verify(token, audience)),
    exchangeCode: (code: string, verifier: string, nonce: string) => use(client => client.exchangeCode(code, verifier, nonce)),
    refresh: (previous: ServerSession) => use(client => client.refresh(previous)),
    exchangeObo: (request: OboRequest) => use(client => client.exchangeObo(request)),
    exchangeResource: (request: OboRequest, audience: string) => use(client => client.exchangeResource(request, audience)),
    exchangeService: (workspace: string | null, purpose: "workspace" | "provisioning-read", audience: "vxture" | "atlas" | "runos" = "vxture") => use(client => client.exchangeService(workspace, purpose, audience)),
    profile: (token: string, subject: string) => use(client => client.profile(token, subject)),
    async central(session: ServerSession): Promise<boolean> {
      if (!session.sid || !session.accessToken) throw new CustomerProtocolError("invalid_input");
      session = Object.freeze({ ...session });
      // Hashed session+token key, bounded cache, no background polling or activity extension.
      const key = createHash("sha256").update(JSON.stringify([session.sid, session.accessToken])).digest("hex");
      const signal = AbortSignal.timeout(15000);
      await check(signal);
      if ((centralChecks.get(key) ?? 0) > Date.now() / 1000) { await check(signal); return true; }
      centralChecks.delete(key);
      let pending = centralPending.get(key);
      if (!pending) {
        if (centralPending.size >= 1024) throw new CustomerProtocolError("unavailable");
        pending = use(async client => {
          const value = await client.centralStatus(session);
          await check(signal);
          if (value.valid) {
            if (centralChecks.size >= 1024) centralChecks.delete(centralChecks.keys().next().value!);
            // Never defer local rechecking beyond access-token expiry or one minute.
            centralChecks.set(key, Math.min(value.nextCheckAt, session.accessExpiresAt, Date.now() / 1000 + 60));
          }
          return value.valid;
        }).catch(error => { centralChecks.delete(key); throw error; }).finally(() => centralPending.delete(key));
        centralPending.set(key, pending);
      }
      const value = await withinPlatformSignal(() => pending!, signal);
      await check(signal); return value;
    },
    customerScopeChoices: (token: string) => use(client => client.customerScopeChoices(token)),
    authorize: (input: Parameters<ReturnType<typeof createOidcOperations>["authorize"]>[0]) => use(client => client.authorize(input)),
    startAuthorization: (input: OidcAuthorizeInput) => use(client => client.startAuthorization(input)),
    logout: (state: string) => use((client, uri) => client.logout(state, uri)),
    claims: (claims: JWTPayload, purpose: "session" | "logout") => use(client => client.claims(claims, purpose)),
    dispose() { disposed = true; centralChecks.clear(); centralPending.clear(); },
  });
}
