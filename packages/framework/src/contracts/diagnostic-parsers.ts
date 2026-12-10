import { OPERATIONS_DIAGNOSTIC_CHECKS, type CapabilityVerificationContext, type CapabilityVerificationTarget, type DiagnosticObservation, type OperationsDiagnosticsSnapshot } from "./diagnostics.js";
const record=(raw:unknown):Record<string,unknown>=>{if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("Invalid diagnostic object");return raw as Record<string,unknown>;};
const text=(raw:unknown,max=512):raw is string=>typeof raw==="string"&&raw.length>0&&raw.length<=max&&!/[\u0000-\u001f\u007f]/.test(raw);
const time=(raw:unknown)=>typeof raw==="string"&&raw.length<=64&&Number.isFinite(Date.parse(raw));
export function parseDiagnosticObservation(raw:unknown):DiagnosticObservation {
 const r=record(raw);if(!OPERATIONS_DIAGNOSTIC_CHECKS.some(c=>c.id===r.id)||!["not_configured","not_checked","running","passed","failed","unknown"].includes(String(r.state))||!(r.observedAt===null||time(r.observedAt))||typeof r.detail!=="string"||r.detail.length>4096||["receiptId","code","requestId"].some(k=>r[k]!==undefined&&!text(r[k])))throw Error("Invalid observation");
 return Object.freeze({id:r.id as string,state:r.state as DiagnosticObservation["state"],observedAt:r.observedAt as string|null,detail:r.detail,...(r.receiptId?{receiptId:String(r.receiptId)}:{}),...(r.code?{code:String(r.code)}:{}),...(r.requestId?{requestId:String(r.requestId)}:{})});
}
export function parseOperationsDiagnostics(raw:unknown):OperationsDiagnosticsSnapshot {
 const r=record(raw),runtime=record(r.runtime);if(r.schemaVersion!==1||!text(r.scopeKey)||!Number.isSafeInteger(r.generation)||Number(r.generation)<1||!time(r.observedAt)||!Array.isArray(r.observations)||r.observations.length>100||!time(runtime.startedAt)||typeof runtime.uptimeSeconds!=="number"||!Number.isFinite(runtime.uptimeSeconds)||runtime.uptimeSeconds<0||["pending","unknown","outbox"].some(k=>runtime[k]!==null&&(!Number.isSafeInteger(runtime[k])||Number(runtime[k])<0))||!(runtime.lastFailure===null||text(runtime.lastFailure,128)))throw Error("Invalid diagnostic snapshot");
 const observations=r.observations.map(parseDiagnosticObservation);if(new Set(observations.map(o=>o.id)).size!==observations.length)throw Error("Duplicate observations");
 return Object.freeze({schemaVersion:1,scopeKey:String(r.scopeKey),generation:Number(r.generation),observedAt:String(r.observedAt),observations:Object.freeze(observations),runtime:Object.freeze({startedAt:String(runtime.startedAt),uptimeSeconds:runtime.uptimeSeconds,pending:runtime.pending as number|null,unknown:runtime.unknown as number|null,outbox:runtime.outbox as number|null,lastFailure:runtime.lastFailure as string|null})});
}
export function parseVerificationContext(raw:unknown):CapabilityVerificationContext {
 const r=record(raw);if(r.canReconcile!==undefined&&typeof r.canReconcile!=="boolean"||r.canDescribe!==undefined&&typeof r.canDescribe!=="boolean")throw Error("Invalid recovery capability");if(!text(r.scopeKey)||!Number.isSafeInteger(r.generation)||Number(r.generation)<1||!text(r.scopeLabel)||!text(r.budgetLabel,1024)||typeof r.ready!=="boolean"||!Array.isArray(r.options)||r.options.length>5000)throw Error("Invalid verification context");
 const options=r.options.map(raw=>{const o=record(raw);if(!text(o.id)||!text(o.label))throw Error();return Object.freeze({id:o.id,label:o.label});});if(new Set(options.map(o=>o.id)).size!==options.length)throw Error();
 return Object.freeze({scopeKey:r.scopeKey,generation:Number(r.generation),scopeLabel:r.scopeLabel,budgetLabel:r.budgetLabel,ready:r.ready,canReconcile:r.canReconcile===true,canDescribe:r.canDescribe===true,options:Object.freeze(options)});
}
export function parseVerificationTarget(raw:unknown):CapabilityVerificationTarget {
 const r=record(raw);
 if(!text(r.id)||!text(r.label)||r.operation!==undefined&&!text(r.operation,128)||r.version!==undefined&&!text(r.version,128)||!(r.inputSchema===null||typeof r.inputSchema==="boolean"||r.inputSchema&&typeof r.inputSchema==="object"&&!Array.isArray(r.inputSchema)))throw Error("Invalid target contract");
 if(JSON.stringify(r.inputSchema).length>131072)throw Error("Target contract too large");
 return Object.freeze({id:r.id,label:r.label,inputSchema:r.inputSchema as CapabilityVerificationTarget["inputSchema"],...(r.operation?{operation:String(r.operation)}:{}),...(r.version?{version:String(r.version)}:{})});
}
