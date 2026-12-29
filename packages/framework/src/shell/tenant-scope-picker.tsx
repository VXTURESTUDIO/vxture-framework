"use client";

import type { ReactElement } from "react";
import { Badge, ShellScopePanel, type ShellScopeGroup } from "@vxture/design-system";
import type { ProductTenantPanel } from "./react.js";

export function tenantScopeLabel(locale: string) {
  return locale === "zh-CN" ? "\u5207\u6362\u79df\u6237" : "Switch tenant";
}

export function TenantScopePicker({ locale, switcher, trigger, placement, open, onOpenChange, onSelecting, logoAsset }: {
  readonly locale: string;
  readonly switcher: ProductTenantPanel["switcher"];
  readonly trigger: ReactElement;
  readonly placement?: "adjacent";
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly onSelecting?: () => void;
  readonly logoAsset?: (src: string) => string;
}) {
  const word = (en: string, cn: string) => locale === "zh-CN" ? cn : en;
  const tenantScopeGroups: ShellScopeGroup[] = switcher?.state === "ready" ? switcher.groups.map(group => {
    const fullName = group.title.trim();
    const title = group.shortName?.trim() || fullName;
    return {
      key: group.key,
      title,
      titleTooltip: title !== fullName ? fullName : undefined,
      logoSrc: group.logoSrc ? logoAsset?.(group.logoSrc) ?? group.logoSrc : undefined,
      icon: group.kind === "personal" ? "user" : "buildings",
      titleAside: <Badge>{group.kind === "personal" ? word("Personal", "\u4e2a\u4eba") : word("Organization", "\u7ec4\u7ec7")}</Badge>,
      options: group.options.map(({ key, label, disabled, isDefault }) => ({
        key, label,
        disabled, icon: "folder",
        ...(isDefault ? { description: word("Default after sign-in", "\u767b\u5f55\u540e\u9ed8\u8ba4\u8fdb\u5165") } : {}),
      })),
    };
  }) : [];
  const tenantScopeStatus = <p role="status" className="text-body-small text-muted-foreground">
      {switcher?.state === "loading" ? word("Loading tenant choices", "\u6b63\u5728\u8bfb\u53d6\u79df\u6237\u9009\u9879")
        : switcher?.state === "empty" ? word("No available tenants and workspaces", "\u6ca1\u6709\u53ef\u7528\u7684\u79df\u6237\u548c\u5de5\u4f5c\u7a7a\u95f4")
        : word("Tenant choices are unavailable", "\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\u79df\u6237\u9009\u9879")}
    </p>;
  return <ShellScopePanel
    ariaLabel={tenantScopeLabel(locale)}
    {...(placement ? { placement } : {})}
    {...(open !== undefined ? { open } : {})}
    {...(onOpenChange ? { onOpenChange } : {})}
    trigger={trigger} groups={tenantScopeGroups} emptyContent={tenantScopeStatus}
    value={switcher.state === "ready" ? switcher.activeKey : undefined}
    onSelect={key => {
      if (switcher.state !== "ready" || key === switcher.activeKey ||
          !switcher.groups.some(group => group.options.some(option => option.key === key && !option.disabled))) return;
      onSelecting?.();
      switcher.select(key);
    }} />;
}
