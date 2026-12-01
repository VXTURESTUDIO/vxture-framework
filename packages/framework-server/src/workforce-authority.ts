import { CustomerProtocolError, type ServerSession } from "./customer.js";
export class WorkforceError extends Error {
  readonly code: "denied" | "conflict" | "unavailable" | "invalid_response";
  constructor(code: WorkforceError["code"]) {
    const safe = ["denied", "conflict", "unavailable", "invalid_response"].includes(code) ? code : "unavailable";
    super(`Workforce: ${safe}`); this.code = safe as WorkforceError["code"];
  }
}
export interface WorkforceAssociation { readonly productId: string; readonly subject: string; readonly authorized: boolean; readonly role: "owner" | "member" | null; readonly revision: string; readonly ownerMissing: boolean }
export interface WorkforceMember { readonly subject: string; readonly displayName: string | null; readonly role: "owner" | "member"; readonly effective: boolean }
export interface WorkforceAudit { readonly plane: "workforce"; readonly productId: string; readonly subject: string; readonly action: string; readonly resource: string | null; readonly result: "allowed" | "denied"; readonly revision: string }
export interface WorkforcePolicy {
  /** Product-owned local permission directory. Central association alone never authorizes business actions. */
  readonly permits: (association: WorkforceAssociation, action: string, resource: string | null) => Promise<boolean>;
  readonly audit: (event: WorkforceAudit) => Promise<void>;
}
const operator = (value: unknown): value is string => typeof value === "string" && /^opr_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
function record(raw: unknown): Record<string, unknown> { if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new WorkforceError("invalid_response"); return raw as Record<string, unknown>; }
function revision(raw: unknown): string { if (typeof raw !== "string" || !/^(0|[1-9][0-9]{0,18})$/.test(raw) || BigInt(raw) > 9223372036854775807n) throw new WorkforceError("invalid_response"); return raw; }
export function parseWorkforceAssociation(raw: unknown, productId: string, subject: string): WorkforceAssociation {
  const p = record(raw), version = revision(p.revision);
  if (p.product_id !== productId || p.subject !== subject || !operator(subject) || typeof p.authorized !== "boolean" || typeof p.owner_missing !== "boolean" ||
    (p.authorized ? p.owner_missing || !["owner", "member"].includes(String(p.role)) : p.role !== null)) throw new WorkforceError("invalid_response");
  return Object.freeze({ productId, subject, authorized: p.authorized, role: p.role as WorkforceAssociation["role"], revision: version, ownerMissing: p.owner_missing });
}
export function createWorkforceAuthority(issuer: string, clientId: string, productId: string, authorization: () => Promise<string>) {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(productId)) throw new CustomerProtocolError("invalid_input");
  async function post(path: string, fields: Record<string, unknown>): Promise<Record<string, unknown>> {
    try {
      const auth = await authorization(); if (!/^Basic [A-Za-z0-9+/]+=*$/.test(auth)) throw new WorkforceError("unavailable");
      const response = await fetch(new URL(path, issuer), { method: "POST", headers: { authorization: auth, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(fields), redirect: "error", ...{ cache: "no-store" as const }, signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new WorkforceError(response.status === 403 ? "denied" : response.status === 409 ? "conflict" : "unavailable");
      const reader = response.body?.getReader(); if (!reader) throw new WorkforceError("invalid_response");
      let raw = "", size = 0; const decoder = new TextDecoder();
      try { while (true) { const next = await reader.read(); if (next.done) break; size += next.value.byteLength;
        if (size > 131072) throw new WorkforceError("invalid_response"); raw += decoder.decode(next.value, { stream: true }); } raw += decoder.decode(); }
      finally { await reader.cancel().catch(() => {}); }
      return record(JSON.parse(raw));
    } catch (error) { throw error instanceof WorkforceError ? new WorkforceError(error.code) : new WorkforceError("unavailable"); }
  }
  async function access(session: ServerSession) {
    return parseWorkforceAssociation(await post("/oidc/operations/access", { subject_token: session.accessToken }), productId, session.subject);
  }
  return Object.freeze({
    async central(session: ServerSession): Promise<boolean> {
      const body = await post("/oidc/session/status", { sid: session.sid, active: false });
      if (body.valid === false) return false;
      if (body.valid !== true || !Number.isSafeInteger(body.next_check_at) || Number(body.next_check_at) <= Date.now() / 1000) throw new WorkforceError("invalid_response");
      return true;
    }, access,
    context(session: ServerSession) { return post("/oidc/operations/context", {subject_token:session.accessToken}); },
    history(session: ServerSession, kind: "usage" | "costs", query: import("@vxturestudio/product-framework/resources").HistoryQuery) {
      if(kind!=="usage"&&kind!=="costs")throw new WorkforceError("denied");
      return post("/oidc/operations/"+kind+"/query", {...query,subject_token:session.accessToken});
    },
    async members(session: ServerSession) {
      const before = await access(session); if (!before.authorized || before.role !== "owner") throw new WorkforceError("denied");
      const items: WorkforceMember[] = [], subjects = new Set<string>(), cursors = new Set<string>(); let cursor: string | null = null;
      for (let page = 0; page < 100; page++) {
        const p = await post("/oidc/operations/members", { subject_token: session.accessToken, limit: 100, ...(cursor === null ? {} : { cursor }) });
        if (p.product_id !== productId || revision(p.revision) !== before.revision) throw new WorkforceError("conflict");
        if (p.enabled !== true || p.owner_missing !== false || !Number.isSafeInteger(p.owner_count) || Number(p.owner_count) < 1 || p.recommended_owner_count !== 2 ||
          !Array.isArray(p.items) || p.items.length > 100 || !(p.nextCursor === null || typeof p.nextCursor === "string" && p.nextCursor.length > 0 && p.nextCursor.length <= 512)) throw new WorkforceError("invalid_response");
        for (const raw of p.items) { const m = record(raw);
          if (!operator(m.subject) || subjects.has(m.subject) || !["owner", "member"].includes(String(m.role)) || typeof m.effective !== "boolean" ||
            !(m.display_name === null || typeof m.display_name === "string" && m.display_name.length <= 255)) throw new WorkforceError("invalid_response");
          subjects.add(m.subject); items.push(Object.freeze({ subject: m.subject, role: m.role as "owner" | "member", effective: m.effective, displayName: m.display_name as string | null }));
        }
        if (p.nextCursor === null) {
          const after = await access(session);
          if (!after.authorized || after.role !== "owner" || after.revision !== before.revision) throw new WorkforceError("conflict");
          if (!items.some(m => m.subject === session.subject && m.role === "owner" && m.effective)) throw new WorkforceError("invalid_response");
          return Object.freeze({ revision: before.revision, items: Object.freeze(items) });
        }
        if (cursors.has(p.nextCursor)) throw new WorkforceError("invalid_response"); cursors.add(p.nextCursor); cursor = p.nextCursor;
      }
      throw new WorkforceError("invalid_response");
    },
  });
}
