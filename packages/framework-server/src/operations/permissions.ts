import { createHash } from "node:crypto";
import { parsePlatformContext, snapshotProtocolJson, samePlatformContext, type PlatformContext } from "../platform/transport.js";
export interface ProductPermissionFact {
  readonly context: PlatformContext;
  readonly subject: string;
  readonly platformEligibility: "allowed" | "denied" | "unavailable";
  readonly platformRevision: string;
  readonly roleRevision: string;
  readonly roles: readonly string[];
  /** When supplied, local action grants replace the legacy fixed role list. */
  readonly actions?: readonly string[];
  readonly scopes: Readonly<Record<string, readonly string[]>>;
}
export interface ProductActionDefinition {
  readonly id: string;
  readonly roles: readonly string[];
  readonly resourceType: string | null;
  readonly effect: "query" | "command";
}
export interface PermissionResource { readonly type: string; readonly key: string }
export interface PermissionAudit {
  readonly context: PlatformContext; readonly subject: string; readonly action: string;
  readonly resource: PermissionResource | null; readonly result: "allowed" | "denied" | "unavailable"; readonly stamp: string;
}
export interface ProductPermissionPort {
  current(): Promise<ProductPermissionFact>;
  /** Trusted relation resolver. Null resource is only valid for declared global actions. */
  resourceAllowed(fact:ProductPermissionFact,resource:PermissionResource):Promise<boolean>;
  audit(event:PermissionAudit):Promise<void>;
}
export class ProductPermissionError extends Error { constructor(readonly code:"denied"|"unavailable"|"context_changed"){super("Product permission: "+code);} }
function stamp(f:ProductPermissionFact){return createHash("sha256").update(JSON.stringify([f.context,f.subject,f.platformRevision,f.roleRevision,[...f.roles].sort(),f.actions===undefined?null:[...f.actions].sort(),Object.entries(f.scopes).sort().map(([k,v])=>[k,[...v].sort()])])).digest("hex");}
/** No owner bypass: every action requires current product qualification and local permission. */
function createPermissionResolver(definitions:readonly ProductActionDefinition[],port:ProductPermissionPort,plane:"customer"|"workforce"){
  const directory=new Map<string,ProductActionDefinition>();
  for(const d of definitions){if(! /^[a-z][a-z0-9_.:-]{0,127}$/.test(d.id)||directory.has(d.id)||!d.roles.length||d.roles.some(r=>! /^[a-z][a-z0-9_-]{0,63}$/.test(r))||d.resourceType!==null&&! /^[a-z][a-z0-9_-]{0,63}$/.test(d.resourceType)||!["query","command"].includes(d.effect))throw new ProductPermissionError("unavailable");directory.set(d.id,Object.freeze({...d,roles:Object.freeze([...d.roles])}));}
  async function resolve(action:string,resource:PermissionResource|null){
    if(resource!==null){try{resource=snapshotProtocolJson(resource,4096) as unknown as PermissionResource;}catch{throw new ProductPermissionError("denied");}}
    const d=directory.get(action);if(!d)throw new ProductPermissionError("denied");
    // Snapshot BEFORE relation/audit awaits: host-owned objects must not mutate the fence.
    let f:ProductPermissionFact;
    try{const raw=snapshotProtocolJson(await port.current(),1048576) as unknown as ProductPermissionFact;f=Object.freeze({...raw,context:parsePlatformContext(raw.context)});}catch{throw new ProductPermissionError("unavailable");}
    if(!f||f.context?.plane!==plane||!f.context.partition||!f.subject||(plane==="workforce"?! /^opr_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(f.subject):! /^[A-Za-z0-9][A-Za-z0-9_:@.-]{0,255}$/.test(f.subject)||/^opr_/i.test(f.subject))||!f.platformRevision||!f.roleRevision||!Array.isArray(f.roles)||f.roles.some(r=>typeof r!=="string"||! /^[a-z][a-z0-9_-]{0,63}$/.test(r))||!f.scopes||typeof f.scopes!=="object"||Array.isArray(f.scopes)||Object.entries(f.scopes).some(([k,v])=>! /^[a-z][a-z0-9_-]{0,63}$/.test(k)||!Array.isArray(v)||v.some(key=>typeof key!=="string"||!key.length||key.length>512)))throw new ProductPermissionError("unavailable");
    let result:PermissionAudit["result"]=f.platformEligibility==="unavailable"?"unavailable":"denied";
    if(f.actions!==undefined&&(!Array.isArray(f.actions)||f.actions.some(v=>typeof v!=="string"||! /^[a-z][a-z0-9_.:-]{0,127}$/.test(v))))throw new ProductPermissionError("unavailable");
    if(f.platformEligibility==="allowed"&&(f.actions===undefined?d.roles.some(r=>f.roles.includes(r)):f.actions.includes(action))){
      if(d.resourceType===null&&resource===null)result="allowed";
      else if(resource&&resource.type===d.resourceType&&typeof resource.key==="string"&&resource.key.length>0&&resource.key.length<=512&&await port.resourceAllowed(f,resource)===true)result="allowed";
    }
    const fingerprint=stamp(f);
    await port.audit({context:f.context,subject:f.subject,action,resource,result,stamp:fingerprint});
    if(result!=="allowed")throw new ProductPermissionError(result);
    return Object.freeze({context:f.context,subject:f.subject,stamp:fingerprint,effect:d.effect});
  }
  return Object.freeze({resolve,
    async read<T>(action:string,resource:PermissionResource|null,work:(context:PlatformContext)=>Promise<T>):Promise<T>{
      if(resource!==null)resource=Object.freeze({...resource});
      const before=await resolve(action,resource);if(before.effect!=="query")throw new ProductPermissionError("denied");const value=await work(before.context),after=await resolve(action,resource);
      if(before.subject!==after.subject||before.stamp!==after.stamp||!samePlatformContext(before.context,after.context))throw new ProductPermissionError("context_changed");return value;
    },
    /** Writes must compare this stamp inside their own business transaction, not use read(). */
    async commandFence(action:string,resource:PermissionResource|null){const result=await resolve(action,resource);if(result.effect!=="command")throw new ProductPermissionError("denied");return result;},
  });
}

export function createProductPermissionResolver(definitions:readonly ProductActionDefinition[],port:ProductPermissionPort){return createPermissionResolver(definitions,port,"workforce");}
/** Host supplies current user admission, local workspace actions and verified object relations. */
export function createWorkspacePermissionResolver(definitions:readonly ProductActionDefinition[],port:ProductPermissionPort){return createPermissionResolver(definitions,port,"customer");}
