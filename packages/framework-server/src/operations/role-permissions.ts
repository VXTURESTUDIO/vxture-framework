import { createHash } from "node:crypto";
import { parsePlatformContext, samePlatformContext, snapshotProtocolJson } from "../platform/transport.js";
import { ProductPermissionError, type ProductPermissionFact, type ProductPermissionPort, type PermissionResource, type PermissionAudit } from "./permissions.js";
import { effectiveProductActions, parseProductRoleState, ProductRoleError, type ProductRoleStore, type ProductRoleAccess, type RoleAuthority } from "./roles.js";

export type ProductQualificationFact=Omit<ProductPermissionFact,"roles"|"actions"|"roleRevision">;
export interface ProductRolePermissionHost {
  /** Live verified employee qualification and resource scope. Never a browser-supplied identity. */
  current():Promise<ProductQualificationFact>;
  resourceAllowed:ProductPermissionPort["resourceAllowed"];
  audit:ProductPermissionPort["audit"];
}
function qualification(raw:ProductQualificationFact):ProductQualificationFact {
  try{
    const fact=snapshotProtocolJson(raw,1048576) as unknown as ProductQualificationFact;
    const context=parsePlatformContext(fact.context);
    if(context.plane!=="workforce"||typeof fact.subject!=="string"||! /^opr_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(fact.subject)||!["allowed","denied","unavailable"].includes(fact.platformEligibility)||typeof fact.platformRevision!=="string"||!fact.platformRevision.length||fact.platformRevision.length>128||!fact.scopes||typeof fact.scopes!=="object"||Array.isArray(fact.scopes)||Object.entries(fact.scopes).some(([key,values])=>! /^[a-z][a-z0-9_-]{0,63}$/.test(key)||!Array.isArray(values)||values.some(v=>typeof v!=="string"||!v.length||v.length>512)))throw Error();
    return Object.freeze({...fact,context});
  }catch{throw new ProductPermissionError("unavailable");}
}
/** Concrete role-to-action composition for createProductPermissionResolver.
 * SQL state has no employee admission flag: every resolution intersects live qualification.
 * Writes still compare roleRevision/resource fences inside their business transaction.
 */
export function createProductRolePermissionPort(store:ProductRoleStore,host:ProductRolePermissionHost):ProductPermissionPort {
  return Object.freeze({
    async current(){
      const before=qualification(await host.current());
      const state=await store.transaction(before.context.partition,async tx=>parseProductRoleState(await tx.current()));
      const after=qualification(await host.current());
      if(before.subject!==after.subject||before.platformRevision!==after.platformRevision||before.platformEligibility!==after.platformEligibility||JSON.stringify(before.scopes)!==JSON.stringify(after.scopes)||!samePlatformContext(before.context,after.context))throw new ProductPermissionError("context_changed");
      return Object.freeze({...before,roleRevision:String(state.revision),roles:Object.freeze([...(state.assignments[before.subject]??[])]),actions:effectiveProductActions(state,before.subject,before.platformEligibility==="allowed")});
    },
    resourceAllowed:(fact:ProductPermissionFact,resource:PermissionResource)=>host.resourceAllowed(fact,resource),
    audit:(event:PermissionAudit)=>host.audit(event),
  });
}
const qualificationStamp=(f:ProductQualificationFact)=>createHash("sha256").update(JSON.stringify([f.context,f.subject,f.platformRevision,f.platformEligibility,Object.entries(f.scopes).sort().map(([k,v])=>[k,[...v].sort()])])).digest("hex");
/** Administration uses the same product action grants as normal execution; no owner shortcut.
 * Empty state needs a reviewed host bootstrap migration, never an automatic first-user grant.
 * Recheck intentionally reads only the live host qualification: reopening the SQL role lock
 * from another connection inside a role mutation would deadlock.
 */
export function createProductRoleAdministrationAccess(store:ProductRoleStore,host:ProductRolePermissionHost,actions:{readonly read:string;readonly manage:string}):ProductRoleAccess {
  const directory=Object.freeze({...actions}),port=createProductRolePermissionPort(store,host);
  if(![directory.read,directory.manage].every(a=>typeof a==="string"&&/^[a-z][a-z0-9_.:-]{0,127}$/.test(a)))throw new ProductRoleError("invalid_input");
  return Object.freeze({
    async resolve(write:boolean){
      const f=await port.current(),required=write?directory.manage:directory.read;
      if(f.platformEligibility!=="allowed"||!f.actions?.includes(required))throw new ProductRoleError("denied");
      return Object.freeze({context:f.context,subject:f.subject,stamp:qualificationStamp(f),allowed:true,localRevision:Number(f.roleRevision),grantableActions:Object.freeze([...(f.actions??[])])});
    },
    async recheck(a:RoleAuthority){const f=qualification(await host.current());return f.platformEligibility==="allowed"&&f.subject===a.subject&&samePlatformContext(f.context,a.context)&&qualificationStamp(f)===a.stamp;},
  });
}
