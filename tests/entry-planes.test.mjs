import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { productPlaneDocument, parseProductRoutePolicy, isProductPlanePath, safePlaneReturnTo, parseAccessDecision, evaluateAccess } from '../packages/framework/dist/contracts/index.js';
import { entryGateSelection, resolveGate, safePlaneGateHref } from '../packages/framework/dist/gates/index.js';
import { createEntryAccessClient } from '../packages/framework/dist/client/index.js';
import { createBoundPlaneApp, createAccessResolver } from '../packages/framework-server/dist/index.js';

test('plane return paths normalize encoded segments and reject opposite planes, APIs and auth loops', () => {
  for (const path of ['/operations', '/operations/frame/landing', '/operati%6fns/frame', '/api/operations/access', '/frame/../operations', '/operations%2fsettings', '/%256fperations', '//example.org']) assert.equal(safePlaneReturnTo('customer', path), '/');
  for (const path of ['/frame/work', '/auth/login', '/operations/../frame/work', '/operations/auth/callback', '/api/operations/access']) assert.equal(safePlaneReturnTo('workforce', path), '/operations');
  assert.equal(safePlaneReturnTo('customer', '/frame/work?status=open#records'), '/frame/work?status=open#records');
  assert.equal(safePlaneReturnTo('workforce', '/operations/frame/gate'), '/operations/frame/gate');
  assert.equal(isProductPlanePath('customer', '/api/operations/access'), false);
  assert.equal(isProductPlanePath('workforce', '/api/operations/access'), true);
  assert.throws(() => safePlaneGateHref('customer', '/operations/auth/login'));
  assert.throws(() => safePlaneGateHref('workforce', '/auth/login'));
  assert.equal(safePlaneGateHref('customer', 'https://accounts.example/login'), 'https://accounts.example/login');
});

test('document identity and gate permissions remain different for the two planes', () => {
  const input = { productName: 'Product', pageTitle: 'Sign in', favicon: '/icon.ico' };
  assert.equal(productPlaneDocument('workforce', input).title, 'ADMIN \u00b7 Sign in \u00b7 Product');
  assert.equal(productPlaneDocument('customer', input).title, 'Sign in \u00b7 Product');
  const customer = { state: 'denied', plane: 'customer', reason: 'permission' };
  assert.equal(entryGateSelection('customer', customer).state, 'permission-required');
  assert.doesNotMatch(resolveGate({ plane: 'customer', state: 'permission-required' }, 'en-US').title, /staff/i);
  assert.match(resolveGate({ plane: 'workforce', state: 'permission-required' }, 'en-US').title, /staff/i);
  for (const value of [{ state: 'allowed', plane: 'customer' }, { state: 'allowed', plane: 'workforce', scopeKey: 'scope', generation: 1, authorityRevision: null }]) {
    assert.throws(() => parseAccessDecision(value));
    assert.equal(entryGateSelection(value.plane, value).state, 'unavailable');
  }
});

const facts = plane => ({ plane, identity: { state: 'authenticated', plane, scopeKey: 'scope', generation: 1 }, permission: 'allowed', resource: 'allowed', constraint: 'allowed', ...(plane === 'customer' ? { workspace: 'allowed', productAccess: 'allowed', entitlement: 'allowed' } : { eligibility: { state: 'allowed', revision: '1' } }) });
test('fixed-plane resolver never releases read data after revocation or a changed authority revision', async () => {
  for (const change of ['plane', 'revision', 'generation', 'denied']) {
    let reads = 0;
    const resolver = createAccessResolver('workforce', { read: async () => {
      const value = facts('workforce');
      if (++reads === 2) {
        if (change === 'plane') value.plane = 'customer';
        if (change === 'revision') value.eligibility.revision = '2';
        if (change === 'generation') value.identity.generation = 2;
        if (change === 'denied') value.permission = 'denied';
      }
      return value;
    } });
    assert.equal(Object.hasOwn(await resolver.read(async () => 'protected-result'), 'value'), false, change);
  }
  let calls = 0;
  const wrong = createAccessResolver('customer', { read: async () => facts('workforce') });
  await wrong.read(async () => ++calls); assert.equal(calls, 0);
  assert.equal(evaluateAccess({ ...facts('customer'), workspace: 'denied' }).reason, 'workspace');
});

