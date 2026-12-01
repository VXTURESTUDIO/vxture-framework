import test from 'node:test';
import assert from 'node:assert/strict';
import { assertPackageSafety } from '../scripts/pf03/package-policy.mjs';
test('server port field declarations are allowed, actual fixtures/credentials/env reads are rejected', () => {
  const server = '@vxturestudio/product-framework-server';
  assertPackageSafety(server, 'readonly refreshToken: string | null;');
  for (const value of ['process.env', 'clientSecret', 'PF01_SECRET_CANARY', 'PRIVATE_CANARY', 'fixture-refresh',
    'fixture-subject-token', '-----BEGIN PRIVATE KEY-----', 'ghp_' + 'a'.repeat(30)]) {
    assert.throws(() => assertPackageSafety(server, value));
  }
});
test('frontend tarball cannot carry server token fields or Node imports', () => {
  for (const value of ['refreshToken', 'accessToken', 'idToken', 'subjectToken', 'node:crypto']) {
    assert.throws(() => assertPackageSafety('@vxturestudio/product-framework', value));
  }
});
