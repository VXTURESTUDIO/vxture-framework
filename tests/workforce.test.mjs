import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkforceApp, createCustomerApp, parseWorkforceAssociation } from '../packages/framework-server/dist/index.js';
import { createWorkforceSessionClient } from '../packages/framework/dist/client/index.js';
const config = { productCode: 'fixturea', issuer: 'https://accounts.example', clientId: 'fixture-ops', plane: 'workforce', environment: 'stable', configGeneration: 1,
  deploymentId: 'fixture', appOrigin: 'https://product.example', redirectUri: 'https://product.example/operations/auth/callback', postLogoutRedirectUri: 'https://product.example/operations', productId: '00000000-0000-0000-0000-000000000001' };
const ports = { redis: { eval: async () => { throw Error('PRIVATE_CANARY'); } }, authorization: async () => { throw Error('PRIVATE_CANARY'); }, policy: { permits: async () => false, audit: async () => {} } };
const subject = 'opr_00000000-0000-0000-0000-000000000001';
test('workforce factory requires its own plane, registered product binding, callback and product policy', () => {
  for (const change of [{ plane: 'customer' }, { productId: 'not-uuid' }, { redirectUri: 'https://product.example/auth/callback' }, { postLogoutRedirectUri: 'https://product.example/home' }]) assert.throws(() => createWorkforceApp({ ...config, ...change }, ports));
  assert.throws(() => createCustomerApp(config, ports));
  assert.throws(() => createWorkforceApp(config, { ...ports, policy: undefined }));
});
test('workforce anonymous DTO has no tenant context and never serves customer routes', async () => {
  const app = createWorkforceApp(config, ports);
  const response = await app.handle(new Request(config.appOrigin + '/operations/auth/session'));
  assert.deepEqual(await response.json(), { schemaVersion: 1, plane: 'workforce', status: 'anonymous', scopeKey: null, person: null });
  assert.equal((await app.handle(new Request(config.appOrigin + '/auth/session'))).status, 404);
  await assert.rejects(app.requireAccess(new Request(config.appOrigin), 'data'), error => error.code === 'denied');
  app.dispose();
});
test('central association parser rejects cross-product, identity, malformed role, revision and owner state', () => {
  const good = { product_id: config.productId, subject, authorized: true, role: 'owner', revision: '1', owner_missing: false };
  assert.equal(parseWorkforceAssociation(good, config.productId, subject).role, 'owner');
  for (const change of [{ product_id: 'other' }, { subject: 'other' }, { revision: '01' }, { revision: '9223372036854775808' }, { authorized: false }, { role: 'admin' }, { owner_missing: true }]) assert.throws(() => parseWorkforceAssociation({ ...good, ...change }, config.productId, subject));
});
test('workforce client accepts only workforce DTOs, paths and noncommercial denials', async () => {
  const paths = [];
  const client = createWorkforceSessionClient({ transport: async path => { paths.push(path); return Response.json({ schemaVersion: 1, plane: 'workforce', status: 'authenticated', scopeKey: 'staff', person: { displayName: 'Employee' } }); } });
  assert.equal((await client.read()).plane, 'workforce'); assert.equal(paths[0], '/operations/auth/session'); client.dispose();
  const wrong = createWorkforceSessionClient({ transport: async () => Response.json({ schemaVersion: 1, plane: 'customer', status: 'anonymous', scopeKey: null, person: null, workspace: null }) });
  await assert.rejects(wrong.read(), error => error.code === 'invalid_response'); wrong.dispose();
  const gate = createWorkforceSessionClient({ transport: async () => Response.json({ status: 'closed', reason: 'subscription', dataAccess: false }) });
  await assert.rejects(gate.readAccess(), error => error.code === 'invalid_response'); gate.dispose();
});
