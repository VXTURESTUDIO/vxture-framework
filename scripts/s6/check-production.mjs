import assert from 'node:assert/strict';
import {readFile,readdir,writeFile,realpath} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(import.meta.dirname,'../..'),out=resolve(root,'output/s6-acceptance');
const server=JSON.parse(await readFile(resolve(out,'production-server.json'),'utf8')),checks=[],traces=[];
const get=async(path,init)=>fetch(server.origin+path,{...init,redirect:'manual',signal:AbortSignal.timeout(20000)});
let ready=false;for(let i=0;i<60;i++){try{if((await get('/components')).status===200){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,250));}assert.ok(ready,'Production host did not become ready');
for(const path of ['/overview','/operations/overview','/components','/frame/landing','/operations/frame/landing']){
 const r=await get(path);assert.equal(r.status,200);const html=await r.text();assert.doesNotMatch(html,/vxf-dev-navigator-script|\/__dev\/navigator\.js/);checks.push({id:'production-route',path,status:r.status});
}
for(const path of ['/api/ai-sample/submit','/api/ai-sample/step','/api/dev/entry','/api/dev/work','/api/dev/governance','/api/dev/ai','/api/operations/dev/entry','/api/operations/dev/governance','/api/operations/dev/ai','/api/operations/diagnostics'])for(const method of ['GET','POST']){
 const r=await get(path,{method,...(method==='POST'?{headers:{origin:server.origin,'content-type':'application/json'},body:'{}'}:{})});
 // Read-only diagnostics has no POST export; Next rejects the method before any fixture.
 const expected=path.endsWith('/diagnostics')&&method==='POST'?405:404;
 assert.equal(r.status,expected,path+' '+method);assert.equal(r.headers.get('set-cookie'),null);checks.push({id:'production-development-endpoint-refused',path,method,status:r.status});
}
const walk=async dir=>{for(const item of await readdir(dir,{withFileTypes:true})){const path=resolve(dir,item.name);if(item.isDirectory())await walk(path);else if(item.name.endsWith('.nft.json')){
 const record=JSON.parse(await readFile(path,'utf8'));for(const file of record.files){assert.ok(!/packages[\\/](?:framework|framework-server|ai-framework|ai-framework-server)[\\/]src[\\/]|vxture-design-controls/.test(file),'Production trace escaped installed packages: '+file);}traces.push(path);
}}};await walk(resolve(server.project,'.next/server'));
assert.ok(traces.length>0);checks.push({id:'next-traces-no-fw-ds-source-checkout',count:traces.length});
for(const name of ['next','react','react-dom','@vxture/design-system','@vxturestudio/app-framework','@vxturestudio/app-framework-server','@vxturestudio/ai-framework','@vxturestudio/ai-framework-server'])assert.ok((await realpath(resolve(server.consumer,'node_modules',name))).startsWith(server.consumer));
checks.push({id:'next-react-seven-packages-resolve-within-isolated-consumer'});
const config=await readFile(resolve(server.project,'next.config.mjs'),'utf8'),css=await readFile(resolve(server.project,'app/globals.css'),'utf8');
assert.doesNotMatch(config,/packages\/framework\/src|vxture-design-controls/);assert.doesNotMatch(css,/vxture-design-controls|packages\/framework\/src/);checks.push({id:'generated-config-and-css-no-framework-source-fallback'});
await writeFile(resolve(out,'production.json'),JSON.stringify({passed:true,checks,project:server.project,scope:'Production package host and refusal boundaries; internal development frame intentionally disabled, no live platform or deployed product'},null,2));
console.log('Production host:',checks.length,'checks passed.');
