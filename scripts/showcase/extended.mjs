import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';
import { root } from './prepare.mjs';
import { inputDigest, buildDigest } from '../pf01/helpers.mjs';
const url=process.argv.find(v=>v.startsWith('--url='))?.slice(6)??'http://127.0.0.1:4117';
const out=resolve(root,'output/showcase-extended');await mkdir(out,{recursive:true});
const report={passed:false,inputDigest:await inputDigest(),buildDigest:await buildDigest(),scope:'Local candidate showcase, sample transport only',cases:[],geometry:[],errors:[],screenshots:[]};
const browser=await chromium.launch();
try {
 const page=await browser.newPage({viewport:{width:1868,height:1000},reducedMotion:'reduce'});page.setDefaultTimeout(20000);await page.addInitScript(()=>{if(!localStorage.getItem('frame:display'))localStorage.setItem('frame:display',JSON.stringify({mode:'light',density:'default',fontSize:'default',locale:'en-US',contentWidth:'default'}));for(const plane of ['customer','workforce'])if(!localStorage.getItem('vx-shell:showcase:'+plane))localStorage.setItem('vx-shell:showcase:'+plane,JSON.stringify({locale:'en-US',width:'default'}));});page.on('pageerror',e=>report.errors.push(e.message));
 const go=async path=>{await page.goto(url+path);await page.locator('[data-showcase-ready=true]').waitFor();};
 const dialog=()=>page.locator('[role=dialog]:not([data-closed])');
 const settle=async()=>page.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));});
 const shot=async name=>{await settle();await page.screenshot({path:resolve(out,name+'.png')});report.screenshots.push(name+'.png');};
 await go('/overview');
 for(const width of [1868,1440,853,390]){
  await page.setViewportSize({width,height:1000});
  const g=await page.locator('[data-slot=shell-header]').evaluate(e=>{const css=getComputedStyle(e),r=e.getBoundingClientRect();return {width:innerWidth,height:r.height,display:css.display,padding:css.padding,bg:css.backgroundColor,shadow:css.boxShadow,overflow:document.documentElement.scrollWidth>innerWidth,brand:[...e.querySelector('[data-group="G2"]').children].map(n=>{const b=n.getBoundingClientRect();return {x:b.x,right:b.right};}),brandRight:e.querySelector('[data-group="G2"]').getBoundingClientRect().right,groups:[...e.children].map(n=>{const b=n.getBoundingClientRect();return {x:b.x,right:b.right,width:b.width};}).filter(n=>n.width>0)}});
  assert.equal(g.height,48);assert.equal(g.display,'flex');assert.equal(g.overflow,false);assert.notEqual(g.shadow,'none');
  if(width>=853)for(let i=1;i<g.groups.length;i++)assert.ok(g.groups[i-1].right<=g.groups[i].x+1,'Header slots must not overlap');
  assert.ok(g.brand.at(-1).right<=g.brandRight+1,'Brand children fit their group');for(let i=1;i<g.brand.length;i++)assert.ok(g.brand[i-1].right<=g.brand[i].x+1,'Brand parts must not overlap');
  report.geometry.push(g);report.cases.push('ds-header-'+width);await shot('header-'+width);
 }
 await page.setViewportSize({width:1868,height:1000});
 await page.locator('[data-group=G1] button').click();await page.getByRole('radiogroup',{name:'Launcher catalog'}).waitFor();await shot('launcher');await page.keyboard.press('Escape');report.cases.push('ds-launcher-radiogroup');
 await page.locator('[data-group=G4] button').click();await dialog().waitFor();await settle();
 const scope=await dialog().evaluate(e=>({width:e.getBoundingClientRect().width,title:parseFloat(getComputedStyle(e.querySelector('[data-slot=identity-name]')).fontSize),support:parseFloat(getComputedStyle(e.querySelector('[data-slot=identity-secondary]')).fontSize),logo:e.querySelector('[data-slot=shell-panel-header] img')?.getBoundingClientRect().width}));
 assert.ok(!/platform:|accounts:|\u89c2\u6d4b\u65f6\u95f4|\u63a5\u5165\u8bf4\u660e/.test(await dialog().innerText()),'Scope panel uses product copy, not diagnostics');assert.equal(scope.width,320);assert.equal(scope.title,16);assert.equal(scope.support,14);assert.equal(scope.logo,48);assert.equal(await dialog().getByRole('progressbar').count(),2);await dialog().getByText('\u5e94\u7528\u4e2d\u5fc3',{exact:true}).waitFor();await dialog().getByText('\u5207\u6362\u79df\u6237',{exact:true}).waitFor();await shot('scope');await page.keyboard.press('Escape');report.cases.push('ds-scope-defaults-320-16-14-48');
 await page.getByRole('button',{name:'Search',exact:true}).click();await page.getByRole('textbox',{name:'Product search',exact:true}).fill('\u8d44\u6e90');await page.locator('.vx-shell-search-results').getByText('\u8d44\u6e90\u4e0e\u8d39\u7528',{exact:true}).click();await page.waitForURL('**/resources');report.cases.push('search-navigation');
 await page.locator('[data-group=G9] button').click();await dialog().waitFor();await settle();assert.ok(!/\u8d26\u53f7\u63a5\u5165\u8bf4\u660e|platform:|accounts:/.test(await dialog().innerText()));await dialog().getByText('+86 18022228888',{exact:true}).waitFor();await dialog().getByText('\u4e2a\u4eba\u8ba4\u8bc1',{exact:true}).waitFor();assert.equal(await dialog().locator('[data-slot=account-marker]').count(),5);await shot('user');
 await page.getByRole('radio',{name:'Dark',exact:true}).click();await page.waitForFunction(()=>document.documentElement.classList.contains('dark'));
 await page.getByRole('radio',{name:'Large',exact:true}).click();await page.waitForFunction(()=>document.documentElement.classList.contains('vx-font-large'));
 await page.getByRole('radio',{name:'Compact',exact:true}).click();await page.waitForFunction(()=>document.documentElement.classList.contains('density-compact'));
 await page.getByRole('radio',{name:'Wide',exact:true}).click();await page.keyboard.press('Escape');await page.reload();await page.locator('[data-showcase-ready=true]').waitFor();
 await page.waitForFunction(()=>document.documentElement.classList.contains('dark')&&document.documentElement.classList.contains('vx-font-large')&&document.documentElement.classList.contains('density-compact'));
 assert.equal(await page.locator('.vx-product-shell').getAttribute('data-width'),'wide');report.cases.push('persist-theme-font-density-width');
 await page.locator('[data-group=G9] button').click();await page.getByRole('button',{name:'Language',exact:true}).click();await page.getByRole('dialog',{name:'Language',exact:true}).getByRole('radio').filter({hasText:'\u7b80\u4f53\u4e2d\u6587'}).click();await page.keyboard.press('Escape');await page.reload();await page.locator('[data-showcase-ready=true]').waitFor();await page.locator('[data-group=G9] button').click();await page.getByRole('button',{name:'\u8bed\u8a00',exact:true}).waitFor();report.cases.push('persist-locale');await page.keyboard.press('Escape');
 await page.evaluate(()=>localStorage.clear());await go('/overview');
 await page.getByRole('button',{name:'Collapse navigation',exact:true}).click();await page.getByRole('button',{name:'Expand navigation',exact:true}).click();report.cases.push('sidebar-collapse-expand');
 for(const [plane,count]of [['customer',18],['workforce',13]]){
  await go(plane==='customer'?'/gates':'/operations/gates');const select=page.getByRole('combobox',{name:'\u95e8\u7981\u72b6\u6001',exact:true});const states=await select.locator('option').evaluateAll(es=>es.map(e=>e.value));assert.equal(states.length,count);
  for (const state of states) {
   await select.selectOption(state);
   const gate = page.locator('.vxf-gate-page');
   const card = gate.locator('.vxf-gate-card');
   if (state === 'checking') {
    await gate.getByRole('status').waitFor({ state: 'attached' });
    await card.waitFor({ state: 'detached' });
   } else {
    await card.waitFor();
    assert.equal(await card.count(), 1);
   }
  }
  report.cases.push(plane+'-all-'+count+'-gate-states');
 }
 await page.goto(url+'/components');for(const name of ['Dashboard','List','Detail','Form'])await page.getByRole('heading',{name,exact:true}).waitFor();await page.getByText('Result',{exact:true}).waitFor();report.cases.push('five-page-recipes');
 await go('/overview');await page.getByRole('button',{name:'AI assistant',exact:true}).click();await page.waitForURL('**/ai');await page.getByRole('textbox',{name:'Message',exact:true}).waitFor();report.cases.push('assistant-entry');
 await page.setViewportSize({width:390,height:893});await go('/overview');await page.getByRole('button',{name:'Product navigation',exact:true}).click();await dialog().getByText('\u8d44\u6e90\u4e0e\u8d39\u7528',{exact:true}).click();await page.waitForURL('**/resources');report.cases.push('mobile-menu-navigation');
 await page.setViewportSize({width:1868,height:1000});await go('/overview');await page.locator('[data-group=G4] button').click();await dialog().getByText('\u5207\u6362\u79df\u6237',{exact:true}).click();const scopePicker=page.getByRole('dialog',{name:'Switch tenant and workspace',exact:true});await scopePicker.getByRole('radio',{name:/\u4e2a\u4eba\u5de5\u4f5c\u533a/}).click();await page.keyboard.press('Escape');await page.locator('[data-group=G9] button').click();await dialog().getByRole('button',{name:'Switch tenant and workspace',exact:true}).click();await scopePicker.getByRole('radio',{name:/\u9ed8\u8ba4\u5de5\u4f5c\u533a/}).click();
 assert.deepEqual(report.errors,[]);report.passed=true;
} finally {await browser.close();await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2)+'\n');}
console.log('Extended showcase checks passed:',report.cases.length);
