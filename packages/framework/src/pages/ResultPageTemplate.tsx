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
import type { IconName } from "@vxture/design-system";
import { cn } from "@vxture/design-system";
import { EmptyState } from "@vxture/design-system";
import { toneEdgeClasses, toneIcons, type Tone } from "@vxture/design-system";

export interface ResultPageTemplateProps {
  
  readonly tone?: Tone;
  
  readonly icon?: IconName;
  readonly title: React.ReactNode;
  readonly description?: React.ReactNode;
  
  readonly actions?: React.ReactNode;
  readonly className?: string;
}

export function ResultPageTemplate({
  tone = "neutral",
  icon,
  title,
  description,
  actions,
  className,
}: ResultPageTemplateProps) {
  const iconName = icon ?? toneIcons[tone];
  return (
    <div
      className={cn(
        "flex min-h-full w-full flex-col items-center justify-center p-xl",
        className,
      )}
    >
      <EmptyState
        className={cn(
          "w-full max-w-content-narrow-lg border-t-medium",
          toneEdgeClasses[tone],
        )}
        {...(iconName ? { icon: iconName } : {})}
        title={title}
        {...(description !== undefined ? { description } : {})}
        {...(actions !== undefined ? { action: actions } : {})}
      />
    </div>
  );
}
