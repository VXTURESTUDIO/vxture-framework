import { ConfigurationError } from "@vxturestudio/app-framework/contracts";
import { boundedBytes } from "../write-core.js";
import { ProductPermissionError } from "./permissions.js";
import { ProductRoleError, type ProductRoleCommand, type createWorkspaceRoleService, type createProductRoleService } from "./roles.js";
import type { ConfigurationHttpSecurity } from "./http.js";

const reply=(status:number,value:unknown)=>new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
/** Private product-operations endpoint. Mount with createOperationsHttpSecurity.
 * Only local role mutations exist; no tenant management or workforce grant endpoint.
 */
export function createProductRoleHttpHandler(service:ReturnType<typeof createProductRoleService>,security:ConfigurationHttpSecurity){
  return async(request:Request):Promise<Response>=>{
    try{
      const write=request.method==="POST";
      if(!write&&request.method!=="GET")return new Response(null,{status:405,headers:{allow:"GET, POST","cache-control":"no-store"}});
      await security.authorize(request,write);
      if(new URL(request.url).search)throw new ProductRoleError("invalid_input");
      if(!write)return reply(200,await service.read());
      if(request.headers.get("content-type")?.split(";")[0]?.trim()!=="application/json")throw new ProductRoleError("invalid_input");
      let command:ProductRoleCommand, reconcile=false;
      try{const value=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBytes(request.body,65536)));
        if(value?.action==="reconcile"){
          if(Object.keys(value).sort().join()!=="action,command")throw Error();
          command=value.command as ProductRoleCommand;reconcile=true;
        }else command=value as ProductRoleCommand;}catch{throw new ProductRoleError("invalid_input");}
      return reply(200,await (reconcile?service.reconcile(command):service.apply(command)));
    }catch(error){
      const code=error instanceof ProductRoleError||error instanceof ProductPermissionError?error.code:error instanceof ConfigurationError&&error.code==="denied"?"denied":"unavailable";
      const status=code==="denied"?403:code==="invalid_input"?400:code==="not_found"?404:["conflict","in_use","context_changed"].includes(code)?409:503;
      return reply(status,{code,recovery:code==="unknown_outcome"?"reconcile_same_request":code==="conflict"?"reload":"none"});
    }
  };
}

/** Same wire lifecycle, fixed customer service and workspace session guard. */
export function createWorkspaceRoleHttpHandler(service:ReturnType<typeof createWorkspaceRoleService>,security:ConfigurationHttpSecurity){return createProductRoleHttpHandler(service,security);}
