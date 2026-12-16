# 外壳、Header 面板与恢复协调

## HR21：四项全局个人偏好，唯一User Panel入口

2026-12-15。主题`mode`、密度`density`、字号`fontSize`、内容区宽度`contentWidth`均属于个人展示偏好，统一从User Panel的ShellPreferencePanel修改。页面标题、工具条、应用header、公共入口和门禁不再提供重复的四项按钮。语言`locale`仍独立保留合法切换入口；侧栏折叠、全屏、AI面板宽窄和业务筛选不属于这四项，不能误删。

产品宿主只装配一次 `AppPreferencesProvider`（DS ControlledThemeProvider + ContentWidthProvider），包裹路由树。内部展示站将其提升到根宿主，移除Frame、历史展示页、组件预览页及宿主AI样本页的重复provider；默认值、存储namespace和bootstrap共同引用display-preferences.ts，避免刷新或跨路由重置。独立协议测试夹具的默认导出仍保留隔离provider，产品展示站使用其无provider命名导出，不把测试环境算成业务入口。

内部浏览器示例使用frame:display保存一个快照、订阅storage事件，同一浏览器中的用户/运营展示继承这份非敏感偏好；它不是会话共享或授权。正式产品由宿主按产品/账号等范围选择持久化适配器，不硬编码示例namespace或跨用户共享个人设置。门禁/匿名页只继承已保存的展示偏好，没有虚构User Panel或已登录账户资料。身份、工作空间、权限等仍各平面隔离。

应用header和公共页header移除ShellThemeToggle；旧ShellHeaderTools的theme参数及ShellThemeTool兼容导出标为deprecated且不再渲染控件，避免旧调用重建旁路。DS底层主题控件本身不删除。ProductShell的onPreferencesChange现在携带完整DisplayPreferences（四项加locale）；外壳自身存储只保留locale，不再重复存width，四项由宿主适配器负责。未装宿主provider的独立消费者仍可用原DS本地fallback，正式产品的跨页面一致性要求使用一次根provider。

全宽配方仍保存四项偏好，当前画布显式忽略内容最大宽度；返回workspace/page恢复已选宽度。顶部64/48等结构尺寸不被个人偏好任意改写。

本轮类型/check/336源码/49React通过，新增测试在User Panel逐项修改四变量，跨三种配方及卸载重建恢复；原Header工具测试改为禁止主题旁路。现场修改为dark/comfortable/large/wide，刷新水合后及运营页均保留；另一标签实时恢复light/default/default/default，公共入口无主题快捷入口，组件预览无新错误。刷新首个SSR内容宽度仍先显示默认，水合读取后恢复wide；不宣称解决服务端未知localStorage的首次宽度跳动。主题/字号/bootstrap复用既有机制。

过程中删除ThemeTool实现时漏保留旧导出，类型和HMR捕获，现以空兼容函数修复；错误日志保留。另有开发预览内存阈值自动重启并Ready74.1秒，首次新标签超时后恢复，不宣称永久解决。旧标签保留早期编译错误，恢复后新组件预览错误0。无新DS改动、CI、生产全矩阵、真实平台写入、发布或实际采用；详见fw58-global-personal-preferences报告。

## HR19：三类应用外壳，业务系统按需选择

HR20追补：按用户要求移除无导限宽样本标题区的窄屏/默认/宽屏按钮组，宽度仅从公共User Panel控制。三档能力及共享偏好不变，不在页面重复提供入口。现场main按钮数0，User Panel仍有三档；宿主类型、check、336源码通过。HR19的按钮组宽度实测保留为历史证据，当前入口以User Panel为准。

2026-12-15。统一 `ProductShellPage`，产品目录的 `shell` 明确选择三种应用配方：

| 配方 | 导航 | 内容区 | 本地用户入口 |
| --- | --- | --- | --- |
| `workspace` | 侧栏导航 | DS三档净宽1200/1440/1920，默认外框1536 | `/frame/work` |
| `page` | 无侧栏及G5产品导航 | 相同三档，默认1536=1440+48×2 | `/frame/shell-page` |
| `full` | 无侧栏及G5产品导航 | 铺满剩余主区宽高，无限宽容器及外层padding | `/frame/shell-full` |

