import { boundedBytes } from "../write-core.js";
import { ConfigurationError } from "@vxturestudio/app-framework/contracts";
import { ProbeError } from "./probes.js";
import type { ProbeHttpSecurity } from "./http.js";
import type { createCapabilityVerificationService } from "./verification.js";
const reply=(status:number,body:unknown)=>Response.json(body,{status,headers:{"cache-control":"private, no-store","x-content-type-options":"nosniff"}});
/** Host employee session/Origin/CSRF security is mandatory; no platform credentials in this route. */
export function createCapabilityVerificationHttpHandler(service:ReturnType<typeof createCapabilityVerificationService>,security:ProbeHttpSecurity){
 return async(request:Request):Promise<Response>=>{try{
  const write=request.method==="POST";if(!write&&request.method!=="GET")return new Response(null,{status:405,headers:{allow:"GET, POST"}});
  await security.authorize(request,write);const url=new URL(request.url);
  if(!write){
   if([...url.searchParams.keys()].some(k=>!["id","requestId","target"].includes(k))||url.searchParams.getAll("id").length!==1||url.searchParams.getAll("requestId").length>1||url.searchParams.getAll("target").length>1||url.searchParams.has("target")&&url.searchParams.has("requestId"))throw new ProbeError("invalid_input");
   const id=url.searchParams.get("id")!,requestId=url.searchParams.get("requestId");
   if(url.searchParams.has("target"))return reply(200,await service.describe(id,url.searchParams.get("target")!,request.signal));
   if(requestId!==null){const result=await service.recover(id,requestId,request.signal);return result?reply(200,result):reply(404,{code:"receipt_not_found",recovery:"do_not_reexecute"});}
   return reply(200,await service.prepare(id,request.signal));
  }
  if(url.search||request.headers.get("content-type")?.split(";")[0]?.trim()!=="application/json")throw new ProbeError("invalid_input");
  let body:Record<string,unknown>;try{body=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBytes(request.body,8*1024*1024))) as Record<string,unknown>;}catch{throw new ProbeError("invalid_input");}
  if(body&&typeof body==="object"&&!Array.isArray(body)&&body.action==="reconcile"){
   if(Object.keys(body).some(k=>!["action","id","requestId"].includes(k))||typeof body.id!=="string"||typeof body.requestId!=="string")throw new ProbeError("invalid_input");
   const result=await service.reconcile(body.id,body.requestId,request.signal);return result?reply(200,result):reply(404,{code:"receipt_not_found",recovery:"do_not_reexecute"});
  }
  if(!body||typeof body!=="object"||Array.isArray(body)||Object.keys(body).some(k=>!["id","input","scopeKey","generation","requestId","confirmed"].includes(k))||typeof body.id!=="string"||typeof body.scopeKey!=="string"||!Number.isSafeInteger(body.generation)||Number(body.generation)<1||typeof body.requestId!=="string"||body.confirmed!==true)throw new ProbeError("invalid_input");
  return reply(200,await service.run(body.id,body.input as {target:string;sample:string},{scopeKey:body.scopeKey,generation:Number(body.generation)},body.requestId,true,request.signal));
 }catch(error){const code=error instanceof ProbeError?error.code:error instanceof ConfigurationError&&error.code==="denied"?"denied":"unavailable";return reply(code==="invalid_input"?400:code==="denied"?403:code==="conflict"?409:503,{code,recovery:"read_original_receipt"});}};
}
