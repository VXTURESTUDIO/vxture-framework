import {createSampleServer} from '../../../../../../scripts/af05/sample-server';
export const runtime='nodejs';
let sample:ReturnType<typeof createSampleServer>|undefined;
async function handle(request:Request,context:{params:Promise<{operation:string}>}){
 if(process.env.NODE_ENV!=="development")return new Response(null,{status:404});
 // Next may normalize request.url to localhost despite a 127.0.0.1 Host header.
 // Only this local developer fixture accepts either loopback host; never relax the library Origin check.
 const local=new URL('http://'+(request.headers.get('host')??''));
 if(!['127.0.0.1','localhost'].includes(local.hostname)||local.username||local.password||local.pathname!=='/')return new Response('Developer sample is local only',{status:403});
 const instance=await(sample??=createSampleServer()),{operation}=await context.params;
 if(operation==='step'){
  if(request.method!=='POST'||request.headers.get('origin')!==local.origin||request.headers.get('x-sample-csrf')!=='developer-sample')return new Response(null,{status:403});
  await instance.runtime.executeNext(instance.actor);return Response.json({sample:true});
 }
 if(!['submit','confirm','cancel','reconcile','reconcile-cancel','reconcile-confirmation','snapshot','events'].includes(operation))return new Response(null,{status:404});
 return instance.handler(local.origin)(request,operation as 'submit'|'confirm'|'cancel'|'reconcile'|'reconcile-cancel'|'reconcile-confirmation'|'snapshot'|'events');
}
export {handle as GET,handle as POST};
