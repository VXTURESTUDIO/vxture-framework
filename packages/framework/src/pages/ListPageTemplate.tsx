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

export interface ListPageTemplateProps {
  
  readonly header?: React.ReactNode;
  
  readonly summary?: React.ReactNode;
  
  readonly filters?: React.ReactNode;
  
  readonly bulkBar?: React.ReactNode;
  
  readonly table: React.ReactNode;
  
  readonly footer?: React.ReactNode;
  readonly className?: string;
}

export function ListPageTemplate({
  header,
  summary,
  filters,
  bulkBar,
  table,
  footer,
  className,
}: ListPageTemplateProps) {
  return (
    <ViewLayout {...(className !== undefined ? { className } : {})}>
      {header}
      {summary}
      <div className="flex flex-col gap-sm">
        {filters}
        {bulkBar}
        {table}
        {footer}
      </div>
    </ViewLayout>
  );
}
