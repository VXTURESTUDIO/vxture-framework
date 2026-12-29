"use client";

import { useEffect, useState } from "react";
import { navigateProductSession } from "../client/session-navigation.js";
import type { ProductTenantEntitlement, ProductTenantGroup, ProductTenantPanel } from "./react.js";

interface ScopeChoice {
  organizationId: string;
  workspaceId: string;
  organizationName: string;
  organizationShortName?: string | null;
  workspaceName: string;
  kind: "organization" | "personal";
  isDefault?: boolean;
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
    (choice.organizationShortName == null || typeof choice.organizationShortName === "string") &&
    typeof choice.workspaceName === "string" && !!choice.workspaceName.trim() &&
    (choice.isDefault === undefined || typeof choice.isDefault === "boolean") &&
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

async function readSwitcher(signal: AbortSignal, expectedActiveKey: string | undefined, destination: string | undefined, reportFailure: (failed: boolean) => void): Promise<ProductTenantPanel["switcher"]> {
  const response = await fetch("/api/tenant-context/options", { cache: "no-store", signal });
  if (!response.ok) return unavailable;
  const data = await response.json();
  if (!Array.isArray(data?.choices) || data.choices.length > 2000 || !data.choices.every(isChoice)) return unavailable;
  const active = data.active;
  const activeKey = id(active?.organizationId) && id(active?.workspaceId) ? keyFor(active.organizationId, active.workspaceId) : "";
  if (expectedActiveKey !== undefined && activeKey !== expectedActiveKey) return unavailable;
  if (!data.choices.length) return { state: "empty" };
  const choices = new Map<string, ScopeChoice>();
  const groups = new Map<string, ProductTenantGroup>();
  for (const choice of data.choices as ScopeChoice[]) {
    const key = keyFor(choice.organizationId, choice.workspaceId);
    if (choices.has(key)) return unavailable;
    choices.set(key, choice);
    const shortName = choice.organizationShortName?.trim();
    const group = groups.get(choice.organizationId) ?? {
      key: choice.organizationId,
      title: choice.organizationName,
      ...(shortName ? { shortName } : {}),
      kind: choice.kind,
      options: [],
    };
    groups.set(choice.organizationId, { ...group, options: [...group.options, {
      key, label: choice.workspaceName, ...(choice.isDefault ? { isDefault: true } : {}),
    }] });
  }
  if (activeKey && !choices.has(activeKey)) return unavailable;
  let switching = false;
  return {
    state: "ready", activeKey, groups: [...groups.values()],
    select(key) {
      const choice = choices.get(key);
      if (!choice || key === activeKey || switching) return;
      switching = true;
      reportFailure(false);
      const fields = new URLSearchParams({
        organizationId: choice.organizationId,
        workspaceId: choice.workspaceId,
        returnTo: destination ?? (location.pathname + location.search + location.hash),
      });
      void navigateProductSession("customer", "switch-tenant", fields).catch(() => {
        switching = false;
        reportFailure(true);
      });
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
}): ProductTenantPanel & { readonly switchFailed: boolean } {
  const { scopeKey, readEntitlement } = input;
  const expectedActiveKey = input.activeOrganizationId && input.activeWorkspaceId ?
    keyFor(input.activeOrganizationId, input.activeWorkspaceId) : undefined;
  const { switcher, switchFailed } = useProductTenantSwitcher(scopeKey, expectedActiveKey);
  const [entitlement, setEntitlement] = useState<{ key: string; value: ProductTenantEntitlement }>();
  useEffect(() => {
    if (!scopeKey) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
    setEntitlement(undefined);
    void readEntitlement(signal, scopeKey).then(value => {
      if (!signal.aborted) setEntitlement({ key: scopeKey, value });
    }).catch(() => {});
    return () => controller.abort();
  }, [scopeKey, readEntitlement]);

  return {
    appCenterHref: input.appCenterHref, tenantInfoHref: input.tenantInfoHref,
    ...(entitlement?.key === scopeKey ? entitlement.value : emptyEntitlement),
    switcher, switchFailed,
  };
}

export function useProductTenantSwitcher(scopeKey: string | null, expectedActiveKey?: string, destination?: string) {
  const [switcher, setSwitcher] = useState<{ key: string; value: ProductTenantPanel["switcher"] }>();
  const [switchFailed, setSwitchFailed] = useState(false);
  useEffect(() => {
    if (!scopeKey) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
    setSwitcher(undefined);
    setSwitchFailed(false);
    void readSwitcher(signal, expectedActiveKey, destination, failed => {
      if (!controller.signal.aborted) setSwitchFailed(failed);
    }).then(value => {
      if (!controller.signal.aborted) setSwitcher({ key: scopeKey, value: signal.aborted ? unavailable : value });
    }).catch(() => {
      if (!controller.signal.aborted) setSwitcher({ key: scopeKey, value: unavailable });
    });
    return () => controller.abort();
  }, [scopeKey, expectedActiveKey, destination]);
  return {
    switcher: switcher?.key === scopeKey ? switcher.value : scopeKey ? { state: "loading" } as const : unavailable,
    switchFailed,
  };
}
