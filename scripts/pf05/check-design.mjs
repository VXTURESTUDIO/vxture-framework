import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const tsx=await readFile(new URL('../../packages/framework/src/shell/react.tsx',import.meta.url),'utf8');
const css=await readFile(new URL('../../packages/framework/styles/shell.css',import.meta.url),'utf8');
export function checkShellDesign(source,styles){
  for(const name of ['ShellUserMenu','ShellPreferencePanel','ShellPanelContent','ShellPanelHeader','ShellPanelSection','ShellPanelRow','ShellScopeButton','ShellSidebarFrame','ShellSidebarNav','ShellLegalFooter'])assert.ok(source.includes('<'+name),`Missing DS ${name}`);
  assert.ok(source.includes('iconClassName="size-icon-lg"'));assert.ok(source.includes('logoClassName="size-icon-xl"'));
  assert.ok(source.includes("mode.buttons.map"));assert.ok(source.includes('onSignOut'));assert.ok(source.includes('validateShellDestinations'));
  assert.ok(source.includes('e.nativeEvent.isComposing'));assert.ok(source.includes('controller.abort()'));assert.ok(source.includes('current === generation.current'));
  assert.ok(!/process\.env|innerHTML|dangerouslySetInnerHTML|document\.write/.test(source));
  assert.ok(!/\.vx-product-shell\s+(?:button|input)|\[data-radix|\.vx-shell-(?:scope|account).*font-size/.test(styles),'No internal control overrides');
  const typography=[...styles.matchAll(/(?:font(?:-family|-size|-weight)?|line-height|letter-spacing)\s*:\s*([^;}]+)/g)].map(m=>m[1]);
  assert.ok(typography.length>0);for(const value of typography)assert.ok(value.includes('var(')&&!/[0-9](?:px|rem|vw)/.test(value),'Typography requires DS tokens');
  assert.ok(styles.includes('gap:16px'));assert.ok(styles.includes('gap:8px'));assert.ok(styles.includes('gap:4px'));assert.ok(styles.includes('var(--shell-sidebar-safe-inset)'));
}
checkShellDesign(tsx,css);
for(const change of [s=>s.replaceAll('ShellUserMenu','CustomUserMenu'),s=>s.replace('iconClassName="size-icon-lg"','iconClassName="size-icon-sm"'),s=>s.replace('e.nativeEvent.isComposing','false')])assert.throws(()=>checkShellDesign(change(tsx),css));
for(const change of [s=>s.replace('gap:16px','gap:8px'),s=>s.replace('var(--shell-sidebar-safe-inset)','64px'),s=>s.replace('font-size:var(--vx-text-lg)','font-size:17.5px')])assert.throws(()=>checkShellDesign(tsx,change(css)));
console.log('PF05 DS composition, typography and six source mutation controls passed.');