test('entry client rejects foreign, malformed, stale and HTTP-denied success projections', async () => {
  for (const [status, decision] of [[200, evaluateAccess(facts('workforce'))], [200, { state: 'allowed', plane: 'customer' }], [403, evaluateAccess(facts('customer'))]]) {
    const client = createEntryAccessClient('customer', { request: async () => Response.json({ decision }, { status }) });
    assert.equal((await client.read()).state, 'unavailable'); client.dispose();
  }
  assert.throws(() => createEntryAccessClient('customer', { endpoint: '/api/operations/access' }));
  let finish;
  const client = createEntryAccessClient('customer', { request: () => new Promise(resolve => { finish = resolve; }) });
  const pending = client.read(); client.clear(); finish(Response.json({ decision: evaluateAccess(facts('customer')) }));
  await assert.rejects(pending, /Stale/); client.dispose();
});

function fixture(plane, overrides = {}) {
  const staff = plane === 'workforce', namespace = createHash('sha256').update(plane).digest('hex');
  const sessions = new Map(), handshakes = new Map();
  const subject = staff ? 'opr_00000000-0000-0000-0000-000000000001' : 'usr_sample';
  const state = { authorized: true, permitted: true, workspace: true, seat: true, tier: 'pro', bundled: false, central: true, claimsOverride: null, commits: 0, memberReads: 0, ...overrides };
  const session = { subject, sid: 'sample-session', accessToken: 'sample-access', idToken: 'sample-id', refreshToken: 'sample-refresh', accessExpiresAt: Math.floor(Date.now() / 1000) + 3600 };
  const claims = () => state.claimsOverride ?? { aud: 'sample-client', sub: subject, sid: session.sid, exp: session.accessExpiresAt,
    ...(staff ? { realm: 'workforce', userType: 'operator', scope: 'openid profile', roles: [], jti: 'sample-jti' } : { realm: 'tenant', userType: 'tenant_user', ...(state.workspace ? { active_org: 'sample-org', active_workspace: 'sample-workspace' } : {}) }) };
  const store = {
    async putHandshake(_ns, key, value) { handshakes.set(key, value); },
    async takeHandshake(_ns, key, binding) { const value = handshakes.get(key); if (value?.binding !== binding) return null; handshakes.delete(key); return value; },
    async put(_ns, key, value) { state.commits++; sessions.set(key, value); return true; },
    async read(_ns, key) { return sessions.get(key) ?? null; },
    async replaceForScopeSwitch(_ns, previous, key, value) {
      if (!sessions.has(previous)) return false;
      sessions.delete(previous); sessions.set(key, value); state.commits++; return true;
    },
    async destroy(_ns, key) { sessions.delete(key); },
    async revoke() { sessions.clear(); },
  };
  const ports = {
    current: async () => true, store,
    protocols: { namespace, freshSession: async key => sessions.get(key) ?? null, dispose() {}, invalidateCommercial: async () => {} },
    oidc: { authorize: async input => 'https://accounts.example/authorize?state=' + input.state, exchangeCode: async () => session, verify: async () => claims(), claims: async value => value.aud === 'sample-client', profile: async () => ({ name: 'Sample member' }), logout: async () => staff ? '/operations' : '/' },
    ...(staff ? { authority: { central: async () => state.central, access: async () => ({ productId: 'product', subject, authorized: state.authorized, role: state.authorized ? 'member' : null, revision: '1', ownerMissing: false }), members: async () => { state.memberReads++; return { revision: '1', items: [] }; } }, policy: { permits: async () => state.permitted, audit: async () => {} }, workforceResources: async () => ({}), workforceHistory: async () => ({}) } : { customer: { central: async () => state.central, access: async () => ({ allowed: state.seat, commercial: { workspace_id: 'sample-workspace', tier: state.tier, bundled: state.bundled } }), resources: async () => ({}) } }),
  };
  const config = { plane, environment: 'stable', appOrigin: 'http://127.0.0.1:4117', cookieName: 'sample_' + plane, routePolicy: overrides.routePolicy };
  const app = createBoundPlaneApp(config, ports);
  const request = (path, cookie, init = {}) => new Request(config.appOrigin + path, { ...init, headers: { ...(cookie ? { cookie } : {}), ...init.headers } });
  return { app, config, ports, state, session, claims, request };
}
async function signIn(f, returnTo) {
  const prefix = f.config.plane === 'workforce' ? '/operations/auth' : '/auth';
  const start = await f.app.handle(f.request(prefix + '/login?returnTo=' + encodeURIComponent(returnTo)));
  const state = new URL(start.headers.get('location')).searchParams.get('state');
  const binding = start.headers.getSetCookie()[0].split(';')[0];
  const response = await f.app.handle(f.request(prefix + '/callback?state=' + state + '&code=sample-code', binding));
  const cookie = response.headers.getSetCookie().find(value => value.startsWith(f.config.cookieName + '='))?.split(';')[0];
  return { response, cookie };
}

