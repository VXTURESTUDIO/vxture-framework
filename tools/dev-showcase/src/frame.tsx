"use client";
import { useLayoutEffect, useState } from "react";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { Button, Card, CardHeader, CardTitle, CardDescription, CardContent, Input, Label, Badge, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@vxture/design-system";
import { ShowcaseProductShell } from "./product-shell";
import { OperationsDiagnosticsPage, DashboardTemplate, ListPageTemplate, DetailPageTemplate, FormPageTemplate, SettingsPageTemplate } from "@vxturestudio/app-framework/pages/react";
import { PublicEntryShell } from "@vxturestudio/app-framework/gates/react";
import type { IntegrationDomain, DiagnosticWorkbench, OperationsDiagnosticsSnapshot, Plane } from "@vxturestudio/app-framework/contracts";
import type { HeaderMode } from "@vxturestudio/app-framework/shell";

import { ShellLabPage } from "./shell-lab";
import { FrameWorkspaceHome } from "./workspace-home";
import { FrameProductSupport } from "./product-support";
import { FrameOperationsMonitoring } from "./operations-monitoring";
import { FrameProductContent } from "./product-content";
import { FrameProductCapabilities } from "./product-capabilities";
import { FrameOperationsOverview } from "./operations-overview";
import { ShellRecipeSample } from "./shell-recipe-sample";
import { FrameGovernancePage } from "./governance-pages";
import { FrameWorkPage } from "./work-pages";
import { FrameEntryFlow, clearFrameEntry } from "./frame-entry";
import { layouts, framePage, frameEntries, framePrefix, frameNavigationGroups } from "./frame-registry";
const diagnosticsAdapter = {
  async read(signal:AbortSignal):Promise<OperationsDiagnosticsSnapshot>{
    const response=await fetch("/api/operations/diagnostics",{signal,cache:"no-store",credentials:"same-origin"});
    if(!response.ok)throw Error("Observation unavailable");return response.json();
  },
  async run():Promise<never>{throw Error("No trusted platform binding");},
};
const mode: HeaderMode = { id: "frame", visible: { G4: true, G5: false, G6: true, G7: true }, region: null, searchConflict: "none", buttons: [{ id: "help", labelKey: "help", functionKey: "help" }] };

function Panel({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return <Card><CardHeader><CardTitle>{title}</CardTitle>{description && <CardDescription>{description}</CardDescription>}</CardHeader>{children && <CardContent>{children}</CardContent>}</Card>;
}
function Frame({ plane }: { plane: Plane }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const prefix = framePrefix(plane);
  const current = pathname.split("/").filter(Boolean).at(-1) ?? "overview";
  const registered = framePage(plane, pathname === prefix ? prefix + "/overview" : pathname);
  const layout = layouts.find(entry => pathname === prefix + "/" + entry.id);
  const id = registered?.id ?? layout?.id ?? current;
  const entries = frameEntries(plane);
  const entry = registered ?? layout;
  const [collapsed, setCollapsed] = useState(false);
  useLayoutEffect(() => {
    const narrow = window.matchMedia("(max-width: 767px)");
    const sync = () => setCollapsed(narrow.matches);
    sync();
    narrow.addEventListener("change", sync);
    return () => narrow.removeEventListener("change", sync);
  }, []);
  const [entryLocale, setEntryLocale] = useState<"zh-CN" | "en-US">("zh-CN");
  const navigate = (href: string) => window.location.assign(href);
  const navigationGroups=frameNavigationGroups(plane);
  const sidebarSections=navigationGroups.map(g=>({id:g.id,title:g.title,items:g.entries.map(e=>({href:e.href,label:e.label,icon:e.icon}))}));
  const legalLinks = [
    { label: entryLocale === "zh-CN" ? "\u670d\u52a1\u6761\u6b3e" : "Terms", href: "https://vxture.com/" + entryLocale + "/legal/terms" },
    { label: entryLocale === "zh-CN" ? "\u9690\u79c1\u653f\u7b56" : "Privacy", href: "https://vxture.com/" + entryLocale + "/legal/privacy" },
    { label: entryLocale === "zh-CN" ? "\u7248\u6743\u58f0\u660e" : "Copyright", href: "https://vxture.com/" + entryLocale + "/legal/copyright" },
  ];
  if (pathname === prefix + "/" + id && (id === "landing" || id === "gate" || id === "access" || id === "callback")) return <FrameEntryFlow key={plane + ":" + id + ":" + (params.get("state") ?? "")} plane={plane} view={id} state={params.get("state")} returnTo={params.get("returnTo")} chrome={{ productName: "\u5982\u5f71", brandHref: prefix + "/landing", logoSrc: "/logo.svg", locale: entryLocale, onLocaleChange: setEntryLocale, websiteHref: "https://vxture.com", copyright: "\u00a9 2026 VXTURE \u00b7 RUYIN", legalLinks }} />;
  if (!entry) return <PublicEntryShell plane={plane} productName={"\u5982\u5f71"} brandHref={prefix + "/landing"} logoSrc="/logo.svg" locale={entryLocale} onLocaleChange={setEntryLocale} copyright={"\u00a9 2026 VXTURE \u00b7 RUYIN"} legalLinks={legalLinks}><main className="vxf-gate-main"><div className="vxf-gate-inner"><Panel title={"\u9875\u9762\u4e0d\u5b58\u5728"} description={"\u8be5\u5165\u53e3\u5c1a\u672a\u767b\u8bb0\uff0c\u8bf7\u8fd4\u56de\u5f53\u524d\u4ea7\u54c1\u7a7a\u95f4\u3002"}><Button onClick={() => navigate(prefix + "/overview")}>{"\u8fd4\u56de\u6982\u89c8"}</Button></Panel></div></main></PublicEntryShell>;
  if (id === "shell-page" || id === "shell-full") return <ShellRecipeSample plane={plane} full={id === "shell-full"} mode={mode} activePath={pathname}/>;
  const header = <div className="flex items-end justify-between gap-lg"><div className="flex min-w-0 flex-col gap-sm"><h1 className="text-heading-2 font-heading">{entry.label}</h1><p className="text-body text-muted-foreground">{entry.description}</p></div><Badge variant="outline">{"\u6846\u67b6\u9884\u89c8"}</Badge></div>;
  const placeholder = <Panel title={entry.label} description={"\u677f\u5757\u5165\u53e3\u4e0e\u9875\u9762\u5bb9\u5668\u5df2\u4fdd\u7559\uff0c\u5177\u4f53\u80fd\u529b\u548c\u5185\u5bb9\u5728\u6574\u4f53\u7ed3\u6784\u786e\u8ba4\u540e\u5efa\u8bbe\u3002"}><div className="flex min-h-64 items-center justify-center rounded-lg border border-dashed border-border p-xl text-body text-muted-foreground">{"\u5185\u5bb9\u533a\u57df"}</div></Panel>;
  const overview = <DashboardTemplate header={header} entries={<div className="grid grid-cols-2 gap-lg">{entries.slice(1).map(e => <Panel key={e.id} title={e.label} description={e.description}><Button variant="outline" onClick={() => navigate(prefix + "/" + e.id)}>{"\u8fdb\u5165"}</Button></Panel>)}</div>}><Panel title={"\u5f53\u524d\u8303\u56f4"} description={plane === "customer" ? "\u5982\u5f71 \u00b7 \u9ed8\u8ba4\u5de5\u4f5c\u533a" : "\u5982\u5f71 \u00b7 \u4ea7\u54c1\u8fd0\u8425"}><p className="text-body text-muted-foreground">{plane === "customer" ? "\u4e1a\u52a1\u9875\u9762\u3001\u7a7a\u95f4\u8bbe\u7f6e\u4e0e\u4e2a\u4eba\u504f\u597d\u5728\u540c\u4e00\u5916\u58f3\u4e2d\u7ec4\u7ec7\u3002" : "\u7ba1\u7406\u672c\u4ea7\u54c1\u7684\u80fd\u529b\u3001\u5185\u5bb9\u3001\u914d\u7f6e\u4e0e\u8fd0\u884c\uff0c\u4e0d\u5305\u542b\u79df\u6237\u3001\u8ba2\u9605\u548c\u9500\u552e\u7ba1\u7406\u3002"}</p></Panel></DashboardTemplate>;
  const list = <ListPageTemplate header={header} filters={<div className="flex items-center gap-sm"><Input aria-label={"\u641c\u7d22\u6761\u76ee"} placeholder={"\u641c\u7d22\u6761\u76ee"} /><Button variant="outline">{"\u7b5b\u9009"}</Button></div>} table={<Card><CardContent><Table><TableHeader><TableRow><TableHead>{"\u540d\u79f0"}</TableHead><TableHead>{"\u8bf4\u660e"}</TableHead><TableHead>{"\u64cd\u4f5c"}</TableHead></TableRow></TableHeader><TableBody>{[1, 2, 3].map(n => <TableRow key={n}><TableCell>{"\u793a\u4f8b\u6761\u76ee " + n}</TableCell><TableCell>{"\u7528\u4e8e\u786e\u8ba4\u5217\u8868\u5e03\u5c40"}</TableCell><TableCell><Button variant="ghost" onClick={() => navigate(prefix + "/detail")}>{"\u67e5\u770b"}</Button></TableCell></TableRow>)}</TableBody></Table></CardContent></Card>} footer={<p className="text-body text-muted-foreground">{"\u5171 3 \u6761 \u00b7 \u5e03\u5c40\u6837\u4f8b"}</p>} />;
  const detail = <DetailPageTemplate header={header} aside={<Panel title={"\u5173\u8054\u4fe1\u606f"} description={"\u8f85\u52a9\u4fe1\u606f\u4e0e\u76f8\u5173\u5165\u53e3"} />}><Panel title={"\u4e3b\u8981\u4fe1\u606f"} description={"\u8be6\u60c5\u6b63\u6587\u3001\u4fe1\u606f\u5206\u7ec4\u4e0e\u4e1a\u52a1\u5185\u5bb9\u533a\u57df"}><Button variant="outline" onClick={() => navigate(prefix + "/edit")}>{"\u7f16\u8f91"}</Button></Panel><Panel title={"\u5185\u5bb9\u5206\u7ec4"} description={"\u6309\u4e1a\u52a1\u9700\u8981\u6269\u5c55\uff0c\u7edf\u4e00\u7ee7\u627f\u9875\u9762\u95f4\u8ddd\u4e0e\u5b57\u53f7\u3002"} /></DetailPageTemplate>;
  const edit = <FormPageTemplate header={header} footer={<><Button variant="outline" onClick={() => navigate(prefix + "/detail")}>{"\u8fd4\u56de"}</Button><Button disabled>{"\u4fdd\u5b58\uff08\u5f85\u63a5\u5165\uff09"}</Button></>}><Panel title={"\u57fa\u672c\u4fe1\u606f"}><div className="flex flex-col gap-lg"><div className="flex flex-col gap-sm"><Label htmlFor="frame-name">{"\u540d\u79f0"}</Label><Input id="frame-name" defaultValue={"\u793a\u4f8b\u540d\u79f0"} /></div><div className="flex flex-col gap-sm"><Label htmlFor="frame-description">{"\u8bf4\u660e"}</Label><Input id="frame-description" placeholder={"\u586b\u5199\u8bf4\u660e"} /></div></div></Panel></FormPageTemplate>;
  const settingGroups = plane === "customer" ? ["\u7a7a\u95f4\u4fe1\u606f", "\u4e1a\u52a1\u8bbe\u7f6e", "\u901a\u77e5\u8bbe\u7f6e"] : ["\u4ea7\u54c1\u4fe1\u606f", "\u80fd\u529b\u8bbe\u7f6e", "\u8fd0\u884c\u8bbe\u7f6e"];
  const requestedSection = params.get("section");
  const section = settingGroups.find((_, index) => String(index) === requestedSection) ?? settingGroups[0];
  const settings = <SettingsPageTemplate header={header} navigation={settingGroups.map((label, index) => <Button key={label} variant={section === label ? "secondary" : "ghost"} onClick={() => navigate(prefix + "/" + id + "?section=" + index)}>{label}</Button>)}><Panel title={section} description={"\u8bbe\u7f6e\u5206\u7ec4\u4e0e\u6b63\u6587\u5e03\u5c40\uff1b\u5177\u4f53\u914d\u7f6e\u9879\u5f85\u6574\u4f53\u6846\u67b6\u786e\u8ba4\u3002"}><div className="flex flex-col gap-lg"><div className="flex flex-col gap-sm"><Label htmlFor="settings-name">{"\u540d\u79f0"}</Label><Input id="settings-name" defaultValue={plane === "customer" ? "\u9ed8\u8ba4\u5de5\u4f5c\u533a" : "\u5982\u5f71"} /></div><div className="flex flex-col gap-sm"><Label htmlFor="settings-description">{"\u8bf4\u660e"}</Label><Input id="settings-description" placeholder={"\u586b\u5199\u8bf4\u660e"} /></div></div></Panel><div className="flex justify-end"><Button disabled>{"\u4fdd\u5b58\uff08\u5f85\u63a5\u5165\uff09"}</Button></div></SettingsPageTemplate>;
  if (registered && (id === "shell-lab" || id === "focus")) return <ShellLabPage plane={plane} inspector={params.get("inspector") === "1"} mode={mode} activePath={pathname} page={{ id, kind: registered.kind, shell: registered.shell }} onAction={() => navigate(prefix + "/help")} {...(registered.shell === "workspace" ? { sidebar: { collapsed, onToggle: () => setCollapsed(v => !v), sections: sidebarSections } } : {})} />;
  return <ShowcaseProductShell plane={plane} mode={mode} activePath={pathname} {...(registered ? { page: { id: registered.id, kind: registered.kind, shell: registered.shell } } : {})} onAction={() => navigate(prefix + "/help")} {...(registered?.shell === "home" ? {} : { sidebar: { collapsed, onToggle: () => setCollapsed(v => !v), sections: sidebarSections } })}><div className="flex w-full min-w-0 flex-col gap-xl">{id === "assistant" ? null : id === "help" || plane === "customer" && id === "activity" ? <FrameProductSupport plane={plane} view={id as "help"|"activity"} navigate={href=>router.push(href)}/> : (plane === "workforce" && (id.startsWith("config-") || id === "permissions") || plane === "customer" && (id === "settings" || id.startsWith("settings-"))) ? <FrameGovernancePage plane={plane} section={id} capability={params.get("capability") ?? undefined} scenario={params.get("scenario") ?? "normal"} navigate={href=>router.push(href)} /> : plane === "workforce" && (id === "runtime" || id === "audit") ? <FrameOperationsMonitoring view={id} scenario={params.get("scenario") ?? "normal"} navigate={href=>router.push(href)}/> : plane === "workforce" && (id === "integration" || id === "verification") ? <OperationsDiagnosticsPage key="operations-diagnostics" view={id} adapter={diagnosticsAdapter} domain={(["identity","operations","commercial","models","tools"].includes(params.get("domain")??"")?params.get("domain"):undefined) as IntegrationDomain|undefined} workbench={(["metering","quota","resources","models","tools"].includes(params.get("workbench")??"")?params.get("workbench"):"metering") as DiagnosticWorkbench} checkId={params.get("check")??undefined} navigate={next=>router.push(prefix+"/"+next)} /> : plane === "workforce" && id === "overview" ? <FrameOperationsOverview scenario={params.get("scenario") ?? "normal"} navigate={href=>router.push(href)} /> : plane === "workforce" && id === "capabilities" ? <FrameProductCapabilities scenario={params.get("scenario") ?? "normal"} navigate={href=>router.push(href)}/> : plane === "workforce" && id === "content" ? <FrameProductContent scenario={params.get("scenario") ?? "normal"} navigate={href=>router.push(href)}/> : plane === "customer" && (id === "work" || id.startsWith("work-")) ? <FrameWorkPage view={id === "work" ? params.get("record") ? "detail" : "collection" : id === "work-edit" ? "edit" : id === "work-execution" ? "execution" : id === "work-result" ? "result" : "detail"} params={layout && id.startsWith("work-") && !params.get("record") ? new URLSearchParams([...params.entries(),["record","plan"]]) : params} navigate={href=>router.push(href)} /> : plane === "customer" && id === "overview" ? <FrameWorkspaceHome collectionState={params.get("workState")} navigate={href=>router.push(href)} /> : id === "overview" ? overview : id === "list" ? list : id === "detail" ? detail : id === "edit" ? edit : id === "settings" || id === "configuration" ? settings : <DashboardTemplate header={header}>{placeholder}</DashboardTemplate>}</div></ShowcaseProductShell>;
}

/** Development-only structural scenes. No authentication, platform traffic or business writes. */
export function FrameworkFrame({ plane }: { plane: Plane }) {
  return <Frame plane={plane} />;
}
