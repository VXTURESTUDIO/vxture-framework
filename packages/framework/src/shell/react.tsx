"use client";
import type { ProductRoutePolicy } from '../contracts/planes.js';
import { AppSidebarNav, type AppSidebarNavProps } from "./sidebar-react.js";
import { ShellInspectorContext, ShellRegionContext } from "./inspector-context.js";
import { ProtectedInteractionContext } from "../gates/session-context.js";
import { TenantScopePicker, tenantScopeLabel } from "./tenant-scope-picker.js";
import { ProductSessionActionFeedback, useProductLogout } from "./session-actions.js";
import { TenantQuotaSection } from "./tenant-quota-section.js";
export { useProductTenantPanel, productTenantQuotas } from "./tenant-panel.js";
export { ProductSessionActionFeedback, useProductLogout } from "./session-actions.js";
export { useShellInspectorTarget } from "./inspector-context.js";
import { ResourcePanel, type ResourcePanelProps } from "../resources/react.js";
import { createContext, useContext, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ContentWidthProvider, ContentWidthContainer, ShellContentRegion, useOptionalContentWidth, ShellAgentButton, ShellSearchBox, ShellScrollFeedback, ShellHeader, ShellHeaderActions, ShellHeaderDivider, ShellHeaderDomain, ShellLauncher, ShellResourceMenu, Badge, Button, Popover, PopoverTrigger, ShellPanelContent, ShellPanelSection, ShellPanelRow,
  ShellThemeToggle, ShellLocaleSwitcher, ShellFullscreenToggle, FullscreenProvider, ShellAdminBadge, ShellProductBrand, ShellIconButton, ShellIconGroup, ShellToolboxLink, ShellUserMenu, ShellPreferencePanel,
  ShellPanelPage, ShellPanelSlots, ShellSidebarFrame, useTheme, type IconName, type ShellNavSection, type ShellUserMenuUser, type ShellResourcePanelProps, type ShellPanelSlot, type ShellLauncherGroup } from "@vxture/design-system";
import { parseSessionSnapshot, type Plane, type SessionSnapshot } from "../contracts/index.js";
import { useOptionalAppPreferences } from './preferences-react.js';
import type { DisplayPreferences } from "./preferences.js";
import { safeShellHref, validateHeaderMode, validateShellDestinations, shellRecipe, nextShellPanel, type ShellPanelKey, type HeaderMode, type ShellDestination, type ProductPageKind, type ProductShellRecipe } from "./index.js";

export interface ProductTenantQuota {
  readonly limit: number;
  readonly remaining: number;
}

export interface ProductTenantGroup {
  readonly key: string;
  readonly title: string;
  readonly shortName?: string;
  readonly kind: "organization" | "personal";
  readonly logoSrc?: string;
  readonly options: readonly { readonly key: string; readonly label: string; readonly disabled?: boolean; readonly isDefault?: boolean }[];
}

export interface ProductTenantEntitlement {
  readonly tier: string | null;
  readonly quotas: {
    readonly aiCredits: ProductTenantQuota | null;
    readonly storageBytes: ProductTenantQuota | null;
  };
}

export interface ProductTenantPanel extends ProductTenantEntitlement {
  readonly appCenterHref: string;
  readonly tenantInfoHref: string;
  readonly switchFailed?: boolean;
  readonly switcher:
    | { readonly state: "ready"; readonly activeKey: string; readonly groups: readonly ProductTenantGroup[]; readonly select: (key: string) => void }
    | { readonly state: "loading" | "empty" | "unavailable" };
}

export interface ProductShellScope {
  readonly switcher?: { readonly label: string; readonly render: (complete: () => void) => ReactNode };
  readonly resources?: ResourcePanelProps;
  readonly tenantPanel?: ProductTenantPanel;
  readonly logoSrc?: string;
  readonly kind?: "organization" | "personal";
  readonly panel?: Omit<ShellResourcePanelProps, "header" | "className">;
  readonly plane: Plane; readonly label: string; readonly detail: string; readonly title: string;
  readonly rows: readonly { readonly id: string; readonly label: string; readonly value: string; readonly description?: string }[];
  readonly links?: readonly ShellDestination[];
}
export interface ProductShellProps {
  readonly routePolicy?: ProductRoutePolicy;
  readonly productCode: string; readonly plane: Plane; readonly snapshot: SessionSnapshot; readonly mode: HeaderMode;
  readonly brand: { readonly label: string; readonly tag?: string; readonly logoSrc: string; readonly home: string; readonly tier?: string | null };
  readonly launcherGroups?: ReadonlyArray<ShellLauncherGroup>;
  readonly scope: ProductShellScope; readonly catalog: readonly ShellDestination[]; readonly activePath: string;
  readonly onNavigate: (href: string) => void; readonly onAction: (functionKey: string) => void;
  readonly buttons: Readonly<Record<string, { readonly label: string; readonly icon: IconName; readonly disabled?: boolean }>>;
  /** Protected same-plane configuration route, opened in a new tab. */
  readonly settingsHref?: string;
  readonly assistant: { readonly open?: boolean; readonly onOpenChange?: (open: boolean) => void; readonly onOpen?: () => void; readonly href?: string; readonly animatedSrc?: string; readonly staticSrc: string };
  readonly account: { readonly user?: ShellUserMenuUser; readonly extras?: ReactNode; readonly links?: readonly { readonly key: string; readonly label: string; readonly href: string; readonly icon?: IconName }[];
    readonly onSwitchUser: () => void; readonly onSignOut?: (() => void) | undefined; readonly onSignIn?: () => void };
  readonly region?: ReactNode; readonly regionCompact?: ReactNode; readonly children?: ReactNode;
  readonly page?: { readonly id: string; readonly kind: ProductPageKind; readonly shell: ProductShellRecipe };
  /** Product translates its own catalog/content; preferences carry no identity or authority. */
  readonly onPreferencesChange?: (value: DisplayPreferences) => void;
  readonly locales?: readonly string[];
  readonly sidebar?: {
    readonly sections: ShellNavSection[];
    readonly collapsed: boolean;
    /** Hide navigation below the phone breakpoint when Launcher covers the same destinations. */
    readonly hideOnMobile?: boolean;
    readonly onToggle: () => void;
    readonly id?: string;
    readonly domainName?: string;
    readonly linkComponent?: AppSidebarNavProps["linkComponent"];
  };
  readonly search?: (query: string, context: { readonly signal: AbortSignal; readonly plane: Plane; readonly scopeKey: string | null }) => Promise<readonly ShellDestination[]>;
}

