# 首页板块积木与重点统计

## HR16：首页背景去灰

2026-12-15，首页仍选择既有DS ambient配方，无FW代码变化。DS workspace.css将中性灰底加宽范围线性罩色改为card明亮底和局部primary/info径向光晕，中央留白；暗色底仍background。透明header和整页连续，轻分隔线保留。未改全局background、普通业务页、section尺寸及卡片配方。现场浅/深/390与普通work页边界均核对；精确验证见[HR16](../30-design/framework-system-plan/fw54-home-atmosphere.html)。本次视觉调整不关闭S6用户视觉验收或其他外部验收。

追加要求HR17：header下边线和右侧分隔线淡化同色，统一DS stroke-subtle。因此FW shell.css的常驻检查器、auxiliary.css的AI侧栏边界有一行配方替换，使用公共语义色；不改宽度/布局/功能。浅/深浏览器computed颜色分别完全一致。原HR16“无FW代码变化”仅指首页背景调整，追加边线修正已记录，不隐去范围变化。

## HR15：仅首页，五个同级 section

2026-12-15。当前首页采用显式组合：**首页引导 → 重点统计 → 最近工作 → 业务洞察 → 相关智能体**。每块实现分别位于 `packages/framework/src/pages/home/`；`WorkspaceHomePage` 仅保留兼容的默认装配入口。实际开发首页已改为逐项装配，不再给单一大组件传入所有板块。此次范围仅首页，没有修改 DS、共享外壳、门禁或其他业务页。

五个横向区域统一通过 `WorkspaceHomeSection` 组合既有 DS Section，页面通过 `WorkspaceHomeLayout` 组合 DS ViewLayout。section 均为 w-full/min-w-0，继承外层可用宽度，不拥有 max-width、左右 padding、渐变背板或页面安全区；标题仍为 DS plain/default 配方。跨板块间距统一由 ViewLayout 管理，有标题的 section 内部标题—内容间距由 Section 管理。业务洞察内部仍是 DS Grid 左跨两列、右占一列；业务标题仍在卡片外，不增加重复的“业务洞察”可见标题。

宽度和安全区只由已有页面内容容器负责：默认外框1536=净1440+48×2；1868视口外框x166、内容x214，五section均x214/宽1440/padding0。390视口均x16/宽358/padding0，正文没有横向文档溢出；未把共享header窄屏内部滚动行为算作此次修复。底部安全区继续为既有80px配方，本次没有改动。

```tsx
import {
  WorkspaceHomeLayout, WorkspaceHomeHero, WorkspaceMetrics,
  WorkspaceRecentWork, WorkspaceBusinessPanels, WorkspaceRecommendedAgents,
} from '@vxturestudio/app-framework/pages/react';

<WorkspaceHomeLayout>
  <WorkspaceHomeHero hero={hero} onNavigate={onNavigate} />
  <WorkspaceMetrics items={metrics} status={status} onNavigate={onNavigate} />
  <WorkspaceRecentWork recentWork={recent} onNavigate={onNavigate} />
  <WorkspaceBusinessPanels primary={progress} secondary={attention} />
  <WorkspaceRecommendedAgents items={agents} onNavigate={onNavigate} />
</WorkspaceHomeLayout>
```

产品显式决定顺序和有无；动态数组使用稳定 key。各 section 不发请求，宿主仍只读取一次当前授权工作集合，将其投影给统计、最近工作和业务洞察。暂无推荐时不生成空 section。保留原公共类型、旧 WorkspaceHomePage 组合 API、RecentWorkGrid 及可选链接板块，未引入通用业务页面配置引擎。

验证：check、336源码、47React、宿主类型、严格候选构建和七tarball通过。新增行为测试确认重排/省略其他section后，保留的业务输入DOM及草稿状态不变；候选tarball验证9个公开入口及五section顺序。真实浏览器核对1868/390对齐、组合页五块重排/省略、工作卡进入原对象详情及推荐智能体打开原AI面板，控制台无错误。曾误用不存在的 pack:candidate 命令，记录保留，改用仓库已有打包脚本成功；不隐藏失败尝试。未新CI/生产全矩阵/发布/平台写入或实际产品采用，DS原31失败及另2结构断言保留。

[HR15记录](../30-design/framework-system-plan/fw53-homepage-sections.html) · [精确证据](../30-design/framework-system-plan/fw53-homepage-sections.json)。本次首页拆分剩余0；体系仍S6一个阶段4项验收，原AF03/AF06/PF08/PF09四项交叉，不相加。下文保留历史迭代及当时验证范围。

