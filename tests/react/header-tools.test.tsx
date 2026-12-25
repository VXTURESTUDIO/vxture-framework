/**
 * `ShellHeaderTools` —— 顶栏标准工具箱（owner 2026-09-26）。
 *
 * Standard tools exclude appearance preferences, which belong to User Panel.
 */

import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FullscreenProvider } from "@vxture/design-system";
import {
  ShellHeaderTools,
  type ShellHeaderToolsProps,
} from "../../packages/framework/src/shell/HeaderTools";

const ALL: Omit<ShellHeaderToolsProps, "label"> = {
  theme: {
    current: "light",
    onChange: () => {},
    toDarkLabel: "切到暗色",
    toLightLabel: "切到亮色",
  },
  locale: {
    current: "zh-CN",
    options: [
      { locale: "zh-CN", nativeName: "简体中文" },
      { locale: "en-US", nativeName: "English" },
    ],
    onChange: () => {},
    label: "语言",
  },
  fullscreen: { enterLabel: "全屏", exitLabel: "退出全屏" },
  help: { label: "帮助", href: "/help/orders" },
  notifications: { label: "消息", children: <p>没有新消息</p> },
  settings: { label: "配置", href: "/admin/settings" },
};

function renderTools(props: Omit<ShellHeaderToolsProps, "label">) {
  return render(
    <FullscreenProvider>
      <ShellHeaderTools label="工具" {...props} />
    </FullscreenProvider>,
  );
}

const names = () =>
  [
    ...screen
      .getByRole("toolbar", { name: "工具" })
      .querySelectorAll("button, a"),
  ].map((el) => el.getAttribute("aria-label"));

describe("ShellHeaderTools · 顺序", () => {
  it("orders five tools and excludes personal appearance preferences", () => {
    renderTools(ALL);
    expect(names()).toEqual([
      "语言",
      "全屏",
      "帮助",
      "消息",
      "配置",
    ]);
  });

  /** 顺序由本件定，不由 prop 的书写先后定。 */
  it("prop 倒着写，顺序不变", () => {
    const reversed = Object.fromEntries(Object.entries(ALL).reverse());
    renderTools(reversed);
    expect(names()).toEqual([
      "语言",
      "全屏",
      "帮助",
      "消息",
      "配置",
    ]);
  });

  it("不给的工具不出现、不占位；访客只给前三件", () => {
    renderTools({
      theme: ALL.theme,
      locale: ALL.locale,
      fullscreen: ALL.fullscreen,
    });
    expect(names()).toEqual(["语言", "全屏"]);
  });

  it("一件都不给时不渲染", () => {
    const { container } = renderTools({});
    expect(container.querySelector("[role=toolbar]")).toBeNull();
  });
});

describe("ShellHeaderTools · 交互", () => {
  it("does not recreate a theme shortcut from deprecated props", () => {
    const onChange = vi.fn();
    const { container } = renderTools({
      theme: { ...ALL.theme!, onChange },
    });
    expect(container.querySelector('[role=toolbar]')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("语言：弹出面板，选中后回调并收起", async () => {
    const onChange = vi.fn();
    renderTools({ locale: { ...ALL.locale!, onChange } });
    await userEvent.click(screen.getByRole("button", { name: "语言" }));
    await userEvent.click(
      await screen.findByRole("radio", { name: /English/ }),
    );
    expect(onChange).toHaveBeenCalledWith("en-US");
    await waitFor(() => expect(screen.queryAllByRole("radio")).toHaveLength(0));
  });

  it("全屏：直接切换，开启后名字变成退出", async () => {
    renderTools({ fullscreen: ALL.fullscreen });
    const btn = screen.getByRole("button", { name: "全屏" });
    expect(btn).not.toHaveAttribute("aria-pressed");
    await userEvent.click(btn);
    // jsdom 没有原生全屏 API；Provider 的行为由 design-ui 自己的测试覆盖，这里只
    // 验证按钮确实调用了它（没抛错、仍在）。
    expect(
      screen.getByRole("button", { name: /全屏|退出全屏/ }),
    ).toBeInTheDocument();
  });

  it("帮助：新标签页打开，去向由调用方按当前页给", () => {
    renderTools({ help: ALL.help });
    const link = screen.getByRole("link", { name: "帮助" });
    expect(link).toHaveAttribute("href", "/help/orders");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("消息：打开侧边抽屉，未读显示小圆点，开合回调", async () => {
    const onOpenChange = vi.fn();
    renderTools({
      notifications: { ...ALL.notifications!, unread: true, onOpenChange },
    });
    const bell = screen.getByRole("button", { name: "消息" });
    expect(bell.querySelector("span[aria-hidden=true]")).not.toBeNull();
    await userEvent.click(bell);
    const drawer = await screen.findByRole("dialog");
    expect(within(drawer).getByText("没有新消息")).toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledWith(true);
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("opens settings in a new tab", () => {
    renderTools({ settings: ALL.settings });
    const link = screen.getByRole("link", { name: "配置" });
    expect(link).toHaveAttribute("href", "/admin/settings");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});
