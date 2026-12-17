import {object,id,text,integer,list,unique,invalid} from './validation.js';
/** Opaque references only. File bytes, locations and read credentials stay host-owned. */
export interface AiAttachment {readonly id:string;readonly name:string;readonly mediaType:string;readonly bytes:number}
export const AI_ATTACHMENT_LIMITS=Object.freeze({count:8,bytes:33554432,totalBytes:67108864});
export function parseAiAttachment(raw:unknown):AiAttachment {
 const value=object(raw,['id','name','mediaType','bytes']),name=text(value.name,255),mediaType=text(value.mediaType,128),bytes=integer(value.bytes,1);
 if(!name.trim()||/[\\/\r\n]/.test(name)||!/^[-a-z0-9.+]+\/[-a-z0-9.+]+$/.test(mediaType)||bytes>AI_ATTACHMENT_LIMITS.bytes)invalid();
 return Object.freeze({id:id(value.id),name,mediaType,bytes});
}
export function parseAiAttachments(raw:unknown):readonly AiAttachment[]{const files=list(raw,AI_ATTACHMENT_LIMITS.count,parseAiAttachment);unique(files,file=>file.id);if(files.reduce((sum,file)=>sum+file.bytes,0)>AI_ATTACHMENT_LIMITS.totalBytes)invalid();return files;}
