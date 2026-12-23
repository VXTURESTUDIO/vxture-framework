import test from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { CONTENT_WIDTH_LIMITS } from "@vxture/design-system/server";
import { createPreferenceBootstrap } from "../packages/framework/dist/shell/preference-bootstrap.js";
test("pre-paint preferences set the usable content width and reject invalid stored choices", () => {
  const initial = {
    mode: "light",
    density: "default",
    fontSize: "default",
    locale: "en",
    contentWidth: "default",
  };
  for (const [stored, expected] of [
    [{ ...initial, contentWidth: "wide" }, `${CONTENT_WIDTH_LIMITS.wide}px`],
    [{ ...initial, contentWidth: "narrow" }, `${CONTENT_WIDTH_LIMITS.narrow}px`],
    [{ ...initial, contentWidth: "unsafe" }, `${CONTENT_WIDTH_LIMITS.default}px`],
  ]) {
    const properties = new Map(),
      root = {
        style: { setProperty: (key, value) => properties.set(key, value) },
        dataset: {},
        classList: {
          toggle() {},
          add() {},
          remove() {},
          [Symbol.iterator]: function* () {},
        },
      };
    runInNewContext(
      createPreferenceBootstrap({
        namespace: "product:display",
        initial,
        locales: ["en"],
      }),
      {
        localStorage: { getItem: () => JSON.stringify(stored) },
        document: { documentElement: root },
        window: { matchMedia: () => ({ matches: false }) },
      },
    );
    assert.equal(properties.get("--vx-content-width-boot"), expected);
  }
});
