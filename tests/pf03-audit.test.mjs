import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { assertPF03Audit } from '../scripts/pf03/audit-contract.mjs';

const report = JSON.parse(await readFile(new URL('../docs/60-operations/61-pf03-source-audit.json', import.meta.url), 'utf8'));
test('PF03 offline source review evidence is internally consistent', () => assertPF03Audit(report));
for (const [label, mutate] of [
  ['live acceptance invented', r => { r.live = 'passed'; }],
  ['extraction readiness invented', r => { r.extractionReady = true; }],
  ['missing probe', r => { r.probeResults.pop(); }],
  ['finding silently passed', r => { r.probeResults[0].boundaryPassed = true; }],
  ['dropped blocker', r => { r.blockers.shift(); }],
  ['PF06 conflated with PF03', r => { r.probeResults[6].blocksPF03 = true; }],
  ['source confused with deployment', r => { r.sources[0].evidence = 'deployed'; }],
  ['skipped regressions', r => { r.regressions.skipped = 1; }],
]) test('PF03 rejects ' + label, () => {
  const changed = structuredClone(report); mutate(changed);
  assert.throws(() => assertPF03Audit(changed));
});
test('PF03 archived report matches the committed probe and runner', async () => {
  for (const [path, key] of [['scripts/pf03/source-probe.mjs', 'harnessSha256'], ['scripts/verify-pf03-audit.mjs', 'runnerSha256']]) {
    const source = await readFile(new URL('../' + path, import.meta.url), 'utf8');
    const digest = createHash('sha256').update(source.replaceAll('\r\n', '\n')).digest('hex');
    assert.equal(digest, report[key]);
  }
});
