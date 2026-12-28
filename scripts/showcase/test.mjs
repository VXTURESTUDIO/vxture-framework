import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {chromium} from 'playwright';
import {prepare,root,project} from './prepare.mjs';
import {run,digest,inputDigest,buildDigest} from '../pf01/helpers.mjs';
if(!process.argv.some(v=>v.startsWith('--url=')))await prepare();
const output=resolve(root,'output/showcase');await mkdir(output,{recursive:true});
const report={schemaVersion:1,checkedAt:new Date().toISOString(),passed:false,inputDigest:await inputDigest(),buildDigest:await buildDigest(),cases:[],screenshots:[],negativeControls:[],scope:process.env.DS_CANDIDATE_ROOT?'Developer showcase using isolated candidate packages; sample transport only, not packed/live product acceptance':'Developer showcase using built framework and pinned DS; sample transport only, not packed/live product acceptance'};
let server,browser;
try{
 const next=resolve(root,'node_modules/next/dist/bin/next');
 const external=process.argv.find(v=>v.startsWith('--url='));
 const url=external?external.slice(6):'http://127.0.0.1:4127';
 if(!external){run(process.execPath,[next,'build',project]);server=spawn(process.execPath,[next,'start',project,'--hostname','127.0.0.1','--port','4127'],{cwd:root,windowsHide:true,stdio:'ignore'});}
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch(url,{signal:AbortSignal.timeout(2000)})).ok){ready=true;break;}}catch{}await delay(500);}assert.ok(ready,'Showcase server unavailable');
 browser=await chromium.launch({headless:true});report.browser=browser.version();const page=await browser.newPage({viewport:{width:1440,height:1000}});await page.addInitScript(()=>{for(const plane of ['customer','workforce'])localStorage.setItem('vx-shell:showcase:'+plane,JSON.stringify({locale:'en-US',width:'default'}));});const errors=[],externalRequests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',req=>{if(!req.url().startsWith(url)&&!req.url().startsWith('data:'))externalRequests.push(req.url());});
 async function go(path){await page.goto(url+path);await page.locator('[data-showcase-ready="true"]').waitFor();}
 async function settle(){await page.evaluate(async()=>{await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));await Promise.all(document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));});}
 async function check(){await settle();const m=await page.evaluate(()=>{const h=document.querySelector('h1'),s=getComputedStyle(h);return{overflow:document.documentElement.scrollWidth>innerWidth,title:s.fontSize,role:s.getPropertyValue('--heading-default-font-size'),root:getComputedStyle(document.documentElement).fontSize,raw:document.body.innerText.includes('\\u')};});assert.equal(m.overflow,false);assert.equal(m.raw,false);const expected=m.role.endsWith('rem')?parseFloat(m.role)*parseFloat(m.root):parseFloat(m.role);assert.equal(parseFloat(m.title),expected,'Title must use the DS typography role');}
 for(const plane of ['customer','workforce'])for(const section of ['overview','shell','gates','resources','writes','integration']){await go((plane==='workforce'?'/operations':'')+'/'+section);await page.getByRole('combobox',{name:'\u63a5\u5165\u5e73\u9762',exact:true}).waitFor();await page.waitForFunction(p=>document.querySelector('.vx-product-shell')?.getAttribute('data-plane')===p,plane);await check();report.cases.push(plane+'-'+section+'-direct-route');}
 await go('/shell');await page.getByRole('combobox',{name:'Header \u6a21\u5f0f',exact:true}).selectOption('editor-search');await page.getByRole('textbox',{name:/\u6587\u6863\u540d\u79f0/}).filter({visible:true}).fill('\u4fdd\u7559\u7684\u6587\u6863\u8349\u7a3f');await page.getByRole('combobox',{name:'Header \u6a21\u5f0f',exact:true}).selectOption('standard');await page.getByRole('combobox',{name:'Header \u6a21\u5f0f',exact:true}).selectOption('editor-search');assert.equal(await page.getByRole('textbox',{name:/\u6587\u6863\u540d\u79f0/}).filter({visible:true}).inputValue(),'\u4fdd\u7559\u7684\u6587\u6863\u8349\u7a3f');report.cases.push('header-mode-preserves-product-draft');
 await page.getByRole('combobox',{name:'Header \u6a21\u5f0f',exact:true}).selectOption('standard');await page.locator('[data-group="G1"] button').click();await page.locator('[role=dialog]:not([data-closed])').waitFor();await page.keyboard.press('Escape');await page.locator('[data-group="G4"] button').click();await page.locator('[role=dialog]:not([data-closed])').getByText('\u5982\u5f71\u667a\u80fd\u79d1\u6280\u6709\u9650\u516c\u53f8',{exact:true}).waitFor();await page.keyboard.press('Escape');await page.locator('[data-group="G9"] button').click();await page.locator('[role=dialog]:not([data-closed])').waitFor();await page.keyboard.press('Escape');report.cases.push('real-ds-launcher-scope-user-panels');
 await go('/gates');
 const gateStates = await import('../../packages/framework/dist/gates/index.js');
 const gatePreset = page.getByLabel('\u95e8\u7981\u72b6\u6001',{exact:true});
 const presets = () => gatePreset.locator('option').evaluateAll(options => options.map(option => option.value));
 assert.deepEqual(await presets(),gateStates.CUSTOMER_GATE_STATES);
 await gatePreset.selectOption('subscription');
 await page.getByRole('button',{name:'\u9884\u89c8\u5b8c\u6574\u95e8\u7981\u9875',exact:true}).click();
 await page.locator('.vxf-gate-page').waitFor();
 assert.equal(await page.locator('.vxf-gate-card').evaluate(e=>e.getBoundingClientRect().width),416);
 await page.getByRole('button',{name:'\u8fd4\u56de\u5c55\u793a\u7ad9',exact:true}).click();
 await page.getByRole('button',{name:'\u9884\u89c8\u963b\u65ad\u6062\u590d\u5c42',exact:true}).click();
 const recovery = page.getByRole('dialog');
 await recovery.waitFor();
 await recovery.getByRole('button',{name:'\u5b8c\u6210\u6837\u672c\u6062\u590d',exact:true}).click();
 await recovery.waitFor({state:'hidden'});
 await page.getByLabel('\u63a5\u5165\u5e73\u9762',{exact:true}).selectOption('workforce');
 assert.deepEqual(await presets(),gateStates.WORKFORCE_GATE_STATES);
 report.cases.push('all-gate-presets-full-page-and-recovery');
 await go('/resources');await page.getByRole('combobox',{name:'\u8d44\u6e90\u8bfb\u6570\u72b6\u6001',exact:true}).selectOption('unknown');assert.ok(await page.getByText('\u672a\u77e5',{exact:true}).count());await page.getByRole('combobox',{name:'\u8d44\u6e90\u8bfb\u6570\u72b6\u6001',exact:true}).selectOption('ready');await page.getByRole('button',{name:'\u4e0b\u4e00\u9875\u8d39\u7528',exact:true}).click();await page.getByText('2026-11-30',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'\u4e0b\u4e00\u9875\u8d39\u7528',exact:true}).count(),0);report.cases.push('resource-unknown-and-explicit-cost-pagination');
 await go('/writes');for(const [scenario,result] of [['success','\u5df2\u63d0\u4ea4'],['denied','\u6743\u9650\u62d2\u7edd'],['conflict','\u7248\u672c\u51b2\u7a81'],['unknown','\u7ed3\u679c\u672a\u77e5']]){await page.getByRole('combobox',{name:'\u5199\u5165\u7ed3\u679c\u573a\u666f',exact:true}).selectOption(scenario);await page.getByRole('button',{name:'\u663e\u5f0f\u63d0\u4ea4\u6837\u672c\u547d\u4ee4',exact:true}).click();await page.locator('[data-write-result]').filter({hasText:result}).waitFor();assert.equal(await page.locator('[data-write-count]').textContent(),'1');await page.waitForTimeout(600);assert.equal(await page.locator('[data-write-count]').textContent(),'1');}report.cases.push('four-write-outcomes-no-automatic-retry');
 await go('/overview');const injected=await page.addStyleTag({content:'.showcase h1{font-size:17.5px!important}'});await assert.rejects(check());await injected.evaluate(e=>e.remove());await check();report.negativeControls.push('non-ds-title-size-rejected');
 for(const width of [1440,853,390]){await page.setViewportSize({width,height:1000});await check();const file='overview-'+width+'.png';await page.screenshot({path:resolve(output,file),fullPage:true});report.screenshots.push({file,sha256:digest(await readFile(resolve(output,file)))});report.cases.push('responsive-'+width);}
 await page.setViewportSize({width:850,height:901});
 await page.goto(url+'/operations/frame/overview');
 const operationsHeader = page.locator('.vx-operations-header');
 assert.equal(await operationsHeader.locator('[data-group="G4"]').count(), 0);
 const tools = operationsHeader.getByRole('group', {name:'Tools', exact:true});
 await tools.getByRole('button', {name:/^(Light|Dark) mode$/}).waitFor();
 await tools.getByRole('button', {name:'Language', exact:true}).waitFor();
 await tools.getByRole('button', {name:'Full screen', exact:true}).waitFor();
 const helpTool = tools.getByRole('link', {name:'Help', exact:true});
 assert.equal(await helpTool.getAttribute('href'), '/operations/frame/help');
 assert.equal(await helpTool.getAttribute('target'), '_blank');
 const sidebar = page.locator('[data-slot="shell-sidebar-frame"]');
 await sidebar.getByRole('link', {name:'\u8fd0\u8425\u6743\u9650', exact:true}).waitFor();
 await sidebar.getByRole('link', {name:'\u5e73\u53f0\u63a5\u5165', exact:true}).waitFor();
 report.cases.push('workforce-standard-tools-without-scope-at-850');
 await page.setViewportSize({width:1440,height:900});
 for (const [overview, destination] of [['/frame/overview', '/frame/settings'], ['/operations/frame/overview', '/operations/frame/config-general']]) {
  await page.goto(url+overview);
  const settingsTool=page.locator('a.vx-shell-settings-tool');
  assert.equal(await settingsTool.getAttribute('href'), destination);
  const [settingsTab]=await Promise.all([page.waitForEvent('popup'),settingsTool.click()]);
  await settingsTab.waitForURL(url+destination);
  assert.equal(page.url(), url+overview);
  assert.equal(await settingsTab.evaluate(()=>window.opener===null),true);
  await settingsTab.close();
 }
 report.cases.push('standard-settings-opens-new-tab-in-both-planes');
 await page.goto(url+'/frame/settings');
 const settingsNav=page.getByRole('navigation',{name:'\u7a7a\u95f4\u8bbe\u7f6e\u5bfc\u822a'});
 const settingsLink=settingsNav.getByRole('link',{name:'\u7a7a\u95f4\u8bbe\u7f6e',exact:true});
 const historyLink=settingsNav.getByRole('link',{name:'\u7248\u672c\u8bb0\u5f55',exact:true});
 await settingsLink.waitFor();
 assert.equal(await settingsNav.getByRole('group').count(),2);
 assert.equal(await settingsLink.getAttribute('aria-current'),'page');
 const settingsGeometry=()=>settingsNav.evaluate(nav=>{
   const navigation=nav.getBoundingClientRect(),content=nav.nextElementSibling.getBoundingClientRect();
   return {right:navigation.left>content.right,above:navigation.bottom<content.top,overflow:document.documentElement.scrollWidth>innerWidth};
 });
 assert.deepEqual(await settingsGeometry(),{right:true,above:false,overflow:false});
 await page.setViewportSize({width:390,height:900});
 await settle();
 assert.deepEqual(await settingsGeometry(),{right:false,above:true,overflow:false});
 await historyLink.click();
 await page.waitForURL(url+'/frame/settings/versions');
 assert.equal(await historyLink.getAttribute('aria-current'),'page');
 report.cases.push('grouped-settings-navigation-desktop-mobile');
 await page.setViewportSize({width:1440,height:900});
 await page.goto(url+'/ai');
 const aiInput=page.getByRole('textbox',{name:'Message',exact:true});
 await aiInput.waitFor();
 await page.mouse.move(0,0);
 const aiFrame=page.getByRole('group',{name:'Message',exact:true});
 const frameStyles=()=>aiFrame.evaluate(frame=>{
   const reference=document.createElement('span');
   reference.style.borderColor='var(--border)';
   frame.append(reference);
   const referenceBorder=getComputedStyle(reference).borderColor;
   reference.remove();
   const style=getComputedStyle(frame);
   return {border:style.borderColor,referenceBorder,shadow:style.boxShadow};
 });
 const idleFrame=await frameStyles();
 assert.equal(idleFrame.border,idleFrame.referenceBorder);
 await aiInput.focus();
 await settle();
 assert.notEqual((await frameStyles()).shadow,idleFrame.shadow,'Composer retains the shared focus ring');
 await page.getByRole('button',{name:'Review sample',exact:true}).click();
 await page.getByRole('button',{name:'Approve',exact:true}).waitFor();
 report.cases.push('ai-route-production-types-and-review-sample');
 await page.goto(url+'/ai-server');
 await page.getByRole('textbox',{name:'Message',exact:true}).fill('Production sample review');
 const sampleResponse = page.waitForResponse(response => response.url() === url+'/api/ai-sample/submit' && response.request().method() === 'POST');
 await page.getByRole('button',{name:'Send message',exact:true}).click();
 assert.equal((await sampleResponse).status(),404,'The local-only sample transport must be disabled in production');
 await page.getByText('Submission outcome unknown. Check the original intent before sending again.',{exact:true}).waitFor();
 assert.equal(await page.getByRole('button',{name:'Approve',exact:true}).count(),0);
 report.cases.push('ai-server-production-sample-disabled');
 assert.deepEqual(errors,[]);assert.deepEqual(externalRequests,[]);report.passed=true;
}finally{await browser?.close();server?.kill();await writeFile(resolve(output,'report.json'),JSON.stringify(report,null,2)+'\n');}
console.log('Developer showcase routes, interactions, DS typography and responsive checks passed:',report.cases.length);
