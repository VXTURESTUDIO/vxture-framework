import assert from 'node:assert/strict';
export function assertPackageSafety(name, source) {
  assert.ok(!/process\.env|clientSecret|PF01_SECRET_CANARY|PRIVATE_CANARY|fixture-subject-token|fixture-refresh|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{20,}/.test(source), 'Sensitive source leaked into package');
  if (name === '@vxturestudio/product-framework') {
    assert.ok(!/refreshToken|accessToken|idToken|subjectToken|node:|ioredis|\.\.\/.*framework-server/.test(source), 'Server credential mechanism leaked into frontend package');
  }
}
