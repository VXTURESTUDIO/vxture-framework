import { PlatformProtocolError, platformJson, protocolRecord, requirePlatformStatus, samePlatformContext, snapshotProtocolJson, parsePlatformContext, withinPlatformSignal, type PlatformCall, type PlatformTransport } from "./transport.js";

export interface CommercialUsageInput { readonly metric: string; readonly amount: string; readonly idempotencyKey: string }
export interface CommercialUsageReceipt {
  readonly intent: "report" | "reserve";
  readonly accepted: boolean;
  readonly gated: boolean;
  readonly eventId: string | null;
  readonly replayed: boolean;
  readonly consumed: number;
  readonly remaining: number;
  readonly pools: readonly { readonly subscriptionId: string | null; readonly metric: string; readonly took: number; readonly remaining: number }[];
}
export interface GaugeInput { readonly metric: string; readonly value: string; readonly observedAt: string }
export interface GaugeReceipt { readonly metric: string; readonly value: string; readonly observedAt: string; readonly applied: boolean }
export interface ProvisioningFact { readonly workspaceId: string; readonly tenantId: string; readonly state: "pending" | "provisioned" | "deprovisioned"; readonly seq: number; readonly updatedAt: string }
export interface ProvisioningPage { readonly applicable: boolean; readonly channel: "stable" | "beta" | "canary"; readonly items: readonly ProvisioningFact[]; readonly nextCursor: string | null }
const uuid = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const metric = (value: unknown): value is string => typeof value === "string" && /^[a-z][a-z0-9_.-]{0,63}$/.test(value);
const timestamp = (value: unknown): value is string => typeof value === "string" && value.length <= 64 && Number.isFinite(Date.parse(value));
const nonnegative = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const cursor = (value: unknown): value is string | null => value === null || typeof value === "string" && /^[A-Za-z0-9_-]{1,512}$/.test(value);
const inputError = () => new PlatformProtocolError("invalid_input", "commercial.consume");
export function parseCommercialUsageReceipt(raw: unknown, intent: "report" | "reserve", status: number): CommercialUsageReceipt {
  const r = protocolRecord(raw);
  if ((status !== 200 && status !== 409) || status === 409 && intent !== "reserve" || typeof r.gated !== "boolean" || !nonnegative(r.consumed) || !nonnegative(r.remaining_total) || r.replayed !== undefined && typeof r.replayed !== "boolean" || r.event_id !== undefined && !uuid(r.event_id) || !Array.isArray(r.per_pool_breakdown) || r.per_pool_breakdown.length > 10000) throw Error("Invalid usage receipt");
  if (status === 409 && (r.gated !== true || r.enforcement !== "hard" || r.reason !== "quota_exhausted" || r.consumed !== 0 || r.event_id !== undefined)) throw Error("Invalid reserve refusal");
  const pools = r.per_pool_breakdown.map(value => {
    const p = protocolRecord(value);
    if (!(p.subscription_id === null || uuid(p.subscription_id)) || !metric(p.metric) || !nonnegative(p.took) || !nonnegative(p.remaining)) throw Error("Invalid usage pool");
    return Object.freeze({ subscriptionId: p.subscription_id, metric: p.metric, took: p.took, remaining: p.remaining });
  });
  return Object.freeze({ intent, accepted: status === 200, gated: r.gated, eventId: typeof r.event_id === "string" ? r.event_id : null, replayed: r.replayed === true, consumed: r.consumed, remaining: r.remaining_total, pools: Object.freeze(pools) });
}
export function parseProvisioningPage(raw: unknown): ProvisioningPage {
  const r = protocolRecord(raw);
  if (!["stable", "beta", "canary"].includes(String(r.release_channel)) || typeof r.applicable !== "boolean" || !Array.isArray(r.items) || r.items.length > 200 || !cursor(r.nextCursor)) throw Error("Invalid provisioning page");
  if ((r.release_channel === "stable") !== r.applicable || !r.applicable && (r.items.length || r.nextCursor !== null || r.reason !== "commercial_lifecycle_stable_only")) throw Error("Invalid lifecycle applicability");
  const seen = new Set<string>();
  const items = r.items.map(value => {
    const item = protocolRecord(value);
    if (!uuid(item.workspace_id) || !uuid(item.tenant_id) || seen.has(item.workspace_id) || !["pending", "provisioned", "deprovisioned"].includes(String(item.state)) || !Number.isSafeInteger(item.seq) || Number(item.seq) < (item.state === "pending" ? 0 : 1) || !timestamp(item.updated_at)) throw Error("Invalid provisioning fact");
    seen.add(item.workspace_id);
    return Object.freeze({ workspaceId: item.workspace_id, tenantId: item.tenant_id, state: item.state as ProvisioningFact["state"], seq: Number(item.seq), updatedAt: item.updated_at });
  });
  return Object.freeze({ applicable: r.applicable, channel: r.release_channel as ProvisioningPage["channel"], items: Object.freeze(items), nextCursor: r.nextCursor });
}
/** Attribution and release channel are injected by the trusted transport binding. */
export interface CommercialBinding {
  matches(workspaceId: string, productCode: string): Promise<boolean>;
  /** Optional pre-dispatch scope assertion for explicit acceptance targets. Host resolves identity. */
  matchesWorkspace?(workspaceId:string):Promise<boolean>;
}
export function createCommercialClient(transport: PlatformTransport, binding: CommercialBinding) {
  async function echo(r: Record<string, unknown>, signal: AbortSignal) {
    if (typeof r.workspace_id !== "string" || typeof r.product !== "string" || await withinPlatformSignal(()=>binding.matches(String(r.workspace_id), String(r.product)),signal)!==true) throw Error("Commercial response binding mismatch");
  }
  async function consume(intent: "report" | "reserve", fact: CommercialUsageInput, options: Pick<PlatformCall, "signal" | "expectedContext"> = {}) {
    try{fact=snapshotProtocolJson(fact,16384) as unknown as CommercialUsageInput;if(!fact||Object.keys(fact).some(k=>!["metric","amount","idempotencyKey"].includes(k)))throw Error();}catch{throw inputError();}
    if (!metric(fact.metric) || !/^[1-9][0-9]{0,17}$/.test(fact.amount) || !/^[\x21-\x7e]{1,128}$/.test(fact.idempotencyKey)) throw inputError();
    const lease = await transport.request("commercial.consume", { ...options, body: { metric: fact.metric, amount: fact.amount, idempotency_key: fact.idempotencyKey, intent } });
    requirePlatformStatus(lease, "commercial.consume", intent === "reserve" ? [200, 409] : [200]);
    try { return parseCommercialUsageReceipt(await platformJson(lease, "commercial.consume"), intent, lease.response.status); }
    catch (error) { if (error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("unknown_outcome", "commercial.consume", lease.response.status); }
  }
  return Object.freeze({
    report: (input: CommercialUsageInput, options?: Pick<PlatformCall, "signal" | "expectedContext">) => consume("report", input, options),
    reserve: (input: CommercialUsageInput, options?: Pick<PlatformCall, "signal" | "expectedContext">) => consume("reserve", input, options),
    async gauge(input: GaugeInput, options: Pick<PlatformCall, "signal"> = {}): Promise<GaugeReceipt> {
      try{input=snapshotProtocolJson(input,16384) as unknown as GaugeInput;if(!input||Object.keys(input).some(k=>!["metric","value","observedAt"].includes(k)))throw Error();}catch{throw new PlatformProtocolError("invalid_input","commercial.gauge");}
      if (!metric(input.metric) || !/^(0|[1-9][0-9]{0,18})$/.test(input.value) || BigInt(input.value) > 9223372036854775807n || !timestamp(input.observedAt)) throw new PlatformProtocolError("invalid_input", "commercial.gauge");
      const lease = await transport.request("commercial.gauge", { ...options, body: { metric: input.metric, value: input.value, observed_at: input.observedAt } });
      requirePlatformStatus(lease, "commercial.gauge");
      try {
        const r = protocolRecord(await platformJson(lease, "commercial.gauge"));
        await echo(r, lease.signal); await lease.assertCurrent();
        if (r.metric !== input.metric || typeof r.value !== "string" || !/^(0|[1-9][0-9]{0,18})$/.test(r.value) || BigInt(r.value) > 9223372036854775807n || !timestamp(r.observed_at) || typeof r.applied !== "boolean" || r.applied === true && (r.value !== input.value || Date.parse(r.observed_at) !== Date.parse(input.observedAt))) throw Error();
        return Object.freeze({ metric: r.metric, value: r.value, observedAt: r.observed_at, applied: r.applied });
      } catch (error) { if (error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("unknown_outcome", "commercial.gauge"); }
    },
    async provisioningPage(next: string | null = null, options: Pick<PlatformCall, "signal"> = {}) {
      if (!cursor(next)) throw new PlatformProtocolError("invalid_input", "commercial.provisioning");
      const lease = await transport.request("commercial.provisioning", { ...options, query: { limit: "100", ...(next === null ? {} : { cursor: next }) } });
      requirePlatformStatus(lease, "commercial.provisioning");
      try { const page = parseProvisioningPage(await platformJson(lease, "commercial.provisioning"));
        if (page.items.length > 100) throw Error("Provisioning page exceeds requested bound"); return page; }
      catch (error) { if (error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("invalid_response", "commercial.provisioning"); }
    },
    async scanProvisioning(visit: (fact: ProvisioningFact) => Promise<void>, options: Pick<PlatformCall, "signal"> = {}, maximumPages = 100) {
      if (!Number.isSafeInteger(maximumPages) || maximumPages < 1 || maximumPages > 1000) throw new PlatformProtocolError("invalid_input", "commercial.provisioning");
      options=Object.freeze({...options});
      const before = await transport.current(), cursors = new Set<string>(), workspaces = new Set<string>();
      let next: string | null = null, pages = 0, scanned = 0;
      do {
        options.signal?.throwIfAborted();
        if (!samePlatformContext(before, await transport.current())) throw new PlatformProtocolError("context_changed", "commercial.provisioning");
        const lease = await transport.request("commercial.provisioning", { ...options, query: { limit: "100", ...(next === null ? {} : { cursor: next }) } });
        requirePlatformStatus(lease, "commercial.provisioning");
        let page: ProvisioningPage;
        try { page = parseProvisioningPage(await platformJson(lease, "commercial.provisioning")); }
        catch (error) { if (error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("invalid_response", "commercial.provisioning"); }
        if (page.items.length > 100 || !samePlatformContext(before, lease.context) || !samePlatformContext(before, await transport.current())) throw new PlatformProtocolError("context_changed", "commercial.provisioning");
        pages++;
        if (!page.applicable) return Object.freeze({ applicable: false, channel: page.channel, pages, scanned: 0 });
        for (const fact of page.items) {
          if (workspaces.has(fact.workspaceId)) throw new PlatformProtocolError("invalid_response", "commercial.provisioning");
          workspaces.add(fact.workspaceId);
          options.signal?.throwIfAborted();
          if (!samePlatformContext(before, await transport.current())) throw new PlatformProtocolError("context_changed", "commercial.provisioning");
          await visit(fact); scanned++;
        }
        next = page.nextCursor;
        if (next !== null) {
          if (pages >= maximumPages || cursors.has(next)) throw new PlatformProtocolError("invalid_response", "commercial.provisioning");
          cursors.add(next);
        }
      } while (next !== null);
      if (!samePlatformContext(before, await transport.current())) throw new PlatformProtocolError("context_changed", "commercial.provisioning");
      return Object.freeze({ applicable: true, channel: "stable" as const, pages, scanned });
    },
    async acknowledge(input: { readonly seq: number; readonly status: "ready" | "failed"; readonly deliveryId?: string }, options: Pick<PlatformCall, "signal" | "expectedContext"> & {readonly expectedWorkspaceId?:string} = {}) {
      options=Object.freeze({...options});
      try{input=snapshotProtocolJson(input,16384) as typeof input;if(!input||Object.keys(input).some(k=>!["seq","status","deliveryId"].includes(k)))throw Error();}catch{throw new PlatformProtocolError("invalid_input","commercial.ack");}
      if (!Number.isSafeInteger(input.seq) || input.seq < 1 || !["ready", "failed"].includes(input.status) || input.deliveryId !== undefined && !uuid(input.deliveryId)) throw new PlatformProtocolError("invalid_input", "commercial.ack");
      const expectedContext=options.expectedContext===undefined?await transport.current():parsePlatformContext(snapshotProtocolJson(options.expectedContext,4096));
      if(options.expectedWorkspaceId!==undefined){
        if(!uuid(options.expectedWorkspaceId)||!binding.matchesWorkspace||await withinPlatformSignal(()=>binding.matchesWorkspace!(options.expectedWorkspaceId!),options.signal??AbortSignal.timeout(15000))!==true)throw new PlatformProtocolError("denied","commercial.ack");
      }
      options.signal?.throwIfAborted();
      const lease = await transport.request("commercial.ack", { ...(options.signal?{signal:options.signal}:{}), expectedContext, body: { seq: input.seq, status: input.status, release_channel: "stable", ...(input.deliveryId ? { delivery_id: input.deliveryId } : {}) } });
      requirePlatformStatus(lease, "commercial.ack");
      try {
        const r = protocolRecord(await platformJson(lease, "commercial.ack"));
        await echo(r, lease.signal); await lease.assertCurrent();
        if (options.expectedWorkspaceId!==undefined&&r.workspace_id!==options.expectedWorkspaceId||r.binding !== "bound" || r.release_channel !== "stable" || r.seq !== input.seq || r.current_seq !== input.seq || !timestamp(r.acked_at) || typeof r.replayed !== "boolean") throw Error();
        return Object.freeze({ seq: input.seq, ackedAt: r.acked_at, replayed: r.replayed });
      } catch (error) { if (error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("unknown_outcome", "commercial.ack"); }
    },
  });
}
