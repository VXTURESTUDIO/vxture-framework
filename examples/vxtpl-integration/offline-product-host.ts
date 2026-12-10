import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import {
  createBoundOidcClient, createBoundProtocolRuntime, createRedisRpStore, createRedisCommercialCache,
  createPinnedOidcNetwork, customerResourceReport, workforceResourceReport,
  type RedisEvalPort, type RegisteredPlaneOptions, type ServerSession,
  parseProvisioningEvent, verifyProvisioningSignature,
} from "@vxturestudio/app-framework-server";
import {
  createPlatformTransport, createRegisteredHttpBinding, createCommercialClient,
  createProviderVisibility, createProviderResourceReader,
  type PlatformContext, type RegisteredPlatformHost,
} from "@vxturestudio/app-framework-server/platform";
import { createPostgresProductGovernance,
  type ConfigurationPgPool, type ProductGovernanceOptions,
} from "@vxturestudio/app-framework-server/operations";
import type { RegisteredAcceptanceOptions } from "@vxturestudio/app-framework-server/integration";
import { startOfflineProtocolService } from "./offline-protocol-service.js";
import { createPersistentProductServer } from "./persistent-product-server.js";
import { createOfflineStorageFixture } from "./offline-storage-fixture.js";
import { createRemoteJWKSet } from "jose";

/** Explicit offline entry. Caller supplies isolated PG/Redis and a loopback product origin.
 * No fixture is started, no key generated and no DDL run merely by importing this module.
 * Protocol responses are simulated; no result may be reported as real platform acceptance.
 */
