"use client";
import type { ReactNode } from "react";
import { Button, Grid, Icon, PanelCard, Section, ViewLayout, type IconName } from "@vxture/design-system";

export interface SettingsNavigationGroup {
  readonly label: string;
  readonly items: readonly {
    readonly label: string;
    readonly href: string;
    readonly active?: boolean;
  }[];
}

export interface SettingsOverviewItem {
  readonly href: string;
  readonly label: string;
  readonly icon: IconName;
  readonly description?: string;
  readonly summary?: ReactNode;
}

/** Configuration content inside ProductShellPage and its DS workspace sidebar. */
export interface SettingsPageTemplateProps {
  readonly header?: ReactNode;
  /** @deprecated Use ProductShellPage sidebar sections for configuration navigation. */
  readonly navigation?: ReactNode;
  /** @deprecated Use ProductShellPage sidebar sections for configuration navigation. */
  readonly navigationGroups?: readonly SettingsNavigationGroup[];
  /** @deprecated Applies to the legacy inline navigation. */
  readonly navigationLabel?: string;
  readonly overviewItems?: readonly SettingsOverviewItem[];
  readonly children?: ReactNode;
  readonly footer?: ReactNode;
  readonly className?: string;
}
export function SettingsPageTemplate({
  header,
  navigation,
  navigationGroups,
  navigationLabel = "Settings sections",
  overviewItems,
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

  const content = <>
    {!!overviewItems?.length && <Section>
      <Grid columns={1} gap="sm" className="sm:grid-cols-2 xl:grid-cols-3">
        {overviewItems.map(({ href, label, icon, description, summary }) => (
          <a key={href} href={href} className="min-w-0 no-underline">
            <PanelCard level={2} className="h-full" title={label} icon={icon}
              {...(description !== undefined ? { description } : {})}>
              <span className="flex items-center justify-end gap-md">
                {summary != null && <span className="mr-auto text-body-small text-muted-foreground">{summary}</span>}
                <Icon name="arrow-right" size="xs" />
              </span>
            </PanelCard>
          </a>
        ))}
      </Grid>
    </Section>}
    {children}
    {footer}
  </>;

  return <ViewLayout {...(className !== undefined ? { className } : {})}>
    {header}
    {links ? <div className="@container w-full min-w-0">
      <div className="flex min-w-0 flex-col gap-xl @3xl:flex-row-reverse @3xl:items-start">
        <nav aria-label={navigationLabel} className="flex min-w-0 flex-col gap-md @3xl:w-64 @3xl:shrink-0">{links}</nav>
        <div className="flex min-w-0 flex-1 flex-col gap-xl">{content}</div>
      </div>
    </div> : content}
  </ViewLayout>;
}
