import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertVersionsAbsent } from '../scripts/release/registry.mjs';
const items = [{ name: '@fixture/a', version: '1.0.0-rc.0' }, { name: '@fixture/b', version: '1.0.0-rc.0' }];
test('every registry version must explicitly return E404 before publication', () => {
  let reads = 0;
  assertVersionsAbsent(items, () => { reads++; throw { stdout: JSON.stringify({ error: { code: 'E404' } }) }; });
  assert.equal(reads, 2);
});
for (const code of ['E401', 'E403', 'ECONNRESET', 'unknown']) test('registry error ' + code + ' is not absence', () => assert.throws(() => assertVersionsAbsent(items, () => { throw { stdout: JSON.stringify({ error: { code } }) }; })));
test('existing version rejects the set even when another version is missing', () => {
  assert.throws(() => assertVersionsAbsent(items, name => { if (name.endsWith('/a')) throw { stdout: '{"error":{"code":"E404"}}' }; return '"1.0.0-rc.0"'; }), /already exists/);
});
