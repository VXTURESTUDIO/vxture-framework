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
const report={schemaVersion:1,checkedAt:new Date().toISOString(),passed:false,inputDigest:packed.inputDigest,buildDigest:packed.buildDigest,cases:[],preferences:[],screenshots:[],negativeControls:[],scope:'Packed product shell fixture with pinned DS; excludes live authority and vxtpl migration'};
try{
  let ready=false;for(let i=0;i<120;i++){try{if((await fetch('http://127.0.0.1:'+port,{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}await delay(250);}assert.ok(ready,logs);
  browser=await chromium.launch({headless:true});report.browser=browser.version();const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+port);await page.waitForFunction(()=>window.pf05);
  async function settle(){await page.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));});}
  async function metrics(){await settle();return page.evaluate(()=>{
    const header=document.querySelector('.vx-product-header'),style=getComputedStyle(header);
    const launcher=header.querySelector('[data-group="G1"] button'),glyph=launcher.querySelector('svg');
    const brand=header.querySelector('.vx-identity-product'),ai=header.querySelector('[data-group="G7"] button'),avatar=header.querySelector('[data-group="G9"] button');
    const ref=document.querySelector('[data-ds-references]'),brandRef=ref.querySelector('.vx-identity-product');
    const size=e=>e?{w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}:null;
    const region=document.querySelector('.vx-shell-main > [data-content-gutter="page"][data-safe-bottom]');
    const wordmark=getComputedStyle(brand),wordmarkRef=getComputedStyle(brandRef);
    const scope=header.querySelector('[data-group="G4"] button');
    const scopeOnSecondRow=scope!==null&&scope.getBoundingClientRect().top>=launcher.getBoundingClientRect().bottom;
    const gapProbe=document.createElement('span');
    gapProbe.style.cssText='position:absolute;width:var(--space-2xs);height:var(--spacing-icon-sm)';
    header.append(gapProbe);
    const compactColumnGap=getComputedStyle(gapProbe).width;
    const standardGap=getComputedStyle(gapProbe).height;
    gapProbe.remove();
    return{width:innerWidth,plane:header.closest('.vx-product-shell').dataset.plane,scopeOnSecondRow,compactColumnGap,standardGap,groups:[...header.querySelectorAll('[data-group], [data-slot="header-divider"]')].map(e=>e.getAttribute('data-group')??'G3'),gap:style.gap,launcher:size(launcher),glyph:size(glyph),brand:size(brand.querySelector('img')),brandRef:size(brandRef.querySelector('img')),ai:size(ai),aiRef:size(ref.querySelector('button[aria-label="DS assistant reference"]')),avatar:size(avatar),word:wordmark.fontSize,wordRef:wordmarkRef.fontSize,weight:wordmark.fontWeight,weightRef:wordmarkRef.fontWeight,underline:wordmark.textDecorationLine,overflow:document.documentElement.scrollWidth>innerWidth,safe:region?getComputedStyle(region).paddingBottom:null};
  });}
  function check(m,mode){
    const stackedScope=m.width<768&&m.plane==='customer'&&['standard','focused'].includes(mode);
    assert.equal(m.gap,stackedScope?'0px '+m.compactColumnGap:m.standardGap);
    assert.equal(m.scopeOnSecondRow,stackedScope);
    for(const k of ['launcher','avatar'])assert.deepEqual(m[k],{w:32,h:32},k);
    assert.deepEqual(m.glyph,{w:24,h:24});
    assert.deepEqual(m.brand,m.brandRef);
    if(mode==='standard')assert.deepEqual(m.ai,m.aiRef);
    assert.equal(m.word,m.wordRef);assert.equal(m.weight,m.weightRef);assert.equal(m.underline,'none');assert.equal(m.overflow,false);
    for(const g of ['G1','G2','G3','G8','G9'])assert.ok(m.groups.includes(g));
    if(mode==='standard')assert.deepEqual(m.groups,['G1','G2','G3','G4','G5','G6','G7','G8','G9']);
  }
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
  const search=page.getByRole('button',{name:'Search results',exact:true});
  const searchDialog=page.getByRole('dialog',{name:'Search results',exact:true});
  const searchInput=searchDialog.getByRole('combobox',{name:'Search',exact:true});
  await search.click();await searchInput.fill('Overview');
  await searchDialog.getByRole('option',{name:'Overview',exact:true}).waitFor();
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Search results');
  await page.getByRole('button',{name:'Product navigation',exact:true}).click();
  const navigation=page.getByRole('dialog',{name:'Navigation destinations'});
  await navigation.waitFor();await page.keyboard.press('ControlOrMeta+k');
  await searchInput.fill('My work');
  await searchDialog.getByRole('option',{name:'My work',exact:true}).waitFor();
  await navigation.waitFor({state:'hidden'});
  await page.keyboard.press('Escape');
  await searchDialog.waitFor({state:'hidden'});
  await search.click();await searchInput.fill('Overview');
  await searchDialog.getByRole('option',{name:'Overview',exact:true}).waitFor();
  await searchInput.dispatchEvent('keydown',{key:'Enter',isComposing:true,keyCode:229});
  assert.equal(await searchInput.isVisible(),true);await page.keyboard.press('Escape');
  const scope=page.getByRole('dialog',{name:'Current scope',exact:true});
  await page.getByRole('button',{name:'Current scope',exact:true}).click();await scope.getByText('Fixture Organization Full Name',{exact:true}).waitFor();
  const row=scope.getByText('AI credits',{exact:true});const ref=page.locator('[data-ds-references]').getByText('AI credits',{exact:true});
  const typography=loc=>loc.evaluate(e=>{const s=getComputedStyle(e);return[s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight];});assert.deepEqual(await typography(row),await typography(ref));await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Account menu',exact:true}).click();await page.getByText('Switch user',{exact:true}).waitFor();await page.getByText('Sign out',{exact:true}).click();await page.waitForFunction(()=>window.pf05.action==='logout-customer');
  await page.getByRole('button',{name:'Account menu',exact:true}).click();await page.getByRole('radio',{name:'Narrow',exact:true}).click();assert.equal(await page.locator('.vx-product-shell').getAttribute('data-width'),'narrow');await page.waitForFunction(()=>window.pf05.observedPreferences.contentWidth==='narrow');await page.keyboard.press('Escape');
  await page.evaluate(()=>window.pf05.setPlane('workforce'));
  await page.locator('.vx-product-shell[data-plane="workforce"][data-width="default"]').waitFor();
  await page.evaluate(()=>window.pf05.setPlane('customer'));
  await page.locator('.vx-product-shell[data-plane="customer"][data-width="narrow"]').waitFor();
  await page.evaluate(()=>window.pf05.setMode('editor-search'));await settle();await page.getByRole('textbox',{name:'Document name'}).fill('Preserved dirty document');
  await search.click();await searchDialog.waitFor();assert.equal(await page.getByRole('textbox',{name:'Document name'}).isVisible(),false);await page.keyboard.press('Escape');await searchDialog.waitFor({state:'hidden'});assert.equal(await page.getByRole('textbox',{name:'Document name'}).inputValue(),'Preserved dirty document');
  await page.setViewportSize({width:360,height:900});assert.equal(await page.getByRole('textbox',{name:'Compact document name'}).inputValue(),'Preserved dirty document');await page.getByRole('textbox',{name:'Compact document name'}).fill('Compact edits preserved');await page.setViewportSize({width:1440,height:900});assert.equal(await page.getByRole('textbox',{name:'Document name'}).inputValue(),'Compact edits preserved');
  await page.evaluate(()=>window.pf05.setMode('editor'));await page.setViewportSize({width:360,height:900});await settle();assert.equal(await page.getByRole('textbox',{name:'Document name'}).isVisible(),false);await page.getByRole('button',{name:'Page tools',exact:true}).click();assert.equal(await page.getByRole('textbox',{name:'Document name'}).isVisible(),true);await page.setViewportSize({width:1440,height:900});
  await page.evaluate(()=>{window.pf05.setMode('standard');window.pf05.setEmpty(true);window.pf05.setLong(true);});check(await metrics(),'standard');
  await page.evaluate(()=>window.pf05.setLong(false));await page.getByRole('button',{name:'Account menu',exact:true}).click();await page.getByText('Member',{exact:true}).last().waitFor();await page.keyboard.press('Escape');
  await page.evaluate(()=>{window.pf05.setEmpty(false);window.pf05.setSidebar(true);});await settle();
  const sidebarItem=page.locator('.vx-shell-body').getByRole('link',{name:'Settings',exact:true});const sidebarRef=page.locator('[data-ds-references]').getByRole('link',{name:'Settings',exact:true});assert.deepEqual(await typography(sidebarItem),await typography(sidebarRef));
  await page.evaluate(()=>window.pf05.setSidebar(false));
  const indicator=page.locator('[data-slot="shell-scroll-feedback"]');
  await indicator.waitFor();
  assert.deepEqual(await indicator.evaluate(e=>({position:getComputedStyle(e).position,pointerEvents:getComputedStyle(e).pointerEvents,bottom:innerHeight-e.getBoundingClientRect().bottom,icon:e.querySelector('svg[aria-hidden="true"]')!==null,actions:e.querySelectorAll('a,button,[tabindex]').length})),{position:'fixed',pointerEvents:'none',bottom:8,icon:true,actions:0});
  await page.locator('.vx-shell-main').evaluate(e=>{e.scrollTop=e.scrollHeight;});
  await indicator.waitFor({state:'detached'});
  await page.locator('.vx-shell-main').evaluate(e=>{e.scrollTop=0;});
  await indicator.waitFor();
  await page.evaluate(()=>window.pf05.setShort(true));await indicator.waitFor({state:'detached'});
  await page.evaluate(()=>window.pf05.setShort(false));await indicator.waitFor();
  for(const width of [1440,768,360]){await page.setViewportSize({width,height:900});await page.screenshot({path:resolve(directory,'shell-'+width+'.png')});report.screenshots.push({file:'shell-'+width+'.png',sha256:digest(await readFile(resolve(directory,'shell-'+width+'.png')))});}
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>document.querySelector('[data-group="G7"] img')?.src.endsWith('.png'));
  await page.emulateMedia({reducedMotion:'no-preference'});await page.waitForFunction(()=>document.querySelector('[data-group="G7"] img')?.src.endsWith('.gif'));
  await page.evaluate(()=>window.pf05.theme.setMode('dark'));await settle();assert.ok(await page.locator('html').evaluate(e=>e.classList.contains('dark')));
  const invalidStyles=[
    ['launcher-outer','[data-group="G1"] button{width:24px!important;height:24px!important}'],
    ['launcher-inner','[data-group="G1"] svg{width:16px!important;height:16px!important}'],
    ['group-gap','.vx-product-header{gap:8px!important}'],
    ['brand-underline','.vx-product-header .vx-identity-product{text-decoration:underline!important}'],
    ['brand-size','.vx-product-header .vx-identity-product{font-size:18px!important}'],
    ['brand-weight','.vx-product-header .vx-identity-product{font-weight:600!important}'],
  ];
  for(const [name,css]of invalidStyles){
    const style=await page.addStyleTag({content:css});let rejected=false;try{check(await metrics(),'standard');}catch{rejected=true;}assert.ok(rejected,name);report.negativeControls.push(name);await style.evaluate(e=>e.remove());
  }
  await writeFile(resolve(directory,'shell.html'),await page.content());
  await page.setViewportSize({width:1440,height:900});
  await page.goto('http://127.0.0.1:'+port+'/context');
  const context = page.getByRole('group', {name:'Current section'});
  const header = page.locator('.vx-product-header');
  await context.getByText('Consultation', {exact:true}).waitFor();
  report.pageContext = [];
  for (const width of [1440, 768, 767, 390, 320, 1440]) {
    await page.setViewportSize({width,height:900});
    await settle();
    const layout = await header.evaluate(e => {
      const brand = e.querySelector('[data-group="G2"]').getBoundingClientRect();
      const context = e.querySelector('[data-page-context]').getBoundingClientRect();
      const launcher = e.querySelector('[data-group="G1"]').getBoundingClientRect();
      const tools = e.querySelector('[data-slot="shell-header-actions"]').getBoundingClientRect();
      return {
        brand: { right: brand.right },
        context: { left: context.left, right: context.right, height: context.height },
        tools: { right: tools.right, left: tools.left },
        launcherCenter: launcher.top + launcher.height / 2,
        toolsCenter: tools.top + tools.height / 2,
        headerHeight: e.getBoundingClientRect().height,
        scrollWidth: e.scrollWidth,
        clientWidth: e.clientWidth,
      };
    });
    const compact = width < 768;
    assert.ok(layout.tools.right <= width, `Header controls overflow at ${width}px: ${JSON.stringify(layout)}`);
    if (compact) {
      await context.waitFor({state:'hidden'});
      assert.equal(layout.context.height, 0);
      assert.equal(layout.headerHeight, 48);
      assert.equal(layout.launcherCenter, layout.toolsCenter);
      assert.equal(layout.scrollWidth, layout.clientWidth);
    } else {
      await context.waitFor();
      assert.ok(layout.context.left >= layout.brand.right && layout.context.right <= layout.tools.left, 'Context must fit between brand and tools');
    }
    await search.click(); await searchDialog.waitFor();
    await context.waitFor({state:'hidden'});
    await page.keyboard.press('Escape');
    await searchDialog.waitFor({state:'hidden'});
    await context.getByText('Supplier contract research and acceptance review', {exact:true})
      .waitFor({state: compact ? 'hidden' : 'visible'});
    report.pageContext.push({width, ...layout});
  }
  assert.deepEqual(errors,[]);report.passed=true;await writeFile(resolve(directory,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log('PF05 packed shell passed: '+report.cases.length+' modes/planes/viewports, '+report.preferences.length+' preferences, DS parity, interactions and '+report.negativeControls.length+' mutation controls.');
}catch(error){report.error=error.message;await writeFile(resolve(directory,'report.json'),JSON.stringify(report,null,2)+'\n');throw error;}
finally{await browser?.close();server.kill();await Promise.race([new Promise(r=>server.once('exit',r)),delay(5000)]);}