三档是**内容区宽度**，不含侧栏。桌面外框分别1296/1536/2016，随可用主区和响应式留白收缩，不能强行溢出窄屏。三档的控件与偏好仍是既有 `ContentWidthProvider` / 账号偏好设置；同一偏好在带导航、无导航限宽页面共享。全宽页面仍显示相同的公共账号面板，偏好可保存但不限制当前画布；返回限宽页面再生效。页面无footer。

`full` 复用DS `ShellContentRegion inset="none"`，不新建视觉组件或样式；外壳给满高主区域，业务内容自行选择DS内容留白及内部滚动。例中的卡片和标题使用DS ViewLayout/Grid/Section/Card/ViewHeader/FactList；示例为了展示文字主动使用一层DS ShellContentRegion，不代表外壳强制了padding。示例宿主的AI包装层也跟随满高，避免旧宿主扣掉64px造成画布不满。

```tsx
// ProductShellConfigurationProvider is configured once by the product host.
<ProductShellPage activePath={path} mode={headerMode}
  page={{ id: 'report', kind: 'workspace', shell: 'page' }}>
  <Report />
</ProductShellPage>

// A full canvas owns its content insets and scroll regions.
<ProductShellPage activePath={path} mode={headerMode}
  page={{ id: 'editor', kind: 'workspace', shell: 'full' }}>
  <Editor />
</ProductShellPage>
```

`workspace` 通过已有 `sidebar` 参数传入导航。`home` 继续是首页专用ambient/无侧栏配方，`focus` 继续兼容已有AI/专注页面，不以新配方重写原页面。所有配方都通过同一会话配置装配header、Launcher、范围、搜索、账号和AI入口；配方不影响后端权限或新增平台接口。

浮动导航“应用外壳”分组：用户端保留产品首页，另有导航外壳、无导限宽、无导全宽；运营端是相应三类，使用 `/operations/frame/...` 路径，保留ADMIN标识。仅新增外壳类型入口，不展开每个业务子页面。

本轮check/336源码/48React/宿主类型/严格候选及七tarball通过；实际tarball验证三配方、目录解析及SSR限宽/全宽差异。2440视口实测带导航主区2184，三档净宽1200/1440/1920；无导航同样三档；全宽1868×845，所有宿主中间层等高，窄屏390×796无文档横溢，AI抽屉正常。首次SSR夹具漏person/workspace被契约拒绝，补齐后通过；旧宿主高度扣除及示例container query均已修正并现场复核。无新DS变更、CI、生产全矩阵、发布或实际产品采用。详见[HR19](../30-design/framework-system-plan/fw56-application-shell-recipes.html)。

S2 本地交付与验证：[HTML 跟踪](../30-design/framework-system-plan/fw40-shell-and-panels.html)。该机制是展示与生命周期协调，不签发会话或平台权限。

## 四种外壳

`shellRecipe()` 从纯 `/shell` 入口导出。公共页使用 public：Header 64px、Footer 最小总高 48px、品牌采用 DS public 配方。首页 home 保留 48px 应用 Header，没有侧栏和 Footer；workspace 提供左导航、主区和可选右区；focus 保留品牌、账号与工具，移除侧栏和 G5 产品导航，使用可滚动子区的全高画布。

产品目录声明页面配方，产品宿主通过 `ProductShellPage` 消费。页面根不再单独补左右留白；区域留白由 DS `ContentWidthContainer` / `ShellContentRegion` 管理，工作区检查器复用 DS `WorkbenchLayout`。focus 的画布全宽是显式配方，不改变其余页面的 1440px 内容宽度。

## 同端 Header 与二级内容

同一产品会话只装配一份 `ProductShellConfigurationProvider`。身份、目录、资源、账号、偏好和操作由配置提供，路由正文不得覆盖 Header 内容。双平面的配置与会话分别创建。匿名状态不显示已登录的范围和账号详情，即使旧展示 props 仍存在。

