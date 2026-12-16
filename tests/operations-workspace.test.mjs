import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { transform } from "esbuild";
import { governanceSampleModule } from "./helpers/governance-sample.mjs";

test("operations facts follow configuration publication and capability disable fences new work without losing original receipts", async () => {
  const governanceModule = await governanceSampleModule(),
    { showcaseGovernance } = await import(governanceModule);
  const moduleUrl = async (source) => {
    const { code } = await transform(source, {
      loader: "ts",
      format: "esm",
      target: "node24",
    });
    return (
      "data:text/javascript;base64," + Buffer.from(code).toString("base64")
    );
  };
  const model = await moduleUrl(
    await readFile(
      new URL("../tools/dev-showcase/src/work-model.ts", import.meta.url),
      "utf8",
    ),
  );
  const { showcaseWork } = await import(
    await moduleUrl(
      (
        await readFile(
          new URL("../tools/dev-showcase/src/work-server.ts", import.meta.url),
          "utf8",
        )
      )
        .replace('"./work-model"', JSON.stringify(model))
        .replace('"./governance-server"', JSON.stringify(governanceModule)),
    )
  );
  const previous = process.env.NODE_ENV;
  let cookie = "";
  const request = (operation, body, scenario = "normal") =>
    new Request(
      "http://localhost:4117/api/dev/sample?" +
        new URLSearchParams({
          operation,
          workspace: "organization-default",
          scenario,
        }),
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
    );
  const governance = (op, body, scenario) =>
    showcaseGovernance(request(op, body, scenario), "workforce");
  const publish = async (enabled) => {
    const doc = await (await governance("configuration")).json(),
      command = {
        target: doc.target,
        expectedRevision: doc.revision,
        requestId: crypto.randomUUID(),
        values: { ...doc.values, "work.executionEnabled": enabled },
        note: "Set business capability availability",
      },
      preview = await (await governance("preview", { command })).json();
    assert.equal(
      (await governance("apply", { command, token: preview.token })).status,
      200,
    );
    return command;
  };
  try {
    process.env.NODE_ENV = "development";
    let response = await governance("bootstrap");
    cookie = response.headers.get("set-cookie").split(";")[0];
    let overview = await (await governance("overview")).json();
    assert.equal(overview.capabilities.data.total, 2);
    assert.equal(overview.capabilities.data.enabled, 2);
    assert.equal(overview.content.state, "ready");
    assert.equal(overview.content.data.published, 0);
    assert.equal(overview.runtime.data, null);
    response = await showcaseWork(request("bootstrap"));
    cookie += "; " + response.headers.get("set-cookie").split(";")[0];
    const command = (id, requestId) => ({
      request: { id, revision: "1", requestId, kind: "execute" },
    });
    const original = command("plan", "original-capability-run");
    assert.equal(
      (await showcaseWork(request("command", original))).status,
      200,
    );
    const change = await publish(false);
    overview = await (await governance("overview")).json();
    assert.equal(overview.configuration.data.revision, 2);
    assert.equal(overview.capabilities.data.enabled, 1);
    assert.equal(overview.audit.data.items[0].requestId, change.requestId);
    assert.equal(
      (
        await showcaseWork(
          request("command", command("review", "disabled-capability-run")),
        )
      ).status,
      403,
    );
    assert.equal(
      (await showcaseWork(request("command", original))).status,
      200,
      "original request remains recoverable",
    );
    const denied = await (
      await governance("overview", undefined, "denied")
    ).json();
    assert.equal(denied.configuration.state, "denied");
    assert.equal(denied.capabilities.data, null);
    assert.equal(denied.audit.data, null);
    await publish(true);
    assert.equal(
      (
        await showcaseWork(
          request("command", command("review", "enabled-again-run")),
        )
      ).status,
      200,
    );
    process.env.NODE_ENV = "production";
    assert.equal((await governance("overview")).status, 404);
    assert.equal((await governance("capabilities")).status, 404);
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
});
