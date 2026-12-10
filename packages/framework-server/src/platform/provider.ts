import { PlatformProtocolError, platformJson, protocolRecord, requirePlatformStatus, samePlatformContext, snapshotProtocolJson, withinPlatformSignal, type PlatformContext, type PlatformTransport } from "./transport.js";
export type VisibleResourceType="dataset"|"knowledge_base"|"skill";
export type VisibleScope="read"|"retrieve"|"apply"|"use";
export interface ProviderResource {readonly type:VisibleResourceType;readonly product:string;readonly workspaceId:string;readonly ref:string;readonly scope:VisibleScope;readonly expiresAt:string|null}
export interface ProviderVisibilityBinding {
  matches(workspaceId:string,productCode:string):Promise<boolean>;
  /** Own and platform-public resources are resolved by the provider's authoritative repository. */
  intrinsic(context:PlatformContext):Promise<readonly ProviderResource[]>;
}
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
function resource(raw:unknown,wire:boolean):ProviderResource{
  const r=protocolRecord(raw),type=wire?r.resource_type:r.type,product=wire?r.resource_product:r.product,workspaceId=wire?r.resource_workspace_id:r.workspaceId,ref=wire?r.resource_ref:r.ref,expiresAt=wire?r.expires_at:r.expiresAt;
  if(!["dataset","knowledge_base","skill"].includes(String(type))||typeof product!=="string"||! /^[a-z][a-z0-9_-]{0,31}$/.test(product)||!uuid(workspaceId)||typeof ref!=="string"||!ref.length||ref.length>2048||/[\u0000-\u001f]/.test(ref)||!["read","retrieve","apply","use"].includes(String(r.scope))||!(expiresAt===null||typeof expiresAt==="string"&&Number.isFinite(Date.parse(expiresAt))))throw Error("Invalid visible resource");
  if(!scopes[type as VisibleResourceType].includes(r.scope as VisibleScope))throw Error("Invalid resource scope");
  return Object.freeze({type:type as VisibleResourceType,product,workspaceId,ref,scope:r.scope as VisibleScope,expiresAt:expiresAt as string|null});
}
export function providerScopeIncludes(type:VisibleResourceType,granted:VisibleScope,required:VisibleScope):boolean {
  return granted===required||(type==="knowledge_base"&&granted==="apply"&&required==="retrieve");
}
const scopes:Record<VisibleResourceType,readonly VisibleScope[]>={dataset:["read"],knowledge_base:["retrieve","apply"],skill:["use"]};
const key=(r:ProviderResource)=>JSON.stringify([r.type,r.product,r.workspaceId,r.ref,r.scope]);
/** Only asset-provider hosts enable this client. L3 callers resolve through provider entry points. */
export function createProviderVisibility(transport:PlatformTransport,binding:ProviderVisibilityBinding,clock:()=>number=Date.now){
  let epoch={};
  return Object.freeze({
    /** Host grant/revocation or scope-change subscriber invalidates all already-issued snapshots. */
    invalidate(){epoch={};},
    async resolve(signal?:AbortSignal){
    const issued=epoch;
    const active=signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000);
    const context=await withinPlatformSignal(()=>transport.current(),active),lease=await transport.request("provider.visible-set",{signal:active});
    if(issued!==epoch||!samePlatformContext(context,lease.context)){lease.cancel();throw new PlatformProtocolError("context_changed","provider.visible-set");}
    requirePlatformStatus(lease,"provider.visible-set");
    let r:Record<string,unknown>;try{r=protocolRecord(await platformJson(lease,"provider.visible-set",4*1024*1024));if(typeof r.workspace_id!=="string"||typeof r.product!=="string"||await withinPlatformSignal(()=>binding.matches(String(r.workspace_id),String(r.product)),active)!==true||!Array.isArray(r.resources)||r.resources.length>100000||typeof r.refreshed_at!=="string"||!Number.isFinite(Date.parse(r.refreshed_at)))throw Error();}
    catch(error){if(error instanceof PlatformProtocolError)throw error;throw new PlatformProtocolError("invalid_response","provider.visible-set");}
    let intrinsic:ProviderResource[];
    try{const raw=snapshotProtocolJson(await withinPlatformSignal(()=>binding.intrinsic(context),active),4*1024*1024);if(!Array.isArray(raw)||raw.length>100000)throw Error();intrinsic=raw.map(v=>resource(v,false));}catch{throw new PlatformProtocolError("invalid_response","provider.visible-set");}
    const resources=new Map<string,ProviderResource>();
    let shared:ProviderResource[];
    try{const seen=new Set<string>();shared=(r.resources as unknown[]).map(v=>{const row=resource(v,true),identity=JSON.stringify([row.type,row.product,row.workspaceId,row.ref]);if(seen.has(identity))throw Error();seen.add(identity);return row;});}catch{throw new PlatformProtocolError("invalid_response","provider.visible-set");}
    for(const entry of [...intrinsic,...shared]){if(entry.expiresAt!==null&&Date.parse(entry.expiresAt)<=clock())continue;const existing=resources.get(key(entry));if(!existing||existing.expiresAt!==null&&(entry.expiresAt===null||Date.parse(entry.expiresAt)>Date.parse(existing.expiresAt)))resources.set(key(entry),entry);}
    if(issued!==epoch||await withinPlatformSignal(()=>binding.matches(String(r.workspace_id),String(r.product)),active)!==true||!samePlatformContext(context,await withinPlatformSignal(()=>transport.current(),active)))throw new PlatformProtocolError("context_changed","provider.visible-set");
    active.throwIfAborted();
    // Retrieval must use this set before any search/model generation. No post-generation trimming.
    return Object.freeze({context,resources:Object.freeze([...resources.values()]),refreshedAt:r.refreshed_at,
      permits(type:VisibleResourceType,product:string,workspaceId:string,ref:string,scope:VisibleScope){if(issued!==epoch)return false;const row=resources.get(JSON.stringify([type,product,workspaceId,ref,scope])),stronger=type==="knowledge_base"&&scope==="retrieve"?resources.get(JSON.stringify([type,product,workspaceId,ref,"apply"])):undefined;return [row,stronger].some(r=>r!==undefined&&(r.expiresAt===null||Date.parse(r.expiresAt)>clock()));},
    });
  }});
}
