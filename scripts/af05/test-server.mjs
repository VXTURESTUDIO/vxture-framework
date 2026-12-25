import assert from 'node:assert/strict';import {readFile,writeFile,mkdir,mkdtemp,cp,access} from 'node:fs/promises';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {createServer} from 'node:http';import {build} from 'esbuild';import postcss from 'postcss';import tailwind from '@tailwindcss/postcss';import {createRequire} from 'node:module';import {chromium} from 'playwright';
import {root,pnpm,run,digest,inputDigest,buildDigest,installConsumer} from '../pf01/helpers.mjs';import {inlineFonts} from '../af04/fonts.mjs';import {startSampleHttp} from './http-server.mjs';
pnpm(['build']);const out=resolve(root,'output/af05');await mkdir(out,{recursive:true});
const report={schemaVersion:1,passed:false,checkedAt:new Date().toISOString(),inputDigest:await inputDigest(),buildDigest:await buildDigest(),scope:'AF05 product-hosted local HTTP/SQLite sample; no model, live platform or product migration',artifacts:[],cases:[],sourceNegativeControls:[],screenshots:[]};let browser,server,sample;
try{
 const pack=await mkdtemp(resolve(out,'tarball-'));
 for(const p of ['ai-framework','ai-framework-server']){pnpm(['pack','--pack-destination',pack],resolve(root,'packages',p));const source=JSON.parse(await readFile(resolve(root,'packages',p,'package.json'),'utf8')),path=resolve(pack,'vxturestudio-'+p+'-'+source.version+'.tgz');const entries=run('tar',['-tf',path]).stdout;assert.doesNotMatch(entries,/\.env|node_modules|\.db|\.sqlite/);report.artifacts.push({name:'@vxturestudio/'+p,path,sha256:digest(await readFile(path))});}
 const consumer=await installConsumer(report.artifacts,{}, {offline:process.env.AF05_OFFLINE==='1'});
 const entry=resolve(consumer,'node_modules/@vxturestudio/ai-framework-server/dist/index.js'),sqlite=resolve(consumer,'node_modules/@vxturestudio/ai-framework-server/dist/sqlite.js'),pure=resolve(consumer,'node_modules/@vxturestudio/ai-framework/dist/contracts/index.js');
 const env={AI_SERVER_ENTRY:pathToFileURL(entry).href,AI_SQLITE_ENTRY:pathToFileURL(sqlite).href,AI_PURE_ENTRY:pathToFileURL(pure).href};
 const result=run(process.execPath,['--test','--test-reporter=tap',resolve(root,'tests/af05-server.test.mjs')],root,0,env);assert.match(result.stdout,/# tests 36\b/);report.packedTests=36;await writeFile(resolve(out,'packed.tap'),result.stdout);
 const require=createRequire(resolve(consumer,'package.json'));await assert.rejects(access(resolve(consumer,'node_modules/react')));await assert.rejects(access(resolve(consumer,'node_modules/@vxture/design-system')));report.noReact=true;
 await writeFile(resolve(consumer,'types.ts'),`import {createAiServer,createAiHttpHandler,type AiStore,type Execution} from '@vxturestudio/ai-framework-server';import {createSqliteAiStore} from '@vxturestudio/ai-framework-server/sqlite';const s:AiStore=createSqliteAiStore('product-owned.db');const r=createAiServer({productId:'p',deploymentId:'d',namespace:'n'},{store:s,authorize:async()=>true,audit:async()=>{},execute:async(c:Execution)=>{await c.emit({type:'run.status',payload:{status:'succeeded'}})}});createAiHttpHandler(r,{origin:'https://example.com',authenticate:async()=>null,csrf:async()=>false});`);
 await writeFile(resolve(consumer,'tsconfig.json'),JSON.stringify({compilerOptions:{target:'ES2022',module:'NodeNext',moduleResolution:'NodeNext',strict:true,skipLibCheck:false,typeRoots:[resolve(root,'node_modules/@types')],types:['node']},files:['types.ts']}));run(process.execPath,[resolve(root,'node_modules/typescript/bin/tsc'),'--noEmit','-p',resolve(consumer,'tsconfig.json')]);report.types=true;
 for(const specifier of ['@vxturestudio/ai-framework-server','@vxturestudio/ai-framework-server/sqlite']){await assert.rejects(build({stdin:{contents:`import * as server from '${specifier}';console.log(server);`,resolveDir:consumer},bundle:true,platform:'browser',write:false,logLevel:'silent'}));}report.browserBoundary=true;
 const runtime=resolve(consumer,'node_modules/@vxturestudio/ai-framework-server/dist/runtime.js'),original=await readFile(runtime,'utf8');
 for(const [name,before,after] of [['actor-scope-binding','if (!sameScope(a.scope, c.scope))','if (false)'],['duplicate-content-binding','previous.digest !== hash(c)','false'],['authority-fail-closed',"if (await ports.authorize(a, op, run) !== true)",'if (false)'],['durable-claim-dispatch',"action.state = 'claimed';","action.state = 'done';"],['confirmation-expiry',"now() >= confirmation.expiresAt",'false']]){
  assert.ok(original.includes(before),name);await writeFile(runtime,original.replaceAll(before,after));const rejected=run(process.execPath,['--test','--test-reporter=tap',resolve(root,'tests/af05-server.test.mjs')],root,1,env);assert.match(rejected.stdout,/not ok /);assert.doesNotMatch(rejected.stdout+rejected.stderr,/SyntaxError|ERR_MODULE_NOT_FOUND/);report.sourceNegativeControls.push(name);await writeFile(runtime,original);
 }
 const sampleBuild=await build({entryPoints:[resolve(import.meta.dirname,'sample-server.ts')],bundle:true,platform:'node',format:'esm',write:false,alias:{'@vxturestudio/ai-framework-server':resolve(consumer,'node_modules/@vxturestudio/ai-framework-server/dist')}});await writeFile(resolve(out,'sample-server.mjs'),sampleBuild.outputFiles[0].text);sample=await(await import(pathToFileURL(resolve(out,'sample-server.mjs')).href)).createSampleServer();
 const fixture=resolve(out,'browser-entry.tsx');await writeFile(fixture,(await readFile(resolve(import.meta.dirname,'fixture.tsx'),'utf8'))+'\nimport {createRoot} from "react-dom/client";createRoot(document.getElementById("root")!).render(<AiServerDeveloperPage/>);');
 const bundle=await build({entryPoints:[fixture],bundle:true,platform:'browser',format:'iife',jsx:'automatic',write:false,alias:{'@vxturestudio/ai-framework':resolve(consumer,'node_modules/@vxturestudio/ai-framework/dist'),'@vxturestudio/app-framework':resolve(root,'packages/framework/dist')},define:{'process.env.NODE_ENV':'"production"'}});const js=bundle.outputFiles[0].text;report.bundleSha256=digest(js);await writeFile(resolve(out,'consumer.js'),js);
 const rootRequire=createRequire(resolve(root,'package.json')),slash=p=>p.replaceAll('\\','/');const input=['@vxture/design-system/styles/globals.css','@vxture/design-system/styles/fonts.css'].map(p=>`@import "${slash(rootRequire.resolve(p))}";`).join('\n')+['packages/ai-framework/styles/panel.css','packages/framework/styles/auxiliary.css'].map(p=>`\n@import "${slash(resolve(root,p))}";`).join('')+`\n@source "${slash(fixture)}";\n@source "${slash(resolve(root,'packages/ai-framework/dist'))}";`;
 const css=await inlineFonts((await postcss([tailwind()]).process(input,{from:resolve(out,'consumer.css')})).css,out);report.cssSha256=digest(css);await writeFile(resolve(out,'consumer.css'),css);
 const hosted=await startSampleHttp({sample,js,css});server=hosted.server;const origin=hosted.origin;
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin);const message=page.getByRole('textbox',{name:'Message',exact:true});await message.fill('Review the draft');await page.getByRole('button',{name:'Send message',exact:true}).click();await page.getByRole('button',{name:'Approve',exact:true}).waitFor();assert.equal(await message.inputValue(),'');report.cases.push('http-receipt-stream-and-confirmation');
 await page.getByRole('button',{name:'Disconnect stream',exact:true}).click();
 await page.getByText('Connection interrupted; the task may still be running.',{exact:true}).waitFor();
 await page.getByRole('button',{name:'Reconnect with snapshot',exact:true}).click();
 const approve=page.getByRole('button',{name:'Approve',exact:true});
 await approve.waitFor({state:'visible'});
 const [approval]=await Promise.all([page.waitForResponse(response=>response.url()===origin+'/api/ai-sample/confirm'),approve.click()]);
 const {snapshot:approved}=await approval.json();
 await page.getByRole('button',{name:'New conversation',exact:true}).and(page.locator(':enabled')).waitFor();
 assert.equal((await sample.runtime.snapshot(sample.actor,approved.runId)).status,'succeeded');
 assert.equal(await page.getByText('Completed',{exact:true}).count(),0);
 report.cases.push('disconnect-snapshot-recovery-and-approved-completion');
 await page.getByRole('button',{name:'New conversation',exact:true}).click();await message.fill('Cancel this reviewed task');await page.getByRole('button',{name:'Send message',exact:true}).click();await page.getByRole('button',{name:'Approve',exact:true}).waitFor();await page.getByRole('button',{name:'Request cancellation',exact:true}).click();await page.getByText('Cancelled',{exact:true}).waitFor();report.cases.push('cancel-request-to-durable-terminal');
 await page.getByRole('button',{name:'New conversation',exact:true}).click();await message.fill('unknown');await page.getByRole('button',{name:'Send message',exact:true}).click();await page.getByText('Outcome unknown',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Send message',exact:true}).isEnabled(),false);await page.getByRole('button',{name:'Reconnect with snapshot',exact:true}).click();await page.getByText('Outcome unknown',{exact:true}).waitFor();report.cases.push('uncertain-execution-no-replay');
 const assistant = page.getByRole('button', { name: 'Open server assistant', exact: true });
 const dialog = page.getByRole('dialog');
 const host = page.locator('.vx-auxiliary-host');
 const waitForOpen = open => page.waitForFunction(value => document.querySelector('.vx-auxiliary-host').dataset.open === String(value), open);
 async function closeAssistant() {
  if (await host.getAttribute('data-presentation') === 'drawer') {
   await dialog.waitFor();
   await page.keyboard.press('Escape');
   await dialog.waitFor({ state: 'hidden' });
  } else await assistant.click();
  await waitForOpen(false);
 }
 await closeAssistant();
 for (const width of [1440, 768, 390]) {
  await page.setViewportSize({ width, height: 900 });
  for (const mode of ['drawer', 'page', 'dock']) {
   await page.getByRole('button', { name: mode, exact: true }).click();
   await page.waitForFunction(value => document.querySelector('.vx-auxiliary-host').dataset.requested === value, mode);
   await assistant.click();
   await waitForOpen(true);
   await message.waitFor();
   assert.equal(await page.locator('html').evaluate(el => el.scrollWidth > innerWidth), false);
   if (mode !== 'dock') await closeAssistant();
  }
  await closeAssistant();
  assert.equal(await page.getByRole('textbox', { name: 'Server product draft', exact: true }).inputValue(), 'Unsaved product work');
  await assistant.click();
  await message.waitFor();
  const file = 'server-' + width + '.png';
  await page.screenshot({ path: resolve(out, file), fullPage: true });
  report.screenshots.push({ file, sha256: digest(await readFile(resolve(out, file))) });
  if (width !== 390) await closeAssistant();
 }
 report.cases.push('three-presentations-three-widths-preserve-product-work');
 await page.evaluate(()=>document.fonts.ready);const typography=await page.evaluate(()=>{const title=document.querySelector('.vx-ai-panel h2'),style=getComputedStyle(title),button=document.querySelector('button[type=submit]'),size=document.createElement('span');size.style.cssText='position:absolute;height:var(--space-control-sm)';button.parentElement.append(size);const expectedHeight=size.getBoundingClientRect().height;size.remove();return {label:style.fontSize,token:style.getPropertyValue('--title-default-font-size').trim(),height:button.getBoundingClientRect().height,expectedHeight,fonts:[...document.fonts].some(f=>f.family.includes('Inter')&&f.status==='loaded')};});assert.ok(typography.expectedHeight>0);assert.equal(typography.height,typography.expectedHeight);assert.equal(typography.fonts,true);assert.ok(typography.token);const expected=typography.token.endsWith('rem')?parseFloat(typography.token)*16:parseFloat(typography.token);assert.equal(parseFloat(typography.label),expected);report.typography=typography;const injected=await page.addStyleTag({content:'.vx-ai-panel h2{font-size:19.5px!important}'});assert.notEqual(await page.locator('.vx-ai-panel h2').evaluate(e=>getComputedStyle(e).fontSize),typography.label);await injected.evaluate(e=>e.remove());assert.equal(await page.locator('.vx-ai-panel h2').evaluate(e=>getComputedStyle(e).fontSize),typography.label);report.runtimeNegativeControls=['wrong-title-font-detected'];report.browser=browser.version();assert.deepEqual(errors,[]);report.passed=true;
}finally{await browser?.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}sample?.store.close();await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2)+'\n');}
console.log('AF05 actual packed SQLite/HTTP and controlled AI browser acceptance passed.');