test('workforce session projects only the employee profile and requires phone scope for the phone number', async () => {
  const staff = fixture('workforce'), customer = fixture('customer');
  for (const f of [staff, customer]) f.ports.oidc.profile = async () => ({
    name: 'Sample member', picture: 'https://accounts.example/avatar/staff', phone_number: '+12025550123',
    email: 'private@example.test', sub: f.session.subject,
  });
  const staffSession = await signIn(staff, '/operations');
  const customerSession = await signIn(customer, '/home');
  const read = async (fixture, path, cookie) => (await fixture.app.handle(fixture.request(path, cookie))).json();

  assert.deepEqual((await read(staff, '/operations/auth/session', staffSession.cookie)).person,
    { displayName: 'Sample member', avatarSrc: 'https://accounts.example/avatar/staff' });
  staff.state.claimsOverride = { ...staff.claims(), scope: 'openid profile phone' };
  const employee = await read(staff, '/operations/auth/session', staffSession.cookie);
  assert.deepEqual(employee.person, { displayName: 'Sample member', avatarSrc: 'https://accounts.example/avatar/staff', phoneNumber: '+12025550123' });
  assert.equal(employee.workspace, undefined);
  assert.deepEqual((await read(customer, '/auth/session', customerSession.cookie)).person, { displayName: 'Sample member' });
  assert.equal((await read(staff, '/operations/auth/session')).person, null);
});

test('bound entry uses plane-safe post-login destinations', async () => {
  const customer = fixture('customer'), staff = fixture('workforce');
  assert.equal((await signIn(customer, '/operations/frame/overview')).response.headers.get('location'), '/');
  assert.equal((await signIn(staff, '/frame/overview')).response.headers.get('location'), '/operations');
  assert.equal((await signIn(customer, '/frame/work?record=one')).response.headers.get('location'), '/frame/work?record=one');
});

test('customer tenant switch uses verified membership, exact callback claims and one RP replacement', async () => {
  const f = fixture('customer');
  const current = await signIn(f, '/home');
  const organizationId = '11111111-1111-4111-8111-111111111111';
  const workspaceId = '22222222-2222-4222-8222-222222222222';
  f.ports.oidc.customerScopeChoices = async () => [{ organizationId, workspaceId, organizationName: 'Partner',
    organizationShortName: 'Partner', workspaceName: 'Operations', kind: 'organization' }];
  let hints;
  f.ports.oidc.authorize = async input => { hints = input; return 'https://accounts.example/authorize?state=' + input.state; };
  const choose = (workspace = workspaceId, origin = f.config.appOrigin) => f.app.handle(f.request('/auth/switch-tenant', current.cookie, {
    method: 'POST', headers: { origin, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ organizationId, workspaceId: workspace, returnTo: '/home/work' }),
  }));
  assert.equal((await f.app.handle(f.request('/api/tenant-context/options'))).status, 401);
  const options = await (await f.app.handle(f.request('/api/tenant-context/options', current.cookie))).json();
  assert.equal(options.choices[0].workspaceId, workspaceId);
  assert.doesNotMatch(JSON.stringify(options), /sample-access|sample-refresh/);
  assert.equal((await choose(workspaceId, 'https://other.example')).status, 403);
  assert.equal((await choose(organizationId)).status, 403);

  const callback = async start => {
    const state = new URL(start.headers.get('location')).searchParams.get('state');
    const binding = start.headers.getSetCookie()[0].split(';')[0];
    return f.app.handle(f.request('/auth/callback?state=' + state + '&code=sample', current.cookie + '; ' + binding));
  };
  const first = await choose();
  assert.equal(first.status, 303);
  assert.equal(hints.prompt, 'none');
  assert.deepEqual(hints.scopeHint, { organizationId, workspaceId });
  assert.equal((await callback(first)).status, 409);
  assert.equal(f.state.commits, 1);
  const second = await choose(), concurrent = await choose();
  f.state.claimsOverride = { ...f.claims(), active_org: organizationId, active_workspace: workspaceId };
  const result = await callback(second);
  assert.equal(result.headers.get('location'), '/home/work');
  assert.equal((await callback(concurrent)).status, 409);
  assert.equal(f.state.commits, 2);
  assert.equal(await f.app.serverContext(f.request('/home', current.cookie)), null);
});

