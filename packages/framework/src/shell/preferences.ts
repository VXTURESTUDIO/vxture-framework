/**
 * Product-owned persistence adapter for display preferences. No cookies or authority.
 * @package @vxturestudio/app-framework
 * @layer Presentation
 * @category preferences
 * @author AI-Generated
 * @date 2026-12-01
 */
export interface DisplayPreferences {
  readonly mode: "system" | "light" | "dark";
  readonly density: "compact" | "default" | "comfortable";
  readonly fontSize: "small" | "default" | "large";
  readonly locale: string;
  readonly contentWidth: "narrow" | "default" | "wide";
}
export interface PreferenceStoragePort { getItem(key: string): string | null; setItem(key: string, value: string): void }
export interface PreferenceEventsPort { subscribe(listener: (key: string | null) => void): () => void }
export interface PreferenceAdapter {
  read(): DisplayPreferences;
  write(value: DisplayPreferences): void;
  subscribe(listener: (value: DisplayPreferences) => void): () => void;
  dispose(): void;
}
export function parseDisplayPreferences(raw: unknown, locales: readonly string[]): DisplayPreferences {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid display preferences");
  if (Object.getPrototypeOf(raw) !== Object.prototype && Object.getPrototypeOf(raw) !== null || Reflect.ownKeys(raw).some(key => typeof key !== 'string')) throw new Error("Invalid display preferences");
  if (Object.values(Object.getOwnPropertyDescriptors(raw)).some(descriptor => !('value' in descriptor))) throw new Error("Invalid display preferences");
  const v = raw as Record<string, unknown>;
  if (Object.keys(v).sort().join() !== "contentWidth,density,fontSize,locale,mode" ||
      !["system", "light", "dark"].includes(v.mode as string) || !["compact", "default", "comfortable"].includes(v.density as string) ||
      !["small", "default", "large"].includes(v.fontSize as string) || !["narrow", "default", "wide"].includes(v.contentWidth as string) ||
      typeof v.locale !== "string" || !locales.includes(v.locale)) throw new Error("Invalid display preferences");
  return Object.freeze({ mode: v.mode, density: v.density, fontSize: v.fontSize, locale: v.locale, contentWidth: v.contentWidth } as DisplayPreferences);
}
/** Host chooses deployment/plane/optional account namespace. Ports are explicit and optional. */
export function createPreferenceAdapter(options: {
  readonly namespace: string;
  readonly locales: readonly string[];
  readonly defaults: DisplayPreferences;
  readonly storage?: PreferenceStoragePort;
  readonly events?: PreferenceEventsPort;
}): PreferenceAdapter {
  if (!/^[A-Za-z0-9][A-Za-z0-9:_.-]{0,255}$/.test(options.namespace) || !options.locales.length || options.locales.some(code => !/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(code))) throw new Error("Invalid preference configuration");
  const key = options.namespace, locales = Object.freeze([...options.locales]), storage = options.storage, events = options.events;
  let value = parseDisplayPreferences(options.defaults, locales), disposed = false, unsubscribe: (() => void) | null = null;
  const listeners = new Set<(value: DisplayPreferences) => void>();
  const read = () => {
    if (disposed) return value;
    try { const saved = storage?.getItem(key); if (saved && saved.length <= 2048) value = parseDisplayPreferences(JSON.parse(saved), locales); } catch { /* Session state remains usable. */ }
    return value;
  };
  const emit = () => { for (const listener of listeners) listener(value); };
  return Object.freeze({
    read,
    write(next: DisplayPreferences) {
      if (disposed) throw new Error("Preference adapter disposed");
      value = parseDisplayPreferences(next, locales);
      try { storage?.setItem(key, JSON.stringify(value)); } catch { /* Persistence is optional, never a permission source. */ }
      emit();
    },
    subscribe(listener: (value: DisplayPreferences) => void) {
      if (disposed) throw new Error("Preference adapter disposed");
      listeners.add(listener);
      if (listeners.size === 1 && events) unsubscribe = events.subscribe(changed => { if (!disposed && (changed === key || changed === null)) { read(); emit(); } });
      return () => { listeners.delete(listener); if (!listeners.size) { unsubscribe?.(); unsubscribe = null; } };
    },
    dispose() { disposed = true; listeners.clear(); unsubscribe?.(); unsubscribe = null; },
  });
}
