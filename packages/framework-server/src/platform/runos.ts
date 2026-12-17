import { parseRunosContent, verifyRunosDistribution, type RunosContentBlock } from "./runos-content.js";
export type { RunosContentBlock } from "./runos-content.js";
import { randomUUID } from "node:crypto";
import { PlatformProtocolError, platformJson, protocolRecord, requirePlatformStatus, samePlatformContext, snapshotProtocolJson, withinPlatformSignal, type PlatformCall, type PlatformContext, type PlatformTransport } from "./transport.js";
const TOOLS = ["runos_discover","runos_resolve","runos_invoke","runos_report_outcome"] as const;
type Tool = typeof TOOLS[number];
export interface RunosCallOptions { readonly taskId: string; readonly callId?: string; readonly sessionId?: string; readonly agentVersion?: string; readonly signal?: AbortSignal; readonly timeoutMs?: number }
export interface RunosManifest { readonly service: "runos"; readonly path: "/v1/mcp"; readonly version: string; readonly tools: readonly string[] }
export type RunosResult<T> = { readonly ok: true; readonly data: T; readonly text: string | null; readonly content: readonly RunosContentBlock[]; readonly meta: { readonly callId: string | null; readonly version: string | null; readonly resultKind: "executed" | "distributed"; readonly contentDigest: string | null; readonly deliveryDigest: string | null; readonly deliveryDigestFormat: "skill-package-v1" | null; readonly resourceCount: number | null } } | { readonly ok: false; readonly code: string; readonly retryable: boolean; readonly callId: string | null };
export interface RunosDiscoveryInput { readonly query: string; readonly limit?: number; readonly cursor?: string; readonly category?: string; readonly tags?: readonly string[]; readonly primitiveType?: "connector" | "executor" | "skill" | "asset" }
export interface RunosCapability { readonly capability_id: string; readonly title: string; readonly primitive_type: "connector" | "executor" | "skill" | "asset"; readonly operations: readonly Readonly<Record<string, unknown>>[]; readonly [key: string]: unknown }
const id = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 512 && !/[\u0000-\u0020\u007f]/.test(v);
const version = (v: string) => ["stable","latest"].includes(v) || /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[A-Za-z0-9.-]+)?$/.test(v);
const invalid = () => new PlatformProtocolError("invalid_input","runos.mcp");
/** Stateless MCP JSON-response profile. No session handshake or raw delegation token. */
export function createRunosClient(transport: PlatformTransport, supportedVersions: readonly string[] = ["2025-11-25","2025-06-18","2025-03-26"]) {
  supportedVersions=Object.freeze([...supportedVersions]);
  if (!supportedVersions.length || supportedVersions.some(v => !/^\d{4}-\d{2}-\d{2}$/.test(v))) throw invalid();
  async function manifest(options: Pick<PlatformCall,"signal"> = {}): Promise<{manifest:RunosManifest;context:PlatformContext}> {
    const lease = await transport.request("runos.manifest",options); requirePlatformStatus(lease,"runos.manifest");
    try {
      const r = protocolRecord(await platformJson(lease,"runos.manifest"));
      const t = protocolRecord(r.transport);
      if (r.service !== "runos" || t.kind !== "mcp-streamable-http" || t.path !== "/v1/mcp" || !Array.isArray(t.mcp_versions) || !Array.isArray(r.tools)) throw Error();
      const chosen = supportedVersions.find(v => (t.mcp_versions as unknown[]).includes(v)); if (!chosen) throw Error();
      const tools = r.tools.map(value => {const t = protocolRecord(value); if (!id(t.name)) throw Error(); return t.name;});
      if (new Set(tools).size !== tools.length || TOOLS.some(name => !tools.includes(name))) throw Error();
      return {manifest:Object.freeze({service:"runos",path:"/v1/mcp",version:chosen,tools:Object.freeze(tools)}),context:lease.context};
    } catch(error) {if(error instanceof PlatformProtocolError) throw error; throw new PlatformProtocolError("invalid_response","runos.manifest");}
  }
  async function call<T>(tool:Tool,args:Readonly<Record<string,unknown>>,options:RunosCallOptions,parse:(r:unknown)=>T):Promise<RunosResult<T>> {
    try{args=protocolRecord(snapshotProtocolJson(args,8*1024*1024));options=Object.freeze({...options});}catch{throw invalid();}
    if (!id(options.taskId) || [options.callId,options.sessionId,options.agentVersion].some(v=>v!==undefined&&!id(v))) throw invalid();
    if (Buffer.byteLength(JSON.stringify(args)) > 8*1024*1024) throw invalid();
    const timeoutMs=options.timeoutMs??75000;
    if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>300000)throw invalid();
    const signal=options.signal?AbortSignal.any([options.signal,AbortSignal.timeout(timeoutMs)]):AbortSignal.timeout(timeoutMs);
    const discovered = await manifest({signal});
    if (!samePlatformContext(discovered.context,await withinPlatformSignal(()=>transport.current(),signal))) throw new PlatformProtocolError("context_changed","runos.mcp");
    const rpcId = randomUUID();
    const meta = {task_id:options.taskId,...(options.callId?{call_id:options.callId}:{}),...(options.sessionId?{session_id:options.sessionId}:{}),...(options.agentVersion?{agent_version:options.agentVersion}:{})};
    const lease = await transport.request("runos.mcp",{signal,timeoutMs,
      headers:{accept:"application/json, text/event-stream","content-type":"application/json","mcp-protocol-version":discovered.manifest.version},
      body:{jsonrpc:"2.0",id:rpcId,method:"tools/call",params:{name:tool,arguments:args,_meta:{vxture:meta}}}});
    requirePlatformStatus(lease,"runos.mcp");
    if(!samePlatformContext(discovered.context,lease.context)){lease.cancel();throw new PlatformProtocolError("unknown_outcome","runos.mcp");}
    try {
      const rpc=protocolRecord(await platformJson(lease,"runos.mcp",16*1024*1024));
      if(rpc.jsonrpc!=="2.0"||rpc.id!==rpcId||rpc.error!==undefined) throw Error();
      const result=protocolRecord(rpc.result);
      if(result.isError!==undefined&&typeof result.isError!=="boolean")throw Error();
      if(result.isError===true){const fail=protocolRecord(result.structuredContent);if(!id(fail.code)||typeof fail.retryable!=="boolean"||fail.call_id!==undefined&&!id(fail.call_id)||options.callId!==undefined&&fail.call_id!==undefined&&fail.call_id!==options.callId)throw Error();return Object.freeze({ok:false,code:fail.code,retryable:fail.retryable,callId:typeof fail.call_id==="string"?fail.call_id:null});}
      const structured=protocolRecord(result.structuredContent),metadata=structured._meta===undefined?{}:protocolRecord(structured._meta);
      const v=metadata.vxture===undefined?{}:protocolRecord(metadata.vxture);
      if(options.callId!==undefined&&v.call_id!==undefined&&v.call_id!==options.callId||v.call_id!==undefined&&!id(v.call_id)||v.version_resolved!==undefined&&!id(v.version_resolved)||v.result_kind!==undefined&&!["executed","distributed"].includes(String(v.result_kind))||v.content_digest!==undefined&&!id(v.content_digest))throw Error();
      const content=parseRunosContent(result.content);
      if(v.result_kind==="distributed"){
        if(tool!=="runos_invoke"||typeof args.capability_id!=="string")throw Error();
        verifyRunosDistribution(content,v,args.capability_id);
      }
      const texts=content.filter(c=>c.type==="text").map(c=>String(c.text));
      const {_meta:ignored,...payload}=structured;
      return Object.freeze({ok:true,data:parse(payload),text:texts.length?texts.join("\n"):null,content,meta:Object.freeze({callId:typeof v.call_id==="string"?v.call_id:null,version:typeof v.version_resolved==="string"?v.version_resolved:null,resultKind:v.result_kind==="distributed"?"distributed":"executed",contentDigest:typeof v.content_digest==="string"?v.content_digest:null,deliveryDigest:v.result_kind==="distributed"&&typeof v.delivery_digest==="string"?v.delivery_digest:null,deliveryDigestFormat:v.result_kind==="distributed"&&v.delivery_digest_format==="skill-package-v1"?"skill-package-v1":null,resourceCount:v.result_kind==="distributed"&&Number.isSafeInteger(v.resource_count)?Number(v.resource_count):null})});
    } catch(error){if(error instanceof PlatformProtocolError)throw error;throw new PlatformProtocolError("unknown_outcome","runos.mcp");}
  }
  async function discover(input:RunosDiscoveryInput,options:RunosCallOptions){
    try{input=protocolRecord(snapshotProtocolJson(input,131072)) as unknown as RunosDiscoveryInput;}catch{throw invalid();}
    if(typeof input.query!=="string"||!input.query.length||input.query.length>16384||input.limit!==undefined&&(!Number.isSafeInteger(input.limit)||input.limit<1||input.limit>5000)||input.cursor!==undefined&&(input.query!=="*"||!id(input.cursor))||input.category!==undefined&&!id(input.category)||input.tags!==undefined&&(!Array.isArray(input.tags)||input.tags.length>8||input.tags.some(t=>!id(t)))||input.primitiveType!==undefined&&!["connector","executor","skill","asset"].includes(input.primitiveType))throw invalid();
    const args={query:input.query,limit:input.limit??100,...(input.cursor?{cursor:input.cursor}:{}),...(input.category?{category:input.category}:{}),...(input.tags?{tags:input.tags}:{}),...(input.primitiveType?{filter:{primitive_type:input.primitiveType}}:{})};
    return call("runos_discover",args,options,raw=>{const r=protocolRecord(raw);if(!Array.isArray(r.capabilities)||r.capabilities.length>(input.limit??100)||!Number.isSafeInteger(r.total)||Number(r.total)<r.capabilities.length||r.next_cursor!==undefined&&r.next_cursor!==null&&!id(r.next_cursor))throw Error();
      const capabilities=r.capabilities.map(value=>{const c=protocolRecord(value);if(!id(c.capability_id)||typeof c.title!=="string"||!["connector","executor","skill","asset"].includes(String(c.primitive_type))||!Array.isArray(c.operations))throw Error();return snapshotProtocolJson(c,1048576) as unknown as RunosCapability;});
      return Object.freeze({capabilities:Object.freeze(capabilities),total:Number(r.total),nextCursor:typeof r.next_cursor==="string"?r.next_cursor:null});});
  }
  return Object.freeze({
    async manifest(options?:Pick<PlatformCall,"signal">){return (await manifest(options)).manifest;},discover,
    async enumerate(input:Omit<RunosDiscoveryInput,"query"|"cursor">,options:RunosCallOptions,maxPages=100){
      try{input=snapshotProtocolJson(input,131072) as typeof input;options=Object.freeze({...options});}catch{throw invalid();}
      if(!Number.isSafeInteger(maxPages)||maxPages<1||maxPages>1000)throw invalid();
      const timeoutMs=options.timeoutMs??120000;
      if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>300000)throw invalid();
      const signal=options.signal?AbortSignal.any([options.signal,AbortSignal.timeout(timeoutMs)]):AbortSignal.timeout(timeoutMs);
      options=Object.freeze({...options,signal});
      const before=await withinPlatformSignal(()=>transport.current(),signal),seen=new Set<string>(),ids=new Set<string>(),items:RunosCapability[]=[];let cursor:string|null=null,total:number|null=null;
      for(let page=0;page<maxPages;page++){
        if(!samePlatformContext(before,await withinPlatformSignal(()=>transport.current(),signal)))throw new PlatformProtocolError("context_changed","runos.mcp");
        const result=await discover({...input,query:"*",...(cursor?{cursor}:{})},options);if(!result.ok)return result;
        if(total!==null&&total!==result.data.total)throw new PlatformProtocolError("conflict","runos.mcp");total=result.data.total;
        for(const capability of result.data.capabilities){if(ids.has(capability.capability_id))throw new PlatformProtocolError("conflict","runos.mcp");ids.add(capability.capability_id);items.push(capability);}
        cursor=result.data.nextCursor;
        if(items.length>100000||items.length>total||cursor!==null&&!result.data.capabilities.length||cursor===null&&items.length!==total)throw new PlatformProtocolError("invalid_response","runos.mcp");
        if(cursor===null){if(!samePlatformContext(before,await withinPlatformSignal(()=>transport.current(),signal)))throw new PlatformProtocolError("context_changed","runos.mcp");return Object.freeze({ok:true as const,items:Object.freeze(items)});}
        if(seen.has(cursor))throw new PlatformProtocolError("invalid_response","runos.mcp");seen.add(cursor);
      }
      throw new PlatformProtocolError("invalid_response","runos.mcp");
    },
    resolve(capabilityId:string,options:RunosCallOptions,requestedVersion="stable"){
      if(!id(capabilityId)||!version(requestedVersion))throw invalid();
      return call("runos_resolve",{capability_id:capabilityId,version:requestedVersion},options,raw=>{const r=protocolRecord(raw),c=protocolRecord(r.contract);if(r.capability_id!==capabilityId||!id(r.version)||!Array.isArray(c.operations))throw Error();return Object.freeze({...r});});
    },
    invoke(capabilityId:string,operation:string,args:Readonly<Record<string,unknown>>,options:RunosCallOptions,requestedVersion="stable"){
      if(!id(capabilityId)||!id(operation)||!version(requestedVersion))throw invalid();protocolRecord(args);
      return call("runos_invoke",{capability_id:capabilityId,operation,arguments:args,version:requestedVersion},options,raw=>Object.freeze({...protocolRecord(raw)}));
    },
    reportOutcome(outcome:"success"|"failure"|"partial",options:RunosCallOptions,details:{readonly capabilitiesUsed?:readonly string[];readonly note?:string}={}){
      if(!["success","failure","partial"].includes(outcome)||details.note!==undefined&&(typeof details.note!=="string"||details.note.length>500)||details.capabilitiesUsed!==undefined&&(!Array.isArray(details.capabilitiesUsed)||details.capabilitiesUsed.length>5000||details.capabilitiesUsed.some(v=>!id(v))))throw invalid();
      return call("runos_report_outcome",{task_id:options.taskId,outcome,...(details.capabilitiesUsed?{capabilities_used:details.capabilitiesUsed}:{}),...(details.note?{note:details.note}:{})},options,raw=>{const r=protocolRecord(raw);if(typeof r.acknowledged!=="boolean")throw Error();return Object.freeze({acknowledged:r.acknowledged});});
    },
  });
}
