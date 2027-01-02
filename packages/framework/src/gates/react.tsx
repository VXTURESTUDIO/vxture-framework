"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { UserIdentityCompact, ShellAdminBadge, ShellFooter, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, ShellBrandIdentity, ShellPlatformBrand, ShellIconButton, ShellIconGroup, ShellLocaleSwitcher, ShellFullscreenToggle, FullscreenProvider } from "@vxture/design-system";
import { ProtectedInteractionContext } from "./session-context.js";
import { TenantScopePicker, tenantScopeLabel } from "../shell/tenant-scope-picker.js";
import { useProductTenantSwitcher } from "../shell/tenant-panel.js";
import { ProductSessionActionFeedback } from "../shell/session-actions.js";
import { shellRecipe } from "../shell/layout.js";
import type { AccessDecision } from "../contracts/access.js";
import type { Plane, SessionSnapshot } from "../contracts/index.js";
import { parseSessionSnapshot, productLocalPath, type createProductAccessNavigation, type SignInFailure, type ProductRoutePolicy } from "../contracts/index.js";
import { entryGateSelection, gateIdentity, resolveGate, safeGateHref, safePlaneGateHref } from "./index.js";
import type { CustomerGateState, GateActionKey, GateLocale, GateRoutes, GateSelection } from "./index.js";

export interface GateCardProps {
  readonly routePolicy?: ProductRoutePolicy;
  readonly selection: GateSelection;
  readonly presentation?: "entry" | "gate";
  /** Original business destination for authenticated customer scope recovery. */
  readonly tenantRecoveryDestination?: string;
  readonly productName: string;
  readonly welcomeName?: string;
  readonly locale: GateLocale;
  readonly routes?: GateRoutes;
  readonly identity?: SessionSnapshot;
  /** Optional host-owned presentation asset; never used to establish identity. */
  readonly identityAvatarSrc?: string;
  readonly identityOnline?: boolean;
  readonly copy?: { readonly title: string; readonly hint: string };
  readonly actionLabels?: Readonly<Partial<Record<GateActionKey, string>>>;
  readonly onRecheck: () => void;
  readonly pending?: boolean;
  readonly accountSummary?: { readonly title: string; readonly description: string };
  readonly accountCenter?: { readonly label: string; readonly href: string };
}

function GateActionButton({ plane, action, index, disabled, routePolicy }: {
  readonly plane: Plane;
  readonly routePolicy?: ProductRoutePolicy;
  readonly action: { readonly label: string; readonly href?: string | undefined; readonly newTab?: boolean | undefined;
    readonly onClick?: (() => void) | undefined };
  readonly index: number;
  readonly disabled?: boolean;
}) {
  const variant = index === 0 ? "default" : "outline";
  return action.href
    ? <Button size="xl" variant={variant} nativeButton={false}
        render={<a href={safePlaneGateHref(plane, action.href, routePolicy)}
          target={action.newTab ? "_blank" : undefined} rel={action.newTab ? "noopener noreferrer" : undefined} />}>{action.label}</Button>
    : <Button size="xl" type="button" variant={variant} disabled={disabled} onClick={action.onClick}>{action.label}</Button>;
}

