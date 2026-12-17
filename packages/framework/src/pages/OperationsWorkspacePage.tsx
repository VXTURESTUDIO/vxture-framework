"use client";
import type { ReactNode } from "react";
import {
  ViewLayout,
  ViewHeader,
  DataTable,
  EmptyState,
} from "@vxture/design-system";
import type { ProductCapabilityDefinition } from "../contracts/capabilities.js";
import type { OperationsOverviewAdapter } from "../contracts/operations-overview.js";
import type { OperationsDiagnosticsAdapter } from "./OperationsDiagnosticsPage.js";
import { OperationsOverviewPage } from "./OperationsOverviewPage.js";
import {
  ProductCapabilitiesPage,
  type ProductCapabilitiesAdapter,
} from "./ProductCapabilitiesPage.js";
import {
  ProductAuditWorkspace,
  type ProductAuditAdapter,
} from "./ProductAuditWorkspace.js";
export type OperationsConfigurationSection =
  "general" | "capabilities" | "runtime" | "versions";
export type OperationsWorkspaceView =
  | "overview"
  | "capabilities"
  | "content"
  | "configuration"
  | "permissions"
  | "audit";
const titles = {
  overview: "\u8fd0\u8425\u6982\u89c8",
  capabilities: "\u4ea7\u54c1\u80fd\u529b",
  content: "\u4ea7\u54c1\u5185\u5bb9",
  configuration: "\u4ea7\u54c1\u914d\u7f6e",
  permissions: "\u8fd0\u8425\u6743\u9650",
  audit: "\u64cd\u4f5c\u5ba1\u8ba1",
};
/** Compatibility assembly. Prefer independent workspaces; missing ports expose no fake actions. */
export function OperationsWorkspacePage({
  view,
  navigate,
  capabilities,
  overviewAdapter,
  capabilitiesAdapter,
  auditAdapter,
  workspaces,
}: {
  view: OperationsWorkspaceView;
  navigate: (view: string) => void;
  /** Legacy read-only declarations; these are not effective runtime states. */
  capabilities?: readonly ProductCapabilityDefinition[];
  configurationSection?: OperationsConfigurationSection;
  /** @deprecated Integration verification belongs to OperationsDiagnosticsPage. */
  diagnosticsAdapter?: OperationsDiagnosticsAdapter;
  overviewAdapter?: OperationsOverviewAdapter;
  capabilitiesAdapter?: ProductCapabilitiesAdapter;
  auditAdapter?: ProductAuditAdapter;
  workspaces?: Partial<Record<OperationsWorkspaceView, ReactNode>>;
}) {
  if (workspaces?.[view]) return <>{workspaces[view]}</>;
  if (view === "overview" && overviewAdapter)
    return (
      <OperationsOverviewPage adapter={overviewAdapter} navigate={navigate} />
    );
  if (view === "capabilities" && capabilitiesAdapter)
    return (
      <ProductCapabilitiesPage
        adapter={capabilitiesAdapter}
        onConfigure={(d) =>
          navigate("config-capabilities?capability=" + encodeURIComponent(d.id))
        }
        onEntry={navigate}
      />
    );
  if (view === "audit" && auditAdapter)
    return <ProductAuditWorkspace adapter={auditAdapter} />;
  return (
    <ViewLayout>
      <ViewHeader
        title={titles[view]}
        icon={view === "capabilities" ? "squares-four" : "settings"}
      />
      {view === "capabilities" && capabilities ? (
        <DataTable
          rows={capabilities}
          rowKey={(r) => r.id}
          columns={[
            {
              id: "name",
              header: "\u80fd\u529b\u5b9a\u4e49",
              cell: (r) => r.label,
            },
            {
              id: "category",
              header: "\u4e1a\u52a1\u5206\u7c7b",
              cell: (r) => r.category,
            },
            {
              id: "version",
              header: "\u5b9a\u4e49\u7248\u672c",
              cell: (r) => r.version,
            },
          ]}
          empty={<EmptyState title={"\u6682\u65e0\u80fd\u529b\u5b9a\u4e49"} />}
        />
      ) : (
        <EmptyState
          title={"\u8be5\u5de5\u4f5c\u53f0\u5c1a\u672a\u88c5\u914d"}
          description={
            "\u8bf7\u7531\u4ea7\u54c1\u7ed1\u5b9a\u5bf9\u5e94\u7684\u6570\u636e\u3001\u6743\u9650\u4e0e\u5b58\u50a8\u9002\u914d\u5668\u3002"
          }
        />
      )}
    </ViewLayout>
  );
}
