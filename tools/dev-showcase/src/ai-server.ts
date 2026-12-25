import {randomBytes,randomUUID} from 'node:crypto';
import {createAiServer,type AiActor,type AiStore} from '@vxturestudio/ai-framework-server';
import {sameScope,terminal,needsAiConfirmation,parseAiAttachment,type AiAttachment,type AiScope} from '@vxturestudio/ai-framework/contracts';
import {sampleOptionsAllowed,sampleSkillBody,SAMPLE_UPLOAD} from './ai-execution';
import type {AiDiscussion} from '@vxturestudio/ai-framework/controller';
type Uploaded={file:AiAttachment;scopeKey:string;text:string};
type Sample={uploads:Map<string,Uploaded>;id:string;generation:number;expires:number;values:Map<string,{version:number;value:string}>;focus:Map<string,AiDiscussion>;runtime:ReturnType<typeof createAiServer>};
const key=Symbol.for('vxture.framework.showcase.ai.attachments-v1'),host=globalThis as typeof globalThis & {[key]?:Map<string,Sample>},samples=host[key]??=new Map<string,Sample>();
const origins=new Set(['http://127.0.0.1:4117','http://localhost:4117']);
function sample():Sample{const uploads=new Map<string,Uploaded>(),values=new Map<string,{version:number;value:string}>(),focus=new Map<string,AiDiscussion>();const store:AiStore={load:async key=>values.get(key)??null,compareExchange:async(key,expected,value)=>{const old=values.get(key);if((old?.version??0)!==expected)return false;values.set(key,{version:expected+1,value});return true;}};
 const runtime=createAiServer({productId:'internal-ai-sample',deploymentId:'local-only',namespace:'showcase-s5'},{store,authorize:async()=>true,authorizeAttachments:async(actor,command)=>!!command.attachments?.length&&command.attachments.length<=SAMPLE_UPLOAD.count&&command.attachments.every(file=>{const stored=uploads.get(file.id);return !!stored&&stored.scopeKey===actor.scope.key&&JSON.stringify(stored.file)===JSON.stringify(file);}),authorizeOptions:async(_actor,command)=>!!command.options&&sampleOptionsAllowed(command.options),audit:async()=>{},execute:async context=>{
  if(context.kind==='cancel'){await context.emit({type:'run.status',payload:{status:'cancelled'}});return;}
  const text='text' in context.command?context.command.text:'';
  if(context.kind==='confirm'){await context.emit({type:'run.status',payload:{status:'decision' in context.command&&context.command.decision==='approve'?'succeeded':'partial'}});return;}
  await new Promise(resolve=>setTimeout(resolve,text.includes('[slow]')?5000:1100));
  const current=await runtime.snapshot(context.actor,context.run.runId);if(terminal(current.status)||current.cancellation!=='none')return;
  if(text.includes('[failure]')){await context.emit({type:'run.status',payload:{status:'failed'}});return;}
  if(text.includes('[unknown]'))throw Error('Controlled external outcome without terminal evidence');
  const files=context.submission.attachments??[],attached=files.map(file=>{const stored=uploads.get(file.id);if(!stored||stored.scopeKey!==context.actor.scope.key)throw Error('Unavailable attachment');return file.name+'\n'+stored.text.slice(0,4000);}).join('\n\n');
  const body=sampleSkillBody(context.submission.options)+(attached?'\n\n'+attached:'');
  await context.emit({type:'message.upsert',payload:{id:'answer-'+context.run.runId,revision:1,role:'assistant',state:'complete',text:'\u5df2\u6574\u7406\u4e3a\u53ef\u4fee\u6539\u7684\u884c\u52a8\u8349\u7a3f\u3002\u8bf7\u5148\u6838\u5bf9\uff0c\u518d\u51b3\u5b9a\u662f\u5426\u91c7\u7eb3\u3002\n'+body}});
  await context.emit({type:'artifact.upsert',payload:{id:'plan-'+context.run.runId,revision:1,state:'ready',title:'\u884c\u52a8\u8349\u7a3f',reference:'sample-plan:'+context.run.runId}});
  await context.emit({type:'model.completed',payload:{}});
  // Local fixtures explicitly simulate an operation after the draft is returned.
  const risk = text.includes('[review]') ? 'high' : text.includes('[apply]') ? 'low' : null;
  const mode = context.submission.options?.confirmationMode ?? 'ask_always';
  if (risk && needsAiConfirmation(mode, risk)) {
   await context.emit({type:'confirmation.required',payload:{
    id:'review-'+context.run.runId,operationId:'apply-local-sample',version:1,intentId:'decision-'+context.run.runId,
    expiresAt:Date.now()+(context.submission.options?300000:30000),summary:'\u5c06\u5f53\u524d\u8349\u7a3f\u5e94\u7528\u5230\u672c\u5730\u6837\u672c\u8bb0\u5f55\u3002',state:'pending',
   }});
   return;
  }
  await context.emit({type:'run.status',payload:{status:'succeeded'}});
 }});return {uploads,id:randomBytes(24).toString('hex'),generation:Date.now(),expires:Date.now()+86400000,values,focus,runtime};}
