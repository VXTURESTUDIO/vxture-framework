import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import {
  createPlatformTransport,
  createProductRosterClient,
  createRegisteredHttpBinding,
} from "../packages/framework-server/dist/platform/index.js";

const scope = {
  orgId: "00000000-0000-4000-8000-000000000001",
  workspaceId: "00000000-0000-4000-8000-000000000002",
  productCode: "fixture-app",
};
const context = {
  plane: "customer",
  partition: "registration",
  scopeKey: "workspace",
  generation: 1,
  bindingRevision: "1",
};
const subject = "usr_00000000-0000-4000-8000-000000000003";
const version = "a".repeat(32);
const errorCode = (code) => ({ code, operation: "commercial.roster" });

function roster(overrides = {}) {
  return {
    org_id: scope.orgId,
    workspace_id: scope.workspaceId,
    product: scope.productCode,
    authorization_mode: "assigned_seats",
    version,
    items: [{ subject, display_name: null, eligible: true }],
    nextCursor: null,
    ...overrides,
  };
}

function client(t, {
  current = async () => context,
  dispatch,
  canRead = async () => true,
  matchesAuthorizedScope = async (_, actual) =>
    actual.orgId === scope.orgId &&
    actual.workspaceId === scope.workspaceId &&
    actual.productCode === scope.productCode,
}) {
  const transport = createPlatformTransport({ current, dispatch }, ["commercial.roster"]);
  t.after(() => transport.dispose());
  return createProductRosterClient(transport, { canRead, matchesAuthorizedScope });
}

test("reads a bounded roster over the registered HTTP transport and projects only directory fields", async (t) => {
  const requests = [];
  const server = createServer((request, response) => {
    requests.push({
      method: request.method,
      path: request.url,
      bearer: request.headers.authorization,
      cookie: request.headers.cookie,
    });
    response.writeHead(200, { "content-type": "application/json", "cache-control": "private, no-store" });
    response.end(JSON.stringify(requests.length === 1
      ? roster({
          nextCursor: "next_page",
          items: [{ subject, eligible: true, display_name: null, email: "private@example.test" }],
        })
      : roster({ items: [] })));
  });
  t.after(() => { server.closeAllConnections(); server.close(); });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  const binding = createRegisteredHttpBinding({
    current: async () => context,
    origin: async () => `http://127.0.0.1:${server.address().port}`,
    authorize: async (_operation, _context, request) => {
      const headers = new Headers(request.headers);
      headers.set("authorization", "Bearer fixture.ticket");
      return new Request(request, { headers });
    },
  });
  const rosterClient = client(t, binding);
  const first = await rosterClient.read({ limit: 1 });
  assert.deepEqual(first, { version, items: [{ subject, displayName: null }], nextCursor: "next_page" });
  assert.deepEqual(await rosterClient.read({ limit: 1, cursor: first.nextCursor }), {
    version, items: [], nextCursor: null,
  });
  assert.deepEqual(requests, [
    { method: "GET", path: "/platform/product-roster?limit=1", bearer: "Bearer fixture.ticket", cookie: undefined },
    { method: "GET", path: "/platform/product-roster?limit=1&cursor=next_page", bearer: "Bearer fixture.ticket", cookie: undefined },
  ]);
});

test("rejects all calls without product roster permission and rejects workforce contexts before dispatch", async (t) => {
  const dispatch = async () => assert.fail("unexpected platform call");
  await assert.rejects(client(t, { dispatch, canRead: async () => false }).read(), errorCode("denied"));
  await assert.rejects(client(t, {
    current: async () => ({ ...context, plane: "workforce" }),
    dispatch,
  }).read(), errorCode("denied"));
});

test("rejects invalid page inputs before dispatch", async (t) => {
  const rosterClient = client(t, { dispatch: async () => assert.fail("unexpected platform call") });
  for (const options of [{ limit: 0 }, { limit: 201 }, { limit: 1.2 }, { cursor: "a&product=foreign" }]) {
    await assert.rejects(rosterClient.read(options), errorCode("invalid_input"));
  }
});

test("lets the host reject crossed scopes without returning a roster", async (t) => {
  for (const patch of [
    { org_id: scope.workspaceId },
    { workspace_id: scope.orgId },
    { product: "other-app" },
  ]) {
    const rosterClient = client(t, { dispatch: async () => Response.json(roster(patch)) });
    await assert.rejects(rosterClient.read(), errorCode("context_changed"));
  }
});

test("rejects malformed scope and rows before the host receives the scope", async (t) => {
  for (const patch of [
    { org_id: "invalid" },
    { authorization_mode: "organization" },
    { items: [{ subject, display_name: "Fixture", eligible: false }] },
    { items: [{ subject: "upstream-unscoped-id", display_name: null, eligible: true }] },
    { nextCursor: "cursor", items: [] },
  ]) {
    const rosterClient = client(t, {
      dispatch: async () => Response.json(roster(patch)),
      matchesAuthorizedScope: async () => assert.fail("malformed response reached host"),
    });
    await assert.rejects(rosterClient.read(), errorCode("invalid_response"));
  }
});

test("discards a response if local roster permission is revoked during the request", async (t) => {
  let allowed = true;
  const rosterClient = client(t, {
    canRead: async () => allowed,
    matchesAuthorizedScope: async () => allowed,
    dispatch: async () => {
      allowed = false;
      return Response.json(roster());
    },
  });
  await assert.rejects(rosterClient.read(), errorCode("context_changed"));
});

test("pins the active context before dispatch and discards a response after a workspace switch", async (t) => {
  let current = context;
  const before = client(t, {
    current: async () => current,
    canRead: async () => {
      current = { ...context, generation: 2 };
      return true;
    },
    dispatch: async () => assert.fail("unexpected platform call"),
  });
  await assert.rejects(before.read(), errorCode("context_changed"));
  current = context;
  const during = client(t, {
    current: async () => current,
    dispatch: async () => {
      current = { ...context, generation: 2 };
      return Response.json(roster());
    },
  });
  await assert.rejects(during.read(), errorCode("context_changed"));
});

test("surfaces a stale cursor conflict without restarting or issuing an additional request", async (t) => {
  let calls = 0;
  const rosterClient = client(t, {
    dispatch: async () => {
      calls++;
      return Response.json({ code: "PRODUCT_ROSTER_CHANGED", retryable: true }, { status: 409 });
    },
  });
  await assert.rejects(rosterClient.read({ cursor: "stale" }), { ...errorCode("conflict"), status: 409 });
  assert.equal(calls, 1);
});
