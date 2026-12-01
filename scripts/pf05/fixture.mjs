import { write } from '../pf01/helpers.mjs';
export async function writeShellFixture(directory) {
  await write(directory,'next.config.mjs','export default {experimental:{cpus:1},outputFileTracingRoot:process.cwd()};\n');
  await write(directory,'postcss.config.mjs','export default {plugins:{"@tailwindcss/postcss":{}}};\n');
  await write(directory,'tsconfig.json',JSON.stringify({compilerOptions:{target:'ES2022',module:'esnext',moduleResolution:'bundler',jsx:'preserve',strict:true,noEmit:true,esModuleInterop:true,skipLibCheck:false,plugins:[{name:'next'}]},include:['next-env.d.ts','**/*.ts','**/*.tsx','.next/types/**/*.ts'],exclude:['node_modules']}));
  await write(directory,'app/globals.css',`@import "tailwindcss";
@import "@vxture/design-system/styles/globals.css";
@import "@vxture/design-system/styles/fonts.css";
@import "@vxture/design-system/styles/brand.css";
@import "@vxturestudio/product-framework/styles/shell.css";
@source "../node_modules/@vxture/design-system/dist";
@source "../node_modules/@vxturestudio/product-framework/dist";
`);
  await write(directory,'app/layout.tsx',`import './globals.css';export default function Layout({children}:{children:React.ReactNode}){return <html lang="en" suppressHydrationWarning><body>{children}</body></html>}`);
  await write(directory,'app/page.tsx',`"use client";
import {useEffect,useState} from 'react';
import {ThemeProvider,useTheme,Input,ShellPanelSurface,ShellPanelHeader,ShellPanelSection,ShellPanelRow,ShellUserPanel,ShellIconButton,ShellSidebarFrame,ShellSidebarNav} from '@vxture/design-system';
import {ProductShell} from '@vxturestudio/product-framework/shell/react';
import type {HeaderMode} from '@vxturestudio/product-framework/shell';
import type {Plane,SessionSnapshot} from '@vxturestudio/product-framework/contracts';
const modes:Record<string,HeaderMode>={standard:{id:'standard',visible:{G4:true,G5:true,G6:true,G7:true},region:null,searchConflict:'none',buttons:[{id:'help',labelKey:'header.help',functionKey:'help'},{id:'save',labelKey:'header.save',functionKey:'save'}]},focused:{id:'focused',visible:{G4:true,G5:false,G6:true,G7:false},region:null,searchConflict:'none',buttons:[{id:'save',labelKey:'header.save',functionKey:'save'}]},editor:{id:'editor',visible:{G4:false,G5:false,G6:false,G7:false},region:{from:'G4',to:'G7',componentKey:'editor',overflow:'collapse'},searchConflict:'search-disabled',buttons:[]},'editor-search':{id:'editor-search',visible:{G4:false,G5:false,G6:true,G7:false},region:{from:'G4',to:'G5',componentKey:'editor',overflow:'compact-variant'},searchConflict:'replace-region-preserve-state',buttons:[]}};
function Fixture(){const [plane,setPlane]=useState<Plane>('customer'),[mode,setMode]=useState('standard'),[long,setLong]=useState(false),[empty,setEmpty]=useState(false),[sidebar,setSidebar]=useState(false),[collapsed,setCollapsed]=useState(false),[path,setPath]=useState('/home'),[draft,setDraft]=useState('Unsaved product document'),[action,setAction]=useState(''),[scope,setScope]=useState('first'),[short,setShort]=useState(false);
const [observedPreferences,setObservedPreferences]=useState({locale:"en-US",contentWidth:"default"});const theme=useTheme();useEffect(()=>{(window as any).pf05={setPlane:(v:Plane)=>{setPlane(v);setPath(v==='customer'?'/home':'/operations');},setMode,setLong,setEmpty,setSidebar,setScope,setShort,theme,action,draft,observedPreferences};},[theme,action,draft,observedPreferences]);
const base=plane==='customer'?'':'/operations';
const catalog=[{id:'home',label:'Overview',href:base+(plane==='customer'?'/home':''),plane},{id:'work',label:'My work',href:base+'/work',plane},{id:'chat',label:'AI conversation',href:base+'/chat',plane}];
const snapshot:SessionSnapshot=plane==='customer'?{schemaVersion:1,plane,status:'authenticated',scopeKey:'customer-'+scope,person:{displayName:empty?'Member':'Fixture Customer'},workspace:null}:{schemaVersion:1,plane,status:'authenticated',scopeKey:'staff-'+scope,person:{displayName:empty?'Member':'Fixture Employee'}};
const sections=[{title:'Configuration',items:[{href:base+'/settings',label:'Settings',icon:'settings' as const},{href:base+'/audit',label:'Audit',icon:'shield-check' as const}]}];
const title=empty?'Details pending':plane==='customer'?'Fixture Organization Full Name':'Fixture Product Operations';
return <><ProductShell key={plane} productCode="fixturea" plane={plane} snapshot={snapshot} mode={modes[mode]} activePath={path} onNavigate={setPath} onAction={setAction} onPreferencesChange={setObservedPreferences}
brand={{label:long?'Long product identity '.repeat(8):'Ruyin Agent',logoSrc:'/logo.svg',home:catalog[0].href,tier:empty?null:'pro'}}
scope={{plane,label:empty?'':plane==='customer'?'Ruyin':'Product',detail:empty?'':plane==='customer'?'Workspace':'Production',title,rows:[{id:'ai',label:plane==='customer'?'AI credits':'Environment',value:plane==='customer'?'Unknown':'Production',description:'Source pending'},{id:'storage',label:'Storage',value:'Unknown'}],links:[{id:'scope-settings',label:'Manage scope',href:base+'/settings',plane}]}}
catalog={catalog} buttons={{'header.help':{label:'Help',icon:'help'},'header.save':{label:'Save',icon:'check'}}}
assistant={{href:plane==='customer'?'/chat':undefined,animatedSrc:'/agent.gif',staticSrc:'/agent.png'}}
account={{onSwitchUser:()=>setAction('switch-'+plane),onSignOut:()=>setAction('logout-'+plane),links:[{key:'account',label:'Account center',href:base+'/account'}]}}
region={<Input aria-label="Document name" value={draft} onChange={e=>setDraft(e.target.value)}/>} regionCompact={<Input aria-label="Compact document name" value={draft} onChange={e=>setDraft(e.target.value)}/>}
search={async(q,{signal})=>{await new Promise(r=>setTimeout(r,q==='slow'?300:30));if(signal.aborted)return[];return catalog.filter(d=>d.label.toLowerCase().includes(q.toLowerCase()));}}
{...(sidebar?{sidebar:{sections,collapsed,onToggle:()=>setCollapsed(v=>!v)}}:{})}
copyright="Framework fixture" legalLinks={[{label:'Privacy',href:'/privacy'}]}>
<h1 className="text-heading-1">{plane==='customer'?'Customer workspace':'Product operations'}</h1><p className="text-body">Product content stays independent of shell modes.</p><div style={{height:short?'0px':'1200px'}}/><output aria-label="Action result">{action}</output>
</ProductShell>
<div data-ds-references style={{position:'fixed',left:'-10000px',top:0,width:400}}><ShellIconButton icon="app-grid" label="DS launcher reference" iconClassName="size-icon-lg"/><ShellPanelSurface><ShellPanelHeader title={title} lead="icon" icon="buildings"/><ShellPanelSection><ShellPanelRow label="AI credits" value="Unknown"/></ShellPanelSection></ShellPanelSurface><ShellUserPanel user={{displayName:empty?'Member':plane==='customer'?'Fixture Customer':'Fixture Employee'}}/><ShellSidebarFrame mode="expanded"><ShellSidebarNav sections={sections} collapsed={false} onToggleCollapsed={()=>{}} isActive={()=>false} storageKeyPrefix="pf05-reference"/></ShellSidebarFrame></div></>;
}
export default function Page(){return <ThemeProvider defaultMode="light"><Fixture/></ThemeProvider>}
`);
}
