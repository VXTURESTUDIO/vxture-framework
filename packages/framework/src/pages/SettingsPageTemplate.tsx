"use client";
import type { ReactNode } from "react";
import { ViewLayout } from "@vxture/design-system";

/** Settings navigation and section content; persistence and authority belong to application adapters. */
export interface SettingsPageTemplateProps {
  readonly header?: ReactNode;
  readonly navigation?: ReactNode;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly className?: string;
}
export function SettingsPageTemplate({ header, navigation, children, footer, className }: SettingsPageTemplateProps) {
  return <ViewLayout {...(className !== undefined ? { className } : {})}>
    {header}
    <div className="flex w-full items-start gap-xl">
      {navigation && <nav aria-label="Settings sections" className="flex shrink-0 flex-col gap-sm">{navigation}</nav>}
      <div className="flex min-w-0 flex-1 flex-col gap-xl">{children}{footer}</div>
    </div>
  </ViewLayout>;
}
