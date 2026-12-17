import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { OperationsOverviewPage } from "../../packages/framework/src/pages/OperationsOverviewPage";
import {
  parseOperationsOverview,
  operationsSourceStale,
  type OperationsOverviewSnapshot,
} from "../../packages/framework/src/contracts/operations-overview";

afterEach(cleanup);
const unavailable = {
  state: "not_configured",
  observedAt: null,
  data: null,
} as const;
function snapshot(): OperationsOverviewSnapshot {
  const observedAt = new Date().toISOString();
  return {
    schemaVersion: 1,
    scopeKey: "product:one",
    generation: 1,
    capabilities: {
      state: "ready",
      observedAt,
      data: { total: 3, enabled: 2 },
    },
    content: unavailable,
    configuration: { state: "ready", observedAt, data: { revision: 4 } },
    runtime: unavailable,
    audit: { state: "ready", observedAt, data: { items: [] } },
  };
}
it("keeps unknown counts distinct from zero, derives attention from sources and refreshes actual facts", async () => {
  let value = snapshot();
  const navigate = vi.fn(),
    read = vi.fn(async () => structuredClone(value)),
    user = userEvent.setup();
  render(<OperationsOverviewPage adapter={{ read }} navigate={navigate} />);
  await screen.findByText("v4");
  expect(screen.getByText("3")).toBeInTheDocument();
  expect(screen.getAllByText("\u2014")).toHaveLength(2);
  expect(
    screen.getByRole("button", {
      name: "\u53d1\u5e03\u5185\u5bb9\u672a\u63a5\u5165",
    }),
  ).toBeInTheDocument();
  value = {
    ...value,
    configuration: {
      state: "ready",
      observedAt: new Date().toISOString(),
      data: { revision: 5 },
    },
    content: {
      state: "ready",
      observedAt: new Date().toISOString(),
      data: { published: 0, drafts: 2 },
    },
    runtime: {
      state: "ready",
      observedAt: new Date().toISOString(),
      data: { issues: 1, pending: 0, unknown: 1 },
    },
  };
  await user.click(
    screen.getByRole("button", { name: "\u5237\u65b0\u6982\u89c8" }),
  );
  await screen.findByText("v5");
  expect(screen.getByText("0")).toBeInTheDocument();
  expect(
    screen.queryByRole("button", {
      name: "\u53d1\u5e03\u5185\u5bb9\u672a\u63a5\u5165",
    }),
  ).not.toBeInTheDocument();
  await user.click(
    screen.getByRole("button", {
      name: "2 \u9879\u5185\u5bb9\u8349\u7a3f\u5f85\u5904\u7406",
    }),
  );
  expect(navigate).toHaveBeenLastCalledWith("content");
  expect(read).toHaveBeenCalledTimes(2);
});
it("discards an old scope response after the adapter changes and hides old facts immediately", async () => {
  let resolve!: (value: OperationsOverviewSnapshot) => void;
  const old = {
      read: vi.fn(
        () =>
          new Promise<OperationsOverviewSnapshot>((r) => {
            resolve = r;
          }),
      ),
    },
    next = {
      read: vi.fn(async () => ({
        ...snapshot(),
        scopeKey: "product:two",
        generation: 2,
        capabilities: unavailable,
      })),
    };
  const view = render(
    <OperationsOverviewPage adapter={old} navigate={() => {}} />,
  );
  await waitFor(() => expect(old.read).toHaveBeenCalledOnce());
  view.rerender(<OperationsOverviewPage adapter={next} navigate={() => {}} />);
  await screen.findByText("v4");
  resolve(snapshot());
  await waitFor(() => expect(screen.queryByText("3")).not.toBeInTheDocument());
});
it("rejects untrusted extra fields and impossible counts, and flags old or future observations", () => {
  const value = snapshot();
  expect(parseOperationsOverview(value).scopeKey).toBe(value.scopeKey);
  expect(() =>
    parseOperationsOverview({ ...value, token: "not-allowed" }),
  ).toThrow();
  expect(() =>
    parseOperationsOverview({
      ...value,
      capabilities: { ...value.capabilities, data: { total: 1, enabled: 2 } },
    }),
  ).toThrow();
  expect(() =>
    parseOperationsOverview({
      ...value,
      runtime: { state: "unavailable", observedAt: null, data: { issues: 0 } },
    }),
  ).toThrow();
  expect(
    operationsSourceStale(
      { state: "ready", observedAt: "2026-01-01T00:00:00Z", data: {} },
      Date.parse("2026-01-02"),
    ),
  ).toBe(true);
  expect(
    operationsSourceStale(
      { state: "ready", observedAt: "2027-01-01T00:00:00Z", data: {} },
      Date.parse("2026-01-02"),
    ),
  ).toBe(true);
});
