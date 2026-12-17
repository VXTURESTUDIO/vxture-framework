import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { build } from 'esbuild';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';
import { chromium } from 'playwright';
import { root, hash, stage, candidateDigest } from './stage.mjs';
import { run, pnpm } from '../pf01/helpers.mjs';
import { writeShellFixture } from '../pf05/fixture.mjs';

const ds = resolve(process.argv[2] ?? (() => { throw Error('Provide an isolated DS checkout path'); })());
const output = resolve(root, 'output/af03-candidate');
await mkdir(output, { recursive: true });
const report = { schemaVersion: 1, passed: false, checkedAt: new Date().toISOString(),
  scope: 'Isolated source candidate only; not registry, packed, product or release acceptance', cases: [], screenshots: [], negativeControls: [] };
let browser, server;
try {
  const { directory, plan } = await stage();
  assert.equal(run('git', ['rev-parse', 'HEAD'], ds).stdout.trim(), plan.dsCommit);
  assert.equal(run('git', ['status', '--porcelain', '--untracked-files=no'], ds).stdout.trim(), '', 'DS checkout must be clean');
  // Rebuild exact pinned sources instead of trusting pre-existing dist output.
  pnpm(['build'], ds);
  report.dsCommit = plan.dsCommit;
  report.inputDigest = await candidateDigest();
  report.planSha256 = hash(await readFile(resolve(root, 'scripts/af03/migration.json')));
  report.runnerSha256 = hash(await readFile(new URL(import.meta.url)));
  const dsEntry = resolve(ds, 'packages/design-system/dist/index.mjs');
  report.dsBuildSha256 = hash(await readFile(dsEntry));
  await writeShellFixture(directory);
  const fixture = resolve(directory, 'app/page.tsx');
  let source = await readFile(fixture, 'utf8');
  source = source.replace('ThemeProvider,useTheme', 'ControlledThemeProvider,useTheme');
  source = source.replace("assistant={{href:plane==='customer'?'/chat':undefined,", "assistant={{onOpen:()=>setAction('assistant-'+plane),href:plane==='customer'?'/chat':undefined,");
  source = source.replace('export default function Page(){return <ThemeProvider defaultMode="light"><Fixture/></ThemeProvider>}', `export default function Page(){
const [mode,setMode]=useState<'system'|'light'|'dark'>('light'),[density,setDensity]=useState<'compact'|'default'|'comfortable'>('default'),[fontSize,setFontSize]=useState<'small'|'default'|'large'>('default');
return <ControlledThemeProvider value={{theme:mode==='dark'?'dark':'light',mode,density,fontSize,setMode,setDensity,setFontSize,toggle:()=>setMode(v=>v==='dark'?'light':'dark'),setTheme:v=>{if(v==='system'||v==='light'||v==='dark')setMode(v)}}}><Fixture/></ControlledThemeProvider>}`);
  source += '\nimport {createRoot} from "react-dom/client";createRoot(document.getElementById("root")!).render(<Page/>);\n';
  await writeFile(fixture, source);
  await writeFile(resolve(directory, 'candidate-types.json'), JSON.stringify({ compilerOptions: {
    target: 'ES2022', module: 'NodeNext', moduleResolution: 'NodeNext', jsx: 'react-jsx', strict: true, noEmit: true,
    skipLibCheck: false, esModuleInterop: true, paths: {
      '@vxture/design-system': [resolve(ds, 'packages/design-system/dist/index.d.ts')],
      '@vxturestudio/app-framework/shell/react': [resolve(directory, 'packages/framework/src/shell/react.tsx')],
      '@vxturestudio/app-framework/shell': [resolve(directory, 'packages/framework/src/shell/index.ts')],
      '@vxturestudio/app-framework/contracts': [resolve(directory, 'packages/framework/src/contracts/index.ts')],
    } }, files: [fixture] }));
  await writeFile(resolve(directory, 'package.json'), '{"type":"module","private":true}');
  run(process.execPath, [resolve(root, 'node_modules/typescript/bin/tsc'), '-p', resolve(directory, 'candidate-types.json')]);
  report.types = true;
  const alias = { '@vxture/design-system': dsEntry,
    '@vxturestudio/app-framework/shell/react': resolve(directory, 'packages/framework/src/shell/react.tsx'),
    '@vxturestudio/app-framework/shell': resolve(directory, 'packages/framework/src/shell/index.ts'),
    '@vxturestudio/app-framework/contracts': resolve(directory, 'packages/framework/src/contracts/index.ts'),
    react: resolve(root, 'node_modules/react'), 'react-dom': resolve(root, 'node_modules/react-dom') };
  const result = await build({ entryPoints: [fixture], tsconfig: resolve(directory, 'candidate-types.json'), alias, bundle: true, format: 'iife', jsx: 'automatic', write: false,
    nodePaths: [resolve(root, 'node_modules'), resolve(ds, 'packages/design-system/node_modules')], define: { 'process.env.NODE_ENV': '"production"' } });
  const js = result.outputFiles[0].text;
  const dsRequire = createRequire(resolve(ds, 'packages/design-system/package.json'));
  const slash = path => path.replaceAll('\\', '/');
  const globals = dsRequire.resolve('@vxture/design-system/styles/globals.css');
  const brand = dsRequire.resolve('@vxture/design-system/styles/brand.css');
  const style = `@import "${slash(globals)}";\n@import "${slash(brand)}";\n@source "${slash(resolve(ds, 'packages/design-system/dist'))}";\n@source "${slash(resolve(ds, 'packages/design-ui/dist'))}";\n@source "${slash(directory)}";\n` + await readFile(resolve(directory, 'packages/framework/styles/shell.css'), 'utf8');
  const css = (await postcss([tailwind()]).process(style, { from: resolve(directory, 'candidate.css') })).css;
  await writeFile(resolve(output, 'consumer.js'), js); await writeFile(resolve(output, 'consumer.css'), css);
  report.jsSha256 = hash(js); report.cssSha256 = hash(css);
  const agentAssets = Object.fromEntries(await Promise.all(['gif','png'].map(async suffix => [
    '/agent.'+suffix, await readFile(resolve(ds,'packages/design-system/assets/agent/agent-32.'+suffix)),
  ])));
  server = createServer((req, res) => {
    if (req.url === '/app.js') { res.setHeader('content-type', 'text/javascript'); res.end(js); }
    else if (req.url === '/app.css') { res.setHeader('content-type', 'text/css'); res.end(css); }
    else if (agentAssets[req.url]) { res.setHeader('content-type','image/'+req.url.split('.').pop()); res.end(agentAssets[req.url]); }
    else if (req.url === '/logo.svg') { res.setHeader('content-type', 'image/svg+xml'); res.end('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><circle cx="16" cy="16" r="14" fill="#536af7"/></svg>'); }
    else { res.setHeader('content-type', 'text/html'); res.end('<!doctype html><html><head><link rel="stylesheet" href="/app.css"></head><body><div id="root"></div><script src="/app.js"></script></body></html>'); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  browser = await chromium.launch({ headless: true }); const page = await browser.newPage(); const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.getByRole('heading', { name: 'Customer workspace' }).waitFor();
  const metrics = async () => page.evaluate(() => {
    const box = s => document.querySelector(s).getBoundingClientRect();
    const style = s => getComputedStyle(document.querySelector(s));
    return { launcher: box('[data-group="G1"] button').width, glyph: box('[data-group="G1"] svg').width,
      ai: box('[data-group="G7"] button').width, aiImage: box('[data-group="G7"] img').width,
      gap: style('[aria-label="Product actions"]').gap, headerGap: style('.vx-product-header').gap,
      brandSize: style('.vx-shell-wordmark').fontSize, underline: style('.vx-shell-wordmark').textDecorationLine,
      safeInset: style('.vx-shell-content').paddingBottom, overflow: document.documentElement.scrollWidth > innerWidth,
      cookies: document.cookie, ready: document.documentElement.hasAttribute('data-app-ready') };
  });
  const assertMetrics = value => {
    assert.equal(value.launcher, 32); assert.equal(value.glyph, 24); assert.equal(value.ai, 32); assert.equal(value.aiImage, 32);
    assert.equal(value.gap, '4px'); assert.equal(value.headerGap, '16px'); assert.equal(value.safeInset, '80px');
    assert.equal(value.underline, 'none'); assert.equal(value.overflow, false); assert.equal(value.cookies, ''); assert.equal(value.ready, false);
  };
  for (const plane of ['customer', 'workforce']) {
    await page.evaluate(v => window.pf05.setPlane(v), plane);
    await page.waitForFunction(v => document.querySelector('.vx-product-shell').dataset.plane === v, plane);
    for (const width of [1440, 768, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const density of ['compact', 'default', 'comfortable']) for (const font of ['small', 'default', 'large']) {
        await page.evaluate(({ density, font }) => { window.pf05.theme.setDensity(density); window.pf05.theme.setFontSize(font); }, { density, font });
        await page.waitForFunction(({ density, font }) => document.documentElement.classList.contains('density-'+density) && document.documentElement.dataset.vxFontSize === font, { density, font });
        const value = await metrics(); assertMetrics(value); report.cases.push({ plane, width, density, font, metrics: value });
      }
      const name = `${plane}-${width}.png`; await page.screenshot({ path: resolve(output, name), fullPage: true });
      report.screenshots.push({ file: name, sha256: hash(await readFile(resolve(output, name))) });
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.getByRole('button', { name: 'AI assistant', exact: true }).click();
    await page.waitForFunction(v => window.pf05.action === 'assistant-'+v, plane);
  }
  report.cases.push({ interaction: 'assistant-callback-both-planes' });
  await page.evaluate(() => window.pf05.setPlane('customer'));
  await page.getByRole('heading', { name: 'Customer workspace' }).waitFor();
  const search = page.getByRole('button', { name: 'Search', exact: true });
  await search.click(); const input = page.getByRole('textbox', { name: 'Product search', exact: true });
  await input.fill('work'); await page.getByRole('button', { name: 'My work', exact: true }).waitFor();
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true }); assert.equal(await input.count(), 1);
  await input.press('Escape'); await search.waitFor(); assert.equal(await input.count(), 0);
  // The shell restores focus on requestAnimationFrame. Observe the result rather than racing that frame.
  await page.waitForFunction(el => document.activeElement === el, await search.elementHandle());
  await assert.doesNotReject(() => search.evaluate(el => { if (document.activeElement !== el) throw Error('Focus not restored'); }));
  await search.click(); await input.fill('slow'); await page.evaluate(() => window.pf05.setScope('next')); await page.waitForTimeout(400);
  assert.equal(await input.count(), 0); assert.equal(await page.locator('.vx-shell-search-results').count(), 0);
  report.cases.push({ interaction: 'search-ime-escape-focus-scope-late-result' });
  await page.evaluate(() => window.pf05.setMode('editor-search'));
  const documentName = page.getByRole('textbox',{name:'Document name',exact:true});
  await documentName.fill('Preserved candidate draft'); await search.click();
  assert.equal(await documentName.isVisible(),false); await input.press('Escape');
  assert.equal(await documentName.inputValue(),'Preserved candidate draft');
  for (const width of [1440,390]) for (const mode of ['standard','focused','editor','editor-search']) {
    await page.setViewportSize({width,height:1000}); await page.evaluate(v=>window.pf05.setMode(v),mode);
    await page.waitForFunction(v=>document.querySelector('.vx-product-shell').dataset.mode===v,mode);
    for (const group of ['G1','G2','G3','G8','G9']) assert.equal(await page.locator(`[data-group="${group}"]`).count(),1);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  await page.setViewportSize({width:1440,height:1000}); await page.evaluate(()=>window.pf05.setMode('standard'));
  await search.waitFor();
  report.cases.push({interaction:'four-header-modes-two-widths-preserved-draft'});
  await page.evaluate(() => window.pf05.setLong(true));
  assert.equal(await page.locator('[data-group="G2"]').evaluate(el => el.scrollWidth > el.clientWidth), false);
  await page.locator('.vx-shell-main').evaluate(el => { el.scrollTop = el.scrollHeight; });
  await page.getByText('End of page', { exact: true }).waitFor();
  const end = await page.locator('[data-slot="shell-scroll-feedback"]').evaluate(el => ({ bottom: innerHeight-el.getBoundingClientRect().bottom, lines: [...el.querySelectorAll('span')].map(s => s.getBoundingClientRect().width) }));
  assert.equal(end.bottom, 8);
  const dsLineWidth = await page.evaluate(() => { const probe=document.createElement('span');probe.style.width='var(--space-lg)';probe.style.display='block';document.body.append(probe);const value=probe.getBoundingClientRect().width;probe.remove();return value; });
  assert.ok(dsLineWidth>=12 && dsLineWidth<=32); assert.deepEqual(end.lines, [dsLineWidth,dsLineWidth]);
  await page.evaluate(() => window.pf05.setShort(true)); await page.waitForTimeout(100);
  assert.equal(await page.locator('[data-slot="shell-scroll-feedback"]').count(), 0);
  report.cases.push({ interaction: 'brand-truncate-real-lines-viewport-bottom-short-page' });
  await page.addStyleTag({ content: '[aria-label="Product actions"]{gap:17px!important}' });
  const badMetrics = await metrics(); assert.equal(badMetrics.gap, '17px');
  assert.throws(() => assertMetrics(badMetrics)); report.negativeControls.push('bad-action-gap-rejected');
  assert.deepEqual(errors, []); report.browser = browser.version(); report.passed = true;
} finally {
  await browser?.close(); if (server) await new Promise(r => server.close(r));
  await writeFile(resolve(output, 'report.json'), JSON.stringify(report, null, 2)+'\n');
}
