import {createSampleServer} from '../../../../../../scripts/af05/sample-server';
export const runtime='nodejs';
let sample:ReturnType<typeof createSampleServer>|undefined;
async function handle(request:Request,context:{params:Promise<{operation:string}>}){
 const host=new URL(request.url).hostname;
 if(!['127.0.0.1','localhost'].includes(host))return new Response('Developer sample is local only',{status:403});
 const instance=await(sample??=createSampleServer()),{operation}=await context.params;
 if(operation==='step'){
  if(request.method!=='POST'||request.headers.get('origin')!==new URL(request.url).origin||request.headers.get('x-sample-csrf')!=='developer-sample')return new Response(null,{status:403});
  await instance.runtime.executeNext(instance.actor);return Response.json({sample:true});
 }
 if(!['submit','confirm','cancel','reconcile','reconcile-cancel','reconcile-confirmation','snapshot','events'].includes(operation))return new Response(null,{status:404});
 return instance.handler(new URL(request.url).origin)(request,operation as 'submit'|'confirm'|'cancel'|'reconcile'|'reconcile-cancel'|'reconcile-confirmation'|'snapshot'|'events');
}
export {handle as GET,handle as POST};
