import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { readFile,writeFile,mkdir,copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { getConsumer,installConsumer,root,run,digest } from '../pf01/helpers.mjs';
import { writeShellFixture } from './fixture.mjs';
const packed=await getConsumer();
const deps=JSON.parse(await readFile(resolve(root,'package.json'),'utf8')).devDependencies;
const names=['@types/node','@types/react','@types/react-dom','typescript','react','react-dom','next','@vxture/design-system','@phosphor-icons/react','next-themes','tailwindcss','tailwindcss-animate','@tailwindcss/postcss'];
const consumer=await installConsumer(packed.artifacts,Object.fromEntries(names.map(k=>[k,deps[k]])));
await writeShellFixture(consumer);await mkdir(resolve(consumer,'public'),{recursive:true});
await writeFile(resolve(consumer,'public/logo.svg'),'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="none" stroke="#555" stroke-width="2"/><path d="M5 8L16 29L27 8" fill="none" stroke="#555" stroke-width="3"/></svg>');
for (const [source, target] of [['default-animated.gif', 'agent.gif'], ['default-static.png', 'agent.png']]) {
  await copyFile(resolve(root,'node_modules/@vxture/design-system/assets/identity/agent',source),resolve(consumer,'public',target));
}
const next=resolve(consumer,'node_modules/next/dist/bin/next');run(process.execPath,[next,'build'],consumer);
const reservation=createServer();await new Promise(yes=>reservation.listen(0,'127.0.0.1',yes));const port=reservation.address().port;await new Promise(yes=>reservation.close(yes));
const server=spawn(process.execPath,[next,'start','--hostname','127.0.0.1','--port',String(port)],{cwd:consumer,windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'}});
let logs='';for(const stream of [server.stdout,server.stderr])stream.on('data',v=>logs=(logs+v).slice(-12000));
let browser;
const directory=resolve(root,'output/pf05');await mkdir(directory,{recursive:true});
const report={schemaVersion:1,checkedAt:new Date().toISOString(),passed:false,inputDigest:packed.inputDigest,buildDigest:packed.buildDigest,cases:[],preferences:[],screenshots:[],negativeControls:[],scope:'Packed DS17 product shell fixture; not live authority or vxtpl migration'};
try{
  let ready=false;for(let i=0;i<120;i++){try{if((await fetch('http://127.0.0.1:'+port,{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}await delay(250);}assert.ok(ready,logs);
  browser=await chromium.launch({headless:true});report.browser=browser.version();const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+port);await page.waitForFunction(()=>window.pf05);
  async function settle(){await page.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));});}
  async function metrics(){await settle();return page.evaluate(()=>{
    const header=document.querySelector('.vx-product-header'),style=getComputedStyle(header),launcher=header.querySelector('[data-group="G1"] button'),glyph=launcher.querySelector('svg'),brand=header.querySelector('.vx-brand-mark'),ai=header.querySelector('.vx-shell-ai'),avatar=header.querySelector('[data-group="G9"] button'),word=header.querySelector('.vx-shell-wordmark');
    const size=e=>e?{w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}:null;
    return{groups:[...header.querySelectorAll('[data-group]')].map(e=>e.getAttribute('data-group')),gap:style.gap,launcher:size(launcher),glyph:size(glyph),brand:size(brand),ai:size(ai),avatar:size(avatar),word:getComputedStyle(word).fontSize,underline:getComputedStyle(header.querySelector('.vx-brand-lockup')).textDecorationLine,overflow:document.documentElement.scrollWidth>innerWidth,safe:getComputedStyle(document.querySelector('.vx-shell-content')).paddingBottom};
  });}
  function check(m,mode){assert.equal(m.gap,'16px');for(const k of ['launcher','brand','avatar']){assert.equal(m[k].w,32,k);assert.equal(m[k].h,32,k);}assert.equal(m.glyph.w,24);assert.equal(m.glyph.h,24);if(m.ai){assert.equal(m.ai.w,32);assert.equal(m.ai.h,32);}assert.equal(m.word,'18px');assert.equal(m.underline,'none');assert.equal(m.overflow,false);for(const g of ['G1','G2','G3','G8','G9'])assert.ok(m.groups.includes(g));if(mode==='standard')assert.deepEqual(m.groups,['G1','G2','G3','G4','G5','G6','G7','G8','G9']);}
  for(const width of [1440,768,360])for(const plane of ['customer','workforce'])for(const mode of ['standard','focused','editor','editor-search']){
    await page.setViewportSize({width,height:900});await page.evaluate(({plane,mode})=>{window.pf05.setPlane(plane);window.pf05.setMode(mode);},{plane,mode});await page.waitForFunction(({plane,mode})=>document.querySelector('.vx-product-shell')?.dataset.plane===plane&&document.querySelector('.vx-product-shell')?.dataset.mode===mode,{plane,mode});
    const m=await metrics();check(m,mode);report.cases.push({width,plane,mode,metrics:m});
  }
  await page.setViewportSize({width:1440,height:900});await page.evaluate(()=>{window.pf05.setPlane('customer');window.pf05.setMode('standard');});await settle();
  for(const density of ['compact','default','comfortable'])for(const font of ['small','default','large'])for(const width of [1440,768,360]){
    await page.setViewportSize({width,height:900});await page.evaluate(({density,font})=>{window.pf05.theme.setDensity(density);window.pf05.theme.setFontSize(font);},{density,font});const m=await metrics();check(m,'standard');report.preferences.push({density,font,width,safe:m.safe});
  }
  await page.setViewportSize({width:1440,height:900});await page.evaluate(()=>{window.pf05.theme.setDensity('default');window.pf05.theme.setFontSize('default');});await settle();
  assert.equal((await metrics()).safe,'80px');
  // Launcher target and glyph stay identical across interactive states.
  const launcher=page.getByRole('button',{name:'Function Launcher',exact:true});await launcher.hover();check(await metrics(),'standard');await launcher.focus();check(await metrics(),'standard');await launcher.click();await page.getByRole('dialog',{name:'Launcher catalog'}).waitFor();check(await metrics(),'standard');await page.keyboard.press('Escape');
  const search=page.getByRole('button',{name:'Search',exact:true});await search.click();await page.getByRole('textbox',{name:'Product search'}).fill('Overview');await page.getByText('Search results',{exact:true}).waitFor();await page.keyboard.press('Escape');await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Search');
  await search.click();await page.getByRole('textbox',{name:'Product search'}).fill('My work');await page.getByRole('button',{name:'Product navigation',exact:true}).click();assert.equal(await page.getByRole('textbox',{name:'Product search'}).count(),0);await page.getByRole('dialog',{name:'Navigation destinations'}).waitFor();await page.keyboard.press('Escape');
  await search.click();await page.getByRole('textbox',{name:'Product search'}).fill('Overview');await page.getByText('Search results',{exact:true}).waitFor();await page.getByRole('textbox',{name:'Product search'}).dispatchEvent('keydown',{key:'Enter',isComposing:true});assert.equal(await page.getByRole('textbox',{name:'Product search'}).isVisible(),true);await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Current scope',exact:true}).click();await page.getByRole('dialog',{name:'Scope details'}).waitFor();assert.ok(await page.getByRole('dialog',{name:'Scope details'}).getByText('Fixture Organization Full Name',{exact:true}).count());
  const row=page.getByRole('dialog',{name:'Scope details'}).getByText('AI credits',{exact:true});const ref=page.locator('[data-ds-references]').getByText('AI credits',{exact:true});
  const typography=loc=>loc.evaluate(e=>{const s=getComputedStyle(e);return[s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight];});assert.deepEqual(await typography(row),await typography(ref));await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Account menu',exact:true}).click();await page.getByText('Switch user',{exact:true}).waitFor();await page.getByText('Sign out',{exact:true}).click();await page.waitForFunction(()=>window.pf05.action==='logout-customer');
  await page.getByRole('button',{name:'Account menu',exact:true}).click();await page.getByRole('radio',{name:'Narrow',exact:true}).click();assert.equal(await page.locator('.vx-product-shell').getAttribute('data-width'),'narrow');await page.waitForFunction(()=>window.pf05.observedPreferences.contentWidth==='narrow');await page.keyboard.press('Escape');
  await page.evaluate(()=>window.pf05.setPlane('workforce'));await settle();assert.equal(await page.locator('.vx-product-shell').getAttribute('data-width'),'default');await page.evaluate(()=>window.pf05.setPlane('customer'));await settle();assert.equal(await page.locator('.vx-product-shell').getAttribute('data-width'),'narrow');
  await page.evaluate(()=>window.pf05.setMode('editor-search'));await settle();await page.getByRole('textbox',{name:'Document name'}).fill('Preserved dirty document');
  await page.getByRole('button',{name:'Search',exact:true}).click();assert.equal(await page.getByRole('textbox',{name:'Document name'}).isVisible(),false);await page.keyboard.press('Escape');assert.equal(await page.getByRole('textbox',{name:'Document name'}).inputValue(),'Preserved dirty document');
  await page.setViewportSize({width:360,height:900});assert.equal(await page.getByRole('textbox',{name:'Compact document name'}).inputValue(),'Preserved dirty document');await page.getByRole('textbox',{name:'Compact document name'}).fill('Compact edits preserved');await page.setViewportSize({width:1440,height:900});assert.equal(await page.getByRole('textbox',{name:'Document name'}).inputValue(),'Compact edits preserved');
  await page.evaluate(()=>window.pf05.setMode('editor'));await page.setViewportSize({width:360,height:900});await settle();assert.equal(await page.getByRole('textbox',{name:'Document name'}).isVisible(),false);await page.getByRole('button',{name:'Page tools',exact:true}).click();assert.equal(await page.getByRole('textbox',{name:'Document name'}).isVisible(),true);await page.setViewportSize({width:1440,height:900});
  await page.evaluate(()=>{window.pf05.setMode('standard');window.pf05.setEmpty(true);window.pf05.setLong(true);});check(await metrics(),'standard');
  await page.evaluate(()=>window.pf05.setLong(false));await page.getByRole('button',{name:'Account menu',exact:true}).click();await page.getByText('Member',{exact:true}).last().waitFor();await page.keyboard.press('Escape');
  await page.evaluate(()=>{window.pf05.setEmpty(false);window.pf05.setSidebar(true);});await settle();
  const sidebarItem=page.locator('.vx-shell-body').getByRole('link',{name:'Settings',exact:true});const sidebarRef=page.locator('[data-ds-references]').getByRole('link',{name:'Settings',exact:true});assert.deepEqual(await typography(sidebarItem),await typography(sidebarRef));
  await page.evaluate(()=>{window.pf05.setSidebar(false);document.querySelector('.vx-shell-main').scrollTop=99999;});await page.getByText('End of page',{exact:true}).waitFor();
  const indicator=await page.locator('.vx-shell-scroll-indicator').evaluate(e=>({position:getComputedStyle(e).position,bottom:innerHeight-e.getBoundingClientRect().bottom,lines:e.querySelectorAll('span').length}));assert.equal(indicator.position,'fixed');assert.equal(indicator.lines,2);assert.equal(indicator.bottom,8);
  await page.evaluate(()=>window.pf05.setShort(true));await page.waitForFunction(()=>!document.querySelector('.vx-shell-scroll-indicator'));await page.evaluate(()=>window.pf05.setShort(false));await page.waitForFunction(()=>document.querySelector('.vx-shell-scroll-indicator'));
  for(const width of [1440,768,360]){await page.setViewportSize({width,height:900});await page.screenshot({path:resolve(directory,'shell-'+width+'.png')});report.screenshots.push({file:'shell-'+width+'.png',sha256:digest(await readFile(resolve(directory,'shell-'+width+'.png')))});}
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>document.querySelector('.vx-shell-ai img').src.endsWith('.png'));assert.match(await page.locator('.vx-shell-ai img').getAttribute('src'),/\.png$/);await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForFunction(()=>document.querySelector('.vx-shell-ai img').src.endsWith('.gif'));
  await page.evaluate(()=>window.pf05.theme.setMode('dark'));await settle();assert.ok(await page.locator('html').evaluate(e=>e.classList.contains('dark')));
  for(const [name,css]of [['launcher-outer','[data-group="G1"] button{width:24px!important;height:24px!important}'],['launcher-inner','[data-group="G1"] svg{width:16px!important;height:16px!important}'],['group-gap','.vx-product-header{gap:8px!important}'],['brand-underline','.vx-product-header .vx-brand-lockup{text-decoration:underline!important}'],['brand-size','.vx-product-header .vx-shell-wordmark{font-size:24px!important}']]){
    const style=await page.addStyleTag({content:css});let rejected=false;try{check(await metrics(),'standard');}catch{rejected=true;}assert.ok(rejected,name);report.negativeControls.push(name);await style.evaluate(e=>e.remove());
  }
  assert.deepEqual(errors,[]);await writeFile(resolve(directory,'shell.html'),await page.content());report.passed=true;await writeFile(resolve(directory,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log('PF05 packed shell passed: '+report.cases.length+' modes/planes/viewports, '+report.preferences.length+' preferences, DS parity, interactions and five mutation controls.');
}catch(error){report.error=error.message;await writeFile(resolve(directory,'report.json'),JSON.stringify(report,null,2)+'\n');throw error;}
finally{await browser?.close();server.kill();await Promise.race([new Promise(r=>server.once('exit',r)),delay(5000)]);}
