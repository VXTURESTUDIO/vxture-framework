import { verifyProviderRequest, ProviderAuthenticationError, type ProviderAuthBinding, type ProviderCaller } from "./provider-auth.js";
import type { createProviderVisibility, VisibleResourceType, VisibleScope } from "./provider.js";
import { parsePlatformContext, samePlatformContext, snapshotProtocolJson, withinPlatformSignal, type PlatformContext } from "./transport.js";

export interface ProviderResourceSelection {
  readonly type:VisibleResourceType;readonly product:string;readonly workspaceId:string;
  readonly ref:string;readonly scope:VisibleScope;
}
export interface ProviderReaderBinding {
  /** Trusted host compares the authenticated caller/token tenancy to this opaque context.
   * Never resolve a different workspace from request body or caller-provided headers.
   */
  matches(caller:ProviderCaller,context:PlatformContext):Promise<boolean>;
}
export class ProviderAccessError extends Error {
  constructor(readonly code:"denied"|"unavailable"|"context_changed"){super("Provider access: "+code);}
}
function selections(raw:readonly ProviderResourceSelection[]):readonly ProviderResourceSelection[]{
  try{
    const copy=snapshotProtocolJson(raw,65536) as unknown as readonly ProviderResourceSelection[];
    const scopes:Record<VisibleResourceType,readonly VisibleScope[]>={dataset:["read"],knowledge_base:["retrieve","apply"],skill:["use"]};
    if(!Array.isArray(copy)||!copy.length||copy.length>100||new Set(copy.map(v=>v&&JSON.stringify([v.type,v.product,v.workspaceId,v.ref,v.scope]))).size!==copy.length)throw Error();
    return Object.freeze(copy.map((v:ProviderResourceSelection)=>{
      if(!v||!["dataset","knowledge_base","skill"].includes(v.type)||!scopes[v.type].includes(v.scope)||typeof v.product!=="string"||! /^[a-z][a-z0-9_-]{0,31}$/.test(v.product)||typeof v.workspaceId!=="string"||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v.workspaceId)||typeof v.ref!=="string"||!v.ref.length||v.ref.length>2048||/[\u0000-\u001f]/.test(v.ref)||Object.keys(v).some(k=>!["type","product","workspaceId","ref","scope"].includes(k)))throw Error();
      return Object.freeze({...v});
    }));
  }catch{throw new ProviderAccessError("denied");}
}
/** Query-only composition. Authorize ALL selected resources before retrieval/model context.
 * work must be read-only, non-billable retrieval, never model generation or a tool command.
 * On loss of permission discard the WHOLE result; never generate then trim individual records.
 * This API does not authorize writes or replace provider-specific row filtering of search hits.
 */
export function createProviderResourceReader(auth:ProviderAuthBinding,visibility:ReturnType<typeof createProviderVisibility>,binding:ProviderReaderBinding){
  return Object.freeze({async read<T>(request:Request,requested:readonly ProviderResourceSelection[],work:(resources:readonly ProviderResourceSelection[],caller:ProviderCaller,signal:AbortSignal)=>Promise<T>,timeoutMs=15000):Promise<T>{
    if(!Number.isSafeInteger(timeoutMs)||timeoutMs<1||timeoutMs>120000)throw new ProviderAccessError("denied");
    const selected=selections(requested);let signal=AbortSignal.any([request.signal,AbortSignal.timeout(timeoutMs)]);
    try{
      const caller=await withinPlatformSignal(()=>verifyProviderRequest(request,auth),signal);
      // Cost-subject operations tokens have no workspace. A separate execution lifecycle is required.
      if(caller.operations||!caller.workspaceId||caller.expiresAt<=Date.now()/1000)throw new ProviderAccessError("denied");
      signal=AbortSignal.any([signal,AbortSignal.timeout(Math.max(1,Math.ceil(caller.expiresAt*1000-Date.now())))]);
      const before=await withinPlatformSignal(()=>visibility.resolve(signal),signal),context=parsePlatformContext(before.context);
      if(await withinPlatformSignal(()=>binding.matches(caller,context),signal)!==true)throw new ProviderAccessError("denied");
      const allowed=(view:Awaited<ReturnType<typeof visibility.resolve>>)=>selected.every(r=>view.permits(r.type,r.product,r.workspaceId,r.ref,r.scope));
      if(!allowed(before))throw new ProviderAccessError("denied");
      const result=await withinPlatformSignal(()=>work(selected,caller,signal),signal);
      const verifiedAfter=await withinPlatformSignal(()=>verifyProviderRequest(request,auth),signal);
      if(verifiedAfter.caller!==caller.caller||verifiedAfter.jti!==caller.jti||verifiedAfter.subject!==caller.subject||verifiedAfter.workspaceId!==caller.workspaceId||verifiedAfter.tenantId!==caller.tenantId||verifiedAfter.verificationRevision!==caller.verificationRevision)throw new ProviderAccessError("context_changed");
      // Recheck expiry/revocation and the current visible set before releasing query data.
      if(caller.expiresAt<=Date.now()/1000||await withinPlatformSignal(()=>auth.current(caller.caller,caller.jti),signal)!==true)throw new ProviderAccessError("denied");
      const after=await withinPlatformSignal(()=>visibility.resolve(signal),signal);
      if(!samePlatformContext(context,after.context)||await withinPlatformSignal(()=>binding.matches(caller,after.context),signal)!==true)throw new ProviderAccessError("context_changed");
      if(!allowed(before)||!allowed(after))throw new ProviderAccessError("denied");
      signal.throwIfAborted();if(caller.expiresAt<=Date.now()/1000)throw new ProviderAccessError("denied");return result;
    }catch(error){if(error instanceof ProviderAccessError||error instanceof ProviderAuthenticationError)throw error;throw new ProviderAccessError("unavailable");}
  }});
}
