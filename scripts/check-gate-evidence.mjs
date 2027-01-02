import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { getConsumer, output, digest } from './pf01/helpers.mjs';
import { CUSTOMER_GATE_STATES, WORKFORCE_GATE_STATES } from '../packages/framework/dist/gates/index.js';

const packed = await getConsumer();
const report = JSON.parse(await readFile(resolve(output, 'gates.json'), 'utf8'));
assert.equal(report.passed, true, 'Gate browser verification did not pass');
assert.equal(report.inputDigest, packed.inputDigest, 'Gate input evidence is stale');
assert.equal(report.buildDigest, packed.buildDigest, 'Gate build evidence is stale');
const expectedCases = [1579, 768, 360].flatMap(width =>
  ['en-US', 'zh-CN'].flatMap(locale => [
    ...CUSTOMER_GATE_STATES.map(state => `${width}:customer:${locale}:${state}`),
    ...WORKFORCE_GATE_STATES.map(state => `${width}:workforce:${locale}:${state}`),
  ]),
);
assert.deepEqual(report.cases.map(c => `${c.viewportWidth}:${c.plane}:${c.locale}:${c.state}`).sort(), expectedCases.sort());
for (const gateCase of report.cases) {
  assert.ok(gateCase.width > 0 && Array.isArray(gateCase.buttons), 'Visible gate card geometry was not verified');
  if (gateCase.state === 'checking') assert.equal(gateCase.buttons.length, 0, 'Checking must not offer an authorization action');
}
assert.equal(report.preferences.length, 27);
assert.deepEqual(report.recoveryWidths, [1579, 768, 360]);
assert.equal(new Set(report.negativeControls).size, 9);
assert.equal(report.screenshots.length, 3);
for (const width of [1579, 768, 360]) {
  const shot = report.screenshots.find(s => s.file === `gates/gate-${width}.png`);
  assert.ok(shot, 'Required gate screenshot missing');
  assert.equal(digest(await readFile(resolve(output, shot.file))), shot.sha256, 'Gate screenshot changed');
}
console.log('Gate source/build binding, state coverage, recovery, negative controls and screenshot hashes passed.');
