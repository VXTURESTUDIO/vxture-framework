"use client";
import {Grid,ViewLayout} from "@vxture/design-system";
import type {WorkspaceBusinessPanelsProps} from "./types.js";
import {WorkspaceHomeSection} from "./WorkspaceHomeLayout.js";

export function WorkspaceBusinessPanels({primary,secondary}:WorkspaceBusinessPanelsProps) {
  if (!primary && !secondary) return null;
  return <WorkspaceHomeSection name="business-insights" label={"\u4e1a\u52a1\u6d1e\u5bdf"}><Grid data-slot="workspace-business-panels" columns={1} gap="lg" className={primary && secondary ? "@4xl:grid-cols-3 items-stretch" : undefined}>
    {primary && <ViewLayout className={secondary ? "min-w-0 @4xl:col-span-2" : "min-w-0"}>{primary}</ViewLayout>}
    {secondary && <ViewLayout className="min-w-0">{secondary}</ViewLayout>}
  </Grid></WorkspaceHomeSection>;
}
