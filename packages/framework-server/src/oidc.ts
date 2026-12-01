import { createRemoteJWKSet, jwtVerify, errors, type JWTPayload } from "jose";
import { CustomerProtocolError, type ServerSession, type OboRequest, type VerifiedTicket } from "./customer.js";
const noStore = { cache: "no-store" as const };

export interface OidcClientConfig { readonly issuer: string; readonly clientId: string; readonly productCode: string; readonly redirectUri: string; readonly plane?: "customer" | "workforce" }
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
/** Credentials remain in the product's closure. No environment reads or shared JWKS singleton. */
export function createOidcClient(config: OidcClientConfig, authorization: () => Promise<string>) {
  const cfg = Object.freeze({ ...config });
  let trustedIssuer: URL, redirect: URL;
  try { trustedIssuer = new URL(cfg.issuer); redirect = new URL(cfg.redirectUri); } catch { throw new CustomerProtocolError("invalid_input"); }
  if (trustedIssuer.origin !== cfg.issuer || trustedIssuer.username || trustedIssuer.password || !cfg.clientId || !cfg.productCode ||
    trustedIssuer.protocol !== "https:" && !(trustedIssuer.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(trustedIssuer.hostname)) ||
    redirect.username || redirect.password || redirect.hash) throw new CustomerProtocolError("invalid_input");
  let metadata: Promise<Record<string, unknown>> | undefined;
  let resolver: ReturnType<typeof createRemoteJWKSet> | undefined;
  async function discovery(): Promise<Record<string, unknown>> {
    if (!metadata) metadata = (async () => {
      try {
        const response = await fetch(cfg.issuer + "/.well-known/openid-configuration", { ...noStore, redirect: "error", signal: AbortSignal.timeout(5000) });
        if (!response.ok) throw new Error();
        const raw = await readJson(response);
        if (raw.issuer !== cfg.issuer || !Array.isArray(raw.id_token_signing_alg_values_supported) || !raw.id_token_signing_alg_values_supported.includes("RS256")) throw new CustomerProtocolError("invalid_response");
        for (const field of ["authorization_endpoint", "token_endpoint", "jwks_uri", "userinfo_endpoint", "end_session_endpoint"]) {
          if (typeof raw[field] !== "string") throw new CustomerProtocolError("invalid_response");
          safeUrl(raw[field], cfg.issuer);
        }
        return Object.freeze(raw);
      } catch (error) { metadata = undefined; throw error instanceof CustomerProtocolError ? error : new CustomerProtocolError("unavailable"); }
    })();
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
  async function verify(token: string, audience = cfg.clientId): Promise<JWTPayload> {
    if (typeof token !== "string" || token.length > 32768 || token.split(".").length !== 3) throw new CustomerProtocolError("invalid_response");
    try {
      const info = await discovery();
      resolver ??= createRemoteJWKSet(new URL(String(info.jwks_uri)), { timeoutDuration: 5000, cooldownDuration: 0, cacheMaxAge: 600000 });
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
      const response = await fetch(String(info.token_endpoint), { method: "POST", headers: { authorization: auth, "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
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
    // The old ID token is not revalidated after expiry on refresh; it is only a stored hint.
    const id = previous && raw.id_token === undefined ? null : await verify(idToken);
    const subject = previous?.subject ?? id?.sub;
    const sid = previous?.sid ?? id?.sid;
    if (typeof subject !== "string" || !subject || typeof sid !== "string" || !sid || sid.length > 512 || access.sub !== subject ||
      (id && (id.sub !== subject || id.sid !== sid || id.aud !== cfg.clientId)) || (nonce !== undefined && id?.nonce !== nonce) ||
      (access.sid !== undefined && access.sid !== sid) || (cfg.plane !== "workforce" && access.realm !== undefined && access.realm !== "tenant") || typeof access.exp !== "number" || access.exp <= Date.now() / 1000) throw new CustomerProtocolError("invalid_response");
    return Object.freeze({ subject, accessToken, idToken, refreshToken: raw.refresh_token as string | undefined ?? previous?.refreshToken ?? null, accessExpiresAt: access.exp, sid });
  }
  return Object.freeze({
    discovery, verify,
    async exchangeService(workspaceId: string | null, purpose: "workspace" | "provisioning-read") {
      if(cfg.plane==='workforce'||!['workspace','provisioning-read'].includes(purpose)||purpose==='workspace'&&(typeof workspaceId!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(workspaceId))||purpose==='provisioning-read'&&workspaceId!==null)throw new CustomerProtocolError('invalid_input');
      const scope=purpose==='workspace'?'tool:vxture':'provisioning:read';
      const raw=await post(new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:token-exchange',audience:'vxture',scope,...(workspaceId===null?{}:{workspace_id:workspaceId})}));
      const claims=await verify(String(raw.access_token),'vxture'),actor=claims.act as Record<string,unknown>|undefined;
      if(claims.aud!=='vxture'||actor?.sub!==cfg.productCode||claims.mode!=='service'||claims.scope!==scope||claims.sub!==undefined||!Number.isSafeInteger(claims.exp)||Number(claims.exp)<=Date.now()/1000||purpose==='workspace'&&claims.workspace_id!==workspaceId||purpose==='provisioning-read'&&[claims.workspace_id,claims.org_id,claims.tenant_id].some(v=>v!==undefined))throw new CustomerProtocolError('invalid_response');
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
      const raw = await post(new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:token-exchange", audience: "vxture", scope: "tool:vxture",
        subject_token: request.subjectToken, subject_token_type: "urn:ietf:params:oauth:token-type:access_token" }));
      const claims = await verify(String(raw.access_token), "vxture");
      const actor = claims.act as Record<string, unknown> | undefined;
      if (claims.aud !== "vxture" || actor?.sub !== cfg.productCode || claims.mode !== "obo" || claims.scope !== "tool:vxture" ||
        claims.sub !== request.subject || claims.org_id !== request.organizationId || claims.workspace_id !== request.workspaceId || typeof claims.exp !== "number") throw new CustomerProtocolError("invalid_response");
      return Object.freeze({ token: String(raw.access_token), expiresAt: claims.exp, audience: "vxture", product: cfg.productCode, mode: "obo", scope: "tool:vxture",
        subject: request.subject, organizationId: request.organizationId, workspaceId: request.workspaceId });
    },
    async profile(accessToken: string, subject: string): Promise<Record<string, unknown> | null> {
      try {
        const info = await discovery();
        const response = await fetch(String(info.userinfo_endpoint), { headers: { authorization: `Bearer ${accessToken}` }, ...noStore, redirect: "error", signal: AbortSignal.timeout(2000) });
        const body = await readJson(response);
        return response.ok && body?.sub === subject ? body : null;
      } catch { return null; }
    },
  });
}
