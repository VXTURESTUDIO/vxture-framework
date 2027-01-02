import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import { getConsumer, installConsumer, root, output, run, digest, inputDigest } from './pf01/helpers.mjs';
import { writeGateFixture } from './pf02/fixture.mjs';

const packed = await getConsumer();
const deps = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8')).devDependencies;
const names = ['@types/node', '@types/react', '@types/react-dom', 'typescript', 'react', 'react-dom', 'next', '@vxture/design-system', '@phosphor-icons/react', 'next-themes', 'tailwindcss', 'tailwindcss-animate', '@tailwindcss/postcss'];
async function setupFailure(error, phase) {
  await writeFile(resolve(output, 'gates.json'), JSON.stringify({ passed: false, phase,
    inputDigest: packed.inputDigest, buildDigest: packed.buildDigest, error: error.stack }, null, 2));
  throw error;
}
const consumer = await installConsumer(packed.artifacts, Object.fromEntries(names.map(key => [key, deps[key]]))).catch(error => setupFailure(error, 'install'));
await writeGateFixture(consumer);
const next = resolve(consumer, 'node_modules/next/dist/bin/next');
try { run(process.execPath, [next, 'build'], consumer); } catch (error) { await setupFailure(error, 'build'); }
const reservation = createServer();
await new Promise((yes, no) => { reservation.once('error', no); reservation.listen(0, '127.0.0.1', yes); });
const port = reservation.address().port;
await new Promise(yes => reservation.close(yes));
const server = spawn(process.execPath, [next, 'start', '--hostname', '127.0.0.1', '--port', String(port)], { cwd: consumer, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' } });
let logs = '';
for (const stream of [server.stdout, server.stderr]) stream.on('data', bytes => { logs = (logs + bytes).slice(-12000); });
let browser;
const report = { passed: false, inputDigest: packed.inputDigest, buildDigest: packed.buildDigest, consumer, cases: [], preferences: [], recoveryWidths: [], screenshots: [], negativeControls: [] };
const directory = resolve(output, 'gates');
await mkdir(directory, { recursive: true });
try {
  let ready = false;
  for (let n = 0; n < 120; n++) {
    try { if ((await fetch(`http://127.0.0.1:${port}`, { signal: AbortSignal.timeout(1000) })).ok) { ready = true; break; } } catch { /* Startup only. */ }
    if (server.exitCode !== null) break;
    await delay(250);
  }
  assert.ok(ready, `Fixture server did not start: ${logs}`);
  browser = await chromium.launch({ headless: true });
  report.browser = browser.version();
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const url = `http://127.0.0.1:${port}`;
  const states = await import('../packages/framework/dist/gates/index.js');
  async function metrics() {
    // DS Button uses transition-all; compare settled typography after preference
    // changes instead of sampling one control mid-transition and another before it.
    await page.evaluate(async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {})));
    });
    return page.locator('.vxf-gate-card').evaluate(node => {
      const style = getComputedStyle(node);
      const buttons = [...node.querySelectorAll('.vxf-gate-actions > *')];
      const reference = document.querySelector('[data-ds-reference]');
      const read = item => { const s = getComputedStyle(item); return { height: item.getBoundingClientRect().height, font: s.fontFamily, size: s.fontSize, weight: s.fontWeight, lineHeight: s.lineHeight, padding: s.padding }; };
      return { width: node.getBoundingClientRect().width, padding: style.padding, minHeight: style.minHeight,
        buttons: buttons.map(read), reference: read(reference), overflow: document.documentElement.scrollWidth > innerWidth,
        hint: !!node.querySelector('.vxf-gate-hint')?.textContent, motif: getComputedStyle(node.querySelector('.vxf-gate-motif')).maskImage };
    });
  }
  function check(m, width, count) {
    if (width > 480) assert.ok(Math.abs(m.width - 416) < 1, `Gate width ${m.width} at viewport ${width}`);
    else assert.ok(m.width > 0 && m.width <= width - 32, `Gate width ${m.width} at viewport ${width}`);
    assert.equal(m.padding, width <= 480 ? '32px 24px' : '32px');
    assert.equal(m.minHeight, '560px');
    assert.equal(m.overflow, false);
    assert.ok(m.hint && m.motif !== 'none');
    if (count !== undefined) assert.equal(m.buttons.length, count);
    for (const button of m.buttons) {
      assert.equal(button.height, m.reference.height);
      for (const field of ['font', 'size', 'weight', 'lineHeight', 'padding']) assert.equal(button[field], m.reference[field], `Button DS mismatch: ${field}`);
      assert.ok(/Inter/.test(button.font));
    }
  }
  for (const width of [1579, 768, 360]) {
    await page.setViewportSize({ width, height: width === 360 ? 640 : 893 });
    await page.goto(url);
    await page.getByLabel('Preserved draft').fill('Unsubmitted local draft');
    for (const [plane, options] of [['customer', states.CUSTOMER_GATE_STATES], ['workforce', states.WORKFORCE_GATE_STATES]]) {
      await page.getByLabel('Plane', { exact: true }).selectOption(plane);
      for (const locale of ['en-US', 'zh-CN']) {
        await page.getByLabel('Fixture locale', { exact: true }).selectOption(locale);
        for (const state of options) {
          await page.getByLabel('State', { exact: true }).selectOption(state);
          const model = states.resolveGate({ plane, state }, locale);
          if (state === 'checking') {
            const main = page.getByRole('main');
            const status = main.getByRole('status');
            await status.waitFor({ state: 'attached' });
            assert.equal(await status.textContent(), model.title);
            const opacity = await status.evaluate(element => {
              const animation = element.getAnimations().find(animation => animation.animationName === 'vxf-gate-reveal-cue');
              if (!animation) throw new Error('The checking status requires a delayed reveal');
              animation.pause();
              animation.currentTime = 349;
              const before = getComputedStyle(element).opacity;
              animation.currentTime = 350;
              return [before, getComputedStyle(element).opacity];
            });
            assert.deepEqual(opacity, ['0', '1']);
            assert.equal(await main.locator('.vxf-gate-card').count(), 0);
            assert.equal(await page.getByRole('dialog').count(), 0);
            report.cases.push({ viewportWidth: width, plane, locale, state, presentation: 'status-only' });
            continue;
          }
          const m = await metrics();
          check(m, width, model.actions.length);
          assert.equal(await page.locator('.vxf-gate-heading h1').textContent(), model.title);
          if (plane === 'workforce') assert.equal(await page.locator('.vxf-gate-scope').count(), 0);
          report.cases.push({ viewportWidth: width, plane, locale, state, ...m });
        }
      }
    }
    await page.getByLabel('Plane', { exact: true }).selectOption('customer');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByLabel('State', { exact: true }).selectOption('checking');
    const cue = page.getByRole('main').getByRole('status');
    assert.equal(await cue.locator(':scope > :first-child').evaluate(element => getComputedStyle(element).display), 'none');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.getByLabel('State', { exact: true }).selectOption('unavailable');
    for (const density of ['compact', 'default', 'comfortable']) for (const font of ['small', 'default', 'large']) {
      await page.evaluate(({ density, font }) => { document.documentElement.className = `density-${density} vx-font-${font}`; }, { density, font });
      check(await metrics(), width, 1);
      report.preferences.push({ width, density, font });
    }
    await page.evaluate(() => { document.documentElement.className = 'density-default vx-font-default dark'; });
    check(await metrics(), width, 1);
    await page.evaluate(() => { document.documentElement.className = 'density-default vx-font-default'; });
    const screenshot = resolve(directory, `gate-${width}.png`);
    await page.screenshot({ path: screenshot, fullPage: true });
    report.screenshots.push({ file: `gates/gate-${width}.png`, sha256: digest(await readFile(screenshot)) });
    // Runtime mutations must fail the same actual geometry/typography assertions.
    for (const [name, css] of [['wrong-width', '.vxf-gate-card{width:110vw!important}'], ['wrong-button', '.vxf-gate-actions>*{height:24px!important}'], ['wrong-font', '.vxf-gate-actions>*{font-size:9px!important}']]) {
      const handle = await page.addStyleTag({ content: css });
      const changed = await metrics();
      assert.throws(() => check(changed, width, 1));
      await handle.evaluate(node => node.remove());
      report.negativeControls.push(`${width}:${name}`);
    }
    await page.getByRole('button', { name: 'Toggle long copy' }).click();
    assert.equal((await metrics()).overflow, false);
    await page.getByRole('button', { name: 'Toggle long copy' }).click();
    await page.getByLabel('State', { exact: true }).selectOption('recover');
    await page.getByRole('button', { name: 'Open recovery' }).click();
    const recovery = page.getByRole('dialog');
    await recovery.waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await recovery.count(), 1);
    await recovery.locator('.vxf-gate-actions button').click();
    assert.equal(await page.locator('[aria-label="Rechecks"]').textContent(), '1');
    assert.equal(await page.locator('[aria-label="Preserved draft"]').inputValue(), 'Unsubmitted local draft');
    for (let n = 0; n < 5; n++) {
      await page.keyboard.press('Tab');
      await page.waitForFunction(() => !!document.activeElement?.closest('[role=dialog]'), null, { timeout: 1000 });
    }
    assert.equal(await recovery.locator('.vxf-gate-actions a').getAttribute('target'), '_blank');
    report.recoveryWidths.push(width);
  }
  assert.deepEqual(errors, []);
  assert.equal(await inputDigest(), packed.inputDigest, 'Source changed during gate verification');
  report.passed = true;
  console.log(`Gate browser acceptance passed: ${report.cases.length} states/viewports/locales, 27 density/font combinations, dark theme, long copy, recovery focus/drafts and 9 mutation controls.`);
} catch (error) { report.error = error.stack; throw error; }
finally {
  await writeFile(resolve(output, 'gates.json'), JSON.stringify(report, null, 2));
  await browser?.close();
  if (server.exitCode === null) { server.kill(); await Promise.race([new Promise(yes => server.once('exit', yes)), delay(5000)]); }
}
