import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=(await readFile(new URL('../../packages/framework/src/resources/react.tsx',import.meta.url),'utf8')).replace(/\s/g,'');
export function checkResourceDesign(s){s=s.replace(/\s/g,'');for(const name of ['ShellPanelRow','ShellPanelSection','EmptyState','Button'])assert.ok(s.includes('<'+name));assert.ok(s.includes('parseResourceReport'));assert.ok(s.includes('parseHistoryPage'));assert.ok(s.includes("r.state==='ready'"));assert.ok(s.includes('labels[r.state]'));assert.ok(s.includes('description={descriptions?.[r.metric]}'));assert.ok(s.includes('rawAmount??unknownLabel'));assert.ok(!/style=|className=|fontSize|font-size|dangerouslySetInnerHTML|progressbar|Number\(/.test(s));}
checkResourceDesign(source);
for(const change of [s=>s.replaceAll('ShellPanelRow','CustomRow'),s=>s.replaceAll('EmptyState','CustomEmpty'),s=>s.replace('labels[r.state]','"0"'),s=>s.replace('rawAmount??unknownLabel','rawAmount??"0"')])assert.throws(()=>checkResourceDesign(change(source)));
console.log('PF06 DS rows, unknown states and four source mutation controls passed.');
