"use client";
import {useState} from "react";
import {ViewHeader,MetricSummary,DataTable,StatusBadge,EmptyState} from "@vxture/design-system";
import {ListPageTemplate} from "@vxturestudio/app-framework/pages/react";

const sampleRows = [
  {id:"1",name:"\u660e\u786e\u5e74\u5ea6\u76ee\u6807",status:"running"},
  {id:"2",name:"\u62c6\u89e3\u5b63\u5ea6\u884c\u52a8",status:"running"},
  {id:"3",name:"\u6574\u7406\u6267\u884c\u6e05\u5355",status:"pending"},
] as const;
const names={all:"\u5171\u8ba1",running:"\u6267\u884c\u4e2d",pending:"\u5f85\u53d1\u5e03",completed:"\u5df2\u5b8c\u6210"};
/** Explicit in-memory demonstration; no fabricated production statistics. */
export function MetricSummaryDemo(){
  const [filter,setFilter]=useState<keyof typeof names>("all");
  const rows=sampleRows.filter(row=>filter==="all"||row.status===filter);
  return <section id="metric-summary" aria-label={"\u884c\u5185\u7edf\u8ba1\u793a\u4f8b"}>
    <ListPageTemplate header={<ViewHeader title={"\u884c\u5185\u7edf\u8ba1\u6458\u8981"} secondary={<StatusBadge tone="neutral">{"\u672c\u5730\u4ea4\u4e92\u6837\u672c"}</StatusBadge>} description={<MetricSummary aria-label={"\u89c4\u5212\u72b6\u6001\u7edf\u8ba1"} items={[
      ...(["all","running","pending","completed"] as const).map(id=>({id,label:names[id],value:id==="all"?sampleRows.length:sampleRows.filter(row=>row.status===id).length,unit:"\u9879",active:filter===id,onActivate:()=>setFilter(id)})),
      {id:"included",label:"\u5df2\u7eb3\u5165\u5e74\u5ea6\u89c4\u5212",value:sampleRows.length,unit:"\u9879"},
      {id:"history",label:"\u76f8\u5173\u5de5\u4f5c",value:sampleRows.length,unit:"\u9879",href:"/frame/work"},
      {id:"unknown",label:"\u5386\u53f2\u7248\u672c",value:null,unit:"\u9879",href:"/unavailable"},
    ]}/>}/>}
    table={<DataTable rows={rows} rowKey={row=>row.id} columns={[
      {id:"name",header:"\u8ba1\u5212\u4e8b\u9879",cell:row=>row.name},
      {id:"status",header:"\u72b6\u6001",cell:row=><StatusBadge tone={row.status==="running"?"brand":"info"}>{names[row.status]}</StatusBadge>},
    ]} empty={<EmptyState icon="folder" title={"\u6682\u65e0\u5339\u914d\u4e8b\u9879"}/>}/>}
    footer={<span role="status" className="text-body-small text-muted-foreground">{names[filter]+" \u00b7 "+rows.length+" \u9879\u6837\u672c"}</span>}/>
  </section>;
}