/** The host configures identity and header panels once for the product session. */
export type ProductShellPageProps = Pick<ProductShellProps,
  "activePath" | "mode" | "sidebar" | "region" | "regionCompact" | "onAction" | "children" | "page"> & {
  /** Opt the customer subpage into the catalog section and optional page-owned labels. */
  readonly headerContext?: {
    readonly sectionLabel?: string;
    readonly details?: readonly string[];
  };
};
export type StandardProductScope =
  | { readonly plane: "customer"; readonly tenantPanel: ProductTenantPanel; readonly kind?: "organization" | "personal"; readonly logoSrc?: string }
  | {
    readonly plane: "workforce";
    readonly helpHref?: string;
    /** @deprecated Put these destinations in the operations navigation catalog. */
    readonly permissionsHref?: string;
    /** @deprecated Put these destinations in the operations navigation catalog. */
    readonly integrationHref?: string;
  };

export interface StandardProductAccount extends Pick<ProductShellProps["account"], "onSwitchUser" | "onSignOut" | "onSignIn"> {
  readonly centerHref: string;
  readonly logout?: "standard" | "disabled";
  readonly identity?: Pick<ShellUserMenuUser, "uniqueLine" | "phone" | "avatarSrc"> & {
    readonly statusTag?: { readonly label: string; readonly verified?: boolean };
  };
  /** One entry per badge type. The key identifies the type, including any level variants. */
  readonly badges?: readonly ShellPanelSlot[];
}

export type ProductLauncherItem = Pick<ShellLauncherGroup["items"][number], "key" | "icon" | "description" | "tags" | "disabled"> & {
  /** Open the same-plane catalog destination in a new tab. */
  readonly newTab?: boolean;
};

export interface ProductLauncherGroup {
  readonly key: string;
  readonly label: string;
  readonly items: readonly ProductLauncherItem[];
}

type PanelCustomization<T> = { readonly reason: string; readonly configuration: T };

export type ProductShellConfiguration = Omit<ProductShellProps, keyof ProductShellPageProps | "scope" | "account" | "launcherGroups" | "brand"> & {
  readonly brand: Omit<ProductShellProps["brand"], "tier">;
  readonly scope: StandardProductScope;
  readonly account: StandardProductAccount;
  /** Ordered first-row destinations. Defaults to the first ungrouped catalog item. */
  readonly launcherShortcuts?: readonly ProductLauncherItem[];
  readonly launcherGroups?: readonly ProductLauncherGroup[];
  readonly customPanels?: {
    readonly scope?: PanelCustomization<ProductShellScope>;
    readonly account?: PanelCustomization<ProductShellProps["account"]>;
  };
};
const ProductShellConfigurationContext = createContext<ProductShellConfiguration | null>(null);
export function ProductShellConfigurationProvider({ configuration, children }: {
  readonly configuration: ProductShellConfiguration; readonly children: ReactNode;
}) {
  return <ProductShellConfigurationContext.Provider value={configuration}>{children}</ProductShellConfigurationContext.Provider>;
}
/** Route content cannot override session-owned panels, catalog or account actions. */
export function ProductShellPage(props: ProductShellPageProps) {
  const configuration = useContext(ProductShellConfigurationContext);
  const logout = useProductLogout(configuration?.plane ?? "customer");
  if (!configuration) throw new Error("ProductShellPage requires a product shell configuration provider");
  const { scope, account, launcherShortcuts, launcherGroups, customPanels, ...shared } = configuration;
  if (scope?.plane !== shared.plane || !account?.centerHref) throw new Error("Standard product header bindings required");
  for (const panel of [customPanels?.scope, customPanels?.account]) {
    if (panel && (!panel.reason?.trim() || !panel.configuration)) throw new Error("Product panel customization requires a reason and configuration");
  }
  // Route props cannot supply product-level panel configuration, even in JavaScript.
  const { activePath, mode, sidebar, region, regionCompact, onAction, children, page, headerContext } = props;
  const primary = headerContext && shared.plane === "customer" && page?.shell !== "home" &&
    activePath !== shared.brand.home && !mode.region
    ? headerContext.sectionLabel?.trim() || shared.catalog.find(item => item.href === activePath)?.label.trim()
    : undefined;
  const pageContext = primary ? { section: primary, details: headerContext?.details ?? [] } : undefined;
  const headerMode: HeaderMode = pageContext ? {
    ...mode,
    visible: { ...mode.visible, G4: false, G5: false },
    region: { from: "G4", to: "G4", componentKey: "page-context", overflow: "horizontal-scroll" },
    searchConflict: mode.visible.G6 ? "replace-region-preserve-state" : "search-disabled",
  } : mode;
  return <ProductShellView {...shared} activePath={activePath} mode={headerMode} onAction={onAction}
    {...(pageContext ? { pageContext } : {})}
    {...(sidebar ? { sidebar } : {})} {...(page ? { page } : {})} region={region} regionCompact={regionCompact} header={{
      kind: "standard", scope, account: account.logout
        ? { ...account, onSignOut: account.logout === "standard" ? logout.signOut : undefined }
        : account, launcherShortcuts, launcherGroups, customPanels,
    }}>
      {logout.status !== "idle" && <ProductSessionActionFeedback action="logout" locale={shared.locales?.[0] === "en-US" ? "en-US" : "zh-CN"} pending={logout.status === "pending"} />}
      {scope.plane === "customer" && scope.tenantPanel?.switchFailed && <ProductSessionActionFeedback action="switch-tenant" locale={shared.locales?.[0] === "en-US" ? "en-US" : "zh-CN"} />}
      {children}
    </ProductShellView>;
}
function asset(raw: string) {
  if (!raw || /[\u0000-\u001f\\]/.test(raw)) throw new Error("Invalid shell asset");
  const u = new URL(raw, "https://product.invalid"); if (!['http:', 'https:', 'data:'].includes(u.protocol) || u.username || u.password || u.protocol === 'data:' && !/^data:image\/(?:svg\+xml|png|gif);/.test(raw)) throw new Error("Invalid shell asset");
  return raw;
}
function externalOrLocal(raw: string): string {
  if (raw.startsWith('/')) return safeShellHref(raw);
  const url = new URL(raw); if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid shell link'); return url.href;
}
function standardPanelLink(raw: string) {
  const href = externalOrLocal(raw);
  return href.startsWith("/") ? { href } : { href, newTab: true, trailingIcon: "external-link" as const };
}