/** One card for standalone, landing and blocking recovery presentations. */
export function GateCard(props: GateCardProps & { readonly titleId?: string; readonly recovery?: boolean }) {
  const { selection, productName, locale, routes, onRecheck, pending = false } = props;
  const model = resolveGate(selection, locale, routes, props.routePolicy);
  const identity = gateIdentity(props.identity ? parseSessionSnapshot(props.identity) : undefined, selection.plane);
  const Title = props.recovery ? "h2" : "h1";
  const showAccountCenter = selection.plane === "customer" && !props.recovery &&
    (props.presentation === "entry" || selection.state === "signin" || selection.state === "inactive");
  return <section className="vxf-gate-card vx-entry-frame" data-tone={selection.plane === "workforce" ? "warning" : "brand"} data-gate-plane={selection.plane} data-entry-phase={props.presentation ?? "gate"} data-gate-state={props.presentation === "entry" ? undefined : selection.state} lang={locale} aria-busy={model.busy || pending}>
    <div className="vxf-gate-content">
      <div className="vxf-gate-heading" role={model.busy ? "status" : undefined}>
        <p className="vxf-gate-welcome">WELCOME TO {props.welcomeName ?? productName}</p>
        <Title id={props.titleId}>{props.copy?.title ?? model.title}</Title>
      </div>
      <div className="vxf-gate-motif" aria-hidden="true" />
      <div className="vxf-gate-core">
        <div className="vxf-gate-identity">
          {identity ? <UserIdentityCompact
            name={identity.person!.displayName}
            {...(props.identityAvatarSrc ? { avatarSrc: props.identityAvatarSrc } : {})}
            {...(props.identityOnline !== undefined ? { online: props.identityOnline } : {})}
            secondary={identity.plane === "customer" && identity.workspace
              ? [identity.workspace.organizationShortName ?? identity.workspace.organizationName, identity.workspace.workspaceName].filter(Boolean).join(" \u00b7 ")
              : props.accountSummary?.description ?? (locale === "zh-CN" ? "\u5185\u90e8\u5458\u5de5\u8d26\u53f7" : "Employee account")}
          /> : <UserIdentityCompact
            name={props.accountSummary?.title ?? (locale === "zh-CN"
              ? selection.plane === "customer" ? "\u5168\u5c40\u7edf\u4e00\u8d26\u53f7" : "\u5185\u90e8\u5458\u5de5\u8d26\u53f7"
              : selection.plane === "customer" ? "One connected account" : "Employee account")}
            secondary={props.accountSummary?.description ?? (locale === "zh-CN"
              ? selection.plane === "customer" ? "\u8d26\u53f7\u3001\u5355\u4f4d\u4e0e\u5de5\u4f5c\u7a7a\u95f4\uff0c\u4e00\u5904\u8fde\u63a5" : "\u4f7f\u7528\u5df2\u83b7\u6388\u6743\u7684\u5458\u5de5\u8d26\u53f7"
              : selection.plane === "customer" ? "Your account, organization and workspace, connected" : "Use your authorized employee account")}
          />}
        </div>
        <div className="vxf-gate-actions">
          {model.actions.map((action, index) => <GateActionButton key={action.key} plane={selection.plane} routePolicy={props.routePolicy ?? []} index={index}
            disabled={pending} action={{ label: props.actionLabels?.[action.key] ?? action.label,
              href: action.href, newTab: action.newTab || props.recovery, onClick: onRecheck }} />)}
          {props.tenantRecoveryDestination && selection.plane === "customer" &&
            customerScopeRecoveryStates.has(selection.state) && !props.recovery &&
            <CustomerGateTenantRecovery locale={locale} destination={props.tenantRecoveryDestination} />}
        </div>
      </div>
      <div className="vxf-gate-hint">
        <p role="status">{props.copy?.hint ?? model.hint}</p>
        {showAccountCenter && props.accountCenter && <Button variant="ghost" nativeButton={false}
          render={<a href={safeGateHref(props.accountCenter.href)} />}>{props.accountCenter.label}</Button>}
      </div>
    </div>
  </section>;
}

function CustomerGateTenantRecovery({ locale, destination }: {
  readonly locale: GateLocale;
  readonly destination: string;
}) {
  const { switcher, switchFailed } = useProductTenantSwitcher(destination, undefined, destination);
  return <>
    <TenantScopePicker locale={locale} switcher={switcher} placement="adjacent"
      trigger={<Button size="xl" variant="outline" type="button">{tenantScopeLabel(locale)}</Button>} />
    {switchFailed && <ProductSessionActionFeedback action="switch-tenant" locale={locale} />}
  </>;
}

const customerScopeRecoveryStates = new Set<CustomerGateState>([
  "subscription", "subscription-member", "renew", "renew-member", "seat-required",
]);

export interface GatePageProps extends GateCardProps {
  readonly brandHref: string;
  readonly logoSrc?: string;
  readonly positioning?: string;
  readonly description?: string;
  readonly descriptionSecondary?: string;
  readonly copyright: string;
  readonly legalLinks: readonly { readonly label: string; readonly href: string }[];
  readonly onLocaleChange?: (locale: GateLocale) => void;
  readonly brandTag?: string;
  readonly publicLinks?: readonly { readonly label: string; readonly href: string }[];
  readonly websiteHref?: string;
}

type GateCheck = { readonly state: CustomerGateState | null; readonly retryAt?: number };

/** Browser orchestration. The product projects only decisions resolved by its own server. */
export function createCustomerGateCheck(project: (body: unknown) => CustomerGateState | null, endpoint = "/api/access") {
  const path = productLocalPath(endpoint).href;
  let pending: Promise<GateCheck> | undefined;
  return () => {
    pending ??= (async (): Promise<GateCheck> => {
      if (!navigator.onLine) return { state: "offline" };
      try {
        const response = await fetch(path, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000) });
        if (response.status === 429) {
          const retry = response.headers.get("retry-after");
          const seconds = retry && /^\d+$/.test(retry) ? Math.max(1, Math.min(Number(retry), 120)) : 5;
          return { state: "limited", retryAt: Date.now() + seconds * 1000 };
        }
        if (response.status === 503) return { state: "unavailable" };
        if (response.ok) return { state: project(await response.json()) };
      } catch {
        if (!navigator.onLine) return { state: "offline" };
      }
      return { state: "connection" };
    })().finally(() => { pending = undefined; });
    return pending;
  };
}

