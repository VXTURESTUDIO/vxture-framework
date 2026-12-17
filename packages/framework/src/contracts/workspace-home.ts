/** Product-supplied display data. No task execution, permission or storage authority. */
export interface RecentWorkItem {
  readonly id: string;
  readonly title: string;
  readonly kind: string;
  readonly description?: string;
  readonly href?: string;
  readonly updatedAt: string;
  readonly owner?: { readonly name: string; readonly picture?: string | null };
  readonly assistant?: { readonly name: string; readonly state: "working" | "completed" | "paused"; readonly label: string };
  readonly status: { readonly label: string; readonly tone: "neutral" | "brand" | "info" | "success" | "warning" | "danger" };
  readonly progress?: {
    readonly label: string;
    readonly percent: number;
    readonly stages: readonly { readonly id: string; readonly label: string; readonly state: "complete" | "current" | "pending" }[];
  };
}

export type RecentWorkCollection =
  | { readonly status: "ready"; readonly items: readonly RecentWorkItem[]; readonly more?: boolean }
  | { readonly status: "loading" | "anonymous" | "locked" | "unavailable" };
