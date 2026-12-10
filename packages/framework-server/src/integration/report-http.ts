import { ConfigurationError } from "@vxturestudio/app-framework/contracts";
import { boundedBytes } from "../write-core.js";
import { ProbeError } from "./probes.js";
import type { createOperationsReportService } from "./report.js";
import type { ProbeHttpSecurity } from "./http.js";
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"private, no-store","x-content-type-options":"nosniff"}});
/** Host mounts one thin route with current employee session, origin and CSRF security.
 * GET is an explicit report refresh; POST invokes an allowlisted durable probe only.
 * No endpoint, credentials, plane, subject or workspace can be selected in the request body.
 */
export function createOperationsReportHttpHandler(service:ReturnType<typeof createOperationsReportService>,security:ProbeHttpSecurity){
  return async(request:Request):Promise<Response>=>{
    try{
      const write=request.method==="POST";
      if(!write&&request.method!=="GET")return new Response(null,{status:405,headers:{allow:"GET, POST","cache-control":"no-store"}});
      await security.authorize(request,write);
      const url=new URL(request.url);
      if(!write){
        if(!url.search)return reply(200,await service.read(AbortSignal.any([request.signal,AbortSignal.timeout(60000)])));
        if(url.searchParams.has("check")){
          const ids=url.searchParams.getAll("check");
          if([...url.searchParams.keys()].some(k=>k!=="check")||ids.length>100)throw new ProbeError("invalid_input");
          return reply(200,await service.read(request.signal,ids));
        }
        if([...url.searchParams.keys()].some(k=>!["id","requestId"].includes(k))||url.searchParams.getAll("id").length!==1||url.searchParams.getAll("requestId").length!==1)throw new ProbeError("invalid_input");
        const result=await service.findRequest(url.searchParams.get("id")!,url.searchParams.get("requestId")!,request.signal);
        return result?reply(200,result):reply(404,{code:"receipt_not_found",recovery:"do_not_reexecute"});
      }
      if(url.search)throw new ProbeError("invalid_input");
      if(request.headers.get("content-type")?.split(";")[0]?.trim()!=="application/json")throw new ProbeError("invalid_input");
      let raw:Record<string,unknown>;
      try{const parsed:unknown=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBytes(request.body,8192)));if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw Error();raw=parsed as Record<string,unknown>;}catch{throw new ProbeError("invalid_input");}
      if(Object.keys(raw).some(k=>!["id","requestId","confirmed"].includes(k))||typeof raw.id!=="string"||typeof raw.requestId!=="string"||! /^[A-Za-z0-9_-]{8,128}$/.test(raw.requestId)||typeof raw.confirmed!=="boolean")throw new ProbeError("invalid_input");
      return reply(200,await service.run(raw.id,raw.requestId,raw.confirmed,request.signal));
    }catch(error){const code=error instanceof ProbeError?error.code:error instanceof ConfigurationError&&error.code==="denied"?"denied":"unavailable";return reply(code==="invalid_input"?400:code==="denied"?403:code==="conflict"?409:503,{code,recovery:"read_original_receipt"});}
  };
}
