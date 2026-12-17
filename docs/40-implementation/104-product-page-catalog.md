# 产品模块与页面目录

2026-12-15 当前补充：应用外壳支持workspace（导航与三档净内容宽）、page（无导限宽三档）、full（无导全宽），首页home独立无侧栏，focus保留专注模式；旧文中“S2/S5尚未实施”属于历史规划。[三配方记录](../30-design/framework-system-plan/fw56-application-shell-recipes.html)与[运营工作台指南](111-operations-workspaces.md)为当前实现。最近活动、双端帮助与运营概览/能力/内容/观测/审计均已装配公共工作台，本地开发样本不代表生产产品已采用。

[S1 实施、全部批次与证据](../30-design/framework-system-plan/fw38-system-batch-register.html) · [系统架构](../30-design/framework-system-plan/fw36-system-experience-architecture.html)

`@vxturestudio/app-framework/shell` 导出纯 `createProductCatalog`。产品宿主声明业务模块/页面，FW 校验关系并投影可见目录；没有 React、DS 或 Node 依赖，不配置注册凭据。

```ts
import { createProductCatalog } from "@vxturestudio/app-framework/shell";

const catalog = createProductCatalog({
  plane: "customer",
  homePageId: "home",
  modules: [{
    id: "work",
    label: "Workspace",
    pages: [
      { id: "home", label: "Home", icon: "home", description: "Start work",
        href: "/home", kind: "home", shell: "home" },
      { id: "records", label: "Records", icon: "list", description: "All records",
        href: "/records", kind: "collection", shell: "workspace" },
      { id: "record", label: "Record", icon: "file", description: "Record detail",
        href: "/records/detail", kind: "detail", shell: "workspace",
        parentId: "records", navigation: false, permissions: ["records.read"] },
    ],
  }],
});

const view = catalog.project({ permissions: ["records.read"] });
const page = view.resolve("/records/detail?record=one");
const activeMenu = view.active("/records/detail?record=one");
const breadcrumbs = view.ancestors("/records/detail?record=one");
```

`modules` 控制责任分组，`pages` 控制具体页面；`kind` 与 `shell` 是两个独立维度。页面类型为 home/overview/collection/detail/edit/workspace/execution/monitor/result；外壳配方为 home/workspace/focus。公共入口与门禁继续使用 gates 模块，不混入业务目录。

`pages` 是路由解析目录，`navigation` 是可见的菜单入口，`groups` 是同一入口集合的模块分组。侧栏、Launcher、搜索和标题应消费同一投影；子页不进入全局菜单，通过 `active()` 选中其最近的可导航父级，通过 `ancestors()` 获得返回链。`aliases` 仅定义显式的旧路径别名，不能覆盖另一页面。

模块可 `enabled:false`，宿主也可在投影中传入 `disabledModules`；模块/页面均可声明所需显示权限，全部满足才可见。父页不可见时，其后代也不可见；被禁用或不可见的路径不会被 `resolve()` 解析。缺失首页的投影返回 `home:null`，宿主应显示本端合法恢复/拒绝结果，不自动扩大权限。

以上只描述显示与导航。`permissions` 必须来自宿主的显示策略，不能用浏览器参数授予；任何数据读取与写入继续由产品服务端逐次核验。目录既不创建会话，也不替代 `entryAccess`、`requireAccess`、`requirePermission` 或命令事务围栏。

路径按字面登记并忽略 query/hash 查找页面；查询参数仍由具体页面校验。当前不提供通配符或动态参数匹配，动态对象可在已登记详情路由传入对象查询，或由宿主路由先选定已登记页面定义；不要用最后一段路径猜菜单。后续 S3 的业务对象路由扩展必须保持无歧义和同平面约束。

`ProductShellPage` 可接收从目录得到的 `page:{id,kind,shell}`。首页配方禁止挂载侧栏；业务外壳不产生 Footer。专注外壳的完整空间策略及检查器/AI 仲裁在 S2/S5，不因接收枚举值就声称已经实现全部配方。

内部示例为 `tools/dev-showcase/src/frame-registry.ts`。页面标题、侧栏、Launcher、搜索和开发目录从此读取；运营验证页登记为平台接入的子页，配置旧别名回到同一页面，不再分别手写菜单路径。具体页面内容及平台绑定仍是本地 fixture/未接入状态，以各页实际标识为准。
