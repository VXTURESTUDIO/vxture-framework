import test from 'node:test';
import assert from 'node:assert/strict';
import { createCustomerApp, createBoundPlaneApp, createRedisRpStore, basicClientAuthorization, safeProductReturnTo, createOidcClient } from '../packages/framework-server/dist/index.js';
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

for (const plane of ["customer", "workforce"]) {
  test(`${plane}: Redis and the binding cookie follow each Auth response`, async t => {
    const workforce = plane === "workforce";
    const appOrigin = "https://product.example";
    const prefix = workforce ? "/operations/auth" : "/auth";
    const issuer = "https://accounts.example";
    const namespace = (workforce ? "b" : "a").repeat(64);
    const clientId = workforce ? "staff" : "member";
    const authorization = basicClientAuthorization(clientId, "fixture-secret");
    let callbackTtlSeconds = 1500;
    let status = 201;
    let prepares = 0;
    const writes = [];
    const oidc = createOidcClient({
      clientId, plane, issuer, productCode: "fixture",
      redirectUri: appOrigin + prefix + "/callback",
    }, async () => authorization, {
      async request(url, options) {
        if (url.endsWith("/.well-known/openid-configuration")) {
          return Response.json({
            issuer, authorization_endpoint: issuer + "/oidc/authorize",
            vxture_login_start_endpoint: issuer + "/oidc/authorize/prepare",
            token_endpoint: issuer + "/oidc/token", userinfo_endpoint: issuer + "/oidc/userinfo",
            end_session_endpoint: issuer + "/oidc/end_session", jwks_uri: issuer + "/oidc/jwks",
            id_token_signing_alg_values_supported: ["RS256"],
          });
        }
        assert.equal(url, issuer + "/oidc/authorize/prepare");
        prepares++;
        assert.equal(options.headers.authorization, authorization);
        assert.equal(options.cache, "no-store");
        assert.equal(options.redirect, "error");
        const fields = new URLSearchParams(options.body);
        assert.equal(fields.get("client_id"), clientId);
        assert.equal(fields.get("redirect_uri"), appOrigin + prefix + "/callback");
        assert.equal(fields.get("code_challenge_method"), "S256");
        assert.match(fields.get("code_challenge"), /^[a-zA-Z0-9_-]{43}$/);
        assert.equal(fields.has("vxture_login_deadline"), false);
        return Response.json({
          authorization_url: `${issuer}/oidc/authorize?client_id=${clientId}&request_id=request-${prepares}`,
          callback_ttl_seconds: callbackTtlSeconds,
        }, { status });
      },
    });
    const store = createRedisRpStore({
      async eval(command, keys, args) {
        writes.push({ command, keys, args });
        return "OK";
      },
    }, 3600);
    const app = createBoundPlaneApp({ plane, appOrigin, environment: "stable", cookieName: "__Host-product" }, {
      current: async () => true, store, protocols: { namespace, dispose() {} }, oidc,
      ...(workforce ? { authority: {}, policy: { permits() {}, audit() {} },
        workforceResources() {}, workforceHistory() {} } : { customer: {} }),
    });
    t.after(() => app.dispose());
    const login = () => app.handle(new Request(appOrigin + prefix + "/login"));
    for (const ttl of [1500, 2100]) {
      callbackTtlSeconds = ttl;
      const response = await login();
      assert.equal(response.status, 303);
      assert.match(response.headers.get("set-cookie"), new RegExp(`Max-Age=${ttl}(?:;|$)`));
      assert.equal(writes.at(-1).args[1], String(ttl));
      assert.match(writes.at(-1).command, /'EX', ARGV\[2\], 'NX'/);
      assert.equal(new URL(response.headers.get("location")).searchParams.has("state"), false);
    }
    status = 503;
    const failed = await login();
    assert.equal(failed.status, 503);
    assert.equal(failed.headers.has("set-cookie"), false);
    assert.equal(failed.headers.has("location"), false);
    assert.equal(writes.length, 2);
    assert.equal(prepares, 3);
  });
}
