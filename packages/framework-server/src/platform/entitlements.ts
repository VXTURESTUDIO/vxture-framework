import { createHash, randomUUID } from "node:crypto";
import { parseCommercialEnvelope, type CommercialEnvelope, type CommercialCachePort } from "../customer.js";
import { PlatformProtocolError, platformJson, protocolRecord, requirePlatformStatus, samePlatformContext, snapshotProtocolJson, withinPlatformSignal, type PlatformTransport, type PlatformContext } from "./transport.js";
export interface EntitlementBinding {
  /** Registration binding fills wire identities and validates echoed workspace/product. */
  matches(workspaceId:string,productCode:string):Promise<boolean>;
  /** Host-owned opaque registration/environment/workspace partition, shared across user sessions.
   * Use the same partition for background invalidation; never derive it from browser input.
   */
  cachePartition?(context:PlatformContext):Promise<string>;
}

export function entitlementCacheKey(partition:string):string {
  if(!/^[a-f0-9]{64}$/.test(partition))throw new PlatformProtocolError("invalid_input","commercial.entitlements");
  return "framework:c2:workspace:"+partition;
}
/** Background invalidation needs no user session, transport or stored product identity. */
export function createEntitlementCacheInvalidator(cache:CommercialCachePort){
  return Object.freeze({async invalidate(partition:string){await withinPlatformSignal(()=>cache.invalidate(entitlementCacheKey(partition)),AbortSignal.timeout(10000));}});
}

export interface EntitlementBatchBinding {
  /** Transient trusted registration/attribution, NEVER a caller/browser supplied selector.
   * Own-product Bearer may select only its single product. Delegated reporter authorization
   * must be checked by the host vault against platform policy; this flag alone is no grant.
   */
  selection():Promise<{readonly workspaceId:string;readonly products:readonly string[];readonly mode:"own"|"delegated-reporter"}>;
}
/** Batch map protocol, maximum 20 products. Identity exists only for this request/response;
 * no concrete registration is persisted in Framework configuration or a module singleton.
 * A multi-product map is not permission to issue multi-product credentials.
 */
export function createBatchEntitlementClient(transport:PlatformTransport,binding:EntitlementBatchBinding){
  async function selected(signal:AbortSignal){
    try{
      const s=snapshotProtocolJson(await withinPlatformSignal(()=>binding.selection(),signal),16384) as Awaited<ReturnType<EntitlementBatchBinding["selection"]>>;
      if(!s||typeof s.workspaceId!=="string"||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(s.workspaceId)||!Array.isArray(s.products)||!s.products.length||s.products.length>20||s.products.some(p=>typeof p!=="string"||! /^[a-z][a-z0-9_-]{0,31}$/.test(p))||new Set(s.products).size!==s.products.length||!["own","delegated-reporter"].includes(s.mode)||s.mode==="own"&&s.products.length!==1)throw Error();
      return Object.freeze({workspaceId:s.workspaceId,products:Object.freeze([...s.products].sort()),mode:s.mode});
    }catch{throw new PlatformProtocolError("invalid_input","commercial.entitlements-batch");}
  }
  return Object.freeze({async read(signal?:AbortSignal){
    const active=signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000);
    const context=await withinPlatformSignal(()=>transport.current(),active),selection=await selected(active);
    const operation="commercial.entitlements-batch" as const;
    const lease=await transport.request(operation,{query:{workspace_id:selection.workspaceId,products:selection.products.join(",")},signal:active});if(!samePlatformContext(context,lease.context)){lease.cancel();throw new PlatformProtocolError("context_changed",operation);}requirePlatformStatus(lease,operation);
    try{
      const raw=protocolRecord(await platformJson(lease,operation,4*1024*1024)),views=protocolRecord(raw.entitlements);
      if(raw.workspace_id!==selection.workspaceId||Object.keys(views).length!==selection.products.length||Object.keys(views).some(code=>!selection.products.includes(code)))throw Error();
      const entitlements:Record<string,CommercialEnvelope>=Object.create(null);
      for(const product of selection.products)entitlements[product]=parseCommercialEnvelope({...protocolRecord(views[product]),workspace_id:selection.workspaceId,product},selection.workspaceId,product);
      if(JSON.stringify(selection)!==JSON.stringify(await selected(active))||!samePlatformContext(context,await withinPlatformSignal(()=>transport.current(),active)))throw new PlatformProtocolError("context_changed",operation);
      active.throwIfAborted();return Object.freeze({context,workspaceId:selection.workspaceId,entitlements:Object.freeze(entitlements)});
    }catch(error){if(error instanceof PlatformProtocolError)throw error;throw new PlatformProtocolError("invalid_response",operation);}
  }});
}
function parse(raw:unknown):CommercialEnvelope{
  const r=protocolRecord(raw);if(typeof r.workspace_id!=="string"||typeof r.product!=="string")throw new PlatformProtocolError("invalid_response","commercial.entitlements");
  return parseCommercialEnvelope(raw,r.workspace_id,r.product);
}
/** Single registered product. Multi-product requests require explicit delegated host binding. */
export function createEntitlementClient(transport:PlatformTransport,binding:EntitlementBinding){
  return Object.freeze({async read(signal?:AbortSignal){
    const active=signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000);
    const before=await withinPlatformSignal(()=>transport.current(),active),lease=await transport.request("commercial.entitlements",{signal:active});
    if(!samePlatformContext(before,lease.context)){lease.cancel();throw new PlatformProtocolError("context_changed","commercial.entitlements");}
    requirePlatformStatus(lease,"commercial.entitlements");
    try{const value=parse(await platformJson(lease,"commercial.entitlements"));if(await withinPlatformSignal(()=>binding.matches(value.workspace_id,value.product),active)!==true||!samePlatformContext(before,await withinPlatformSignal(()=>transport.current(),active)))throw new PlatformProtocolError("context_changed","commercial.entitlements");active.throwIfAborted();return value;}
    catch(error){if(error instanceof PlatformProtocolError)throw error;throw new PlatformProtocolError("invalid_response","commercial.entitlements");}
  }});
}


