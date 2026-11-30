import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

export function assertContextPin(pin) {
  assert.equal(pin.schemaVersion, 1);
  assert.equal(pin.status, 'source-reviewed-production-unverified');
  assert.equal(pin.productionVerified, false);
  assert.equal(pin.platform.repository, 'vxture-platform/vxture-platform');
  assert.match(pin.platform.commit, /^[a-f0-9]{40}$/);
  assert.match(pin.platform.sha256Lf, /^[a-f0-9]{64}$/);
  assert.equal(pin.platform.path, 'bff/auth-bff/src/routers/product-operations.router.ts');
  assert.equal(pin.path, '/oidc/operations/context');
  assert.equal(pin.rejectedProposalPath, '/oidc/operations/cost-context');
  assert.equal(pin.method, 'POST');
  assert.deepEqual(pin.responseKeys, ['product_id', 'environment', 'cost_subject_id',
    'enabled', 'ready', 'execution_available', 'quotas', 'resource_availability']);
}

// This checks an exact reviewed source reference, not a deployed HTTP contract.
export function assertContextReference(pin, server, client) {
  assertContextPin(pin);
  const digest = createHash('sha256').update(server.replace(/\r\n/g, '\n')).digest('hex');
  assert.equal(digest, pin.platform.sha256Lf, 'Platform source differs from the reviewed commit; re-review before updating pin');
  assert.ok(server.includes('@Controller("oidc/operations")') && server.includes('@Post("context")'), 'Pinned platform context route missing');
  assert.ok(!server.includes('@Post("cost-context")'), 'Unexpected target route requires review');
  assert.ok(client.includes("this.request('" + pin.path + "'"), 'Client must call the pinned source route');
  for (const field of pin.responseKeys) {
    assert.ok(server.includes(field), `Platform response field absent: ${field}`);
    assert.ok(client.includes(field), `Client response field absent: ${field}`);
  }
}
