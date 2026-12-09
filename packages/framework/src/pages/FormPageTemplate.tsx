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
import { cn } from "@vxture/design-system";

import { ViewLayout } from "@vxture/design-system";

export interface FormPageTemplateProps {
  
  readonly header?: React.ReactNode;
  
  readonly children: React.ReactNode;
  
  readonly footer?: React.ReactNode;
  
  readonly sticky?: boolean;
  readonly className?: string;
}

export function FormPageTemplate({
  header,
  children,
  footer,
  sticky = false,
  className,
}: FormPageTemplateProps) {
  return (
    <ViewLayout {...(className !== undefined ? { className } : {})}>
      {header}
      <div className="flex w-full flex-col gap-xl">
        {children}
        {footer ? (
          <div
            className={cn(
              "flex flex-wrap items-center justify-end gap-sm px-lg pt-lg",
              sticky
                ? "sticky bottom-0 rounded-t-xl bg-card pb-lg shadow-sticky ring-1 ring-border"
                : "border-t border-dashed border-border",
            )}
          >
            {footer}
          </div>
        ) : null}
      </div>
    </ViewLayout>
  );
}
