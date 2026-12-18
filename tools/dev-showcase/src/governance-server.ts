import { randomBytes, randomUUID } from "node:crypto";
import { ConfigurationError, ProductContentError, effectiveConfiguration, resolveProductCapabilities, type Plane, type ConfigurationLayer, type ProductContentVersion, type ProductContentReceipt } from "@vxturestudio/app-framework/contracts";
import { createConfigurationService, createProductRoleService, createWorkspaceRoleService, createProductContentService, createAuditService, AuditError, effectiveProductActions, effectiveWorkspaceActions, ProductRoleError, type ConfigurationStore, type ConfigurationTarget, type ConfigurationVersion, type ConfigurationPreview, type ConfigurationReceipt, type ProductRoleState, type ProductRoleStore, type ProductRoleCommand, type RoleReceipt } from "@vxturestudio/app-framework-server/operations";
import { governanceRegistry, configurationPresentation, initialProductValues, sampleOperationsActor, sampleOperationsMember, sampleWorkspaceActor, sampleWorkspaceMember, operationsActions, workspaceActions, productCapabilities } from "./governance-model";
type Audit = {
    id: string;
    plane: Plane;
    scope: string;
    subject: string;
    action: string;
    revision: number;
    requestId: string;
    createdAt: string;
};
type Data = {
    content: Map<string, ProductContentVersion<{body:string}>[]>;
    contentReceipts: Map<string,{hash:string;receipt:ProductContentReceipt}>;
    profiles: Map<string, ConfigurationLayer>;
    versions: Map<string, ConfigurationVersion[]>;
    previews: Map<string, ConfigurationPreview>;
    configReceipts: Map<string, ConfigurationReceipt>;
    roles: Map<string, ProductRoleState>;
    roleReceipts: Map<string, RoleReceipt>;
    audit: Audit[];
};
type Session = {
    id: string;
    generation: number;
    expires: number;
    data: Data;
    queue: Promise<unknown>;
    conflicts: Set<string>;
};
const symbol = Symbol.for("vxture.framework.showcase.governance"), host = globalThis as typeof globalThis & {
    [symbol]?: Map<string, Session>;
}, sessions: Map<string, Session> = host[symbol] ??= new Map();
const origins = new Set(["http://127.0.0.1:4117", "http://localhost:4117"]), targetKey = (target: ConfigurationTarget) => target.level + ":" + target.scope;
const roleKey = (plane: Plane, workspace: string) => plane === "workforce" ? "product-operators" : "workspace:" + workspace;
/** Transactional in-memory port for internal development only. A thrown callback never commits its snapshot. */
async function transaction<T>(session: Session, work: (data: Data) => Promise<T>): Promise<T> {
    const previous = session.queue;
    let release!: () => void;
    session.queue = new Promise<void>(resolve => { release = resolve; });
    await previous;
    const draft = structuredClone(session.data);
    try {
        const result = await work(draft);
        session.data = draft;
        return result;
    }
    finally {
        release();
    }
}
function roles(plane: Plane): ProductRoleState {
    const actor = plane === "workforce" ? sampleOperationsActor : sampleWorkspaceActor, member = plane === "workforce" ? sampleOperationsMember : sampleWorkspaceMember, actions = plane === "workforce" ? operationsActions : workspaceActions;
    return { revision: 1, roles: [{ id: "administrator", label: plane === "workforce" ? "\u4ea7\u54c1\u8fd0\u8425\u7ba1\u7406\u5458" : "\u7a7a\u95f4\u4e1a\u52a1\u7ba1\u7406\u5458", actions }, { id: "reader", label: "\u53ea\u8bfb\u6210\u5458", actions: actions.filter(a => a.endsWith(".read")) }], assignments: { [actor]: ["administrator"], [member]: ["reader"] } };
}
function newSession(): Session {
    const id = randomBytes(24).toString("hex"), generation = Date.now(), now = new Date().toISOString(), target = { level: "product", scope: "sample-product" };
    const version: ConfigurationVersion = { ...target, revision: 1, values: initialProductValues, schemaRevision: governanceRegistry.revision, createdAt: now, createdBy: sampleOperationsActor, note: "\u672c\u5730\u6837\u672c\u57fa\u7ebf", restoredFrom: null };
    return { id, generation, expires: Date.now() + 86400000, queue: Promise.resolve(), conflicts: new Set(), data: { content:new Map(), contentReceipts:new Map(), profiles: new Map([[targetKey(target), { ...target, revision: 1, values: initialProductValues }]]), versions: new Map([[targetKey(target), [version]]]), previews: new Map(), configReceipts: new Map(), roles: new Map([[roleKey("workforce", ""), roles("workforce")], [roleKey("customer", "organization-default"), roles("customer")], [roleKey("customer", "personal-default"), roles("customer")]]), roleReceipts: new Map(), audit: [] } };
}
export async function showcaseGovernance(request: Request, plane: Plane): Promise<Response> {
    const url = new URL(request.url), origin = "http://" + (request.headers.get("host") ?? url.host);
    if (process.env.NODE_ENV !== "development" || !origins.has(url.origin) || !origins.has(origin))
        return new Response(null, { status: 404 });
    const headers: Record<string, string> = { "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-framework-sample": "local-governance-no-platform-authority" };
    const reply = (value: unknown, status = 200) => Response.json(value, { status, headers });
    if (!["GET", "POST"].includes(request.method))
        return reply({}, 405);
    if (request.method === "POST" && (request.headers.get("origin") !== origin || request.headers.get("content-type")?.split(";")[0] !== "application/json" || ![null, "same-origin", "none"].includes(request.headers.get("sec-fetch-site"))))
        return reply({}, 403);
    const query = Object.fromEntries(url.searchParams), keys = [...url.searchParams.keys()];
    if (new Set(keys).size !== keys.length || keys.some(k => !["operation", "workspace", "scenario"].includes(k)))
        return reply({}, 400);
    const operation = query.operation ?? "configuration", workspace = query.workspace ?? "organization-default", scenario = query.scenario ?? "normal";
    if (!["organization-default", "personal-default"].includes(workspace) || !["normal", "readonly", "denied", "conflict", "unknown", "unavailable", "audit_failure"].includes(scenario))
        return reply({}, 400);
    const cookies = (request.headers.get("cookie") ?? "").split(";").map(c => c.trim()).filter(c => c.startsWith("vxf_governance="));
    const token = cookies.length === 1 ? cookies[0]!.slice(15) : "";
    for (const [id, s] of sessions)
        if (s.expires < Date.now())
            sessions.delete(id);
    let sample = sessions.get(token);
    if (!sample) {
        if (operation !== "bootstrap" || request.method !== "GET")
            return reply({ code: "denied" }, 401);
        if (sessions.size >= 100)
            return reply({}, 503);
        sample = newSession();
        sessions.set(sample.id, sample);
        headers["set-cookie"] = "vxf_governance=" + sample.id + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400";
    }
    const session = sample, level = plane === "workforce" ? "product" : "workspace", scope = plane === "workforce" ? "sample-product" : workspace, target = { level, scope }, actor = plane === "workforce" ? sampleOperationsActor : sampleWorkspaceActor, actorKey = roleKey(plane, workspace), actions = plane === "workforce" ? operationsActions : workspaceActions;
    // Hot-reloaded old sample sessions acquire new empty product-owned collections.
    session.data.content ??= new Map(); session.data.contentReceipts ??= new Map();
    const context = { plane, partition: "sample:" + session.id + ":configuration", scopeKey: "governance:" + session.id + ":" + actorKey, generation: session.generation, bindingRevision: "1" };
    const displayContext = { plane: context.plane, scopeKey: context.scopeKey, generation: context.generation };
    if (operation === "bootstrap")
        return reply({ context: displayContext, sample: true });
    if (scenario === "unavailable")
        return reply({ code: "unavailable" }, 503);
    const granted = () => { const state = session.data.roles.get(actorKey)!; return plane === "workforce" ? effectiveProductActions(state, actor, scenario !== "denied") : effectiveWorkspaceActions(state, actor, scenario !== "denied"); };
    const permitted = (action: string, write = false) => granted().includes(action) && !(write && scenario === "readonly");
    const readAction = plane === "workforce" ? "configuration.read" : "workspace.settings.read", writeAction = plane === "workforce" ? "configuration.manage" : "workspace.settings.manage";
    const store: ConfigurationStore = { transaction: (_partition, work) => transaction(session, async (data) => work({
            async lock(t) { if (targetKey(t) !== targetKey(target))
                throw new ConfigurationError("denied"); },
            async current(t) { return data.profiles.get(targetKey(t)) ?? null; },
            async layers(t) { const parent = data.profiles.get("product:sample-product")!; return t.level === "product" ? [parent] : [parent, data.profiles.get(targetKey(t)) ?? { ...t, revision: 0, values: {} }]; },
            async history(t, before, limit) { return (data.versions.get(targetKey(t)) ?? []).filter(v => before === null || v.revision < before).sort((a, b) => b.revision - a.revision).slice(0, limit); },
            async version(t, rev) { return data.versions.get(targetKey(t))?.find(v => v.revision === rev) ?? null; },
            async savePreview(t, p) { if (data.previews.size >= 200)
                data.previews.clear(); data.previews.set(targetKey(t) + ":" + p.token, p); },
            async preview(t, token) { return data.previews.get(targetKey(t) + ":" + token) ?? null; },
            async receipt(subject, id) { return data.configReceipts.get(subject + ":" + id) ?? null; },
            async commit(input) {
                const key = targetKey(input.target);
                if ((data.profiles.get(key)?.revision ?? 0) !== input.expectedRevision)
                    throw new ConfigurationError("conflict");
                data.profiles.set(key, { ...input.target, revision: input.version.revision, values: input.version.values });
                data.versions.set(key, [...(data.versions.get(key) ?? []), input.version]);
                data.configReceipts.set(input.subject + ":" + input.requestId, { requestHash: input.requestHash, revision: input.version.revision, recordedAt: input.version.createdAt });
                if (scenario === "audit_failure")
                    throw new ConfigurationError("unavailable");
                data.audit.push({ id: randomUUID(), plane, scope, subject: actor, action: input.version.restoredFrom === null ? "configuration.publish" : "configuration.restore", revision: input.version.revision, requestId: input.requestId, createdAt: input.version.createdAt });
                for (const id of data.previews.keys())
                    if (id.startsWith(key + ":"))
                        data.previews.delete(id);
            },
        })) };
    const configuration = createConfigurationService(governanceRegistry, store, { async resolve(t, write) { if (targetKey(t) !== targetKey(target) || !permitted(write ? writeAction : readAction, write))
            throw new ConfigurationError("denied"); return { context, subject: actor, stamp: "role:" + session.data.roles.get(actorKey)!.revision + ":" + scenario, permitted: true }; } });
    const roleStore: ProductRoleStore = { transaction: (_partition, work) => transaction(session, async (data) => work({ async current() { return data.roles.get(actorKey)!; }, async receipt(subject, id) { return data.roleReceipts.get(actorKey + ":" + subject + ":" + id) ?? null; }, async commit(state, command, authority, hash) {
                if (state.revision !== data.roles.get(actorKey)!.revision + 1 || authority.context.scopeKey !== context.scopeKey)
                    throw new ProductRoleError("conflict");
                // Sample bootstrap administrator is a reviewed fixture; the interactive sample cannot remove its own management grants.
                if (command.change.kind === "assign" && command.change.subject === actor || command.change.kind === "put" && command.change.role.id === "administrator")
                    throw new ProductRoleError("denied");
                data.roles.set(actorKey, state);
                data.roleReceipts.set(actorKey + ":" + actor + ":" + command.requestId, { hash, revision: state.revision });
                if (scenario === "audit_failure")
                    throw new ProductRoleError("unavailable");
                data.audit.push({ id: randomUUID(), plane, scope, subject: actor, action: "roles." + command.change.kind, revision: state.revision, requestId: command.requestId, createdAt: new Date().toISOString() });
            } })) };
    const rolesService = (plane === "workforce" ? createProductRoleService : createWorkspaceRoleService)(actions, roleStore, { async resolve(write) { const required = plane === "workforce" ? write ? "roles.manage" : "roles.read" : write ? "workspace.roles.manage" : "workspace.roles.read"; if (!permitted(required, write))
            throw new ProductRoleError("denied"); return { context: { ...context, partition: "sample:" + session.id + ":" + actorKey }, subject: actor, stamp: "sample-authority:" + scenario, allowed: true, localRevision: session.data.roles.get(actorKey)!.revision, grantableActions: granted() }; }, async recheck() { return scenario !== "denied"; }, async memberAllowed(subject) { return subject === sampleWorkspaceActor || subject === sampleWorkspaceMember; } });
    const contentService=createProductContentService<{body:string}>({transaction:(_context,work)=>transaction(session,async data=>work({
      async list(){return [...data.content.values()].map(versions=>versions.at(-1)!).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));},
      async current(id){return data.content.get(id)?.at(-1)??null;},async history(id){return [...(data.content.get(id)??[])].reverse();},
      async receipt(subject,id){return data.contentReceipts.get(subject+":"+id)??null;},
      async commit(input){const versions=data.content.get(input.version.id)??[];if((versions.at(-1)?.revision??0)!==input.expectedRevision)throw new ProductContentError("conflict");if(versions.length>=100||!versions.length&&data.content.size>=200)throw new ProductContentError("unavailable");data.content.set(input.version.id,[...versions,input.version]);data.contentReceipts.set(actor+":"+input.command.requestId,{hash:input.hash,receipt:input.receipt});if(scenario==="audit_failure")throw new ProductContentError("unavailable");data.audit.push({id:randomUUID(),plane,scope,subject:actor,action:"content."+input.command.kind,revision:input.version.revision,requestId:input.command.requestId,createdAt:input.version.updatedAt});},
    }))},{async resolve(action){return {context,subject:actor,stamp:"content-role:"+session.data.roles.get(actorKey)!.revision+":"+scenario,allowed:plane==="workforce"&&permitted(action==="read"?"content.read":"content.manage",action!=="read")};},parse(raw){const v=raw as {body:string};if(!v||typeof v.body!=="string"||v.body.length>20000||Object.keys(v).some(k=>k!=="body"))throw new ProductContentError("invalid_input");return {body:v.body};}});
    const auditService=createAuditService({async page(_context,resources,q){
      const entries=session.data.audit.filter(e=>e.plane===plane&&e.scope===scope).map(e=>({id:e.id,occurredAt:e.createdAt,subject:e.subject,action:e.action,resourceType:e.action.split(".")[0]!,resourceKey:scope,result:"succeeded" as const,correlationId:e.requestId,revision:String(e.revision)})).filter(e=>Date.parse(e.occurredAt)>=Date.parse(q.from)&&Date.parse(e.occurredAt)<Date.parse(q.until)&&(!q.action||e.action===q.action)&&(!q.resourceType||e.resourceType===q.resourceType)&&(resources===null||resources.includes(e.resourceKey))).sort((a,b)=>b.occurredAt.localeCompare(a.occurredAt)||b.id.localeCompare(a.id));
      const after=q.cursor?entries.findIndex(e=>e.id===q.cursor)+1:0;if(q.cursor&&after===0)throw new AuditError("invalid_input");const items=entries.slice(after,after+(q.limit??50));return {items,nextCursor:after+items.length<entries.length?items.at(-1)!.id:null};
    }},{async resolve(exporting){return {context,subject:actor,stamp:"audit:"+session.data.roles.get(actorKey)!.revision+":"+scenario,allowed:plane==="workforce"&&permitted(exporting?"audit.export":"audit.read"),resourceKeys:[scope]};}});
    try {
        if (request.method === "GET") {
            if (operation === "overview" && plane === "workforce") {
                const observedAt = new Date().toISOString();
                const denied = { state: "denied", observedAt: null, data: null } as const;
                const unconfigured = { state: "not_configured", observedAt: null, data: null } as const;
                let config;
                let capabilityFacts: unknown = denied;
                try { const value = await configuration.view(target); config = { state: "ready", observedAt, data: { revision: value.revision } }; const views=resolveProductCapabilities(productCapabilities,value.effective.values); capabilityFacts={state:"ready",observedAt,data:{total:views.length,enabled:views.filter(v=>v.state==="enabled").length}}; }
                catch (error) { config = error instanceof ConfigurationError && error.code === "denied" ? denied : { state: "unavailable", observedAt: null, data: null }; capabilityFacts = config; }
                const changes = permitted("audit.read") ? { state: "ready", observedAt, data: { items: session.data.audit.filter(e => e.plane === plane && e.scope === scope).slice(-20).reverse().map(e => ({ id: e.id, label: (e.action.startsWith("configuration.") ? "\u914d\u7f6e\u7248\u672c v" : e.action.startsWith("content.") ? "\u5185\u5bb9\u7248\u672c v" : "\u89d2\u8272\u7248\u672c v") + e.revision + (e.action.endsWith("restore") ? " \u5df2\u6062\u590d" : " \u5df2\u66f4\u65b0"), occurredAt: e.createdAt, requestId: e.requestId, destination: e.action.startsWith("configuration.") ? "config-versions" : e.action.startsWith("content.")?"content":"permissions" })) } } : denied;
                let contentFacts:unknown=denied;try{const rows=await contentService.list();contentFacts={state:"ready",observedAt,data:{published:rows.filter(r=>r.published!==null).length,drafts:rows.filter(r=>r.state==="draft").length}};}catch{}
                // Capability/content/runtime ports are not bound yet; never synthesize zeros or healthy signals.
                return reply({ schemaVersion: 1, scopeKey: context.scopeKey, generation: context.generation, capabilities: capabilityFacts, content: contentFacts, configuration: config, runtime: scenario === "denied" ? denied : unconfigured, audit: changes });
            }
            if (operation === "capabilities" && plane === "workforce") {
                const value=await configuration.view(target);
                return reply({scopeKey:context.scopeKey,generation:context.generation,revision:value.revision,registry:governanceRegistry,values:value.effective.values,definitions:productCapabilities,actions:[...operationsActions,...workspaceActions]});
            }
            if(operation==="content"&&plane==="workforce")return reply(await contentService.list(request.signal));
            if(operation==="runtime"&&plane==="workforce"){
              if(!permitted("configuration.read"))throw new ConfigurationError("denied");const observedAt=new Date().toISOString();await configuration.view(target);
              return reply({scopeKey:context.scopeKey,generation:context.generation,dependencies:[{id:"governance",label:"\u914d\u7f6e\u4e0e\u7248\u672c\u5b58\u50a8",detail:"\u672c\u5730\u5185\u5b58\u4e8b\u52a1\u6837\u672c\uff0c\u5df2\u5b9e\u9645\u8bfb\u53d6\u5f53\u524d\u7248\u672c",state:"healthy",observedAt},...[["database","\u4ea7\u54c1\u6570\u636e\u5e93"],["cache","\u4ea7\u54c1\u7f13\u5b58"],["models","\u6a21\u578b\u670d\u52a1"],["tools","\u5de5\u5177\u670d\u52a1"],["delivery","\u4e8b\u4ef6\u6295\u9012"]].map(([id,label])=>({id,label,detail:"\u72ec\u7acb\u5065\u5eb7\u63a2\u9488\u672a\u7ed1\u5b9a",state:"unknown",observedAt:null}))],activity:{state:"not_configured",observedAt:null,data:null},events:{state:"not_configured",observedAt:null,data:null}});
            }
            if (operation === "configuration")
                return reply({ ...await configuration.view(target), context: displayContext, level, scope, label: plane === "workforce" ? "\u4ea7\u54c1\u5168\u5c40" : workspace === "personal-default" ? "\u4e2a\u4eba\u5de5\u4f5c\u533a" : "\u9ed8\u8ba4\u5de5\u4f5c\u533a", registry: governanceRegistry, presentation: configurationPresentation, canManage: permitted(writeAction, true) });
            if (operation === "history")
                return reply((await configuration.history(target)).items);
            if (operation === "roles") {
                const value = await rolesService.read();
                return reply({ ...value, id: "roles", revision: String(value.revision), context: displayContext, domain: plane, canManage: permitted(plane === "workforce" ? "roles.manage" : "workspace.roles.manage", true), grantableActions: granted(), members: [{ subject: actor, name: "Stone", protected: true }, { subject: plane === "workforce" ? sampleOperationsMember : sampleWorkspaceMember, name: plane === "workforce" ? "\u8fd0\u8425\u534f\u4f5c\u5458" : "\u7a7a\u95f4\u534f\u4f5c\u6210\u5458", protected: false }], qualified: scenario !== "denied" });
            }
            if (operation === "audit") {
                if (!permitted(plane === "workforce" ? "audit.read" : "workspace.settings.read"))
                    throw new ConfigurationError("denied");
                return reply(session.data.audit.filter(e => e.plane === plane && e.scope === scope).slice(-100).reverse());
            }
            return reply({}, 400);
        }
        const text = await request.text();
        if (text.length > 65536)
            return reply({}, 400);
        const body = JSON.parse(text);
        if(operation==="audit-query"||operation==="audit-export"){
          if(!body||Object.keys(body).some(k=>k!=="filter"))return reply({},400);
          return reply(operation==="audit-query"?await auditService.query(body.filter,request.signal):await auditService.export(body.filter,5000,request.signal));
        }
        if(operation.startsWith("content-")&&plane==="workforce"){
          if(!body||Object.keys(body).some(k=>k!=="command"&&k!=="id"))return reply({},400);
          if(operation==="content-history")return reply(await contentService.history(body.id,request.signal));
          if(operation==="content-reconcile")return reply(await contentService.reconcile(body.command,request.signal));
          if(operation==="content-apply"){const receipt=await contentService.apply(body.command,request.signal);return scenario==="unknown"?reply({code:"unknown_outcome"},503):reply(receipt);}
          return reply({},400);
        }
        if (!body || Array.isArray(body) || typeof body !== "object")
            return reply({}, 400);
        if (operation === "role-apply" || operation === "role-reconcile") {
            if (Object.keys(body).join() !== "command")
                return reply({}, 400);
            const command = body.command as ProductRoleCommand;
            const result = operation === "role-apply" ? await rolesService.apply(command) : await rolesService.reconcile(command);
            if (operation === "role-apply" && scenario === "unknown")
                return reply({ code: "unknown_outcome" }, 503);
            return reply(result);
        }
        if (Object.keys(body).some(k => !["command", "token"].includes(k)) || !body.command || body.command.target?.level !== level || body.command.target?.scope !== scope)
            return reply({ code: "denied" }, 403);
        if (operation === "preview")
            return reply(await configuration.preview(body.command));
        if (operation === "reconcile")
            return reply(await configuration.reconcile(body.command));
        if (operation === "apply") {
            if (scenario === "conflict" && !session.conflicts.has(targetKey(target))) {
                session.conflicts.add(targetKey(target));
                await transaction(session, async (data) => { const current = data.profiles.get(targetKey(target)); data.profiles.set(targetKey(target), { ...target, revision: (current?.revision ?? 0) + 1, values: { ...current?.values, "work.mode": "focused" } }); });
            }
            const result = await configuration.apply(body.command, body.token);
            if (scenario === "unknown")
                return reply({ code: "unknown_outcome" }, 503);
            return reply(result);
        }
        return reply({}, 400);
    }
    catch (error) {
        const code = error instanceof ConfigurationError || error instanceof ProductRoleError || error instanceof ProductContentError || error instanceof AuditError ? error.code : "unavailable";
        return reply({ code }, code === "denied" ? 403 : code === "conflict" || code === "in_use" ? 409 : code === "not_found" ? 404 : ["invalid_input", "invalid_value", "unknown_key", "forbidden_layer", "unchanged"].includes(code) ? 400 : 503);
    }
}

