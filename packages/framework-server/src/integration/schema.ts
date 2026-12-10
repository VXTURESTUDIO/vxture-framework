import { Ajv, type ValidateFunction } from "ajv";
import { createHash } from "node:crypto";
import { snapshotProtocolJson } from "../platform/transport.js";
import { ProbeError } from "./probes.js";
/** Compile only the authorized, resolved Runos operation contract, never a browser schema.
 * Compilation failure is closed here; no remote reference loader or schema repair fallback.
 */
export function compileAcceptanceSchema(raw:unknown):ValidateFunction {
 try{
  const schema=snapshotProtocolJson(raw,131072);
  if(typeof schema!=="boolean"&&(!schema||typeof schema!=="object"||Array.isArray(schema)))throw Error();
  const ajv=new Ajv({strict:false,allErrors:false,validateFormats:false,ownProperties:true,addUsedSchema:false});
  const validator=ajv.compile(schema as boolean|Record<string,unknown>);
  // A Promise is truthy. Never let an async schema bypass synchronous input/output checks.
  if((validator as ValidateFunction&{$async?:boolean}).$async===true)throw Error();
  return validator;
 }catch{throw new ProbeError("unavailable");}
}
/** Stable identity of a resolved contract, including same-version registration corrections. */
export function acceptanceContractFingerprint(raw:unknown):string {
 const snapshot=snapshotProtocolJson(raw,1048576);
 const sorted=(value:unknown):unknown=>Array.isArray(value)?value.map(sorted):value!==null&&typeof value==="object"?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([key,item])=>[key,sorted(item)])):value;
 return createHash("sha256").update(JSON.stringify(sorted(snapshot))).digest("hex");
}