export async function startOfflineProductHost(input: { pool: ConfigurationPgPool; redis: RedisEvalPort; schema: string; appOrigin: string }) {
  const appOrigin = new URL(input.appOrigin);
  if (appOrigin.origin !== input.appOrigin || appOrigin.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(appOrigin.hostname)) throw Error("Offline loopback origin required");
  if (!/^[a-z][a-z0-9_]{0,62}$/.test(input.schema)) throw Error("Isolated fixture schema required");
  const service = await startOfflineProtocolService();
  const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
  const seed = randomBytes(32).toString("hex"), ns = (plane: string) => hash([seed, plane]);
  const cachePartition = () => hash([seed, "stable", service.workspace, service.state.generation]);
  const startedAt = new Date().toISOString(), csrf = randomBytes(32).toString("hex"), webhookSecret = randomBytes(32).toString("hex");
  const audit: unknown[][] = []; // Fixture-only sink, never production audit storage.
  const records = audit;
  const transports = new Set<ReturnType<typeof createPlatformTransport>>();
  const costs = new Map<string, { fingerprint: string; calls: number; used: Set<string>; generation: number; stamp: string; selector: string; operation?: string; maximumTokens: number }>();
  let disposed = false, customerRequest: Request | null = null;
  const current = async () => !disposed;
  const oidcNetwork = createPinnedOidcNetwork(["/.well-known/openid-configuration", "/oidc/jwks", "/oidc/token", "/oidc/userinfo", "/oidc/session/status"].map(path => ({ publicUrl: service.origin + path, networkUrl: service.origin + path })));
  const oidcHost = (plane: "customer" | "workforce") => ({ current, async binding() {
    const value = service.registration(plane);
    return { namespace: ns(plane), registration: { issuer: service.origin, clientId: value.clientId, productCode: service.product, plane,
      redirectUri: input.appOrigin + (plane === "customer" ? "/auth/callback" : "/operations/auth/callback") },
      postLogoutRedirectUri: input.appOrigin + (plane === "customer" ? "/" : "/operations"), authorization: value.authorization,
      network: oidcNetwork,
    };
  } });
  const context = (plane: "customer" | "workforce"): PlatformContext => ({ plane, partition: ns(plane), scopeKey: hash([seed, plane, service.workspace]), generation: service.state.generation, bindingRevision: String(service.state.generation) });
  const obo = createBoundOidcClient(ns("customer"), "customer", oidcHost("customer"));
  const protocols = createBoundProtocolRuntime(ns("customer"), { current, sessions: createRedisRpStore(input.redis), commercialCache: createRedisCommercialCache(input.redis), refresh: obo.refresh, exchangeObo: obo.exchangeObo, matchesProduct: product => product === service.product });
  const matches = async (workspace: string, product: string) => !disposed && workspace === service.workspace && product === service.product;
  const entitlements = { matches, cachePartition: async () => cachePartition() };
  function registered(token: () => Promise<string>, scope: PlatformContext, authorizePaid?: (operation: string, body: Record<string, unknown>) => Promise<void>): RegisteredPlatformHost {
    const generation = scope.generation;
    return { async current() { if (disposed || generation !== service.state.generation) throw Error("Fixture generation changed"); return context(scope.plane); },
      origin: async () => service.origin,
      async authorize(operation, _context, request) {
        const url = new URL(request.url), headers = new Headers(request.headers), bearer = await token(); headers.set("authorization", "Bearer " + bearer);
        if (operation === "commercial.entitlements") { url.searchParams.set("workspace_id", service.workspace); url.searchParams.set("product", service.product); }
        if (operation === "provider.visible-set") { url.searchParams.set("workspace_id", service.workspace); url.searchParams.set("product", service.product); }
        if (request.method === "GET") return new Request(url, { method: request.method, headers, signal: request.signal });
        const body = await request.json();
        await authorizePaid?.(operation, body);
        if (operation.startsWith("atlas.")) return new Request(url, { method: request.method, headers, body: JSON.stringify({ ...body, tenantId: service.organization, workspaceId: service.workspace, applicationId: service.productId, applicationType: "fixture", userId: service.customerSubject }), signal: request.signal });
        if (operation === "runos.mcp") return new Request(url, { method: request.method, headers, body: JSON.stringify({ ...body, params: { ...body.params, _meta: { ...body.params._meta, vxture: { ...body.params._meta.vxture, delegation_token: bearer } } } }), signal: request.signal });
        return new Request(url, { method: request.method, headers, body: JSON.stringify({ ...body, workspace_id: service.workspace, product: service.product }), signal: request.signal });
      },
    };
  }
  const serviceTransport = async (purpose: "workspace" | "provisioning-read") => {
    const transport = createPlatformTransport(createRegisteredHttpBinding(registered(async () => (await obo.exchangeService(purpose === "workspace" ? service.workspace : null, purpose)).token, context("customer"))), purpose === "workspace" ? ["commercial.consume", "commercial.ack", "commercial.gauge", "commercial.entitlements"] : ["commercial.provisioning"]);
    transports.add(transport); return { transport, client: createCommercialClient(transport, { matches, matchesWorkspace: async workspace => workspace === service.workspace && !disposed }), matches: async () => !disposed };
  };
  const planes = (plane: "customer" | "workforce"): RegisteredPlaneOptions => ({ namespace: ns(plane), app: { plane, environment: "stable", appOrigin: input.appOrigin, cookieName: "fixture_" + plane }, redis: input.redis, oidc: oidcHost(plane), matchesProduct: product => product === service.product,
    ...(plane === "customer" ? { customerAccess: { async binding(session: ServerSession) { return { host: registered(async () => (await protocols.exchangeObo({ subject: session.subject, subjectToken: session.accessToken, organizationId: service.organization, workspaceId: service.workspace })).token, context("customer")), entitlements, matches: async () => !disposed }; } } } : {
      workforce: { current, async binding() { const r = service.registration("workforce"); return { namespace: ns("workforce"), issuer: service.origin, clientId: r.clientId, productId: service.productId, authorization: r.authorization }; } },
    }),
    presentation: plane === "customer" ? { customer: { resources: (commercial, workspace, scope) => customerResourceReport(commercial, workspace, service.product, scope, []) } } : {
      policy: { permits: async (_association, action) => !disposed && service.state.authorized && ["integration.read", "integration.execute"].includes(action), audit: async event => { records.push([event]); } },
      workforceResources: (raw, scope) => workforceResourceReport(raw, service.productId, "stable", scope, []),
      workforceHistory: () => { throw Error("Offline fixture history is not configured"); },
    },
  });
  const actions = ["integration.read", "integration.execute", "configuration.read", "configuration.manage", "roles.read", "roles.manage", "audit.read", "audit.export"].map(id => ({ id, roles: ["fixture_operator"], resourceType: id.startsWith("configuration.") ? "configuration" : null, effect: (id.endsWith(".manage") || id.endsWith(".execute") ? "command" : "query") as "query" | "command" }));
  const governanceOptions = async (request: Request, workforce: ReturnType<typeof createPersistentProductServer>["workforce"]): Promise<ProductGovernanceOptions> => {
    const qualification = async () => {
      const actor = await workforce.requirePermission(request, "integration.read");
      if (!actor) throw Error("Live fixture qualification required");
      return { context: context("workforce"), subject: actor.session.subject, platformEligibility: "allowed" as const, platformRevision: actor.association.revision,
        scopes: { configuration: ["product:default"], audit: ["*"] } };
    };
    return { pool: input.pool, schema: input.schema, actions,
      registry: { revision: "fixture-1", definitions: { acceptanceEnabled: { type: "boolean", default: true, merge: "and", layers: ["product"], consumer: "offline-acceptance", timing: "current_fence" } } },
      precedence: async target => [target],
      qualification: { current: qualification, resourceAllowed: async (fact, resource) => fact.scopes[resource.type]?.includes(resource.key) === true },
      http: { session: async () => { const actor = await workforce.serverContext(request); return { context: context("workforce"), authenticated: !!actor, sessionRevision: hash([actor?.id ?? "anonymous", service.state.generation]) }; }, appOrigin: async () => input.appOrigin,
        csrf: async req => { const actor = await workforce.serverContext(request); return !!actor && req.headers.get("x-csrf-token") === hash([csrf, actor.id]); } },
    };
  };
  const storage = createOfflineStorageFixture(input.pool, input.schema, ns("delivery"));
  const providerKeys = createRemoteJWKSet(new URL(service.origin + "/oidc/jwks"));
  let root: ReturnType<typeof createPersistentProductServer>;
  try { root = createPersistentProductServer({ pool: input.pool, schema: input.schema, governance: governanceOptions, customer: planes("customer"), workforce: planes("workforce"),
    business: { async apply(db, event) { await db.query('INSERT INTO "' + input.schema + '".fixture_workspace(namespace,workspace_id,tenant_id,state) VALUES($1,$2,$3,$4) ON CONFLICT(namespace,workspace_id) DO UPDATE SET state=EXCLUDED.state', [ns("delivery"), event.workspace_id, event.tenant_id, event.type]); } },
    lifecycle: { namespace: ns("delivery"), environment: "stable", cachePartition: async () => cachePartition(),
      transport: { reader: async () => (await serviceTransport("provisioning-read")).client, workspace: async workspace => { if (workspace !== service.workspace) throw Error(); return serviceTransport("workspace"); }, usage: async fact => { if (fact.workspaceId !== service.workspace) throw Error(); return { ...await serviceTransport("workspace"), channel: "stable" as const }; } },
      webhook: { verify: async (raw, header) => verifyProvisioningSignature(raw, header, [webhookSecret]), event: async raw => parseProvisioningEvent(raw, service.product), reconciliationEvent: async fact => parseProvisioningEvent({ ...fact, application: service.product }, service.product) },
    },
    async acceptance(request, workforce): Promise<RegisteredAcceptanceOptions> {
      const actor = await workforce.requirePermission(request, request.method === "GET" ? "integration.read" : "integration.execute");
      if (!actor) throw Error("Fixture employee authorization required");
      const governance = createPostgresProductGovernance(await governanceOptions(request, workforce));
      const action = request.method === "GET" ? "integration.read" : "integration.execute";
      const policy = async () => {
        try {
        const grant = await governance.permissions.resolve(action, null), config = await governance.configuration.view({ level: "product", scope: "default" });
        if (config.effective.values.acceptanceEnabled !== true) throw Error("Offline acceptance disabled by product configuration");
        return { stamp: hash([grant.stamp, config.revision, config.schemaRevision]), subject: grant.subject };
        } catch(error) { records.push([{kind:"offline_policy_rejected",code:error instanceof Error?error.message:"unknown"}]);throw error; }
      };
      const customer = customerRequest ? await root.customer.serverContext(customerRequest) : null;
      const authority = async () => {
        const latest = await workforce.requirePermission(request, request.method === "GET" ? "integration.read" : "integration.execute");
        const latestCustomer = customerRequest ? await root.customer.serverContext(customerRequest) : null;
        const local = await policy();
        records.push([{kind:"offline_authority_fence",stamp:hash([actor.id, service.state.generation, latestCustomer?.id ?? null, local.stamp]),sameActor:latest?.id===actor.id,sameToken:latest?.session.accessToken===actor.session.accessToken,sameCustomer:latestCustomer?.id===customer?.id,customerAttached:!!customer,latestCustomer:!!latestCustomer}]);
        return { context: context("workforce"), subject: latest?.session.subject ?? actor.session.subject,
          stamp: hash([actor.id, service.state.generation, latestCustomer?.id ?? null, local.stamp]),
          allowed: !!latest && !disposed && latest.id === actor.id && latest.session.accessToken === actor.session.accessToken && latestCustomer?.id === customer?.id };
      };
      return { pool: input.pool, schema: input.schema,
        host: { current: authority, allow: async () => service.state.authorized && !disposed, policy: async () => ({ revision: String(service.state.generation), maximumAttempts: 20, windowSeconds: 3600 }) },
        http: { session: async () => ({ context: context("workforce"), authenticated: (await authority()).allowed, sessionRevision: (await authority()).stamp }), appOrigin: async () => input.appOrigin, csrf: async req => req.headers.get("x-csrf-token") === hash([csrf, actor.id]) },
        report: { configured: async () => ["c1.registration", "c1.session", "c1.exchange", "workforce.access", "workforce.members", "c2.entitlements", "c3.provisioning", "c3.ack", "c3.report", "c3.reserve", "c3.gauge", "atlas.catalog", "atlas.chat", "atlas.model", "atlas.data", "runos.manifest", "runos.execution", "provider.visibility"], runtime: async () => ({ startedAt, uptimeSeconds: (Date.now() - Date.parse(startedAt)) / 1000, pending: null, unknown: null, outbox: null, lastFailure: null }) },
        standard: { configuration: async () => ({ offlineFixture: true }), identity: async () => ({ state: "authenticated", revision: String(service.state.generation) }), customerIdentity: async () => ({ state: customer ? "authenticated" : "anonymous", revision: String(service.state.generation) }),
          async customerExchange() { if (!customer) throw Error("Independent customer session required"); return { runtime: protocols, request: { subject: customer.session.subject, subjectToken: customer.session.accessToken, organizationId: service.organization, workspaceId: service.workspace } }; } },
        enabled: ["configuration", "identity", "c2", "c3", "atlas", "runos", "provider", "workforce"],
        binding: async (_context, _signal, id) => {
          if (id?.startsWith("framework.workforce.")) {
            const registration=service.registration("workforce");
            return {host:{current:async()=>context("workforce"),origin:async()=>service.origin,async authorize(_operation,_context,prepared){const body=await prepared.json();return new Request(prepared.url,{method:prepared.method,headers:{...Object.fromEntries(prepared.headers),authorization:await registration.authorization()},body:JSON.stringify({...body,product_id:service.productId,subject_token:actor.session.accessToken}),signal:prepared.signal});}},operations:["workforce.access","workforce.members"],workforce:{matchesProduct:async product=>product===service.productId,subject:async()=>actor.session.subject,environment:async()=>"stable" as const}};
          }
          if (!customer) throw Error("Independent customer acceptance session required");
          const provisioning = id === "framework.c3.provisioning", atlas = id?.includes("atlas") === true, runos = id?.includes("runos") === true, provider = id?.includes("provider") === true;
          const resourceRequest = { subject: customer.session.subject, subjectToken: customer.session.accessToken, organizationId: service.organization, workspaceId: service.workspace };
          const token = provisioning ? async () => (await obo.exchangeService(null, "provisioning-read")).token :
            async () => (await obo.exchangeResource(resourceRequest, atlas ? "atlas" : runos ? "runos" : "vxture")).token;
          const authorizePaid = async (operation: string, body: Record<string, unknown>) => {
            const rpc = body as { params?: { name?: string; arguments?: { capability_id?: string; operation?: string }; _meta?: { vxture?: { task_id?: string; call_id?: string } } } };
            if (!operation.startsWith("atlas.") && !(operation === "runos.mcp" && rpc.params?.name === "runos_invoke")) return;
            const task = String(body.taskId ?? rpc.params?._meta?.vxture?.task_id), call = String(body.requestId ?? rpc.params?._meta?.vxture?.call_id ?? task);
            const reservation = costs.get(task), local = await policy();
            if (!reservation || reservation.stamp !== local.stamp || reservation.generation !== service.state.generation || !service.state.authorized || reservation.used.has(call) || reservation.used.size >= reservation.calls) throw Error("Offline cost reservation denied");
            if (operation.startsWith("atlas.") && (body.modelCode ?? body.endpointCode ?? body.taskProfile) !== reservation.selector || operation === "runos.mcp" && (rpc.params?.arguments?.capability_id !== reservation.selector || rpc.params?.arguments?.operation !== reservation.operation)) throw Error("Offline paid target changed");
            if (operation === "atlas.chat" && (typeof body.maxTokens !== "number" || body.maxTokens > reservation.maximumTokens)) throw Error("Offline token ceiling exceeded");
            reservation.used.add(call);
          };
          return { host: registered(token, context("customer"), authorizePaid),
            operations: atlas ? ["atlas.models", "atlas.routes", "atlas.contract", "atlas.chat", "atlas.embed", "atlas.parse", "atlas.rerank"] : runos ? ["runos.manifest", "runos.mcp"] : provider ? ["provider.visible-set"] : provisioning ? ["commercial.provisioning"] : ["commercial.entitlements", "commercial.consume", "commercial.ack", "commercial.gauge"],
            ...(atlas ? { atlas: service.intelligent.contract } : {}), ...(runos ? { runos: true } : {}),
            ...(provider ? { provider: { matches, intrinsic: async () => [] } } : {}),
            commercial: { matches, matchesWorkspace: async workspace => workspace === service.workspace && !disposed }, entitlements };
        },
        catalog: {
          allow: async (id, target) => id === "c3.ack" ? target.selector === service.workspace : id.startsWith("atlas.") ? ["fixture.chat", "fixture.embedding", "fixture.rerank", "fixture.chat-route", "fixture.parse-route"].includes(target.selector) : id === "runos.execution" ? ["fixture.echo", "fixture.skill"].includes(target.selector) : target.selector === "fixture.units",
          additional: async id => id === "c3.ack" ? [{ id: "fixture-ack", label: "Offline committed workspace", selector: service.workspace }] : id === "atlas.data" ? [{ id: "fixture-parse", label: "Offline OCR route", selector: "fixture.parse-route", selectorKind: "endpoint" as const, operation: "parse", version: service.intelligent.state.modelVersion }] : [],
          presentation: async () => ({ scopeLabel: "OFFLINE FIXTURE ONLY", budgetLabel: "Simulated quota; no real cost", ready: !!customer }),
        },
        execution: {
          async permitExecution(permit) {
            if (!customer || !service.state.authorized || disposed || costs.size >= 256 || permit.calls > 2 || permit.inputBytes > 8 * 1024 * 1024 || (permit.maximumOutputTokensPerCall ?? 0) > 512) return false;
            const local = await policy();
            const previous = costs.get(permit.taskId);
            if (previous) return previous.fingerprint === permit.inputFingerprint && previous.calls === permit.calls && previous.generation === service.state.generation && previous.used.size === 0 && previous.stamp === local.stamp;
            costs.set(permit.taskId, { fingerprint: permit.inputFingerprint, calls: permit.calls, used: new Set(), generation: service.state.generation, stamp: local.stamp, selector: permit.target.selector, ...(permit.target.operation ? { operation: permit.target.operation } : {}), maximumTokens: permit.maximumOutputTokensPerCall ?? 0 });
            records.push([{ kind: "offline_cost_reservation", task: permit.taskId, fingerprint: permit.inputFingerprint, calls: permit.calls }]);
            return true;
          },
          async provisioningFact(target) {
          if (target !== "fixture-ack") throw Error("Fixture target denied");
          const db = await input.pool.connect();
          try {
            const row = (await db.query('SELECT tenant_id,seq,state FROM "' + input.schema + '".customer_lifecycle_anchor WHERE namespace=$1 AND workspace_id=$2', [ns("delivery"), service.workspace])).rows[0];
            return { workspaceId: service.workspace, seq: service.state.seq, revision: String(row?.seq ?? 0),
              effectCommitted: !!row && row.tenant_id === service.tenant && String(row.seq) === String(service.state.seq) && row.state === "provisioned" };
          } finally { db.release(); }
        } },
      };
    },
  });
  } catch (error) { disposed = true; protocols.dispose(); obo.dispose(); for (const transport of transports) transport.dispose(); await service.close(); throw error; }
  const markedRoot = Object.freeze({ ...root, async handle(request: Request) {
    const response = await root.handle(request);
    response.headers.set("x-framework-fixture", "offline-only"); return response;
  } });
  return Object.freeze({ root: markedRoot, service, audit,
    migrationSql: root.migrationSql + "\n" + storage.migrationSql,
    /** Reviewed fixture-only bootstrap statement. Never auto-run or grant the first signed-in user. */
    bootstrapRole: Object.freeze({ sql: 'INSERT INTO "' + input.schema + '".product_role_state(partition,revision,payload) VALUES($1,1,$2::jsonb) ON CONFLICT DO NOTHING',
      parameters: [ns("workforce"), JSON.stringify({ revision: 1, roles: [{ id: "fixture_operator", label: "Offline reviewed role", actions: actions.map(action => action.id) }], assignments: { [service.operatorSubject]: ["fixture_operator"] } })] }),
    /** Capture only a verified in-process customer's request, never a browser-provided token. */
    async attachCustomer(request: Request) { if (!await root.customer.serverContext(request)) throw Error("Sign in the independent fixture customer first"); customerRequest = new Request(input.appOrigin + "/auth/session", { headers: { cookie: request.headers.get("cookie") ?? "" } }); },
    /** Same-origin bootstrap for acceptance-browser.ts; returns opaque display context, never tokens. */
    async browserSession(request: Request) {
      const actor = await root.workforce.requirePermission(request, "integration.read");
      if (!actor) throw Error("Fixture employee sign-in required");
      return Object.freeze({ partition: hash([seed, actor.id]), scope: { scopeKey: context("workforce").scopeKey, generation: service.state.generation }, csrf: hash([csrf, actor.id]), fixture: "offline-only" });
    },
    /** Signed fixture delivery sent only through the same product webhook handler. */
    provisioningRequest() {
      const event = { id: randomUUID(), type: service.state.provisioned ? "tenant.provisioned" : "tenant.deprovisioned", seq: service.state.seq,
        occurred_at: Math.floor(Date.now() / 1000), workspace_id: service.workspace, tenant_id: service.tenant, application: service.product, data: {} };
      const raw = JSON.stringify(event), time = String(Math.floor(Date.now() / 1000)), signature = createHmac("sha256", webhookSecret).update(time + "." + raw).digest("hex");
      return new Request(input.appOrigin + "/api/platform/provisioning", { method: "POST", headers: { "content-type": "application/json", "x-vxture-signature": "t=" + time + ",v1=" + signature, "x-vxture-delivery": event.id, "x-vxture-event": event.type }, body: raw });
    },
    commitBusinessFact: storage.commitBusinessFact,
    /** Same consumer's provider path. Authorization precedes even the fixture's local lookup;
     * forced revocation demonstrates the whole-result discard path when validation is restored.
     */
    async readSharedResource(request: Request, revokeDuringRead = false) {
      const customer = await root.customer.serverContext(request);
      if (!customer) throw Error("Independent fixture customer required");
      const selection = { subject: customer.session.subject, subjectToken: customer.session.accessToken, organizationId: service.organization, workspaceId: service.workspace };
      const transport = createPlatformTransport(createRegisteredHttpBinding(registered(async () => (await obo.exchangeResource(selection, "vxture")).token, context("customer"))), ["provider.visible-set"]);
      transports.add(transport);
      try {
        const visibility = createProviderVisibility(transport, { matches, intrinsic: async () => [] });
        const reader = createProviderResourceReader({
          verification: async () => ({ issuer: service.origin, audience: "fixture_provider", requiredScope: "tool:fixture_provider", keys: providerKeys, operationsEnabled: false, revision: String(service.state.generation) }),
          current: async caller => caller === service.product && !disposed && (await root.customer.serverContext(request))?.id === customer.id,
        }, visibility, { matches: async caller => caller.subject === customer.session.subject && caller.workspaceId === service.workspace && !disposed });
        const ticket = await obo.exchangeResource(selection, "fixture_provider");
        const incoming = new Request(input.appOrigin + "/api/fixture/provider/retrieve", { headers: { authorization: "Bearer " + ticket.token }, signal: request.signal });
        return await reader.read(incoming, [{ type: "knowledge_base", product: service.product, workspaceId: service.workspace, ref: "fixture.kb", scope: "retrieve" }], async resources => {
          records.push([{ kind: "offline_read_authorized", count: resources.length }]);
          if (revokeDuringRead) service.intelligent.state.visible = false;
          return { fixture: "offline-only", rows: resources.map(resource => ({ ref: resource.ref, text: "Offline authorized resource" })) };
        });
      } finally { transport.dispose(); transports.delete(transport); }
    },
    async close() { await root.close(); disposed = true; protocols.dispose(); obo.dispose(); for (const transport of transports) transport.dispose(); transports.clear(); costs.clear(); customerRequest = null; await service.close(); },
  });
}
