import { createHash, randomUUID } from "node:crypto";
import { ConfigurationError, defineConfigurationRegistry, effectiveConfiguration, validateConfigurationValues, type ConfigurationLayer, type ConfigurationRegistry, type ConfigurationValues, type EffectiveConfiguration } from "@vxturestudio/app-framework/contracts";
import { samePlatformContext, parsePlatformContext, snapshotProtocolJson, type PlatformContext } from "../platform/transport.js";

export interface ConfigurationTarget { readonly level: string; readonly scope: string }
export interface ConfigurationAuthority {
  readonly context: PlatformContext;
  readonly subject: string;
  /** Includes current platform eligibility, local role and resource authorization revision. */
  readonly stamp: string;
  readonly permitted: boolean;
}
export interface ConfigurationVersion extends ConfigurationTarget {
  readonly revision: number;
  readonly values: ConfigurationValues;
  readonly schemaRevision: string;
  readonly createdAt: string;
  readonly createdBy: string;
  readonly note: string;
  readonly restoredFrom: number | null;
}
export interface ConfigurationReceipt {
  readonly requestHash: string;
  readonly revision: number;
  readonly recordedAt: string;
}
export interface ConfigurationPreview {
  readonly token: string;
  readonly fingerprint: string;
  readonly subject: string;
  readonly expiresAt: number;
}
export interface ConfigurationTransaction {
  /** Serializes this target with all configuration mutations and dependent layer reads. */
  lock(target: ConfigurationTarget): Promise<void>;
  current(target: ConfigurationTarget): Promise<ConfigurationLayer | null>;
  /** Explicit precedence order; include an empty revision-0 target slot when absent. */
  layers(target: ConfigurationTarget): Promise<readonly ConfigurationLayer[]>;
  history(target: ConfigurationTarget, before: number | null, limit: number): Promise<readonly ConfigurationVersion[]>;
  version(target: ConfigurationTarget, revision: number): Promise<ConfigurationVersion | null>;
  savePreview(target: ConfigurationTarget, preview: ConfigurationPreview): Promise<void>;
  preview(target: ConfigurationTarget, token: string): Promise<ConfigurationPreview | null>;
  receipt(subject: string, requestId: string): Promise<ConfigurationReceipt | null>;
  /** CAS profile/version, receipt, audit/outbox and preview invalidation MUST commit atomically. */
  commit(input: { readonly target: ConfigurationTarget; readonly expectedRevision: number; readonly version: ConfigurationVersion; readonly subject: string; readonly requestId: string; readonly requestHash: string; readonly authorityStamp: string; readonly plane?: "customer"|"workforce" }): Promise<void>;
}
export interface ConfigurationStore {
  /** Namespace is a verified opaque partition. Throwing work rolls back every mutation. */
  transaction<T>(partition: string, work: (tx: ConfigurationTransaction) => Promise<T>): Promise<T>;
}
export interface ConfigurationAuthorityPort { resolve(target: ConfigurationTarget, write: boolean): Promise<ConfigurationAuthority> }
export interface ConfigurationCommand {
  readonly target: ConfigurationTarget;
  readonly expectedRevision: number;
  readonly requestId: string;
  readonly values?: ConfigurationValues;
  readonly restoreRevision?: number;
  readonly note: string;
}
function canonical(value:unknown):string{
  if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";
  if(value!==null&&typeof value==="object")return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonical((value as Record<string,unknown>)[k])).join(",")+"}";
  return JSON.stringify(value);
}
const digest=(v:unknown)=>createHash("sha256").update(canonical(v)).digest("hex");
const target=(v:ConfigurationTarget)=>{
  if(!v||! /^[a-z][a-z0-9_-]{0,63}$/.test(v.level)||typeof v.scope!=="string"||!v.scope.length||v.scope.length>256||/[\u0000-\u001f]/.test(v.scope))throw new ConfigurationError("invalid_value");
  return Object.freeze({level:v.level,scope:v.scope});
};
function authority(value:ConfigurationAuthority){
  if(value?.permitted!==true||typeof value.subject!=="string"||!value.subject.length||value.subject.length>512||typeof value.stamp!=="string"||!value.stamp.length||value.stamp.length>512)throw new ConfigurationError("denied");
  try{return Object.freeze({permitted:true,subject:value.subject,stamp:value.stamp,context:parsePlatformContext(value.context)});}catch{throw new ConfigurationError("denied");}
}
function sameAuthority(a:ConfigurationAuthority,b:ConfigurationAuthority){return a.subject===b.subject&&a.stamp===b.stamp&&samePlatformContext(a.context,b.context);}
function command(raw:ConfigurationCommand):ConfigurationCommand {
  try {
    const copy=snapshotProtocolJson(raw,1048576) as unknown as ConfigurationCommand;
    if(!copy||Object.keys(copy).some(k=>!["target","expectedRevision","requestId","values","restoreRevision","note"].includes(k)))throw Error();
    return copy;
  } catch {throw new ConfigurationError("invalid_value");}
}
export function createConfigurationService(registryInput:ConfigurationRegistry,store:ConfigurationStore,access:ConfigurationAuthorityPort,clock:()=>number=Date.now){
  const registry=defineConfigurationRegistry(registryInput);
  async function run<T>(raw:ConfigurationTarget,write:boolean,work:(tx:ConfigurationTransaction,t:ConfigurationTarget,a:ConfigurationAuthority)=>Promise<T>){
    const t=target(raw),before=authority(await access.resolve(t,write));
    return store.transaction(before.context.partition,async tx=>{await tx.lock(t);const result=await work(tx,t,before);const after=authority(await access.resolve(t,write));if(!sameAuthority(before,after))throw new ConfigurationError("conflict");return result;});
  }
  async function planned(tx:ConfigurationTransaction,t:ConfigurationTarget,a:ConfigurationAuthority,input:ConfigurationCommand){
    if(!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||input.expectedRevision>=Number.MAX_SAFE_INTEGER||! /^[A-Za-z0-9_-]{8,128}$/.test(input.requestId)||typeof input.note!=="string"||!input.note.trim()||input.note.length>2000||(input.values===undefined)===(input.restoreRevision===undefined))throw new ConfigurationError("invalid_value");
    const requestHash=digest({...input,target:t,schema:registry.revision});
    const receipt=await tx.receipt(a.subject,input.requestId);
    if(receipt){if(receipt.requestHash!==requestHash)throw new ConfigurationError("conflict");return {duplicate:true as const,receipt};}
    const current=await tx.current(t);if((current?.revision??0)!==input.expectedRevision)throw new ConfigurationError("conflict");
    let raw:unknown=input.values;
    if(input.restoreRevision!==undefined){if(!Number.isSafeInteger(input.restoreRevision)||input.restoreRevision<1)throw new ConfigurationError("invalid_value");const old=await tx.version(t,input.restoreRevision);if(!old)throw new ConfigurationError("not_found");raw=old.values;}
    const values=validateConfigurationValues(registry,t.level,raw);
    if(digest(values)===digest(current?.values??{}))throw new ConfigurationError("unchanged");
    const layers=await tx.layers(t);
    const own=layers.filter(l=>l.level===t.level&&l.scope===t.scope);
    if(own.length>1||current&&(own.length!==1||own[0]!.revision!==current.revision||digest(own[0]!.values)!==digest(current.values))||!current&&(own.length!==1||own[0]!.revision!==0||Object.keys(own[0]!.values).length!==0))throw new ConfigurationError("conflict");
    const replacement:ConfigurationLayer={...t,revision:input.expectedRevision+1,values};
    // Preserve host-provided precedence; insert absent target using the required slot contract.
    let found=false;const afterLayers=layers.map(l=>{if(l.level===t.level&&l.scope===t.scope){found=true;return replacement;}return l;});
    if(!found)throw new ConfigurationError("unavailable");
    const before=effectiveConfiguration(registry,layers),after=effectiveConfiguration(registry,afterLayers);
    const fingerprint=digest({requestHash,authority:a,registry,layers});
    const keys=new Set([...Object.keys(current?.values??{}),...Object.keys(values)]);
    const changes=[...keys].filter(k=>digest(current?.values[k]??null)!==digest(values[k]??null)).sort().map(key=>({key,before:current?.values[key]??null,after:values[key]??null}));
    return {duplicate:false as const,requestHash,values,before,after,fingerprint,changes};
  }
  return Object.freeze({registry,
    view(raw:ConfigurationTarget){return run(raw,false,async(tx,t)=>{const current=await tx.current(t),layers=await tx.layers(t);return Object.freeze({target:t,revision:current?.revision??0,values:current?.values??{},effective:effectiveConfiguration(registry,layers),schemaRevision:registry.revision});});},
    history(raw:ConfigurationTarget,before:number|null=null,limit=50){if(before!==null&&(!Number.isSafeInteger(before)||before<1)||!Number.isSafeInteger(limit)||limit<1||limit>100)throw new ConfigurationError("invalid_value");return run(raw,false,async(tx,t)=>{const rows=await tx.history(t,before,limit);if(rows.length>limit||rows.some((v,i)=>v.level!==t.level||v.scope!==t.scope||!Number.isSafeInteger(v.revision)||v.revision<1||before!==null&&v.revision>=before||i>0&&v.revision>=rows[i-1]!.revision))throw new ConfigurationError("unavailable");return Object.freeze({items:Object.freeze([...rows]),nextBefore:rows.length===limit?rows.at(-1)!.revision:null});});},
    preview(raw:ConfigurationCommand){const input=command(raw);return run(input.target,true,async(tx,t,a)=>{const plan=await planned(tx,t,a,input);if(plan.duplicate)return {duplicate:true as const,...plan.receipt};const token=randomUUID(),expiresAt=clock()+300000;await tx.savePreview(t,{token,fingerprint:plan.fingerprint,subject:a.subject,expiresAt});return Object.freeze({duplicate:false as const,token,expiresAt,before:plan.before,after:plan.after,changes:Object.freeze(plan.changes)});});},
    apply(raw:ConfigurationCommand,previewToken:string){
      const input=command(raw);
      if(! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(previewToken))throw new ConfigurationError("invalid_value");
      return run(input.target,true,async(tx,t,a)=>{const plan=await planned(tx,t,a,input);if(plan.duplicate)return Object.freeze({revision:plan.receipt.revision,duplicate:true});const preview=await tx.preview(t,previewToken);if(!preview||preview.subject!==a.subject||preview.fingerprint!==plan.fingerprint||preview.expiresAt<=clock())throw new ConfigurationError("conflict");
        const createdAt=new Date(clock()).toISOString(),version:ConfigurationVersion={...t,revision:input.expectedRevision+1,values:plan.values,schemaRevision:registry.revision,createdAt,createdBy:a.subject,note:input.note,restoredFrom:input.restoreRevision??null};
        await tx.commit({target:t,expectedRevision:input.expectedRevision,version,subject:a.subject,requestId:input.requestId,requestHash:plan.requestHash,authorityStamp:a.stamp,plane:a.context.plane});return Object.freeze({revision:version.revision,duplicate:false});});
    },
    /** Read the original commit receipt; never replay apply to discover an unknown result. */
    reconcile(raw:ConfigurationCommand){
      const input=command(raw);
      if(!Number.isSafeInteger(input.expectedRevision)||input.expectedRevision<0||! /^[A-Za-z0-9_-]{8,128}$/.test(input.requestId)||typeof input.note!=="string"||!input.note.trim()||input.note.length>2000||(input.values===undefined)===(input.restoreRevision===undefined))throw new ConfigurationError("invalid_value");
      return run(input.target,false,async(tx,t,a)=>{
        const receipt=await tx.receipt(a.subject,input.requestId);
        if(!receipt)return null;
        if(receipt.requestHash!==digest({...input,target:t,schema:registry.revision}))throw new ConfigurationError("conflict");
        return Object.freeze({revision:receipt.revision,duplicate:true,recordedAt:receipt.recordedAt});
      });
    },
    /** All execution consumers call the same evaluator; no settings-only shadow copy. */
    effective(raw:ConfigurationTarget):Promise<EffectiveConfiguration>{return run(raw,false,async(tx,t)=>effectiveConfiguration(registry,await tx.layers(t)));},
  });
}
