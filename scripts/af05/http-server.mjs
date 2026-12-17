import {createServer} from 'node:http';
/** Local fixture bridge only; product Next routes use the Web handler directly. */
export async function startSampleHttp({sample,js,css,port=0}) {
 let origin;
 const server=createServer(async(req,res)=>{
  try {
   if(req.url.startsWith('/api/ai-sample/')) {
    const operation=req.url.split('/')[3].split('?')[0];
    const request=new Request(origin+req.url,{method:req.method,headers:req.headers,...(req.method==='POST'?{body:req,duplex:'half'}:{})});
    let response;
    if(operation==='step') {
     if(req.method!=='POST'||req.headers.origin!==origin||req.headers['x-sample-csrf']!=='developer-sample'){res.writeHead(403).end();return;}
     await sample.runtime.executeNext(sample.actor);response=Response.json({sample:true});
    }else response=await sample.handler(origin)(request,operation);
    res.writeHead(response.status,Object.fromEntries(response.headers));
    const reader=response.body?.getReader();res.on('close',()=>reader?.cancel().catch(()=>{}));
    if(reader)while(true){const {done,value}=await reader.read();if(done)break;res.write(value);}
    res.end();return;
   }
   if(req.url==='/app.js'){res.setHeader('content-type','text/javascript');res.end(js);}
   else if(req.url==='/app.css'){res.setHeader('content-type','text/css');res.end(css);}
   else {res.setHeader('content-type','text/html');res.end('<!doctype html><html><head><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>');}
  }catch{if(!res.headersSent)res.writeHead(503);res.end();}
 });
 await new Promise(r=>server.listen(port,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
 return {server,origin};
}