type HeaderConfiguration =
  | { readonly kind: "standard"; readonly scope: StandardProductScope; readonly account: StandardProductAccount;
      readonly launcherShortcuts: ProductShellConfiguration["launcherShortcuts"];
      readonly launcherGroups: ProductShellConfiguration["launcherGroups"]; readonly customPanels: ProductShellConfiguration["customPanels"] }
  | { readonly kind: "custom"; readonly scope: ProductShellScope; readonly account: ProductShellProps["account"];
      readonly launcherGroups: ProductShellProps["launcherGroups"] };

function standardScope(scope: StandardProductScope, snapshot: SessionSnapshot, word: (en: string, zh: string) => string): ProductShellScope {
  if (scope.plane === "customer") {
    if (!scope.tenantPanel) throw new Error("Standard customer header requires tenant panel bindings");
    const workspace = snapshot.plane === "customer" ? snapshot.workspace : null;
    const kind = scope.kind;
    const organization = kind === "personal" ? word("Personal", "\u4e2a\u4eba") : word("Organization", "\u7ec4\u7ec7");
    const pending = word("Pending", "\u5f85\u540c\u6b65");
    const workspaceName = workspace?.workspaceName?.trim();
    const shortName = workspace?.organizationShortName?.trim();
    const fullName = workspace?.organizationName?.trim() || shortName || organization;
    return {
      plane: scope.plane, ...(kind ? { kind } : {}), ...(scope.logoSrc ? { logoSrc: scope.logoSrc } : {}),
      label: shortName || fullName,
      title: fullName,
      detail: workspaceName || pending,
      rows: [], tenantPanel: scope.tenantPanel,
    };
  }
  return { plane: "workforce", label: "", title: "", detail: "", rows: [] };
}

const tierLabels = new Map([
  ["free", "FREE"], ["starter", "STRT"], ["pro", "PRO"], ["business", "BIZ"], ["enterprise", "ENT"],
]);
/** Low-level shell for deliberate custom layouts. Prefer ProductShellPage. */
export function ProductShell({ customizationReason, scope, account, launcherGroups, ...props }: ProductShellProps & { readonly customizationReason: string }) {
  if (!customizationReason?.trim()) throw new Error("Custom product shell requires a customization reason");
  return <ProductShellView {...props} header={{ kind: "custom", scope, account, launcherGroups }} />;
}

