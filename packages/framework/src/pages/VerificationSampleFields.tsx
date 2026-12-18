"use client";
import { useEffect, useId, useRef, useState } from "react";
import { Field, FieldDescription, FieldGroup, FieldLabel, Input, NativeSelect, Textarea } from "@vxture/design-system";
/** Business-specific fields composed from DS form primitives; server validation remains authoritative. */
export function VerificationSampleFields({id,disabled,onChange,inputSchema}:{id:string;disabled:boolean;onChange:(sample:string)=>void;inputSchema?:Readonly<Record<string,unknown>>|boolean|null|undefined}){
 const prefix=useId();
 const uploadEpoch=useRef(0);
 const [uploading,setUploading]=useState(false),[fileMessage,setFileMessage]=useState("");
 useEffect(()=>()=>{uploadEpoch.current++;},[]);
 const [values,setValues]=useState<Record<string,string>>({amount:"1",expectation:id==="c3.reserve"?"quota_refused":"accepted",limit:"64",stream:"true",operation:"embed",task:"ocr",scenario:"single",argumentMode:"form"});
 const value=(name:string)=>values[name]??"";
 const set=(name:string,next:string)=>setValues(old=>({...old,[name]:next}));
 const schema=typeof inputSchema==="object"&&inputSchema!==null?inputSchema:null;
 const properties=schema?.properties&&typeof schema.properties==="object"&&!Array.isArray(schema.properties)?schema.properties as Record<string,unknown>:null;
 const supportsStructured=id==="runos.execution"&&schema?.type==="object"&&properties&&Object.keys(properties).length<=30&&!["$ref","oneOf","anyOf","allOf","if","patternProperties"].some(k=>schema[k]!==undefined)&&Object.values(properties).every(p=>p&&typeof p==="object"&&!Array.isArray(p)&&["string","number","integer","boolean","array","object","null"].includes(String((p as Record<string,unknown>).type)));
 const structured=supportsStructured&&value("argumentMode")!=="json";
 const required=Array.isArray(schema?.required)?schema.required.filter((v):v is string=>typeof v==="string"):[];
 let sample="";
 try{
  let body:unknown;
  if(id==="c3.ack"){body={expectation:"ready"};}
  else if(id==="c3.report"||id==="c3.reserve"){
   if(!/^[1-9][0-9]{0,17}$/.test(value("amount"))||!/^[A-Za-z0-9_.:-]{8,128}$/.test(value("factKey")))throw Error();
   body={amount:value("amount"),factKey:value("factKey"),expectation:value("expectation")};
  }else if(id==="c3.gauge"){
   if(!/^(0|[1-9][0-9]{0,18})$/.test(value("value"))||BigInt(value("value"))>9223372036854775807n||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value("observedAt"))||!Number.isFinite(Date.parse(value("observedAt"))))throw Error();
   body={value:value("value"),observedAt:new Date(value("observedAt")).toISOString()};
  }else if(id==="atlas.chat"||id==="atlas.model"){
   if(!value("prompt").trim()||!Number.isInteger(Number(value("limit")))||Number(value("limit"))<1||Number(value("limit"))>1024)throw Error();
   body={prompt:value("prompt"),limit:Number(value("limit")),stream:value("stream")==="true",...(value("scenario")!=="single"?{scenario:value("scenario")}:{})};
  }else if(id==="atlas.data"){
   const operation=value("operation");
   if(operation==="embed"){
    const texts=value("texts").split(/\r?\n/).filter(t=>t.trim());if(!texts.length||texts.length>16||texts.some(t=>t.length>2048))throw Error();body={operation,texts};
   }else if(operation==="rerank"){
    const candidates=value("candidates").split(/\r?\n/).filter(t=>t.trim()).map((text,index)=>({id:"candidate-"+(index+1),text}));
    if(!value("query").trim()||value("query").length>2048||!candidates.length||candidates.length>16||candidates.some(c=>c.text.length>2048))throw Error();body={operation,query:value("query"),candidates};
   }else{
    const pages=JSON.parse(value("pages"));if(!Array.isArray(pages)||!pages.length||pages.length>4||pages.some(p=>!p||typeof p!=="object"||!Number.isSafeInteger(p.pageIndex)||p.pageIndex<0||typeof p.imageBase64!=="string"||!p.imageBase64.length||p.imageBase64.length>1400000||!/^[A-Za-z0-9+/]+={0,2}$/.test(p.imageBase64)||Object.keys(p).some(k=>!["pageIndex","imageBase64"].includes(k)))||new Set(pages.map(p=>p.pageIndex)).size!==pages.length)throw Error();body={operation,task:value("task"),pages};
   }
  }else if(id==="runos.execution"){
   let args:Record<string,unknown>;
   if(structured){
    args=Object.create(null) as Record<string,unknown>;
    for(const [name,raw] of Object.entries(properties!)){
     const p=raw as Record<string,unknown>,text=value("arg:"+name);
     if(!text.length){if(required.includes(name))throw Error();continue;}
     if(Array.isArray(p.enum)){const index=Number(text);if(!Number.isInteger(index)||index<0||index>=p.enum.length)throw Error();args[name]=p.enum[index];}
     else if(p.type==="string")args[name]=text;
     else if(p.type==="boolean"){if(!["true","false"].includes(text))throw Error();args[name]=text==="true";}
     else if(p.type==="number"||p.type==="integer"){const n=Number(text);if(!Number.isFinite(n)||p.type==="integer"&&!Number.isSafeInteger(n))throw Error();args[name]=n;}
     else {const parsed=JSON.parse(text);if(p.type==="array"&&!Array.isArray(parsed)||p.type==="object"&&(!parsed||typeof parsed!=="object"||Array.isArray(parsed))||p.type==="null"&&parsed!==null)throw Error();args[name]=parsed;}
    }
   }else{args=JSON.parse(value("arguments"));if(!args||typeof args!=="object"||Array.isArray(args))throw Error();}
   body={arguments:args};
  }else throw Error();
  sample=JSON.stringify(body);if(sample.length>(id==="atlas.data"?6*1024*1024:4096)||uploading)sample="";
 }catch{sample="";}
 useEffect(()=>{onChange(sample);},[sample,onChange]);
 async function upload(files:File[]){
  const epoch=++uploadEpoch.current;set("pages","");setUploading(true);setFileMessage("");
  try{
   if(!files.length||files.length>4||files.some(file=>!file.size||file.size>1024*1024))throw Error();
   const pages=[];
   for(const [pageIndex,file] of files.entries()){
    const bytes=new Uint8Array(await file.arrayBuffer());
    const png=bytes.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v),jpeg=bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255,webp=bytes.length>=12&&String.fromCharCode(...bytes.subarray(0,4))==="RIFF"&&String.fromCharCode(...bytes.subarray(8,12))==="WEBP";
    if(!png&&!jpeg&&!webp)throw Error();
    if(epoch!==uploadEpoch.current)return;
    let binary="";for(let offset=0;offset<bytes.length;offset+=32768)binary+=String.fromCharCode(...bytes.subarray(offset,offset+32768));
    pages.push({pageIndex,imageBase64:btoa(binary)});
   }
   if(epoch!==uploadEpoch.current)return;set("pages",JSON.stringify(pages));setFileMessage(files.map(file=>file.name).join(" / "));
  }catch{if(epoch===uploadEpoch.current)setFileMessage("\u8bf7\u9009\u62e91\u20134\u5f20PNG\u3001JPEG\u6216WebP\u56fe\u7247\uff0c\u6bcf\u5f20\u4e0d\u8d85\u8fc71MiB\u3002");}
  finally{if(epoch===uploadEpoch.current)setUploading(false);}
 }
 const text=(name:string,label:string,multiline=false,description?:string)=><Field key={name} {...(multiline?{span:"full" as const}:{})}><FieldLabel htmlFor={prefix+name}>{label}</FieldLabel>{multiline?<Textarea id={prefix+name} rows={5} maxLength={4096} disabled={disabled} value={value(name)} onChange={event=>set(name,event.target.value)} />:<Input id={prefix+name} maxLength={4096} disabled={disabled} value={value(name)} onChange={event=>set(name,event.target.value)} />}{description&&<FieldDescription>{description}</FieldDescription>}</Field>;
 const select=(name:string,label:string,options:readonly [string,string][])=><Field key={name}><FieldLabel htmlFor={prefix+name}>{label}</FieldLabel><NativeSelect id={prefix+name} disabled={disabled} value={value(name)} onChange={event=>set(name,event.target.value)}>{options.map(([key,title])=><option key={key} value={key}>{title}</option>)}</NativeSelect></Field>;
 return <FieldGroup columns={2}>
  {id==="c3.ack"&&<Field span="full"><FieldDescription>{"\u5e8f\u53f7\u3001\u6295\u9012\u6807\u8bc6\u548c\u4e1a\u52a1\u6548\u679c\u7531\u5df2\u63d0\u4ea4\u7684\u5bbf\u4e3b\u8d26\u672c\u8bfb\u53d6\uff0c\u4e0d\u63a5\u53d7\u624b\u5de5\u58f0\u660e\u5f00\u901a\u6210\u529f\u3002"}</FieldDescription></Field>}
  {(id==="c3.report"||id==="c3.reserve")&&<>{text("amount","\u9a8c\u6536\u6570\u91cf")}{text("factKey","\u5df2\u767b\u8bb0\u4e1a\u52a1\u4e8b\u5b9e\u952e",false,"\u586b\u5199\u539f\u4e1a\u52a1\u4e8b\u5b9e\u6807\u8bc6\uff0c8\u2013128\u4f4d\uff1b\u540c\u4e00\u4e8b\u5b9e\u91cd\u653e\u4fdd\u6301\u539f\u952e\u3002")}{id==="c3.reserve"&&select("expectation","\u9884\u671f\u7ed3\u679c",[["quota_refused","\u989d\u5ea6\u4e0d\u8db3\uff0c\u5e94\u62d2\u7edd"],["accepted","\u989d\u5ea6\u5145\u8db3\uff0c\u5e94\u63a5\u53d7"]])}</>}
  {id==="c3.gauge"&&<>{text("value","\u7edd\u5bf9\u7528\u91cf")}{text("observedAt","\u5b9e\u9645\u91c7\u96c6\u65f6\u95f4",false,"\u4f7f\u7528\u5e26\u65f6\u533a\u7684ISO\u65f6\u95f4\uff0c\u4f8b\u59822026-12-10T08:00:00Z\u3002")}</>}
  {(id==="atlas.chat"||id==="atlas.model")&&<>{select("scenario","\u9a8c\u6536\u573a\u666f",[["single","\u5355\u6b21\u54cd\u5e94"],["tool-roundtrip","\u5de5\u5177\u8c03\u7528\u4e0e\u7ed3\u679c\u7eed\u63a5"],["reasoning-continuation","\u63a8\u7406\u4e0a\u4e0b\u6587\u7eed\u63a5"]])}{text("prompt","\u9a8c\u6536\u63d0\u793a\u8bcd",true)}{text("limit","\u6700\u5927\u8f93\u51faToken\uff081\u20131024\uff09")}{select("stream","\u8fd4\u56de\u65b9\u5f0f",[["true","SSE \u6d41\u5f0f"],["false","JSON \u5b8c\u6574\u54cd\u5e94"]])}</>}
  {id==="atlas.data"&&<>{select("operation","\u5904\u7406\u80fd\u529b",[["embed","A1 \u00b7 \u6587\u672c\u5d4c\u5165"],["parse","A2 \u00b7 \u9875\u9762\u89e3\u6790"],["rerank","A3 \u00b7 \u5019\u9009\u91cd\u6392"]])}{value("operation")==="embed"?text("texts","\u5f85\u5d4c\u5165\u6587\u672c",true,"\u6bcf\u884c\u4e00\u6761\uff0c\u6700\u591a16\u6761\u3002\u7a7a\u884c\u5ffd\u7565\u3002\u6267\u884c\u524d\u7531\u670d\u52a1\u7aef\u6838\u5bf9\u6388\u6743\u6a21\u578b\u3002 "):value("operation")==="rerank"?<>{text("query","\u68c0\u7d22\u95ee\u9898",true)}{text("candidates","\u5019\u9009\u5185\u5bb9",true,"\u6bcf\u884c\u4e00\u6761\uff0c\u6700\u591a16\u6761\uff1b\u7cfb\u7edf\u6309\u8f93\u5165\u987a\u5e8f\u751f\u6210\u5019\u9009ID\u3002")}</>:<>{select("task","\u89e3\u6790\u4efb\u52a1",[["ocr","\u6587\u5b57\u8bc6\u522b"],["layout","\u7248\u9762\u5206\u6790"],["table","\u8868\u683c\u8bc6\u522b"],["formula","\u516c\u5f0f\u8bc6\u522b"]])}{<Field span="full"><FieldLabel htmlFor={prefix+"files"}>{"\u9a8c\u6536\u9875\u9762\u56fe\u7247"}</FieldLabel><Input id={prefix+"files"} type="file" accept="image/png,image/jpeg,image/webp" multiple disabled={disabled||uploading} onChange={event=>{const files=Array.from(event.currentTarget.files??[]);event.currentTarget.value="";void upload(files);}} /><FieldDescription>{uploading?"\u6b63\u5728\u8bfb\u53d6\u56fe\u7247\u2026":fileMessage||"\u6700\u591a4\u5f20\uff0c\u6bcf\u5f201MiB\u3002\u9009\u62e9\u6587\u4ef6\u4ec5\u5728\u672c\u673a\u7ec4\u6210\u6837\u672c\uff0c\u786e\u8ba4\u6267\u884c\u540e\u624d\u63d0\u4ea4\u89e3\u6790\u3002"}</FieldDescription></Field>}</>}</>}
  {supportsStructured&&select("argumentMode","\u53c2\u6570\u586b\u5199\u65b9\u5f0f",[["form","\u6309\u89c4\u8303\u586b\u5199"],["json","JSON \u5bf9\u8c61"]])}
  {id==="runos.execution"&&(structured?Object.entries(properties!).map(([name,raw])=>{
   const p=raw as Record<string,unknown>,key="arg:"+name,label=(typeof p.title==="string"?p.title:name)+(required.includes(name)?" *":"");
   if(Array.isArray(p.enum))return select(key,label,[["","\u8bf7\u9009\u62e9"],...p.enum.map((v,index)=>[String(index),typeof v==="string"?v:JSON.stringify(v)] as [string,string])]);
   if(p.type==="boolean")return select(key,label,[["","\u8bf7\u9009\u62e9"],["true","\u662f"],["false","\u5426"]]);
   return text(key,label,p.type==="array"||p.type==="object",typeof p.description==="string"?p.description:undefined);
  }):text("arguments","\u5de5\u5177\u53c2\u6570JSON",true,"\u6309\u7167\u6240\u9009\u5de5\u5177\u7684\u8f93\u5165\u89c4\u8303\u586b\u5199\u5bf9\u8c61\uff1b\u64cd\u4f5c\u4e0e\u7248\u672c\u7531\u6388\u6743\u76ee\u5f55\u51b3\u5b9a\u3002"))}
  <Field span="full"><FieldDescription>{sample?"\u6837\u672c\u5df2\u5f62\u6210\uff0c\u53ef\u5728\u8bfb\u53d6\u6388\u6743\u8303\u56f4\u5e76\u9009\u62e9\u76ee\u6807\u540e\u6267\u884c\u3002":"\u586b\u5199\u5b8c\u6574\u6837\u672c\u540e\u624d\u80fd\u6267\u884c\uff1b\u7981\u6b62\u8f93\u5165\u51ed\u636e\u3002"}</FieldDescription></Field>
 </FieldGroup>;
}
