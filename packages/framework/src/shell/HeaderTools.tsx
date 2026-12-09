"use client";
/**
 * App-owned standard tool ordering; all controls are public DS primitives.
 * @package @vxturestudio/app-framework
 * @layer Presentation
 * @category shell
 * @author AI-Generated
 * @date 2026-12-06
 */


import * as React from "react";
import type { ReactNode } from "react";
import {
  Drawer,
  ShellLocaleSwitcher,
  useFullscreen,
} from "@vxture/design-system";
import type { DrawerWidth, FullscreenMode } from "@vxture/design-system";
import type { ThemeMode } from "@vxture/design-system";
import type { LocaleSelectOption } from "@vxture/design-system";
import {
  ShellToolbox,
  ShellToolboxButton,
  ShellToolboxLink,
} from "@vxture/design-system";

export interface ShellHeaderThemeTool {
  
  current: ThemeMode;
  onChange: (next: "light" | "dark") => void;
  
  toDarkLabel: string;
  
  toLightLabel: string;
}

export interface ShellHeaderLocaleTool {
  current: string;
  
  options: LocaleSelectOption[];
  onChange: (locale: string) => void;
  label: string;
  
  panelLabel?: string | undefined;
}

export interface ShellHeaderFullscreenTool {
  enterLabel: string;
  exitLabel: string;
  
  targetId?: string | undefined;
  mode?: FullscreenMode | undefined;
  
  getTargetElement?: (() => HTMLElement | null) | undefined;
}

export interface ShellHeaderLinkTool {
  label: string;
  href: string;
}

export interface ShellHeaderNotificationsTool {
  label: string;
  
  unread?: boolean | undefined;
  
  title?: ReactNode;
  
  children: ReactNode;
  
  width?: DrawerWidth | undefined;
  
  closeLabel?: string | undefined;
  
  onOpenChange?: ((open: boolean) => void) | undefined;
}

export interface ShellHeaderToolsProps {
  
  label: string;
  
  theme?: ShellHeaderThemeTool | undefined;
  
  locale?: ShellHeaderLocaleTool | undefined;
  
  fullscreen?: ShellHeaderFullscreenTool | undefined;
  
  help?: ShellHeaderLinkTool | undefined;
  
  notifications?: ShellHeaderNotificationsTool | undefined;
  
  settings?: ShellHeaderLinkTool | undefined;
  
  linkComponent?: React.ElementType | undefined;
  className?: string | undefined;
}


export function ShellHeaderTools({
  label,
  theme,
  locale,
  fullscreen,
  help,
  notifications,
  settings,
  linkComponent,
  className,
}: Readonly<ShellHeaderToolsProps>) {
  if (!theme && !locale && !fullscreen && !help && !notifications && !settings)
    return null;
  return (
    <ShellToolbox label={label} className={className}>
      {theme ? <ThemeTool {...theme} /> : null}
      {locale ? <LocaleTool {...locale} /> : null}
      {fullscreen ? <FullscreenTool {...fullscreen} /> : null}
      {help ? (
        <ShellToolboxLink
          icon="help"
          label={help.label}
          href={help.href}
          newTab
          linkComponent={linkComponent}
        />
      ) : null}
      {notifications ? <NotificationsTool {...notifications} /> : null}
      {settings ? (
        <ShellToolboxLink
          icon="settings"
          label={settings.label}
          href={settings.href}
          linkComponent={linkComponent}
        />
      ) : null}
    </ShellToolbox>
  );
}


function ThemeTool({
  current,
  onChange,
  toDarkLabel,
  toLightLabel,
}: Readonly<ShellHeaderThemeTool>) {
  const dark = current === "dark";
  return (
    <ShellToolboxButton
      icon={dark ? "moon" : "sun"}
      label={dark ? toLightLabel : toDarkLabel}
      onClick={() => onChange(dark ? "light" : "dark")}
    />
  );
}

function LocaleTool({
  current,
  options,
  onChange,
  label,
  panelLabel,
}: Readonly<ShellHeaderLocaleTool>) {
  return <ShellLocaleSwitcher currentLocale={current} options={options} onLocaleChange={onChange} buttonLabel={label} panelLabel={panelLabel ?? label}/>;
}

function FullscreenTool({
  enterLabel,
  exitLabel,
  targetId = "app",
  mode = "native",
  getTargetElement,
}: Readonly<ShellHeaderFullscreenTool>) {
  const { enter, exit, isFullscreen, ...state } = useFullscreen();
  const active =
    isFullscreen && state.targetId === targetId && state.mode === mode;
  return (
    <ShellToolboxButton
      icon={active ? "corners-in" : "corners-out"}
      label={active ? exitLabel : enterLabel}
      active={active}
      onClick={() => {
        if (active) {
          exit();
          return;
        }
        const target =
          getTargetElement?.() ??
          (typeof document === "undefined" ? null : document.documentElement);
        if (target) enter(targetId, target, { mode });
      }}
    />
  );
}

function NotificationsTool({
  label,
  unread = false,
  title,
  children,
  width = "sm",
  closeLabel,
  onOpenChange,
}: Readonly<ShellHeaderNotificationsTool>) {
  const [open, setOpen] = React.useState(false);
  const change = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };
  return (
    <>
      <ShellToolboxButton
        icon="bell"
        label={label}
        badge={unread}
        active={open}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => change(true)}
      />
      <Drawer
        open={open}
        onClose={() => change(false)}
        side="right"
        width={width}
        title={title ?? label}
        {...(closeLabel ? { closeLabel } : {})}
      >
        {children}
      </Drawer>
    </>
  );
}

export {
  ThemeTool as ShellThemeTool,
  LocaleTool as ShellLocaleTool,
  FullscreenTool as ShellFullscreenTool,
  NotificationsTool as ShellNotificationsTool,
};
