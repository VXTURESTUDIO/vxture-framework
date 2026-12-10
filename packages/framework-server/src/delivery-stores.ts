import { createHash } from "node:crypto";
import type { RedisEvalPort } from "./commercial-cache.js";
import { WriteError } from "./write-core.js";
import { parseUsageFact, type UsageOutbox, type UsageReceipt } from "./customer-delivery.js";
import { type ProvisioningInbox, type ProvisioningEvent } from "./provisioning.js";
const hash = (v: string) => createHash('sha256').update(v).digest('hex');
function prefix(ns: string) { if (!/^[a-f0-9]{64}$/.test(ns))
    throw new WriteError('invalid_input'); return 'vx:delivery:{' + ns + '}:'; }
/** Persistent records have no TTL. Products must use durable Redis persistence/no-eviction or a transactional DB implementation. */
export function createRedisUsageOutbox(port: RedisEvalPort): UsageOutbox {
    const evaluate = port.eval.bind(port);
    const id = (f: ReturnType<typeof parseUsageFact>) => hash(JSON.stringify([f.workspaceId, f.idempotencyKey]));
    const payload = (f: ReturnType<typeof parseUsageFact>) => JSON.stringify([f.workspaceId, f.metric, f.amount, f.idempotencyKey, f.endUserId ?? null]);
    return Object.freeze<UsageOutbox>({
        async record(ns, fact) {
            const f = parseUsageFact(fact), p = prefix(ns), key = id(f);
            const r = await evaluate(`local previous=redis.call('HGET',KEYS[1],ARGV[1])
if previous then if cjson.decode(previous).payload~=ARGV[2] then return -1 end return 0 end
local order=redis.call('INCR',KEYS[3]);redis.call('HSET',KEYS[1],ARGV[1],ARGV[3]);redis.call('ZADD',KEYS[2],order,ARGV[1]);return 1`, [p + 'usage', p + 'usage-pending', p + 'usage-order'], [key, payload(f), JSON.stringify({ payload: payload(f), fact: f, receipt: null })]);
            if (r !== 0 && r !== 1)
                throw new WriteError('conflict');
        },
        async pending(ns, limit) { if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100)
            throw new WriteError('invalid_input'); const p = prefix(ns); const r = await evaluate(`local ids=redis.call('ZRANGE',KEYS[2],0,tonumber(ARGV[1])-1);local result={};for _,id in ipairs(ids) do local raw=redis.call('HGET',KEYS[1],id);if raw then table.insert(result,raw) else return redis.error_reply('missing usage record') end end;return result`, [p + 'usage', p + 'usage-pending'], [String(limit)]); if (!Array.isArray(r))
            throw new WriteError('unavailable'); return r.map(v => { try {
            return parseUsageFact(JSON.parse(String(v)).fact);
        }
        catch {
            throw new WriteError('unavailable');
        } }); },
        async confirm(ns, fact, receipt) { const f = parseUsageFact(fact), p = prefix(ns); if (!receipt || !(receipt.eventId === null || typeof receipt.eventId === 'string') || typeof receipt.gated !== 'boolean' || typeof receipt.replayed !== 'boolean')
            throw new WriteError('invalid_input'); const r = await evaluate(`local raw=redis.call('HGET',KEYS[1],ARGV[1]);if not raw then return 0 end;local row=cjson.decode(raw);if row.payload~=ARGV[2] then return 0 end;row.receipt=cjson.decode(ARGV[3]);redis.call('HSET',KEYS[1],ARGV[1],cjson.encode(row));redis.call('ZREM',KEYS[2],ARGV[1]);return 1`, [p + 'usage', p + 'usage-pending'], [id(f), payload(f), JSON.stringify(receipt)]); if (r !== 1)
            throw new WriteError('conflict'); }
    });
}
export function createRedisProvisioningInbox(port: RedisEvalPort): ProvisioningInbox & Required<Pick<ProvisioningInbox, "renew">> {
    const evaluate = port.eval.bind(port);
    const eventKey = (e: ProvisioningEvent) => hash(e.id);
    const keys = (ns: string, e: ProvisioningEvent) => { const p = prefix(ns); return [p + 'inbox', p + 'inbox-pending', p + 'lifecycle:' + hash(e.workspace_id), p + 'lease:' + eventKey(e), p + 'inbox-order']; };
    return Object.freeze<ProvisioningInbox & Required<Pick<ProvisioningInbox, "renew">>>({
        async accept(ns, event, fingerprint) {
            if (!/^[a-f0-9]{64}$/.test(fingerprint))
                throw new WriteError('invalid_input');
            const r = await evaluate(`local prior=redis.call('HGET',KEYS[1],ARGV[1]);if prior then if cjson.decode(prior).fingerprint~=ARGV[2] then return -1 end return 0 end
local e=cjson.decode(ARGV[3]);local currentRaw=redis.call('GET',KEYS[3]);local current=nil;if currentRaw then current=cjson.decode(currentRaw);if current.tenantId~=e.tenant_id then return -1 end end
if e.seq then
 if current and current.seq==ARGV[4] and ('tenant.'..current.status)~=e.type then return -1 end
 if current and (#current.seq>#ARGV[4] or (#current.seq==#ARGV[4] and current.seq>=ARGV[4])) then redis.call('HSET',KEYS[1],ARGV[1],ARGV[7]);return 2 end
 redis.call('SET',KEYS[3],ARGV[5])
elseif not current then
 redis.call('SET',KEYS[3],cjson.encode({seq='0',status='pending',tenantId=e.tenant_id}))
end
local order=redis.call('INCR',KEYS[5]);redis.call('HSET',KEYS[1],ARGV[1],ARGV[6]);redis.call('ZADD',KEYS[2],order,ARGV[1]);return 1`, keys(ns, event), [eventKey(event), fingerprint, JSON.stringify(event), String(event.seq ?? 0), JSON.stringify({ seq: String(event.seq ?? 0), status: event.type.slice(7), tenantId: event.tenant_id }), JSON.stringify({ fingerprint, event, done: false }), JSON.stringify({ fingerprint, event, done: true })]);
            if (r === -1)
                throw new WriteError('conflict');
            if (r !== 0 && r !== 1 && r !== 2)
                throw new WriteError('unavailable');
            return r === 0 ? 'duplicate' : r === 2 ? 'stale' : 'processed';
        },
        async pending(ns, limit) { const p = prefix(ns); if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100)
            throw new WriteError('invalid_input'); const r = await evaluate(`local ids=redis.call('ZRANGE',KEYS[2],0,tonumber(ARGV[1])-1);local result={};for _,id in ipairs(ids) do local raw=redis.call('HGET',KEYS[1],id);if not raw then return redis.error_reply('missing inbox record') end;table.insert(result,raw);end;return result`, [p + 'inbox', p + 'inbox-pending'], [String(limit)]); if (!Array.isArray(r))
            throw new WriteError('unavailable'); return r.map(v => { try {
            return JSON.parse(String(v)).event as ProvisioningEvent;
        }
        catch {
            throw new WriteError('unavailable');
        } }); },
        async current(ns, workspace) { const r = await evaluate("return redis.call('GET',KEYS[1])", [prefix(ns) + 'lifecycle:' + hash(workspace)], []); if (r === null || r === false)
            return null; try {
            const v = JSON.parse(String(r));
            if (typeof v.seq !== 'string' || !/^(0|[1-9][0-9]*)$/.test(v.seq) || !Number.isSafeInteger(Number(v.seq)) || Number(v.seq) < 0 || !['pending', 'provisioned', 'deprovisioned'].includes(v.status) || typeof v.tenantId !== 'string')
                throw Error();
            return Object.freeze({ ...v, seq: Number(v.seq) });
        }
        catch {
            throw new WriteError('unavailable');
        } },
        async claim(ns, event, owner) { const r = await evaluate(`local raw=redis.call('HGET',KEYS[1],ARGV[1]);if not raw or cjson.decode(raw).done then return 0 end;if redis.call('SET',KEYS[4],ARGV[2],'NX','PX',30000) then return 1 end;return 0`, keys(ns, event), [eventKey(event), owner]); if (r !== 0 && r !== 1)
            throw new WriteError('unavailable'); return r === 1; },
        async renew(ns, event, owner) { const r = await evaluate(`if redis.call('GET',KEYS[1])~=ARGV[1] then return 0 end;return redis.call('PEXPIRE',KEYS[1],30000)`, [keys(ns,event)[3]!], [owner]); if(r!==0&&r!==1)throw new WriteError('unavailable');return r===1; },
        async complete(ns, event, owner) { const r = await evaluate(`if redis.call('GET',KEYS[4])~=ARGV[2] then return 0 end;local raw=redis.call('HGET',KEYS[1],ARGV[1]);if not raw then return 0 end;local row=cjson.decode(raw);row.done=true;redis.call('HSET',KEYS[1],ARGV[1],cjson.encode(row));redis.call('ZREM',KEYS[2],ARGV[1]);redis.call('DEL',KEYS[4]);return 1`, keys(ns, event), [eventKey(event), owner]); if (r !== 0 && r !== 1)
            throw new WriteError('unavailable'); return r === 1; },
        async release(ns, event, owner) { await evaluate(`if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end;return 0`, [keys(ns, event)[3]!], [owner]); }
    });
}
