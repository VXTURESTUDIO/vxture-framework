import { OPERATIONS_DIAGNOSTIC_CHECKS, PLANNED_VERIFICATION_IDS } from "@vxturestudio/app-framework/contracts";
export const dynamic = "force-dynamic";
/** Local showcase observation only. Never probes the platform or supplies employee authority. */
export async function GET(request:Request):Promise<Response>{
  const url=new URL(request.url);
  if(process.env.NODE_ENV!=="development"||!["localhost","127.0.0.1","[::1]"].includes(url.hostname)||url.search)return new Response(null,{status:404});
  const now=Date.now();
  return Response.json({schemaVersion:1,scopeKey:"frame-workforce",generation:1,observedAt:new Date(now).toISOString(),observations:OPERATIONS_DIAGNOSTIC_CHECKS.map(c=>({id:c.id,state:"not_configured",observedAt:null,detail:PLANNED_VERIFICATION_IDS.includes(c.id)?"verification_planned":"module_not_configured"})),runtime:{startedAt:new Date(now-process.uptime()*1000).toISOString(),uptimeSeconds:process.uptime(),pending:null,unknown:null,outbox:null,lastFailure:null}},{headers:{"cache-control":"private, no-store","x-content-type-options":"nosniff"}});
}
