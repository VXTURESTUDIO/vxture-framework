import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { getConsumer } from '../pf01/helpers.mjs';
import { redisImage } from './integration-fixture.mjs';
export const integrationCases = ['pkce-code-nonce-signed-jwt-opaque-cookie', 'replay-browser-binding-duplicate-state-rejection',
  'display-allowlist-userinfo-subject-fallback', 'two-product-credential-cookie-storage-isolation', 'verified-obo-c2-ui-data-seat-independent-no-seat-cache',
  'actual-redis-cross-runtime-refresh-lease-rotation', 'actual-two-node-process-refresh-contention', 'revocation-during-inflight-refresh-no-resurrection',
  'jwks-kid-rotation', 'temporary-missing-jwks-key-unavailable-not-anonymous', 'wrong-issuer-audience-exp-nonce-subject-algorithm-rejected', 'backchannel-replay-revocation-barrier-sse-no-resurrection',
  'logout-token-validation-and-cross-product-rejection', 'logout-origin-check-local-delete-before-cookie-clear', 'upstream-failure-redaction-no-false-signin', 'return-path-validation',
  'customer-central-revocation-on-read-and-before-callback-persistence'];
export const browserCases = ['top-level-pkce-login', 'http-only-cookie-no-token-storage', 'session-display', 'same-origin-access', 'scope-draft',
  'two-tab-revocation-sse', 'new-login-cleared-draft', 'second-product-isolation', 'top-level-post-logout-product-isolation', 'event-query-denial'];
export function assertEvidence(integration, browser, packed, sources, now = Date.now()) {
  for (const report of [integration, browser]) {
    assert.equal(report.schemaVersion, 1); assert.equal(report.packed, true);
    assert.equal(report.inputDigest, packed.inputDigest); assert.equal(report.buildDigest, packed.buildDigest);
    const age = now - Date.parse(report.checkedAt); assert.ok(age >= -300000 && age <= 86400000);
  }
  assert.equal(integration.scope, 'Actual signed mock-IdP HTTP plus actual Redis; not live platform acceptance or vxtpl deployment');
  assert.equal(browser.scope, 'Functional browser fixture, signed mock IdP and real Redis; not vxtpl visual parity or live platform acceptance');
  assert.equal(integration.image, redisImage); assert.match(integration.redisVersion, /^7\./);
  assert.deepEqual(integration.sources, sources);
  assert.deepEqual(integration.artifacts, packed.artifacts.map(({ name, sha256 }) => ({ name, sha256 })));
  assert.deepEqual(integration.passed, integrationCases); assert.deepEqual(browser.passed, browserCases);
  assert.match(browser.browser, /^\d+\.\d+\.\d+\.\d+$/);
}
const packed = await getConsumer();
const integration = JSON.parse(await readFile(new URL('../../output/pf03/packed-integration.json', import.meta.url), 'utf8'));
const browser = JSON.parse(await readFile(new URL('../../output/pf03/browser.json', import.meta.url), 'utf8'));
const sources = [];
for (const path of ['customer-app.ts', 'oidc.ts', 'rp-store.ts', 'customer.ts', 'commercial-cache.ts']) {
  const source = await readFile(new URL('../../packages/framework-server/src/' + path, import.meta.url), 'utf8');
  sources.push({ path, sha256: createHash('sha256').update(source.replaceAll('\r\n', '\n')).digest('hex') });
}
assertEvidence(integration, browser, packed, sources);
for (const mutate of [
  r => { r.packed = false; }, r => { r.passed.pop(); }, r => { r.sources[0].sha256 = '0'.repeat(64); },
  r => { r.scope = 'live accepted'; }, r => { r.checkedAt = '2000-01-01'; }, r => { r.inputDigest = 'stale'; },
]) {
  const changed = structuredClone(integration); mutate(changed);
  assert.throws(() => assertEvidence(changed, browser, packed, sources));
}
console.log('PF03 packed evidence/source freshness and six tamper rejection controls passed.');
