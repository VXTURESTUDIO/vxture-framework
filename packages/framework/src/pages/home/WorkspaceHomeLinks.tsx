"use client";
import {Grid,EntryCard} from "@vxture/design-system";
import type {WorkspaceHomeLinksProps} from "./types.js";
import {navigateLink} from "./shared.js";
import {WorkspaceHomeSection} from "./WorkspaceHomeLayout.js";

function HomeLinks({ items, title, description, icon, onNavigate }: WorkspaceHomeLinksProps) {
  if (!items.length) return null;
  return <WorkspaceHomeSection name="links" slot="workspace-home-links" label={title ?? "Links"} title={title} description={description} {...(icon ? {icon} : {})}>
      <Grid columns={1} gap="lg" className="@xl:grid-cols-2 @5xl:grid-cols-3">
        {items.map(item => <EntryCard key={item.id} title={item.title} icon={item.icon} href={item.href} {...(item.description ? {description:item.description} : {})} onClick={navigateLink(onNavigate)} />)}
      </Grid>
  </WorkspaceHomeSection>;
}
export function WorkspaceQuickActions(props: WorkspaceHomeLinksProps) {
  return <HomeLinks title={"\u5e38\u7528\u64cd\u4f5c"} description={"\u4ece\u5e38\u7528\u4efb\u52a1\u5f00\u59cb\uff0c\u5feb\u901f\u8fdb\u5165\u5de5\u4f5c\u3002"} icon="sparkles" {...props} />;
}
export function WorkspaceShortcuts(props: WorkspaceHomeLinksProps) {
  return <HomeLinks title={"\u5feb\u6377\u5165\u53e3"} description={"\u76f4\u8fbe\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4\u7684\u5e38\u7528\u529f\u80fd\u3002"} icon="workspace" {...props} />;
}
