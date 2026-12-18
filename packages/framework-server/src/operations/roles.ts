import { createHash } from "node:crypto";
import { parsePlatformContext, snapshotProtocolJson, type PlatformContext } from "../platform/transport.js";

export interface ProductRole { readonly id:string; readonly label:string; readonly actions:readonly string[] }
export interface ProductRoleState {
  readonly revision:number;
  readonly roles:readonly ProductRole[];
  readonly assignments:Readonly<Record<string,readonly string[]>>;
}
export interface RoleAuthority {
  readonly context:PlatformContext; readonly subject:string; readonly stamp:string;
  readonly allowed:boolean; readonly localRevision:number;
  /** Explicit grant ceiling; being platform owner does not grant every product action. */
  readonly grantableActions:readonly string[];
}
export interface ProductRoleAccess {
  resolve(write:boolean):Promise<RoleAuthority>;
  /** Recheck live platform/resource authority only. Must NOT reopen this role store while locked.
   * Local role revision is checked under the transaction's partition lock instead.
   */
  recheck(authority:RoleAuthority):Promise<boolean>;
  /** Workspace assignments require a current host-verified member relation. */
  memberAllowed?(subject:string,authority:RoleAuthority):Promise<boolean>;
}
export type ProductRoleChange =
  | {readonly kind:"put";readonly role:ProductRole}
  | {readonly kind:"remove";readonly roleId:string}
  | {readonly kind:"assign";readonly subject:string;readonly roles:readonly string[]};
export interface ProductRoleCommand {
  readonly requestId:string; readonly expectedRevision:number; readonly reason:string;
  readonly change:ProductRoleChange;
}
export interface RoleReceipt {readonly hash:string;readonly revision:number}
export interface ProductRoleTransaction {
  current():Promise<ProductRoleState>;
  receipt(subject:string,requestId:string):Promise<RoleReceipt|null>;
  /** CAS state, idempotent receipt and immutable audit MUST be in the same transaction. */
  commit(state:ProductRoleState,command:ProductRoleCommand,authority:RoleAuthority,hash:string):Promise<void>;
}
export interface ProductRoleStore {
  transaction<T>(partition:string,work:(tx:ProductRoleTransaction)=>Promise<T>):Promise<T>;
}
export class ProductRoleError extends Error {
  constructor(readonly code:"invalid_input"|"denied"|"conflict"|"in_use"|"not_found"|"unavailable"|"unknown_outcome"){super("Product role: "+code);}
}
const id=(v:unknown):v is string=>typeof v==="string"&&/^[a-z][a-z0-9_.:-]{0,127}$/.test(v);
const roleId=(v:unknown):v is string=>typeof v==="string"&&/^[a-z][a-z0-9_-]{0,63}$/.test(v);
const operatorSubject=(v:unknown):v is string=>typeof v==="string"&&/^opr_[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const workspaceSubject=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z0-9][A-Za-z0-9_:@.-]{0,255}$/.test(v)&&!/^opr_/i.test(v);
type RolePlane="customer"|"workforce";
const rev=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<Number.MAX_SAFE_INTEGER;
const digest=(v:unknown)=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
function parseRoleState(raw:unknown,plane:RolePlane):ProductRoleState {
  const subject=plane==="workforce"?operatorSubject:workspaceSubject;
  try{
    const v=snapshotProtocolJson(raw,4*1024*1024) as ProductRoleState;
    if(!v||!rev(v.revision)||!Array.isArray(v.roles)||v.roles.length>100||!v.assignments||typeof v.assignments!=="object"||Array.isArray(v.assignments)||Object.keys(v.assignments).length>5000)throw Error();
    const seen=new Set<string>();
    const roles=v.roles.map(r=>{if(!r||!roleId(r.id)||seen.has(r.id)||typeof r.label!=="string"||!r.label.trim()||r.label.length>128||!Array.isArray(r.actions)||r.actions.length>500||r.actions.some((a:unknown)=>!id(a))||new Set(r.actions).size!==r.actions.length)throw Error();seen.add(r.id);return Object.freeze({id:r.id,label:r.label,actions:Object.freeze([...r.actions].sort())});}).sort((a,b)=>a.id.localeCompare(b.id));
    const assignments:Record<string,readonly string[]>=Object.create(null);
    for(const [s,rs]of Object.entries(v.assignments).sort()){if(!subject(s)||!Array.isArray(rs)||rs.length>100||new Set(rs).size!==rs.length||rs.some(r=>!seen.has(r)))throw Error();assignments[s]=Object.freeze([...rs].sort());}
    return Object.freeze({revision:v.revision,roles:Object.freeze(roles),assignments:Object.freeze(assignments)});
  }catch{throw new ProductRoleError("invalid_input");}
}
function authority(raw:RoleAuthority,plane:RolePlane):RoleAuthority {
  const subject=plane==="workforce"?operatorSubject:workspaceSubject;
  try{
    const a=snapshotProtocolJson(raw,131072) as unknown as RoleAuthority,context=parsePlatformContext(a.context);
    if(!a.allowed||context.plane!==plane||!subject(a.subject)||typeof a.stamp!=="string"||!a.stamp.length||a.stamp.length>512||!rev(a.localRevision)||!Array.isArray(a.grantableActions)||a.grantableActions.length>500||a.grantableActions.some(v=>!id(v)))throw Error();
    return Object.freeze({...a,context,grantableActions:Object.freeze([...new Set(a.grantableActions)].sort())});
  }catch{throw new ProductRoleError("denied");}
}
/** Local product permission administration only. Never mutates platform workforce eligibility.
 * Host authority resolves current platform qualification plus local administration permission.
 * Remote qualification and local COMMIT are not a distributed atomic transaction.
 */
