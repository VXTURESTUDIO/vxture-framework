"use client";
import { createContext, useContext, useEffect, useId } from "react";
/** Undefined means standalone; null means the shell dock is mounting. */
export const ShellInspectorContext = createContext<HTMLElement | null | undefined>(undefined);
export const ShellRegionContext = createContext<{
  readonly auxiliaryTarget: HTMLElement | null;
  readonly inspector: boolean;
  readonly inspectorDocked?: boolean;
  readonly available: number;
  readonly registerInspector: (id: string, active: boolean) => void;
} | null>(null);
/** Registers a persistent task inspector; auxiliary content cannot replace it. */
export function useShellInspectorTarget() {
  const target = useContext(ShellInspectorContext), regions = useContext(ShellRegionContext), id = useId();
  const register = regions?.registerInspector;
  useEffect(() => { register?.(id, true); return () => register?.(id, false); }, [id, register]);
  return target;
}
