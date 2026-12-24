"use client";
import type { ReactNode } from "react";
import { Button, ViewLayout } from "@vxture/design-system";

export interface SettingsNavigationGroup {
  readonly label: string;
  readonly items: readonly {
    readonly label: string;
    readonly href: string;
    readonly active?: boolean;
  }[];
}

/** Settings navigation and section content; persistence and authority belong to application adapters. */
export interface SettingsPageTemplateProps {
  readonly header?: ReactNode;
  readonly navigation?: ReactNode;
  readonly navigationGroups?: readonly SettingsNavigationGroup[];
  readonly navigationLabel?: string;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly className?: string;
}
export function SettingsPageTemplate({
  header,
  navigation,
  navigationGroups,
  navigationLabel = "Settings sections",
  children,
  footer,
  className,
}: SettingsPageTemplateProps) {
  const groups = navigationGroups?.filter(group => group.items.length > 0);
  const links = groups?.length ? groups.map(group => (
    <div key={group.label} role="group" aria-label={group.label} className="flex min-w-0 flex-col gap-2xs">
      <p className="px-sm text-label-sm text-muted-foreground">{group.label}</p>
      <ul className="flex list-none flex-col gap-2xs p-0">
        {group.items.map(item => (
          <li key={item.href}>
            <Button
              variant={item.active ? "secondary" : "ghost"}
              className="w-full justify-start"
              nativeButton={false}
              render={<a href={item.href} aria-current={item.active ? "page" : undefined} />}
            >
              {item.label}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )) : navigation;

  return <ViewLayout {...(className !== undefined ? { className } : {})}>
    {header}
    <div className="@container w-full min-w-0">
      <div className="flex min-w-0 flex-col gap-xl @3xl:flex-row-reverse @3xl:items-start">
        {links && <nav aria-label={navigationLabel} className="flex min-w-0 flex-col gap-md @3xl:w-64 @3xl:shrink-0">
          {links}
        </nav>}
        <div className="flex min-w-0 flex-1 flex-col gap-xl">{children}{footer}</div>
      </div>
    </div>
  </ViewLayout>;
}
