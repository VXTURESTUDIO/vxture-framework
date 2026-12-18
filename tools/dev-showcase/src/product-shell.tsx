"use client";
/** One local product fixture for every route. It contains no real session or credentials. */
import { createContext, useContext, useEffect, useState, type ReactNode, type ReactElement } from "react";
import { Badge, Button, Icon, ShellScopePanel, ShellPanelRow, ShellPanelSlots, tenantDefaultLogoSrc, agentAvatarSrc, agentAnimatedSrc } from "@vxture/design-system";
import { ProductShellConfigurationProvider, ProductShellPage, type ProductShellConfiguration, type ProductShellPageProps } from "@vxturestudio/app-framework/shell/react";
import type { Plane, SessionSnapshot } from "@vxturestudio/app-framework/contracts";
import { AiEnvironmentProvider, useProductAi, ProductAiHost } from "./ai-composition";
import { framePrefix, frameNavigationGroups, frameProjection } from "./frame-registry";
import { clearFrameEntry } from "./frame-entry";
import { AppPreferencesProvider } from "@vxturestudio/app-framework/shell/preferences/react";
import { createPreferenceAdapter } from "@vxturestudio/app-framework/shell/preferences";
import { DISPLAY_DEFAULTS, DISPLAY_LOCALES, DISPLAY_PREFERENCE_NAMESPACE } from "./display-preferences";
import level1 from "@vxture/design-system/assets/badges/levels/level-01.svg";
import level2 from "@vxture/design-system/assets/badges/levels/level-02.svg";
import level3 from "@vxture/design-system/assets/badges/levels/level-03.svg";
import level4 from "@vxture/design-system/assets/badges/levels/level-04.svg";
import level5 from "@vxture/design-system/assets/badges/levels/level-05.svg";

type WorkspaceKey = "organization-default" | "personal-default";
const State = createContext<{ workspaceKey: WorkspaceKey; setWorkspaceKey: (key: WorkspaceKey) => void } | null>(null);
export function ShowcaseShellStateProvider({ children }: { children: ReactNode }) {
  const [preferences] = useState(()=>createPreferenceAdapter({namespace:DISPLAY_PREFERENCE_NAMESPACE,locales:DISPLAY_LOCALES,defaults:DISPLAY_DEFAULTS,
    storage:{getItem:key=>typeof window==='undefined'?null:window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value)},
    events:{subscribe:listener=>{const update=(event:StorageEvent)=>{if(event.storageArea===window.localStorage)listener(event.key);};window.addEventListener('storage',update);return()=>window.removeEventListener('storage',update);}}
  }));
  const [workspaceKey, setKey] = useState<WorkspaceKey>("organization-default");
  useEffect(() => { try { if (localStorage.getItem("showcase:workspace") === "personal-default") setKey("personal-default"); } catch {} }, []);
  const setWorkspaceKey = (key: WorkspaceKey) => { setKey(key); try { localStorage.setItem("showcase:workspace", key); } catch {} };
  return <AppPreferencesProvider initial={DISPLAY_DEFAULTS} adapter={preferences} locales={DISPLAY_LOCALES}><State.Provider value={{ workspaceKey, setWorkspaceKey }}><AiEnvironmentProvider workspace={workspaceKey}>{children}</AiEnvironmentProvider></State.Provider></AppPreferencesProvider>;
}
export function useShowcaseProductState(plane: Plane) {
  const state = useContext(State);
  if (!state) throw new Error("Showcase shell state provider required");
  const organization = state.workspaceKey === "organization-default";
  const tenantName = organization ? "\u5982\u5f71\u667a\u80fd\u79d1\u6280\u6709\u9650\u516c\u53f8" : "\u4e2a\u4eba\u79df\u6237";
  const workspaceName = organization ? "\u9ed8\u8ba4\u5de5\u4f5c\u533a" : "\u4e2a\u4eba\u5de5\u4f5c\u533a";
  const snapshot: SessionSnapshot = plane === "customer" ? { schemaVersion: 1, plane, status: "authenticated", scopeKey: "showcase-customer:" + state.workspaceKey, person: { displayName: "Stone" }, workspace: { organizationName: tenantName, organizationShortName: organization ? "\u5982\u5f71" : tenantName, workspaceName } } : { schemaVersion: 1, plane, status: "authenticated", scopeKey: "showcase-staff", person: { displayName: "\u4ea7\u54c1\u8fd0\u8425\u5458" } };
  return { ...state, organization, tenantName, workspaceName, snapshot };
}