export function CustomerGatePage({ check, navigation, destination, failure, initialState, checkingCopy, routes, ...chrome }: Omit<GatePageProps,
  "selection" | "onRecheck" | "pending" | "tenantRecoveryDestination"> & {
    readonly check: () => Promise<GateCheck>;
    readonly navigation: ReturnType<typeof createProductAccessNavigation>;
    readonly destination: string;
    readonly failure?: SignInFailure;
    /** An access result the product already resolved on the server. */
    readonly initialState?: CustomerGateState;
    /** Visible waiting guidance for the host entry check. */
    readonly checkingCopy?: { readonly title: string; readonly hint: string };
  }) {
  const [attempt, setAttempt] = useState(failure || initialState ? 0 : 1);
  const [result, setResult] = useState<(GateCheck & { attempt: number; entryBlocked?: boolean }) | undefined>();
  const [rateWait, setRateWait] = useState(false);
  const manualCheck = useRef(false);
  const target = navigation.destination(destination);
  const checking = attempt > 0 && result?.attempt !== attempt;

  useEffect(() => {
    if (!attempt) return;
    let current = true;
    void Promise.resolve().then(check).catch((): GateCheck => ({ state: "connection" })).then(next => {
      if (!current) return;
      if (next.state === null) {
        if (!manualCheck.current && new URL(target, window.location.href).href === window.location.href) {
          setResult({state: "unavailable", attempt, entryBlocked: true});
          setRateWait(false);
        } else window.location.replace(target);
      }
      else {
        setResult({ ...next, attempt });
        setRateWait(next.retryAt !== undefined);
      }
    });
    return () => { current = false; };
  }, [attempt, check, target]);

  useEffect(() => {
    if (!result?.retryAt) return;
    const timer = window.setTimeout(() => setRateWait(false), Math.max(0, result.retryAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [result]);

  const selection = {plane: "customer" as const, state: result?.state ?? failure ?? initialState ?? "checking"};
  const entryCopy = chrome.locale === "zh-CN" ? {
    title: "\u5de5\u4f5c\u7a7a\u95f4\u5c1a\u672a\u5c31\u7eea",
    hint: "\u8bbf\u95ee\u68c0\u67e5\u5df2\u5b8c\u6210\uff0c\u9875\u9762\u5c1a\u672a\u51c6\u5907\u597d\u3002\u8bf7\u91cd\u65b0\u68c0\u67e5\uff1b\u6301\u7eed\u51fa\u73b0\u65f6\u8bf7\u8054\u7cfb\u652f\u6301\u3002",
  } : {title: "Workspace is not ready", hint: "The access check completed, but this page is not ready. Check again, or contact support if this continues."};
  return <GatePage {...chrome}
    copy={result?.entryBlocked ? entryCopy : selection.state === "checking" ? checkingCopy ?? chrome.copy : chrome.copy}
    selection={{ plane: "customer", state: result?.state ?? failure ?? initialState ?? "checking" }}
    routes={{ ...routes, signin: navigation.signInHref(target) }}
    tenantRecoveryDestination={target}
    onRecheck={() => {
      if (checking || rateWait) return;
      manualCheck.current = true;
      setAttempt(count => count + 1);
    }}
    pending={checking || rateWait}
  />;
}

export interface PublicEntryShellProps {
  readonly routePolicy?: ProductRoutePolicy;
  readonly plane?: Plane;
  readonly productName: string;
  readonly brandHref: string;
  readonly logoSrc?: string;
  readonly brandTag?: string;
  readonly locale: GateLocale;
  readonly onLocaleChange?: (locale: GateLocale) => void;
  readonly publicLinks?: readonly { readonly label: string; readonly href: string }[];
  readonly copyright: string;
  readonly legalLinks: readonly { readonly label: string; readonly href: string }[];
  readonly children: ReactNode;
  readonly websiteHref?: string;
}

/** Source composition: Yucer public-page-frame / gate-ambience at 67404d5c. */
export function PublicEntryBackground() {
  const wave = "entry-wave-" + useId().replace(/[^A-Za-z0-9_-]/g, "");
  return <div className="vxf-gate-backdrop" aria-hidden="true"><div className="vxf-gate-glow" /><svg className="vxf-gate-wave" viewBox="0 0 1440 400" preserveAspectRatio="none"><defs><path id={wave} d="M0 244 C330 300 620 236 880 150 C1120 64 1240 104 1440 46 L1440 400 L0 400 Z" /></defs><g fill="var(--primary)" fillOpacity="0.016">{Array.from({ length: 16 }, (_, i) => <use key={i} href={"#" + wave} y={i * 14} />)}</g></svg></div>;
}

/** Shared public chrome for landing, sign-in and gate pages. No authenticated product controls. */
export function PublicEntryShell(props: PublicEntryShellProps) {
  const recipe = shellRecipe("public");
  const zh = props.locale === "zh-CN";
  const plane = props.plane ?? "customer";
  const brandHref = safePlaneGateHref(plane, props.brandHref, props.routePolicy);
  return <div className="vxf-gate-page" lang={props.locale} data-plane={plane} data-shell-recipe={recipe.recipe}>
    <PublicEntryBackground />
    <header className="vxf-gate-header"><div className="vxf-gate-chrome"><div className="flex min-w-0 items-center gap-sm">{props.logoSrc ? <ShellBrandIdentity recipe="public" product={{label: props.productName, href: brandHref, logoSrc: props.logoSrc}} /> : <ShellPlatformBrand recipe="public" />}{plane === "workforce" && <ShellAdminBadge />}</div><div className="vxf-gate-header-trailing">{props.publicLinks?.length ? <nav className="vxf-gate-public-links" aria-label={zh ? "\u516c\u5171\u5bfc\u822a" : "Public navigation"}>{props.publicLinks.map(link => <Button key={link.href} variant="ghost" nativeButton={false} render={<a href={safeGateHref(link.href)} />}>{link.label}</Button>)}</nav> : null}<FullscreenProvider><ShellIconGroup label={zh ? "\u663e\u793a\u8bbe\u7f6e" : "Display controls"} spacing="actions">
      {props.onLocaleChange && <ShellLocaleSwitcher currentLocale={props.locale} locales={["zh-CN", "en-US"]} buttonLabel={zh ? "\u8bed\u8a00" : "Language"} panelLabel={zh ? "\u9009\u62e9\u8bed\u8a00" : "Choose language"} onLocaleChange={value => { if (value === "zh-CN" || value === "en-US") props.onLocaleChange?.(value); }} />}
      <ShellFullscreenToggle targetId="public-entry" getTargetElement={() => document.documentElement} enterLabel={zh ? "\u5168\u5c4f" : "Full screen"} exitLabel={zh ? "\u9000\u51fa\u5168\u5c4f" : "Exit full screen"} />
      {props.websiteHref && <ShellIconButton icon="home" label={zh ? "\u5e73\u53f0\u9996\u9875" : "Platform website"} onClick={() => window.location.assign(safeGateHref(props.websiteHref!))} />}
    </ShellIconGroup></FullscreenProvider></div></div></header>
    {props.children}
    <ShellFooter className="vxf-gate-footer" innerClassName="vxf-gate-chrome" layout="centered"
      copyright={props.copyright} legalLabel={zh ? "\u6cd5\u5f8b\u4fe1\u606f" : "Legal"}
      links={props.legalLinks.map(link => ({ ...link, href: safeGateHref(link.href) }))} />
  </div>;
}

export function GatePage(props: GatePageProps) {
  return <PublicEntryShell {...props} plane={props.selection.plane}>
    <main className="vxf-gate-main"><div className="vxf-gate-inner">
      {props.positioning && <p className="vxf-gate-positioning vx-entry-eyebrow" data-tone={props.selection.plane === "workforce" ? "warning" : "brand"}>{props.positioning}</p>}
      <GateCard {...props} />
      {(props.description || props.descriptionSecondary) && <div className="vxf-gate-description"><p>{props.description}</p>{props.descriptionSecondary && <p>{props.descriptionSecondary}</p>}</div>}
    </div>
    </main>
  </PublicEntryShell>;
}

/** Anonymous product entry uses the same card, chrome and content geometry as gates. */
export interface PublicEntryPageProps extends Omit<PublicEntryShellProps, "children"> {
  readonly plane: Plane;
  readonly title: string;
  readonly hint: string;
  readonly enterHref: string;
  readonly enterLabel: string;
  readonly positioning?: string;
  readonly description?: string;
  readonly descriptionSecondary?: string;
  readonly accountSummary?: NonNullable<GateCardProps["accountSummary"]>;
  readonly accountCenter?: NonNullable<GateCardProps["accountCenter"]>;
}

export function PublicEntryPage(props: PublicEntryPageProps) {
  return <GatePage {...props} presentation="entry" selection={{ plane: props.plane, state: "signin" }}
    copy={{ title: props.title, hint: props.hint }} routes={{ signin: safePlaneGateHref(props.plane, props.enterHref, props.routePolicy) }}
    actionLabels={{ signin: props.enterLabel }} onRecheck={() => {}} />;
}

export interface GateEntryBoundaryProps extends Omit<GatePageProps, "selection" | "presentation"> {
  readonly plane: Plane;
  /** Already verified host projection; null means the check is still pending. */
  readonly decision: AccessDecision | null;
  readonly children: ReactNode;
}

/** Controls presentation only. It does not establish a session or authorize an API. */
export function GateEntryBoundary({ plane, decision, children, ...props }: GateEntryBoundaryProps) {
  const selection = entryGateSelection(plane, decision);
  return selection ? <GatePage {...props} selection={selection} /> : <>{children}</>;
}

/** DS modal semantics; Escape, the backdrop and a close button cannot bypass recovery. */
export function GateRecovery(props: GateCardProps) {
  const titleId = useId();
  if (props.selection.state === "checking") {
    return <p role="status" className="sr-only">{resolveGate(props.selection, props.locale).title}</p>;
  }
  return <Dialog open onOpenChange={() => {}}><DialogContent showCloseButton={false} className="vxf-gate-recovery" aria-labelledby={titleId}>
    <DialogTitle className="sr-only">{resolveGate(props.selection, props.locale).title}</DialogTitle>
    <GateCard {...props} titleId={titleId} recovery />
  </DialogContent></Dialog>;
}

export type GateRecoveryAction = { readonly label: string } & (
  | { readonly href: string; readonly newTab?: boolean }
  | { readonly onClick: () => void }
);

/** Preserve the mounted workspace while its host coordinates draft recovery. */
export function GateRecoveryDialog({ selection, actions, locale, onDismiss }: {
  readonly selection: GateSelection;
  readonly actions: readonly GateRecoveryAction[];
  readonly locale: GateLocale;
  readonly onDismiss?: (() => void) | undefined;
}) {
  const copy = resolveGate(selection, locale);
  return <Dialog open onOpenChange={open => { if (!open) onDismiss?.(); }}>
    <DialogContent showCloseButton={false}>
      <DialogHeader aria-busy={copy.busy}>
        <DialogTitle>{copy.title}</DialogTitle>
        <DialogDescription>{copy.hint}</DialogDescription>
      </DialogHeader>
      {actions.length > 0 && <DialogFooter>
        {actions.map((action, index) => <GateActionButton key={action.label} plane={selection.plane} action={action} index={index} />)}
      </DialogFooter>}
    </DialogContent>
  </Dialog>;
}

export interface GateSessionBoundaryProps extends Omit<GateCardProps, "selection"> {
  readonly plane: Plane;
  readonly context: { readonly scopeKey: string; readonly generation: number };
  readonly decision: AccessDecision | null;
  readonly children: ReactNode;
  /** Hosts stop reads/subscriptions on false. Restoring true never retries commands. */
  readonly onAvailabilityChange?: (available: boolean) => void;
}
/** A new scope remounts the protected subtree; old drafts never appear in a new identity. */
export function GateSessionBoundary(props: GateSessionBoundaryProps) {
  return <SessionBoundaryScope key={JSON.stringify([props.plane, props.context.scopeKey, props.context.generation])} {...props} />;
}
function SessionBoundaryScope({ decision, context, plane, children, onAvailabilityChange, ...card }: GateSessionBoundaryProps) {
  const [admitted, setAdmitted] = useState(false);
  let selection = entryGateSelection(plane, decision);
  if (!selection && (decision?.state !== "allowed" || decision.scopeKey !== context.scopeKey || decision.generation !== context.generation)) selection = { plane, state: "changed" };
  const available = selection === null;
  const recoverable = decision === null || decision?.state === "reauthentication-required" || decision?.state === "unavailable";
  const retain = available || admitted && recoverable;
  if (available && !admitted) setAdmitted(true);
  else if (!retain && admitted) setAdmitted(false);
  useEffect(() => { onAvailabilityChange?.(available); }, [available, onAvailabilityChange]);
  return <ProtectedInteractionContext.Provider value={!available}>
    <div data-session-boundary data-available={available}>
      <div data-protected-content hidden={!available} inert={!available}>{retain ? children : null}</div>
      {selection && <GateRecovery {...card} selection={selection} />}
    </div>
  </ProtectedInteractionContext.Provider>;
}
