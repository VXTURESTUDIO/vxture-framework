import { createServer } from "node:http";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { generateKeyPair, exportJWK, SignJWT, jwtVerify } from "jose";
import { createOfflineIntelligentService } from "./offline-intelligent-service.js";

/** Isolated protocol simulator. Explicit start only; generated identities/keys belong solely to
 * this unpublished fixture, never Framework configuration, production DTOs or evidence.
 */
export async function startOfflineProtocolService() {
  const keys = await generateKeyPair("RS256"), jwk = { ...await exportJWK(keys.publicKey), kid: "offline", alg: "RS256", use: "sig" };
  const product = "offline_fixture", productId = randomUUID(), workspace = randomUUID(), organization = randomUUID(), tenant = randomUUID();
  const customerSubject = "usr_" + randomUUID(), operatorSubject = "opr_" + randomUUID();
  const registrations = new Map(["customer", "workforce"].map(plane => [plane, { plane: plane as "customer" | "workforce", clientId: randomUUID(), secret: randomBytes(32).toString("hex") }]));
  const codes = new Map<string, { plane: string; nonce: string; challenge: string; redirect: string }>();
  const refreshes = new Map<string, { plane: string; sid: string }>(), sessions = new Map<string, boolean>(), sessionPlanes = new Map<string, string>();
  const facts = new Map<string, { input: string; event: string }>();
  const gauges = new Map<string, { value: string; time: string }>(), acknowledgements = new Map<string, string>();
  const state = { outage: false, seats: true, authorized: true, generation: 1, seq: 1, provisioned: true,
    reserveRefused: false, consumeReplyLost: false, ackReplyLost: false };
  const intelligent = createOfflineIntelligentService();
  let origin = "";
  const now = () => Math.floor(Date.now() / 1000);
  const sign = (payload: Record<string, unknown>, audience: string) => new SignJWT(payload).setProtectedHeader({ alg: "RS256", kid: "offline" }).setIssuer(origin).setAudience(audience).setIssuedAt().setExpirationTime(now() + 300).sign(keys.privateKey);
  const registration = (plane: string) => { const value = registrations.get(plane); if (!value) throw Error(); return value; };
  const basic = (plane: string) => { const r = registration(plane); return "Basic " + Buffer.from(r.clientId + ":" + r.secret).toString("base64"); };
  async function tokens(plane: string, sid: string, nonce?: string) {
    const r = registration(plane), subject = plane === "customer" ? customerSubject : operatorSubject;
    const claims = { sub: subject, sid, jti: randomUUID(), scope: "openid profile", ...(plane === "customer" ? { realm: "tenant", active_org: organization, active_workspace: workspace } : { realm: "workforce", userType: "operator", roles: [] }) };
    const refresh = randomUUID(); refreshes.set(refresh, { plane, sid });
    return { token_type: "Bearer", access_token: await sign(claims, r.clientId), id_token: await sign({ sub: subject, sid, ...(nonce ? { nonce } : {}) }, r.clientId), refresh_token: refresh };
  }
  const handler = async (request: Request): Promise<Response> => {
    const url = new URL(request.url), path = url.pathname, json = (value: unknown, status = 200) => Response.json(value, { status, headers: { "cache-control": "no-store", "x-framework-fixture": "offline-only" } });
    if (state.outage) return json({ error: "offline_fixture_outage" }, 503);
    if (path === "/.well-known/openid-configuration") return json({ issuer: origin, authorization_endpoint: origin + "/oidc/authorize", token_endpoint: origin + "/oidc/token", jwks_uri: origin + "/oidc/jwks", userinfo_endpoint: origin + "/oidc/userinfo", end_session_endpoint: origin + "/oidc/end_session", id_token_signing_alg_values_supported: ["RS256"] });
    if (path === "/oidc/jwks") return json({ keys: [jwk] });
    if (path === "/oidc/authorize" && request.method === "GET") {
      const plane = [...registrations].find(([, r]) => r.clientId === url.searchParams.get("client_id"))?.[0];
      const redirect = new URL(url.searchParams.get("redirect_uri") ?? "");
      if (!plane || !["127.0.0.1", "localhost"].includes(redirect.hostname) || redirect.protocol !== "http:" || url.searchParams.get("code_challenge_method") !== "S256") return json({ error: "invalid_request" }, 400);
      const code = randomUUID(); codes.set(code, { plane, nonce: url.searchParams.get("nonce") ?? "", challenge: url.searchParams.get("code_challenge") ?? "", redirect: redirect.href });
      redirect.search = new URLSearchParams({ state: url.searchParams.get("state") ?? "", code }).toString();
      return new Response(null, { status: 303, headers: { location: redirect.href } });
    }
    const plane = [...registrations.keys()].find(p => request.headers.get("authorization") === basic(p));
    if (path === "/oidc/token" && request.method === "POST" && plane) {
      const body = new URLSearchParams(await request.text()), grant = body.get("grant_type");
      if (grant === "authorization_code") {
        const value = codes.get(body.get("code") ?? ""); codes.delete(body.get("code") ?? "");
        if (!value || value.plane !== plane || value.redirect !== body.get("redirect_uri") || value.challenge !== createHash("sha256").update(body.get("code_verifier") ?? "").digest("base64url")) return json({ error: "invalid_grant" }, 400);
        const sid = randomUUID(); sessions.set(sid, true); sessionPlanes.set(sid, plane); return json(await tokens(plane, sid, value.nonce));
      }
      if (grant === "refresh_token") {
        const value = refreshes.get(body.get("refresh_token") ?? ""); refreshes.delete(body.get("refresh_token") ?? "");
        if (!value || value.plane !== plane || sessions.get(value.sid) !== true) return json({ error: "invalid_grant" }, 400);
        return json(await tokens(plane, value.sid));
      }
      if (grant === "urn:ietf:params:oauth:grant-type:token-exchange" && plane === "customer") {
        const subjectToken = body.get("subject_token"), scope = body.get("scope"), audience = body.get("audience") ?? "";
        if (!["vxture", "atlas", "runos", "fixture_provider"].includes(audience) || scope !== "tool:" + audience && !(audience === "vxture" && scope === "provisioning:read")) return json({ error: "invalid_scope" }, 400);
        let claims: Record<string, unknown> = { act: { sub: product }, mode: "service", scope, jti: randomUUID() };
        if (subjectToken) {
          const { payload } = await jwtVerify(subjectToken, keys.publicKey, { issuer: origin, audience: registration("customer").clientId });
          if (sessions.get(String(payload.sid)) !== true || scope !== "tool:" + audience) return json({ error: "invalid_grant" }, 400);
          claims = { ...claims, mode: "obo", sub: payload.sub, org_id: organization, workspace_id: workspace };
        } else if (scope === "tool:vxture") {
          if (body.get("workspace_id") !== workspace) return json({ error: "invalid_grant" }, 400);
          claims.workspace_id = workspace;
        }
        return json({ token_type: "Bearer", access_token: await sign(claims, audience) });
      }
      return json({ error: "unsupported_grant_type" }, 400);
    }
    if (path === "/oidc/session/status" && plane && request.method === "POST") { const body = await request.json(); return json({ valid: sessions.get(body.sid) === true && sessionPlanes.get(body.sid) === plane, next_check_at: now() + 10 }); }
    if (path.startsWith("/oidc/operations/") && plane === "workforce" && request.method === "POST") {
      const body = await request.json(), { payload } = await jwtVerify(String(body.subject_token), keys.publicKey, { issuer: origin, audience: registration("workforce").clientId });
      if (sessions.get(String(payload.sid)) !== true) return json({ error: "revoked" }, 403);
      if (path.endsWith("/access")) return json({ product_id: productId, subject: operatorSubject, authorized: state.authorized, role: state.authorized ? "owner" : null, revision: String(state.generation), owner_missing: false });
      if (path.endsWith("/members")) return json({ product_id: productId, revision: String(state.generation), enabled: true, owner_missing: false, owner_count: 1, recommended_owner_count: 2, items: [{ subject: operatorSubject, display_name: "Offline operator", role: "owner", effective: true }], nextCursor: null });
      if (path.endsWith("/events")) return json({ items: [], nextCursor: null });
      return json({ error: "fixture_operation_not_supported" }, 501);
    }
    if (path === "/oidc/end_session") {
      const selected = [...registrations].find(([, r]) => r.clientId === url.searchParams.get("client_id"))?.[0];
      if (!selected) return json({ error: "invalid_client" }, 400);
      for (const [sid, realm] of sessionPlanes) if (realm === selected) sessions.set(sid, false);
      return json({ fixture: "realm_signed_out", plane: selected });
    }
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
    if (!token) return json({ error: "unauthenticated" }, 401);
    if (path === "/oidc/userinfo") { const { payload } = await jwtVerify(token, keys.publicKey, { issuer: origin }); return json({ sub: payload.sub, name: "Offline fixture member" }); }
    const intelligentAudience = path.startsWith("/v1/mcp") || path === "/.well-known/vxture-tools" ? "runos" : path.startsWith("/v1/") || path === "/.well-known/vxture-contract" ? "atlas" : "vxture";
    const { payload } = await jwtVerify(token, keys.publicKey, { issuer: origin, audience: intelligentAudience });
    if ((payload.act as { sub?: unknown })?.sub !== product) return json({ error: "denied" }, 403);
    if (payload.workspace_id === workspace && payload.scope === "tool:" + intelligentAudience) {
      const response = await intelligent.handle(request, { product, workspace }); if (response) return response;
    }
    if (path === "/platform/provisioning" && payload.mode === "service" && payload.scope === "provisioning:read") return json({ release_channel: "stable", applicable: true, items: [{ workspace_id: workspace, tenant_id: tenant, state: state.provisioned ? "provisioned" : "deprovisioned", seq: state.seq, updated_at: new Date().toISOString() }], nextCursor: null });
    if (payload.workspace_id !== workspace || payload.scope !== "tool:vxture") return json({ error: "denied" }, 403);
    if (path === "/platform/entitlements") {
      if (url.searchParams.get("workspace_id") !== workspace) return json({ error: "scope_mismatch" }, 403);
      const view = { status: "active", tier: "fixture", bundled: false, trial_ends_at: null, current_period_end: null, cancel_at_period_end: false, data_retention_until: null, limits: {}, quota_pools: [{ metric: "fixture.units", limit: 1000, remaining: 1000, priority: 1 }] };
      if (url.searchParams.has("products")) {
        if (url.searchParams.get("products") !== product || url.searchParams.has("product")) return json({ error: "delegation_not_granted" }, 403);
        return json({ workspace_id: workspace, entitlements: { [product]: view } });
      }
      if (url.searchParams.get("product") !== product) return json({ error: "product_mismatch" }, 403);
      return json({ workspace_id: workspace, product, ...view });
    }
    if (path === "/platform/product-access" && payload.mode === "obo" && !url.search) return json({ workspace_id: workspace, org_id: organization, product, subject: payload.sub, allowed: state.seats });
    if (path === "/provisioning/ack" && request.method === "POST") {
      const body = await request.json(); if (body.seq !== state.seq || body.workspace_id !== workspace || body.product !== product || body.release_channel !== "stable" || body.status !== "ready" || !state.provisioned) return json({ error: "conflict" }, 409);
      const key = String(body.seq), replayed = acknowledgements.has(key); if (!replayed) acknowledgements.set(key, new Date().toISOString());
      if (state.ackReplyLost) return json({ error: "fixture_reply_lost_after_commit" }, 503);
      return json({ workspace_id: workspace, product, binding: "bound", release_channel: "stable", seq: state.seq, current_seq: state.seq, replayed, acked_at: acknowledgements.get(key) });
    }
    if (path === "/usage/consume" && request.method === "POST") {
      const body = await request.json(), key = String(body.idempotency_key), input = JSON.stringify([body.metric, body.amount, body.intent]);
      if (body.workspace_id !== workspace || body.product !== product || body.metric !== "fixture.units" || !/^[1-9][0-9]{0,17}$/.test(body.amount) || !["report", "reserve"].includes(body.intent)) return json({ error: "invalid_input" }, 400);
      const previous = facts.get(key); if (previous && previous.input !== input) return json({ error: "conflict" }, 409);
      if (!previous && body.intent === "reserve" && state.reserveRefused) return json({ gated: true, enforcement: "hard", reason: "quota_exhausted", consumed: 0, remaining_total: 0, per_pool_breakdown: [] }, 409);
      if (!previous) facts.set(key, { input, event: randomUUID() });
      if (state.consumeReplyLost) return json({ error: "fixture_reply_lost_after_commit" }, 503);
      return json({ event_id: facts.get(key)!.event, gated: false, replayed: !!previous, consumed: Number(body.amount), remaining_total: 1000, per_pool_breakdown: [] });
    }
    if (path === "/usage/gauge" && request.method === "PUT") {
      const body = await request.json();
      if (body.workspace_id !== workspace || body.product !== product || body.metric !== "fixture.units" || !/^(0|[1-9][0-9]{0,18})$/.test(body.value) || !Number.isFinite(Date.parse(body.observed_at))) return json({ error: "invalid_input" }, 400);
      const previous = gauges.get(body.metric), applied = !previous || Date.parse(body.observed_at) > Date.parse(previous.time);
      if (applied) gauges.set(body.metric, { value: body.value, time: body.observed_at });
      const value = gauges.get(body.metric)!;
      return json({ workspace_id: workspace, product, metric: body.metric, value: value.value, observed_at: value.time, applied });
    }
    return json({ error: "fixture_operation_not_supported" }, 501);
  };
  const server = createServer(async (incoming, outgoing) => {
    try {
      const chunks: Buffer[] = []; let size = 0;
      for await (const chunk of incoming) { const bytes = Buffer.from(chunk); size += bytes.length; if (size > 1048576) throw Error(); chunks.push(bytes); }
      const headers = new Headers(); for (const [name, value] of Object.entries(incoming.headers)) if (value !== undefined) headers.set(name, Array.isArray(value) ? value.join(",") : value);
      const method = incoming.method ?? "GET", response = await handler(new Request(origin + incoming.url, { method, headers, ...(!["GET", "HEAD"].includes(method) ? { body: Buffer.concat(chunks).toString("utf8") } : {}) }));
      outgoing.writeHead(response.status, Object.fromEntries(response.headers)); outgoing.end(Buffer.from(await response.arrayBuffer()));
    } catch { outgoing.writeHead(400, { "content-type": "application/json" }); outgoing.end('{"error":"offline_fixture_rejected"}'); }
  });
  await new Promise<void>((resolve, reject) => { server.once("error", reject); server.listen(0, "127.0.0.1", () => { const address = server.address(); if (!address || typeof address === "string") return reject(Error()); origin = "http://127.0.0.1:" + address.port; resolve(); }); });
  return Object.freeze({ origin, product, productId, workspace, organization, tenant, customerSubject, operatorSubject, state, intelligent,
    registration: (plane: "customer" | "workforce") => ({ ...registration(plane), authorization: () => Promise.resolve(basic(plane)) }),
    revoke: (sid: string) => { sessions.set(sid, false); },
    close: () => new Promise<void>((resolve, reject) => { server.closeAllConnections(); server.close(error => error ? reject(error) : resolve()); }),
  });
}