/** Pages supply route/layout only; all header panel content comes from this host. */
export function ShowcaseProductShell({ plane, ...page }: ProductShellPageProps & { readonly plane: Plane }) {
  const ai=useProductAi(plane);
  const { workspaceKey, setWorkspaceKey, organization, tenantName, workspaceName, snapshot } = useShowcaseProductState(plane);
  const prefix = framePrefix(plane), navigate = (href: string) => window.location.assign(href);
  const switcher = (complete: () => void) => <ShellScopePanel ariaLabel="Switch tenant and workspace" value={workspaceKey} onSelect={key => { if (key === "organization-default" || key === "personal-default") { setWorkspaceKey(key); complete(); } }} groups={[
    { key: "organization", title: "\u5982\u5f71\u667a\u80fd\u79d1\u6280\u6709\u9650\u516c\u53f8", logoSrc: tenantDefaultLogoSrc, icon: "buildings", titleAside: <Badge>{"\u7ec4\u7ec7"}</Badge>, options: [{ key: "organization-default", label: "\u9ed8\u8ba4\u5de5\u4f5c\u533a", icon: "workspace" }] },
    { key: "personal", title: "\u4e2a\u4eba\u79df\u6237", icon: "building-office", titleAside: <Badge>{"\u4e2a\u4eba"}</Badge>, options: [{ key: "personal-default", label: "\u4e2a\u4eba\u5de5\u4f5c\u533a", icon: "workspace" }] },
  ]} />;
  const scope: ProductShellConfiguration["scope"] = plane === "customer" ? {
    plane, switcher: { label: "\u5207\u6362\u79df\u6237", render: switcher }, kind: organization ? "organization" : "personal", ...(organization ? { logoSrc: tenantDefaultLogoSrc } : {}), label: organization ? "\u5982\u5f71" : tenantName, detail: workspaceName, title: tenantName, rows: [],
    panel: { resourcesTitle: "\u8d44\u6e90", resources: [
      { icon: "sparkles", label: "AI \u70b9\u6570", description: "\u5de5\u4f5c\u533a\u5171\u4eab\u989d\u5ea6", value: "100,000", unit: "\u5206", percent: 12.8, valueLabel: "\u5df2\u7528 12,800 \u5206", chevron: false },
      { icon: "database", label: "\u5b58\u50a8\u5bb9\u91cf", description: "\u5de5\u4f5c\u533a\u5171\u4eab\u5b58\u50a8", value: "10", unit: "GB", percent: 24, valueLabel: "\u5df2\u7528 2.4 GB", chevron: false },
    ], actions: <><ShellPanelRow icon="squares-four" label={"\u5e94\u7528\u4e2d\u5fc3"} onClick={() => navigate(prefix + "/work")} /><ShellPanelRow icon="buildings" label={"\u79df\u6237\u4fe1\u606f"} onClick={() => navigate("/tenant/profile")} /></> },
  } : { plane, label: "\u4ea7\u54c1\u8fd0\u8425", detail: "\u5185\u90e8\u5458\u5de5", title: "\u4ea7\u54c1\u8fd0\u8425", rows: [], panel: { resources: [], actions: <><ShellPanelRow icon="shield-check" label={"\u6743\u9650\u7ba1\u7406"} onClick={() => navigate(prefix + "/permissions")} /><ShellPanelRow icon="plugs-connected" label={"\u5e73\u53f0\u63a5\u5165"} onClick={() => navigate(prefix + "/integration")} /></> } };
  const projection = frameProjection(plane);
  const active = projection.active(page.activePath)?.href ?? page.activePath;
  const catalog = projection.navigation.map(entry => ({ id: entry.id, label: entry.label, href: entry.href, plane }));
  const configuration: ProductShellConfiguration = {
    productCode: "showcase", plane, snapshot, brand: { label: "\u5982\u5f71", tag: "\u6a21\u677f\u667a\u80fd\u4f53", logoSrc: "/logo.svg", home: prefix + "/overview", tier: "pro" }, scope, catalog, onNavigate: navigate,
    launcherGroups: frameNavigationGroups(plane).map(group => ({ key: group.id, label: group.title, items: group.entries.filter(entry => entry.id !== projection.home?.id).map(entry => ({ key: entry.id, label: entry.label, icon: entry.icon, active: active === entry.href, ...(entry.id === "work" ? { tags: [{ key: "tasks", label: "6", hot: true }] } : {}) })) })).filter(group => group.items.length > 0),
    buttons: { help: { label: "\u5e2e\u52a9", icon: "help" }, save: { label: "\u4fdd\u5b58\u6587\u6863", icon: "check" } },
    assistant: { animatedSrc: agentAnimatedSrc, staticSrc: agentAvatarSrc, open: page.page?.id === "assistant" || ai.open, onOpenChange: open => {
      if (!open && page.page?.id === "assistant") { const saved=sessionStorage.getItem('vxf:ai-return:'+plane); navigate(saved&&saved.startsWith(prefix+'/')&&!saved.startsWith(prefix+'/assistant')?saved:prefix+'/overview'); return; }
      if (open) ai.setRequested(page.page?.id === "work-edit" ? "embedded" : ["edit","workspace"].includes(page.page?.kind??"") ? "drawer" : "dock"); ai.setOpen(open);
    } },
    account: {
      user: { displayName: snapshot.person!.displayName, phone: { callingCode: "+86", number: "18022228888" }, statusTag: { label: "\u4e2a\u4eba\u8ba4\u8bc1", verified: true }, ...(plane === "customer" ? { scope: { label: organization ? "\u5982\u5f71" : tenantName, kind: organization ? "organization" as const : "personal" as const, switchLabel: "\u5207\u6362\u79df\u6237", onSwitch: () => {} } } : {}) },
      extras: <ShellPanelSlots label={"\u8d26\u6237\u6807\u8bc6"} slots={[level1, level2, level3, level4, level5].map((art, index) => ({ key: String(index), src: art.src, label: "\u8d26\u6237\u5fbd\u7ae0 " + (index + 1), earned: index < 4 }))} />,
      links: [{ key: "account", label: "\u4e2a\u4eba\u4e2d\u5fc3", icon: "user", href: plane === "customer" ? "/account/profile" : "/operations/account/profile" }],
      onSwitchUser: async () => { ai.clear(); await clearFrameEntry(plane); navigate(prefix + "/gate"); }, onSignOut: async () => { ai.clear(); await clearFrameEntry(plane); navigate(prefix + "/landing"); }, onSignIn: () => navigate(prefix + "/access"),
    }, locales: ["zh-CN", "en-US"],
  };
  return <ProductShellConfigurationProvider configuration={configuration}><ProductShellPage {...page} activePath={active}><ProductAiHost fill={page.page?.shell === "full" || page.page?.id === "assistant"} ai={ai} plane={plane} kind={page.page?.kind??"overview"} pageId={page.page?.id??"overview"} pageTitle={projection.resolve(page.activePath)?.label??""}>{page.children}</ProductAiHost></ProductShellPage></ProductShellConfigurationProvider>;
}