## HR12–HR13：外框宽度及轻分隔线更正

用户明确默认容器1536=1440+2×48。先前实现把净内容1440放在全宽24px留白容器中，未形成1536外框；现DS ContentWidthContainer gutter="page"的居中border-box同时封顶净宽+2×gutter，内容仍采用既有三档净宽1200/1440/1920。桌面左右各48，因此现有三档净宽对应外框1296/1536/2016；没有擅自改另两档数值。1023及以下gutter24，639及以下16，列内页面不再加横向留白。默认1868实测外框x166宽1536，内容x214宽1440；390外框390、内容358、padding16，无横向溢出。

首页ambient顶栏保留1px实线，边色使用color-mix(in srgb,var(--primary) 12%,var(--border))，略带蓝灰，清楚而不强；无阴影。和整页渐变一同由DS workspace.css拥有，FW只选择配方。页面内统计、业务双栏、智能体仍对齐净内容。

最终检查336源/46React/宿主类型/七包严格候选通过；DS宽度5过，结构66中64过2失败（未改动SectionHeader的旧grid断言），不属于S2旧31选定失败范围，单独记录，不能把两组简单合并为全量统计。前文所称63/65是较早版本，最终新增plain Section回归1项通过。最终新标签控制台错误0；开发服务日志记录内存阈值自动重启并恢复200，原用户标签可能保留连接失败页，提供正常预览入口。

## HR09–HR11：统一板块间距及渐变环境

三个下部板块使用DS Section headerVariant="plain"，内部仍是DS SectionHeader h2/heading-default，标题不画分隔线、无额外底部留白；Section以gap-md/default16统一标题到Card间距。此前使用页面级ViewLayout的32间距并叠加标题留白，是组件组合错误，已收敛到DS一次定义。工作进展/值得关注副标题移除，标题仅单行，Card统一appearance="brand"。相关智能体使用同一Section配方。桌面2列/1列对齐不变。

首页外壳选择DS .vx-shell-surface[data-surface="ambient"]及ShellHeader surface="ambient"：primary/info/background语义色形成低对比蓝青渐变，背板贯穿页头/正文，顶栏透明且以浅线分隔，无阴影。业务页仍default/background；门禁独立，页面不写渐变CSS。DS拥有背景与Header视觉，FW只按home recipe选择。

最终用户页1868内容1440；三块标题26px行高、标题到Card均16px、副标题0、底部80px。390无正文横溢，三块间距16/底部80；临时新页控制台错误0，work页default/background未被首页配方影响。336源/46React/严格候选七包与宿主类型过；DS65选定63过2失败，两个Header旧grid断言不在S2选定范围，不冒称同一31项；当前两项单独记录，原31失败也保持。重编译期间一次layout.js SyntaxError，依赖构建稳定后刷新恢复，精确未捕获的脚本字节不伪称已定位。

当前证据fw51-home-section-and-ambient，旧fw50为前一时点。无新CI/生产全矩阵/真实平台/发布/实际产品采用；S6仍4验收。

## HR07：业务双栏、相关智能体及原安全区恢复

### HR08最终对齐

根据用户追补，业务双栏改为同一三列网格中左跨两列、右占一列，而非平分。1579视口1440内容宽，左949.328px、右458.656px、间距32px，右侧左沿1050.828px与上方第三工作卡对齐。两个业务标题及智能体标题放在Card外，复用DS SectionHeader的h2/text-heading-default，与最近工作一致。Card仅承载内容。窄屏单列、底部6xl/default80不变。

中间调整遗漏CardContent导入，造成一次ReferenceError；React/类型及现场均捕获，补齐后重新验证，不将错误归因于缓存或网络。保留react-missing-import/types-missing-import日志。此前网络错误是独立问题，不能混称此次布局异常根因。

2026-12-15。用户明确首页底部应承载业务内容而非通用配置菜单。新增WorkspaceBusinessPanels（primary/secondary两ReactNode插槽），DS Grid负责桌面两栏及窄屏堆叠；产品使用既有DS PanelCard和内部数据组件组装业务。内部首页显示工作进展与值得关注，来自同一工作集合，分项只在完整授权集合取得后计数。空态为真实0，未知/无权为“—”；关注事项仅取当前已授权集合，链接至原对象详情。

新增WorkspaceRecommendedAgents，产品传id/name/description/href/picture，复用DS PanelCard/PanelList/PanelItem/TableTitleCell/AgentAvatar/Button。默认首页只推荐已经接入的小影，点击进入现有AI dock，未自动发起模型请求或发明智能体。空items不渲染；宿主不可用时不传旧推荐。

