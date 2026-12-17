"use client";
import {Card,CardContent,PanelList,PanelItem,TableTitleCell,AgentAvatar,Button} from "@vxture/design-system";
import type {WorkspaceRecommendedAgentsProps} from "./types.js";
import {navigateLink} from "./shared.js";
import {WorkspaceHomeSection} from "./WorkspaceHomeLayout.js";

export function WorkspaceRecommendedAgents({items,title="\u76f8\u5173\u667a\u80fd\u4f53",onNavigate}:WorkspaceRecommendedAgentsProps) {
  if (!items.length) return null;
  return <WorkspaceHomeSection name="intelligent-collaboration" slot="workspace-recommended-agents" label={title} title={title} icon="sparkles">
    <Card appearance="brand"><CardContent>
    <PanelList>{items.map(item=><PanelItem key={item.id}
      lead={<AgentAvatar size="xl" {...(item.picture ? {staticSrc:item.picture} : {})} />}
      main={<TableTitleCell title={item.name} description={item.description} />}
      trail={<Button variant="ghost" nativeButton={false} render={<a href={item.href} onClick={navigateLink(onNavigate)}/>}>{"\u5f00\u59cb\u534f\u4f5c"}</Button>}/>)}</PanelList>
  </CardContent></Card></WorkspaceHomeSection>;
}
