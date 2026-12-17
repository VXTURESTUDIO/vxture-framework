"use client";
import {MetricGrid,EmptyState} from "@vxture/design-system";
import type {WorkspaceMetricsProps} from "./types.js";
import {navigateLink} from "./shared.js";
import {WorkspaceHomeSection} from "./WorkspaceHomeLayout.js";

export function WorkspaceMetrics({ items, status = "ready", label = "\u91cd\u70b9\u7edf\u8ba1", title = "\u5de5\u4f5c\u4e00\u89c8", description = "\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4", columns = items.length === 3 ? 3 : 4, layout = "strip", onNavigate, copy }: WorkspaceMetricsProps) {
  const labels = { loading: "\u6b63\u5728\u8bfb\u53d6", unavailable: "\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6", anonymous: "\u767b\u5f55\u540e\u67e5\u770b\u7edf\u8ba1", locked: "\u5f53\u524d\u8303\u56f4\u65e0\u6cd5\u67e5\u770b\u7edf\u8ba1", open: "\u67e5\u770b", ...copy };
  if (!items.length) return null;
  if (status === "anonymous" || status === "locked") return <WorkspaceHomeSection name="metrics" label={label} slot="workspace-metrics"><EmptyState title={labels[status]} /></WorkspaceHomeSection>;
  const ready = status === "ready";
  return <WorkspaceHomeSection name="metrics" label={label} slot="workspace-metrics" busy={status === "loading"}>
    <MetricGrid layout={layout} {...(layout === "strip" ? {title, description} : {})} columns={columns} loading={status === "loading"} items={items.map(item => {
      const known = ready && item.value !== null && (typeof item.value !== "number" || Number.isFinite(item.value));
      return { id: item.id, label: item.label, value: known ? item.value : "\u2014", ...(known && item.unit ? {unit: item.unit} : {}),
        ...(ready ? (item.description ? {description: item.description} : {}) : {description: labels[status === "loading" ? "loading" : "unavailable"]}), ...(item.icon ? {icon: item.icon} : {}), tone: known ? item.tone ?? "brand" : "neutral",
        ...(ready && item.href ? { href: item.href, linkTarget: item.linkTarget ?? "value", onLinkClick: navigateLink(onNavigate) } : {}) };
    })} />
  </WorkspaceHomeSection>;
}
