import { boundedBytes } from "../write-core.js";
import { assertAtlasRequestContract, snapshotAtlasContract } from "./atlas-contract.js";
import type { AtlasContract } from "./atlas-parsers.js";
import { PLATFORM_OPERATIONS, PlatformProtocolError, parsePlatformContext, samePlatformContext, withinPlatformSignal, type PlatformContext, type PlatformOperation, type PlatformRequest, type TrustedPlatformBinding } from "./transport.js";

export interface RegisteredPlatformHost {
  current(): Promise<PlatformContext>;
  /** Trusted registration lookup, never a browser-supplied URL; called per operation. */
  origin(operation:PlatformOperation,context:PlatformContext):Promise<string>;
  /** Host vault attaches credentials and registered attribution to the prepared request.
   * It owns raw tokens/IDs; Framework never persists or copies them into shared state.
   * It must not change method, origin/path, signal, registered RPC task or business intent.
   */
  authorize(operation:PlatformOperation,context:PlatformContext,request:Request):Promise<Request>;
}
function origin(raw:string):string{
  const url=new URL(raw);
  if(url.username||url.password||url.search||url.hash||url.pathname!=="/"||url.protocol!=="https:"&&!(url.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(url.hostname)))throw Error("Invalid registered origin");
  return url.origin;
}
function preserves(original:unknown,authorized:unknown,path:string,operation:PlatformOperation):boolean {
  if(original===null||typeof original!=="object")return original===authorized;
  if(Array.isArray(original))return Array.isArray(authorized)&&original.length===authorized.length&&original.every((v,i)=>preserves(v,authorized[i],path+"[]",operation));
  if(!authorized||typeof authorized!=="object"||Array.isArray(authorized))return false;
  const source=original as Record<string,unknown>,target=authorized as Record<string,unknown>;
  if(Object.keys(source).some(k=>!Object.hasOwn(target,k)||!preserves(source[k],target[k],path+"."+k,operation)))return false;
  return Object.keys(target).filter(k=>!Object.hasOwn(source,k)).every(k=>{
    if(path===""&&operation.startsWith("commercial."))return ["product","workspace_id","end_user_id"].includes(k);
    if(path===""&&operation.startsWith("workforce."))return k==="subject_token"||k==="task_grant_id"||k==="product_id";
    if(path===""&&operation.startsWith("atlas."))return ["tenantId","workspaceId","applicationId","applicationType","userId"].includes(k);
    return operation==="runos.mcp"&&path===".params._meta.vxture"&&k==="delegation_token";
  });
}
/** Only registered attribution may be added by the vault; never arbitrary query controls. */
const attributionQuery:Partial<Record<PlatformOperation,readonly string[]>>={
  "commercial.entitlements":["workspace_id","product"],
  "commercial.entitlements-batch":["workspace_id","products"],
  "commercial.provisioning":["product"],
  "provider.visible-set":["workspace_id","product"],
};
function validateAuthorizedQuery(input:PlatformRequest,target:URL):void {
  const added=attributionQuery[input.operation]??[];
  for(const key of new Set(target.searchParams.keys())){
    const values=target.searchParams.getAll(key);
    if(values.length!==1||!Object.hasOwn(input.query,key)&&!added.includes(key))throw new PlatformProtocolError("invalid_input",input.operation);
    const value=values[0]!;
    if(value.length>2048||/[\u0000-\u001f\u007f]/.test(value))throw new PlatformProtocolError("invalid_input",input.operation);
    if(Object.hasOwn(input.query,key)&&value!==input.query[key])throw new PlatformProtocolError("invalid_input",input.operation);
  }
  for(const key of Object.keys(input.query))if(!target.searchParams.has(key))throw new PlatformProtocolError("invalid_input",input.operation);
}
/** Concrete HTTP adapter: fixed paths/methods, JSON/query encoding, no cookies or redirects.
 * Host only supplies registration/vault binding, not C2/C3/Atlas/MCP HTTP implementations.
 */
