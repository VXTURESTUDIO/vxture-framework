import { createRegisteredPlatformAcceptance, type RegisteredAcceptanceOptions } from "@vxturestudio/app-framework-server/integration";

export const acceptancePaths = Object.freeze({
  report: "/api/operations/integration/report",
  verification: "/api/operations/integration/verification",
});

/** Host root creates request-bound session/vault adapters. Pool/schema may be shared; actor state may not.
 * The supplied options contain only host facts/policies, never implementations of platform HTTP.
 */
export function bindAcceptanceServer(resolve: (request: Request) => Promise<RegisteredAcceptanceOptions>) {
  return async (request: Request): Promise<Response> => {
    const path = new URL(request.url).pathname;
    if (path !== acceptancePaths.report && path !== acceptancePaths.verification) return new Response(null, { status: 404 });
    let runtime: ReturnType<typeof createRegisteredPlatformAcceptance> | undefined;
    try {
      runtime = createRegisteredPlatformAcceptance(await resolve(request));
      return await (path === acceptancePaths.report ? runtime.reportHttp(request) : runtime.verificationHttp(request));
    } catch {
      return Response.json({ code: "unavailable", recovery: "read_original_receipt" }, { status: 503, headers: { "cache-control": "private, no-store" } });
    } finally {
      // These handlers return bounded JSON, not an open SSE stream. Keep no request actor alive.
      runtime?.dispose();
    }
  };
}

/** Reviewed migration plan only. Pass to product db-init; never execute at request/startup. */
export function acceptanceMigration(options: RegisteredAcceptanceOptions): string {
  const runtime = createRegisteredPlatformAcceptance(options);
  try { return runtime.migrationSql; } finally { runtime.dispose(); }
}
