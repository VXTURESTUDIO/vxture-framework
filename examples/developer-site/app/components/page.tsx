"use client";
import { HomeBlocksDemo } from "../../../../tools/dev-showcase/src/home-blocks-demo";
import { MetricSummaryDemo } from "../../../../tools/dev-showcase/src/metric-summary-demo";
import { FullscreenProvider, ContentWidthContainer, Button, Input, Field, FieldLabel, ViewHeader, DataTable, ActionMenu } from '@vxture/design-system';
import { DashboardTemplate, ListPageTemplate, DetailPageTemplate, FormPageTemplate, ResultPageTemplate } from '@vxturestudio/app-framework/pages/react';
import { ShellHeaderTools } from '@vxturestudio/app-framework/shell/tools/react';
import { createCommonActionMenuItems } from '@vxturestudio/app-framework/actions/react';
function Content(){return <FullscreenProvider><ContentWidthContainer gutter="page"><main className="flex flex-col gap-xl">
<ViewHeader action={<ActionMenu label="Common actions" items={createCommonActionMenuItems([{action:'edit',onSelect:()=>{}},{action:'copyLink',onSelect:()=>{}},{action:'openNewTab',href:'https://base-ui.com/react/components/menu'},{action:'delete',danger:true,confirm:{verb:'Delete',target:'Example',consequence:'This cannot be undone.',onConfirm:()=>{}}}])}/>} title="App page recipes" description="Framework-owned page structures composed from public DS primitives."/>
<ShellHeaderTools label="Standard tools" help={{label:'Help',href:'#pages'}}/>
<MetricSummaryDemo />
<HomeBlocksDemo />
<DashboardTemplate header={<h2 className="text-heading-lg">Dashboard</h2>} metrics={<span>Metrics slot</span>} entries={<span>Entries slot</span>}>Content slot</DashboardTemplate>
<ListPageTemplate header={<h2 className="text-heading-lg">List</h2>} filters={<Input aria-label="Filter" placeholder="Filter"/>} table={<DataTable columns={[{id:'name',header:'Name',cell:(row:{id:string;name:string})=>row.name}]} rows={[{id:'1',name:'Example'}]} rowKey={row=>row.id}/>}/>
<DetailPageTemplate header={<h2 className="text-heading-lg">Detail</h2>} aside={<span>Summary slot</span>}>Detail content</DetailPageTemplate>
<FormPageTemplate header={<h2 className="text-heading-lg">Form</h2>} footer={<Button>Save</Button>}><Field><FieldLabel htmlFor="sample-name">Name</FieldLabel><Input id="sample-name"/></Field></FormPageTemplate>
<ResultPageTemplate title="Result" description="Product supplies the outcome, text and actions." actions={<Button>Return</Button>}/>
</main></ContentWidthContainer></FullscreenProvider>;}
export default function Components(){return <Content/>;}
