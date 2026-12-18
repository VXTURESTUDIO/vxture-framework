import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, it, expect, vi } from "vitest";
import { ProductContentWorkspace } from "../../packages/framework/src/pages/ProductContentWorkspace";
import type {
  ProductContentCommand,
  ProductContentVersion,
} from "../../packages/framework/src/contracts/content";
afterEach(cleanup);
it("journals before dispatch, retains an unknown request and reconciles it without repeating a write", async () => {
  let pending: ProductContentCommand<{ body: string }> | null = null;
  let rows: ProductContentVersion<{ body: string }>[] = [];
  const journal = {
      read: () => pending,
      write: (c: typeof pending) => {
        pending = c;
      },
    },
    apply = vi.fn(async (c: ProductContentCommand<{ body: string }>) => {
      expect(pending).toEqual(c);
      throw Error("Disconnected");
    }),
    adapter = {
      list: vi.fn(async () => rows),
      history: vi.fn(async () => rows),
      apply,
      reconcile: vi.fn(async (c: ProductContentCommand<{ body: string }>) => {
        rows = [
          {
            id: c.id,
            revision: 1,
            state: "draft",
            updatedAt: new Date().toISOString(),
            published: null,
            ...(c.kind === "save"
              ? c.draft
              : { title: "Recovered", summary: "", data: { body: "" } }),
          },
        ];
        return {
          id: c.id,
          requestId: c.requestId,
          revision: 1,
          state: "draft" as const,
        };
      }),
    };
  render(
    <ProductContentWorkspace
      adapter={adapter}
      journal={journal}
      empty={() => ({ body: "" })}
      editor={() => null}
      preview={(d) => <p>{d.title}</p>}
    />,
  );
  const user = userEvent.setup();
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "\u65b0\u5efa\u5185\u5bb9" }),
    ).toBeEnabled(),
  );
  await user.click(
    screen.getByRole("button", { name: "\u65b0\u5efa\u5185\u5bb9" }),
  );
  await user.type(
    screen.getByRole("textbox", { name: "\u5185\u5bb9\u6807\u9898" }),
    "New guide",
  );
  await user.type(
    screen.getByRole("textbox", { name: "\u53d8\u66f4\u8bf4\u660e" }),
    "Create reviewed guide",
  );
  await user.click(
    screen.getByRole("button", { name: "\u4fdd\u5b58\u8349\u7a3f" }),
  );
  await user.click(
    screen.getByRole("button", { name: "\u786e\u8ba4\u53d8\u66f4" }),
  );
  await screen.findByText(
    "\u7ed3\u679c\u5f85\u786e\u8ba4\uff0c\u8bf7\u67e5\u8be2\u539f\u56de\u6267\uff0c\u4e0d\u8981\u91cd\u590d\u53d1\u5e03",
  );
  expect(apply).toHaveBeenCalledOnce();
  expect(pending).not.toBeNull();
  await user.click(
    screen.getByRole("button", { name: "\u67e5\u8be2\u539f\u56de\u6267" }),
  );
  await waitFor(() => expect(pending).toBeNull());
  await screen.findByRole("textbox", { name: "\u5185\u5bb9\u6807\u9898" });
  expect(apply).toHaveBeenCalledOnce();
  expect(adapter.reconcile).toHaveBeenCalledOnce();
});
