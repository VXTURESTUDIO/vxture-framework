import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CUSTOMER_GATE_STATES, WORKFORCE_GATE_STATES, resolveGate, safeGateHref, gateIdentity } from '../packages/framework/dist/gates/index.js';

test('all 18 customer states and separate staff states resolve in both locales', () => {
  assert.equal(CUSTOMER_GATE_STATES.length, 18);
  for (const [plane, states] of [['customer', CUSTOMER_GATE_STATES], ['workforce', WORKFORCE_GATE_STATES]]) {
    for (const state of states) for (const locale of ['zh-CN', 'en-US']) {
      const model = resolveGate({ plane, state }, locale);
      assert.ok(model.title && model.hint && Object.isFrozen(model));
      assert.ok(model.actions.length <= 2);
      assert.equal(model.actions.length === 0, state === 'checking');
    }
  }
});
test('staff never inherits customer subscriptions, seats or workspace requirements', () => {
  for (const state of ['workspace', 'seat-required', 'subscription', 'renew', 'subscription-member', 'renew-member']) {
    assert.throws(() => resolveGate({ plane: 'workforce', state }, 'en-US'));
  }
  assert.doesNotMatch(resolveGate({ plane: 'workforce', state: 'changed' }, 'en-US').hint, /workspace/i);
  assert.equal(resolveGate({ plane: 'workforce', state: 'signin' }, 'en-US').actions[0].href, '/operations/auth/login');
});
test('members get no billing actions, and unconfigured destinations reverify at host gate', () => {
  for (const state of ['subscription-member', 'renew-member', 'seat-required']) assert.deepEqual(resolveGate({ plane: 'customer', state }, 'en-US').actions.map(a => a.key), ['recheck']);
  assert.equal(resolveGate({ plane: 'customer', state: 'subscription' }, 'en-US').actions[0].href, '/gate');
  const model = resolveGate({ plane: 'customer', state: 'recover' }, 'en-US', { signin: '/host/login' });
  assert.equal(model.actions[0].href, '/host/login');
  assert.equal(model.actions[0].newTab, true);
});
test('gate destinations reject executable, credentialed and ambiguous URLs', () => {
  for (const value of ['javascript:alert(1)', '//evil.example', '/\\evil.example', '/\nevil', ' https://safe.example', 'https://u:secret@safe.example', 'http://safe.example']) assert.throws(() => safeGateHref(value), error => !error.message.includes('secret'));
  assert.equal(safeGateHref('/legal/privacy'), '/legal/privacy');
  assert.equal(safeGateHref('https://console.example/path'), 'https://console.example/path');
});
test('identity slot rejects cross-plane input and omits unauthenticated profile', () => {
  const person = { schemaVersion: 1, plane: 'workforce', status: 'authenticated', scopeKey: 'fixture', person: { displayName: 'Staff' } };
  assert.equal(gateIdentity(person, 'workforce'), person);
  assert.throws(() => gateIdentity(person, 'customer'), /plane/);
  assert.equal(gateIdentity({ ...person, status: 'anonymous', person: null }, 'workforce'), undefined);
});
