import { createHash, randomUUID } from "node:crypto";
import { samePlatformContext, parsePlatformContext, snapshotProtocolJson, type PlatformContext } from "../platform/transport.js";
export type ProbeStage="configuration"|"connectivity"|"authorization"|"exercise";
export type ProbeState="reserved"|"running"|"succeeded"|"failed"|"unknown"|"receipt_pending";
export interface ProbeDefinition {
  readonly id:string;readonly revision:string;readonly stage:ProbeStage;
  readonly effect:"read"|"write"|"billable";readonly timeoutMs:number;
  readonly maximumInputBytes?:number;
  readonly execute:(context:PlatformContext,input:Readonly<Record<string,unknown>>,signal:AbortSignal,execution?:{readonly receiptId:string;readonly requestId:string})=>Promise<ProbeEvidence>;
  /** Authoritative lookup only; never re-executes the original probe. */
  readonly reconcile?:(receipt:ProbeReceipt,signal:AbortSignal)=>Promise<ProbeEvidence|null>;
}
export interface ProbeEvidence {readonly outcome:"succeeded"|"failed"|"unknown";readonly code:string;readonly references:Readonly<Record<string,string>>}
export interface ProbeReceipt {
  readonly id:string;readonly definition:string;readonly definitionRevision:string;readonly stage:ProbeStage;
  readonly context:PlatformContext;readonly subject:string;readonly requestId:string;readonly fingerprint:string;
  readonly state:ProbeState;readonly startedAt:string;readonly observedAt:string|null;readonly evidence:ProbeEvidence|null;
}
export interface ProbeAuthority {
  resolve(definition:ProbeDefinition):Promise<{readonly context:PlatformContext;readonly subject:string;readonly stamp:string;readonly allowed:boolean}>;
  /** Atomic budget decision; receipt reservation is separate and may conservatively remain occupied. */
  permit(definition:ProbeDefinition,requestId:string):Promise<boolean>;
}
export interface ProbeStore {
  /** Atomic key=(partition,scope,generation,definition,subject,requestId); changed fingerprint conflicts. */
  reserve(receipt:ProbeReceipt):Promise<{readonly created:boolean;readonly receipt:ProbeReceipt}>;
  /** One worker wins; false never authorizes a second execution. */
  transition(id:string,context:PlatformContext,expected:ProbeState,next:ProbeReceipt,previous:ProbeReceipt):Promise<boolean>;
  read(id:string,context:PlatformContext):Promise<ProbeReceipt|null>;
  latest?(context:PlatformContext,definition:string,subject:string):Promise<ProbeReceipt|null>;
  /** Recover a lost HTTP response using the ORIGINAL request ID, without running again. */
  findRequest(context:PlatformContext,definition:string,subject:string,requestId:string):Promise<ProbeReceipt|null>;
}
export class ProbeError extends Error {constructor(readonly code:"invalid_input"|"denied"|"conflict"|"unavailable"){super("Probe: "+code);}}
const digest=(value:unknown)=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
function evidence(value:ProbeEvidence):ProbeEvidence{
  if(!value||!["succeeded","failed","unknown"].includes(value.outcome)||! /^[A-Za-z0-9_.:-]{1,128}$/.test(value.code)||!value.references||typeof value.references!=="object"||Array.isArray(value.references)||Object.keys(value.references).length>32||Object.entries(value.references).some(([k,v])=>/token|secret|authorization|cookie/i.test(k)||typeof v!=="string"||v.length>512||/[\u0000-\u001f]/.test(v)))throw new ProbeError("unavailable");
  return Object.freeze({outcome:value.outcome,code:value.code,references:Object.freeze({...value.references})});
}
export function parseProbeReceipt(raw:unknown):ProbeReceipt {
  try {
    const r=snapshotProtocolJson(raw,131072) as Record<string,unknown>;
    if(!r||Object.keys(r).some(k=>!["id","definition","definitionRevision","stage","context","subject","requestId","fingerprint","state","startedAt","observedAt","evidence"].includes(k)))throw Error();
    const string=(v:unknown,max=512):v is string=>typeof v==="string"&&v.length>0&&v.length<=max&&!/[\u0000-\u001f]/.test(v);
    const time=(v:unknown):v is string=>string(v,64)&&Number.isFinite(Date.parse(v));
    if(!string(r.id)||! /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(r.id)||!string(r.definition,128)||! /^[a-z][a-z0-9_.-]{0,127}$/.test(r.definition)||!string(r.definitionRevision,128)||!["configuration","connectivity","authorization","exercise"].includes(String(r.stage))||!string(r.subject)||!string(r.requestId,128)||! /^[A-Za-z0-9_-]{8,128}$/.test(r.requestId)||!string(r.fingerprint,64)||! /^[a-f0-9]{64}$/.test(r.fingerprint)||!["reserved","running","succeeded","failed","unknown","receipt_pending"].includes(String(r.state))||!time(r.startedAt))throw Error();
    const context=parsePlatformContext(r.context);
    const pending=r.state==="reserved"||r.state==="running";
    if(pending&&(r.observedAt!==null||r.evidence!==null)||!pending&&(!time(r.observedAt)||r.evidence===null))throw Error();
    const parsed=r.evidence===null?null:evidence(r.evidence as ProbeEvidence);
    if(parsed&&r.state!=="receipt_pending"&&parsed.outcome!==r.state||r.observedAt!==null&&Date.parse(String(r.observedAt))<Date.parse(r.startedAt))throw Error();
    return Object.freeze({id:r.id,definition:r.definition,definitionRevision:r.definitionRevision,stage:r.stage as ProbeStage,context,subject:r.subject,requestId:r.requestId,fingerprint:r.fingerprint,state:r.state as ProbeState,startedAt:r.startedAt,observedAt:r.observedAt as string|null,evidence:parsed});
  }catch{throw new ProbeError("unavailable");}
}
/** Deadline bounds waiting even if a host executor ignores cancellation; outcome stays unknown. */
async function withinSignal<T>(work:()=>Promise<T>,signal:AbortSignal):Promise<T>{
  signal.throwIfAborted();let rejectAbort:((reason:unknown)=>void)|null=null;
  const onAbort=()=>rejectAbort?.(new Error("Probe wait cancelled"));
  const cancelled=new Promise<never>((_resolve,reject)=>{rejectAbort=reject;});
  signal.addEventListener("abort",onAbort,{once:true});
  try{signal.throwIfAborted();return await Promise.race([work(),cancelled]);}
  finally{signal.removeEventListener("abort",onAbort);}
}
/** No background network probes on page render; exercise requires an explicit invocation. */
export function createProbeCoordinator(definitions:readonly ProbeDefinition[],store:ProbeStore,authority:ProbeAuthority,clock:()=>number=Date.now){
  const registry=new Map<string,ProbeDefinition>();
  for(const d of definitions){if(d.maximumInputBytes!==undefined&&(!Number.isSafeInteger(d.maximumInputBytes)||d.maximumInputBytes<1||d.maximumInputBytes>8*1024*1024))throw new ProbeError("invalid_input");if(! /^[a-z][a-z0-9_.-]{0,127}$/.test(d.id)||registry.has(d.id)||!d.revision||!Number.isSafeInteger(d.timeoutMs)||d.timeoutMs<1||d.timeoutMs>300000||!["configuration","connectivity","authorization","exercise"].includes(d.stage)||!["read","write","billable"].includes(d.effect)||d.stage!=="exercise"&&d.effect!=="read")throw new ProbeError("invalid_input");registry.set(d.id,Object.freeze({...d}));}
  async function current(d:ProbeDefinition){const a=snapshotProtocolJson(await authority.resolve(d),8192) as Awaited<ReturnType<ProbeAuthority["resolve"]>>;if(a.allowed!==true||typeof a.subject!=="string"||!a.subject.length||a.subject.length>512||typeof a.stamp!=="string"||!a.stamp.length||a.stamp.length>512)throw new ProbeError("denied");return Object.freeze({allowed:true,subject:a.subject,stamp:a.stamp,context:parsePlatformContext(a.context)});}
  const sameReceipt=(a:ProbeReceipt,b:ProbeReceipt)=>a.id===b.id&&a.definition===b.definition&&a.definitionRevision===b.definitionRevision&&a.subject===b.subject&&a.requestId===b.requestId&&a.fingerprint===b.fingerprint&&samePlatformContext(a.context,b.context);
  async function persist(previous:ProbeReceipt,raw:ProbeReceipt){
    const next=parseProbeReceipt(raw);
    try{
      if(await store.transition(previous.id,previous.context,previous.state,next,previous))return next;
      const rawWinner=await store.read(previous.id,previous.context),winner=rawWinner===null?null:parseProbeReceipt(rawWinner);
      if(!winner||!sameReceipt(previous,winner))throw new ProbeError("conflict");
      // A CAS loser returns the stored winner, never its own uncommitted outcome.
      return winner;
    }catch{
      // No success/failed claim is authoritative when persistence itself is unconfirmed.
      return parseProbeReceipt({...next,state:"receipt_pending",evidence:{outcome:"unknown",code:"receipt_persistence_unconfirmed",references:{}}});
    }
  }
  async function checkedRead(id:string,d:ProbeDefinition,a:Awaited<ReturnType<typeof current>>){
    const raw=await store.read(id,a.context),r=raw===null?null:parseProbeReceipt(raw);
    if(r&&(r.id!==id||!samePlatformContext(r.context,a.context)||r.subject!==a.subject||r.definition!==d.id))throw new ProbeError("denied");
    const after=await current(d);
    if(!samePlatformContext(a.context,after.context)||a.subject!==after.subject||a.stamp!==after.stamp)throw new ProbeError("conflict");
    return r;
  }

  return Object.freeze({definitions:Object.freeze(definitions.map(({id,revision,stage,effect,timeoutMs,reconcile})=>Object.freeze({id,revision,stage,effect,timeoutMs,canReconcile:typeof reconcile==="function"}))),
    async run(id:string,input:Readonly<Record<string,unknown>>,requestId:string,confirmed:boolean,signal?:AbortSignal):Promise<ProbeReceipt>{
      signal?.throwIfAborted();
      const maximum=registry.get(id)?.maximumInputBytes??65536;
      try{input=snapshotProtocolJson(input,maximum) as Readonly<Record<string,unknown>>;}catch{throw new ProbeError("invalid_input");}
      const d=registry.get(id);if(!d||! /^[A-Za-z0-9_-]{8,128}$/.test(requestId)||!input||typeof input!=="object"||Array.isArray(input)||Buffer.byteLength(JSON.stringify(input))>maximum||Object.keys(input).some(k=>/token|secret|cookie|authorization|productCode|productId|subject|workspaceId/i.test(k)))throw new ProbeError("invalid_input");
      if(d.effect!=="read"&&!confirmed)throw new ProbeError("denied");
      const before=await current(d),fingerprint=digest([id,d.revision,input,before.context,before.subject,before.stamp]);
      const draft:ProbeReceipt={id:randomUUID(),definition:id,definitionRevision:d.revision,stage:d.stage,context:before.context,subject:before.subject,requestId,fingerprint,state:"reserved",startedAt:new Date(clock()).toISOString(),observedAt:null,evidence:null};
      signal?.throwIfAborted();const reservation=await store.reserve(parseProbeReceipt(draft));
      const reserved=parseProbeReceipt(reservation.receipt);
      if(reserved.definition!==d.id||reserved.definitionRevision!==d.revision||reservation.created&&reserved.id!==draft.id||reserved.fingerprint!==fingerprint||reserved.subject!==before.subject||!samePlatformContext(reserved.context,before.context))throw new ProbeError("conflict");
      if(!reservation.created){const check=await current(d);if(!samePlatformContext(before.context,check.context)||before.subject!==check.subject||before.stamp!==check.stamp)throw new ProbeError("conflict");return reserved;}
      signal?.throwIfAborted();if(!await authority.permit(d,requestId)){
        const persisted=await persist(draft,{...draft,state:"failed",observedAt:new Date(clock()).toISOString(),evidence:{outcome:"failed",code:"policy_denied",references:{}}});
        const check=await current(d);if(!samePlatformContext(before.context,check.context)||before.subject!==check.subject||before.stamp!==check.stamp)throw new ProbeError("conflict");return persisted;
      }
      const running={...draft,state:"running" as const};if(!await store.transition(draft.id,draft.context,"reserved",running,draft))throw new ProbeError("conflict");
      const timeout=AbortSignal.timeout(d.timeoutMs),combined=signal?AbortSignal.any([signal,timeout]):timeout;
      let result:ProbeEvidence;
      try{const check=await current(d);if(!samePlatformContext(before.context,check.context)||before.stamp!==check.stamp||before.subject!==check.subject)throw new ProbeError("conflict");combined.throwIfAborted();
        result=evidence(await withinSignal(()=>d.execute(before.context,input,combined,Object.freeze({receiptId:draft.id,requestId:draft.requestId})),combined));const after=await current(d);
        if(!samePlatformContext(before.context,after.context)||before.stamp!==after.stamp||before.subject!==after.subject)result={outcome:"unknown",code:"context_changed",references:{}};
      }catch{result={outcome:"unknown",code:"outcome_unconfirmed",references:{}};}
      const persisted=await persist(running,{...running,state:result.outcome,observedAt:new Date(clock()).toISOString(),evidence:result});
      const final=await current(d);if(!samePlatformContext(before.context,final.context)||before.subject!==final.subject||before.stamp!==final.stamp)throw new ProbeError("conflict");return persisted;
    },
    async read(id:string,definition:string){const d=registry.get(definition);if(!d)throw new ProbeError("invalid_input");const a=await current(d),receipt=await checkedRead(id,d,a),after=await current(d);if(!samePlatformContext(a.context,after.context)||a.subject!==after.subject||a.stamp!==after.stamp)throw new ProbeError("conflict");return receipt;},
    async latest(definition:string){
      const d=registry.get(definition);if(!d)throw new ProbeError("invalid_input");if(!store.latest)throw new ProbeError("unavailable");
      const a=await current(d),raw=await store.latest(a.context,d.id,a.subject),r=raw===null?null:parseProbeReceipt(raw);
      if(r&&(r.subject!==a.subject||r.definition!==d.id||r.definitionRevision!==d.revision||!samePlatformContext(a.context,r.context)))throw new ProbeError("denied");
      const after=await current(d);if(!samePlatformContext(a.context,after.context)||a.subject!==after.subject||a.stamp!==after.stamp)throw new ProbeError("conflict");return r;
    },
    async findRequest(definition:string,requestId:string){
      const d=registry.get(definition);if(!d||! /^[A-Za-z0-9_-]{8,128}$/.test(requestId))throw new ProbeError("invalid_input");
      const a=await current(d),raw=await store.findRequest(a.context,d.id,a.subject,requestId),r=raw===null?null:parseProbeReceipt(raw);
      if(r&&(r.subject!==a.subject||r.definition!==d.id||r.requestId!==requestId||!samePlatformContext(a.context,r.context)))throw new ProbeError("denied");
      const after=await current(d);if(!samePlatformContext(a.context,after.context)||a.subject!==after.subject||a.stamp!==after.stamp)throw new ProbeError("conflict");return r;
    },
    async reconcile(id:string,definition:string,signal?:AbortSignal){
      const d=registry.get(definition);if(!d?.reconcile)throw new ProbeError("invalid_input");const a=await current(d),r=await checkedRead(id,d,a);
      if(!r||r.subject!==a.subject||r.definition!==definition||r.definitionRevision!==d.revision)throw new ProbeError("denied");
      if(r.state==="succeeded"||r.state==="failed")return r;
      const timeout=AbortSignal.timeout(d.timeoutMs),combined=signal?AbortSignal.any([signal,timeout]):timeout;
      const reconcile=d.reconcile;
      const result=await withinSignal(()=>reconcile(r,combined),combined),after=await current(d);
      if(!samePlatformContext(a.context,after.context)||a.stamp!==after.stamp||a.subject!==after.subject)throw new ProbeError("conflict");
      if(result===null)return r;const parsed=evidence(result);
      const persisted=await persist(r,{...r,state:parsed.outcome,observedAt:new Date(clock()).toISOString(),evidence:parsed});
      const final=await current(d);if(!samePlatformContext(a.context,final.context)||a.subject!==final.subject||a.stamp!==final.stamp)throw new ProbeError("conflict");return persisted;
    },
  });
}
