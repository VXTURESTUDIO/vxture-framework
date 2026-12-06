"use client";
/**
 * App-owned page recipe, composed only from public DS primitives.
 * @package @vxturestudio/app-framework
 * @layer Presentation
 * @category pages
 * @author AI-Generated
 * @date 2026-12-06
 */


import * as React from "react";
import { ViewLayout } from "@vxture/design-system";

export interface DashboardTemplateProps {
  
  readonly header?: React.ReactNode;
  
  readonly metrics?: React.ReactNode;
  
  readonly entries?: React.ReactNode;
  
  readonly children?: React.ReactNode;
  readonly className?: string;
}

export function DashboardTemplate({
  header,
  metrics,
  entries,
  children,
  className,
}: DashboardTemplateProps) {
  return (
    <ViewLayout {...(className !== undefined ? { className } : {})}>
      {header}
      {metrics}
      {entries}
      {children}
    </ViewLayout>
  );
}
