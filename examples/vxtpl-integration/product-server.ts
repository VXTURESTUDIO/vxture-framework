import { createRegisteredPlaneApp, WorkforceError, type RegisteredPlaneOptions } from "@vxturestudio/app-framework-server";
import { createCustomerLifecycle, type CustomerLifecycleOptions } from "@vxturestudio/app-framework-server/platform";
import { bindAcceptanceServer, acceptancePaths } from "./acceptance-server.js";
import type { RegisteredAcceptanceOptions } from "@vxturestudio/app-framework-server/integration";
import { createPostgresProductGovernance, type ProductGovernanceOptions } from "@vxturestudio/app-framework-server/operations";

export interface ProductServerHost {
  readonly customer: RegisteredPlaneOptions;
  readonly workforce: RegisteredPlaneOptions;
  readonly lifecycle: CustomerLifecycleOptions;
  /** Host verifies this request using workforce.serverContext/requirePermission, then supplies
   * request-local authority, CSRF, vault binding, acceptance/cost policies and persistent PG pool.
   */
  acceptance(request: Request, workforce: ReturnType<typeof createRegisteredPlaneApp>): Promise<RegisteredAcceptanceOptions>;
  governance?(request:Request,workforce:ReturnType<typeof createRegisteredPlaneApp>):Promise<ProductGovernanceOptions>;
}
/** Consumer root, not a deployable Framework BFF. Product mounts the returned handler and schedules
 * workers itself. Only fixed framework route families are dispatched here; no browser worker route.
 */
export function createProductServer(host: ProductServerHost) {
  if (host.customer.app.plane !== "customer" || host.workforce.app.plane !== "workforce" || host.customer.namespace === host.workforce.namespace ||
    host.customer.app.cookieName === host.workforce.app.cookieName || host.customer.app.appOrigin !== host.workforce.app.appOrigin ||
    host.lifecycle.environment !== host.customer.app.environment || host.lifecycle.namespace === host.workforce.namespace) throw Error("Independent plane bindings required");
  const customer = createRegisteredPlaneApp(host.customer);
  let workforce: ReturnType<typeof createRegisteredPlaneApp> | undefined;
  let lifecycle: ReturnType<typeof createCustomerLifecycle> | undefined;
  try {
    workforce = createRegisteredPlaneApp(host.workforce);
    lifecycle = createCustomerLifecycle(host.lifecycle);
  } catch (error) { customer.dispose(); workforce?.dispose(); lifecycle?.dispose(); throw error; }
  const operations = workforce, background = lifecycle;
  const acceptance = bindAcceptanceServer(request => host.acceptance(request, operations));
  let disposed = false, closing = false;
  const pending = new Set<Promise<unknown>>();
  const guard = () => { if (disposed || closing) throw Error("Product consumer stopped"); };
  const track = <T>(work: () => Promise<T>): Promise<T> => {
    guard(); const promise = Promise.resolve().then(work); pending.add(promise);
    void promise.then(() => pending.delete(promise), () => pending.delete(promise)); return promise;
  };
  const dispose = () => { disposed = true; customer.dispose(); operations.dispose(); background.dispose(); };
  return Object.freeze({
    customer, workforce: operations,
    handle(request: Request): Promise<Response> { return track(async () => {
      guard(); const path = new URL(request.url).pathname;
      if (["/api/operations/configuration", "/api/operations/roles", "/api/operations/audit"].includes(path)) {
        if (!host.governance) return Response.json({ code: "module_not_configured" }, { status: 503, headers: { "cache-control": "no-store" } });
        const governance = createPostgresProductGovernance(await host.governance(request,operations));
        return path.endsWith("/configuration") ? governance.configurationHttp(request) : path.endsWith("/roles") ? governance.rolesHttp(request) : governance.auditHttp(request);
      }
      if (path === acceptancePaths.report || path === acceptancePaths.verification) {
        if (!["GET", "POST"].includes(request.method)) return new Response(null, { status: 405, headers: { allow: "GET, POST", "cache-control": "no-store" } });
        const actor = await operations.requirePermission(request, request.method === "GET" ? "integration.read" : "integration.execute");
        if (!actor) return Response.json({ code: "denied" }, { status: 403, headers: { "cache-control": "private, no-store" } });
        return acceptance(request);
      }
      if (path === "/api/platform/provisioning") return background.handle(request);
      if (path.startsWith("/operations/auth/") || path.startsWith("/api/operations/")) return operations.handle(request);
      if (path.startsWith("/auth/") || path === "/api/access" || path === "/api/resources") return customer.handle(request);
      return new Response(null, { status: 404 });
    }).catch(error => {
      const code = error instanceof WorkforceError ? error.code : "unavailable";
      return Response.json({ code }, { status: code === "denied" ? 403 : code === "conflict" ? 409 : 503,
        headers: { "cache-control": "private, no-store", "x-content-type-options": "nosniff" } });
    }); },
    workers: Object.freeze({
      drain: (limit = 50) => track(() => background.drain(limit)),
      reconcile: (pages = 100) => track(() => background.reconcile(pages)),
      flush: (limit = 50, signal?: AbortSignal) => track(() => background.flush(limit, signal)),
    }),
    /** Host calls inside the same durable transaction as its business fact. */
    recordUsage: (fact: Parameters<typeof background.record>[0]) => track(() => background.record(fact)),
    /** Stop the host scheduler/listener first. Open auth SSE streams close on final dispose. */
    async close() { closing = true; await Promise.allSettled([...pending]); dispose(); },
    dispose,
  });
}
