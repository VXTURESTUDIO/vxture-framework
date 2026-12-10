import { WriteError, boundedJson } from "./write-core.js";
import { isRevision, isOperator, type StaffCommand, type MutationPreconditions } from "@vxturestudio/app-framework/mutations";
import { CustomerProtocolError, type ServerSession } from "./customer.js";
import { withinPlatformSignal } from "./platform/transport.js";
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
export interface WorkforceRegistrationHost {
  binding(): Promise<{ readonly namespace: string; readonly issuer: string; readonly clientId: string; readonly productId: string; readonly authorization: () => Promise<string> }>;
  current(namespace: string): Promise<boolean>;
}
/** Same authority protocol, with registration scoped to an operation instead of App configuration. */
export function createBoundWorkforceAuthority(namespace: string, host: WorkforceRegistrationHost) {
  if (!/^[a-f0-9]{64}$/.test(namespace)) throw new CustomerProtocolError("invalid_input");
  const binding = host.binding.bind(host), current = host.current.bind(host);
  let disposed = false;
  const check = async (signal: AbortSignal) => { if (disposed || await withinPlatformSignal(() => current(namespace), signal) !== true || disposed) throw new WorkforceError("unavailable"); };
  async function use<T>(run: (authority: ReturnType<typeof createWorkforceOperations>) => Promise<T>, write = false): Promise<T> {
    const signal = AbortSignal.timeout(120000);
    let started = false;
    try {
      await check(signal); const value = await withinPlatformSignal(binding, signal);
      if (value.namespace !== namespace) throw new WorkforceError("unavailable");
      const authorization = value.authorization.bind(value);
      const authority = createWorkforceOperations(value.issuer, value.clientId, value.productId, async () => { await check(signal); return withinPlatformSignal(authorization, signal); });
      await check(signal); started = true;
      const result = await withinPlatformSignal(() => run(authority), signal);
      try { await check(signal); } catch { if (write) throw new WriteError("unknown_outcome"); throw new WorkforceError("conflict"); }
      return result;
    } catch (error) {
      if (error instanceof WriteError || error instanceof WorkforceError) throw error;
      if (write && started) throw new WriteError("unknown_outcome");
      throw new WorkforceError("unavailable");
    }
  }
  return Object.freeze({
    central: (session: ServerSession) => use(authority => authority.central(session)),
    access: (session: ServerSession) => use(authority => authority.access(session)),
    mutate: (session: ServerSession, command: StaffCommand, conditions: MutationPreconditions) => use(authority => authority.mutate(session, command, conditions), true),
    events: (session: ServerSession, after: string, limit: number) => use(authority => authority.events(session, after, limit)),
    context: (session: ServerSession) => use(authority => authority.context(session)),
    history: (session: ServerSession, kind: "usage" | "costs", query: import("@vxturestudio/app-framework/resources").HistoryQuery) => use(authority => authority.history(session, kind, query)),
    members: (session: ServerSession) => use(authority => authority.members(session)),
    dispose() { disposed = true; },
  });
}
function record(raw: unknown): Record<string, unknown> { if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new WorkforceError("invalid_response"); return raw as Record<string, unknown>; }
function revision(raw: unknown): string { if (typeof raw !== "string" || !/^(0|[1-9][0-9]{0,18})$/.test(raw) || BigInt(raw) > 9223372036854775807n) throw new WorkforceError("invalid_response"); return raw; }
export function parseWorkforceAssociation(raw: unknown, productId: string, subject: string): WorkforceAssociation {
  const p = record(raw), version = revision(p.revision);
  if (p.product_id !== productId || p.subject !== subject || !operator(subject) || typeof p.authorized !== "boolean" || typeof p.owner_missing !== "boolean" ||
    (p.authorized ? p.owner_missing || !["owner", "member"].includes(String(p.role)) : p.role !== null)) throw new WorkforceError("invalid_response");
  return Object.freeze({ productId, subject, authorized: p.authorized, role: p.role as WorkforceAssociation["role"], revision: version, ownerMissing: p.owner_missing });
}
/** @deprecated Compatibility registration assembly; prefer createBoundWorkforceAuthority. */
export function createWorkforceAuthority(issuer: string, clientId: string, productId: string, authorization: () => Promise<string>) {
  return createWorkforceOperations(issuer, clientId, productId, authorization);
}
function createWorkforceOperations(issuer: string, clientId: string, productId: string, authorization: () => Promise<string>) {
  let trusted: URL;
  try { trusted = new URL(issuer); } catch { throw new CustomerProtocolError("invalid_input"); }
  if (trusted.origin !== issuer || trusted.username || trusted.password || !clientId || trusted.protocol !== "https:" && !(trusted.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(trusted.hostname))) throw new CustomerProtocolError("invalid_input");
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
    async mutate(session: ServerSession, command: StaffCommand, preconditions: MutationPreconditions) {
      const {action,...fields}=command;
      let dispatched=false;
      try{
        const auth=await authorization();if(!/^Basic [A-Za-z0-9+/]+=*$/.test(auth))throw new WriteError('unavailable');
        const body=JSON.stringify({subject_token:session.accessToken,action,command:fields});
        dispatched=true;
        const response=await fetch(new URL('/oidc/operations/mutate',issuer),{method:'POST',headers:{authorization:auth,'content-type':'application/json',accept:'application/json','if-match':'"'+preconditions.revision+'"','idempotency-key':preconditions.idempotencyKey},body,redirect:'error',...{cache:'no-store' as const},signal:AbortSignal.timeout(8000)});
        if(response.status!==200){
          if(response.status===412)throw new WriteError('revision_conflict');
          if(response.status===428)throw new WriteError('precondition');
          if(response.status===409)throw new WriteError('conflict');
          if([400,401,403,404].includes(response.status))throw new WriteError('denied');
          throw new WriteError('unknown_outcome');
        }
        const r=await boundedJson(response);
        if(r.product_id!==productId||typeof r.enabled!=='boolean'||!isRevision(r.revision)||BigInt(r.revision)<=BigInt(preconditions.revision)||!Number.isSafeInteger(r.owner_count)||Number(r.owner_count)<1||r.owner_missing!==false||r.recommended_owner_count!==2||!Array.isArray(r.items)||r.items.length>10000)throw new WriteError('unknown_outcome');
        const seen=new Set<string>();let owners=0;
        for(const raw of r.items){const m=record(raw);if(!isOperator(m.subject)||seen.has(m.subject)||!['owner','member'].includes(String(m.role))||typeof m.effective!=='boolean'||!(m.display_name===null||typeof m.display_name==='string'&&m.display_name.length<=255))throw new WriteError('unknown_outcome');seen.add(m.subject);if(m.role==='owner'&&m.effective)owners++;}
        if(owners!==r.owner_count)throw new WriteError('unknown_outcome');
        return r.revision;
      }catch(error){if(dispatched&&error instanceof WriteError&&error.code==='unavailable')throw new WriteError('unknown_outcome');throw error instanceof WriteError?error:new WriteError(dispatched?'unknown_outcome':'unavailable');}
    },
    events(session: ServerSession, after: string, limit: number) { return post('/oidc/operations/events',{subject_token:session.accessToken,after,limit}); },
    context(session: ServerSession) { return post("/oidc/operations/context", {subject_token:session.accessToken}); },
    history(session: ServerSession, kind: "usage" | "costs", query: import("@vxturestudio/app-framework/resources").HistoryQuery) {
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
