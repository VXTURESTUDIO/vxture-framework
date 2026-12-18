"use client";
import {useState} from "react";
import {ViewLayout,ViewHeader,Button,Field,FieldLabel,NativeSelect,PanelCard,FactList} from "@vxture/design-system";
import {WorkspaceHomeLayout,WorkspaceHomeHero,WorkspaceMetrics,WorkspaceRecentWork,WorkspaceQuickActions,WorkspaceShortcuts,WorkspaceBusinessPanels,WorkspaceRecommendedAgents,type WorkspaceMetric} from "@vxturestudio/app-framework/pages/react";

const labels={hero:"\u9996\u9875\u5f15\u5bfc",metrics:"\u91cd\u70b9\u7edf\u8ba1",recent:"\u6700\u8fd1\u5de5\u4f5c",quick:"\u5e38\u7528\u64cd\u4f5c",shortcuts:"\u5feb\u6377\u5165\u53e3",business:"\u4e1a\u52a1\u6982\u89c8",agents:"\u667a\u80fd\u63a8\u8350"};
const items:readonly WorkspaceMetric[]=[
 {id:"all",label:"\u5de5\u4f5c\u603b\u6570",value:24,unit:"\u9879",icon:"folder",tone:"brand"},
 {id:"pending",label:"\u5f85\u5904\u7406",value:8,unit:"\u9879",icon:"timer",tone:"info"},
 {id:"done",label:"\u5df2\u5b8c\u6210",value:16,unit:"\u9879",icon:"check",tone:"success"},
 {id:"unknown",label:"\u672c\u5468\u76ee\u6807",value:null,unit:"\u9879",icon:"graph",tone:"neutral",description:"\u5c1a\u672a\u8bbe\u7f6e"},
];
/** Internal composition controls only; sample figures are not a product aggregate. */
export function HomeBlocksDemo(){
 const [selected,setSelected]=useState<readonly (keyof typeof labels)[]>(["hero","metrics","recent","business","agents"]),[order,setOrder]=useState("default"),[count,setCount]=useState(4),[linkTarget,setLinkTarget]=useState<"value"|"label">("value");
 const blocks:readonly (keyof typeof labels)[]=order==="metrics-first"?["metrics","hero","recent","quick","shortcuts","business","agents"]:["hero","metrics","recent","quick","shortcuts","business","agents"];
 return <ViewLayout id="home-blocks" data-slot="home-block-composer">
  <ViewHeader title={"\u9996\u9875\u677f\u5757\u7ec4\u5408"} description={"\u5f00\u53d1\u9884\u89c8\uff1a\u9009\u62e9\u677f\u5757\u5e76\u8c03\u6574\u987a\u5e8f\u3002\u6570\u5b57\u4ec5\u4e3a\u6837\u672c\u3002"}
   action={<>{(Object.keys(labels) as (keyof typeof labels)[]).map(key=><Button key={key} variant={selected.includes(key)?"default":"outline"} aria-pressed={selected.includes(key)} onClick={()=>setSelected(current=>current.includes(key)?current.filter(k=>k!==key):[...current,key])}>{labels[key]}</Button>)}</>} />
  <Field><FieldLabel htmlFor="home-block-order">{"\u677f\u5757\u987a\u5e8f"}</FieldLabel><NativeSelect id="home-block-order" value={order} onChange={e=>setOrder(e.target.value)}><option value="default">{"\u5f15\u5bfc\u4f18\u5148"}</option><option value="metrics-first">{"\u7edf\u8ba1\u4f18\u5148"}</option></NativeSelect></Field>
  <Field><FieldLabel htmlFor="home-metric-count">{"\u7edf\u8ba1\u6570\u91cf"}</FieldLabel><NativeSelect id="home-metric-count" value={String(count)} onChange={e=>setCount(Number(e.target.value))}><option value="3">3</option><option value="4">4</option></NativeSelect></Field>
  <Field><FieldLabel htmlFor="home-metric-link">{"\u8df3\u8f6c\u4f4d\u7f6e"}</FieldLabel><NativeSelect id="home-metric-link" value={linkTarget} onChange={e=>setLinkTarget(e.target.value as "value"|"label")}><option value="value">{"\u6570\u5b57"}</option><option value="label">{"\u6807\u9898"}</option></NativeSelect></Field>
  <WorkspaceHomeLayout>{blocks.filter(key=>selected.includes(key)).map(key=>key==="hero"?<WorkspaceHomeHero key={key} hero={{variant:"compact",eyebrow:"\u5de5\u4f5c\u603b\u89c8",title:"\u6309\u4ea7\u54c1\u9700\u8981\u7ec4\u88c5\u9996\u9875",description:"\u53ef\u72ec\u7acb\u4f7f\u7528\u3001\u7701\u7565\u6216\u91cd\u6392\u677f\u5757\u3002",illustration:null}}/>:key==="metrics"?<WorkspaceMetrics key={key} items={items.slice(0,count).map(item=>({...item,href:"#home-blocks",linkTarget}))}/>:key==="business"?<WorkspaceBusinessPanels key={key} primary={<PanelCard title="Product progress" icon="graph"><FactList facts={[{label:"Sample completed",value:16},{label:"Sample pending",value:8}]}/></PanelCard>} secondary={<PanelCard title="Product attention" icon="eye">Product-owned business content</PanelCard>}/>:key==="agents"?<WorkspaceRecommendedAgents key={key} items={[{id:"primary",name:"Sample assistant",description:"Existing assistant destination",href:"/frame/assistant"}]}/>:key==="quick"?<WorkspaceQuickActions key={key} items={[{id:"start",title:"Start a conversation",description:"Sample destination",icon:"sparkles",href:"/frame/assistant"}]}/>:key==="shortcuts"?<WorkspaceShortcuts key={key} items={[{id:"work",title:"All work",description:"Sample destination",icon:"folder",href:"/frame/work"}]}/>:<WorkspaceRecentWork key={key} recentWork={{status:"ready",items:[]}}/>)}</WorkspaceHomeLayout>
 </ViewLayout>;
}
