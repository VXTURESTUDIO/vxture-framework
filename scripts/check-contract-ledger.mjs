import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve, relative, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';

export const ledgerPath = 'docs/30-design/21-interface-ledger.json';
const text = (value, label) => assert.ok(typeof value === 'string' && value.trim(), label);
const list = (value, label, nonempty = true) => {
  assert.ok(Array.isArray(value) && (!nonempty || value.length), label);
  value.forEach(item => text(item, label));
};

// Manifest integrity is deliberately distinct from API or runtime acceptance.
export function assertContractLedger(ledger) {
  assert.equal(ledger.schemaVersion, 1);
  assert.equal(ledger.phase, 'PF00');
  assert.equal(ledger.notImplementation, true);
  assert.equal(ledger.status, 'partial-verified-contract-inventory');
  assert.equal(ledger.inventoryKind, 'capability-groups-not-complete-wire-schemas');
  assert.match(ledger.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(Array.isArray(ledger.referenceDocuments) && ledger.referenceDocuments.length);
  const documents = new Set();
  for (const doc of ledger.referenceDocuments) {
    assert.equal(new URL(doc.url).protocol, 'https:');
    assert.ok(!documents.has(doc.url), 'Duplicate reference');
    documents.add(doc.url);
    for (const field of ['title', 'read', 'note']) text(doc[field], `Document ${field}`);
  }
  assert.ok(ledger.sourceSnapshots && Object.keys(ledger.sourceSnapshots).length);
  for (const snapshot of Object.values(ledger.sourceSnapshots)) {
    assert.ok(['vxtpl', 'karda'].includes(snapshot.repository), 'Unknown source repository');
    text(snapshot.path, 'Source path');
    assert.ok(!isAbsolute(snapshot.path) && !snapshot.path.includes('\\') &&
      !snapshot.path.split('/').includes('..') && !snapshot.path.includes(':'), 'Unsafe source path');
    assert.match(snapshot.sha256, /^[a-f0-9]{64}$/);
    assert.match(snapshot.head, /^[a-f0-9]{40}$/);
    assert.equal(snapshot.snapshot, 'working-tree');
  }
  assert.ok(Array.isArray(ledger.interfaces) && ledger.interfaces.length);
  const ids = new Set();
  const planes = new Set();
  for (const row of ledger.interfaces) {
    assert.match(row.id, /^(C|W)\d{2}$/);
    assert.ok(!ids.has(row.id), 'Duplicate interface id');
    ids.add(row.id);
    assert.equal(row.plane, row.id.startsWith('C') ? 'customer' : 'workforce');
    planes.add(row.plane);
    for (const field of ['method', 'path', 'identity', 'request', 'response', 'cache',
      'errors', 'owner', 'audit', 'transport']) text(row[field], `${row.id} missing ${field}`);
    list(row.scopeChecks, `${row.id} authorization scopeChecks`);
    list(row.sources, `${row.id} sources`);
    row.sources.forEach(key => assert.ok(ledger.sourceSnapshots[key], `Unknown source ${key}`));
    list(row.documentReferences, `${row.id} documentReferences`, row.plane === 'workforce');
    row.documentReferences.forEach(url => assert.ok(documents.has(url), 'Unknown document'));
    list(row.openQuestions, `${row.id} openQuestions`, false);
    assert.equal(typeof row.mutating, 'boolean');
    assert.equal(row.schemaStatus, 'partial-source-inventory');
    assert.equal(row.readiness, 'blocked-for-extraction');
    assert.equal(row.verification?.source, 'read');
    assert.ok(['partial', 'targeted-read'].includes(row.verification?.document), 'Document verification');
    assert.equal(row.verification?.live, 'not-run', 'PF00 has no live evidence');
  }
  assert.deepEqual([...planes].sort(), ['customer', 'workforce']);
  assert.deepEqual([...ids].sort(), [
    'C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08', 'C09', 'C10',
    'W01', 'W02', 'W03', 'W04', 'W05', 'W06',
  ], 'PF00 baseline coverage changed; review the inventory and checker together');
}

export async function assertSourceFreshness(ledger, roots) {
  assertContractLedger(ledger);
  for (const [key, snapshot] of Object.entries(ledger.sourceSnapshots)) {
    text(roots[snapshot.repository], `Missing root ${snapshot.repository}`);
    const root = resolve(roots[snapshot.repository]);
    const file = resolve(root, snapshot.path);
    const local = relative(root, file);
    assert.ok(local && !local.startsWith('..') && !isAbsolute(local), 'Source outside root');
    const hash = createHash('sha256').update(await readFile(file)).digest('hex');
    assert.equal(hash, snapshot.sha256, `Stale source snapshot: ${key}`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const ledger = JSON.parse(await readFile(ledgerPath, 'utf8'));
  assertContractLedger(ledger);
  const args = process.argv.slice(2);
  if (args.length) {
    assert.equal(args.length, 3, 'Use --sources <vxtpl-root> <karda-root>');
    assert.equal(args[0], '--sources');
    await assertSourceFreshness(ledger, { vxtpl: args[1], karda: args[2] });
    console.log('Source bytes match the recorded working-tree hashes (not production evidence).');
  }
  console.log('PF00 contract ledger integrity passed (not API/security implementation acceptance).');
}
