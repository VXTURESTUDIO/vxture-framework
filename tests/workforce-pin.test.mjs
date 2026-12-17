import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const pin = JSON.parse(await readFile(new URL('../docs/30-design/83-pf04-source-pin.json', import.meta.url), 'utf8'));
test('workforce contract pin is source-only and never claims deployment or write authority', () => {
  assert.equal(pin.live, 'not-run'); assert.equal(pin.schemaVersion, 1); assert.equal(pin.sources.length, 9);
  for (const source of pin.sources) { assert.equal(source.evidence, 'source-only-not-deployment'); assert.match(source.head, /^[a-f0-9]{40}$/); assert.match(source.lfSha256, /^[a-f0-9]{64}$/); }
  assert.deepEqual(pin.contracts.map(c => c.path), ['/oidc/session/status', '/oidc/operations/access', '/oidc/operations/members']);
  assert.ok(pin.contracts.every(c => c.method === 'POST' && c.cache === 'no-store'));
  assert.equal(pin.writes, 'PF07; no platform mutator exposed');
});
