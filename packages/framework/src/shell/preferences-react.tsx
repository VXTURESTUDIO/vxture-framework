"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ControlledThemeProvider, ContentWidthProvider, type ThemeContextValue } from '@vxture/design-system';
import { parseDisplayPreferences, type DisplayPreferences, type PreferenceAdapter } from './preferences.js';
export interface AppPreferencesProviderProps {
  readonly children: ReactNode;
  readonly initial: DisplayPreferences;
  readonly adapter: PreferenceAdapter;
  readonly locales: readonly string[];
  readonly onReady?: () => void;
}
export interface AppPreferencesValue { readonly preferences: DisplayPreferences; readonly change: (next: Partial<DisplayPreferences>) => void }
const AppPreferencesContext = createContext<AppPreferencesValue | null>(null);
/** Allows framework shell composition to reuse the host's single preference authority. */
export function useOptionalAppPreferences() { return useContext(AppPreferencesContext); }
/** Product supplies scoped storage and SSR defaults; no cookies or implicit grants. */
export function AppPreferencesProvider({children,initial,adapter,locales,onReady}:AppPreferencesProviderProps) {
  const [preferences,setPreferences]=useState(()=>parseDisplayPreferences(initial,locales));
  const [systemDark,setSystemDark]=useState(false);
  const [hydrated,setHydrated]=useState(false);
  useEffect(()=>{setPreferences(adapter.read());setHydrated(true);return adapter.subscribe(setPreferences);},[adapter]);
  useEffect(()=>{const media=window.matchMedia('(prefers-color-scheme: dark)');const update=()=>setSystemDark(media.matches);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
  useEffect(()=>{onReady?.();},[onReady]);
  const change=(next:Partial<DisplayPreferences>)=>adapter.write({...adapter.read(),...next});
  const theme=preferences.mode==='system'?(systemDark?'dark':'light'):preferences.mode;
  const value:ThemeContextValue={...preferences,theme,
    setMode:mode=>change({mode}),setTheme:mode=>{if(mode==='system'||mode==='light'||mode==='dark')change({mode});},
    toggle:()=>change({mode:theme==='dark'?'light':'dark'}),setDensity:density=>change({density}),setFontSize:fontSize=>change({fontSize})};
  return <AppPreferencesContext.Provider value={{preferences,change}}><ControlledThemeProvider value={value}><ContentWidthProvider value={preferences.contentWidth} bootstrap={!hydrated} onValueChange={contentWidth=>change({contentWidth})}>{children}</ContentWidthProvider></ControlledThemeProvider></AppPreferencesContext.Provider>;
}
