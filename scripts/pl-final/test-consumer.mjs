import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from 'node:http';
import pg from '../../output/pl-final/d/tooling/node_modules/pg/lib/index.js';
import Redis from '../../output/pl-final/d/tooling/node_modules/ioredis/built/index.js';
const root=resolve(import.meta.dirname,'../..'),record=JSON.parse(await readFile(resolve(root,process.env.FW_ACCEPTANCE_OUTPUT??'output/pl-final/d','consumer/packed.json'),'utf8'));
if(record.installation!=='passed')throw Error('Clean install must pass');
const {startOfflineProductHost}=await import(pathToFileURL(resolve(record.directory,'host/offline-product-host.js')));
const run=promisify(execFile),docker=async(...args)=>(await run('docker',args,{encoding:'utf8',timeout:60000,windowsHide:true,maxBuffer:4e6})).stdout.trim();
const out=resolve(root,process.env.FW_ACCEPTANCE_OUTPUT??'output/pl-final/d','consumer'),suffix=randomUUID(),names=['fw-d-consumer-pg-'+suffix,'fw-d-consumer-redis-'+suffix],started=[],cases=[],origin='http://127.0.0.1:46123',schema='consumer_'+suffix.replaceAll('-','');let pool,host,redisClient;
try{
 await docker('run','-d','--name',names[0],'--label','codex.task=pl-final-d','--memory','512m','--tmpfs','/var/lib/postgresql/data:rw','-e','POSTGRES_PASSWORD=isolated-fixture-only','-p','127.0.0.1::5432','postgres:16-alpine');started.push(names[0]);
 await docker('run','-d','--name',names[1],'--label','codex.task=pl-final-d','-p','127.0.0.1::6379','--read-only','--memory','128m','--cap-drop','ALL','--user','999:999','redis:7-alpine','redis-server','--save','','--appendonly','no');started.push(names[1]);
 const port=Number((await docker('port',names[0],'5432/tcp')).split(':').at(-1));pool=new pg.Pool({host:'127.0.0.1',port,user:'postgres',password:'isolated-fixture-only',database:'postgres',max:6,connectionTimeoutMillis:2000});
 let ready=false;for(let i=0;i<40;i++){try{await pool.query('SELECT 1');ready=true;break;}catch{await new Promise(r=>setTimeout(r,250));}}assert.ok(ready);
 const redisPort=Number((await docker('port',names[1],'6379/tcp')).split(':').at(-1));redisClient=new Redis({host:'127.0.0.1',port:redisPort,maxRetriesPerRequest:1});
 const redis={eval:(script,keys,args)=>redisClient.eval(script,keys.length,...keys,...args)};
 host=await startOfflineProductHost({pool,redis,schema,appOrigin:origin});
 assert.equal((await pool.query('SELECT schema_name FROM information_schema.schemata WHERE schema_name=$1',[schema])).rowCount,0,'constructor must not run DDL');
 await pool.query(host.migrationSql);await pool.query(host.bootstrapRole.sql,host.bootstrapRole.parameters);cases.push('public-consumer-explicit-migration-no-startup-ddl');
 const login=async(prefix)=>{
  const jar=new Map(),cookies=()=>[...jar].map(([k,v])=>k+'='+v).join('; '),capture=response=>{for(const value of response.headers.getSetCookie()){const pair=value.split(';')[0],i=pair.indexOf('=');if(i>0)jar.set(pair.slice(0,i),pair.slice(i+1));}};
  const first=await host.root.handle(new Request(origin+prefix+'/login'));assert.equal(first.status,303);capture(first);
  const authorize=await fetch(first.headers.get('location'),{redirect:'manual'});assert.equal(authorize.status,303);
  const callback=await host.root.handle(new Request(authorize.headers.get('location'),{headers:{cookie:cookies()}}));capture(callback);assert.equal(callback.status,303,await callback.text());
  return {request:(path,init={})=>new Request(origin+path,{...init,headers:{cookie:cookies(),...init.headers}}),cookies};
 };
 const customer=await login('/auth'),employee=await login('/operations/auth');await host.attachCustomer(customer.request('/auth/session'));cases.push('independent-real-oidc-code-pkce-cookie-flows');
 const browser=await host.browserSession(employee.request('/operations/auth/session'));
 const post=async(path,body)=>host.root.handle(employee.request(path,{method:'POST',headers:{origin,'content-type':'application/json','x-csrf-token':browser.csrf},body:JSON.stringify(body)}));
 const report=await host.root.handle(employee.request('/api/operations/integration/report'));await writeFile(resolve(out,'fixture-policy-events.json'),JSON.stringify(host.audit,null,2));assert.equal(report.status,200,await report.clone().text());
 const initial=await report.json();await writeFile(resolve(out,'initial-report.json'),JSON.stringify(initial,null,2));
 for(const id of ['c1.registration','c1.session','c1.exchange','workforce.access','workforce.members','c2.entitlements','c3.provisioning','atlas.catalog','runos.manifest']){
  const observed=initial.observations.find(o=>o.id===id);assert.equal(observed?.state,'passed',id+': '+JSON.stringify(observed));
 }cases.push('registered-preflight-through-real-http-and-independent-identity');
 const provision=await host.root.handle(host.provisioningRequest());assert.equal(provision.status,200,await provision.text());cases.push('signed-webhook-effect-inbox-cache-ack');
 if(process.env.FW_D_BROWSER_SERVE==='1'){
  let stopHarness=()=>{};
  const server=createServer(async(incoming,outgoing)=>{
   try{
    const path=new URL(incoming.url,origin).pathname;
    if(path==='/__fixture/stop'&&incoming.method==='POST'){outgoing.writeHead(204);outgoing.end();setImmediate(()=>{server.closeAllConnections();server.close(stopHarness);});return;}
    if(path==='/__fixture/session'){outgoing.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});outgoing.end(JSON.stringify(browser));return;}
    if(path==='/__fixture/metrics'){outgoing.writeHead(200,{'content-type':'application/json'});outgoing.end(JSON.stringify({requests:host.service.intelligent.requests}));return;}
    if(path==='/fixture-logo.svg'){outgoing.writeHead(200,{'content-type':'image/svg+xml'});outgoing.end('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="12" fill="#7c8cff"/></svg>');return;}
    if(path==='/app.js'||path==='/app.css'){outgoing.writeHead(200,{'content-type':path.endsWith('.js')?'text/javascript':'text/css'});outgoing.end(await readFile(resolve(record.directory,'web',path.slice(1))));return;}
    if(!path.startsWith('/api/')){outgoing.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});outgoing.end('<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script type="module" src="/app.js"></script></body></html>');return;}
    const chunks=[];for await(const chunk of incoming)chunks.push(Buffer.from(chunk));
    const headers=new Headers();for(const[key,value]of Object.entries(incoming.headers))if(value!==undefined)headers.set(key,Array.isArray(value)?value.join(','):value);
    // Explicit test harness session injection, never exposed by a product or current showcase.
    headers.set('cookie',employee.cookies());const method=incoming.method??'GET';
    const response=await host.root.handle(new Request(origin+incoming.url,{method,headers,...(!['GET','HEAD'].includes(method)?{body:Buffer.concat(chunks).toString('utf8')}:{})}));
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));outgoing.end(Buffer.from(await response.arrayBuffer()));
   }catch{outgoing.writeHead(503);outgoing.end('isolated fixture unavailable');}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(46123,'127.0.0.1',resolve);});
  await writeFile(resolve(out,'browser-ready.json'),JSON.stringify({origin,consumer:record.directory,sourceDebug:Boolean(process.env.FW_D_STAGE),scope:'Ephemeral isolated harness session, not a product login bypass'},null,2));console.log('Isolated browser fixture ready:',origin);
  await new Promise(resolve=>{stopHarness=resolve;for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{server.closeAllConnections();server.close(resolve);});});
 }else{
 const runCheck=async(id,sample,select=()=>true)=>{
  const response=await host.root.handle(employee.request('/api/operations/integration/verification?id='+id));assert.equal(response.status,200,await response.clone().text());const context=await response.json(),target=context.options.find(select);assert.ok(context.ready&&target,id+' ready target');
  const requestId=randomUUID(),result=await post('/api/operations/integration/verification',{id,input:{target:target.id,sample:JSON.stringify(sample)},scopeKey:browser.scope.scopeKey,generation:browser.scope.generation,requestId,confirmed:true});assert.equal(result.status,200,await result.clone().text());const observation=await result.json();
  await writeFile(resolve(out,id.replaceAll('.','-')+'-receipt.json'),JSON.stringify(observation,null,2));assert.equal(observation.state,'passed',id+': '+JSON.stringify(observation));
  const recovered=await host.root.handle(employee.request('/api/operations/integration/verification?'+new URLSearchParams({id,requestId})));assert.equal(recovered.status,200);assert.equal((await recovered.json()).receiptId,observation.receiptId);return observation;
 };
 await runCheck('c3.ack',{expectation:'ready'});
 await runCheck('c3.report',{amount:'1',factKey:'consumer-fact-01',expectation:'accepted'});
 host.service.state.reserveRefused=true;await runCheck('c3.reserve',{amount:'1',factKey:'consumer-fact-02',expectation:'quota_refused'});host.service.state.reserveRefused=false;
 await runCheck('c3.gauge',{value:'5',observedAt:new Date().toISOString()});cases.push('four-c3-exercises-durable-receipts');
 await runCheck('atlas.model',{prompt:'Isolated test',limit:16,stream:false});
 await runCheck('atlas.chat',{prompt:'Isolated test',limit:16,stream:true});
 await runCheck('atlas.data',{operation:'embed',texts:['test']},target=>target.label.toLowerCase().includes('embedding'));
 await runCheck('runos.execution',{arguments:{value:'isolated'}} ,target=>target.label.toLowerCase().includes('echo'));cases.push('atlas-model-json-chat-sse-data-and-runos-through-paid-gate');
 const csrfDenied=await host.root.handle(employee.request('/api/operations/integration/report',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({id:'c1.registration',requestId:randomUUID(),confirmed:true})}));assert.equal(csrfDenied.status,403);cases.push('missing-csrf-denied');
 const beforeRejected=host.service.intelligent.requests.length;
 const hostile=await host.root.handle(employee.request('/api/operations/integration/verification',{method:'POST',headers:{origin:'https://hostile.example','content-type':'application/json','x-csrf-token':browser.csrf},body:JSON.stringify({id:'atlas.model',requestId:randomUUID(),confirmed:true})}));assert.equal(hostile.status,403);
 const crossPlane=await host.root.handle(customer.request('/api/operations/integration/report'));assert.notEqual(crossPlane.status,200);
 assert.equal(host.service.intelligent.requests.length,beforeRejected);cases.push('hostile-origin-and-customer-on-workforce-route-zero-service-calls');
 const shared=await host.readSharedResource(customer.request('/auth/session'));assert.equal(shared.rows.length,1);
 await assert.rejects(host.readSharedResource(customer.request('/auth/session'),true));host.service.intelligent.state.visible=true;
 cases.push('packed-provider-authorized-read-and-whole-result-discard-after-revocation');
 const sourceDebug=Boolean(process.env.FW_D_STAGE);
 await writeFile(resolve(out,sourceDebug?'integration-stage-debug.json':'integration-result.json'),JSON.stringify({passed:true,cases,packages:record.packages,sourceDebug,scope:sourceDebug?'Source-stage debugging only; not packed evidence':'Clean packed consumer; simulated loopback protocol only; real PG/Redis/OIDC crypto'},null,2));console.log(sourceDebug?'Source-stage integration passed:':'Packed consumer integration passed:',cases);
}
}catch(error){await writeFile(resolve(out,'integration-failure-'+Date.now()+'.txt'),String(error.stack??error));throw error;}
finally{await host?.close();await redisClient?.quit();await pool?.end();for(const name of started.reverse())await docker('rm','--force',name);await writeFile(resolve(out,'integration-cleanup.json'),JSON.stringify({removed:started,checkedAt:new Date().toISOString()},null,2));}