Launcher、范围、账号、语言、产品导航与搜索共用一个活动面板状态。打开一个会关闭其他面板；旧面板迟到的关闭事件不会关闭刚打开的新面板。路由、平面、会话状态/范围、Header 模式变化及恢复锁定均收起面板。纯策略 `nextShellPanel` 不依赖 React 或 DS。

DS 的 ShellLauncher、ShellSearchBox、ShellLocaleSwitcher、ShellResourceMenu、ShellUserMenu 支持受控 `open/onOpenChange`；不传控制参数时仍使用本地状态。DS 负责位置、动效、焦点和面板视觉。FW 只协调生命周期，不复制视觉样式。

`ProductShellScope.switcher` 包含 label 和 `render(complete)`。范围和账号中的切换入口使用同一份内容，在原 `ShellPanelContent` 内以 DS `ShellPanelPage` 替换正文。DS `ShellScopePanel` 不传 trigger 时可直接渲染列表，避免嵌套 Popover。返回按钮获得焦点；返回摘要后焦点回原切换入口；实际选择后 complete 收起面板。选择必须由宿主完成重新获取授权与上下文，不由展示选择授予权限。

## 会话与资格恢复

`GateSessionBoundary` 接收固定 plane、`context={scopeKey,generation}` 和服务端验证后的 AccessDecision。allowed 的平面、scope 和 generation 必须匹配。新上下文以 key 重建子树，旧草稿不进入新身份。

同范围曾允许进入后，暂时 reauthentication-required、unavailable 或待检查可保留原子树，但内容隐藏且 inert，Header 和辅助区域锁定。拒绝、范围变更或其他非恢复状态移除原内容。DS Dialog 承担恢复的模态焦点；Escape、遮罩和关闭按钮均不能绕过。恢复成功回到原范围草稿，绝不自动重发写命令。

宿主必须消费 `onAvailabilityChange`：false 时停止读取、订阅与可撤销请求，服务端继续逐请求授权。恢复 true 只允许宿主重新读取状态，不是写入重试。没有将现有所有产品业务页悄悄改为真实认证页：内部 lab 使用显式无平台权威样本；正式宿主还需接入自己的 BFF 决策、请求取消与未知命令回执。

## 常驻检查器与辅助区

使用 `useShellInspectorTarget()` 注册常驻任务检查器并取得壳层目标。该位置由主任务进展/证据占用；辅助区不得替换它。旧 ShellInspectorContext 兼容保留，新的消费方应使用注册 hook。

`AuxiliaryHost` 只接受通用 content，不依赖 AI 包。dock 请求只有在没有常驻检查器且剩余主区满足 DS 最小预算时才停靠；否则使用真正 DS 右侧 Drawer。预算计算包括主区与已分配辅助区，防止停靠触发主区缩小、再抽屉、再停靠的来回振荡。独立 page 呈现隐藏主任务但不卸载它。

辅助内容使用稳定 portal mount，dock/drawer/page/关闭之间保持同一实例与草稿；关闭仅收起界面，不代表取消任务。上下文变更由外层会话边界重建实例。Drawer 的模态层可以暂时覆盖常驻进展；原检查器仍在原区，关闭后继续显示。窄屏检查器采用 DS Workbench 自身降级布局。

本轮只交付通用区域基础。AI 的 embedded、会话和任务服务端连续性、用户/运营历史隔离、行内动作及模式矩阵仍归 S5，不能据 AuxiliaryHost 草稿样本宣称 AI 全部完成。

## 本地查看

- 用户：[外壳与面板](http://127.0.0.1:4117/frame/shell-lab)、[专注](http://127.0.0.1:4117/frame/focus)。
- 运营：[外壳与面板](http://127.0.0.1:4117/operations/frame/shell-lab)、[常驻检查器](http://127.0.0.1:4117/operations/frame/shell-lab?inspector=1)。
- 开发浮动导航每端只新增一个板块入口；配方和检查器变体在样本页标题操作区切换，不细拆成多条开发菜单。
