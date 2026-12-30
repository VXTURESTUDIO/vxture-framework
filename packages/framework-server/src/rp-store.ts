import { createHash } from "node:crypto";
import { CustomerProtocolError, type ServerSession, type SessionPort } from "./customer.js";
import type { RedisEvalPort } from "./commercial-cache.js";
import { LEGACY_CALLBACK_TTL_SECONDS } from "./oidc.js";

export interface ScopeSwitchHandshake {
  readonly organizationId: string;
  readonly workspaceId: string;
  readonly subject: string;
  readonly sid: string;
  readonly previousId: string;
}
export interface LoginHandshake { readonly scopeSwitch?: ScopeSwitchHandshake; readonly verifier: string; readonly nonce: string; readonly returnTo: string; readonly binding: string; readonly silent: boolean }
export interface RpStore extends SessionPort {
  putHandshake(namespace: string, state: string, data: LoginHandshake, ttlSeconds?: number): Promise<void>;
  takeHandshake(namespace: string, state: string, binding: string): Promise<LoginHandshake | null>;
  put(namespace: string, id: string, data: ServerSession): Promise<boolean>;
  replaceForScopeSwitch?(namespace: string, previousId: string, id: string, data: ServerSession): Promise<boolean>;
  destroy(namespace: string, id: string): Promise<void>;
  revoke(namespace: string, sid: string, jti: string): Promise<void>;
}
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export function createRedisRpStore(port: RedisEvalPort, ttlSeconds = 2592000): RpStore {
  if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 60 || ttlSeconds > 2592000) throw new CustomerProtocolError("invalid_input");
  const evaluate = port.eval.bind(port);
  const prefix = (ns: string) => {
    if (!/^[a-f0-9]{64}$/.test(ns)) throw new CustomerProtocolError("invalid_input");
    return `vx:rp:{${ns}}:`;
  };
  const key = (ns: string, type: string, id: string) => prefix(ns) + type + ":" + hash(id);
  const read = async (ns: string, id: string): Promise<ServerSession | null> => {
    const raw = await evaluate("return redis.call('GET', KEYS[1])", [key(ns, "sess", id)], []);
    if (raw === null || raw === false) return null;
    if (typeof raw !== "string") throw new CustomerProtocolError("invalid_response");
    let s: ServerSession;
    try { s = JSON.parse(raw) as ServerSession; } catch { throw new CustomerProtocolError("invalid_response"); }
    if (!s || typeof s.subject !== "string" || !s.subject || typeof s.sid !== "string" || !s.sid ||
      typeof s.accessToken !== "string" || typeof s.idToken !== "string" || !Number.isFinite(s.accessExpiresAt) ||
      !(s.refreshToken === null || typeof s.refreshToken === "string")) throw new CustomerProtocolError("invalid_response");
    return Object.freeze(s);
  };
  return Object.freeze({
    read,
    async putHandshake(ns, state, data, handshakeTtl = LEGACY_CALLBACK_TTL_SECONDS) {
      if (!Number.isSafeInteger(handshakeTtl) || handshakeTtl <= 0) throw new CustomerProtocolError("invalid_input");
      const result = await evaluate("return redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[2], 'NX')", [key(ns, "state", state)], [JSON.stringify(data), String(handshakeTtl)]);
      if (result !== "OK") throw new CustomerProtocolError("unavailable");
    },
    async takeHandshake(ns, state, binding) {
      const raw = await evaluate(`local raw = redis.call('GET', KEYS[1])
if not raw or cjson.decode(raw).binding ~= ARGV[1] then return false end
redis.call('DEL', KEYS[1]); return raw`, [key(ns, "state", state)], [binding]);
      if (raw === null || raw === false) return null;
      if (typeof raw !== "string") throw new CustomerProtocolError("invalid_response");
      const h = JSON.parse(raw) as LoginHandshake;
      if (!h || ![h.verifier, h.nonce, h.returnTo, h.binding].every(v => typeof v === "string") || typeof h.silent !== "boolean") throw new CustomerProtocolError("invalid_response");
      return Object.freeze(h);
    },
    async put(ns, id, data) {
      if (!data.sid) throw new CustomerProtocolError("invalid_input");
      const result = await evaluate(`if redis.call('EXISTS', KEYS[3]) == 1 then return 0 end
if redis.call('SET', KEYS[1], ARGV[1], 'EX', ARGV[2], 'NX') == false then return 0 end
redis.call('SADD', KEYS[2], KEYS[1]); redis.call('EXPIRE', KEYS[2], ARGV[2]); return 1`,
        [key(ns, "sess", id), key(ns, "sid", data.sid), key(ns, "revoked", data.sid)], [JSON.stringify(data), String(ttlSeconds)]);
      return result === 1;
    },
    async replaceForScopeSwitch(ns, previousId, id, data) {
      if (!data.sid) throw new CustomerProtocolError("invalid_input");
      return await evaluate(`local raw = redis.call('GET', KEYS[1])
if not raw or redis.call('EXISTS', KEYS[3]) == 1 then return 0 end
local previous = cjson.decode(raw); local next = cjson.decode(ARGV[1])
if previous.subject ~= next.subject or previous.sid ~= next.sid then return 0 end
if not redis.call('SET', KEYS[2], ARGV[1], 'EX', ARGV[2], 'NX') then return 0 end
redis.call('DEL', KEYS[1]); redis.call('SREM', KEYS[4], KEYS[1])
redis.call('SADD', KEYS[4], KEYS[2]); redis.call('EXPIRE', KEYS[4], ARGV[2]); return 1`,
        [key(ns, "sess", previousId), key(ns, "sess", id), key(ns, "revoked", data.sid), key(ns, "sid", data.sid)],
        [JSON.stringify(data), String(ttlSeconds)]) === 1;
    },
    async rotate(ns, id, previous, next) {
      if (!previous.sid || next.sid !== previous.sid || next.subject !== previous.subject) return false;
      return await evaluate(`local raw = redis.call('GET', KEYS[1])
if not raw or redis.call('EXISTS', KEYS[2]) == 1 then return 0 end
local current = cjson.decode(raw); local previous = cjson.decode(ARGV[1])
if current.refreshToken ~= previous.refreshToken or current.accessToken ~= previous.accessToken or current.subject ~= previous.subject or current.sid ~= previous.sid then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'EX', ARGV[3]); redis.call('SADD', KEYS[3], KEYS[1]); redis.call('EXPIRE', KEYS[3], ARGV[3]); return 1`,
        [key(ns, "sess", id), key(ns, "revoked", previous.sid), key(ns, "sid", previous.sid)], [JSON.stringify(previous), JSON.stringify(next), String(ttlSeconds)]) === 1;
    },
    async remove(ns, id, expected) {
      await evaluate(`local raw = redis.call('GET', KEYS[1]); if not raw then return 0 end
if cjson.decode(raw).refreshToken ~= cjson.decode(ARGV[1]) then return 0 end
redis.call('DEL', KEYS[1]); return 1`, [key(ns, "sess", id)], [JSON.stringify(expected)]);
    },
    async destroy(ns, id) { await evaluate("return redis.call('DEL', KEYS[1])", [key(ns, "sess", id)], []); },
    async acquire(ns, id, owner, leaseMs) {
      if (!Number.isSafeInteger(leaseMs) || leaseMs < 1 || leaseMs > 16000) throw new CustomerProtocolError("invalid_input");
      return await evaluate("return redis.call('SET', KEYS[1], ARGV[1], 'NX', 'PX', ARGV[2])", [key(ns, "lock", id)], [owner, String(leaseMs)]) === "OK";
    },
    async release(ns, id, owner) {
      await evaluate("if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end; return 0", [key(ns, "lock", id)], [owner]);
    },
    async revoke(ns, sid, jti) {
      await evaluate(`local seen = redis.call('EXISTS', KEYS[3])
if seen == 1 then return 0 end
redis.call('SET', KEYS[3], '1', 'EX', 1200)
redis.call('SET', KEYS[2], '1', 'EX', 1200)
local sessions = redis.call('SMEMBERS', KEYS[1])
for _, session in ipairs(sessions) do redis.call('DEL', session) end
redis.call('DEL', KEYS[1]); return #sessions`, [key(ns, "sid", sid), key(ns, "revoked", sid), key(ns, "logout", jti)], []);
    },
  } satisfies RpStore);
}
