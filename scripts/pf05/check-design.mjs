import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const tsx=await readFile(new URL('../../packages/framework/src/shell/react.tsx',import.meta.url),'utf8');
const css=await readFile(new URL('../../packages/framework/styles/shell.css',import.meta.url),'utf8');
export function checkShellDesign(source,styles){
  for(const name of ['ShellUserMenu','ShellPreferencePanel','ShellPanelContent','ShellPanelPage','ShellPanelSection','ShellPanelRow','ShellResourceMenu','ShellProductBrand','ShellLauncher','ShellSearchBox','ShellSidebarFrame','ContentWidthContainer','ShellScrollFeedback'])assert.ok(source.includes('<'+name),`Missing shell component ${name}`);
  assert.ok(source.includes('<AppSidebarNav'));assert.ok(source.includes('gutter="page"'));
  assert.ok(source.includes("mode.buttons.map"));assert.ok(source.includes('onSignOut'));assert.ok(source.includes('validateShellDestinations'));
  assert.ok(source.includes('controller.abort()'));assert.ok(source.includes('current === generation.current'));
  assert.ok(!/process\.env|innerHTML|dangerouslySetInnerHTML|document\.write/.test(source));
  assert.ok(!/\.vx-product-shell\s+(?:button|input)|\[data-radix|\.vx-shell-(?:scope|account).*font-size/.test(styles),'No internal control overrides');
  const typography=[...styles.matchAll(/(?:font(?:-family|-size|-weight)?|line-height|letter-spacing)\s*:\s*([^;}]+)/g)].map(m=>m[1]);
  for(const value of typography)assert.ok(value.includes('var(')&&!/[0-9](?:px|rem|vw)/.test(value),'Typography requires DS tokens');
  assert.match(styles, /\.vx-shell-navigation nav\s*\{[^}]*\bgap:\s*var\(--space-2xs\)/);
}
checkShellDesign(tsx,css);
for(const change of [s=>s.replaceAll('ShellUserMenu','CustomUserMenu'),s=>s.replace('gutter="page"','gutter="none"'),s=>s.replace('controller.abort()','void 0')])assert.throws(()=>checkShellDesign(change(tsx),css));
for(const change of [s=>s.replace('gap:var(--space-2xs)','gap:9px'),s=>s+'\n.vx-product-shell button{padding:0}',s=>s+'\n.vx-product-header{font-size:17.5px}'])assert.throws(()=>checkShellDesign(tsx,change(css)));
console.log('PF05 DS composition, typography and six source mutation controls passed.');
