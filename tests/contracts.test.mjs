import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseSessionSnapshot, ContractError } from '../packages/framework/dist/contracts/index.js';

const snapshot = { schemaVersion: 1, plane: 'customer', status: 'authenticated',
  scopeKey: 'opaque-scope', person: { displayName: 'Fixture user' },
  workspace: { organizationName: null, organizationShortName: null, workspaceName: 'Fixture workspace' } };
test('strict display snapshots are copied, frozen and preserve unknown profile values', () => {
  const result = parseSessionSnapshot(snapshot);
  assert.notEqual(result.person, snapshot.person);
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result.workspace));
  assert.equal(result.workspace.organizationName, null);
});
for (const [name, change] of [
  ['unknown schema', value => { value.schemaVersion = 2; }],
  ['credential in snapshot', value => { value.accessToken = 'fixture-secret'; }],
  ['credential in person', value => { value.person.refreshToken = 'fixture-secret'; }],
  ['permission in display model', value => { value.roles = ['owner']; }],
  ['authenticated without scope', value => { value.scopeKey = null; }],
  ['anonymous with person', value => { value.status = 'anonymous'; }],
  ['coercible status object', value => { value.status = { toString: () => 'authenticated' }; }],
  ['workforce containing tenant context', value => { value.plane = 'workforce'; }],
]) test(name, () => {
  const value = structuredClone(snapshot);
  change(value);
  assert.throws(() => parseSessionSnapshot(value), error => error instanceof ContractError && !error.message.includes('fixture-secret'));
});
test('workforce is a separate union branch with no tenant context', () => {
  assert.equal(parseSessionSnapshot({ schemaVersion: 1, plane: 'workforce', status: 'unavailable',
    scopeKey: null, person: null }).status, 'unavailable');
});

test('employee contact fields are allowlisted only in workforce snapshots', () => {
  const { workspace, ...base } = snapshot;
  const person = { ...base.person, avatarSrc: 'https://accounts.example/avatar/staff', phoneNumber: '+12025550123' };
  assert.deepEqual(parseSessionSnapshot({ ...base, plane: 'workforce', person }).person, person);
  assert.throws(() => parseSessionSnapshot({ ...snapshot, person }), ContractError);
  for (const extra of [{ avatarSrc: 'javascript:alert(1)' }, { phoneNumber: 'private-data' }, { refreshToken: 'private-data' }]) {
    assert.throws(() => parseSessionSnapshot({ ...base, plane: 'workforce', person: { ...person, ...extra } }), ContractError);
  }
});