export function createRegisteredHttpBinding(host:RegisteredPlatformHost,options:{readonly atlasContract?:AtlasContract}={}):TrustedPlatformBinding{
  const contract=options.atlasContract===undefined?undefined:snapshotAtlasContract(options.atlasContract);
  return Object.freeze({
    async current(){return parsePlatformContext(await host.current());},
    async dispatch(input:PlatformRequest):Promise<Response>{
      const spec=PLATFORM_OPERATIONS[input.operation];
      if(!spec||input.method!==spec.method||input.path!==spec.path)throw new PlatformProtocolError("invalid_input",input.operation);
      const registered=origin(await withinPlatformSignal(()=>host.origin(input.operation,input.context),input.signal));
      if(!samePlatformContext(input.context,parsePlatformContext(await withinPlatformSignal(()=>host.current(),input.signal))))throw new PlatformProtocolError("context_changed",input.operation);
      const url=new URL(spec.path,registered);
      for(const[key,value]of Object.entries(input.query))url.searchParams.set(key,value);
      const form=input.operation==='workforce.execution-ticket';
      if(form&&(!input.body||typeof input.body!=='object'||Array.isArray(input.body)||Object.entries(input.body).some(([key,value])=>typeof value!=='string'||key.length>128||value.length>32768)))throw new PlatformProtocolError('invalid_input',input.operation);
      const headers=new Headers(input.headers);if(!headers.has("accept"))headers.set("accept","application/json");
      if(spec.method!=="GET")headers.set("content-type",form?"application/x-www-form-urlencoded":"application/json");
      const prepared=new Request(url,{method:spec.method,headers,body:spec.method==="GET"?null:form?new URLSearchParams(input.body as Record<string,string>).toString():JSON.stringify(input.body),...{cache:"no-store" as const},credentials:"omit",redirect:"error",referrerPolicy:"no-referrer",signal:input.signal});
      const authorized=await withinPlatformSignal(()=>host.authorize(input.operation,input.context,prepared),input.signal);
      const target=new URL(authorized.url);
      if(target.origin!==registered||target.pathname!==spec.path||target.username||target.password||target.hash||authorized.method!==spec.method||authorized.headers.has("cookie")||authorized.headers.has("proxy-authorization")||authorized.headers.has("host"))throw new PlatformProtocolError("invalid_input",input.operation);
      if(spec.method!=="GET"){
        let body:unknown;
        try{const text=new TextDecoder("utf-8",{fatal:true}).decode(await withinPlatformSignal(()=>boundedBytes(authorized.clone().body,16*1024*1024),input.signal));
          if(form){const fields=new URLSearchParams(text);if([...fields.keys()].some(key=>fields.getAll(key).length!==1))throw Error();body=Object.fromEntries(fields);}else body=JSON.parse(text);
        }
        catch{throw new PlatformProtocolError("invalid_input",input.operation);}
        if(!preserves(input.body,body,"",input.operation))throw new PlatformProtocolError("invalid_input",input.operation);
        if(contract&&input.operation.startsWith("atlas.")){
          try{assertAtlasRequestContract(contract,spec.path,body);}catch{throw new PlatformProtocolError("invalid_input",input.operation);}
        }
      }
      const authorization=authorized.headers.get("authorization");
      if(!authorization||authorization.length>32768||/[\r\n]/.test(authorization)||! /^(Bearer [A-Za-z0-9_.-]+|Basic [A-Za-z0-9+/]+=*)$/.test(authorization))throw new PlatformProtocolError("unauthenticated",input.operation);
      if(input.operation.startsWith("workforce.")?!authorization.startsWith("Basic "):!authorization.startsWith("Bearer "))throw new PlatformProtocolError("unauthenticated",input.operation);
      // The vault cannot silently alter pagination, intent or protocol negotiation.
      validateAuthorizedQuery(input,target);
      if(input.operation==="commercial.entitlements-batch"&&([...target.searchParams.keys()].some(k=>!["workspace_id","products"].includes(k))||target.searchParams.getAll("workspace_id").length!==1||target.searchParams.getAll("products").length!==1))throw new PlatformProtocolError("invalid_input",input.operation);
      for(const key of ["accept","content-type","mcp-protocol-version","idempotency-key","if-match","x-request-id"])if(headers.has(key)&&headers.get(key)!==authorized.headers.get(key))throw new PlatformProtocolError("invalid_input",input.operation);
      if(!samePlatformContext(input.context,parsePlatformContext(await withinPlatformSignal(()=>host.current(),input.signal))))throw new PlatformProtocolError("context_changed",input.operation);
      // Override unsafe fetch options regardless of the host Request's inherited defaults.
      return fetch(new Request(authorized,{redirect:"error",credentials:"omit",...{cache:"no-store" as const},referrerPolicy:"no-referrer",signal:input.signal}));
    },
  });
}