原QuickActions/Shortcuts仍可独立选装，默认组合改为同一WorkspaceBusinessPanels的左右槽。示例首页改用业务双栏，两个通用菜单不再默认展示。组件预览增加业务概览/智能推荐独立开关，页面级宽度继续1440。

HR06底部48px不符合原DS规范：ShellPageContainer原本使用pb-6xl，默认80px。现唯一主内容容器的safeBottom更正为max(var(--spacing-6xl), env(safe-area-inset-bottom, 0px))，保留密度偏好及设备安全区。页面不再另加padding、无footer。桌面1579内容1440，两个业务板块704各、间距32、同高365；390/768堆叠，无正文溢出，实际滚到底80px。

用户浏览器现场捕获TypeError: network error、AsyncMetadataOutlet，刷新恢复；时间与预览重编译期间重合，具体网络断点未捕获，不声称完全复现根因。内部展示站htmlLimitedBots=/.*/使用Next支持的blocking metadata，低成本本地标题/favicon随首HTML返回，减少独立元数据stream依赖；不改变产品代码/双面favicon。当前浏览器复查无异常；新标签验证详情/AI/空态/锁定/组合，运营标题ADMIN及favicon-admin保持。

336源码、46React、DS宽度5、两包/FW严格候选七包及宿主类型通过。现场浏览器结果和来源hash见fw50-home-business-panels.json，未重跑完整生产矩阵/新CI/发布/产品采用；DS原31失败保留。S6仍4验收。

## 首页入口与底部安全区（2026-12-15 HR06）

新增两个可选、可独立组装的板块：`WorkspaceQuickActions`（常用操作）与`WorkspaceShortcuts`（快捷入口）。两者共享`WorkspaceHomeLinksProps`，包含items、title、description、icon、onNavigate；每项仅id/title/description/icon/href。宿主负责传入当前授权范围可见的链接，不隐式创建业务命令或授予权限。空items不生成板块；默认组合位于最近工作下方，也可单独导入重排。

两板块均复用DS SectionHeader（heading-default）、ViewLayout、Grid、EntryCard，未新增手写卡片样式或另一套标题。链接无下划线，支持键盘和修饰键；onNavigate拦截普通点击，产品可逐板块覆盖。内部展示的六个入口为：开始对话（现有AI侧面板）、待执行列表、最近工作详情、全部工作、空间设置、空间权限；后两项沿用用户面目录投影，工作范围不可用时整个链接样本隐藏。

底部留白由DS `ContentWidthContainer gutter="page"`唯一持有，通过`ShellContentRegion safeBottom`使用`max(var(--spacing-3xl), env(safe-area-inset-bottom, 0px))`。默认密度3xl为48px；其余密度跟随DS刻度。左右及顶部仍采用原content inset，导航/检查器的普通region不改变，不生成footer；页面不再追加padding。宽度仍为实际1440px。

12浏览器检查覆盖六入口、桌面/768/390底部48px及无正文溢出、范围锁定无旧链接和独立关闭积木；336源码、45React、DS选定12（UI7/宽度5）、两包构建/严格候选七包、宿主源码类型通过。开发服务一次无响应，经核对FW进程归属后重启原入口恢复，日志保留；初轮声明重建期间类型失败亦保留。无新CI、完整生产矩阵、发布或实际产品采用；S6剩4验收不变。

2026-12-15。HR03：将产品概要统计作为可选板块，提炼首页引导、重点统计、最近工作三个独立导出。产品选择需要的板块、顺序、文案、口径和目的地；框架不固定销售指标，也不保存产品配置或访问凭证。

## 两层职责

### 当前统计条配方（2026-12-15 HR04修正）

