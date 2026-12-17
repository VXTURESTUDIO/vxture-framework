/**
 * Actual offline tarball, Node/types/browser consumers and source-mutation controls.
 * @package vxture-framework-workspace
 * @layer Shared
 * @category acceptance
 * @author AI-Generated
 * @date 2026-12-01
 */
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, mkdtemp, cp, access } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { root, pnpm, run, digest, inputDigest, buildDigest, write } from '../pf01/helpers.mjs';

pnpm(['build']);
const output = resolve(root, 'output/af02'); await mkdir(output, { recursive: true });
const report = { schemaVersion: 1, checkedAt: new Date().toISOString(), passed: false, scope: 'AF02 pure contracts; not AI UI, transport, tools, live authority or product integration', inputDigest: await inputDigest(), buildDigest: await buildDigest(), nodeTests: 0, browserCases: [], negativeControls: [] };
let browser;
try {
  const pack = await mkdtemp(resolve(output, 'tarball-'));
  pnpm(['pack', '--pack-destination', pack], resolve(root, 'packages/ai-framework'));
  const sourceManifest = JSON.parse(await readFile(resolve(root, 'packages/ai-framework/package.json'), 'utf8'));
  const tarball = resolve(pack, 'vxturestudio-ai-framework-' + sourceManifest.version + '.tgz');
  const contents = run('tar', ['-tf', tarball]).stdout.trim().split(/\r?\n/);
  assert.ok(contents.every(entry => /^package\/(?:dist\/(?:contracts|controller|react)\/[a-z]+(?:-[a-z]+)*\.(?:js|d\.ts)|styles\/panel\.css|README\.md|package\.json)$/.test(entry)), 'Only built public entries and declared styles ship');
  const manifest = JSON.parse(run('tar', ['-xOf', tarball, 'package/package.json']).stdout);
  assert.equal(manifest.name, '@vxturestudio/ai-framework'); assert.equal(manifest.private, sourceManifest.private); assert.equal(manifest.version, sourceManifest.version);
  assert.ok(!manifest.dependencies); assert.deepEqual(Object.keys(manifest.exports), ['.', './contracts','./controller','./react','./styles/panel.css']); assert.ok(Object.values(manifest.peerDependenciesMeta).every(p=>p.optional));
  report.artifact = { file: relative(output, tarball).replaceAll('\\', '/'), sha256: digest(await readFile(tarball)), name: manifest.name };
  const consumer = await mkdtemp(resolve(output, 'consumer-'));
  await write(consumer, 'package.json', JSON.stringify({ private: true, type: 'module', dependencies: { '@vxturestudio/ai-framework': 'file:' + tarball.replaceAll('\\', '/') } }));
  await write(consumer, '.npmrc', 'registry=https://registry.npmjs.org/\nauto-install-peers=false\n');
  pnpm(['install', '--offline', '--ignore-workspace', '--ignore-scripts', '--lockfile=false'], consumer);
  for (const name of ['react', '@vxture/design-system', '@vxturestudio/app-framework']) await assert.rejects(access(resolve(consumer, 'node_modules', name)));
  const entry = resolve(consumer, 'node_modules/@vxturestudio/ai-framework/dist/contracts/index.js');
  const testFile = resolve(root, 'tests/ai-contracts.test.mjs');
  const result = run(process.execPath, ['--test', '--test-reporter=tap', testFile], root, 0, { AI_CONTRACT_ENTRY: pathToFileURL(entry).href });
  assert.match(result.stdout, /# tests 25\b/); assert.match(result.stdout, /# fail 0\b/); report.nodeTests = 25;
  await write(consumer, 'types.ts', `import {parseScope,createDraft,prepareSubmission,type AiScope,type SubmitCommand} from '@vxturestudio/ai-framework/contracts';
const scope:AiScope=parseScope({productId:'p',deploymentId:'d',plane:'workforce',key:'opaque',generation:1});
const draft=createDraft(scope);const command:SubmitCommand=prepareSubmission(draft,'i').command;void command;
// @ts-expect-error scopes have no authority-bearing workspace selector
scope.workspaceId='other';
// @ts-expect-error no server implementation is exposed from the browser package
import '@vxturestudio/ai-framework/server';
`);
  // Use an explicit empty types file to avoid resolving the workspace's React ambient types.
  await write(consumer, 'no-types.d.ts', 'export {};\n');
  run(process.execPath, [resolve(root, 'node_modules/typescript/bin/tsc'), '--noEmit', '--strict', '--noUncheckedSideEffectImports', '--module', 'NodeNext', '--moduleResolution', 'NodeNext', '--target', 'ES2022', '--types', './no-types.d.ts', 'types.ts'], consumer);
  report.types = true;
  const bundled = await build({ stdin: { contents: 'export * from "@vxturestudio/ai-framework/contracts";', resolveDir: consumer }, bundle: true, platform: 'browser', format: 'iife', globalName: 'AiContracts', write: false, metafile: true });
  assert.ok(Object.keys(bundled.metafile.inputs).every(file => !/node:|react|design-system|app-framework/.test(file)));
  const code = bundled.outputFiles[0].text; await writeFile(resolve(output, 'contracts-browser.js'), code);
  report.bundle = { file: 'contracts-browser.js', sha256: digest(code), inputs: Object.keys(bundled.metafile.inputs) };
  browser = await chromium.launch({ headless: true }); report.browser = browser.version();
  const page = await browser.newPage(), errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message)); page.on('request', req => requests.push(req.url()));
  await page.setContent('<!doctype html><title>AF02 pure contract execution</title>'); await page.addScriptTag({ content: code });
  report.browserCases = await page.evaluate(() => {
    const ai = globalThis.AiContracts, cases = [], check = (value, name) => { if (!value) throw Error(name); cases.push(name); };
    const scope = ai.parseScope({ productId: 'p', deploymentId: 'd', plane: 'workforce', key: 'opaque', generation: 1 });
    const snapshot = { schemaVersion: 1, scope, conversationId: 'c', runId: 'r', revision: 1, status: 'queued', lastSeq: 0, cursor: null, modelCompleted: false, cancellation: 'none', confirmation: null, messages: [], artifacts: [] };
    const event = (seq, type, payload) => ({ schemaVersion: 1, scope, conversationId: 'c', runId: 'r', eventId: 'e' + seq, seq, revision: seq + 1, cursor: 'c' + seq, occurredAt: 1000 + seq, type, payload });
    let p = ai.applyEvent(ai.createRunProjection(snapshot), event(1, 'run.status', { status: 'running' })).projection;
    const e = event(2, 'model.completed', {}); p = ai.applyEvent(p, e).projection;
    check(p.snapshot.status === 'running' && p.snapshot.modelCompleted, 'model-completion-not-success');
    check(ai.applyEvent(p, e).disposition === 'duplicate', 'duplicate-is-idempotent');
    check(ai.applyEvent(p, event(4, 'run.status', { status: 'succeeded' })).disposition === 'recovery-required', 'gap-requires-recovery');
    check(ai.disconnectRun(p).snapshot.cancellation === 'none', 'disconnect-does-not-cancel');
    check(ai.applyEvent(p, { ...event(3, 'run.status', { status: 'succeeded' }), scope: { ...scope, generation: 2 } }).disposition === 'scope-mismatch', 'late-scope-event-rejected');
    const pending = ai.prepareSubmission(ai.editDraft(ai.createDraft(scope), 'question'), 'i').draft;
    const unknown = ai.settleSubmission(pending, { schemaVersion: 1, scope, intentId: 'i', draftVersion: pending.version, outcome: 'unknown' });
    let blocked = false; try { ai.prepareSubmission(unknown, 'retry'); } catch { blocked = true; }
    check(blocked, 'unknown-submit-no-retry');
    check(ai.enterDraftScope(unknown, { ...scope, key: 'different' }).text === '', 'scope-change-clears-draft');
    return cases;
  });
  assert.deepEqual(errors, []); assert.deepEqual(requests, []);
  const mutations = [
    ['model-completion-is-not-run-success', 'run.js', 'modelCompleted: true', 'modelCompleted: true, status: "succeeded"'],
    ['gap-rejection', 'run.js', 'event.seq !== s.lastSeq + 1', 'false'],
    ['scope-generation-isolation', 'model.js', 'a.generation === b.generation', 'true'],
    ['confirmation-expiry', 'run.js', 'now >= c.expiresAt', 'false'],
    ['unknown-submission-block', 'draft.js', '!["draft", "failed"].includes(draft.status)', '!["draft", "failed", "outcome-unknown"].includes(draft.status)'],
    ['terminal-resurrection', 'run.js', 'succeeded: []', 'succeeded: ["running"]'],
  ];
  for (const [name, file, before, after] of mutations) {
    const directory = await mkdtemp(resolve(output, 'mutation-')); await cp(resolve(root, 'packages/ai-framework/dist/contracts'), directory, { recursive: true });
    await write(directory, 'package.json', '{"type":"module"}');
    const source = await readFile(resolve(directory, file), 'utf8'); assert.equal(source.split(before).length, 2, 'Mutation target must be unique: ' + name);
    await writeFile(resolve(directory, file), source.replace(before, after));
    const result = run(process.execPath, ['--test', '--test-reporter=tap', testFile], root, 1, { AI_CONTRACT_ENTRY: pathToFileURL(resolve(directory, 'index.js')).href });
    assert.match(result.stdout, /not ok /); assert.doesNotMatch(result.stdout + result.stderr, /ERR_MODULE_NOT_FOUND|SyntaxError/);
    report.negativeControls.push(name);
  }
  report.passed = true;
} finally {
  await browser?.close(); await writeFile(resolve(output, 'report.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log('AF02 actual packed contracts, no-React/types, browser and six source mutations passed.');
