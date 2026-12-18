import { randomBytes } from "node:crypto";
import { createAccessResolver } from "@vxturestudio/app-framework-server";
import type { AccessFacts, Plane } from "@vxturestudio/app-framework/contracts";

// Development-only sessions hold no account, platform token or product authority.
const sampleStore = Symbol.for("vxture.framework.showcase.entry-sessions");
type SampleSessions = Map<string, { readonly plane: Plane; readonly expiresAt: number }>;
// Keep ephemeral fixture state across Next's development module reloads. Never
// reuse this store for platform/account sessions or product authorization.
const sampleGlobal = globalThis as typeof globalThis & { [sampleStore]?: SampleSessions };
const sessions = sampleGlobal[sampleStore] ??= new Map();
const cookieName = (plane: Plane) => "vxf_showcase_" + plane;
const devOrigins = new Set(["http://127.0.0.1:4117", "http://localhost:4117"]);
export async function showcaseEntry(request: Request, plane: Plane): Promise<Response> {
  const url = new URL(request.url);
  // Next normalizes its internal URL to localhost. Use the actual, allowlisted
  // Host for browser-origin matching; forwarded headers never select authority.
  const browserOrigin = "http://" + (request.headers.get("host") ?? url.host);
  if (process.env.NODE_ENV !== "development" || !devOrigins.has(url.origin) || !devOrigins.has(browserOrigin) || url.search) return new Response(null, { status: 404 });
  const headers = { "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-framework-sample": "entry-only-no-platform-authority" };
  const readCookie = () => {
    const rows = (request.headers.get("cookie") ?? "").split(";").map(v => v.trim()).filter(v => v.startsWith(cookieName(plane) + "="));
    return rows.length === 1 ? rows[0]!.slice(cookieName(plane).length + 1) : "";
  };
  const now = Date.now();
  for (const [key, value] of sessions) if (value.expiresAt <= now) sessions.delete(key);
  if (request.method === "POST") {
    if (request.headers.get("origin") !== browserOrigin || request.headers.get("content-type")?.split(";")[0] !== "application/json" || ![null, "same-origin", "none"].includes(request.headers.get("sec-fetch-site"))) return new Response(null, { status: 403, headers });
    const text = await request.text();
    if (text.length > 128) return new Response(null, { status: 400, headers });
    let action: unknown;
    try { const body = JSON.parse(text); if (Object.keys(body).join() !== "action") throw Error(); action = body.action; } catch { return new Response(null, { status: 400, headers }); }
    if (action !== "sign-in" && action !== "sign-out") return new Response(null, { status: 400, headers });
    const previous = readCookie();
    if (sessions.get(previous)?.plane === plane) sessions.delete(previous);
    if (sessions.size >= 1000) return new Response(null, { status: 503, headers });
    const id = action === "sign-in" ? randomBytes(32).toString("hex") : "";
    if (id) sessions.set(id, { plane, expiresAt: now + 3600000 });
    return Response.json({ sample: true, plane }, { headers: { ...headers, "set-cookie": `${cookieName(plane)}=${id}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${id ? 3600 : 0}` } });
  }
  if (request.method !== "GET") return new Response(null, { status: 405, headers: { ...headers, allow: "GET, POST" } });
  const resolver = createAccessResolver(plane, { async read(): Promise<AccessFacts> {
    const id = readCookie(), active = sessions.get(id);
    const common = { identity: active?.plane === plane && active.expiresAt > now ? { state: "authenticated" as const, plane, scopeKey: "sample_" + id, generation: 1 } : { state: "anonymous" as const }, permission: "allowed" as const, resource: "allowed" as const, constraint: "allowed" as const };
    return plane === "customer" ? { ...common, plane, workspace: "allowed", productAccess: "allowed", entitlement: "allowed" } : { ...common, plane, eligibility: { state: "allowed", revision: "1" } };
  } });
  return Response.json({ decision: await resolver.resolve(), sample: true }, { headers });
}
