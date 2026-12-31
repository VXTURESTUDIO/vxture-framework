import assert from "node:assert/strict";
import { test } from "node:test";
import { createProductAccessNavigation, SESSION_NAVIGATION_MEDIA } from "../packages/framework/dist/contracts/index.js";
import { createBoundPlaneApp, productBrowserCallback } from "../packages/framework-server/dist/index.js";

function appFixture(t, plane) {
  const origin = "https://product.example";
  const auth = plane === "workforce" ? "/operations/auth" : "/auth";
  const cookieName = plane === "workforce" ? "__Host-staff" : "__Host-user";
  const handshakes = new Map();
  const destroyed = [];
  const namespaces = [];
  const namespace = (plane === "customer" ? "a" : "b").repeat(64);
  const app = createBoundPlaneApp({ plane, appOrigin: origin, environment: "stable", cookieName }, {
    current: async () => true,
    protocols: { namespace, dispose() {} },
    store: {
      async putHandshake(namespace, state, handshake) { handshakes.set(state, handshake); },
      async takeHandshake(namespace, state, binding) {
        const handshake = handshakes.get(state);
        if (handshake?.binding !== binding) return null;
        handshakes.delete(state);
        return handshake;
      },
      async destroy(namespace, id) { namespaces.push(namespace); destroyed.push(id); },
    },
    oidc: {
      async authorize({ state }) { return `https://accounts.example/authorize?state=${state}`; },
      async logout() { return "https://accounts.example/end-session"; },
    },
    ...(plane === "workforce" ? {
      authority: {},
      policy: { permits() {}, audit() {} },
      workforceResources() {},
      workforceHistory() {},
    } : { customer: {} }),
  });
  t.after(() => app.dispose());
  return { app, origin, auth, cookieName, destroyed, namespaces, namespace };
}

for (const plane of ["customer", "workforce"]) {
  test(`${plane}: logout clears the RP cookie and sends the registered navigation after destroying the session`, async t => {
    const { app, origin, auth, cookieName, destroyed, namespaces, namespace } = appFixture(t, plane);
    const session = "s".repeat(43);
    const response = await app.handle(new Request(origin + auth + "/logout", {
      method: "POST",
      headers: { accept: SESSION_NAVIGATION_MEDIA, origin, cookie: `${cookieName}=${session}` },
    }));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), SESSION_NAVIGATION_MEDIA);
    assert.match(response.headers.get("set-cookie"), new RegExp(`^${cookieName}=;.*Max-Age=0`));
    assert.deepEqual(await response.json(), { location: "https://accounts.example/end-session" });
    assert.deepEqual(destroyed, [session]);
    assert.deepEqual(namespaces, [namespace]);
  });

  test(`${plane}: cancellation preserves the original route from the verified login handshake`, async t => {
    const { app, origin, auth } = appFixture(t, plane);
    const navigation = createProductAccessNavigation(plane, "/home");
    const destination = plane === "workforce" ? "/operations/integration?domain=models#history" : "/home/work?page=2#history";
    const first = await app.handle(new Request(origin + navigation.signInHref(destination)));
    const state = new URL(first.headers.get("location")).searchParams.get("state");
    const binding = first.headers.get("set-cookie").split(";")[0];
    const callback = await app.handle(new Request(`${origin}${auth}/callback?error=access_denied&state=${state}`, {
      headers: { cookie: binding },
    }));
    const response = await productBrowserCallback(callback, navigation);
    const target = new URL(response.headers.get("location"), origin);
    assert.equal(response.status, 303);
    assert.equal(target.searchParams.get("result"), "cancelled");
    if (plane === "workforce") target.searchParams.delete("result");
    assert.equal(plane === "customer" ? target.searchParams.get("from") : target.pathname + target.search + target.hash, destination);
    assert.match(response.headers.get("set-cookie"), /Max-Age=0/);
  });
}

test("gate navigation keeps untrusted destinations on their own plane and off authentication routes", () => {
  const customer = createProductAccessNavigation("customer", "/work");
  const workforce = createProductAccessNavigation("workforce");
  for (const value of ["/operations/integration", "/auth/logout", "/gate?from=/gate", "https://external.example"]) {
    assert.equal(customer.destination(value), "/work");
  }
  assert.equal(workforce.destination("/home"), "/operations");
  assert.equal(workforce.destination("/operations/auth/logout"), "/operations");
});

test('shared business policy flows through sign-in, gate and failed sign-in navigation', () => {
  const policy = [{prefix:'/shared-work',parameter:'as'}];
  for (const plane of ['customer','workforce']) {
    const target = '/shared-work/item?as=' + plane + '&page=2#evidence';
    const navigation = createProductAccessNavigation(plane, undefined, policy);
    assert.equal(navigation.destination(target), target);
    const login = new URL(navigation.signInHref(target), 'https://product.example');
    assert.equal(login.searchParams.get('returnTo'), navigation.gateHref(target));
    const failure = new URL(navigation.failureHref(target, 'cancelled'), 'https://product.example');
    assert.equal(failure.searchParams.get('result'), 'cancelled');
    failure.searchParams.delete('result');
    assert.equal(plane === 'customer' ? failure.searchParams.get('from') : failure.pathname + failure.search + failure.hash, target);
  }
});

test('navigation captures host routing metadata instead of reading mutable declarations later', () => {
  const policy = [{prefix:'/shared-work',parameter:'as'}];
  const navigation = createProductAccessNavigation('workforce',undefined,policy);
  policy[0].prefix='/changed';
  assert.equal(navigation.destination('/shared-work?as=workforce'),'/shared-work?as=workforce');
  assert.equal(navigation.destination('/changed?as=workforce'),'/operations');
});
