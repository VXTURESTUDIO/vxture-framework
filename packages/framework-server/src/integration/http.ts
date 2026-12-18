import { ConfigurationError } from "@vxturestudio/app-framework/contracts";
import { boundedBytes } from "../write-core.js";
import { ProbeError, type ProbeReceipt, type createProbeCoordinator } from "./probes.js";
export interface ProbeHttpSecurity {authorize(request:Request,write:boolean):Promise<void>}
const reply=(status:number,body:unknown)=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}});
const project=(r:ProbeReceipt)=>({id:r.id,definition:r.definition,definitionRevision:r.definitionRevision,stage:r.stage,state:r.state,startedAt:r.startedAt,observedAt:r.observedAt,evidence:r.evidence});
function record(raw:unknown):Record<string,unknown>{if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new ProbeError("invalid_input");return raw as Record<string,unknown>;}
function exact(raw:Record<string,unknown>,keys:readonly string[]){if(Object.keys(raw).some(k=>!keys.includes(k)))throw new ProbeError("invalid_input");}
export function createProbeHttpHandler(coordinator:ReturnType<typeof createProbeCoordinator>,security:ProbeHttpSecurity){
  return async(request:Request):Promise<Response>=>{
    try{
      const write=request.method==="POST";if(!write&&request.method!=="GET")return new Response(null,{status:405,headers:{allow:"GET, POST","cache-control":"no-store"}});
      await security.authorize(request,write);const url=new URL(request.url);
      if(!write){const q:Record<string,unknown>=Object.create(null);for(const[k,v]of url.searchParams){if(Object.hasOwn(q,k))throw new ProbeError("invalid_input");q[k]=v;}exact(q,["id","definition"]);
        if(q.id===undefined&&q.definition===undefined)return reply(200,{definitions:coordinator.definitions});
        if(typeof q.id!=="string"||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(q.id)||typeof q.definition!=="string")throw new ProbeError("invalid_input");
        const r=await coordinator.read(q.id,q.definition);return r?reply(200,project(r)):reply(404,{code:"not_found"});
      }
      if(url.search||request.headers.get("content-type")?.split(";")[0]?.trim()!=="application/json")throw new ProbeError("invalid_input");
      let body:Record<string,unknown>;try{body=record(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await boundedBytes(request.body,65536))));}catch{throw new ProbeError("invalid_input");}
      exact(body,["action","definition","id","input","requestId","confirmed"]);
      if(typeof body.definition!=="string")throw new ProbeError("invalid_input");
      if(body.action==="run"){
        if(body.id!==undefined||typeof body.requestId!=="string"||typeof body.confirmed!=="boolean")throw new ProbeError("invalid_input");
        return reply(200,project(await coordinator.run(body.definition,record(body.input??{}),body.requestId,body.confirmed,request.signal)));
      }
      if(body.action==="reconcile"){
        if(typeof body.id!=="string"||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.id)||body.input!==undefined||body.requestId!==undefined||body.confirmed!==undefined)throw new ProbeError("invalid_input");
        return reply(200,project(await coordinator.reconcile(body.id,body.definition,request.signal)));
      }
      throw new ProbeError("invalid_input");
    }catch(error){const code=error instanceof ProbeError?error.code:error instanceof ConfigurationError&&error.code==="denied"?"denied":"unavailable";return reply(code==="invalid_input"?400:code==="denied"?403:code==="conflict"?409:503,{code,recovery:code==="conflict"?"reload_receipt":"read_receipt_before_retry"});}
  };
}
