import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { assertContractLedger, assertSourceFreshness, ledgerPath } from '../scripts/check-contract-ledger.mjs';

const ledger = JSON.parse(await readFile(ledgerPath, 'utf8'));
test('partial inventory is valid without claiming implementation acceptance', () => assertContractLedger(ledger));
const cases = [
  ['missing authorization', value => { value.interfaces[0].scopeChecks = []; }],
  ['missing identity', value => { delete value.interfaces[0].identity; }],
  ['missing source', value => { value.interfaces[0].sources = ['unknown']; }],
  ['missing evidence state', value => { delete value.interfaces[0].verification; }],
  ['invented live acceptance', value => { value.interfaces[0].verification.live = 'passed'; }],
  ['premature extraction', value => { value.interfaces[0].readiness = 'ready'; }],
  ['duplicate row', value => { value.interfaces.push(value.interfaces[0]); }],
  ['removed baseline capability', value => { value.interfaces.splice(0, 1); }],
  ['wrong plane', value => { value.interfaces[0].plane = 'workforce'; }],
  ['missing audit', value => { delete value.interfaces[0].audit; }],
  ['missing transport uncertainty', value => { delete value.interfaces[0].transport; }],
  ['unknown authoritative doc', value => { value.interfaces.at(-1).documentReferences = ['https://example.com']; }],
  ['source traversal', value => { Object.values(value.sourceSnapshots)[0].path = '../secret'; }],
  ['invalid source digest', value => { Object.values(value.sourceSnapshots)[0].sha256 = 'unknown'; }],
];
for (const [name, change] of cases) test(name, () => {
  const copy = structuredClone(ledger);
  change(copy);
  assert.throws(() => assertContractLedger(copy));
});

test('freshness checks actual source bytes and fails when a referenced file changes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'framework-ledger-'));
  try {
    const copy = structuredClone(ledger);
    const content = 'fixture source bytes\n';
    for (const snapshot of Object.values(copy.sourceSnapshots)) {
      const file = join(root, snapshot.path);
      await mkdir(join(file, '..'), { recursive: true });
      await writeFile(file, content);
      snapshot.sha256 = createHash('sha256').update(content).digest('hex');
    }
    await assertSourceFreshness(copy, { vxtpl: root, karda: root });
    await writeFile(join(root, Object.values(copy.sourceSnapshots)[0].path), 'changed');
    await assert.rejects(assertSourceFreshness(copy, { vxtpl: root, karda: root }), /Stale source snapshot/);
    await assert.rejects(assertSourceFreshness(copy, {}), /Missing root/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
