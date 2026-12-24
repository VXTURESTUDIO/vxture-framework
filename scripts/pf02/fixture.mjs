import { write } from '../pf01/helpers.mjs';

export async function writeGateFixture(directory) {
  await write(directory, 'tsconfig.json', JSON.stringify({ compilerOptions: {
    target: 'ES2022', module: 'esnext', moduleResolution: 'bundler', jsx: 'preserve',
    strict: true, noEmit: true, esModuleInterop: true, skipLibCheck: false,
    plugins: [{ name: 'next' }],
  }, include: ['next-env.d.ts', '**/*.ts', '**/*.tsx', '.next/types/**/*.ts'], exclude: ['node_modules'] }));
  await write(directory, 'next.config.mjs', 'export default {experimental:{cpus:1},outputFileTracingRoot:process.cwd()};\n');
  await write(directory, 'postcss.config.mjs', 'export default {plugins:{"@tailwindcss/postcss":{}}};\n');
  await write(directory, 'app/globals.css', `@import "tailwindcss";
@import "@vxture/design-system/styles/globals.css";
@import "@vxture/design-system/styles/fonts.css";
@import "@vxturestudio/app-framework/styles/gates.css";
@source "../node_modules/@vxture/design-system/dist";
@source "../node_modules/@vxturestudio/app-framework/dist";
`);
  await write(directory, 'app/layout.tsx', `import './globals.css';
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}`);
  await write(directory, 'app/page.tsx', `"use client";
import {useState} from 'react';
import {Button,Input,NativeSelect} from '@vxture/design-system';
import {GatePage,GateRecovery} from '@vxturestudio/app-framework/gates/react';
import {CUSTOMER_GATE_STATES,WORKFORCE_GATE_STATES} from '@vxturestudio/app-framework/gates';
import type {GateSelection,GateLocale} from '@vxturestudio/app-framework/gates';
import type {SessionSnapshot} from '@vxturestudio/app-framework/contracts';
export default function Page(){
const [selection,setSelection]=useState<GateSelection>({plane:'customer',state:'signin'});
const [locale,setLocale]=useState<GateLocale>('en-US');
const [recovery,setRecovery]=useState(false),[count,setCount]=useState(0),[long,setLong]=useState(false);
const states=selection.plane==='customer'?CUSTOMER_GATE_STATES:WORKFORCE_GATE_STATES;
const identity:SessionSnapshot=selection.plane==='customer'?{schemaVersion:1,plane:'customer',status:'authenticated',scopeKey:'fixture-customer',person:{displayName:'Preview user'},workspace:{organizationName:'Preview organization',organizationShortName:'Preview',workspaceName:'Sample workspace'}}:{schemaVersion:1,plane:'workforce',status:'authenticated',scopeKey:'fixture-staff',person:{displayName:'Preview staff'}};
const props={selection,locale,productName:long?'Long product identity '.repeat(6):'Framework preview',identity,onRecheck:()=>setCount(c=>c+1),...(long?{copy:{title:'A detailed access state requiring review '.repeat(4),hint:'This is a long explanation that must reflow without clipping '.repeat(8)}}:{})};
return <><div className="flex flex-wrap gap-4 p-4" data-fixture-controls>
<NativeSelect aria-label="Plane" value={selection.plane} onChange={e=>setSelection({plane:e.target.value as 'customer'|'workforce',state:'signin'})}><option value="customer">Customer</option><option value="workforce">Workforce</option></NativeSelect>
<NativeSelect aria-label="State" value={selection.state} onChange={e=>setSelection({...selection,state:e.target.value} as GateSelection)}>{states.map(state=><option key={state}>{state}</option>)}</NativeSelect>
<NativeSelect aria-label="Fixture locale" value={locale} onChange={e=>setLocale(e.target.value as GateLocale)}><option value="en-US">English</option><option value="zh-CN">Chinese</option></NativeSelect>
<Button onClick={()=>setRecovery(true)}>Open recovery</Button><Button onClick={()=>setLong(v=>!v)}>Toggle long copy</Button>
<Input aria-label="Preserved draft" defaultValue="Unsaved work"/><output aria-label="Rechecks">{count}</output>
<Button size="xl" lang={locale} data-ds-reference>DS reference</Button>
</div><GatePage {...props} positioning="FRAMEWORK PREVIEW" description="统一入口与门禁预览" descriptionSecondary="Preview the shared entry and access gates" brandHref={selection.plane==='workforce'?'/operations':'/'} copyright="Framework preview" legalLinks={[{label:'Privacy',href:'/privacy'}]} onLocaleChange={setLocale}/>
{recovery&&<GateRecovery {...props}/>}</>;
}`);
}
