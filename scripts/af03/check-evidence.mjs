import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { root, hash, normalize, readPlan, candidateDigest } from './stage.mjs';

export async function checkCandidateEvidence(report, read = file => readFile(resolve(root, 'output/af03-candidate', file))) {
  const plan = await readPlan();
  assert.equal(report.passed, true); assert.equal(report.types, true);
  assert.equal(report.dsCommit, plan.dsCommit);
  assert.equal(report.inputDigest, await candidateDigest());
  assert.equal(report.planSha256, hash(await readFile(resolve(root, 'scripts/af03/migration.json'))));
  assert.equal(report.runnerSha256, hash(await readFile(resolve(root, 'scripts/af03/test-candidate.mjs'))));
  for (const file of plan.files) assert.equal(hash(normalize(await readFile(resolve(root, file.path), 'utf8'))), file.sourceSha256);
  assert.equal(report.cases.length, 58);
  const combinations = new Set(report.cases.filter(c => c.plane).map(c => [c.plane,c.width,c.density,c.font].join(':')));
  assert.equal(combinations.size, 54);
  for (const row of report.cases.filter(c => c.plane)) {
    const m = row.metrics;
    assert.equal(m.launcher,32); assert.equal(m.glyph,24); assert.equal(m.ai,32); assert.equal(m.aiImage,32);
    assert.equal(m.gap,'4px'); assert.equal(m.headerGap,'16px'); assert.equal(m.safeInset,'80px');
    assert.equal(m.overflow,false); assert.equal(m.underline,'none'); assert.equal(m.cookies,''); assert.equal(m.ready,false);
  }
  assert.deepEqual(report.cases.filter(c => c.interaction).map(c => c.interaction), [
    'assistant-callback-both-planes','search-ime-escape-focus-scope-late-result',
    'four-header-modes-two-widths-preserved-draft',
    'brand-truncate-real-lines-viewport-bottom-short-page',
  ]);
  for (const plane of ['customer','workforce']) for (const width of [1440,768,390]) for (const density of ['compact','default','comfortable']) for (const font of ['small','default','large']) assert.ok(combinations.has([plane,width,density,font].join(':')));
  assert.deepEqual(report.negativeControls, ['bad-action-gap-rejected']);
  assert.equal(report.screenshots.length, 6);
  for (const screenshot of report.screenshots) {
    assert.match(screenshot.file, /^(customer|workforce)-(1440|768|390)\.png$/);
    assert.equal(hash(await read(screenshot.file)), screenshot.sha256);
  }
  assert.equal(hash(await read('consumer.js')), report.jsSha256);
  assert.equal(hash(await read('consumer.css')), report.cssSha256);
  assert.ok(Date.now()-Date.parse(report.checkedAt) < 24*60*60*1000);
}
if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const report = JSON.parse(await readFile(resolve(root, 'output/af03-candidate/report.json'), 'utf8'));
  await checkCandidateEvidence(report);
  for (const mutate of [r => {r.passed=false;},r=>{r.dsCommit='0'.repeat(40);},r=>{r.cases.pop();},r=>{r.screenshots[0].sha256='0'.repeat(64);},r=>{r.jsSha256='0'.repeat(64);},r=>{r.runnerSha256='0'.repeat(64);}]) {
    const bad = structuredClone(report); mutate(bad); await assert.rejects(() => checkCandidateEvidence(bad));
  }
  console.log('AF03 candidate evidence and six tampering controls passed (source candidate only).');
}
