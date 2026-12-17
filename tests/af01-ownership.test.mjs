import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { root, ledgerFile, figmaFile, installedSources, assertOwnership, inspect } from '../scripts/af01/ownership.mjs';
import { resolve } from 'node:path';
const ledger = JSON.parse(await readFile(resolve(root, ledgerFile), 'utf8'));
const figma = JSON.parse(await readFile(resolve(root, figmaFile), 'utf8'));
const installed = await installedSources();
test('exact installed DS sources and complete ownership/compatibility evidence pass', async () => {
  assert.deepEqual(await assertOwnership(ledger, figma, installed), { sources: 17, patterns: 18, gaps: 12 });
});
for (const [name, mutate] of [
  ['source drift invalidates review', l => l.sources[0].sha256 = '0'.repeat(64)],
  ['observed effects cannot be deleted', l => l.sources.find(s => s.observed.calls.length).observed.calls = []],
  ['visual owner cannot silently move into App', l => l.patterns[0].owner = 'app'],
  ['missing pattern cannot pass as full inventory', l => l.patterns.pop()],
  ['missing compatibility plan fails', l => l.patterns[0].compatibility = ''],
  ['missing migration item fails', l => l.gaps.pop()],
  ['unimplemented migration cannot be relabeled accepted', l => l.gaps[0].status = 'complete'],
  ['fabricated source finding fails', l => l.gaps[0].anchors = ['not-an-existing-source-contract']],
  ['fabricated Figma node fails', l => l.gaps.find(g => g.figmaNodes).figmaNodes = ['fake:0']],
  ['package upgrade requires re-audit', l => l.versions['@vxture/design-system'] = '99.0.0'],
]) test(name, async () => {
  const changed = structuredClone(ledger); mutate(changed);
  await assert.rejects(assertOwnership(changed, figma, installed));
});
test('changing the Figma snapshot invalidates linked audit evidence', async () => {
  const changed = structuredClone(figma); changed.files.pop();
  await assert.rejects(assertOwnership(ledger, changed, installed));
});
test('effect inventory ignores comments and strings while recording actual calls', () => {
  const result = inspect('// localStorage.setItem("x", "y");\nconst example="fetch(url)";\nwindow.addEventListener("storage", listener);\nfetch(url);');
  assert.deepEqual(result.calls, [{ name: 'window.addEventListener', line: 3 }, { name: 'fetch', line: 4 }]);
});
