import test from 'node:test';
import assert from 'node:assert/strict';
import { createCustomerProtocolRuntime, parseCommercialEnvelope, CustomerProtocolError } from '../packages/framework-server/dist/index.js';

const identity = { productCode: 'fixturea', issuer: 'https://accounts.example', clientId: 'same-client', plane: 'customer', environment: 'stable', configGeneration: 1 };
const request = { subject: 'person', organizationId: 'org', workspaceId: 'workspace', subjectToken: 'fixture-subject-token' };
const envelope = { workspace_id: 'workspace', product: 'fixturea', status: null, tier: 'pro', bundled: false,
  trial_ends_at: null, current_period_end: null, cancel_at_period_end: false, data_retention_until: null, limits: {}, quota_pools: [] };
function fixture(options = {}) {
  let stored = { subject: 'person', accessToken: 'fixture-old', idToken: 'fixture-id', refreshToken: 'fixture-refresh', accessExpiresAt: 0 };
  const cache = new Map();
  const calls = { refresh: 0, exchange: 0, remove: 0, release: 0, namespaces: new Set() };
  const ports = {
    sessions: {
      read: async namespace => { calls.namespaces.add(namespace); return stored; }, acquire: async () => true,
      release: async () => { calls.release++; },
      rotate: async (_namespace, _id, previous, next) => {
        if (!stored || stored.refreshToken !== previous.refreshToken) return false;
        stored = next; return true;
      },
      remove: async (_namespace, _id, expected) => { calls.remove++; if (stored?.refreshToken === expected) stored = null; },
    },
    refresh: async previous => { calls.refresh++; await options.hold; return { ...previous, accessToken: options.name ?? 'fixture-new', refreshToken: 'fixture-next', accessExpiresAt: Date.now() / 1000 + 300 }; },
    exchangeObo: async input => { calls.exchange++; await options.hold; return { token: options.name ?? 'fixture-ticket', expiresAt: Date.now() / 1000 + 300,
      audience: 'vxture', product: options.product ?? 'fixturea', mode: 'obo', scope: 'tool:vxture',
      subject: input.subject, organizationId: input.organizationId, workspaceId: input.workspaceId }; },
    commercialCache: {
      readOrReserve: async (key, marker, ttl) => { assert.equal(ttl, 45); if (!cache.has(key)) cache.set(key, marker); return cache.get(key); },
      writeIfCurrent: async (key, marker, value) => { if (cache.get(key) !== marker) return false; cache.set(key, value); return true; },
      invalidate: async key => { cache.delete(key); },
    },
  };
  return { ports, calls, cache, get stored() { return stored; }, set stored(value) { stored = value; } };
}
const runtime = (f, config = identity, deployment = 'fixture-deployment') => createCustomerProtocolRuntime(config, deployment, f.ports);
const safeError = code => error => error instanceof CustomerProtocolError && error.code === code && !JSON.stringify(error).includes('PRIVATE_CANARY') && !String(error.stack).includes('PRIVATE_CANARY');

