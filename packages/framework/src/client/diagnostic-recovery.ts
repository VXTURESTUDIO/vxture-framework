import { OPERATIONS_DIAGNOSTIC_CHECKS } from "../contracts/diagnostics.js";
export interface DiagnosticRecoveryRecord {readonly scopeKey:string;readonly generation:number;readonly id:string;readonly requestId:string;readonly startedAt:string;readonly channel:"report"|"verification"}
export interface DiagnosticRecoveryJournal {
 record(value:DiagnosticRecoveryRecord):void;
 list(scopeKey:string,generation:number):readonly DiagnosticRecoveryRecord[];
 complete(scopeKey:string,generation:number,id:string,requestId:string):void;
}
/** Only opaque request metadata is persisted. Never stores samples, targets, credentials or responses.
 * Restoring a record authorizes querying its old receipt, NEVER re-executing the request.
 */
export function createDiagnosticRecoveryJournal(storage:Pick<Storage,"getItem"|"setItem"|"removeItem"|"key"|"length">,namespace="framework:acceptance-recovery"):DiagnosticRecoveryJournal {
 if(!/^[A-Za-z0-9:_-]{1,128}$/.test(namespace))throw Error("Invalid journal namespace");
 const validate=(r:DiagnosticRecoveryRecord)=>{if(!r||typeof r!=="object"||Array.isArray(r)||Object.keys(r).some(k=>!["scopeKey","generation","id","requestId","startedAt","channel"].includes(k))||typeof r.scopeKey!=="string"||!r.scopeKey.length||r.scopeKey.length>512||!Number.isSafeInteger(r.generation)||r.generation<1||!OPERATIONS_DIAGNOSTIC_CHECKS.some(c=>c.id===r.id)||typeof r.requestId!=="string"||! /^[A-Za-z0-9_-]{8,128}$/.test(r.requestId)||typeof r.startedAt!=="string"||r.startedAt.length>64||!Number.isFinite(Date.parse(r.startedAt))||!["report","verification"].includes(r.channel))throw Error("Invalid recovery record");};
 const key=(scopeKey:string,generation:number,id:string,requestId:string)=>namespace+":"+encodeURIComponent(JSON.stringify([scopeKey,generation,id,requestId]));
 return Object.freeze({
  record(raw:DiagnosticRecoveryRecord){validate(raw);const r=Object.freeze({scopeKey:raw.scopeKey,generation:raw.generation,id:raw.id,requestId:raw.requestId,startedAt:raw.startedAt,channel:raw.channel});const k=key(r.scopeKey,r.generation,r.id,r.requestId),old=storage.getItem(k);
   if(old!==null){if(old.length>4096)throw Error("Recovery record unreadable");const existing=JSON.parse(old) as DiagnosticRecoveryRecord;validate(existing);if(existing.scopeKey!==r.scopeKey||existing.generation!==r.generation||existing.id!==r.id||existing.requestId!==r.requestId||existing.channel!==r.channel)throw Error("Recovery key conflict");return;}
   storage.setItem(k,JSON.stringify(r));if(storage.getItem(k)!==JSON.stringify(r))throw Error("Recovery journal write unconfirmed");},
  list(scopeKey:string,generation:number){const result:DiagnosticRecoveryRecord[]=[];if(storage.length>10000)throw Error("Recovery journal too large");for(let i=0;i<storage.length;i++){const k=storage.key(i);if(!k?.startsWith(namespace+":"))continue;const text=storage.getItem(k);if(!text||text.length>4096)throw Error("Recovery record unreadable");const r=JSON.parse(text) as DiagnosticRecoveryRecord;validate(r);if(k!==key(r.scopeKey,r.generation,r.id,r.requestId))throw Error("Recovery record mismatch");if(r.scopeKey===scopeKey&&r.generation===generation)result.push(Object.freeze(r));}return Object.freeze(result.sort((a,b)=>Date.parse(a.startedAt)-Date.parse(b.startedAt)));},
  complete(scopeKey:string,generation:number,id:string,requestId:string){const k=key(scopeKey,generation,id,requestId);storage.removeItem(k);if(storage.getItem(k)!==null)throw Error("Recovery journal removal unconfirmed");},
 });
}
