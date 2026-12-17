import { parsePlatformContext, samePlatformContext, snapshotProtocolJson, withinPlatformSignal, type PlatformContext } from "../platform/transport.js";
export interface ProductAuditEvent {
  readonly id:string;readonly occurredAt:string;readonly subject:string;readonly action:string;
  readonly resourceType:string|null;readonly resourceKey:string|null;readonly result:"allowed"|"denied"|"succeeded"|"failed"|"unknown";
  readonly correlationId:string;readonly revision:string|null;
}
export interface AuditAuthority {readonly context:PlatformContext;readonly subject:string;readonly stamp:string;readonly allowed:boolean;readonly resourceKeys:readonly string[]|null}
export interface ProductAuditQuery {readonly from:string;readonly until:string;readonly action?:string;readonly resourceType?:string;readonly cursor?:string;readonly limit?:number}
export interface ProductAuditStore {
  /** Must filter partition, plane and resourceKeys before cursor/limit; return only safe fields. */
  page(context:PlatformContext,resources:readonly string[]|null,query:ProductAuditQuery):Promise<{readonly items:readonly ProductAuditEvent[];readonly nextCursor:string|null}>;
}
export interface AuditAccess {resolve(exporting:boolean):Promise<AuditAuthority>}
export class AuditError extends Error {constructor(readonly code:"invalid_input"|"denied"|"unavailable"|"context_changed"){super("Audit: "+code);}}
const text=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=512&&!/[\u0000-\u001f]/.test(v);
function query(raw:ProductAuditQuery):ProductAuditQuery{
  try{raw=snapshotProtocolJson(raw,8192) as ProductAuditQuery;}catch{throw new AuditError("invalid_input");}
  if(!raw||typeof raw.from!=="string"||raw.from.length>64||typeof raw.until!=="string"||raw.until.length>64||Object.keys(raw).some(k=>!["from","until","action","resourceType","cursor","limit"].includes(k))||!Number.isFinite(Date.parse(raw.from))||!Number.isFinite(Date.parse(raw.until))||Date.parse(raw.until)<=Date.parse(raw.from)||Date.parse(raw.until)-Date.parse(raw.from)>90*86400000||raw.action!==undefined&&!text(raw.action)||raw.resourceType!==undefined&&!text(raw.resourceType)||raw.cursor!==undefined&&(typeof raw.cursor!=="string"||! /^[A-Za-z0-9_-]{1,2048}$/.test(raw.cursor))||raw.limit!==undefined&&(!Number.isSafeInteger(raw.limit)||raw.limit<1||raw.limit>100))throw new AuditError("invalid_input");
  return Object.freeze({...raw,limit:raw.limit??50});
}
function event(raw:ProductAuditEvent):ProductAuditEvent{
  if(!raw||!text(raw.id)||typeof raw.occurredAt!=="string"||raw.occurredAt.length>64||!Number.isFinite(Date.parse(raw.occurredAt))||!text(raw.subject)||!text(raw.action)||!(raw.resourceType===null||text(raw.resourceType))||!(raw.resourceKey===null||text(raw.resourceKey))||!["allowed","denied","succeeded","failed","unknown"].includes(raw.result)||!text(raw.correlationId)||!(raw.revision===null||text(raw.revision)))throw new AuditError("unavailable");
  return Object.freeze({id:raw.id,occurredAt:raw.occurredAt,subject:raw.subject,action:raw.action,resourceType:raw.resourceType,resourceKey:raw.resourceKey,result:raw.result,correlationId:raw.correlationId,revision:raw.revision});
}
const equal=(a:AuditAuthority,b:AuditAuthority)=>a.subject===b.subject&&a.stamp===b.stamp&&samePlatformContext(a.context,b.context)&&JSON.stringify(a.resourceKeys)===JSON.stringify(b.resourceKeys);
/** The caller sees no partial export if access or scope changes mid-query. */
export function createAuditService(store:ProductAuditStore,access:AuditAccess){
  async function authority(exporting:boolean,signal:AbortSignal){
    const a=snapshotProtocolJson(await withinPlatformSignal(()=>access.resolve(exporting),signal),1048576) as AuditAuthority;
    if(a.allowed!==true||!text(a.subject)||!text(a.stamp)||a.context.plane!=="workforce"||a.resourceKeys!==null&&(!Array.isArray(a.resourceKeys)||a.resourceKeys.length>10000||a.resourceKeys.some(v=>!text(v))))throw new AuditError("denied");
    return Object.freeze({...a,context:parsePlatformContext(a.context),resourceKeys:a.resourceKeys===null?null:Object.freeze([...new Set(a.resourceKeys)].sort())});
  }
  async function page(a:AuditAuthority,q:ProductAuditQuery,signal:AbortSignal){
    const r=snapshotProtocolJson(await withinPlatformSignal(()=>store.page(a.context,a.resourceKeys,q),signal),1048576) as Awaited<ReturnType<ProductAuditStore["page"]>>;
    if(!Array.isArray(r.items)||r.items.length>(q.limit??50)||r.nextCursor!==null&&r.items.length===0||!(r.nextCursor===null||typeof r.nextCursor==="string"&&/^[A-Za-z0-9_-]{1,2048}$/.test(r.nextCursor)))throw new AuditError("unavailable");
    const items=r.items.map(event);
    if(new Set(items.map(e=>e.id)).size!==items.length||items.some(e=>Date.parse(e.occurredAt)<Date.parse(q.from)||Date.parse(e.occurredAt)>=Date.parse(q.until)||q.action!==undefined&&e.action!==q.action||q.resourceType!==undefined&&e.resourceType!==q.resourceType||a.resourceKeys!==null&&(e.resourceKey===null||!a.resourceKeys.includes(e.resourceKey))))throw new AuditError("unavailable");
    return Object.freeze({items:Object.freeze(items),nextCursor:r.nextCursor});
  }
  const deadline=(signal:AbortSignal|undefined,ms:number)=>signal?AbortSignal.any([signal,AbortSignal.timeout(ms)]):AbortSignal.timeout(ms);
  return Object.freeze({
    async query(raw:ProductAuditQuery,signal?:AbortSignal){const active=deadline(signal,15000),q=query(raw),before=await authority(false,active),result=await page(before,q,active);if(!equal(before,await authority(false,active)))throw new AuditError("context_changed");return result;},
    async export(raw:Omit<ProductAuditQuery,"cursor"|"limit">,maximum=5000,signal?:AbortSignal){
      if(!Number.isSafeInteger(maximum)||maximum<1||maximum>10000)throw new AuditError("invalid_input");
      const active=deadline(signal,60000),q=query(raw),before=await authority(true,active),items:ProductAuditEvent[]=[],seen=new Set<string>(),ids=new Set<string>();let cursor:string|null=null;
      do{if(!equal(before,await authority(true,active)))throw new AuditError("context_changed");const result=await page(before,{...q,limit:Math.min(100,maximum-items.length),...(cursor?{cursor}:{})},active);
        for(const e of result.items){if(ids.has(e.id))throw new AuditError("unavailable");ids.add(e.id);items.push(e);}
        cursor=result.nextCursor;if(cursor!==null&&(items.length>=maximum||seen.has(cursor)))throw new AuditError("invalid_input");if(cursor)seen.add(cursor);
      }while(cursor!==null);
      if(!equal(before,await authority(true,active)))throw new AuditError("context_changed");
      const columns=["id","occurredAt","subject","action","resourceType","resourceKey","result","correlationId","revision"] as const;
      // Neutralize spreadsheet formula injection even though the output is a plain CSV.
      const cell=(v:string|null)=>'"'+((v??"").replace(/^\s*[=+@-]/,"'$&")).replaceAll('"','""')+'"';
      return Object.freeze({contentType:"text/csv; charset=utf-8",filename:"product-audit.csv",rowCount:items.length,body:[columns.join(","),...items.map(e=>columns.map(k=>cell(e[k])).join(","))].join("\r\n")});
    },
  });
}
