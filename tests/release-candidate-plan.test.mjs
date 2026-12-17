import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { candidateEdits } from '../scripts/release/candidate-plan.mjs';
const plan = JSON.parse(await readFile('release-candidate.json', 'utf8'));
const sources = await Promise.all(['framework', 'framework-server'].map(name => readFile('packages/' + name + '/package.json', 'utf8').then(JSON.parse)));
test('candidate proposal pins App pair and DS without mutating reviewed source publication state', () => {
  const before = JSON.stringify(sources), edits = candidateEdits(plan, sources);
  assert.equal(edits.length, 2); assert.equal(edits[0].target.peerDependencies['@vxture/design-system'], '18.0.0-rc.0');
  assert.equal(edits[1].target.dependencies['@vxturestudio/app-framework'], 'workspace:*'); assert.equal(JSON.stringify(sources), before);
});
for (const [name, change] of [
  ['stable alias', p => { p.channel = 'stable'; }], ['fake approved plan', p => { p.published = true; }],
  ['floating DS', p => { p.designSystem = '^18.0.0'; }], ['incomplete pair', p => { delete p.packages['@vxturestudio/app-framework-server']; }],
  ['mismatched pair', p => { p.packages['@vxturestudio/app-framework-server'] = '1.0.0-rc.1'; }],
]) test('candidate proposal rejects ' + name, () => { const copy = structuredClone(plan); change(copy); assert.throws(() => candidateEdits(copy, sources)); });

test('prepared source must match the exact proposed versions and pack settings', () => {
  const prepared = { ...plan, status: 'source-prepared' };
  const manifests = candidateEdits({ ...plan, status: 'proposed-not-applied' }, sources).map(edit => edit.target);
  candidateEdits(prepared, manifests);
  assert.throws(() => candidateEdits(prepared, [{ ...manifests[0], version: '1.0.0-rc.1' }, manifests[1]]), /source version/);
  assert.throws(() => candidateEdits(prepared, [manifests[0], { ...manifests[1], private: true }]), /packable/);
});