/** Framework owns composition; DS owns controls, panels, typography and preference sizing. */
function ProductShellView(props: Omit<ProductShellProps, "scope" | "account" | "launcherGroups"> & {
  readonly header: HeaderConfiguration;
  readonly pageContext?: { readonly section: string; readonly details: readonly string[] };
}) {
  const blocked = useContext(ProtectedInteractionContext);
  const [inspectorTarget, setInspectorTarget] = useState<HTMLElement | null>(null);
  const [auxiliaryTarget, setAuxiliaryTarget] = useState<HTMLElement | null>(null);
  const [inspectorIds, setInspectorIds] = useState<readonly string[]>([]);
  const registerInspector = useCallback((id: string, active: boolean) => setInspectorIds(old => active ? old.includes(id) ? old : [...old, id] : old.includes(id) ? old.filter(value => value !== id) : old), []);
  const [available, setAvailable] = useState(0);
  const [dockInspector,setDockInspector]=useState(true);
  useEffect(()=>{const query=window.matchMedia('(min-width: 1024px)'),update=()=>setDockInspector(query.matches);update();query.addEventListener('change',update);return()=>query.removeEventListener('change',update);},[]);
  const { plane, catalog, onNavigate, header } = props;
  const recipe = shellRecipe(props.page?.shell ?? "workspace");
  const ambient = recipe.recipe === "home" || recipe.recipe === "focus";
  const mode = !recipe.sidebar ? { ...props.mode, visible: { ...props.mode.visible, G5: false } } : props.mode;
  const snapshot = parseSessionSnapshot(props.snapshot); validateHeaderMode(mode);
  const authenticated = snapshot.status === 'authenticated';
  if (props.page && (!['home','workspace','page','full','focus'].includes(props.page.shell) || props.page.shell === 'home' && (props.page.kind !== 'home' || props.sidebar))) throw new Error('Invalid page shell recipe');
  if (snapshot.plane !== plane || header.scope.plane !== plane || !/^[a-z][a-z0-9_-]{0,31}$/.test(props.productCode)) throw new Error("Shell identity plane mismatch");
  validateShellDestinations(catalog, plane, props.routePolicy);
  if (props.sidebar) validateShellDestinations(props.sidebar.sections.flatMap((section, si) => section.items.map((item, ii) => ({ id: `${si}-${ii}`, label: item.label, href: item.href, plane }))), plane, props.routePolicy);
  validateShellDestinations([{ id: 'home', label: 'Home', href: props.brand.home, plane }], plane, props.routePolicy);
  if (props.assistant.href) validateShellDestinations([{ id: 'ai', label: 'AI', href: props.assistant.href, plane }], plane, props.routePolicy);
  const settingsHref = props.settingsHref;
  if (settingsHref !== undefined) validateShellDestinations([{ id: 'settings', label: 'Settings', href: settingsHref, plane }], plane, props.routePolicy);
  if (mode.region && props.region === undefined && !props.pageContext) throw new Error("Header region content required");
  if (mode.region?.overflow === 'compact-variant' && props.regionCompact === undefined) throw new Error('Compact Header region content required');
  const appPreferences = useOptionalAppPreferences();
  const theme = useTheme();
  const widthPreference = useOptionalContentWidth();
  const [localWidth, setLocalWidth] = useState<"narrow" | "default" | "wide">("default");
  const key = `vx-shell:${props.productCode}:${plane}`;
  const locales = props.locales ?? ['en-US'];
  if (!locales.length || locales.some(code => !/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(code))) throw new Error('Invalid shell locale catalog');
  const localeKey = locales.join(',');
  const [localLocale, setLocalLocale] = useState(locales[0]!);
  const locale = appPreferences?.preferences.locale ?? localLocale;
  const width = widthPreference?.value ?? localWidth, setWidth = widthPreference?.setValue ?? setLocalWidth;
  const [panel, setPanel] = useState<ShellPanelKey | null>(null);
  const subpageReturn = useRef<HTMLButtonElement>(null);
  const [panelPage, setPanelPage] = useState<"scope" | "account" | null>(null);
  const changePanel = (key: ShellPanelKey, open: boolean) => { setPanel(old => nextShellPanel(old, key, open, blocked)); if (open || panel === key) setPanelPage(null); };
  const navigationOpen = !blocked && panel === "navigation";
  const setNavigationOpen = (open: boolean) => changePanel("navigation", open);
  const zh = locale === "zh-CN", word = (en: string, cn: string) => zh ? cn : en;
  const scope = header.kind === "custom" ? header.scope : header.customPanels?.scope?.configuration ?? standardScope(header.scope, snapshot, word);
  if (scope.plane !== plane) throw new Error("Shell identity plane mismatch");
  validateShellDestinations(scope.links ?? [], plane, props.routePolicy);
  const operationsHeader = header.kind === "standard" && header.scope.plane === "workforce";
  const showScope = !operationsHeader || !!header.customPanels?.scope;
  const operationsHelpHref = header.kind === "standard" && header.scope.plane === "workforce" && header.scope.helpHref !== undefined
    ? safeShellHref(header.scope.helpHref) : undefined;
  if (operationsHelpHref !== undefined) validateShellDestinations([{ id: "help", label: "Help", href: operationsHelpHref, plane }], plane, props.routePolicy);
  const tenantPanel = plane === "customer" ? scope.tenantPanel : undefined;
  const scopePickerTitle = tenantScopeLabel(locale);
  const closeScope = () => { setPanelPage(null); setPanel(null); };
  const scopeSwitcher = () => {
    const title = scope.switcher?.label;
    if (!title) return undefined;
    return <ShellPanelPage title={title} backLabel={word('Back','\u8fd4\u56de')} onBack={() => {
      setPanelPage(null);
      requestAnimationFrame(() => subpageReturn.current?.focus());
    }}>
      {scope.switcher?.render(closeScope)}
    </ShellPanelPage>;
  };
  const [query, setQuery] = useState(""), [results, setResults] = useState<readonly ShellDestination[]>([]), [searchState, setSearchState] = useState("idle");
  const [atBottom, setAtBottom] = useState(false), [canScroll, setCanScroll] = useState(false);
  const [regionExpanded, setRegionExpanded] = useState(false);
  const main = useRef<HTMLElement>(null);
  useEffect(() => { const node = main.current; if (!node) return; const update = () => setAvailable(node.getBoundingClientRect().width + (node.parentElement?.querySelector(".vx-shell-auxiliary")?.getBoundingClientRect().width ?? 0)); const observer = new ResizeObserver(update); observer.observe(node); update(); return () => observer.disconnect(); }, []);
  const generation = useRef(0);
  const preferenceCallback = useRef(props.onPreferencesChange); preferenceCallback.current = props.onPreferencesChange;
  useEffect(() => { preferenceCallback.current?.(Object.freeze({ mode:theme.mode, density:theme.density, fontSize:theme.fontSize, locale, contentWidth: width })); }, [theme.mode, theme.density, theme.fontSize, locale, width]);
  useEffect(() => { if(appPreferences)return; setLocalLocale(locales[0]!); try { const saved = JSON.parse(localStorage.getItem(key) ?? '{}'); if (locales.includes(saved.locale)) setLocalLocale(saved.locale); } catch {} }, [key, localeKey, appPreferences !== null]);
  const remember = (nextLocale: string, nextWidth: typeof width) => { if(appPreferences){appPreferences.change({locale:nextLocale,contentWidth:nextWidth});return;} setLocalLocale(nextLocale); if (nextWidth !== width) setWidth(nextWidth); try { localStorage.setItem(key, JSON.stringify({ locale: nextLocale })); } catch {} };
  const closeSearch = () => { setQuery(''); setResults([]); generation.current++; };
  useEffect(() => { closeSearch(); setPanel(null); setPanelPage(null); }, [props.activePath, plane, snapshot.status, snapshot.scopeKey, mode.id, blocked]);
  useEffect(() => {
    if (!query.trim()) { setResults([]); setSearchState('idle'); return; }
    const controller = new AbortController(), current = ++generation.current;
    setSearchState('loading');
    const task = Promise.resolve().then(() => props.search ? props.search(query, { signal: controller.signal, plane, scopeKey: snapshot.scopeKey }) : catalog.filter(d => d.label.toLowerCase().includes(query.toLowerCase())));
    void task.then(items => { if (!controller.signal.aborted && current === generation.current) { validateShellDestinations(items, plane, props.routePolicy); setResults(items.slice(0, 20)); setSearchState('ready'); } }).catch(() => { if (!controller.signal.aborted && current === generation.current) { setResults([]); setSearchState('unavailable'); } });
    return () => { controller.abort(); generation.current++; };
  }, [query, snapshot.scopeKey, plane, props.search, catalog, props.routePolicy]);
  useEffect(() => { const el = main.current; if (!el) return; const update = () => { setCanScroll(el.scrollHeight > el.clientHeight + 1); setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight <= 2); }; const observer = new ResizeObserver(update); observer.observe(el); if (el.firstElementChild) observer.observe(el.firstElementChild); el.addEventListener('scroll', update); update(); return () => { observer.disconnect(); el.removeEventListener('scroll', update); }; }, [props.children]);
  const navigate = (href: string) => { if (blocked) return; closeSearch(); setPanel(null); setPanelPage(null); onNavigate(safeShellHref(href)); };
  const preferences = <ShellPreferencePanel locale={locale} locales={[...locales]} theme={theme.mode} density={theme.density} fontSize={theme.fontSize}
    showDensity showFontSize showContentWidth contentWidth={width} onLocaleChange={v => { if (locales.includes(v)) remember(v, width); }} onContentWidthChange={v => remember(locale, v)}
    onThemeChange={theme.setMode} onDensityChange={theme.setDensity} onFontSizeChange={theme.setFontSize}
    labels={zh ? { title:'\u504f\u597d\u8bbe\u7f6e',locale:'\u8bed\u8a00',theme:'\u4e3b\u9898',density:'\u5bc6\u5ea6',fontSize:'\u5b57\u53f7',contentWidth:'\u5185\u5bb9\u5bbd\u5ea6',themeOptions:{system:'\u7cfb\u7edf',light:'\u6d45\u8272',dark:'\u6df1\u8272'},densityOptions:{compact:'\u7d27\u51d1',default:'\u9ed8\u8ba4',comfortable:'\u5bbd\u677e'},fontSizeOptions:{small:'\u8f83\u5c0f',default:'\u9ed8\u8ba4',large:'\u8f83\u5927'},contentWidthOptions:{narrow:'\u7a84\u5c4f',default:'\u9ed8\u8ba4',wide:'\u5bbd\u5c4f'}} : {title:'Preferences',locale:'Language',theme:'Appearance',density:'Density',fontSize:'Font size',contentWidth:'Content width'}} />;
  const navigation = <ShellPanelSection>{catalog.map(d => <ShellPanelRow key={d.id} label={d.label} active={props.activePath === d.href} onClick={() => navigate(d.href)} />)}</ShellPanelSection>;
  const menu = <Popover open={navigationOpen} onOpenChange={open => { if (open) closeSearch(); setNavigationOpen(open); }}><PopoverTrigger  render={<ShellIconButton icon="list" label={word('Product navigation', '\u4ea7\u54c1\u5bfc\u822a')} />} /><ShellPanelContent aria-label={word('Navigation destinations', '\u5bfc\u822a\u76ee\u5f55')}>{navigation}</ShellPanelContent></Popover>;
  const customAccount = header.kind === "custom" ? header.account : header.customPanels?.account?.configuration;
  const account = customAccount ?? header.account;
  const displayName = snapshot.person?.displayName || word("Member", "\u7528\u6237");
  const identity = header.kind === "standard" ? header.account.identity : undefined;
  const standardAccount = header.kind === "standard" && !customAccount ? header.account : undefined;
  const workforcePerson = operationsHeader && snapshot.plane === "workforce" ? snapshot.person : null;
  const avatarSrc = identity?.avatarSrc ?? workforcePerson?.avatarSrc;
  const accountUser = customAccount ? { displayName, ...customAccount.user } : {
    displayName, uniqueLine: identity?.uniqueLine, avatarSrc: avatarSrc ? asset(avatarSrc) : undefined,
    phone: identity?.phone ?? (workforcePerson?.phoneNumber ? { number: workforcePerson.phoneNumber } : undefined),
    statusTag: identity?.statusTag ? { label: identity.statusTag.label, verified: identity.statusTag.verified } : undefined,
  };
  const badgeTypes = new Map(standardAccount?.badges?.map(badge => [badge.key, badge]));
  const accountExtras = standardAccount
    ? <ShellPanelSlots label={word("Account badges", "\u8d26\u53f7\u5fbd\u7ae0")} capacity={5}
        slots={Array.from(badgeTypes.values()).slice(0, 5).map(({ key, src, label, earned }) => ({ key, src: asset(src), label, earned }))} />
    : customAccount?.extras;
  const routeLinks = standardAccount
    ? [{ key: "account-center", label: word("Account center", "\u8d26\u53f7\u4e2d\u5fc3"), ...standardPanelLink(standardAccount.centerHref), icon: "user-circle" as const }]
    : (customAccount?.links ?? []).map(link => ({ ...link, href: externalOrLocal(link.href) }));
  const destinationsById = new Map(catalog.map(destination => [destination.id, destination]));
  const seen = new Set<string>();
  const launcherNewTabs = new Set<string>();
  const resolveLauncherItem = (item: ProductLauncherItem | ShellLauncherGroup["items"][number]): ShellLauncherGroup["items"][number] => {
    const destination = destinationsById.get(item.key);
    if (!destination || seen.has(item.key)) throw new Error("Launcher item is outside the product catalog or assigned more than once");
    seen.add(item.key);
    if (header.kind === "custom") return item as ShellLauncherGroup["items"][number];
    const { key, icon, description, tags, disabled, newTab } = item as ProductLauncherItem;
    if (newTab) launcherNewTabs.add(key);
    return {
      key, icon, label: destination.label, active: destination.href === props.activePath,
      ...(description !== undefined ? { description } : {}), ...(tags ? { tags } : {}),
      ...(disabled !== undefined ? { disabled } : {}),
      ...(newTab ? { href: safeShellHref(destination.href), external: true } : {}),
    };
  };
  const configuredShortcuts = header.kind === "standard" ? header.launcherShortcuts?.map(resolveLauncherItem) : undefined;
  const launcherGroups = header.launcherGroups?.map(group => ({
    key: group.key, label: group.label, items: group.items.map(resolveLauncherItem),
  }));
  const launcherItems = catalog.map(entry => ({
    key: entry.id, label: entry.label, icon: "squares-four" as const, active: entry.href === props.activePath,
  }));
  const ungrouped = launcherItems.filter(item => !seen.has(item.key));
  const launcherQuickAccess = header.kind === "standard"
    ? configuredShortcuts ?? ungrouped.slice(0, 1)
    : launcherGroups ? launcherItems.slice(0, 1) : launcherItems;
  const additionalPages = configuredShortcuts ? ungrouped : ungrouped.slice(1);
  const groupedLauncher = header.kind === "standard"
    ? [...(launcherGroups ?? []).filter(group => group.items.length), ...(additionalPages.length
      ? [{ key: "other-destinations", label: word("Pages", "\u9875\u9762"), items: additionalPages }]
      : [])]
    : launcherGroups;
  const customerTier = header.kind === "custom" ? props.brand.tier
    : header.scope.plane === "customer" ? header.scope.tenantPanel?.tier : null;
  const tier = plane === "customer" && authenticated ? tierLabels.get(customerTier ?? "") : undefined;
  const tenantFullName = header.kind === "standard" && tenantPanel && scope.label !== scope.title
    ? scope.title : undefined;
  const pageContext = props.pageContext;
  const region = mode.region ? <div data-shell-region data-overflow={mode.region.overflow} data-expanded={regionExpanded}
    data-page-context={pageContext ? "" : undefined} aria-hidden={pageContext && panel === "search" ? true : undefined}>
    {mode.region.overflow === 'collapse' && <div data-region-toggle><ShellIconButton icon="settings" label="Page tools" active={regionExpanded} onClick={() => setRegionExpanded(v => !v)} /></div>}
    <div data-region-wide>
      {pageContext ? <div role="group" aria-label={word("Current section", "\u5f53\u524d\u677f\u5757")} className="flex min-w-0 items-center gap-xs">
        <ShellHeaderDomain className="max-w-full shrink-0 text-body-default font-medium">
          <span title={pageContext.section}>{pageContext.section}</span>
        </ShellHeaderDomain>
        {pageContext.details.map(detail => detail.trim()).filter(Boolean).map((detail, index) =>
          <span key={index} className="flex min-w-0 items-center gap-xs">
            <span aria-hidden="true" className="shrink-0 text-body-small text-muted-foreground">/</span>
            <ShellHeaderDomain><span title={detail}>{detail}</span></ShellHeaderDomain>
          </span>,
        )}
      </div> : props.region}
    </div>{mode.region.overflow === 'compact-variant' && <div data-region-compact>{props.regionCompact}</div>}
  </div> : null;
  return <ContentWidthProvider value={width} onValueChange={setWidth} bootstrap={widthPreference?.bootstrap ?? false} {...(widthPreference ? {limits:widthPreference.limits} : {})}><div className="vx-product-shell vx-shell-surface" data-surface={ambient ? "ambient" : "default"} data-plane={plane} data-page={props.page?.id} data-page-kind={props.page?.kind} data-shell-recipe={recipe.recipe} data-width={width} data-mode={mode.id} lang={locale}>
    <ShellHeader surface={ambient ? "ambient" : "background"} className={operationsHeader ? "vx-product-header vx-operations-header" : "vx-product-header"} leading={<>
      <div data-group="G1" ><ShellLauncher open={!blocked && panel === "launcher"} onOpenChange={open => changePanel("launcher", open)} buttonLabel={word('Function Launcher', '\u529f\u80fd Launcher')} panelLabel="Launcher catalog" items={launcherQuickAccess} {...(groupedLauncher?.length ? { groups: groupedLauncher } : {})} onSelect={id => {
        if (launcherNewTabs.has(id)) return;
        const target = destinationsById.get(id);
        if (target) navigate(target.href);
      }} /></div>
      <div data-group="G2" className="vx-shell-brand"><ShellProductBrand recipe="application" href={props.brand.home} logoSrc={asset(props.brand.logoSrc)} label={props.brand.label} {...(props.brand.tag?{tag:props.brand.tag}:{})} {...(tier?{tier}:{})} />{plane === "workforce" && <ShellAdminBadge />}</div>
      {(!operationsHeader || mode.region?.from === 'G4' || (authenticated && showScope && mode.visible.G4)) && <ShellHeaderDivider />}
      {mode.region?.from === 'G4' && region}
      {authenticated && showScope && mode.visible.G4 && <div data-group="G4" ><ShellResourceMenu open={!blocked && panel === "scope"} onOpenChange={open => changePanel("scope", open)} panelPage={!tenantPanel && panelPage === "scope" ? scopeSwitcher() : undefined}
        trigger={{icon:scope.kind === "personal" ? "user" : "buildings",ariaLabel:word('Current scope','\u5f53\u524d\u8303\u56f4'),label:scope.label||word('Organization','\u7ec4\u7ec7'),labelTooltip:tenantFullName,contextLabel:scope.detail||word('Pending','\u5f85\u540c\u6b65')}}
        header={{titleWrap:Boolean(tenantPanel && !tenantFullName),titleTooltip:tenantFullName,title:(tenantFullName ? scope.label : scope.title)||word('Details pending','\u8be6\u60c5\u5f85\u540c\u6b65'),lead:tenantPanel || scope.logoSrc?'logo':'icon',icon:plane==='customer'?'buildings':'cpu',...(scope.logoSrc?{avatarSrc:asset(scope.logoSrc)}:{}),titleAside:scope.kind?<Badge>{scope.kind==='organization'?word('Organization','\u7ec4\u7ec7'):word('Personal','\u4e2a\u4eba')}</Badge>:undefined,metaRows:[{key:'detail',content:scope.detail||word('Pending','\u5f85\u540c\u6b65')}]}}
        resources={tenantPanel ? [] : scope.panel?.resources ?? []}
        resourcesTitle={scope.panel?.resourcesTitle}
        summary={tenantPanel ? <TenantQuotaSection quotas={tenantPanel.quotas} locale={locale} />
          : scope.panel?scope.panel.summary:<>{scope.resources && snapshot.status==='authenticated' && scope.resources.report.plane===plane && scope.resources.report.scopeKey===snapshot.scopeKey && <ResourcePanel {...scope.resources} />}{scope.rows.length>0 && <ShellPanelSection>{scope.rows.map(row=><ShellPanelRow key={row.id} label={row.label} value={row.value} description={row.description}/>)}</ShellPanelSection>}</>}
        actions={<>{tenantPanel ? <>
          <ShellPanelRow icon="squares-four"
            label={word("App center","\u5e94\u7528\u4e2d\u5fc3")}
            description={word("Browse available apps","\u67e5\u770b\u53ef\u7528\u5e94\u7528")}
            {...standardPanelLink(tenantPanel.appCenterHref)} onClick={closeScope} />
          <ShellPanelRow icon="buildings"
            label={word("Tenant information","\u79df\u6237\u4fe1\u606f")}
            description={word("View tenant profile and verification","\u67e5\u770b\u79df\u6237\u8d44\u6599\u4e0e\u8ba4\u8bc1")}
            {...standardPanelLink(tenantPanel.tenantInfoHref)} onClick={closeScope} />
          <TenantScopePicker locale={locale} switcher={tenantPanel.switcher} placement="adjacent" open={panelPage === "scope"}
            onOpenChange={open => setPanelPage(open ? "scope" : null)} onSelecting={closeScope} logoAsset={asset}
            trigger={<ShellPanelRow data-panel-page-trigger icon="arrow-left-right"
              active={panelPage === "scope"} chevron label={scopePickerTitle}
              className={panelPage === "scope" ? "bg-primary-muted text-primary-muted-foreground hover:bg-primary-muted-hover aria-expanded:bg-primary-muted aria-expanded:text-primary-muted-foreground" : undefined}
              description={word("Choose a tenant and workspace","\u9009\u62e9\u79df\u6237\u53ca\u5176\u5de5\u4f5c\u7a7a\u95f4")}
              onClick={() => {}} />} />
        </> : scope.panel ? scope.panel.actions : scope.links?.map(link => <ShellPanelRow key={link.id} icon="buildings" label={link.label} onClick={() => navigate(link.href)} />)}
          {!tenantPanel && scope.switcher && <ShellPanelRow ref={subpageReturn} data-panel-page-trigger icon="arrow-left-right"
            label={scope.switcher.label}
            chevron onClick={() => setPanelPage("scope")} />}
        </>}
      /></div>}
    </>} center={<>
      {mode.region?.from === 'G5' && region}
      {mode.visible.G5 && <div data-group="G5" className="vx-shell-navigation"><nav aria-label="Product navigation">{catalog.map(d => <Button key={d.id} variant={d.href===props.activePath?'secondary':'ghost'} nativeButton={false} render={<a href={d.href} aria-current={d.href===props.activePath?'page':undefined} onClick={e=>{e.preventDefault();navigate(d.href);}}>{d.label}</a>}/>)}</nav></div>}
    </>} trailing={<ShellHeaderActions>
      <div className="vx-shell-mobile-navigation">{mode.visible.G5 && menu}</div>
      {mode.region?.from === 'G6' && region}
      {mode.visible.G6 && <div data-group="G6" className="vx-shell-search"><ShellSearchBox className="vx-shell-search-trigger" open={!blocked && panel === "search"} onOpenChange={open => changePanel("search", open)} query={query} onQueryChange={value => { setNavigationOpen(false); setQuery(value); }} loading={searchState === 'loading'} labels={{placeholder:word('Search', '\u641c\u7d22'),empty:searchState === 'unavailable'?word('Search unavailable','\u641c\u7d22\u6682\u4e0d\u53ef\u7528'):word('No results','\u65e0\u7ed3\u679c'),loading:word('Searching','\u641c\u7d22\u4e2d'),resultsLabel:word('Search results','\u641c\u7d22\u7ed3\u679c')}} initialGroups={[{key:'common',heading:word('Common destinations','\u5e38\u7528\u5165\u53e3'),items:catalog.slice(0,6).map(item=>({key:item.id,label:item.label,icon:'squares-four' as IconName,onSelect:()=>navigate(item.href)}))}]} groups={[{key:'destinations',heading:word('Pages','\u9875\u9762'),items:results.map(result=>({key:result.id,label:result.label,onSelect:()=>navigate(result.href)}))}]} /></div>}
      {mode.region?.from === 'G7' && region}
      {mode.visible.G7 && <div data-group="G7"><ShellAgentButton label={word('AI assistant', 'AI \u52a9\u624b')} active={!blocked && !!props.assistant.open} running {...(props.assistant.animatedSrc?{animatedSrc:asset(props.assistant.animatedSrc)}:{})} staticSrc={asset(props.assistant.staticSrc)} disabled={!props.assistant.onOpenChange && !props.assistant.onOpen && !props.assistant.href} onClick={() => { if (blocked) return; setPanel(null); if (props.assistant.onOpenChange) props.assistant.onOpenChange(!props.assistant.open); else if (props.assistant.onOpen) props.assistant.onOpen(); else if (props.assistant.href) navigate(props.assistant.href); }} /></div>}
      <div data-group="G8" data-hide-on-mobile={plane === "customer" && !authenticated && mode.buttons.length === 0 ? true : undefined}><FullscreenProvider><ShellIconGroup className="vx-shell-tools" label={word('Tools', '\u5de5\u5177')} spacing="actions">
        {operationsHeader && <ShellThemeToggle currentTheme={theme.theme} onThemeChange={theme.setMode}
          lightLabel={word("Light mode", "\u6d45\u8272\u4e3b\u9898")} darkLabel={word("Dark mode", "\u6df1\u8272\u4e3b\u9898")} />}
        <ShellLocaleSwitcher open={!blocked && panel === "locale"} onOpenChange={open => changePanel("locale", open)} currentLocale={locale} locales={locales} buttonLabel={word('Language', '\u8bed\u8a00')} panelLabel={word('Choose language', '\u9009\u62e9\u8bed\u8a00')} onLocaleChange={value => { if (locales.includes(value)) remember(value, width); }} />
        <ShellFullscreenToggle targetId={`${props.productCode}-shell`} getTargetElement={() => document.documentElement} enterLabel={word('Full screen', '\u5168\u5c4f')} exitLabel={word('Exit full screen', '\u9000\u51fa\u5168\u5c4f')} />
        {operationsHelpHref !== undefined && (blocked
          ? <ShellIconButton icon="help" label={word("Help", "\u5e2e\u52a9")} disabled />
          : <ShellToolboxLink icon="help" href={operationsHelpHref} newTab label={word("Help", "\u5e2e\u52a9")} />)}
        {mode.buttons.map(b => { const view = props.buttons[b.labelKey]; if (!view) throw new Error('Missing Header button label'); return <ShellIconButton key={b.id} icon={view.icon} label={view.label} disabled={view.disabled ?? false} onClick={() => props.onAction(b.functionKey)} />; })}
        {authenticated && settingsHref !== undefined && (blocked
          ? <ShellIconButton icon="settings" className="vx-shell-settings-tool" label={word('System settings', '\u7cfb\u7edf\u914d\u7f6e')} disabled />
          : <ShellToolboxLink icon="settings" href={safeShellHref(settingsHref)} newTab
              className={props.activePath === settingsHref ? "vx-shell-settings-tool bg-primary-muted-hover text-primary-text" : "vx-shell-settings-tool"}
              label={word('System settings', '\u7cfb\u7edf\u914d\u7f6e')} />)}
      </ShellIconGroup></FullscreenProvider></div>
      <div data-group="G9" >{authenticated ? <ShellUserMenu open={!blocked && panel === "account"} onOpenChange={open => changePanel("account", open)} user={accountUser} openLabel={word('Account menu', '\u8d26\u53f7\u83dc\u5355')} online={false} extras={accountExtras} settings={preferences} links={routeLinks}
        actions={[{ key: 'switch', icon: 'user-switch', label: word('Switch user', '\u5207\u6362\u7528\u6237'), onClick: account.onSwitchUser },
          ...(account.onSignOut ? [{ key: 'logout', icon: 'sign-out' as const, label: word('Sign out', '\u9000\u51fa\u767b\u5f55'), danger: true, onClick: account.onSignOut }] : [])]} /> : snapshot.status === "loading"
          ? <span aria-hidden="true" className="size-icon-xl" />
          : <Button onClick={account.onSignIn ?? account.onSwitchUser}>{word('Sign in', '\u767b\u5f55')}</Button>}</div>
    </ShellHeaderActions>} />
    <ShellRegionContext.Provider value={{ auxiliaryTarget, inspector: inspectorIds.length > 0, inspectorDocked:dockInspector, available, registerInspector }}><div className="vx-shell-body" data-shell-content={recipe.content}>{recipe.sidebar && props.sidebar && <ShellSidebarFrame mode={props.sidebar.collapsed ? 'collapsed' : 'expanded'} className={props.sidebar.hideOnMobile ? 'vx-shell-sidebar-mobile-hidden' : undefined}><AppSidebarNav
      sections={props.sidebar.sections}
      collapsed={props.sidebar.collapsed}
      onToggleCollapsed={props.sidebar.onToggle}
      isActive={href => href === props.activePath}
      namespace={[key, "sidebar-groups", props.sidebar.id].filter(Boolean).join(":")}
      {...(props.sidebar.domainName ? { domainName: props.sidebar.domainName } : {})}
      {...(props.sidebar.linkComponent ? { linkComponent: props.sidebar.linkComponent } : {})}
    /></ShellSidebarFrame>}
      <main ref={main} className="vx-shell-main vx-page-viewport vx-scrollbar-hidden" tabIndex={-1}><ShellInspectorContext.Provider value={dockInspector?inspectorTarget:undefined}>{recipe.content === "canvas"
        ? <ShellContentRegion inset="none" className="vx-shell-content h-full">{props.children}</ShellContentRegion>
        : <ContentWidthContainer gutter="page" className="vx-shell-content">{props.children}</ContentWidthContainer>}</ShellInspectorContext.Provider></main>
      <div ref={setInspectorTarget} className="vx-shell-inspector" /><div ref={setAuxiliaryTarget} className="vx-shell-auxiliary" /></div></ShellRegionContext.Provider>
    <ShellScrollFeedback visible={canScroll} atEnd={atBottom} scrollLabel={word('More content below', '\u4e0b\u65b9\u8fd8\u6709\u5185\u5bb9')} />
  </div></ContentWidthProvider>;
}
