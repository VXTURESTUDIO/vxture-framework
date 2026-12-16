"use client";
import {Grid,WorkCard,UserAvatar,AgentAvatar,Button,Icon,Card,CardHeader,CardTitle,CardDescription,type ActionMenuItem} from "@vxture/design-system";
import type {RecentWorkItem,RecentWorkCollection} from "../../contracts/workspace-home.js";
import type {WorkspaceHomePageProps} from "./types.js";
import {defaultCopy,navigateLink} from "./shared.js";
import {WorkspaceHomeSection} from "./WorkspaceHomeLayout.js";

export function RecentWorkGrid({ items, locale = "zh-CN", timeZone = "UTC", onNavigate, workMenu, openLabel = defaultCopy.open, menuLabel = defaultCopy.menu }: {
  readonly items: readonly RecentWorkItem[]; readonly locale?: string; readonly timeZone?: string;
  readonly onNavigate?: (href: string) => void;
  readonly workMenu?: (item: RecentWorkItem) => readonly ActionMenuItem[];
  readonly openLabel?: string; readonly menuLabel?: string;
}) {
  const formatter = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone });
  return <Grid columns={1} gap="lg" className="@xl:grid-cols-2 @5xl:grid-cols-3">{items.map(item => {
    const date = new Date(item.updatedAt);
    const updatedLabel = Number.isNaN(date.getTime()) ? "\u2014" : formatter.format(date);
    const menuItems = workMenu?.(item);
    return <WorkCard key={item.id} title={item.title} category={item.kind} status={item.status}
      {...(item.description ? { description: item.description } : {})}
      {...(item.href ? { href: item.href, onOpen: navigateLink(onNavigate) } : {})}
      participants={<>
        {item.owner && <span className="inline-flex min-w-0 items-center gap-xs"><UserAvatar src={item.owner.picture ?? null} alt={item.owner.name} className="size-icon-lg" /><span className="truncate">{item.owner.name}</span></span>}
        {item.assistant && <span className="inline-flex min-w-0 items-center gap-xs"><AgentAvatar size="sm" state={item.assistant.state} /><span className="truncate">{item.assistant.name}{" \u00b7 "}{item.assistant.label}</span></span>}
      </>}
      {...(item.progress ? { progress: { ...item.progress, running: item.assistant?.state === "working" } } : {})}
      updatedAt={item.updatedAt} updatedLabel={updatedLabel} openLabel={openLabel}
      {...(menuItems?.length ? { menu: { label: menuLabel, items: menuItems } } : {})} />;
  })}</Grid>;
}

export function WorkspaceRecentWork({ recentWork, allWorkHref, locale = "zh-CN", timeZone = "UTC", copy, onNavigate, workMenu }: Omit<Pick<WorkspaceHomePageProps, "recentWork" | "allWorkHref" | "locale" | "timeZone" | "copy" | "onNavigate" | "workMenu">, "recentWork"> & { readonly recentWork: RecentWorkCollection }) {
  const labels = { ...defaultCopy, ...copy };
  const state = recentWork.status === "ready" ? "empty" : recentWork.status;
  return <WorkspaceHomeSection name="recent-work" slot="workspace-recent-work" label={labels.recentTitle} title={labels.recentTitle} icon="timer" description={labels.recentDescription} busy={recentWork.status === "loading"}
      action={allWorkHref && recentWork.status === "ready" && recentWork.items.length > 0 ? <Button variant="ghost" nativeButton={false} render={<a href={allWorkHref} onClick={navigateLink(onNavigate)} />}>{labels.allWork}<Icon name="arrow-right" size="sm" aria-hidden="true" /></Button> : undefined}>
    {recentWork.status === "ready" && recentWork.items.length > 0
      ? <RecentWorkGrid items={recentWork.items.slice(0, 6)} locale={locale} timeZone={timeZone} {...(onNavigate ? { onNavigate } : {})} {...(workMenu ? { workMenu } : {})} openLabel={labels.open} menuLabel={labels.menu} />
      : <Card role="status"><CardHeader><CardTitle>{labels[state]}</CardTitle><CardDescription>{labels[`${state}Description`]}</CardDescription></CardHeader></Card>}
  </WorkspaceHomeSection>;
}
