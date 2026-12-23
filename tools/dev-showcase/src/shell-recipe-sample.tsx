"use client";
import {Card,CardContent,CONTENT_WIDTH_LIMITS,FactList,Grid,Section,ShellContentRegion,StatusBadge,ViewHeader,ViewLayout} from "@vxture/design-system";
import type {ProductShellPageProps} from "@vxturestudio/app-framework/shell/react";
import type {Plane} from "@vxturestudio/app-framework/contracts";
import {ShowcaseProductShell} from "./product-shell";

/** Local recipe preview. The shared account panel exclusively controls width. */
function RecipeContent({full}:{full:boolean}) {
  const content=<ViewLayout className={full?"@container h-full":"@container"}>
    <ViewHeader title={full?"\u65e0\u5bfc\u5168\u5bbd":"\u65e0\u5bfc\u9650\u5bbd"} description={full?"\u4e3b\u5185\u5bb9\u94fa\u6ee1\u53ef\u7528\u533a\u57df\uff0c\u7531\u4e1a\u52a1\u5185\u5bb9\u7ba1\u7406\u5185\u90e8\u6eda\u52a8\u3002":"\u5185\u5bb9\u5c45\u4e2d\uff0c\u4f7f\u7528\u4e0e\u5bfc\u822a\u5916\u58f3\u76f8\u540c\u7684\u4e09\u6863\u5bbd\u5ea6\u504f\u597d\u3002"}
      action={full?<StatusBadge tone="brand">{"\u5168\u5bbd\u753b\u5e03"}</StatusBadge>:undefined}/>
    <Grid columns={1} className="@3xl:grid-cols-2">
      <Section title={"\u516c\u5171\u80fd\u529b"} icon="workspace" headerVariant="plain"><Card appearance="brand"><CardContent><FactList facts={[{label:'Header',value:'\u5171\u7528\u4ea7\u54c1\u6807\u9898\u680f'},{label:'\u8d26\u53f7\u4e0e\u8303\u56f4',value:'\u5171\u7528\u767b\u5f55\u72b6\u6001\u4e0e\u9762\u677f'},{label:'AI',value:'\u5171\u7528\u52a9\u624b\u5165\u53e3'}]}/></CardContent></Card></Section>
      <Section title={"\u5185\u5bb9\u7b56\u7565"} icon="settings" headerVariant="plain"><Card appearance="brand"><CardContent><FactList facts={[{label:'\u4fa7\u680f\u5bfc\u822a',value:'\u65e0'},{label:'\u5185\u5bb9\u533a\u5bbd\u5ea6',value:full?'\u5168\u5bbd':Object.values(CONTENT_WIDTH_LIMITS).join(" / ")},{label:'\u9ed8\u8ba4\u5916\u6846',value:full?'\u94fa\u6ee1\u5269\u4f59\u4e3b\u533a':'1536 = 1440 + 48 \u00d7 2'}]}/></CardContent></Card></Section>
    </Grid>
    <Card appearance="brand" className="min-h-0 flex-1"><CardContent className="flex h-full min-h-0 items-center justify-center"><p className="text-body-default text-muted-foreground">{full?'\u5168\u5bbd\u4e1a\u52a1\u753b\u5e03\uff1a\u7f16\u8f91\u5668\u3001\u753b\u5e03\u6216\u6570\u636e\u5de5\u4f5c\u53f0\u53ef\u6309\u9700\u88c5\u914d':'\u9650\u5bbd\u4e1a\u52a1\u533a\uff1a\u8be6\u60c5\u3001\u8868\u5355\u6216\u72ec\u7acb\u5de5\u4f5c\u9875\u53ef\u6309\u9700\u88c5\u914d'}</p></CardContent></Card>
  </ViewLayout>;
  return full?<ShellContentRegion className="h-full overflow-auto">{content}</ShellContentRegion>:content;
}
export function ShellRecipeSample({plane,full,mode,activePath}:{plane:Plane;full:boolean;mode:ProductShellPageProps['mode'];activePath:string}) {
  return <ShowcaseProductShell plane={plane} mode={mode} activePath={activePath} page={{id:full?'shell-full':'shell-page',kind:'workspace',shell:full?'full':'page'}} onAction={()=>{}}><RecipeContent full={full}/></ShowcaseProductShell>;
}