function createRoleService(actionsInput:readonly string[],store:ProductRoleStore,access:ProductRoleAccess,plane:RolePlane){
  const subject=plane==="workforce"?operatorSubject:workspaceSubject;
  const parseProductRoleState=(raw:unknown)=>parseRoleState(raw,plane);
  if(!Array.isArray(actionsInput)||actionsInput.length>500||actionsInput.some(a=>!id(a))||new Set(actionsInput).size!==actionsInput.length)throw new ProductRoleError("invalid_input");
  const catalog=new Set(actionsInput);
  async function run<T>(write:boolean,work:(tx:ProductRoleTransaction,a:RoleAuthority)=>Promise<T>){
    const a=authority(await access.resolve(write),plane);
    if(a.grantableActions.some(v=>!catalog.has(v)))throw new ProductRoleError("denied");
    return store.transaction(a.context.partition,async tx=>{const value=await work(tx,a);if(!await access.recheck(a))throw new ProductRoleError("conflict");return value;});
  }
  return Object.freeze({
    read(){return run(false,async(tx,a)=>{const state=parseProductRoleState(await tx.current());if(state.revision!==a.localRevision)throw new ProductRoleError("conflict");return state;});},
    reconcile(raw:ProductRoleCommand){
      let command:ProductRoleCommand;
      try{command=snapshotProtocolJson(raw,65536) as unknown as ProductRoleCommand;if(!command||! /^[A-Za-z0-9_-]{8,128}$/.test(command.requestId)||!rev(command.expectedRevision)||typeof command.reason!=="string"||!command.change)throw Error();}catch{throw new ProductRoleError("invalid_input");}
      return run(false,async(tx,a)=>{const state=parseProductRoleState(await tx.current());if(state.revision!==a.localRevision)throw new ProductRoleError("conflict");const previous=await tx.receipt(a.subject,command.requestId);if(previous&&previous.hash!==digest(command))throw new ProductRoleError("conflict");return previous?Object.freeze({revision:previous.revision,replayed:true}):null;});
    },
    apply(raw:ProductRoleCommand){
      let command:ProductRoleCommand;
      try{command=snapshotProtocolJson(raw,65536) as unknown as ProductRoleCommand;if(!command||Object.keys(command).some(k=>!["requestId","expectedRevision","reason","change"].includes(k))||! /^[A-Za-z0-9_-]{8,128}$/.test(command.requestId)||!rev(command.expectedRevision)||typeof command.reason!=="string"||!command.reason.trim()||command.reason.length>1000||!command.change)throw Error();}catch{throw new ProductRoleError("invalid_input");}
      const hash=digest(command);
      return run(true,async(tx,a)=>{
        const state=parseProductRoleState(await tx.current());
        if(state.revision!==a.localRevision)throw new ProductRoleError("conflict");
        const previous=await tx.receipt(a.subject,command.requestId);
        if(previous){if(previous.hash!==hash)throw new ProductRoleError("conflict");return Object.freeze({revision:previous.revision,replayed:true});}
        if(state.revision!==command.expectedRevision)throw new ProductRoleError("conflict");
        const change=command.change,roles=[...state.roles],assignments={...state.assignments};
        const grant=(role:ProductRole)=>{if(role.actions.some(action=>!catalog.has(action)||!a.grantableActions.includes(action)))throw new ProductRoleError("denied");};
        if(change.kind==="put"){
          if(!change.role||!roleId(change.role.id))throw new ProductRoleError("invalid_input");
          const existing=roles.find(r=>r.id===change.role.id);if(existing)grant(existing);
          // Parse before using .actions; malformed commands fail closed.
          const parsed=parseProductRoleState({revision:state.revision,roles:[change.role],assignments:{}}).roles[0]!;grant(parsed);
          if(existing)roles.splice(roles.indexOf(existing),1,parsed);else roles.push(parsed);
        }else if(change.kind==="remove"){
          const existing=roles.find(r=>r.id===change.roleId);if(!existing)throw new ProductRoleError("not_found");grant(existing);
          if(Object.values(assignments).some(rs=>rs.includes(change.roleId)))throw new ProductRoleError("in_use");roles.splice(roles.indexOf(existing),1);
        }else if(change.kind==="assign"){
          if(!subject(change.subject)||!Array.isArray(change.roles)||change.roles.some(r=>!roleId(r))||change.roles.length>100||new Set(change.roles).size!==change.roles.length)throw new ProductRoleError("invalid_input");
          if(plane==="customer"&&(!access.memberAllowed||await access.memberAllowed(change.subject,a)!==true))throw new ProductRoleError("denied");
          for(const r of new Set([...(assignments[change.subject]??[]),...change.roles])){const definition=roles.find(v=>v.id===r);if(!definition)throw new ProductRoleError("not_found");grant(definition);}
          if(change.roles.length)assignments[change.subject]=Object.freeze([...change.roles]);else delete assignments[change.subject];
        }else throw new ProductRoleError("invalid_input");
        const next=parseProductRoleState({revision:state.revision+1,roles,assignments});
        // The membership relation may change while role definitions are being resolved.
        if(change.kind==="assign"&&plane==="customer"&&await access.memberAllowed!(change.subject,a)!==true)throw new ProductRoleError("denied");
        if(!await access.recheck(a))throw new ProductRoleError("conflict");
        await tx.commit(next,command,a,hash);
        return Object.freeze({revision:next.revision,replayed:false});
      });
    },
  });
}
/** Qualification must come from the current verified platform subject, never from stored roles.
 * Assignment alone cannot create platform admission, owner status, or a user session.
 */
