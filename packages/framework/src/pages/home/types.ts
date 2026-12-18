import type * as React from "react";
import type {HeroBannerProps,IconName,ActionMenuItem,StatusBadgeTone,MetricGridProps} from "@vxture/design-system";
import type {RecentWorkCollection,RecentWorkItem} from "../../contracts/workspace-home.js";
import type {HeadlineSettings} from "../../client/headline-rotation.js";
import type {defaultCopy} from "./shared.js";
export type WorkspaceHomeCopy = {readonly [K in keyof typeof defaultCopy]:string};

export interface WorkspaceHomeAction { readonly id: string; readonly label: string; readonly href: string; readonly icon?: IconName; readonly secondary?: boolean }

export interface WorkspaceHomePageProps {
  readonly hero: Omit<HeroBannerProps, "actions"> & { readonly actions?: readonly WorkspaceHomeAction[] };
  readonly recentWork?: RecentWorkCollection;
  readonly metrics?: WorkspaceMetricsProps;
  readonly quickActions?: WorkspaceHomeLinksProps;
  readonly shortcuts?: WorkspaceHomeLinksProps;
  readonly businessPanels?: WorkspaceBusinessPanelsProps;
  readonly recommendedAgents?: WorkspaceRecommendedAgentsProps;
  readonly allWorkHref?: string;
  readonly locale?: string;
  /** Explicit zone keeps server/client timestamps identical. */
  readonly timeZone?: string;
  readonly copy?: Partial<WorkspaceHomeCopy>;
  readonly onNavigate?: (href: string) => void;
  readonly workMenu?: (item: RecentWorkItem) => readonly ActionMenuItem[];
  readonly headlineRotation?: { readonly settings: HeadlineSettings; readonly storageKey: string };
  readonly summary?: React.ReactNode;
  readonly children?: React.ReactNode;
}

export interface WorkspaceMetric {
  readonly id: string;
  readonly label: string;
  readonly value: string | number | null;
  readonly unit?: string;
  readonly description?: string;
  readonly icon?: IconName;
  readonly tone?: StatusBadgeTone;
  readonly href?: string;
  /** The drill-in uses the number by default; products may choose the label. */
  readonly linkTarget?: "label" | "value";
}

export interface WorkspaceMetricsProps {
  readonly items: readonly WorkspaceMetric[];
  readonly status?: "ready" | "loading" | "unavailable" | "anonymous" | "locked";
  readonly label?: string;
  readonly title?: string;
  readonly description?: string;
  readonly columns?: MetricGridProps["columns"];
  readonly layout?: "strip" | "summary";
  readonly onNavigate?: (href: string) => void;
  readonly copy?: Partial<{ loading: string; unavailable: string; anonymous: string; locked: string; open: string }>;
}

export interface WorkspaceHomeLink {
  readonly id: string;
  readonly title: string;
  readonly description?: string;
  readonly icon: IconName;
  readonly href: string;
}

export interface WorkspaceHomeLinksProps {
  readonly items: readonly WorkspaceHomeLink[];
  readonly title?: string;
  readonly description?: string;
  readonly icon?: IconName;
  /** Hosts supply only links visible in the current authorization context. */
  readonly onNavigate?: (href: string) => void;
}

export interface WorkspaceBusinessPanelsProps { readonly primary?: React.ReactNode; readonly secondary?: React.ReactNode }

export interface WorkspaceRecommendedAgent {
  readonly id:string;
  readonly name:string;
  readonly description:string;
  readonly href:string;
  readonly picture?:string;
}

export interface WorkspaceRecommendedAgentsProps {
  readonly items:readonly WorkspaceRecommendedAgent[];
  readonly title?:string;
  readonly onNavigate?:(href:string)=>void;
}
