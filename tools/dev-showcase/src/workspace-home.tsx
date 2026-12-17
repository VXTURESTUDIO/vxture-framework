"use client";
/** The home remains its own page; recent cards project the same host-owned work objects. */
import { useEffect, useState } from "react";
import { WorkspaceHomeLayout, WorkspaceHomeHero, WorkspaceMetrics, WorkspaceRecentWork, WorkspaceBusinessPanels, WorkspaceRecommendedAgents, type WorkspaceMetric, type WorkspaceHomePageProps, type WorkspaceRecommendedAgentsProps } from "@vxturestudio/app-framework/pages/react";
import { DEFAULT_WORKFLOW_QUERY, workflowHref } from "@vxturestudio/app-framework/pages";
import type { RecentWorkItem, RecentWorkCollection } from "@vxturestudio/app-framework/contracts";
import {usePageAi} from "./ai-composition";
import { useWorkSample } from "./work-client";
import { statusLabels } from "./work-model";
import { Section, Card, CardContent, FactList, PanelList, PanelItem, TableTitleCell, StatusBadge, Icon, type ActionMenuItem } from "@vxture/design-system";
export function FrameWorkspaceHome({ collectionState, navigate }: {
    collectionState: string | null;
    navigate: (href: string) => void;
}) {
    const ai=usePageAi();
    const { controller, snapshot, failed } = useWorkSample("normal", 6);
    const [notice, setNotice] = useState(""), [now, setNow] = useState<Date | null>(null);
    useEffect(() => { if (controller)
        void controller.list(DEFAULT_WORKFLOW_QUERY); }, [controller]);
    useEffect(() => { const sync = () => setNow(new Date()); sync(); const timer = window.setInterval(sync, 60000); return () => window.clearInterval(timer); }, []);
    const year = now ? new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Asia/Shanghai" }).format(now) : null;
    const tones = { draft: "neutral", ready: "info", running: "brand", completed: "success", failed: "danger" } as const;
    const items: RecentWorkItem[] = (snapshot?.collection.data?.items ?? []).map(item => ({ id: item.id, title: item.title, kind: "\u5de5\u4f5c\u8ba1\u5212", description: item.description, updatedAt: item.updatedAt, href: workflowHref("/frame/work", "detail", DEFAULT_WORKFLOW_QUERY, item.id), owner: { name: item.owner }, status: { label: statusLabels[item.status], tone: tones[item.status] } }));
    const data = snapshot?.collection;
    const collection: RecentWorkCollection = collectionState === "empty" ? { status: "ready", items: [] } : ['loading', 'anonymous', 'locked', 'unavailable'].includes(collectionState ?? "") ? { status: collectionState as "loading" | "anonymous" | "locked" | "unavailable" } : failed || data?.status === "unavailable" ? { status: "unavailable" } : data?.status === "denied" ? { status: "locked" } : data?.status === "ready" ? { status: "ready", items, more: true } : { status: "loading" };
    // Only a complete authorized collection supports local status aggregates. Never count a partial page as a total.
    const complete = data?.status === "ready" && data.data !== null && data.data?.items.length === data.data?.total;
    const metricItems: WorkspaceMetric[] = [
      { id: "all", label: "\u5168\u90e8\u5de5\u4f5c", value: collection.status === "ready" ? collectionState === "empty" ? 0 : data?.data?.total ?? null : null, unit: "\u9879", icon: "folder", tone: "brand", description: "\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4", href: "/frame/work" },
      ...([{ id: "ready", label: "\u5f85\u6267\u884c", icon: "timer", tone: "info" }, { id: "running", label: "\u8fdb\u884c\u4e2d", icon: "play", tone: "warning" }, { id: "completed", label: "\u5df2\u5b8c\u6210", icon: "check", tone: "success" }] as const).map(metric => ({ ...metric, value: collectionState === "empty" ? 0 : complete ? data!.data!.items.filter(item => item.status === metric.id).length : null, unit: "\u9879", description: complete || collectionState === "empty" ? "\u5f53\u524d\u7a7a\u95f4\u5de5\u4f5c\u72b6\u6001" : "\u5c1a\u672a\u53d6\u5f97\u5b8c\u6574\u7edf\u8ba1", href: workflowHref("/frame/work", "collection", { ...DEFAULT_WORKFLOW_QUERY, status: metric.id }) })),
    ];
    const hero:WorkspaceHomePageProps["hero"] = { eyebrow: <><span className="text-primary">{"\u5de5\u4f5c\u603b\u89c8"}</span>{year && <span className="text-body-small text-muted-foreground">Y{year}</span>}</>, icon: "sparkles", title: "\u628a\u8ba1\u5212\u53d8\u6210\u4eca\u5929\u7684\u884c\u52a8", description: "\u5148\u770b\u5168\u8c8c\uff0c\u518d\u505a\u5224\u65ad\uff1b\u9700\u8981\u52a8\u624b\u65f6\uff0c\u53eb\u4e0a\u5c0f\u5f71\u3002", actions: [{ id: "start", label: "\u5f00\u59cb\u5bf9\u8bdd", href: "/ai", icon: "sparkles" }, { id: "resume", label: "\u67e5\u770b\u4e0a\u6b21\u8bb0\u5f55", href: items[0]?.href ?? "/frame/work", secondary: true }] };
    const businessPanels = {
        primary:<Section headerVariant="plain" className="h-full" title={"\u5de5\u4f5c\u8fdb\u5c55"} icon="graph"><Card appearance="brand" className="flex-1"><CardContent>
          <FactList facts={[
            {label:"\u5de5\u4f5c\u603b\u91cf",icon:"folder",value:collection.status === "ready" ? collectionState === "empty" ? 0 : data?.data?.total ?? "\u2014" : "\u2014"},
            ...([{id:"ready",label:"\u5f85\u6267\u884c",icon:"timer"},{id:"draft",label:"\u5f85\u5b8c\u5584\u8349\u7a3f",icon:"edit"},{id:"completed",label:"\u5df2\u5b8c\u6210",icon:"check"}] as const).map(item=>({label:item.label,icon:item.icon,value:collection.status === "ready" && collectionState === "empty" ? 0 : collection.status === "ready" && complete ? data!.data!.items.filter(row=>row.status===item.id).length : "\u2014"})),
          ]}/>
        </CardContent></Card></Section>,
        secondary:<Section headerVariant="plain" className="h-full" title={"\u503c\u5f97\u5173\u6ce8"} icon="eye"><Card appearance="brand" className="flex-1"><CardContent>
          <PanelList empty={collection.status === "ready" ? "\u6682\u65e0\u5f85\u8ddf\u8fdb\u5de5\u4f5c" : "\u5f53\u524d\u8303\u56f4\u5c1a\u65e0\u53ef\u7528\u5de5\u4f5c\u6570\u636e"}>
            {collection.status === "ready" && collection.items.filter(item=>item.status?.tone!=="success").slice(0,4).map(item=><PanelItem key={item.id} lead={<Icon name="clipboard" size="sm"/>}
              main={<TableTitleCell title={item.title} description={item.description} onTitleClick={()=>navigate(item.href!)} />}
              trail={<StatusBadge tone={item.status?.tone ?? "neutral"}>{item.status?.label}</StatusBadge>}/>)}
          </PanelList>
        </CardContent></Card></Section>,
      };
    const recommendedAgents:WorkspaceRecommendedAgentsProps = {items:collection.status === "ready" ? [{id:"primary",name:"\u5c0f\u5f71",description:"\u68b3\u7406\u601d\u8def\u3001\u62c6\u89e3\u4efb\u52a1\uff0c\u4e0e\u4f60\u4e00\u8d77\u63a8\u8fdb\u5de5\u4f5c\u3002",href:"/ai"}] : []};
    const onNavigate=(href:string)=>href==="/ai" ? ai?.open({key:"general",label:"\u81ea\u7531\u5bf9\u8bdd",revision:null},"dock") : navigate(href);
    const workMenu=(item:RecentWorkItem):readonly ActionMenuItem[] => [
      {id:"open",label:"\u67e5\u770b\u8be6\u60c5",icon:"folder",onSelect:()=>navigate(item.href!)},
      {id:"copy",label:"\u590d\u5236\u6807\u9898",icon:"copy",onSelect:()=>void navigator.clipboard.writeText(item.title).then(()=>setNotice("\u5df2\u590d\u5236\u5de5\u4f5c\u6807\u9898"),()=>setNotice("\u590d\u5236\u672a\u5b8c\u6210"))},
    ];
    return <>
      <WorkspaceHomeLayout>
        <WorkspaceHomeHero hero={hero} onNavigate={onNavigate}/>
        <WorkspaceMetrics items={metricItems} status={collection.status} onNavigate={onNavigate}/>
        <WorkspaceRecentWork recentWork={collection} timeZone="Asia/Shanghai" allWorkHref="/frame/work" onNavigate={onNavigate} workMenu={workMenu}/>
        <WorkspaceBusinessPanels {...businessPanels}/>
        <WorkspaceRecommendedAgents {...recommendedAgents} onNavigate={onNavigate}/>
      </WorkspaceHomeLayout>
      <span role="status" className="sr-only">{notice}</span>
    </>;
}