test('refresh requests coalesce within one runtime and never across identical runtime instances', async () => {
  let release; const hold = new Promise(resolve => { release = resolve; });
  const a = fixture({ hold, name: 'a' }), b = fixture({ hold, name: 'b' });
  const ra = runtime(a), rb = runtime(b);
  const results = [ra.freshSession('same-id'), ra.freshSession('same-id'), rb.freshSession('same-id')];
  release(); const [one, same, two] = await Promise.all(results);
  assert.equal(a.calls.refresh, 1); assert.equal(b.calls.refresh, 1);
  assert.equal(one.accessToken, same.accessToken); assert.notEqual(one.accessToken, two.accessToken);
  assert.equal(a.calls.release, 1); assert.equal(b.calls.release, 1);
});
test('storage namespace includes issuer, product, client, environment, generation and deployment; key order is immaterial', () => {
  const original = runtime(fixture()).namespace;
  for (const change of [{ issuer: 'https://other.example' }, { productCode: 'other' }, { clientId: 'other' }, { environment: 'beta' }, { configGeneration: 2 }]) {
    assert.notEqual(runtime(fixture(), { ...identity, ...change }).namespace, original);
  }
  assert.notEqual(runtime(fixture(), identity, 'other-deployment').namespace, original);
  assert.equal(runtime(fixture(), Object.fromEntries(Object.entries(identity).reverse())).namespace, original);
  assert.throws(() => runtime(fixture(), { ...identity, plane: 'workforce' }), safeError('invalid_input'));
});
test('refresh cannot resurrect a revoked session; transient faults do not sign the user out', async () => {
  const f = fixture(); const r = runtime(f);
  f.ports.refresh = async () => { throw Error('replacement must not affect captured port'); };
  assert.ok(await r.freshSession('id'));
  const revoked = fixture(); revoked.ports.refresh = async previous => { revoked.stored = null; return { ...previous, accessExpiresAt: Date.now() / 1000 + 300 }; };
  assert.equal(await runtime(revoked).freshSession('id'), null);
  const failed = fixture(); failed.ports.refresh = async () => { throw Error('PRIVATE_CANARY'); };
  await assert.rejects(runtime(failed).freshSession('id'), safeError('unavailable'));
  assert.ok(failed.stored); assert.equal(failed.calls.remove, 0); assert.equal(failed.calls.release, 1);
});
test('invalid_grant removes only the old session; late rotation wins over stale rejection', async () => {
  const invalid = fixture(); invalid.ports.refresh = async () => { throw new CustomerProtocolError('invalid_grant'); };
  assert.equal(await runtime(invalid).freshSession('id'), null); assert.equal(invalid.calls.remove, 1);
  const rotated = fixture(); rotated.ports.refresh = async previous => {
    rotated.stored = { ...previous, refreshToken: 'other-winner', accessExpiresAt: Date.now() / 1000 + 300 };
    throw new CustomerProtocolError('invalid_grant');
  };
  assert.equal((await runtime(rotated).freshSession('id')).refreshToken, 'other-winner'); assert.equal(rotated.calls.remove, 0);
});
test('refresh rejects a different subject and disposal discards in-flight replies before persistence', async () => {
  const invalid = fixture(); invalid.ports.refresh = async previous => ({ ...previous, subject: 'other', accessExpiresAt: Date.now() / 1000 + 300 });
  await assert.rejects(runtime(invalid).freshSession('id'), safeError('invalid_response'));
  let release; const hold = new Promise(resolve => { release = resolve; });
  const f = fixture({ hold }); const r = runtime(f); const pending = r.freshSession('id');
  await new Promise(resolve => setImmediate(resolve)); r.dispose(); release();
  await assert.rejects(pending, safeError('disposed')); assert.equal(f.stored.accessToken, 'fixture-old');
});
test('OBO requests share only within an instance; caller mutation and raw tokens do not enter cache keys', async () => {
  const f = fixture({ name: 'a' }), g = fixture({ name: 'b' }); const a = runtime(f), b = runtime(g);
  const [one, same, two] = await Promise.all([a.exchangeObo(request), a.exchangeObo(request), b.exchangeObo(request)]);
  assert.equal(one.token, same.token); assert.notEqual(one.token, two.token);
  assert.equal(f.calls.exchange, 1); assert.equal(g.calls.exchange, 1); assert.ok(Object.isFrozen(one));
  await a.exchangeObo({ ...request, workspaceId: 'other' });
  await a.exchangeObo({ ...request, subjectToken: 'other-token' });
  assert.equal(f.calls.exchange, 3);
  assert.doesNotMatch(a.namespace, /fixture-subject-token/);
});
test('OBO rejects wrong product/mode/scope/subject/workspace/organization/audience/expiry and never falls back', async () => {
  for (const changes of [{ product: 'other' }, { mode: 'service' }, { scope: 'other' }, { subject: 'other' },
    { workspaceId: 'other' }, { organizationId: 'other' }, { audience: 'other' }, { expiresAt: Infinity }, { expiresAt: 0 }]) {
    const f = fixture(); const exchange = f.ports.exchangeObo; f.ports.exchangeObo = async input => ({ ...await exchange(input), ...changes });
    await assert.rejects(runtime(f).exchangeObo(request), safeError('invalid_response')); assert.equal(f.calls.exchange, 1);
  }
  const f = fixture(); f.ports.exchangeObo = async () => { throw new Error('PRIVATE_CANARY'); };
  await assert.rejects(runtime(f).exchangeObo(request), safeError('unavailable'));
  assert.doesNotMatch(new CustomerProtocolError('PRIVATE_CANARY').message, /PRIVATE_CANARY/);
});
test('strict commercial parse rejects every missing field and invalid numeric value; tolerates additive fields and unknown status', () => {
  for (const key of Object.keys(envelope)) { const raw = { ...envelope }; delete raw[key]; assert.throws(() => parseCommercialEnvelope(raw, 'workspace', 'fixturea')); }
  for (const raw of [{ ...envelope, limits: { x: NaN } }, { ...envelope, quota_pools: [{ metric: 'metric' }] }, { ...envelope, workspace_id: 'other' }]) {
    assert.throws(() => parseCommercialEnvelope(raw, 'workspace', 'fixturea'), safeError('invalid_response'));
  }
  const parsed = parseCommercialEnvelope({ ...envelope, status: 'future-value', extra: true }, 'workspace', 'fixturea');
  assert.equal(parsed.status, 'future-value'); assert.equal(parsed.extra, undefined); assert.ok(Object.isFrozen(parsed.limits));
});
test('malformed same-scope cache is discarded and loaded through the strict network parser', async () => {
  const f = fixture(), r = runtime(f); let loads = 0;
  const read = f.ports.commercialCache.readOrReserve; let first = true;
  // A second runtime captures the corrupt-cache adapter before construction.
  f.ports.commercialCache.readOrReserve = async (...args) => { if (first) { first = false; return JSON.stringify({ workspace_id: 'workspace', product: 'fixturea', tier: 'pro' }); } return read(...args); };
  const guarded = runtime(f);
  assert.equal((await guarded.readCommercial('workspace', async () => { loads++; return envelope; })).tier, 'pro');
  assert.equal(loads, 1);
  await r.readCommercial('workspace', async () => { throw Error('valid cache should be shared across same deployment'); });
});
test('invalidation fences out an old in-flight commercial reply and reloads; no seat decision is cached', async () => {
  const f = fixture(), r = runtime(f); let loads = 0;
  const result = await r.readCommercial('workspace', async () => {
    loads++; if (loads === 1) { await r.invalidateCommercial('workspace'); return envelope; }
    return { ...envelope, tier: null, bundled: true, allowed: true, subject: 'must-not-cache' };
  });
  assert.equal(loads, 2); assert.equal(result.tier, null); assert.equal(result.bundled, true);
  const raw = [...f.cache.values()][0]; assert.doesNotMatch(raw, /allowed|subject|must-not-cache/);
});
test('OBO snapshots caller input before asynchronous work and rejects replies after disposal', async () => {
  let release; const hold = new Promise(resolve => { release = resolve; });
  const f = fixture({ hold }), r = runtime(f), input = { ...request };
  const pending = r.exchangeObo(input); input.workspaceId = 'mutated'; release();
  assert.equal((await pending).workspaceId, 'workspace');
  let finish; const paused = new Promise(resolve => { finish = resolve; });
  const other = fixture({ hold: paused }), disposed = runtime(other), late = disposed.exchangeObo(request);
  disposed.dispose(); finish(); await assert.rejects(late, safeError('disposed'));
  await assert.rejects(disposed.exchangeObo(request), safeError('disposed'));
});
test('bad network C2 is not cached and arbitrary storage errors are redacted', async () => {
  const f = fixture(), r = runtime(f);
  await assert.rejects(r.readCommercial('workspace', async () => ({ ...envelope, bundled: undefined })), safeError('invalid_response'));
  assert.ok([...f.cache.values()].every(value => value.startsWith('loading:')));
  const g = fixture(); g.ports.commercialCache.readOrReserve = async () => { throw Error('PRIVATE_CANARY'); };
  await assert.rejects(runtime(g).readCommercial('workspace', async () => envelope), safeError('unavailable'));
});
