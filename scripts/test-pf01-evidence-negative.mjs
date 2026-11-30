import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { root, output, run } from './pf01/helpers.mjs';

const checker = resolve(root, 'scripts/check-pf01-evidence.mjs');
run(process.execPath, [checker]);
const cases = [
  ['browser.json', report => { delete report.bundle; }, /Browser bundle evidence missing/],
  ['next.json', report => { delete report.html; }, /Next HTML evidence missing/],
  ['next.json', report => { delete report.chunks; }, /Next chunks evidence missing/],
  ['next.json', report => { report.negativeControl = 'skipped'; }, /Mandatory negative build control missing/],
  ['browser.json', report => { report.inputDigest = 'stale'; }, /Source\/checker evidence is stale/],
];
for (const [file, change, reason] of cases) {
  const path = resolve(output, file);
  const original = await readFile(path);
  try {
    const report = JSON.parse(original);
    change(report);
    await writeFile(path, JSON.stringify(report));
    const result = run(process.execPath, [checker], root, 1);
    assert.match(result.stderr, reason);
  } finally { await writeFile(path, original); }
}
const report = JSON.parse(await readFile(resolve(output, 'browser.json'), 'utf8'));
const bundle = resolve(output, report.bundle.file);
const original = await readFile(bundle);
try {
  await writeFile(bundle, Buffer.concat([original, Buffer.from('\n// tampered fixture\n')]));
  const result = run(process.execPath, [checker], root, 1);
  assert.match(result.stderr, /Evidence artifact changed or missing/);
} finally { await writeFile(bundle, original); }
run(process.execPath, [checker]);
console.log('Six evidence tampering controls rejected; original evidence restored and rechecked.');
