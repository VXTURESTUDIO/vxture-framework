"use client";

import { useEffect, useState } from "react";
import type { ProductTenantEntitlement, ProductTenantGroup, ProductTenantPanel } from "./react.js";

interface ScopeChoice {
  organizationId: string;
  workspaceId: string;
  organizationName: string;
  workspaceName: string;
  kind: "organization" | "personal";
}

const emptyEntitlement: ProductTenantEntitlement = {
  tier: null, quotas: { aiCredits: null, storageBytes: null },
};
const unavailable = { state: "unavailable" } as const;
const keyFor = (organizationId: string, workspaceId: string) => organizationId + ":" + workspaceId;
const id = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);

function isChoice(value: unknown): value is ScopeChoice {
  if (!value || typeof value !== "object") return false;
  const choice = value as Record<string, unknown>;
  return id(choice.organizationId) && id(choice.workspaceId) &&
    typeof choice.organizationName === "string" && !!choice.organizationName.trim() &&
    typeof choice.workspaceName === "string" && !!choice.workspaceName.trim() &&
    (choice.kind === "organization" || choice.kind === "personal");
}

/** Project the C2 workspace pools already authorized for this product. */
export function productTenantQuotas(pools: readonly { metric: string; limit: number; remaining: number }[]): ProductTenantPanel["quotas"] {
  function quota(metric: string) {
    const matched = pools.filter(pool => pool.metric === metric);
    if (!matched.length || matched.some(pool => !Number.isFinite(pool.limit) ||
      !Number.isFinite(pool.remaining) || pool.limit < 0 || pool.remaining > pool.limit)) return null;
    const limit = matched.reduce((sum, pool) => sum + pool.limit, 0);
    const remaining = matched.reduce((sum, pool) => sum + pool.remaining, 0);
    return Number.isFinite(limit) && Number.isFinite(remaining) ? { limit, remaining } : null;
  }
  return { aiCredits: quota("ai.credit"), storageBytes: quota("storage.bytes") };
}

async function readSwitcher(signal: AbortSignal, expectedActiveKey: string | undefined): Promise<ProductTenantPanel["switcher"]> {
  const response = await fetch("/api/tenant-context/options", { cache: "no-store", signal });
  if (!response.ok) return unavailable;
  const data = await response.json();
  if (!Array.isArray(data?.choices) || data.choices.length > 2000 || !data.choices.every(isChoice)) return unavailable;
  const active = data.active;
  const activeKey = id(active?.organizationId) && id(active?.workspaceId) ? keyFor(active.organizationId, active.workspaceId) : "";
  if (expectedActiveKey !== undefined && activeKey !== expectedActiveKey) return unavailable;
  const choices = new Map<string, ScopeChoice>();
  const groups = new Map<string, ProductTenantGroup>();
  for (const choice of data.choices as ScopeChoice[]) {
    const key = keyFor(choice.organizationId, choice.workspaceId);
    if (choices.has(key)) return unavailable;
    choices.set(key, choice);
    const group = groups.get(choice.organizationId) ?? {
      key: choice.organizationId,
      title: choice.organizationName,
      kind: choice.kind,
      options: [],
    };
    groups.set(choice.organizationId, { ...group, options: [...group.options, {
      key, label: choice.workspaceName,
    }] });
  }
  if (!choices.size || activeKey && !choices.has(activeKey)) return unavailable;
  return {
    state: "ready", activeKey, groups: [...groups.values()],
    select(key) {
      const choice = choices.get(key);
      if (!choice || key === activeKey) return;
      const form = document.createElement("form");
      form.hidden = true;
      form.method = "post";
      form.action = "/auth/switch-tenant";
      const fields = {
        organizationId: choice.organizationId,
        workspaceId: choice.workspaceId,
        returnTo: location.pathname + location.search + location.hash,
      };
      for (const [name, value] of Object.entries(fields)) {
        const input = document.createElement("input");
        input.type = "hidden"; input.name = name; input.value = value;
        form.append(input);
      }
      document.body.append(form);
      form.requestSubmit();
    },
  };
}

/** The product supplies trusted resource data and destinations. FW owns scope navigation. */
export function useProductTenantPanel(input: {
  readonly scopeKey: string | null;
  readonly appCenterHref: string;
  readonly tenantInfoHref: string;
  readonly activeOrganizationId?: string | null;
  readonly activeWorkspaceId?: string | null;
  readonly readEntitlement: (signal: AbortSignal, scopeKey: string) => Promise<ProductTenantEntitlement>;
}): ProductTenantPanel {
  const { scopeKey, readEntitlement } = input;
  const expectedActiveKey = input.activeOrganizationId && input.activeWorkspaceId ?
    keyFor(input.activeOrganizationId, input.activeWorkspaceId) : undefined;
  const [entitlement, setEntitlement] = useState<{ key: string; value: ProductTenantEntitlement }>();
  const [switcher, setSwitcher] = useState<{ key: string; value: ProductTenantPanel["switcher"] }>();
  useEffect(() => {
    if (!scopeKey) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
    setEntitlement(undefined);
    setSwitcher(undefined);
    void readEntitlement(signal, scopeKey).then(value => {
      if (!signal.aborted) setEntitlement({ key: scopeKey, value });
    }).catch(() => {});
    void readSwitcher(signal, expectedActiveKey).then(value => {
      if (!signal.aborted) setSwitcher({ key: scopeKey, value });
    }).catch(() => {});
    return () => controller.abort();
  }, [scopeKey, readEntitlement, expectedActiveKey]);
  return {
    appCenterHref: input.appCenterHref, tenantInfoHref: input.tenantInfoHref,
    ...(entitlement?.key === scopeKey ? entitlement.value : emptyEntitlement),
    switcher: switcher?.key === scopeKey ? switcher.value : unavailable,
  };
}
