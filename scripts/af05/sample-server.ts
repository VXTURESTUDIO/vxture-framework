import {mkdtemp} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {createAiServer,createAiHttpHandler} from '@vxturestudio/ai-framework-server';
import {createSqliteAiStore} from '@vxturestudio/ai-framework-server/sqlite';
export const SAMPLE_SCOPE={productId:'developer-sample',deploymentId:'local',plane:'customer' as const,key:'sample',generation:1};
/** Developer fixture only. No platform identity, credentials, model or business side effects. */
export async function createSampleServer(){
 const directory=await mkdtemp(join(tmpdir(),'af05-demo-')),store=createSqliteAiStore(join(directory,'sample.db'));
 const actor={principal:'developer-sample',scope:SAMPLE_SCOPE};
 const runtime=createAiServer({productId:SAMPLE_SCOPE.productId,deploymentId:SAMPLE_SCOPE.deploymentId,namespace:'developer-sample'},{store,authorize:async()=>true,audit:async()=>{},execute:async context=>{
  if(context.kind==='cancel'){await context.emit({type:'run.status',payload:{status:'cancelled'}});return;}
  if(context.kind==='confirm'){await context.emit({type:'run.status',payload:{status:'decision' in context.command&&context.command.decision==='approve'?'succeeded':'partial'}});return;}
  const text='text' in context.command?context.command.text:'';
  if(text.toLowerCase().includes('unknown'))throw Error('Controlled uncertain sample');
  await context.emit({type:'message.upsert',payload:{id:'sample-answer',revision:1,role:'assistant',state:'complete',text:'Local executor received your message. No model or business action was invoked.'}});
  await context.emit({type:'model.completed',payload:{}});
  await context.emit({type:'confirmation.required',payload:{id:'review',operationId:'sample-operation',version:1,intentId:'review-'+context.run.runId,expiresAt:Date.now()+300000,summary:'Review the local sample. Approval only completes this fixture.',state:'pending'}});
 }});
 return {runtime,store,actor,handler:(origin:string)=>createAiHttpHandler(runtime,{origin,authenticate:async()=>actor,csrf:async request=>request.headers.get('x-sample-csrf')==='developer-sample',pollMs:100,streamMs:30000})};
}