/** Reuses the existing atomic Redis cache implementation; no stale-on-error fallback. */
export function createCachedEntitlementClient(transport:PlatformTransport,binding:EntitlementBinding,cache:CommercialCachePort){
  if (!cache.isCurrent) throw new PlatformProtocolError("invalid_input","commercial.entitlements");
  const isCurrent=cache.isCurrent.bind(cache);
  const client=createEntitlementClient(transport,binding);
  const key=async()=>{const c=await transport.current();return {context:c,key:binding.cachePartition?entitlementCacheKey(await withinPlatformSignal(()=>binding.cachePartition!(c),AbortSignal.timeout(10000))):"framework:c2:"+createHash("sha256").update(JSON.stringify([c.partition,c.plane,c.scopeKey,c.generation,c.bindingRevision])).digest("hex")};};
  return Object.freeze({
    async read(signal?:AbortSignal){
      signal=signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000);
      const active=signal;
      const wait=<T>(work:()=>Promise<T>)=>withinPlatformSignal(work,active);
      const scoped=await wait(key),marker="loading:"+randomUUID();
      const assertKey=async()=>{const after=await wait(key);if(after.key!==scoped.key||!samePlatformContext(scoped.context,after.context))throw new PlatformProtocolError("context_changed","commercial.entitlements");};
      const raw=await wait(()=>cache.readOrReserve(scoped.key,marker,45));
      if(raw.startsWith("loading:")){
        // One network owner per miss; a second request must not overwrite with a late read.
        if(raw!==marker)throw new PlatformProtocolError("unavailable","commercial.entitlements");
        try{
        const value=await wait(()=>client.read(active));
        if(!samePlatformContext(scoped.context,await wait(()=>transport.current())))throw new PlatformProtocolError("context_changed","commercial.entitlements");
        if(await wait(()=>cache.writeIfCurrent(scoped.key,marker,JSON.stringify(value)))!==true)throw new PlatformProtocolError("context_changed","commercial.entitlements");
        if(!samePlatformContext(scoped.context,await wait(()=>transport.current())) || await wait(()=>isCurrent(scoped.key,JSON.stringify(value)))!==true||!samePlatformContext(scoped.context,await wait(()=>transport.current())))throw new PlatformProtocolError("context_changed","commercial.entitlements");
        await assertKey();active.throwIfAborted();return value;
        }catch(error){if(cache.deleteIfCurrent){const remove=cache.deleteIfCurrent.bind(cache);await withinPlatformSignal(()=>remove(scoped.key,marker),AbortSignal.timeout(2000)).catch(()=>{});}if(error instanceof PlatformProtocolError)throw error;throw new PlatformProtocolError(active.aborted?"cancelled":"unavailable","commercial.entitlements");}
      }
      try{
        const value=parse(JSON.parse(raw));
        if(await wait(()=>binding.matches(value.workspace_id,value.product))!==true||!samePlatformContext(scoped.context,await wait(()=>transport.current()))||await wait(()=>isCurrent(scoped.key,raw))!==true||!samePlatformContext(scoped.context,await wait(()=>transport.current())))throw new PlatformProtocolError("context_changed","commercial.entitlements");await assertKey();active.throwIfAborted();return value;
      }catch(error){if(error instanceof PlatformProtocolError)throw error;throw new PlatformProtocolError("invalid_response","commercial.entitlements");}
    },
    async invalidate(){const scoped=await key();await cache.invalidate(scoped.key);},
  });
}
