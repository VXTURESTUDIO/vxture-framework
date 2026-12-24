import test from 'node:test';
import assert from 'node:assert/strict';
import { createCustomerApp, basicClientAuthorization, safeProductReturnTo, createOidcClient } from '../packages/framework-server/dist/index.js';
const config = { productCode: 'fixturea', issuer: 'https://accounts.example', clientId: 'fixture-a', plane: 'customer', environment: 'stable', configGeneration: 1,
  deploymentId: 'fixture-deployment', appOrigin: 'https://product.example', redirectUri: 'https://product.example/auth/callback', postLogoutRedirectUri: 'https://product.example/', platformBaseUrl: 'https://platform.example' };
const ports = { redis: { eval: async () => { throw Error('PRIVATE_CANARY'); } }, authorization: async () => { throw Error('PRIVATE_CANARY'); } };
test('customer app rejects unsafe origins, cookie scope, callback and cross-plane configuration', () => {
  for (const change of [{ appOrigin: 'http://product.example' }, { redirectUri: 'https://evil.example/auth/callback' }, { postLogoutRedirectUri: 'https://evil.example/' },
    { cookieName: 'non-host-cookie' }, { sessionTtlSeconds: 0 }, { plane: 'workforce' }, { appOrigin: 'https://user:password@product.example' }, { platformBaseUrl: 'http://external.example' }]) {
    assert.throws(() => createCustomerApp({ ...config, ...change }, ports));
  }
});
test('anonymous session is a strict DTO; storage failure stays unavailable and redacted', async () => {
  const app = createCustomerApp(config, ports);
  const anonymous = await app.handle(new Request(config.appOrigin + '/auth/session'));
  assert.equal(anonymous.status, 200); assert.equal((await anonymous.json()).status, 'anonymous');
  const failed = await app.handle(new Request(config.appOrigin + '/auth/session', { headers: { cookie: app.cookieName + '=' + 'a'.repeat(43) } }));
  assert.equal(failed.status, 503); assert.doesNotMatch(await failed.text(), /PRIVATE_CANARY/);
  app.dispose(); assert.equal((await app.handle(new Request(config.appOrigin + '/auth/session'))).status, 503);
});
test('cross-origin mutations/events and oversized logout requests are rejected', async () => {
  const app = createCustomerApp(config, ports);
  assert.equal((await app.handle(new Request(config.appOrigin + '/auth/logout', { method: 'POST', headers: { origin: 'https://evil.example' } }))).status, 403);
  assert.equal((await app.handle(new Request(config.appOrigin + '/auth/events?scope=x', { headers: { origin: config.appOrigin } }))).status, 403);
  assert.equal((await app.handle(new Request(config.appOrigin + '/auth/backchannel-logout', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'x'.repeat(13000) }))).status, 400);
  assert.equal((await app.handle(new Request('https://evil.example/auth/session'))).status, 400);
  assert.equal((await app.handleMounted(new Request('http://internal-proxy/auth/session'))).status, 200);
  assert.equal((await app.handleMounted(new Request('http://internal-proxy/auth/logout', { method: 'POST', headers: { origin: 'https://evil.example' } }))).status, 403);
  app.dispose();
});
test('Basic client credentials encode each field separately, and returnTo remains relative', () => {
  assert.equal(Buffer.from(basicClientAuthorization('client:a', 'value:with+space').slice(6), 'base64').toString(), 'client%3Aa:value%3Awith%2Bspace');
  for (const value of ['//evil', '/\\evil', '/%2f%2fevil', '/%5cevil', 'https://evil', '/\r\nnext']) assert.equal(safeProductReturnTo(value), '/');
  assert.equal(safeProductReturnTo('/home?view=work'), '/home?view=work');
});
test('direct OIDC client construction rejects untrusted or credentialed issuer URLs', () => {
  for (const issuer of ['https://u:p@accounts.example', 'http://external.example', 'https://accounts.example/path', 'not-a-url']) {
    assert.throws(() => createOidcClient({ issuer, clientId: 'a', productCode: 'fixturea', redirectUri: config.redirectUri }, ports.authorization));
  }
});

test('marks the default sign-in destination only when both tenant and workspace are default', async () => {
  const options = [
    { tenantDefault: false, workspaceDefault: true },
    { tenantDefault: true, workspaceDefault: false },
    { tenantDefault: true, workspaceDefault: true },
  ];
  const items = options.map(({ tenantDefault, workspaceDefault }, index) => ({
    tenant_id: tenantDefault ? '10000000-0000-4000-a000-000000000100' : '10000000-0000-4000-a000-000000000101',
    name: 'Tenant',
    display_name: 'Tenant',
    type: 'organization',
    is_default: tenantDefault,
    workspace: {
      id: '10000000-0000-4000-a000-00000000020' + index,
      name: 'Workspace ' + index,
      is_default: workspaceDefault,
    },
  }));
  const client = createOidcClient(config, ports.authorization, {
    async request(url, { headers }) {
      assert.equal(url, config.issuer + '/oidc/tenant-context/options?limit=100');
      assert.equal(new Headers(headers).get('authorization'), 'Bearer fixture-session');
      return Response.json({ authorization: 'membership_only', items, nextCursor: null });
    },
    keys() { throw Error('Options should only call the membership endpoint'); },
  });
  const choices = await client.customerScopeChoices('fixture-session');
  assert.deepEqual(choices.map(choice => choice.isDefault === true), [false, false, true]);
});
