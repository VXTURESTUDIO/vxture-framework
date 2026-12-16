# 首页板块积木与重点统计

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