Figma原设计已查证：[Frame/Home/Overview中的工作一览](https://www.figma.com/design/2dlR42seWXdkTOrbqOJqNj?node-id=15-137)，组件根节点15:610、工作一览区15:137，页面01 · Components & Frameworks；02 · Templates, States & Products的23:2为对应实例。原统计区宽1440，高108.5，左侧标题354、右侧三个354数字项，间距24；无填充、无左右描边，仅上下1px及数字项左侧分隔线。

已按该结构恢复：WorkspaceMetrics默认`layout="strip"`，左侧title/description，右侧3或4项数字。容器透明、无圆角/阴影/卡面与左右边框，数字区竖线分隔；窄屏标题移到上方、数字两列排列。title默认“工作一览”，description默认“当前工作空间”，产品可覆盖。3项自动三等分，4项四等分；`layout="summary"`仍可显式选择独立卡片。

DS MetricGrid拥有此结构、SectionHeader标题和MetricCard读数配方，FW只传数据与文案。此前一整张data卡面的中间方案已撤回，不能称为原稿恢复。以下HR03说明保留卡片配方能力，默认首页采用本节统计条。

DS的`MetricCard`、`MetricGrid`增加`layout="summary"`概要配方：小图标、标签、重点数字、可选单位与说明、显式跳转动作，使用已有data卡面、字族和间距token。默认运营读数配方保持原行为。FW不手写统计卡片布局或CSS。

App框架公开`WorkspaceHomeHero`、`WorkspaceMetrics`、`WorkspaceRecentWork`，均从`@vxturestudio/app-framework/pages/react`引入。没有隐式接口请求、权限判断或业务计算。

`WorkspaceHomePage`保留方便的默认组合：引导→可选统计→summary插槽→可选最近工作→children。`metrics`和`recentWork`均可省略；需要其他顺序时直接组装独立板块，不必建立另一份页面模板。

```tsx
import { ViewLayout } from '@vxture/design-system';
import {
  WorkspaceHomeHero, WorkspaceMetrics, WorkspaceRecentWork,
} from '@vxturestudio/app-framework/pages/react';

<ViewLayout>
  <WorkspaceHomeHero hero={productHero} />
  {showMetrics && <WorkspaceMetrics items={authorizedMetrics} status={metricsStatus} />}
  {showRecent && <WorkspaceRecentWork recentWork={authorizedRecentWork} />}
</ViewLayout>
```

产品可以将统计放到引导前，独立使用统计区，或者只保留最近工作。布局外容器复用DS ViewLayout，页面级区域留白仍由ShellContentRegion承担。

## 指标接口

### 当前文字跳转规则（2026-12-15 HR05）

统计图标由产品传入icon，不自动追加箭头。href默认使数字和单位组成一个链接；设置`linkTarget="label"`则改为标题链接。同一项只有一个焦点入口；hover仅变色，无下划线，键盘焦点可见。onNavigate保持普通点击拦截、修饰键交给浏览器。DS拥有排版和交互配方，FW仅传href/linkTarget/onLinkClick及数据。

标题采用DS body-default，strip数字display-xs、单位body-small；压紧标签与数字间距，保留开放统计条。独立组合预览`/components#home-blocks`增加“跳转位置”选择。loading/unavailable/anonymous/locked仍不保留旧链接或敏感数值。

`WorkspaceMetric`包含稳定id、label、value、可选unit/description/icon/tone/href。value接受已格式化字符串、有限数字或null；框架不把1820000转成“182万”，该口径由产品统一。0是真实零，null或非有限数字显示“—”且不显示单位。

`WorkspaceMetrics`支持ready/loading/unavailable/anonymous/locked。加载和错误不保留旧数值、单位、描述或跳转；匿名/无权不展示指标卡。description可以承载目标、口径或缺数说明。空items不生成空板块。

目的地由产品提供；真实链接支持键盘和修饰键新开。onNavigate只拦截普通同页点击。未知数字可以有合法的明细目的地，但不能由前端状态授予后端权限。

## 演示数据与组装预览

- [首页实际组合](http://127.0.0.1:4117/frame/overview)：从当前空间的工作集合取总数；状态分项只有在集合完整时才计算，分页不完整则显示“—”。这些是内部开发样本，不是真实产品运营数据。
- [独立板块组合示例](http://127.0.0.1:4117/components)：在“首页板块组合”中开关引导/统计/最近工作并切换统计优先；样本数字有明确说明，控制器不进入产品正式页面。
- DS预览MetricGrid登记summary布局，复用已有组件条目。

未在FW创建新的平台统计接口。真实产品提供授权聚合接口；不能以当前页条数冒充全量汇总，不能把演示样本值或聿策营收写死到通用框架。

## 本轮验证与边界

336源码测试、43React测试、DS46项相关测试、两包DS构建、FW严格候选构建、宿主类型检查、七tarball公开模块导出和状态渲染检查通过。源码浏览器走查覆盖三视口、五数据状态、键盘筛选跳转、分页总数反例；完整结果见HR03机器记录。

此前S6报告和审阅包保留历史输入，本轮不重写为已复验的S6整体。体系仍剩S6一个阶段4项验收；原AF03/AF06/PF08/PF09仍4主批次，范围重叠不相加。未运行新CI、发布、真实平台或正式产品迁移，DS既有31项失败仍保留。