export function effectiveProductActions(stateInput:ProductRoleState,operator:string,qualified:boolean):readonly string[]{
  if(!operatorSubject(operator)||!qualified)return Object.freeze([]);
  const state=parseProductRoleState(stateInput),assigned=new Set(state.assignments[operator]??[]);
  return Object.freeze([...new Set(state.roles.filter(r=>assigned.has(r.id)).flatMap(r=>r.actions))].sort());
}

/** Distinct public factories prevent a customer assignment from being parsed as an employee role. */
export function parseProductRoleState(raw:unknown):ProductRoleState{return parseRoleState(raw,"workforce");}
export function parseWorkspaceRoleState(raw:unknown):ProductRoleState{return parseRoleState(raw,"customer");}
export function createProductRoleService(actions:readonly string[],store:ProductRoleStore,access:ProductRoleAccess){return createRoleService(actions,store,access,"workforce");}
export function createWorkspaceRoleService(actions:readonly string[],store:ProductRoleStore,access:ProductRoleAccess){return createRoleService(actions,store,access,"customer");}
export function effectiveWorkspaceActions(raw:ProductRoleState,subject:string,qualified:boolean):readonly string[]{
  if(!workspaceSubject(subject)||!qualified)return Object.freeze([]);
  const state=parseWorkspaceRoleState(raw),assigned=new Set(state.assignments[subject]??[]);
  return Object.freeze([...new Set(state.roles.filter(role=>assigned.has(role.id)).flatMap(role=>role.actions))].sort());
}
