import { createHash } from "node:crypto";
import { protocolRecord, snapshotProtocolJson } from "./transport.js";
/** Untrusted MCP output. Preserve both result channels; never fetch or execute content. */
export type RunosContentBlock = Readonly<Record<string, unknown>> & {
  readonly type: "text" | "image" | "audio" | "resource" | "resource_link";
};
function freeze(value:unknown):unknown {
  if(value!==null&&typeof value==="object"){
    for(const child of Object.values(value))freeze(child);
    Object.freeze(value);
  }
  return value;
}
const text=(value:unknown,max:number):value is string=>typeof value==="string"&&Buffer.byteLength(value)<=max;
const label=(value:unknown):value is string=>typeof value==="string"&&value.length>0&&value.length<=2048&&!/[\u0000-\u001f\u007f]/.test(value);
const base64=(value:unknown):value is string=>typeof value==="string"&&value.length<=16*1024*1024&&/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value);
export function parseRunosContent(raw:unknown):readonly RunosContentBlock[]{
  if(raw===undefined)return Object.freeze([]);
  if(!Array.isArray(raw)||raw.length>4096)throw Error("Invalid MCP content");
  const snapshot=snapshotProtocolJson(raw,16*1024*1024) as unknown[];
  const blocks=snapshot.map(value=>{
    const block=protocolRecord(snapshotProtocolJson(value,16*1024*1024));
    switch(block.type){
      case "text":if(!text(block.text,16*1024*1024))throw Error();break;
      case "image":case "audio":if(!label(block.mimeType)||!base64(block.data))throw Error();break;
      case "resource":{
        const resource=protocolRecord(block.resource);
        if(!label(resource.uri)||resource.mimeType!==undefined&&!label(resource.mimeType)||
          (typeof resource.text==="string") === (typeof resource.blob==="string")||
          resource.text!==undefined&&!text(resource.text,16*1024*1024)||resource.blob!==undefined&&!base64(resource.blob))throw Error();
        break;
      }
      case "resource_link":if(!label(block.uri)||!label(block.name)||block.mimeType!==undefined&&!label(block.mimeType))throw Error();break;
      default:throw Error("Unsupported MCP content block");
    }
    return freeze(block) as RunosContentBlock;
  });
  return Object.freeze(blocks);
}
function canonical(value:unknown):string {
  if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";
  if(value!==null&&typeof value==="object")return "{"+Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>JSON.stringify(k)+":"+canonical(v)).join(",")+"}";
  return JSON.stringify(value)??"null";
}
/** Matches Runos skill-package-v1 digest. Registration content_digest is a different digest. */
export function verifyRunosDistribution(blocks:readonly RunosContentBlock[],meta:Readonly<Record<string,unknown>>,capabilityId:string):void {
  if(blocks.length<1||blocks.length>257||blocks[0]?.type!=="text"||!text(blocks[0].text,512*1024)||!label(meta.version_resolved))throw Error();
  const prefix="skill://"+capabilityId+"/"+meta.version_resolved+"/",seen=new Set<string>();
  const resources=blocks.slice(1).map(block=>{
    if(block.type!=="resource")throw Error();
    const resource=protocolRecord(block.resource);
    if(typeof resource.uri!=="string"||!resource.uri.startsWith(prefix)||!label(resource.mimeType)||!text(resource.text,512*1024)||resource.blob!==undefined)throw Error();
    const path=resource.uri.slice(prefix.length);
    if(!/^(?!\/)(?!.*(?:^|\/)\.\.?(?:\/|$))[A-Za-z0-9._\-/]{1,200}$/.test(path)||seen.has(path))throw Error();seen.add(path);
    return {path,mimeType:resource.mimeType,text:resource.text};
  });
  // Older deliveries may omit package metadata. Never claim integrity for them.
  const hasPackageMeta=["delivery_digest","delivery_digest_format","resource_count"].some(key=>meta[key]!==undefined);
  if(hasPackageMeta){
    if(meta.delivery_digest_format!=="skill-package-v1"||meta.resource_count!==resources.length||typeof meta.delivery_digest!=="string"||! /^[a-f0-9]{64}$/.test(meta.delivery_digest))throw Error();
    const actual=createHash("sha256").update(canonical({content:blocks[0].text,resources})).digest("hex");
    if(actual!==meta.delivery_digest)throw Error("Skill delivery digest mismatch");
  }
}