test('bound entry rejects mixed plane ports and rejects employee/customer claims before persisting a session', async () => {
  const customer = fixture('customer'), staff = fixture('workforce');
  assert.throws(() => createBoundPlaneApp(staff.config, { ...staff.ports, customer: customer.ports.customer }));
  assert.throws(() => createBoundPlaneApp(customer.config, { ...customer.ports, workforceResources: staff.ports.workforceResources }));
  const customerClaims = customer.claims(), staffClaims = staff.claims();
  for (const [f, otherClaims] of [[customer, staffClaims], [staff, customerClaims]]) {
    f.state.claimsOverride = { ...otherClaims, sid: f.session.sid, exp: f.session.accessExpiresAt, sub: f.session.subject };
    const result = await signIn(f, f.config.plane === 'workforce' ? '/operations' : '/');
    assert.equal(result.response.status, 400, f.config.plane); assert.equal(result.cookie, undefined); assert.equal(f.state.commits, 0);
  }
});

test('entry API and business guards share current facts while preserving UI/data entitlement axes', async () => {
  const f = fixture('customer'), signed = await signIn(f, '/frame/work');
  const req = () => f.request('/api/access', signed.cookie);
  assert.equal((await f.app.entryAccess(req())).state, 'allowed');
  const api = await f.app.handle(req()), json = await api.json();
  assert.equal(api.headers.get('cache-control'), 'no-store'); assert.equal(json.decision.state, 'allowed');
  assert.doesNotMatch(JSON.stringify(json), /sample-access|sample-refresh|sample-org|sample-workspace|sample-session/);
  f.state.workspace = false; assert.equal((await f.app.entryAccess(req())).reason, 'workspace');
  f.state.workspace = true; f.state.seat = false; assert.equal((await f.app.entryAccess(req())).reason, 'product-access');
  assert.equal(await f.app.requireAccess(f.request('/data', signed.cookie), 'data'), null);
  f.state.seat = true; f.state.tier = null; f.state.bundled = true;
  assert.equal((await f.app.entryAccess(req())).reason, 'entitlement');
  assert.ok(await f.app.requireAccess(f.request('/data', signed.cookie), 'data'));
  assert.equal(await f.app.requireAccess(f.request('/data', signed.cookie), 'ui'), null);
  assert.equal(await f.app.serverContext(f.request('/operations/data', signed.cookie)), null);
  f.state.central = false; assert.equal((await f.app.entryAccess(req())).state, 'login');
});

test('workforce qualification is never enough for a business operation; customer cookies and routes stay isolated', async () => {
  const staff = fixture('workforce'), customer = fixture('customer');
  const s = await signIn(staff, '/operations'), c = await signIn(customer, '/');
  const req = () => staff.request('/api/operations/access', s.cookie);
  assert.equal((await staff.app.entryAccess(req())).state, 'allowed');
  staff.state.permitted = false;
  assert.equal(await staff.app.requirePermission(staff.request('/operations/data', s.cookie), 'content.read'), null);
  await assert.rejects(staff.app.members(staff.request('/operations/members', s.cookie)), { code: 'denied' });
  assert.equal(staff.state.memberReads, 0);
  staff.state.authorized = false; assert.equal((await staff.app.entryAccess(req())).state, 'denied');
  assert.equal((await (await staff.app.handle(staff.request('/api/access', s.cookie))).status), 404);
  const renamed = staff.config.cookieName + '=' + c.cookie.split('=')[1];
  assert.equal((await staff.app.entryAccess(staff.request('/api/operations/access', renamed))).state, 'login');
  assert.equal(await staff.app.serverContext(staff.request('/data', s.cookie)), null);
  const logout = await staff.app.handle(staff.request('/operations/auth/logout', s.cookie, { method: 'POST', headers: { origin: 'https://foreign.example' } }));
  assert.equal(logout.status, 403);
  assert.equal((await customer.app.entryAccess(customer.request('/api/access', c.cookie))).state, 'allowed');
});

