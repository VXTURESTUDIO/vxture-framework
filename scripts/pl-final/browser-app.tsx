import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ThemeProvider} from '@vxture/design-system';
import {ProductShell} from '@vxturestudio/app-framework/shell/react';
import {STANDARD_HEADER_MODE} from '@vxturestudio/app-framework/shell';
import {OperationsDiagnosticsPage} from '@vxturestudio/app-framework/pages/react';
import {createAcceptanceBrowserRuntime} from '@vxturestudio/app-framework/client';
const bootstrap=await fetch('/__fixture/session').then(response=>{if(!response.ok)throw Error('Fixture session unavailable');return response.json();});
const runtime=createAcceptanceBrowserRuntime({reportPath:'/api/operations/integration/report',verificationPath:'/api/operations/integration/verification',csrf:async()=>bootstrap.csrf,storage:sessionStorage});
runtime.enter(bootstrap.partition,bootstrap.scope);
const adapter=runtime.adapter;
function App(){
 const [route,setRoute]=useState(location.pathname+location.search),[collapsed,setCollapsed]=useState(false);
 useEffect(()=>{const pop=()=>setRoute(location.pathname+location.search);window.addEventListener('popstate',pop);return()=>window.removeEventListener('popstate',pop);},[]);
 const navigate=(value:string)=>{const next=value.startsWith('/operations/')?value:'/operations/'+value;history.pushState(null,'',next);setRoute(next);};
 const query=new URL(route,location.origin).searchParams,verification=route.includes('/verification');
 const catalog=[{id:'integration',label:'Platform integration',href:'/operations/integration',plane:'workforce' as const}];
 return <ThemeProvider defaultMode="light"><ProductShell customizationReason="Isolated platform acceptance fixture" productCode="isolated_fixture" plane="workforce" snapshot={{schemaVersion:1,plane:'workforce',status:'authenticated',scopeKey:bootstrap.scope.scopeKey,person:{displayName:'Offline operator'}}} mode={STANDARD_HEADER_MODE} brand={{label:'Offline fixture',logoSrc:'/fixture-logo.svg',home:'/operations/integration'}} scope={{plane:'workforce',label:'Offline only',detail:'Isolated PG / Redis',title:'Verification',rows:[]}} catalog={catalog} activePath={route} onNavigate={navigate} onAction={()=>{}} buttons={{}} assistant={{staticSrc:'/fixture-logo.svg'}} account={{onSwitchUser:()=>runtime.clear(),onSignOut:()=>runtime.clear()}} sidebar={{sections:[{title:'Integration',items:[{label:'Platform integration',href:'/operations/integration',icon:'plugs-connected'}]}],collapsed,onToggle:()=>setCollapsed(value=>!value)}}>
 <OperationsDiagnosticsPage view={verification?'verification':'integration'} adapter={adapter} workbench={(query.get('workbench')??'metering') as any} checkId={query.get('check')??undefined} domain={query.get('domain') as any??undefined} navigate={navigate}/>
 </ProductShell></ThemeProvider>;
}
createRoot(document.getElementById('root')!).render(<App/>);
window.addEventListener('pagehide',()=>runtime.dispose(),{once:true});