/** Same evaluator used by the configuration preview. Sample policy is never platform authority. */
export function readSampleWorkPolicy(request: Request, workspace: string) {
    if (process.env.NODE_ENV !== "development" || !origins.has(new URL(request.url).origin) || !["organization-default", "personal-default"].includes(workspace)) throw new ConfigurationError("denied");
    const cookies = (request.headers.get("cookie") ?? "").split(";").map(v => v.trim()).filter(v => v.startsWith("vxf_governance="));
    const token = cookies.length === 1 ? cookies[0]!.slice(15) : "", session = sessions.get(token);
    if (cookies.length && (!session || session.expires < Date.now())) throw new ConfigurationError("denied");
    const product = session?.data.profiles.get("product:sample-product") ?? { level: "product", scope: "sample-product", revision: 1, values: initialProductValues };
    const space = session?.data.profiles.get("workspace:" + workspace) ?? { level: "workspace", scope: workspace, revision: 0, values: {} };
    const effective = effectiveConfiguration(governanceRegistry, [product, space]);
    if (effective.values["work.executionEnabled"] !== true) throw new ConfigurationError("denied");
    if (session && !effectiveWorkspaceActions(session.data.roles.get(roleKey("customer", workspace))!, sampleWorkspaceActor, true).includes("work.execute")) throw new ConfigurationError("denied");
    return { productRevision: product.revision, workspaceRevision: space.revision, parallelLimit: effective.values["work.parallelLimit"] as number, reviewRequired: effective.values["work.reviewRequired"] as boolean, timeoutSeconds: effective.values["runtime.timeoutSeconds"] as number };
}