test('customer revocation event rechecks central session state and emits no protected content', async () => {
  const f = fixture('customer'), signed = await signIn(f, '/');
  f.state.central = false;
  const response = await f.app.handle(f.request('/auth/events', signed.cookie, { headers: { origin: f.config.appOrigin } }));
  const reader = response.body.getReader(), value = await reader.read();
  assert.match(new TextDecoder().decode(value.value), /event: revoked/);
  await reader.cancel(); f.app.dispose();
});

const sharedPolicy = [{ prefix: '/shared-work', parameter: 'as' }];
test('declared business routes keep plane selectors exact and authentication paths fixed', () => {
  for (const plane of ['customer', 'workforce']) {
    const href = '/shared-work/item?as=' + plane + '&page=2#evidence';
    assert.equal(isProductPlanePath(plane, href, sharedPolicy), true);
    assert.equal(safePlaneReturnTo(plane, href, sharedPolicy), href);
    for (const invalid of ['/shared-work', '/shared-work?as=unknown', '/shared-work?as=' + plane + '&as=' + plane, '/shared-work%2fitem?as=' + plane]) {
      assert.equal(isProductPlanePath(plane, invalid, sharedPolicy), false, invalid);
    }
    assert.equal(isProductPlanePath(plane, '/shared-work?as=' + (plane === 'customer' ? 'workforce' : 'customer'), sharedPolicy), false);
  }
  assert.equal(isProductPlanePath('workforce', '/shared-work?as=workforce'), false);
  assert.equal(isProductPlanePath('customer', '/shared-work-extra?as=workforce', sharedPolicy), true);
  assert.equal(isProductPlanePath('workforce', '/auth/login?as=workforce', sharedPolicy), false);
  assert.equal(isProductPlanePath('customer', '/operations/auth/login?as=customer', sharedPolicy), false);
});
test('host route policy is validated, copied and frozen', () => {
  for (const prefix of ['/', '/api', '/api/work', '/auth', '/gate', '/operations', '/_next', '/work/', '/Work', '/work%2fitem', '/work/../auth', '//work']) {
    assert.throws(() => parseProductRoutePolicy([{ prefix, parameter: 'as' }]), prefix);
  }
  assert.throws(() => parseProductRoutePolicy([...sharedPolicy, ...sharedPolicy]));
  assert.throws(() => parseProductRoutePolicy([{ ...sharedPolicy[0], extra: true }]));
  assert.throws(() => parseProductRoutePolicy([{ prefix: '/work', parameter: '' }]));
  const input = [{ ...sharedPolicy[0] }], result = parseProductRoutePolicy(input);
  input[0].prefix = '/changed'; input.push({prefix:'/other',parameter:'as'});
  assert.deepEqual(result, sharedPolicy);
  assert.equal(Object.isFrozen(result), true); assert.equal(Object.isFrozen(result[0]), true);
});
test('shared routes retain verified workforce deep links without sharing RP sessions', async t => {
  const staff = fixture('workforce', { routePolicy: sharedPolicy });
  const customer = fixture('customer', { routePolicy: sharedPolicy });
  t.after(() => { staff.app.dispose(); customer.app.dispose(); });
  const target = '/shared-work/item?as=workforce&page=2#evidence';
  const { response, cookie } = await signIn(staff, target);
  assert.equal(new URL(response.headers.get('location'), staff.config.appOrigin).pathname + new URL(response.headers.get('location'), staff.config.appOrigin).search + new URL(response.headers.get('location'), staff.config.appOrigin).hash, target);
  assert.ok(await staff.app.serverContext(staff.request(target, cookie)));
  assert.equal(await staff.app.serverContext(staff.request('/shared-work?as=customer', cookie)), null);
  assert.equal(await staff.app.serverContext(staff.request(target)), null);
  assert.equal(await customer.app.serverContext(customer.request('/shared-work?as=customer', cookie)), null);
});

test('shared route gate destinations use the declared policy', () => {
  const href='/shared-work?as=workforce';
  assert.equal(safePlaneGateHref('workforce',href,sharedPolicy),href);
  assert.throws(()=>safePlaneGateHref('customer',href,sharedPolicy));
  assert.equal(resolveGate({plane:'workforce',state:'changed'},'en-US',{restart:href},sharedPolicy).actions[0].href,href);
});