/** Development-only BFF. No model, platform grant or external business effect. */
export async function showcaseAi(request:Request,plane:'customer'|'workforce'){
 const url=new URL(request.url),origin='http://'+(request.headers.get('host')??url.host),headers:Record<string,string>={'cache-control':'private, no-store','x-content-type-options':'nosniff','x-framework-sample':'local-ai-no-platform-authority'},reply=(data:unknown,status=200)=>Response.json(data,{status,headers});
 if(process.env.NODE_ENV!=='development'||!origins.has(url.origin)||!origins.has(origin))return new Response(null,{status:404});
 if(!['GET','POST'].includes(request.method))return reply({},405);
 const uploadRequest=url.searchParams.get('operation')==='upload';
 if(request.method==='POST'&&(request.headers.get('origin')!==origin||(uploadRequest?!request.headers.get('content-type')?.startsWith('multipart/form-data;'):request.headers.get('content-type')?.split(';')[0]!=='application/json')||![null,'same-origin','none'].includes(request.headers.get('sec-fetch-site'))))return reply({},403);
 const params=[...url.searchParams.keys()];if(new Set(params).size!==params.length||params.some(k=>!['operation','workspace','scenario','runId'].includes(k)))return reply({},400);
 const operation=url.searchParams.get('operation')??'bootstrap',workspace=url.searchParams.get('workspace')??'organization-default',scenario=url.searchParams.get('scenario')??'normal';if(!['organization-default','personal-default'].includes(workspace)||!['normal','denied','lost-submit','lost-cancel','lost-confirm'].includes(scenario))return reply({},400);
 const cookies=(request.headers.get('cookie')??'').split(';').map(v=>v.trim()).filter(v=>v.startsWith('vxf_ai='));for(const [id,s]of samples)if(s.expires<Date.now())samples.delete(id);let current=cookies.length===1?samples.get(cookies[0]!.slice(7)):undefined;
 if(!current){if(operation!=='bootstrap'||request.method!=='GET')return reply({code:'denied'},401);if(samples.size>=100)return reply({},503);current=sample();samples.set(current.id,current);headers['set-cookie']='vxf_ai='+current.id+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400';}
 const session=current,scope:AiScope={productId:'internal-ai-sample',deploymentId:'local-only',plane,key:session.id+':'+plane+':'+(plane==='workforce'?'operators':workspace),generation:session.generation},actor:AiActor={principal:plane==='workforce'?'sample-operator':'sample-user',scope},runtime=session.runtime;
 if(scenario==='denied')return reply({code:'denied'},403);
 if(operation==='bootstrap'&&request.method==='GET')return reply({scope,sample:true,uploads:SAMPLE_UPLOAD});
 try{
  if(operation==='upload'&&request.method==='POST'){
   const limit=SAMPLE_UPLOAD.totalBytes+65536,reader=request.body?.getReader();if(!reader)return reply({},400);let size=0;const chunks:Uint8Array[]=[];
   while(true){const next=await reader.read();if(next.done)break;size+=next.value.byteLength;if(size>limit){await reader.cancel();return reply({},413);}chunks.push(next.value);}
   const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
   const data=await new Response(bytes,{headers:{'content-type':request.headers.get('content-type')!}}).formData(),items=[...data.entries()];
   if(!items.length||items.length>SAMPLE_UPLOAD.count||items.some(([name,file])=>name!=='files'||typeof file==='string'))return reply({},400);
   if(session.uploads.size+items.length>32)return reply({},413);
   const accepted:Uploaded[]=[];for(const [,value]of items){const file=value as File,extension=file.name.split('.').at(-1)?.toLowerCase(),mediaType=({txt:'text/plain',md:'text/markdown',csv:'text/csv',json:'application/json'} as Record<string,string>)[extension??''];
    if(!mediaType)return reply({code:'unsupported_file'},415);if(!file.size||file.size>SAMPLE_UPLOAD.bytes)return reply({code:'file_size'},413);
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text))return reply({code:'invalid_text'},400);if(extension==='json')JSON.parse(text);
    accepted.push({scopeKey:scope.key,text,file:parseAiAttachment({id:randomUUID(),name:file.name,mediaType,bytes:file.size})});
   }
   if([...session.uploads.values(),...accepted].reduce((sum,item)=>sum+item.file.bytes,0)>4194304)return reply({},413);
   for(const item of accepted)session.uploads.set(item.file.id,item);return reply({scope,attachments:accepted.map(item=>item.file)});
  }
  if(operation==='remove-upload'&&request.method==='POST'){
   const raw=await request.text();if(raw.length>2048)return reply({},400);const body=JSON.parse(raw);if(!body||Object.keys(body).length!==1||typeof body.id!=='string')return reply({},400);const file=session.uploads.get(body.id);if(!file)return reply({removed:true});if(file.scopeKey!==scope.key)return reply({},404);
   const used=[...session.values.values()].some(value=>{try{return JSON.parse(value.value).actions?.some((action:any)=>action.kind==='submit'&&action.command.attachments?.some((item:AiAttachment)=>item.id===body.id));}catch{return true;}});if(used)return reply({code:'in_use'},409);
   session.uploads.delete(body.id);return reply({removed:true});
  }
  if(request.method==='GET'){
   if(operation==='snapshot')return reply(await runtime.snapshot(actor,url.searchParams.get('runId')??''));
   if(operation==='history')return reply((await runtime.history(actor)).map(row=>({...row,discussion:session.focus.get(row.runId)??{key:'general',label:'\u81ea\u7531\u5bf9\u8bdd',revision:null}})));
   if(operation==='artifact'){const snapshot=await runtime.snapshot(actor,url.searchParams.get('runId')??'');if(!snapshot.artifacts.some(a=>a.state==='ready'))return reply({},404);return reply({scope,runId:snapshot.runId,discussion:session.focus.get(snapshot.runId),text:snapshot.messages.filter(message=>message.role==="assistant").at(-1)?.text??""});}
   return reply({},400);
  }
  const text=await request.text();if(text.length>131072)return reply({},400);const body=JSON.parse(text);if(!body||Object.keys(body).some(k=>!['command','discussion'].includes(k)))return reply({},400);
  if(operation==='submit'){
   const focus=body.discussion as AiDiscussion;if(!focus||typeof focus.key!=='string'||!/^(general|page:[a-z0-9-]+|work:[a-z0-9-]+)$/.test(focus.key)||typeof focus.label!=='string'||!focus.label||focus.label.length>256||focus.revision!==null&&(typeof focus.revision!=='string'||focus.revision.length>128))return reply({},400);
   const result=await runtime.submit(actor,body.command);session.focus.set(result.snapshot.runId,structuredClone(focus));void runtime.executeNext(actor).catch(()=>{});return scenario==='lost-submit'?reply({code:'unknown'},503):reply(result);
  }
  if(operation==='cancel'||operation==='confirm'){const result=await runtime[operation](actor,body.command);void runtime.executeNext(actor).catch(()=>{});return scenario==='lost-'+operation?reply({code:'unknown'},503):reply(result);}
  if(operation==='reconcile')return reply(await runtime.reconcileSubmission(actor,body.command));
  if(operation==='reconcile-cancel')return reply(await runtime.reconcileCancel(actor,body.command));
  if(operation==='reconcile-confirmation')return reply(await runtime.reconcileConfirmation(actor,body.command));
  return reply({},400);
 }catch(error){const code=error&&typeof error==='object'&&'code'in error?String(error.code):error instanceof Error&&['AiContractError','SyntaxError','TypeError'].includes(error.name)?'invalid':'unavailable';return reply({code},code==='denied'?403:code==='not-found'?404:code==='invalid'?400:code==='conflict'?409:503);}
}
