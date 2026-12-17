import { createHash, createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import { boundedBytes, WriteError } from "./write-core.js";
import { snapshotProtocolJson, withinPlatformSignal } from "./platform/transport.js";
import { isWorkspace } from "./customer-delivery.js";
export type ProvisioningType = "tenant.provisioned" | "tenant.deprovisioned" | "subscription_changed" | "grant.invalidated";
export interface ProvisioningEvent {
    readonly id: string;
    readonly type: ProvisioningType;
    readonly occurred_at: number;
    readonly seq?: number;
    readonly workspace_id: string;
    readonly tenant_id: string;
    readonly application: string;
    readonly plan?: string | null;
    readonly data: Readonly<Record<string, unknown>>;
}
export interface ProvisioningInbox {
    /** Atomically records full payload fingerprint, immutable tenant anchor, lifecycle sequence and pending effect. */
    accept(namespace: string, event: ProvisioningEvent, fingerprint: string): Promise<"processed" | "duplicate" | "stale">;
    pending(namespace: string, limit: number): Promise<readonly ProvisioningEvent[]>;
    current(namespace: string, workspace: string): Promise<{
        readonly seq: number;
        readonly status: string;
        readonly tenantId: string;
    } | null>;
    claim(namespace: string, event: ProvisioningEvent, owner: string): Promise<boolean>;
    /** Atomic owner check and bounded renewal. Must never reacquire an expired/lost lease. */
    renew?(namespace: string, event: ProvisioningEvent, owner: string): Promise<boolean>;
    complete(namespace: string, event: ProvisioningEvent, owner: string): Promise<boolean>;
    release(namespace: string, event: ProvisioningEvent, owner: string): Promise<void>;
}
function canonical(value: unknown): string { if (Array.isArray(value))
    return '[' + value.map(canonical).join(',') + ']'; if (value !== null && typeof value === 'object')
    return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical((value as Record<string, unknown>)[k])).join(',') + '}'; return JSON.stringify(value); }
