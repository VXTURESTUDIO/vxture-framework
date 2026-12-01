import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { getConsumer } from '../pf01/helpers.mjs';
const integrationCases = ['independent-workforce-pkce-rp-strict-display', 'customer-owner-cookie-cross-plane-rejection', 'two-products-workforce-storage-credential-isolation',
  'tenant-management-mixed-context-incomplete-claims-rejected', 'live-product-association-no-commercial-or-cached-fallback', 'product-permission-resource-scope-and-minimal-audit',
  'audit-failure-and-cross-origin-mutation-fail-closed', 'association-revision-change-during-permission-check-rejected', 'owner-only-complete-directory-revision-pagination-bounds', 'wrong-product-subject-revision-and-outage-fail-closed',
  'workforce-actual-redis-concurrent-refresh', 'central-revocation-barrier-without-customer-logout', 'staff-backchannel-local-revocation', 'workforce-top-level-local-logout',
  'local-logout-during-permission-check-discards-late-allow'];
const browserCases = ['customer-and-workforce-independent-top-level-login', 'staff-opaque-http-only-cookie-no-browser-token-storage', 'realtime-staff-association-denial',
  'central-revocation-two-staff-tabs-customer-unaffected', 'revocation-clears-only-staff-drafts', 'staff-post-logout-other-product-and-customer-unaffected'];
const packed = await getConsumer();
const integration = JSON.parse(await readFile(new URL('../../output/pf04/packed-integration.json', import.meta.url), 'utf8'));
const browser = JSON.parse(await readFile(new URL('../../output/pf04/browser.json', import.meta.url), 'utf8'));
const sources = [];
for (const path of ['customer-app.ts', 'workforce-authority.ts', 'oidc.ts', 'rp-store.ts', 'customer.ts']) sources.push({ path,
  sha256: createHash('sha256').update((await readFile(new URL('../../packages/framework-server/src/' + path, import.meta.url), 'utf8')).replaceAll('\r\n', '\n')).digest('hex') });
function check(i, b) {
  for (const report of [i, b]) { assert.equal(report.schemaVersion, 1); assert.equal(report.packed, true); assert.equal(report.inputDigest, packed.inputDigest); assert.equal(report.buildDigest, packed.buildDigest);
    const age = Date.now() - Date.parse(report.checkedAt); assert.ok(age >= -300000 && age <= 86400000); }
  assert.deepEqual(i.sources, sources); assert.deepEqual(i.passed, integrationCases); assert.deepEqual(b.passed, browserCases);
  assert.equal(i.scope, 'Workforce signed mock authority plus actual Redis; not live platform acceptance');
  assert.equal(b.scope, 'Workforce functional Chromium fixture; not live authority or product visual acceptance');
  assert.match(b.browser, /^\d+\.\d+\.\d+\.\d+$/);
}
check(integration, browser);
for (const mutate of [r => { r.packed = false; }, r => { r.passed.pop(); }, r => { r.sources[0].sha256 = 'bad'; }, r => { r.scope = 'live verified'; }, r => { r.checkedAt = '2000-01-01'; }, r => { r.buildDigest = 'stale'; }]) {
  const changed = structuredClone(integration); mutate(changed); assert.throws(() => check(changed, browser));
}
console.log('PF04 packed evidence source/build binding, coverage and six tamper rejection controls passed.');
