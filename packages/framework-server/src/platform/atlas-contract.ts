import { createHash } from "node:crypto";
import { parseAtlasContract, type AtlasContract } from "./atlas-parsers.js";
import { PLATFORM_OPERATIONS, PlatformProtocolError, platformJson, protocolRecord, requirePlatformStatus, snapshotProtocolJson, type PlatformLease, type PlatformOperation } from "./transport.js";

/** Safe runtime refusal projection. No upstream message, prompt, provider record or token.
 * retryable is Atlas' reported classification, NOT permission to repeat a billable command.
 */
export class AtlasRuntimeError extends PlatformProtocolError {
  constructor(operation:PlatformOperation,status:number,readonly runtimeCode:string,readonly retryable:boolean,readonly requestId:string|null,readonly retryAfterMs:number|null){
    super(status===401?"unauthenticated":status===403?"denied":status===409||status===412?"conflict":status>=500&&PLATFORM_OPERATIONS[operation].effect==="command"?"unknown_outcome":"unavailable",operation,status);
  }
}
export function snapshotAtlasContract(input:AtlasContract):AtlasContract {
  const contract=parseAtlasContract(snapshotProtocolJson(input,1048576));
  // c1 follows Atlas runtime/contract.ts exactly: code-unit paths/fields, rule order retained.
  const rules=Object.keys(contract.requests).sort().flatMap(path=>(contract.requests[path]??[]).map(rule=>`${path} ${rule.kind} ${[...rule.fields].sort().join("|")}${rule.given?" given:"+[...rule.given].sort().join("|"):""} -> ${rule.code}`));
  const material=[...contract.errorCodes.map(e=>`${e.code}:${e.retryable?"1":"0"}`),...rules].join("\n");
  const fingerprint="c1-"+createHash("sha256").update(material).digest("hex").slice(0,12);
  if(contract.fingerprint!==fingerprint)throw Error("Atlas contract fingerprint mismatch");
  return contract;
}
export function assertAtlasErrorClassification(code:string,retryable:boolean,contract?:AtlasContract):void {
  if(! /^[A-Z][A-Z0-9_]{0,127}$/.test(code))throw Error("Invalid Atlas error code");
  if(contract){const known=contract.errorCodes.find(e=>e.code===code);if(!known||known.retryable!==retryable)throw Error("Atlas contract changed");}
}
/** Validate the FINAL authorized request, including attribution added by the trusted host.
 * Required-with is triggered by field presence (even blank), preventing partial attribution.
 * This checks the published presence rules, not a replacement for task-specific validators.
 */
export function assertAtlasRequestContract(contract:AtlasContract,path:string,raw:unknown):void {
  const rules=contract.requests[path];if(!rules)throw Error("Missing Atlas request contract");
  const body=protocolRecord(raw);
  const populated=(key:string)=>{
    const value=body[key];return Object.hasOwn(body,key)&&value!==null&&value!==undefined&&(typeof value!=="string"||value.trim().length>0)&&(!Array.isArray(value)||value.length>0);
  };
  for(const rule of rules){
    const active=rule.kind!=="requiredWith"||(rule.given??[]).every(key=>Object.hasOwn(body,key));
    if(active&&!(rule.kind==="oneOf"?rule.fields.some(populated):rule.fields.every(populated)))throw Error("Incomplete Atlas request");
  }
}
/** Consume a bounded refusal body before releasing the transport lease. Never auto-retry. */
export async function requireAtlasStatus(lease:PlatformLease,operation:PlatformOperation,contract?:AtlasContract):Promise<void>{
  const status=lease.response.status;if(status===200)return;
  if(!lease.response.headers.get("content-type")?.toLowerCase().includes("application/json")){requirePlatformStatus(lease,operation);return;}
  const raw=await platformJson(lease,operation,65536);
  try{
    const body=protocolRecord(raw);
    if(typeof body.code!=="string"||typeof body.retryable!=="boolean"||body.requestId!==undefined&&(typeof body.requestId!=="string"||! /^[\x21-\x7e]{1,256}$/.test(body.requestId))||body.retryAfterMs!==undefined&&(!Number.isSafeInteger(body.retryAfterMs)||Number(body.retryAfterMs)<0||Number(body.retryAfterMs)>86400000))throw Error();
    assertAtlasErrorClassification(body.code,body.retryable,contract);
    throw new AtlasRuntimeError(operation,status,body.code,body.retryable,typeof body.requestId==="string"?body.requestId:null,typeof body.retryAfterMs==="number"?body.retryAfterMs:null);
  }catch(error){if(error instanceof AtlasRuntimeError)throw error;throw new PlatformProtocolError(status>=500&&PLATFORM_OPERATIONS[operation].effect==="command"?"unknown_outcome":"invalid_response",operation,status);}
}
