import test from 'node:test';
import assert from 'node:assert/strict';
import { createCustomerSessionClient } from '../packages/framework/dist/client/index.js';
const snapshot = scopeKey => ({ schemaVersion: 1, plane: 'customer', status: 'authenticated', scopeKey, person: { displayName: 'Fixture member' }, workspace: null });
test('customer client coalesces reads per instance; switching scope isolates drafts', async () => {
  let scope = 'one', calls = 0;
  const client = createCustomerSessionClient({ transport: async () => { calls++; return Response.json(snapshot(scope)); } });
  await Promise.all([client.read(), client.read()]); assert.equal(calls, 1);
  client.saveDraft('conversation', 'draft-one'); scope = 'two'; await client.read();
  assert.equal(client.readDraft('conversation'), ''); client.saveDraft('conversation', 'draft-two');
  scope = 'one'; await client.read(); assert.equal(client.readDraft('conversation'), 'draft-one');
  client.dispose(); assert.throws(() => client.current(), /disposed/);
});
test('initial display renders without a read and an early revocation defeats a pending reply', async () => {
  const initial = snapshot('initial');
  let finish, revoke, signal;
  let calls = 0;
  const client = createCustomerSessionClient({
    initialSnapshot: initial,
    transport: async (_path, init) => {
      calls++;
      signal = init.signal;
      return new Promise(resolve => { finish = resolve; });
    },
    openEvents: () => ({
      readyState: 1,
      addEventListener(type, listener) { assert.equal(type, 'revoked'); revoke = listener; },
      close() {},
    }),
  });
  assert.deepEqual(client.current(), initial);
  assert.equal(calls, 0);
  let notifications = 0;
  const unsubscribe = client.subscribe(() => { notifications++; });
  assert.equal(typeof revoke, 'function');
  const read = client.read();
  revoke();
  assert.equal(notifications, 1);
  assert.ok(signal.aborted);
  finish(Response.json(initial));
  await assert.rejects(read, { code: 'stale' });
  assert.equal(client.current().status, 'anonymous');
  unsubscribe();
  client.dispose();
});

test('initial display is plane-checked and never supplies an access decision', async () => {
  const initial = snapshot('initial');
  for (const invalid of [{ ...initial, accessToken: 'invalid' }, {
    schemaVersion: 1, plane: 'workforce', status: 'anonymous', scopeKey: null, person: null,
  }]) {
    assert.throws(() => createCustomerSessionClient({ initialSnapshot: invalid }), { code: 'invalid_response' });
  }
  const paths = [];
  const client = createCustomerSessionClient({
    initialSnapshot: initial,
    transport: async path => {
      paths.push(path);
      return path === '/api/access'
        ? Response.json({ status: 'closed', reason: 'workspace', dataAccess: false }, { status: 403 })
        : new Response(null, { status: 503 });
    },
  });
  assert.equal((await client.readAccess()).dataAccess, false);
  await assert.rejects(client.read(), { code: 'unavailable' });
  assert.deepEqual(paths, ['/api/access', '/auth/session']);
  assert.deepEqual(client.current(), initial);
  client.dispose();
});

test('reset cancels pending requests and ABA replies cannot replace current scope', async () => {
  let finish, signal;
  const client = createCustomerSessionClient({ transport: async (_url, init) => { signal = init.signal; return new Promise(resolve => { finish = resolve; }); } });
  const old = client.read(); client.reset(); assert.ok(signal.aborted);
  finish(Response.json(snapshot('one'))); await assert.rejects(old, error => error.code === 'stale');
  assert.equal(client.current(), null); client.dispose();
});
test('instances never share reads or revocation streams; unsubscribe cleans up', async () => {
  const streams = [];
  function openEvents() { const callbacks = new Map(); const stream = { readyState: 1, close() { this.readyState = 2; }, addEventListener(type, cb) { callbacks.set(type, cb); }, revoke() { callbacks.get('revoked')(); } }; streams.push(stream); return stream; }
  const config = { transport: async () => Response.json(snapshot('one')), openEvents };
  const a = createCustomerSessionClient(config), b = createCustomerSessionClient(config);
  const offA = a.subscribe(() => {}), offB = b.subscribe(() => {});
  await a.read(); await b.read(); a.saveDraft('conversation', 'private'); assert.equal(streams.length, 2);
  streams[0].revoke(); assert.equal(a.current().status, 'anonymous'); assert.equal(b.current().status, 'authenticated');
  assert.equal(streams[1].readyState, 1); offA(); offB(); assert.equal(streams[1].readyState, 2);
  a.dispose(); b.dispose();
});
test('session transport never exposes credentials/cross-plane DTOs; bad paths are rejected', async () => {
  for (const raw of [{ ...snapshot('one'), token: 'must-reject' }, { ...snapshot('one'), plane: 'workforce' }, { ...snapshot('one'), person: null }]) {
    const client = createCustomerSessionClient({ transport: async (_url, init) => { assert.equal(init.credentials, 'same-origin'); assert.equal(init.redirect, 'error'); return Response.json(raw); } });
    await assert.rejects(client.read(), error => error.code === 'invalid_response'); client.dispose();
  }
  for (const path of ['//evil.example', 'https://evil.example', '/auth/events?token=x', '/\\evil']) assert.throws(() => createCustomerSessionClient({ eventsPath: path }));
});
test('access client preserves explicit 401/403 gate denials and treats 503 as unavailable', async () => {
  for (const status of [401, 403]) {
    const client = createCustomerSessionClient({ transport: async () => Response.json({ status: 'closed', reason: status === 401 ? 'sign-in' : 'workspace', dataAccess: false }, { status }) });
    assert.equal((await client.readAccess()).status, 'closed'); client.dispose();
  }
  const unavailable = createCustomerSessionClient({ transport: async () => Response.json({ error: 'unavailable' }, { status: 503 }) });
  await assert.rejects(unavailable.readAccess(), error => error.code === 'unavailable'); unavailable.dispose();
});
test('access coalescing is instance-local and each explicit recheck is fresh', async () => {
  let calls = 0;
  const config = { transport: async () => { calls++; return Response.json({ status: 'open', reason: null, dataAccess: true }); } };
  const a = createCustomerSessionClient(config), b = createCustomerSessionClient(config);
  await Promise.all([a.readAccess(), a.readAccess(), b.readAccess()]); assert.equal(calls, 2);
  await a.readAccess(); assert.equal(calls, 3); a.dispose(); b.dispose();
});
test('429 preserves clamped retry-after and suppresses retries without replaying writes', async () => {
  for (const [header, expected] of [['999', 120], ['0', 1], ['invalid', 5]]) {
    let calls = 0;
    const client = createCustomerSessionClient({ transport: async () => { calls++; return new Response(null, { status: 429, headers: { 'retry-after': header } }); } });
    await assert.rejects(client.readAccess(), error => error.code === 'limited' && error.retryAfterSeconds === expected);
    await assert.rejects(client.readAccess(), error => error.code === 'limited'); assert.equal(calls, 1); client.dispose();
  }
});
