import { AuditError, type ProductAuditQuery, type createAuditService } from "./audit.js";
import { ConfigurationError } from "@vxturestudio/app-framework/contracts";
export interface AuditHttpSecurity {authorize(request:Request,write:boolean):Promise<void>}
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
/** Read-only transport. Export authorization is still independently enforced by AuditAccess. */
export function createAuditHttpHandler(service:ReturnType<typeof createAuditService>,security:AuditHttpSecurity){
  return async(request:Request):Promise<Response>=>{
    try{
      if(request.method!=="GET")return new Response(null,{status:405,headers:{allow:"GET","cache-control":"no-store"}});
      await security.authorize(request,false);
      const query:Record<string,string>=Object.create(null);
      for(const[k,v]of new URL(request.url).searchParams){if(Object.hasOwn(query,k)||!["from","until","action","resourceType","cursor","limit","format"].includes(k))throw new AuditError("invalid_input");query[k]=v;}
      if(!query.from||!query.until)throw new AuditError("invalid_input");
      const input:ProductAuditQuery={from:query.from,until:query.until,...(query.action!==undefined?{action:query.action}:{}),...(query.resourceType!==undefined?{resourceType:query.resourceType}:{}),...(query.cursor!==undefined?{cursor:query.cursor}:{}),...(query.limit!==undefined?{limit:Number(query.limit)}:{})};
      if(query.format===undefined||query.format==="json")return reply(200,await service.query(input,request.signal));
      if(query.format!=="csv"||query.cursor!==undefined||query.limit!==undefined)throw new AuditError("invalid_input");
      const result=await service.export({from:input.from,until:input.until,...(input.action!==undefined?{action:input.action}:{}),...(input.resourceType!==undefined?{resourceType:input.resourceType}:{})},5000,request.signal);
      return new Response(result.body,{status:200,headers:{"content-type":result.contentType,"content-disposition":'attachment; filename="'+result.filename+'"',"cache-control":"no-store","x-content-type-options":"nosniff"}});
    }catch(error){const code=error instanceof AuditError?error.code:error instanceof ConfigurationError&&error.code==="denied"?"denied":"unavailable";return reply(code==="invalid_input"?400:code==="denied"?403:code==="context_changed"?409:503,{code});}
  };
}