export const eventFingerprint = (event: ProvisioningEvent) => createHash('sha256').update(canonical(event)).digest('hex');
export function parseProvisioningEvent(raw: unknown, product: string): ProvisioningEvent {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        throw new WriteError('invalid_input');
    const e = raw as ProvisioningEvent;
    if (typeof e.id !== 'string' || !/^[A-Za-z0-9_.:-]{1,128}$/.test(e.id) || !['tenant.provisioned', 'tenant.deprovisioned', 'subscription_changed', 'grant.invalidated'].includes(e.type) || e.application !== product || !isWorkspace(e.workspace_id) || !isWorkspace(e.tenant_id) || !Number.isSafeInteger(e.occurred_at) || e.occurred_at < 0 || !e.data || typeof e.data !== 'object' || Array.isArray(e.data) || e.plan !== undefined && e.plan !== null && (typeof e.plan !== 'string' || e.plan.length > 200))
        throw new WriteError('invalid_input');
    if (e.type.startsWith('tenant.') ? !Number.isSafeInteger(e.seq) || e.seq! < 1 : e.seq !== undefined)
        throw new WriteError('invalid_input');
    // Keep additive signed fields in fingerprint; clone so caller mutation cannot change a queued effect.
    return Object.freeze(JSON.parse(JSON.stringify(e))) as ProvisioningEvent;
}
export function verifyProvisioningSignature(raw: Uint8Array, header: string | null, secrets: readonly string[], now = Math.floor(Date.now() / 1000)): boolean {
    if (!header || header.length > 2048 || !Number.isSafeInteger(now) || !Array.isArray(secrets) || !secrets.length || secrets.length > 4 || secrets.some(s => typeof s !== 'string' || !s || s.length > 4096))
        return false;
    let timestamp: string | undefined;
    const signatures: string[] = [];
    for (const part of header.split(',')) {
        const m = /^\s*(t|v1)=([^,]+)\s*$/.exec(part);
        if (!m)
            return false;
        const value = m[2]!.trim();
        if (m[1] === 't') {
            if (timestamp !== undefined || !/^(0|[1-9][0-9]{0,12})$/.test(value))
                return false;
            timestamp = value;
        }
        else {
            if (!/^[a-f0-9]{64}$/i.test(value) || signatures.length >= 4)
                return false;
            signatures.push(value);
        }
    }
    if (timestamp === undefined || !signatures.length || !Number.isSafeInteger(Number(timestamp)) || Math.abs(now - Number(timestamp)) > 300)
        return false;
    for (const secret of secrets) {
        const expected = createHmac('sha256', secret).update(timestamp + '.').update(raw).digest();
        for (const signature of signatures)
            if (timingSafeEqual(expected, Buffer.from(signature, 'hex')))
                return true;
    }
    return false;
}
export interface ProvisioningEffects {
    /** Durable product-local effect. Must atomically fence lifecycle seq/tenant and deduplicate effectKey with business data. External calls belong in the product outbox. */
    apply(event: ProvisioningEvent, effectKey: string): Promise<void>;
    invalidate(workspace: string): Promise<void>;
}
/** Protocol-minimal port: existing delivery client and registered transport adapter both fit. */
export interface ProvisioningAcknowledgements {
    acknowledge(event:{readonly workspaceId:string;readonly seq:number;readonly deliveryId?:string}):Promise<void>;
}
export interface ProvisioningListing {
    list(cursor:string|null):Promise<{readonly release_channel?:unknown;readonly applicable?:unknown;readonly items?:unknown;readonly nextCursor?:unknown}>;
}
export interface BoundProvisioningPorts {
    readonly inbox:ProvisioningInbox;
    readonly effects:ProvisioningEffects;
    readonly client:ProvisioningAcknowledgements;
    /** Host vault verifies signed bytes; no secrets or registered product identity enter this core. */
    verify(raw:Uint8Array,header:string|null):Promise<boolean>;
    /** Check this event against the live registered product binding, without changing its payload. */
    event(raw:unknown):Promise<ProvisioningEvent>;
    /** Attach registered application attribution to a trusted list fact; no browser input. */
    reconciliationEvent(fact:Omit<ProvisioningEvent,"application">):Promise<ProvisioningEvent>;
}
/** Shared durable lifecycle engine; host owns registration and signed-webhook authentication. */
export function createBoundProvisioningReceiver(config:{readonly environment:"stable"|"beta";readonly namespace:string},ports:BoundProvisioningPorts){
    const cfg=Object.freeze({environment:config.environment,namespace:config.namespace});
    if(!["stable","beta"].includes(cfg.environment)||!/^[a-f0-9]{64}$/.test(cfg.namespace))throw new WriteError("invalid_input");
    async function readEvent(raw:unknown){
        const input=snapshotProtocolJson(raw,1048576),value=await withinPlatformSignal(()=>ports.event(input),AbortSignal.timeout(15000));
        if(!value||typeof value.application!=="string"||!/^[a-z][a-z0-9_-]{0,31}$/.test(value.application))throw new WriteError("invalid_input");
        const parsed=parseProvisioningEvent(value,value.application);
        if(canonical(parsed)!==canonical(input))throw new WriteError("conflict");return snapshotProtocolJson(parsed,1048576) as unknown as ProvisioningEvent;
    }
    let disposed = false;
    const guard = () => { if (disposed)
        throw new WriteError('disposed'); };
    async function process(event: ProvisioningEvent) {
        guard();
        if (cfg.environment === 'beta' && event.type.startsWith('tenant.'))
            throw new WriteError('denied');
        const owner = randomUUID();
        if (await ports.inbox.claim(cfg.namespace, event, owner) !== true)
            return false;
        try {
            const owned = async () => { guard(); if (ports.inbox.renew && await ports.inbox.renew(cfg.namespace, event, owner) !== true) throw new WriteError('conflict'); guard(); };
            await readEvent(event);guard();
            if (event.seq !== undefined) {
                const current = await ports.inbox.current(cfg.namespace, event.workspace_id);
                if (current && current.tenantId !== event.tenant_id)throw new WriteError('conflict');
                if (!current || current.seq !== event.seq || 'tenant.' + current.status !== event.type)
                    return await ports.inbox.complete(cfg.namespace, event, owner);
            }
            const key = createHash('sha256').update(JSON.stringify([cfg.namespace, event.id])).digest('hex');
            await readEvent(event);guard();
            await owned();
            await ports.effects.apply(event, key);
            guard();
            await ports.effects.invalidate(event.workspace_id);
            guard();
            // A slow effect can commit after its claim expires. Never ACK under a lost claim.
            // The durable effectKey/sequence fence allows the new owner to finish invalidation/ACK.
            await owned();
            if (event.type === 'tenant.provisioned') {
                const current = await ports.inbox.current(cfg.namespace, event.workspace_id);
                if (current && current.tenantId !== event.tenant_id)throw new WriteError('conflict');
                if (current && current.seq === event.seq && current.status === 'provisioned') {
                    await readEvent(event);guard();
                    await owned();
                    await ports.client.acknowledge({ workspaceId: event.workspace_id, seq: event.seq!, ...(isWorkspace(event.id) ? { deliveryId: event.id } : {}) });
                    guard();
                }
            }
            return await ports.inbox.complete(cfg.namespace, event, owner);
        }
        finally {
            await ports.inbox.release(cfg.namespace, event, owner);
        }
    }
    async function accept(event: ProvisioningEvent) { guard(); if (cfg.environment === 'beta' && event.type.startsWith('tenant.'))
        throw new WriteError('denied'); const result = await ports.inbox.accept(cfg.namespace, event, eventFingerprint(event)); guard(); if (result !== 'stale')
        await process(event); return result; }
    return Object.freeze({
        async handle(req: Request): Promise<Response> {
            const reply = (status: number, error?: string) => new Response(error ? JSON.stringify({ error }) : null, { status, headers: { 'cache-control': 'no-store', ...(error ? { 'content-type': 'application/json' } : {}) } });
            try {
                guard();
                if (req.method !== 'POST')
                    return reply(405);
                if (new URL(req.url).search)
                    return reply(400);
                if (req.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json')
                    return reply(415);
                const signal=AbortSignal.any([req.signal,AbortSignal.timeout(15000)]);
                const raw = await withinPlatformSignal(()=>boundedBytes(req.body, 1048576),signal);
                if (await withinPlatformSignal(()=>ports.verify(raw.slice(), req.headers.get('x-vxture-signature')),signal)!==true)
                    return reply(401, 'invalid_signature');
                let event: ProvisioningEvent;
                try {
                    event = await readEvent(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)));
                }
                catch {
                    return reply(400, 'invalid_input');
                }
                for (const [key, value] of [['x-vxture-delivery', event.id], ['x-vxture-event', event.type]])
                    if (req.headers.has(key!) && req.headers.get(key!) !== value)
                        return reply(400, 'invalid_input');
                await accept(event);
                return reply(200);
            }
            catch (error) {
                return reply(error instanceof WriteError && error.code === 'invalid_input' ? 400 : error instanceof WriteError && error.code === 'denied' ? 403 : error instanceof WriteError && error.code === 'conflict' ? 409 : 503, 'unavailable');
            }
        },
        async drain(limit = 50) { guard(); if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100)
            throw new WriteError('invalid_input'); const events = await ports.inbox.pending(cfg.namespace, limit); if (events.length > limit)
            throw new WriteError('unavailable'); let completed = 0, deferred = 0; for (const raw of events) {
            try {
                const event = await readEvent(raw);
                if (await process(event))
                    completed++;
                else
                    deferred++;
            }
            catch {
                deferred++;
            }
        } return { scanned: events.length, completed, deferred }; },
        async reconcile(client: ProvisioningListing, maxPages = 100) {
            guard();
            if (cfg.environment !== 'stable')
                throw new WriteError('denied');
            if (!Number.isSafeInteger(maxPages) || maxPages < 1 || maxPages > 1000)
                throw new WriteError('invalid_input');
            let cursor: string | null = null, pages = 0, scanned = 0;
            const seen = new Set<string>(),workspaces = new Set<string>();
            do {
                const raw = await client.list(cursor);
                if (raw.release_channel !== 'stable' || raw.applicable !== true || !Array.isArray(raw.items) || raw.items.length > 100 || !(raw.nextCursor === null || typeof raw.nextCursor === 'string' && raw.nextCursor.length > 0 && raw.nextCursor.length <= 512))
                    throw new WriteError('unavailable');
                for (const item of raw.items) {
                    if (!item || typeof item !== 'object' || Array.isArray(item))
                        throw new WriteError('unavailable');
                    const r = item as Record<string, unknown>;
                    if (!isWorkspace(r.workspace_id) || !isWorkspace(r.tenant_id) || !['pending', 'provisioned', 'deprovisioned'].includes(String(r.state)) || !Number.isSafeInteger(r.seq) || Number(r.seq) < (r.state === 'pending' ? 0 : 1) || typeof r.updated_at !== 'string' || !Number.isFinite(Date.parse(r.updated_at)))
                        throw new WriteError('unavailable');
                    if(workspaces.has(r.workspace_id))throw new WriteError('conflict');
                    workspaces.add(r.workspace_id);
                    scanned++;
                    if (r.state === 'pending')
                        continue;
                    const id = 'reconcile:' + createHash('sha256').update(JSON.stringify([cfg.namespace, r.workspace_id, r.seq, r.state])).digest('hex');
                    const fact=Object.freeze({id,type:('tenant.'+r.state) as ProvisioningType,seq:Number(r.seq),workspace_id:r.workspace_id,tenant_id:r.tenant_id,occurred_at:Math.floor(Date.parse(r.updated_at)/1000),data:Object.freeze({})});
                    const materialized=snapshotProtocolJson(await withinPlatformSignal(()=>ports.reconciliationEvent(fact),AbortSignal.timeout(15000)),1048576) as ProvisioningEvent,{application,...original}=materialized;
                    if(canonical(original)!==canonical(fact))throw new WriteError('conflict');
                    await accept(await readEvent(materialized));
                }
                pages++;
                cursor = raw.nextCursor as string | null;
                if (cursor !== null) {
                    if (pages >= maxPages || seen.has(cursor))
                        throw new WriteError('conflict');
                    seen.add(cursor);
                }
            } while (cursor !== null);
            return { pages, scanned };
        }, dispose() { disposed = true; }
    });
}

/** @deprecated Compatibility bridge. New products use createBoundProvisioningReceiver and a host vault.
 * Keeps the historical public API while sharing the same inbox/effect/ACK engine.
 */
export function createProvisioningReceiver(config:{readonly productCode:string;readonly environment:"stable"|"beta";readonly namespace:string},ports:{readonly inbox:ProvisioningInbox;readonly secrets:()=>Promise<readonly string[]>;readonly effects:ProvisioningEffects;readonly client:ProvisioningAcknowledgements}){
 const cfg=Object.freeze({...config});if(!/^[a-z][a-z0-9_-]{0,31}$/.test(cfg.productCode))throw new WriteError("invalid_input");
 return createBoundProvisioningReceiver({environment:cfg.environment,namespace:cfg.namespace},{inbox:ports.inbox,effects:ports.effects,client:ports.client,
  async verify(raw,header){return verifyProvisioningSignature(raw,header,await ports.secrets());},
  async event(raw){return parseProvisioningEvent(raw,cfg.productCode);},
  async reconciliationEvent(fact){return parseProvisioningEvent({...fact,application:cfg.productCode},cfg.productCode);},
 });
}
