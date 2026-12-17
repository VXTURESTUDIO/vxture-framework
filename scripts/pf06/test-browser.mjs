import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
import {getConsumer,installConsumer,root,run,digest} from '../pf01/helpers.mjs';
import {writeResourceFixture} from './fixture.mjs';
const packed=await getConsumer(),deps=JSON.parse(await readFile(resolve(root,'package.json'),'utf8')).devDependencies;
const names=['@types/node','@types/react','@types/react-dom','typescript','react','react-dom','next','@vxture/design-system','@phosphor-icons/react','next-themes','tailwindcss','tailwindcss-animate','@tailwindcss/postcss'];
const directory=resolve(root,'output/pf06');await mkdir(directory,{recursive:true});
const report={schemaVersion:1,checkedAt:new Date().toISOString(),passed:false,inputDigest:packed.inputDigest,buildDigest:packed.buildDigest,cases:[],preferences:[],screenshots:[],negativeControls:[],scope:'Packed DS17 read-only resource panels; no live authority or product migration'};
let server,browser;
try{
 const consumer=await installConsumer(packed.artifacts,Object.fromEntries(names.map(k=>[k,deps[k]])));await writeResourceFixture(consumer);
 const next=resolve(consumer,'node_modules/next/dist/bin/next');run(process.execPath,[next,'build'],consumer);
 const reserve=createServer();await new Promise(r=>reserve.listen(0,'127.0.0.1',r));const port=reserve.address().port;await new Promise(r=>reserve.close(r));
 server=spawn(process.execPath,[next,'start','--hostname','127.0.0.1','--port',String(port)],{cwd:consumer,windowsHide:true,stdio:'ignore'});
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch('http://127.0.0.1:'+port,{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}await delay(250);}assert.ok(ready);
 browser=await chromium.launch({headless:true});report.browser=browser.version();const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+port);await page.waitForFunction(()=>window.pf06);
 async function settle(){await page.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));});}
 const style=e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect();return {font:s.fontFamily,size:s.fontSize,weight:s.fontWeight,line:s.lineHeight,color:s.color,padding:s.padding,gap:s.gap,height:r.height};};
 async function assertPanel(){await settle();for(const label of ['AI credits','Storage']){const actual=page.locator('[data-resources]').getByText(label,{exact:true}),reference=page.locator('[data-ds-references]').getByText(label,{exact:true});assert.deepEqual(await actual.evaluate(style),await reference.evaluate(style));}
 for(const text of ['0','credits','Unknown']){const a=page.locator('[data-resources]').getByText(text,{exact:true}),r=page.locator('[data-ds-references]').getByText(text,{exact:true});assert.deepEqual(await a.evaluate(style),await r.evaluate(style));}
 assert.equal(await page.locator('[data-resources]').getByText('0',{exact:true}).count(),1);for(const word of ['Unknown','Loading','Unavailable','Unsupported','Unlimited'])assert.equal(await page.locator('[data-resources]').getByText(word,{exact:true}).count(),1);
 assert.equal(await page.locator('[data-resources] [role="progressbar"]').count(),0);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);}
 for(const width of [1440,768,360])for(const plane of ['customer','workforce']){await page.setViewportSize({width,height:900});await page.evaluate(plane=>window.pf06.setPlane(plane),plane);await assertPanel();report.cases.push({width,plane,states:6});}
 for(const density of ['compact','default','comfortable'])for(const font of ['small','default','large'])for(const width of [1440,768,360]){await page.setViewportSize({width,height:900});await page.evaluate(({density,font})=>{window.pf06.theme.setDensity(density);window.pf06.theme.setFontSize(font);},{density,font});await assertPanel();report.preferences.push({density,font,width});}
 await page.evaluate(()=>{window.pf06.theme.setDensity('default');window.pf06.theme.setFontSize('default');});await settle();
 await page.getByRole('button',{name:'Next page',exact:true}).click();await page.waitForFunction(()=>window.pf06.cursor==='page-2');assert.equal(await page.locator('[data-history]').getByText('USD',{exact:true}).count(),1);assert.equal(await page.locator('[data-history]').getByText('CNY',{exact:true}).count(),1);
 await page.evaluate(()=>window.pf06.setEmpty(true));await page.getByText('No records',{exact:true}).waitFor();await page.evaluate(()=>window.pf06.setEmpty(false));await page.getByText('USD',{exact:true}).waitFor();
 for(const css of ['[data-resources] *{font-size:17.5px!important}','[data-resources] *{font-family:monospace!important}','[data-resources] *{line-height:3!important}']){const node=await page.addStyleTag({content:css});await assert.rejects(assertPanel());await node.evaluate(e=>e.remove());await assertPanel();report.negativeControls.push({css,rejected:true});}
 for(const width of [1440,768,360]){await page.setViewportSize({width,height:900});await assertPanel();const file='resources-'+width+'.png';await page.screenshot({path:resolve(directory,file),fullPage:true});report.screenshots.push({file,sha256:digest(await readFile(resolve(directory,file)))});}
 await page.setViewportSize({width:1440,height:900});await page.evaluate(()=>window.pf06.setPlane('customer'));await settle();await writeFile(resolve(directory,'resources.html'),await page.content());
 assert.deepEqual(errors,[]);report.passed=true;
}finally{await browser?.close();server?.kill();await writeFile(resolve(directory,'browser.json'),JSON.stringify(report,null,2)+'\n');}
console.log('PF06 packed resource browser acceptance passed.');
