import { ConfigurationError, type ConfigurationValues } from "@vxturestudio/app-framework/contracts";
import { boundedBytes } from "../write-core.js";
import type { createConfigurationService, ConfigurationCommand, ConfigurationTarget } from "./configuration.js";
export interface ConfigurationHttpSecurity {
  /** Session + origin/CSRF verification. No browser-provided product, subject or plane. */
  authorize(request:Request,write:boolean):Promise<void>;
}
const reply=(status:number,value:unknown)=>new Response(JSON.stringify(value),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
function record(raw:unknown):Record<string,unknown>{if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new ConfigurationError("invalid_value");return raw as Record<string,unknown>;}
function exact(raw:Record<string,unknown>,keys:readonly string[]){if(Object.keys(raw).some(key=>!keys.includes(key)))throw new ConfigurationError("invalid_value");}
function selected(raw:Record<string,unknown>):ConfigurationTarget{if(typeof raw.level!=="string"||typeof raw.scope!=="string")throw new ConfigurationError("invalid_value");return {level:raw.level,scope:raw.scope};}
/** Thin product routes mount this handler; all command/state machinery stays in Framework. */
export function createConfigurationHttpHandler(service:ReturnType<typeof createConfigurationService>,security:ConfigurationHttpSecurity){
  return async(request:Request):Promise<Response>=>{
    try{
      const write=request.method==="POST";
      if(request.method!=="GET"&&!write)return new Response(null,{status:405,headers:{allow:"GET, POST","cache-control":"no-store"}});
      await security.authorize(request,write);
      const url=new URL(request.url);
      if(!write){
        const query:Record<string,unknown>={};for(const[key,value]of url.searchParams){if(Object.hasOwn(query,key))throw new ConfigurationError("invalid_value");query[key]=value;}
        exact(query,["view","level","scope","before","limit"]);const target=selected(query);
        if(query.view===undefined||query.view==="current")return reply(200,await service.view(target));
        if(query.view==="effective")return reply(200,await service.effective(target));
        if(query.view==="history")return reply(200,await service.history(target,query.before===undefined?null:Number(query.before),query.limit===undefined?50:Number(query.limit)));
        throw new ConfigurationError("invalid_value");
      }
      if(url.search||request.headers.get("content-type")?.split(";")[0]?.trim()!=="application/json")throw new ConfigurationError("invalid_value");
      let body:Record<string,unknown>;
      try{body=record(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBytes(request.body,1048576))));}
      catch{throw new ConfigurationError("invalid_value");}
      exact(body,["action","level","scope","expectedRevision","requestId","values","restoreRevision","note","previewToken"]);
      if(body.action!=="preview"&&body.action!=="apply"&&body.action!=="reconcile"||!Number.isSafeInteger(body.expectedRevision)||typeof body.requestId!=="string"||typeof body.note!=="string")throw new ConfigurationError("invalid_value");
      if(body.restoreRevision!==undefined&&!Number.isSafeInteger(body.restoreRevision))throw new ConfigurationError("invalid_value");
      const input:ConfigurationCommand={target:selected(body),expectedRevision:Number(body.expectedRevision),requestId:body.requestId,note:body.note,...(body.values!==undefined?{values:record(body.values) as ConfigurationValues}:{}),...(body.restoreRevision!==undefined?{restoreRevision:Number(body.restoreRevision)}:{})};
      if(body.action==="preview"){if(body.previewToken!==undefined)throw new ConfigurationError("invalid_value");return reply(200,await service.preview(input));}
      if(body.action==="reconcile"){if(body.previewToken!==undefined)throw new ConfigurationError("invalid_value");return reply(200,await service.reconcile(input));}
      if(typeof body.previewToken!=="string")throw new ConfigurationError("invalid_value");
      return reply(200,await service.apply(input,body.previewToken));
    }catch(error){
      const code=error instanceof ConfigurationError?error.code:"unavailable";
      const status=code==="denied"?403:code==="conflict"?409:code==="not_found"?404:["invalid_value","invalid_schema","unknown_key","forbidden_layer","unchanged"].includes(code)?400:503;
      return reply(status,{code,recovery:code==="unknown_outcome"?"reconcile_same_request":code==="conflict"?"reload_and_preview":code==="unavailable"?"retry_read":"none"});
    }
  };
}
