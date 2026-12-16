import {AiServerError,type AiActor} from './types.js';
import type {AiServer} from './runtime.js';
import {AiContractError,sameScope} from '@vxturestudio/ai-framework/contracts';
export interface AiHttpOptions {
 readonly origin:string;
 /** Authenticate and revalidate the product session. Never derive scope from JSON. */
 authenticate(request:Request):Promise<AiActor|null>;
 /** Product's CSRF/session binding, in addition to strict Origin. */
 csrf(request:Request,actor:AiActor):Promise<boolean>;
 readonly pollMs?:number;
 readonly streamMs?:number;
}
const headers={'cache-control':'no-store','content-type':'application/json','x-content-type-options':'nosniff'};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers});
async function body(request:Request){
 if(request.headers.get('content-type')?.split(';')[0]?.trim()!=='application/json')throw new AiServerError('invalid');
 const reader=request.body?.getReader();if(!reader)throw new AiServerError('invalid');let count=0;const chunks:Uint8Array[]=[];
 try{while(true){const {value,done}=await reader.read();if(done)break;count+=value.byteLength;if(count>131072)throw new AiServerError('invalid');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 const all=new Uint8Array(count);let at=0;for(const part of chunks){all.set(part,at);at+=part.length;}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all)) as unknown;
}
/** Product mounts this handler at its own BFF route. Path is a fixed operation, not an upstream URL. */
export function createAiHttpHandler(runtime:AiServer,options:AiHttpOptions){
 const origin=new URL(options.origin).origin;if(origin!==options.origin)throw new AiServerError('invalid');
 const pollMs=options.pollMs??500,streamMs=options.streamMs??30000;
 if(!Number.isSafeInteger(pollMs)||pollMs<10||pollMs>5000||!Number.isSafeInteger(streamMs)||streamMs<100||streamMs>60000)throw new AiServerError('invalid');
 return async(request:Request,operation:'submit'|'confirm'|'cancel'|'reconcile'|'reconcile-cancel'|'reconcile-confirmation'|'snapshot'|'history'|'events'):Promise<Response>=>{
  try{
   if(!['submit','confirm','cancel','reconcile','reconcile-cancel','reconcile-confirmation','snapshot','history','events'].includes(operation))return json({error:'not-found'},404);
   const read=['snapshot','history','events'].includes(operation);if(request.method!==(read?'GET':'POST'))return json({error:'method'},405);
   if(request.headers.get('sec-fetch-site')==='cross-site'||(!read||request.headers.has('origin'))&&request.headers.get('origin')!==origin)return json({error:'denied'},403);
   const a=await options.authenticate(request);if(!a)return json({error:'denied'},401);
   if(!read&&!await options.csrf(request,a))return json({error:'denied'},403);
   if(!read){const command=await body(request);return json(await(operation==='reconcile'?runtime.reconcileSubmission(a,command):operation==='reconcile-cancel'?runtime.reconcileCancel(a,command):operation==='reconcile-confirmation'?runtime.reconcileConfirmation(a,command):runtime[operation as 'submit'|'confirm'|'cancel'](a,command)));}
   const url=new URL(request.url),runId=url.searchParams.get('runId')??'';
   if(operation==='history')return json(await runtime.history(a));
   if(operation==='snapshot')return json(await runtime.snapshot(a,runId));
   let cursor=url.searchParams.get('cursor')??request.headers.get('last-event-id');
   await runtime.events(a,runId,cursor);let first=true,stopped=false,timer:ReturnType<typeof setTimeout>|undefined,lifetime:ReturnType<typeof setTimeout>|undefined,wake:(()=>void)|undefined,streamController:ReadableStreamDefaultController<Uint8Array>|undefined;
   const deadline=Date.now()+streamMs,encoder=new TextEncoder();
   const stop=()=>{if(stopped)return;stopped=true;if(timer)clearTimeout(timer);if(lifetime)clearTimeout(lifetime);wake?.();request.signal.removeEventListener('abort',stop);streamController?.close();};
   const stream=new ReadableStream<Uint8Array>({
    start(controller){streamController=controller;request.signal.addEventListener('abort',stop,{once:true});lifetime=setTimeout(stop,streamMs);if(request.signal.aborted)stop();},
    async pull(controller){
     if(stopped||Date.now()>=deadline){stop();return;}
     try{
      if(!first)await new Promise<void>(resolve=>{wake=resolve;timer=setTimeout(resolve,pollMs);});
      if(stopped)return;
      const current=await options.authenticate(request);
      if(!current||current.principal!==a.principal||!sameScope(current.scope,a.scope))throw new AiServerError('denied');
      const batch=await runtime.events(current,runId,cursor);first=false;
      if(stopped)return;
      // One bounded frame per pull. Cursor expiry asks the client to recover a snapshot.
      const frame=batch.reset?'event: reset\ndata: '+JSON.stringify({snapshot:batch.snapshot})+'\n\n':batch.events.length?batch.events.map(e=>'id: '+e.cursor+'\nevent: ai\ndata: '+JSON.stringify(e)+'\n\n').join(''):'event: snapshot\ndata: '+JSON.stringify({snapshot:batch.snapshot})+'\n\n';
      cursor=batch.snapshot.cursor;controller.enqueue(encoder.encode(frame));
     }catch{if(!stopped){controller.enqueue(encoder.encode('event: unavailable\ndata: {}\n\n'));stop();}}
    },cancel(){streamController=undefined;stop();}
   },{highWaterMark:0});
   return new Response(stream,{headers:{'content-type':'text/event-stream','cache-control':'no-store','x-content-type-options':'nosniff','x-accel-buffering':'no'}});
  }catch(error){const code=error instanceof AiServerError?error.code:error instanceof AiContractError||error instanceof SyntaxError||error instanceof TypeError?'invalid':'unavailable';const status={invalid:400,denied:403,conflict:409,'not-found':404,capacity:429,unavailable:503,'recovery-required':409}[code];return json({error:code},status);}
 };
}
