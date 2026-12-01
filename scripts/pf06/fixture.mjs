import {write} from '../pf01/helpers.mjs';
import {writeShellFixture} from '../pf05/fixture.mjs';
export async function writeResourceFixture(directory){
 await writeShellFixture(directory);
 await write(directory,'app/page.tsx',`"use client";
import {useEffect,useState} from 'react';
import {ThemeProvider,useTheme,ShellPanelSurface,ShellPanelRow,ShellPanelSection} from '@vxture/design-system';
import {ResourcePanel,HistoryPanel} from '@vxturestudio/product-framework/resources/react';
import {parseResourceReport} from '@vxturestudio/product-framework/resources';
import type {ResourceReading,ResourceState,HistoryPage} from '@vxturestudio/product-framework/resources';
function Fixture(){const theme=useTheme();const [plane,setPlane]=useState<'customer'|'workforce'>('customer');const [cursor,setCursor]=useState('');const [empty,setEmpty]=useState(false);
 useEffect(()=>{(window as any).pf06={theme,setPlane,setEmpty,cursor};},[theme,cursor]);
 const states:ResourceState[]=['ready','unknown','loading','unavailable','unsupported'];
 const readings:ResourceReading[]=states.map((state,i)=>({metric:'metric'+i,label:['AI credits','Storage','Loading meter','Unavailable meter','Unsupported meter'][i],unit:'credits',kind:'counter',state,value:state==='ready'?'0':null,limit:state==='ready'?'100':null,used:null,remaining:null,reserved:null,unlimited:false,source:plane==='customer'?'platform:c2':'accounts:operations-context',observedAt:null}));
 readings.push({...readings[0],metric:'unlimited',label:'Member limit',kind:'limit',value:null,limit:null,unlimited:true});
 const report=parseResourceReport({schemaVersion:1,plane,scopeKey:'scope',receivedAt:new Date().toISOString(),readings},plane,'scope');
 const costs:HistoryPage={schemaVersion:1,plane:'workforce',scopeKey:'scope',source:'accounts:operations-history',kind:'costs',nextCursor:'page-2',items:empty?[]:[{key:'2026-11-01',unit:null,rawAmount:null,creditsMicro:'90071992547409930',snapshotAt:'2026-11-01T00:00:00Z',amounts:[{currency:'USD',estimated:null,confirmed:'0.01',pendingCount:'1'},{currency:'CNY',estimated:'1.00',confirmed:null,pendingCount:'0'}]}]};
 return <main className="p-4"><h1 className="text-heading-1">Resource reference</h1><div data-resources className="w-full max-w-[400px]"><ShellPanelSurface><ResourcePanel report={report} title="Resources" labels={{unknown:'Unknown',loading:'Loading',unavailable:'Unavailable',unsupported:'Unsupported',unlimited:'Unlimited',observationUnknown:'Observation time unavailable'}}/></ShellPanelSurface></div><div data-history className="w-full max-w-[400px]"><ShellPanelSurface><HistoryPanel page={costs} title="Costs" unknownLabel="Unknown" emptyLabel="No records" confirmedLabel="Confirmed" estimatedLabel="Estimated" pendingLabel="Pending records" creditsLabel="Micro credits" quantityLabel="Quantity" nextLabel="Next page" onNext={setCursor}/></ShellPanelSurface></div><div data-ds-references style={{position:'absolute',left:'-10000px',width:400}}><ShellPanelSurface><ShellPanelSection title="Resources"><ShellPanelRow label="AI credits" value="0" unit="credits" valueTone="strong" description="platform:c2 \u00b7 Observation time unavailable"/><ShellPanelRow label="Storage" value="Unknown" valueTone="muted" description="platform:c2 \u00b7 Observation time unavailable"/></ShellPanelSection></ShellPanelSurface></div></main>;
}
export default function Page(){return <ThemeProvider defaultMode="light"><Fixture/></ThemeProvider>}
`);
}
