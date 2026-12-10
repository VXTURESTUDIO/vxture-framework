import { protocolRecord } from "./transport.js";
export interface AtlasModelSummary {readonly modelCode:string;readonly modelName:string;readonly modelType:string;readonly provider:string;readonly protocol:string;readonly capabilities:readonly string[];readonly state:string;readonly deprecatedAt:string|null;readonly behaviorVersion:string}
export interface AtlasEndpointSummary {readonly endpointCode:string;readonly category:string|null;readonly state:string;readonly contextWindow:number|null;readonly maxOutputTokens:number|null;readonly thinkingModes:readonly ("on"|"off")[];readonly toolSupport:{readonly tools:boolean;readonly toolChoice:boolean}}
export interface AtlasRequestRule {readonly kind:"always"|"oneOf"|"requiredWith";readonly fields:readonly string[];readonly given?:readonly string[];readonly code:string}
export interface AtlasContract {readonly fingerprint:string;readonly errorCodes:readonly {readonly code:string;readonly retryable:boolean}[];readonly requests:Readonly<Record<string,readonly AtlasRequestRule[]>>}
const text=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=512&&!/[\u0000-\u001f]/.test(v);
const count=(v:unknown):v is number=>Number.isSafeInteger(v)&&Number(v)>0;
const names=(v:unknown):v is string[]=>Array.isArray(v)&&v.length<=1000&&v.every(text)&&new Set(v).size===v.length;
export function parseAtlasModels(raw:unknown):readonly AtlasModelSummary[]{
  if(!Array.isArray(raw)||raw.length>10000)throw Error("Invalid model directory");const seen=new Set<string>();
  return Object.freeze(raw.map(value=>{const r=protocolRecord(value);if(!text(r.modelCode)||seen.has(r.modelCode)||!text(r.modelName)||!text(r.modelType)||!text(r.provider)||!text(r.protocol)||!names(r.capabilities)||!text(r.state)||!(r.deprecatedAt===null||typeof r.deprecatedAt==="string"&&Number.isFinite(Date.parse(r.deprecatedAt)))||!text(r.behaviorVersion))throw Error("Invalid model summary");seen.add(r.modelCode);
    return Object.freeze({modelCode:r.modelCode,modelName:r.modelName,modelType:r.modelType,provider:r.provider,protocol:r.protocol,capabilities:Object.freeze([...r.capabilities]),state:r.state,deprecatedAt:r.deprecatedAt,behaviorVersion:r.behaviorVersion});}));
}
export function parseAtlasRoutes(raw:unknown){const r=protocolRecord(raw);if(!count(r.maxRequestBytes)||!Array.isArray(r.endpoints)||r.endpoints.length>10000)throw Error("Invalid route directory");const seen=new Set<string>();
  const endpoints=r.endpoints.map(value=>{const e=protocolRecord(value),tools=protocolRecord(e.toolSupport);
    if(!text(e.endpointCode)||seen.has(e.endpointCode)||!(e.category===null||text(e.category))||!text(e.state)||!(e.contextWindow===null||count(e.contextWindow))||!(e.maxOutputTokens===null||count(e.maxOutputTokens))||!Array.isArray(e.thinkingModes)||e.thinkingModes.length>2||e.thinkingModes.some(m=>m!=="on"&&m!=="off")||new Set(e.thinkingModes).size!==e.thinkingModes.length||typeof tools.tools!=="boolean"||typeof tools.toolChoice!=="boolean"||tools.toolChoice&&!tools.tools)throw Error("Invalid route summary");seen.add(e.endpointCode);
    return Object.freeze({endpointCode:e.endpointCode,category:e.category,state:e.state,contextWindow:e.contextWindow,maxOutputTokens:e.maxOutputTokens,thinkingModes:Object.freeze([...e.thinkingModes] as ("on"|"off")[]),toolSupport:Object.freeze({tools:tools.tools,toolChoice:tools.toolChoice})});
  });
  return Object.freeze({endpoints:Object.freeze(endpoints),maxRequestBytes:r.maxRequestBytes});
}
export function parseAtlasContract(raw:unknown):AtlasContract{
  const r=protocolRecord(raw);if(!text(r.fingerprint)||!Array.isArray(r.errorCodes)||r.errorCodes.length>10000)throw Error("Invalid model contract");
  const known=new Set<string>();const errorCodes=r.errorCodes.map(value=>{const e=protocolRecord(value);if(!text(e.code)||known.has(e.code)||typeof e.retryable!=="boolean")throw Error("Invalid error directory");known.add(e.code);return Object.freeze({code:e.code,retryable:e.retryable});});
  const requests:Record<string,readonly AtlasRequestRule[]>=Object.create(null);
  for(const[path,rules]of Object.entries(protocolRecord(r.requests))){if(! /^\/v1\/[a-z][a-z0-9-]*$/.test(path)||!Array.isArray(rules)||rules.length>100)throw Error("Invalid request contract");
    requests[path]=Object.freeze(rules.map(value=>{const rule=protocolRecord(value);if(!["always","oneOf","requiredWith"].includes(String(rule.kind))||!names(rule.fields)||!rule.fields.length||!text(rule.code)||!known.has(rule.code)||rule.kind==="requiredWith"&&(!names(rule.given)||!rule.given.length))throw Error("Invalid request rule");return Object.freeze({kind:rule.kind as AtlasRequestRule["kind"],fields:Object.freeze([...(rule.fields as string[])]),code:rule.code,...(rule.kind==="requiredWith"?{given:Object.freeze([...(rule.given as string[])])}:{})});}));
  }
  for(const path of ["/v1/chat","/v1/embed","/v1/parse","/v1/rerank"])if(!requests[path])throw Error("Missing data surface");
  return Object.freeze({fingerprint:r.fingerprint,errorCodes:Object.freeze(errorCodes),requests:Object.freeze(requests)});
}
const bbox=(raw:unknown):readonly number[]=>{if(!Array.isArray(raw)||raw.length!==4||raw.some(n=>typeof n!=="number"||!Number.isFinite(n)))throw Error("Invalid bounding box");return Object.freeze([...raw] as number[]);};
const collection=(raw:unknown):unknown[]=>{if(!Array.isArray(raw)||raw.length>100000)throw Error("Invalid page collection");return raw;};
export function parseAtlasPage(raw:unknown,task:"layout"|"ocr"|"table"|"formula"):Readonly<Record<string,unknown>>{
  const r=protocolRecord(raw);if(!Number.isSafeInteger(r.pageIndex)||Number(r.pageIndex)<0)throw Error("Invalid page index");const pageIndex=Number(r.pageIndex);
  if(task==="layout")return Object.freeze({pageIndex,blocks:Object.freeze(collection(r.blocks).map(value=>{const v=protocolRecord(value);if(!text(v.blockType))throw Error("Invalid block type");return Object.freeze({bbox:bbox(v.bbox),blockType:v.blockType});}))});
  if(task==="ocr")return Object.freeze({pageIndex,spans:Object.freeze(collection(r.spans).map(value=>{const v=protocolRecord(value);if(typeof v.text!=="string")throw Error("Invalid OCR text");return Object.freeze({bbox:bbox(v.bbox),text:v.text});}))});
  if(task==="table"){if(!Number.isSafeInteger(r.rows)||Number(r.rows)<0||!Number.isSafeInteger(r.cols)||Number(r.cols)<0)throw Error("Invalid table shape");return Object.freeze({pageIndex,rows:r.rows,cols:r.cols,cells:Object.freeze(collection(r.cells).map(value=>{const v=protocolRecord(value);if(!count(v.rowSpan)||!count(v.colSpan)||typeof v.text!=="string")throw Error("Invalid table cell");return Object.freeze({rowSpan:v.rowSpan,colSpan:v.colSpan,text:v.text,bbox:bbox(v.bbox)});}))});}
  if(typeof r.latex!=="string")throw Error("Invalid formula");return Object.freeze({pageIndex,latex:r.latex,bbox:bbox(r.bbox)});
}
