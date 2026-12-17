import test from "node:test";
import assert from "node:assert/strict";
import { governanceSample } from "./helpers/governance-sample.mjs";
test("content lifecycle keeps published versions stable, restores as drafts, reconciles unknown writes and rolls audit failures back", async () => {
  const { showcaseGovernance } = await governanceSample(),
    previous = process.env.NODE_ENV;
  let cookie = "";
  const call = (operation, body, scenario = "normal", plane = "workforce") =>
    showcaseGovernance(
      new Request(
        "http://localhost:4117/api/dev/governance?" +
          new URLSearchParams({ operation, scenario }),
        {
          method: body === undefined ? "GET" : "POST",
          headers: {
            host: "127.0.0.1:4117",
            origin: "http://127.0.0.1:4117",
            cookie,
            "content-type": "application/json",
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        },
      ),
      plane,
    );
  const cmd = (kind, revision, extra = {}) => ({
    kind,
    id: "article-one",
    expectedRevision: revision,
    requestId: crypto.randomUUID(),
    note: "Reviewed content change",
    ...extra,
  });
  const draft = {
    title: "Product guide",
    summary: "Start here",
    data: { body: "First edition" },
  };
  try {
    process.env.NODE_ENV = "development";
    const boot = await call("bootstrap");
    cookie = boot.headers.get("set-cookie").split(";")[0];
    const save = cmd("save", 0, { draft });
    assert.equal((await call("content-apply", { command: save })).status, 200);
    assert.equal((await call("content-apply", { command: save })).status, 200);
    assert.equal(
      (
        await call("content-apply", {
          command: { ...save, draft: { ...draft, title: "Collision" } },
        })
      ).status,
      409,
    );
    assert.equal(
      (await call("content-apply", { command: cmd("publish", 1) })).status,
      200,
    );
    assert.equal(
      (
        await call("content-apply", {
          command: cmd("save", 2, {
            draft: { ...draft, data: { body: "Unpublished edit" } },
          }),
        })
      ).status,
      200,
    );
    let items = await (await call("content")).json();
    assert.equal(items[0].state, "draft");
    assert.equal(items[0].published.data.body, "First edition");
    assert.equal(items[0].published.revision, 2);
    const restore = cmd("restore", 3, { restoreRevision: 1 });
    assert.equal(
      (await call("content-apply", { command: restore })).status,
      200,
    );
    items = await (await call("content")).json();
    assert.equal(items[0].state, "draft");
    assert.equal(items[0].data.body, "First edition");
    assert.equal(items[0].published.revision, 2);
    const unknown = cmd("publish", 4);
    assert.equal(
      (await call("content-apply", { command: unknown }, "unknown")).status,
      503,
    );
    assert.equal(
      (await (await call("content-reconcile", { command: unknown })).json())
        .revision,
      5,
    );
    assert.equal(
      (
        await call(
          "content-apply",
          { command: cmd("archive", 5) },
          "audit_failure",
        )
      ).status,
      503,
    );
    items = await (await call("content")).json();
    assert.equal(items[0].revision, 5);
    assert.equal(items[0].state, "published");
    assert.equal(
      (await call("content-apply", { command: cmd("archive", 5) }, "denied"))
        .status,
      403,
    );
    assert.equal(
      (await call("content", undefined, "normal", "customer")).status,
      400,
    );
    assert.equal(
      (await call("content-apply", { command: cmd("archive", 5) })).status,
      200,
    );
    items = await (await call("content")).json();
    assert.equal(items[0].published, null);
    const overview = await (await call("overview")).json();
    assert.equal(overview.content.data.published, 0);
    assert.equal(overview.audit.data.items[0].destination, "content");
    assert.equal(
      (await (await call("content-history", { id: "article-one" })).json())
        .length,
      6,
    );
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});

test("operations audit uses bounded service pagination/export and runtime refuses to infer external health from local configuration", async () => {
  const { showcaseGovernance } = await governanceSample(),
    previous = process.env.NODE_ENV;
  let cookie = "";
  const call = (operation, body, scenario = "normal", plane = "workforce") =>
    showcaseGovernance(
      new Request(
        "http://localhost:4117/api/dev/governance?" +
          new URLSearchParams({ operation, scenario }),
        {
          method: body === undefined ? "GET" : "POST",
          headers: {
            host: "127.0.0.1:4117",
            origin: "http://127.0.0.1:4117",
            cookie,
            "content-type": "application/json",
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        },
      ),
      plane,
    );
  try {
    process.env.NODE_ENV = "development";
    const boot = await call("bootstrap");
    cookie = boot.headers.get("set-cookie").split(";")[0];
    for (let i = 0; i < 28; i++)
      assert.equal(
        (
          await call("content-apply", {
            command: {
              id: "audit-" + i,
              kind: "save",
              expectedRevision: 0,
              requestId: crypto.randomUUID(),
              note: "Audit pagination fixture",
              draft: {
                title: "Entry " + i,
                summary: "",
                data: { body: "Sample" },
              },
            },
          })
        ).status,
        200,
      );
    const filter = {
      from: new Date(Date.now() - 60000).toISOString(),
      until: new Date(Date.now() + 60000).toISOString(),
      action: "content.save",
      limit: 25,
    };
    const first = await (await call("audit-query", { filter })).json();
    assert.equal(first.items.length, 25);
    assert.ok(first.nextCursor);
    const second = await (
      await call("audit-query", {
        filter: { ...filter, cursor: first.nextCursor },
      })
    ).json();
    assert.equal(second.items.length, 3);
    assert.equal(second.nextCursor, null);
    assert.equal(
      new Set([...first.items, ...second.items].map((i) => i.id)).size,
      28,
    );
    const { limit, ...scope } = filter;
    const exported = await (
      await call("audit-export", { filter: scope })
    ).json();
    assert.equal(exported.rowCount, 28);
    assert.equal(exported.contentType, "text/csv; charset=utf-8");
    assert.equal((await call("audit-query", { filter }, "denied")).status, 403);
    assert.equal(
      (await call("audit-export", { filter: scope }, "normal", "customer"))
        .status,
      403,
    );
    assert.equal(
      (
        await call("audit-query", {
          filter: { ...filter, until: "2099-01-01" },
        })
      ).status,
      400,
    );
    const runtime = await (await call("runtime")).json();
    assert.equal(
      runtime.dependencies.find((d) => d.id === "governance").state,
      "healthy",
    );
    assert.ok(
      runtime.dependencies
        .filter((d) => d.id !== "governance")
        .every((d) => d.state === "unknown" && d.observedAt === null),
    );
    assert.equal(runtime.activity.data, null);
    assert.equal(runtime.events.state, "not_configured");
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});
