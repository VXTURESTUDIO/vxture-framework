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

export interface DetailPageTemplateProps {
  
  readonly header?: React.ReactNode;
  
  readonly children: React.ReactNode;
  
  readonly aside?: React.ReactNode;
  readonly className?: string;
}

export function DetailPageTemplate({
  header,
  children,
  aside,
  className,
}: DetailPageTemplateProps) {
  return (
    <ViewLayout {...(className !== undefined ? { className } : {})}>
      {header}
      {aside ? (
        <div className="flex flex-col gap-lg lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 flex-col gap-xl">{children}</div>
          <aside className="w-full lg:max-w-panel-sm lg:shrink-0">
            {aside}
          </aside>
        </div>
      ) : (

        children
      )}
    </ViewLayout>
  );
}
