"use client";

import { useEffect, useId, useRef } from "react";
import { Avatar, AvatarFallback, Button, NativeSelect, ShellBrand, ShellLegalFooter } from "@vxture/design-system";
import type { SessionSnapshot } from "../contracts/index.js";
import { parseSessionSnapshot } from "../contracts/index.js";
import { gateIdentity, resolveGate, safeGateHref } from "./index.js";
import type { GateActionKey, GateLocale, GateRoutes, GateSelection } from "./index.js";

export interface GateCardProps {
  readonly selection: GateSelection;
  readonly productName: string;
  readonly locale: GateLocale;
  readonly routes?: GateRoutes;
  readonly identity?: SessionSnapshot;
  readonly copy?: { readonly title: string; readonly hint: string };
  readonly actionLabels?: Readonly<Partial<Record<GateActionKey, string>>>;
  readonly onRecheck: () => void;
  readonly pending?: boolean;
}

/** One card for standalone, landing and blocking recovery presentations. */
export function GateCard(props: GateCardProps & { readonly titleId?: string; readonly recovery?: boolean }) {
  const { selection, productName, locale, routes, onRecheck, pending = false } = props;
  const model = resolveGate(selection, locale, routes);
  const identity = gateIdentity(props.identity ? parseSessionSnapshot(props.identity) : undefined, selection.plane);
  const Title = props.recovery ? "h2" : "h1";
  return <section className="vxf-gate-card" data-gate-plane={selection.plane} data-gate-state={selection.state} lang={locale} aria-busy={model.busy || pending}>
    <div className="vxf-gate-content">
      <div className="vxf-gate-heading" role={model.busy ? "status" : undefined}>
        <p className="vxf-gate-welcome">WELCOME TO {productName}</p>
        <Title id={props.titleId}>{props.copy?.title ?? model.title}</Title>
      </div>
      <div className="vxf-gate-motif" aria-hidden="true" />
      <div className="vxf-gate-core">
        {identity && <div className="vxf-gate-identity">
          <Avatar><AvatarFallback>{identity.person!.displayName.slice(0, 1)}</AvatarFallback></Avatar>
          <div><p>{identity.person!.displayName}</p>
            {identity.plane === "customer" && identity.workspace && <p className="vxf-gate-scope">{[identity.workspace.organizationShortName ?? identity.workspace.organizationName, identity.workspace.workspaceName].filter(Boolean).join(" \u00b7 ")}</p>}
          </div>
        </div>}
        <div className="vxf-gate-actions">
          {model.actions.map((action, index) => {
            const label = props.actionLabels?.[action.key] ?? action.label;
            const variant = index === 0 ? "default" : "outline";
            return action.href
              ? <Button size="xl" variant={variant} key={action.key} nativeButton={false} render={<a href={action.href} target={action.newTab || props.recovery ? "_blank" : undefined} rel={action.newTab || props.recovery ? "noopener noreferrer" : undefined}/>}>{label}</Button>
              : <Button size="xl" variant={variant} type="button" key={action.key} disabled={pending} onClick={onRecheck}>{label}</Button>;
          })}
        </div>
      </div>
      <p className="vxf-gate-hint" role="status">{props.copy?.hint ?? model.hint}</p>
    </div>
  </section>;
}

export interface GatePageProps extends GateCardProps {
  readonly brandHref: string;
  readonly logoSrc?: string;
  readonly positioning?: string;
  readonly description?: string;
  readonly copyright: string;
  readonly legalLinks: readonly { readonly label: string; readonly href: string }[];
  readonly onLocaleChange?: (locale: GateLocale) => void;
}

/** Public chrome only; authenticated Header modes belong to a separate framework. */
export function GatePage(props: GatePageProps) {
  return <div className="vxf-gate-page" lang={props.locale}>
    <header className="vxf-gate-header"><ShellBrand href={safeGateHref(props.brandHref)} logoSrc={props.logoSrc ? safeGateHref(props.logoSrc) : undefined} label={props.productName} className="min-w-0 flex-1 shrink" labelClassName="text-heading-1 min-w-0 shrink truncate" logoClassName="size-icon-xl" />
      {props.onLocaleChange && <NativeSelect aria-label={props.locale === "zh-CN" ? "\u8bed\u8a00" : "Language"} value={props.locale} onChange={event => props.onLocaleChange?.(event.currentTarget.value as GateLocale)}><option value="zh-CN">{"CN \u7b80\u4f53\u4e2d\u6587"}</option><option value="en-US">EN English</option></NativeSelect>}
    </header>
    <main className="vxf-gate-main"><GateCard {...props} />
      {(props.positioning || props.description) && <div className="vxf-gate-description"><p>{props.positioning}</p><p>{props.description}</p></div>}
    </main>
    <ShellLegalFooter copyright={props.copyright} legalLabel={props.locale === "zh-CN" ? "\u6cd5\u5f8b\u4fe1\u606f" : "Legal"} links={props.legalLinks.map(link => ({ label: link.label, href: safeGateHref(link.href) }))} />
  </div>;
}

/** Native modal semantics preserve mounted drafts and cannot be dismissed to bypass a gate. */
export function GateRecovery(props: GateCardProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const node = ref.current;
    if (node && !node.open) node.showModal();
    return () => node?.close();
  }, []);
  return <dialog ref={ref} className="vxf-gate-recovery" aria-labelledby={titleId} aria-modal="true" onCancel={event => event.preventDefault()} onKeyDown={event => {
    if (event.key !== "Tab") return;
    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),[tabindex="0"]'));
    const first = controls[0], last = controls.at(-1);
    if (!first || !last) { event.preventDefault(); return; }
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }}>
    <GateCard {...props} titleId={titleId} recovery />
  </dialog>;
}
