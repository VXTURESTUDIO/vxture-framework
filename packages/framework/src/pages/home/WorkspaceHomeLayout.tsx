"use client";
/** Homepage-only assembly. Horizontal width and safe insets belong to the host shell. */
import type { ReactNode } from "react";
import { Section, ViewLayout, type SectionProps } from "@vxture/design-system";

export type WorkspaceHomeSectionName = "introduction" | "metrics" | "recent-work" | "business-insights" | "intelligent-collaboration" | "links" | "supplement";
export interface WorkspaceHomeSectionProps extends Pick<SectionProps, "title" | "description" | "icon" | "action"> {
  readonly name: WorkspaceHomeSectionName;
  readonly label: string;
  readonly children: ReactNode;
  readonly slot?: string;
  readonly busy?: boolean;
}

/** Every homepage band has the same semantic body, inherited width and zero outer inset. */
export function WorkspaceHomeSection({ name, label, title, description, icon, action, children, slot = "workspace-home-section", busy }: WorkspaceHomeSectionProps) {
  return <Section data-slot={slot} data-home-section={name} aria-label={label} aria-busy={busy}
    headerVariant="plain" className="@container w-full min-w-0"
    {...(title !== undefined ? {title} : {})} {...(description !== undefined ? {description} : {})}
    {...(icon !== undefined ? {icon} : {})} {...(action !== undefined ? {action} : {})}>
    {children}
  </Section>;
}

/** Page chooses order and presence. This component does not fetch data or set page padding. */
export function WorkspaceHomeLayout({children}: {readonly children:ReactNode}) {
  return <ViewLayout data-slot="workspace-home" className="@container w-full min-w-0">{children}</ViewLayout>;
}
