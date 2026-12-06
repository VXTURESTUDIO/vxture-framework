"use client";
import { AppSidebarNav } from "./sidebar-react.js";
import { ResourcePanel, type ResourcePanelProps } from "../resources/react.js";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ContentWidthProvider, ContentWidthContainer, ShellAgentButton, ShellSearchField, ShellSearchResults, ShellScrollFeedback, Popover, PopoverTrigger, ShellPanelContent, ShellPanelHeader, ShellPanelSection, ShellPanelRow,
  ShellScopeButton, ShellBrand, ShellIconButton, ShellIconGroup, ShellUserMenu, ShellPreferencePanel, ShellLegalFooter,
  ShellSidebarFrame, StatusBadge, useTheme, type IconName, type ShellNavSection, type ShellUserMenuUser } from "@vxture/design-system";
import { parseSessionSnapshot, type Plane, type SessionSnapshot } from "../contracts/index.js";
import { safeShellHref, validateHeaderMode, validateShellDestinations, type HeaderMode, type ShellDestination } from "./index.js";

export interface ProductShellScope {
  readonly resources?: ResourcePanelProps;
  readonly plane: Plane; readonly label: string; readonly detail: string; readonly title: string;
  readonly rows: readonly { readonly id: string; readonly label: string; readonly value: string; readonly description?: string }[];
  readonly links?: readonly ShellDestination[];
}
export interface ProductShellProps {
  readonly productCode: string; readonly plane: Plane; readonly snapshot: SessionSnapshot; readonly mode: HeaderMode;
  readonly brand: { readonly label: string; readonly tag?: string; readonly logoSrc: string; readonly home: string; readonly tier?: string | null };
  readonly scope: ProductShellScope; readonly catalog: readonly ShellDestination[]; readonly activePath: string;
  readonly onNavigate: (href: string) => void; readonly onAction: (functionKey: string) => void;
  readonly buttons: Readonly<Record<string, { readonly label: string; readonly icon: IconName; readonly disabled?: boolean }>>;
  readonly assistant: { readonly onOpen?: () => void; readonly href?: string; readonly animatedSrc: string; readonly staticSrc: string };
  readonly account: { readonly user?: ShellUserMenuUser; readonly links?: readonly { readonly key: string; readonly label: string; readonly href: string }[];
    readonly onSwitchUser: () => void; readonly onSignOut: () => void };
  readonly region?: ReactNode; readonly regionCompact?: ReactNode; readonly children?: ReactNode;
  /** Product translates its own catalog/content; preferences carry no identity or authority. */
  readonly onPreferencesChange?: (value: { readonly locale: string; readonly contentWidth: "narrow" | "default" | "wide" }) => void;
  readonly locales?: readonly string[];
  readonly legalLinks?: readonly { readonly label: string; readonly href: string }[]; readonly copyright?: string;
  readonly sidebar?: { readonly sections: ShellNavSection[]; readonly collapsed: boolean; readonly onToggle: () => void };
  readonly search?: (query: string, context: { readonly signal: AbortSignal; readonly plane: Plane; readonly scopeKey: string | null }) => Promise<readonly ShellDestination[]>;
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
const tiers: Record<string, string> = { free: "FREE", starter: "STARTER", pro: "PRO", business: "BIZ", enterprise: "ENT" };
/** Framework owns composition only; DS owns controls, panels, typography and preference sizing. */
export function ProductShell(props: ProductShellProps) {
  const { plane, mode, scope, catalog, onNavigate } = props;
  const snapshot = parseSessionSnapshot(props.snapshot); validateHeaderMode(mode);
  if (snapshot.plane !== plane || scope.plane !== plane || !/^[a-z][a-z0-9_-]{0,31}$/.test(props.productCode)) throw new Error("Shell identity plane mismatch");
  validateShellDestinations(catalog, plane); validateShellDestinations(scope.links ?? [], plane);
  if (props.sidebar) validateShellDestinations(props.sidebar.sections.flatMap((section, si) => section.items.map((item, ii) => ({ id: `${si}-${ii}`, label: item.label, href: item.href, plane }))), plane);
  validateShellDestinations([{ id: 'home', label: 'Home', href: props.brand.home, plane }], plane);
  if (props.assistant.href) validateShellDestinations([{ id: 'ai', label: 'AI', href: props.assistant.href, plane }], plane);
  if (mode.region && props.region === undefined) throw new Error("Header region content required");
  if (mode.region?.overflow === 'compact-variant' && props.regionCompact === undefined) throw new Error('Compact Header region content required');
  const theme = useTheme();
  const key = `vx-shell:${props.productCode}:${plane}`;
  const locales = props.locales ?? ['en-US'];
  if (!locales.length || locales.some(code => !/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(code))) throw new Error('Invalid shell locale catalog');
  const localeKey = locales.join(',');
  const [locale, setLocale] = useState("en-US"), [width, setWidth] = useState<"narrow" | "default" | "wide">("default");
  const [searchOpen, setSearchOpen] = useState(false), [navigationOpen, setNavigationOpen] = useState(false), [launcherOpen, setLauncherOpen] = useState(false), [scopeOpen, setScopeOpen] = useState(false);
  const [query, setQuery] = useState(""), [results, setResults] = useState<readonly ShellDestination[]>([]), [searchState, setSearchState] = useState("idle");
  const [reduced, setReduced] = useState(true), [atBottom, setAtBottom] = useState(false), [canScroll, setCanScroll] = useState(false);
  const [regionExpanded, setRegionExpanded] = useState(false);
  const searchTrigger = useRef<HTMLButtonElement>(null), input = useRef<HTMLInputElement>(null), main = useRef<HTMLElement>(null);
  const generation = useRef(0);
  const preferenceCallback = useRef(props.onPreferencesChange); preferenceCallback.current = props.onPreferencesChange;
  useEffect(() => { preferenceCallback.current?.(Object.freeze({ locale, contentWidth: width })); }, [locale, width]);
  const zh = locale === "zh-CN", word = (en: string, cn: string) => zh ? cn : en;
  useEffect(() => { setLocale(locales[0]!); setWidth('default'); try { const saved = JSON.parse(localStorage.getItem(key) ?? '{}'); if (locales.includes(saved.locale)) setLocale(saved.locale); if (['narrow', 'default', 'wide'].includes(saved.width)) setWidth(saved.width); } catch {} }, [key, localeKey]);
  const remember = (nextLocale: string, nextWidth: typeof width) => { setLocale(nextLocale); setWidth(nextWidth); try { localStorage.setItem(key, JSON.stringify({ locale: nextLocale, width: nextWidth })); } catch {} };
  useEffect(() => { const media = matchMedia('(prefers-reduced-motion: reduce)'); const update = () => setReduced(media.matches); update(); media.addEventListener('change', update); return () => media.removeEventListener('change', update); }, []);
  const closeSearch = (focus = true) => { setSearchOpen(false); setQuery(''); setResults([]); generation.current++; if (focus) requestAnimationFrame(() => searchTrigger.current?.focus()); };
  useEffect(() => { closeSearch(false); setNavigationOpen(false); setLauncherOpen(false); setScopeOpen(false); }, [props.activePath, snapshot.scopeKey, mode.id]);
  useEffect(() => { if (searchOpen) input.current?.focus(); }, [searchOpen]);
  useEffect(() => {
    if (!searchOpen || !query.trim()) { setResults([]); setSearchState('idle'); return; }
    const controller = new AbortController(), current = ++generation.current;
    setSearchState('loading');
    const task = Promise.resolve().then(() => props.search ? props.search(query, { signal: controller.signal, plane, scopeKey: snapshot.scopeKey }) : catalog.filter(d => d.label.toLowerCase().includes(query.toLowerCase())));
    void task.then(items => { if (!controller.signal.aborted && current === generation.current) { validateShellDestinations(items, plane); setResults(items.slice(0, 20)); setSearchState('ready'); } }).catch(() => { if (!controller.signal.aborted && current === generation.current) { setResults([]); setSearchState('unavailable'); } });
    return () => { controller.abort(); generation.current++; };
  }, [query, searchOpen, snapshot.scopeKey, plane, props.search, catalog]);
  useEffect(() => { const el = main.current; if (!el) return; const update = () => { setCanScroll(el.scrollHeight > el.clientHeight + 1); setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight <= 2); }; const observer = new ResizeObserver(update); observer.observe(el); if (el.firstElementChild) observer.observe(el.firstElementChild); el.addEventListener('scroll', update); update(); return () => { observer.disconnect(); el.removeEventListener('scroll', update); }; }, [props.children]);
  const navigate = (href: string) => { closeSearch(false); setNavigationOpen(false); setLauncherOpen(false); setScopeOpen(false); onNavigate(safeShellHref(href)); };
  const preferences = <ShellPreferencePanel locale={locale} locales={[...locales]} theme={theme.mode} density={theme.density} fontSize={theme.fontSize}
    showDensity showFontSize showContentWidth contentWidth={width} onLocaleChange={v => { if (locales.includes(v)) remember(v, width); }} onContentWidthChange={v => remember(locale, v)}
    onThemeChange={theme.setMode} onDensityChange={theme.setDensity} onFontSizeChange={theme.setFontSize}
    labels={zh ? { title:'\u504f\u597d\u8bbe\u7f6e',locale:'\u8bed\u8a00',theme:'\u4e3b\u9898',density:'\u5bc6\u5ea6',fontSize:'\u5b57\u53f7',contentWidth:'\u5185\u5bb9\u5bbd\u5ea6',themeOptions:{system:'\u7cfb\u7edf',light:'\u6d45\u8272',dark:'\u6df1\u8272'},densityOptions:{compact:'\u7d27\u51d1',default:'\u9ed8\u8ba4',comfortable:'\u5bbd\u677e'},fontSizeOptions:{small:'\u8f83\u5c0f',default:'\u9ed8\u8ba4',large:'\u8f83\u5927'},contentWidthOptions:{narrow:'\u7a84\u5c4f',default:'\u9ed8\u8ba4',wide:'\u5bbd\u5c4f'}} : {title:'Preferences',locale:'Language',theme:'Appearance',density:'Density',fontSize:'Font size',contentWidth:'Content width'}} />;
  const navigation = <ShellPanelSection>{catalog.map(d => <ShellPanelRow key={d.id} label={d.label} active={props.activePath === d.href} onClick={() => navigate(d.href)} />)}</ShellPanelSection>;
  const menu = <Popover open={navigationOpen} onOpenChange={open => { if (open) closeSearch(false); setNavigationOpen(open); }}><PopoverTrigger  render={<ShellIconButton icon="list" label={word('Product navigation', '\u4ea7\u54c1\u5bfc\u822a')} />} /><ShellPanelContent aria-label={word('Navigation destinations', '\u5bfc\u822a\u76ee\u5f55')}>{navigation}</ShellPanelContent></Popover>;
  const routeLinks = (props.account.links ?? []).map(link => ({ ...link, href: externalOrLocal(link.href) }));
  const legalLinks = (props.legalLinks ?? []).map(link => ({ ...link, href: externalOrLocal(link.href) }));
  const tier = plane === 'workforce' ? 'ADMIN' : props.brand.tier ? tiers[props.brand.tier] ?? '\u2014' : '\u2014';
  const region = mode.region ? <div data-shell-region data-overflow={mode.region.overflow} data-expanded={regionExpanded} hidden={searchOpen}>
    {mode.region.overflow === 'collapse' && <div data-region-toggle><ShellIconButton icon="settings" label="Page tools" active={regionExpanded} onClick={() => setRegionExpanded(v => !v)} /></div>}
    <div data-region-wide>{props.region}</div>{mode.region.overflow === 'compact-variant' && <div data-region-compact>{props.regionCompact}</div>}
  </div> : null;
  return <ContentWidthProvider value={width}><div className="vx-product-shell" data-plane={plane} data-width={width} data-mode={mode.id} lang={locale}>
    <header className="vx-product-header" aria-label={word('Product header', '\u4ea7\u54c1\u9876\u680f')} onPointerDownCapture={e => { if ((e.target as Element).closest('[data-group="G9"]')) { closeSearch(false); setLauncherOpen(false); setScopeOpen(false); setNavigationOpen(false); } }}>
      <div data-group="G1"><Popover open={launcherOpen} onOpenChange={open => { setLauncherOpen(open); if (open) { closeSearch(false); setNavigationOpen(false); setScopeOpen(false); } }}><PopoverTrigger  render={<ShellIconButton icon="app-grid" label={word('Function Launcher', '\u529f\u80fd Launcher')} iconClassName="size-icon-lg" active={launcherOpen} />} />
        <ShellPanelContent align="start" className="vx-shell-launcher" aria-label="Launcher catalog"><ShellPanelHeader title={props.brand.label} lead="icon" icon="app-grid" />{navigation}</ShellPanelContent></Popover></div>
      <div data-group="G2" className="vx-shell-brand"><ShellBrand href={props.brand.home} logoSrc={asset(props.brand.logoSrc)} label={props.brand.label} tag={props.brand.tag} truncate className="min-w-0 flex-1 shrink" logoClassName="size-icon-xl" labelClassName="vx-shell-wordmark" /><StatusBadge size="sm" tone="brand" icon={false}>{tier}</StatusBadge></div>
      <span data-group="G3" className="vx-shell-divider" aria-hidden="true" />
      {mode.region?.from === 'G4' && region}
      {mode.visible.G4 && <div data-group="G4"><Popover open={scopeOpen} onOpenChange={open => { setScopeOpen(open); if (open) { closeSearch(false); setLauncherOpen(false); setNavigationOpen(false); } }}><PopoverTrigger  render={<ShellScopeButton active={scopeOpen} icon={plane === 'customer' ? 'buildings' : 'cpu'} ariaLabel={word('Current scope', '\u5f53\u524d\u8303\u56f4')}
          label={<span className="vx-shell-scope-label"><span className="text-label text-foreground">{scope.label || word('Organization', '\u7ec4\u7ec7')}</span><span className="text-body-small text-muted-foreground">{'\u00b7 ' + (scope.detail || word('Pending', '\u5f85\u540c\u6b65'))}</span></span>} />} /><ShellPanelContent align="start" aria-label={word('Scope details', '\u8303\u56f4\u8be6\u60c5')}><ShellPanelHeader title={scope.title || word('Details pending', '\u8be6\u60c5\u5f85\u540c\u6b65')} lead="icon" icon={plane === 'customer' ? 'buildings' : 'cpu'} metaRows={[{ key: 'detail', content: scope.detail || word('Pending', '\u5f85\u540c\u6b65') }]} />
          {scope.resources && snapshot.status==='authenticated' && scope.resources.report.plane===plane && scope.resources.report.scopeKey===snapshot.scopeKey && <ResourcePanel {...scope.resources} />}
          <ShellPanelSection divided>{scope.rows.map(row => <ShellPanelRow key={row.id} label={row.label} value={row.value} description={row.description} />)}</ShellPanelSection>
          {!!scope.links?.length && <ShellPanelSection divided>{scope.links.map(link => <ShellPanelRow key={link.id} label={link.label} onClick={() => navigate(link.href)} />)}</ShellPanelSection>}
        </ShellPanelContent></Popover></div>}
      {mode.region?.from === 'G5' && region}
      {mode.visible.G5 && <div data-group="G5" className="vx-shell-navigation" data-search-open={searchOpen}><nav aria-label="Product navigation" hidden={searchOpen}>{catalog.map(d => <a key={d.id} href={d.href} aria-current={d.href === props.activePath ? 'page' : undefined} onClick={e => { e.preventDefault(); navigate(d.href); }}>{d.label}</a>)}</nav><div className="vx-shell-nav-menu">{menu}</div></div>}
      {mode.region?.from === 'G6' && region}
      {mode.visible.G6 && <div data-group="G6" className="vx-shell-search"><ShellIconButton ref={searchTrigger} icon="search" label={word('Search', '\u641c\u7d22')} active={searchOpen} onClick={() => { setLauncherOpen(false); setScopeOpen(false); setNavigationOpen(false); setSearchOpen(v => !v); }} />
        {searchOpen && <div className="vx-shell-search-field"><ShellSearchField ref={input} label="Product search" closeLabel="Close search" value={query} onChange={setQuery} onClose={() => closeSearch()} onSubmit={() => { if (results[0]) navigate(results[0].href); }} /></div>}</div>}
      {mode.region?.from === 'G7' && region}
      {mode.visible.G7 && <div data-group="G7"><ShellAgentButton label={word('AI assistant', 'AI \u52a9\u624b')} size="xl" running animatedSrc={asset(props.assistant.animatedSrc)} staticSrc={asset(props.assistant.staticSrc)} disabled={!props.assistant.onOpen && !props.assistant.href} onClick={() => { if (props.assistant.onOpen) props.assistant.onOpen(); else if (props.assistant.href) navigate(props.assistant.href); }} /></div>}
      <div data-group="G8"><ShellIconGroup label="Product actions" spacing="actions">{mode.buttons.map(b => { const view = props.buttons[b.labelKey]; if (!view) throw new Error('Missing Header button label'); return <ShellIconButton key={b.id} icon={view.icon} label={view.label} disabled={view.disabled ?? false} onClick={() => props.onAction(b.functionKey)} />; })}</ShellIconGroup></div>
      <div data-group="G9"><ShellUserMenu user={{ displayName: snapshot.person?.displayName || word('Member', '\u7528\u6237'), ...props.account.user }} openLabel={word('Account menu', '\u8d26\u53f7\u83dc\u5355')} online={false} settings={preferences} links={routeLinks}
        actions={[{ key: 'switch', icon: 'user-switch', label: word('Switch user', '\u5207\u6362\u7528\u6237'), onClick: props.account.onSwitchUser }, { key: 'logout', icon: 'sign-out', label: word('Sign out', '\u9000\u51fa\u767b\u5f55'), danger: true, onClick: props.account.onSignOut }]} /></div>
    </header>
    {searchOpen && <div className="vx-shell-search-results"><ShellSearchResults title={searchState === 'loading' ? 'Searching' : searchState === 'unavailable' ? 'Search unavailable' : 'Search results'} items={results} onSelect={id => { const result = results.find(r => r.id === id); if (result) navigate(result.href); }} /></div>}
    <div className="vx-shell-body">{props.sidebar && <ShellSidebarFrame mode={props.sidebar.collapsed ? 'collapsed' : 'expanded'}><AppSidebarNav sections={props.sidebar.sections} collapsed={props.sidebar.collapsed} onToggleCollapsed={props.sidebar.onToggle} isActive={href => href === props.activePath} namespace={`${key}:sidebar-groups`} /></ShellSidebarFrame>}
      <main ref={main} className="vx-shell-main" tabIndex={-1}><ContentWidthContainer className="vx-shell-content">{props.children}</ContentWidthContainer><ShellLegalFooter copyright={props.copyright} links={legalLinks} /></main></div>
    <ShellScrollFeedback visible={canScroll} atEnd={atBottom} endLabel={word('End of page', '\u5df2\u5230\u9875\u9762\u5e95\u90e8')} scrollLabel="Scroll down" onScroll={() => main.current?.scrollBy({ top: main.current.clientHeight * .7, behavior: reduced ? 'instant' : 'smooth' })} />
  </div></ContentWidthProvider>;
}
