import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFrameworkRuntime } from '../packages/framework-server/dist/index.js';

const config = { productCode: 'fixturea', issuer: 'https://accounts.example', clientId: 'fixture-a',
  plane: 'customer', environment: 'stable', configGeneration: 1 };
const customer = { plane: 'customer', subject: 'same-person', organizationId: 'same-org', workspaceId: 'same-workspace' };
test('two products x two planes x two channels have separate instance state', () => {
  const keys = new Set();
  for (const productCode of ['fixturea', 'fixtureb']) for (const plane of ['customer', 'workforce']) for (const environment of ['stable', 'beta']) {
    const runtime = createFrameworkRuntime({ ...config, productCode, plane, environment });
    const scope = plane === 'customer' ? customer : { plane, subject: 'same-person' };
    const key = runtime.displayScope(scope);
    assert.equal(runtime.displayScope(scope), key);
    assert.match(key, /^[a-f0-9]{64}$/);
    assert.ok(!keys.has(key));
    keys.add(key);
    assert.throws(() => runtime.displayScope(plane === 'customer' ? { plane: 'workforce', subject: 'same-person' } : customer));
    runtime.dispose();
    assert.throws(() => runtime.displayScope(scope), /disposed/);
  }
  assert.equal(keys.size, 8);
});
test('identical runtime configuration does not create a shared process singleton', () => {
  const a = createFrameworkRuntime(config), b = createFrameworkRuntime(config);
  assert.notEqual(a.instanceId, b.instanceId);
  assert.notEqual(a.displayScope(customer), b.displayScope(customer));
  a.dispose();
  assert.match(b.displayScope(customer), /^[a-f0-9]{64}$/);
});
test('caller mutation cannot alter runtime identity and context dimensions do not collapse', () => {
  const input = { ...config }, runtime = createFrameworkRuntime(input);
  input.clientId = 'other-client';
  assert.equal(runtime.identity.clientId, config.clientId);
  assert.ok(Object.isFrozen(runtime.identity));
  const keys = new Set([runtime.displayScope(customer), ...['subject', 'organizationId', 'workspaceId'].map(field =>
    runtime.displayScope({ ...customer, [field]: 'different' }))]);
  assert.equal(keys.size, 4);
  assert.throws(() => runtime.displayScope({ ...customer, workspaceId: null }));
});
test('unknown credential config, nonnumeric generation and unsafe issuer fail closed', () => {
  for (const value of [{ ...config, clientSecret: 'fixture-secret' }, { ...config, configGeneration: 0 },
    { ...config, issuer: 'http://external.example' }, { ...config, issuer: 'https://user:fixture-secret@accounts.example' },
    { ...config, issuer: 'fixture-secret' }, { ...config, productCode: undefined }]) {
    assert.throws(() => createFrameworkRuntime(value), error => !error.message.includes('fixture-secret'));
  }
});
