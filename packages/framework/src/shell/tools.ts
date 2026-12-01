/**
 * App-owned tool order; visual controls stay in DS.
 * @package @vxturestudio/app-framework
 * @layer Presentation
 * @category shell
 * @author AI-Generated
 * @date 2026-12-01
 */
export const STANDARD_SHELL_TOOLS = Object.freeze(['theme', 'locale', 'fullscreen', 'help', 'notifications', 'settings'] as const);
export type ShellToolKey = typeof STANDARD_SHELL_TOOLS[number];
export interface ShellToolBinding { readonly key: ShellToolKey; readonly functionKey: string }
/** Values are identifiers only. Hosts bind functions; ordering never grants permission. */
export function resolveShellToolPreset(bindings: readonly ShellToolBinding[], order: readonly ShellToolKey[] = STANDARD_SHELL_TOOLS): readonly ShellToolBinding[] {
  if (!Array.isArray(bindings) || !Array.isArray(order) || new Set(order).size !== order.length || order.some(key => !STANDARD_SHELL_TOOLS.includes(key))) throw new Error('Invalid shell tool preset');
  const map = new Map<ShellToolKey, ShellToolBinding>();
  for (const binding of bindings) {
    if (!binding || Object.keys(binding).sort().join() !== 'functionKey,key' || !STANDARD_SHELL_TOOLS.includes(binding.key) || map.has(binding.key) || !/^[a-z][a-z0-9-]{0,63}$/.test(binding.functionKey)) throw new Error('Invalid shell tool binding');
    map.set(binding.key, Object.freeze({ key: binding.key, functionKey: binding.functionKey }));
  }
  if (bindings.some(binding => !order.includes(binding.key))) throw new Error('Configured tool missing from order');
  return Object.freeze(order.flatMap(key => { const binding = map.get(key); return binding ? [binding] : []; }));
}
