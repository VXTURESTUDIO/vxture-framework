# FW72 · 行内统计摘要下沉 DS

2026-12-16。本批 3/3 本地完成，剩余 0。Yucer 线上页面未修改；本批是 DS 能力与 Framework 可复用样例交付，尚未发布。

## 设计归属

现有 MetricCard / MetricGrid 是上下两行的大数字统计，不能直接承担页标题下的紧凑摘要。新增 DS MetricSummary：标签、数字和弱化单位同行，组间留白；默认数字可点击，也支持标题作为唯一点击目标；无下划线、箭头或重卡片。图标可选、由外部传入。沿用默认字族与语义字号、主题和密度，不增加个人偏好变量。

导航使用 href，过滤使用 onActivate；两者类型互斥。有效零值可操作；null 显示破折号并取消操作；只读、禁用项不进入焦点序列。数字按钮最小高度 32px。组件采用行内 HTML，可置于 ViewHeader.description 的段落中。

业务负责统计口径、数据授权、路由与筛选；DS 不计算产品数据。未取得完整数据时不能将分页条数冒充总体数量。

## 本批任务

| 任务 | 状态 | 结果 |
| --- | --- | --- |
| DS 复用审查及组件下沉 | 本地完成 | MetricSummary、公开导出、预览登记、101-inline-metric-summary 文档 |
| Framework 组合与真实交互样本 | 本地完成 | /components#metric-summary，三个本地事项实际筛选、零值空态、工作页跳转 |
| 工程与视觉检查 | 本地完成 | DS build、风格规则、新增3测试、预览类型；FW check/381源码/62React/宿主类型；7包独立安装和摘要ESM SSR5检查；桌面/390px/暗色/键盘/导航 |

## 可查看入口

- [本地交互样例](/components#metric-summary)
- [全部批次](fw38-system-batch-register.html)
- [精确源码、证据与产物摘要](fw72-inline-metric-summary.json)

窄屏统计区域宽 358px、高 112px，无横向溢出。正常桌面统计高 32px；交互目标高 32px；所有数字链接均无下划线。截图与实际测量保存在 output/playwright/fw72-*，对应哈希见 JSON。

## 未通过项与范围

DS 全量类名检查仍有两处既有问题：ShellLayout 的 px-sidebar-inner、ShellSidebarNav 的 py-sidebar-inner 未生成。预览覆盖检查仍有六个旧组件未登记：StageProgress、WorkCard、HeroBanner、HotFire、ShellBrandIdentity、ShellPanelFrame。新增 MetricSummary 不在失败项中，不能据此宣称 DS 全仓检查通过。这些基础遗留问题另行跟踪，本批未扩大到修复侧栏或旧预览。

首次浏览器检查在 DS 构建结束前读取了旧导出，完成构建并刷新后已通过。首次 React 检查缺少 DS_CANDIDATE_ROOT，补齐后 62 项通过。浏览器首次空态断言错将 EmptyTitle 视为 heading，改用可见文本断言后通过。独立包 CJS 冒烟暴露第三方 Phosphor 包的 CJS/type:module 冲突；ESM 入口通过，未宣称 CJS 消费通过或修补第三方包。

FW 基线 775b0d789e5313c6110df37f649527416a4fef20，DS 基线 6e234b00ea9d22b31b60f44667500132edef9fff，均有未提交修改；新增能力由 JSON 的文件哈希限定。没有新 CI、合并、发布、真实平台写入或实际产品采用。独立候选仍记录 FW peer17.0.0 到 DS17.1.0 的临时安装转换，源码 manifest 未改。

本地 Yucer 是旧版本，未找到线上 planning-module-summary 的对应源码，不能声称已经修改线上策略页面。下一步在对应产品版本接入 MetricSummary，并由用户确认视觉效果。

## 全部批次

| 批次 | 当前状态 | 剩余 |
| --- | --- | --- |
| S0 体系架构 | 提案已交付 | 0 |
| S1 端身份与目录 | 本地工程完成 | 0 |
| S2 外壳与面板 | 本地工程完成 | 0 |
| S3 页面工作闭环 | 本地工程完成 | 0 |
| S4 配置与权限分层 | 本地工程完成 | 0 |
| S5 整体实施 | 本地工程完成 | 0 |
| S6 整体验收 | 真实平台、实际产品采用、用户视觉、精确CI/人审/发布仍开放 | 4 |
| EG01 产品入库与门禁双面 | 本地工程完成 | 0 |
| AF03 | 开放 | 见原主批次义务 |
| AF06 | 开放 | 见原主批次义务 |
| PF08 | 开放 | 见原主批次义务 |
| PF09 | 开放 | 见原主批次义务 |

FW72 剩余 0；主体系剩余 1 个阶段、4 项。四个原主批次与 S6 交叉，不相加。八项 DS 基础遗留检查失败与本批完成状态分开记录。
