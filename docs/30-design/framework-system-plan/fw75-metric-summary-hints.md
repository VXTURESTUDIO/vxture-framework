# FW75 · 统计说明能力与 Yucer 接入审计

2026-12-16。本地 DS 能力 3/3 完成，剩余 0。产品源码采用尚未开始，原因是候选 DS 尚无可安装版本。

## DS 交付

`MetricSummaryItem.hint` 提供逐项说明提示。导航链接保持原 anchor，筛选保持原 button/aria-pressed；两者焦点时和鼠标悬停均打开共享 Tooltip，aria-describedby 关联说明。只读统计传 hint 时也可通过键盘聚焦。Tooltip 文案由产品本地化传入，不改变数值或权限逻辑。

DS 构建与生成类型、设计系统守卫、类名/焦点配方检查、完整预览覆盖（112项/1合理排除）、预览类型检查通过；新增及相关UI测试4/4通过。design-ui tsc 通过。构建与测试首轮曾因并发启动worker未能启动；停止并行后测试4项全部通过。完整UI包类型检查另揭示 Drawer 测试少传一个必需 onClose；补齐了测试输入，未改变Drawer运行实现，类型检查通过。

浏览器预览在“执行中 6 项”展示并验证相应tooltip；点击筛选、键盘焦点仍工作。截图见 `output/playwright/fw75-summary-hint.png`。

## Yucer 消费审计

最新 `origin/main` 是 `9415f3c5e93ab68d29ee6b87c22947f8a3d0672d`，新建工作分支 `codex/metric-summary-strategy`，工作树干净。最新策略摘要在 `StrategyModuleSummary`；数据和筛选本身已经具备，但当前 `@vxture/design-ui@14.1.0` 无 `MetricSummary` 导出。FW75候选仍处于 DS `14.1.0` 未发布工作树，伞包 `17.1.0` 也未变更/发布。

因此本批没有把尚不存在于安装包的import写进产品、没有锁文件造版本、没有手写替代组件。接线待 DS 正式版本包含该导出后进行。Yucer策略页产品映射保持：Total→all、Active→active、Draft→draft、Accepted→accepted、History→history；value及hint用现有 i18n 和 `strategyModuleSummary` 计算；accepted=null时只读并显示未知，history=0时不渲染；保留 `useSummaryFilter` 路由内筛选及激活态。

下一依赖是发布候选 DS 包并更新 Yucer lockfile。此操作涉及Registry/CI发布审批，不属于已完成的本地实现范围。发布通过后再在上述Yucer分支实施真实产品接线、类型/页面浏览器验证和独立PR。

## 本地记录

- [本地交互预览](/pattern#c-MetricSummary)
- [DS API说明](https://local.invalid/08-inline-metric-explanations.md)
- [FW73留白修正](fw73-shared-canvas-spacing.html)
- [FW74预览与侧栏收口](fw74-shared-preview-closure.html)
- [系统批次总表](fw38-system-batch-register.html)
- [本批机器证据](fw75-metric-summary-hints.json)

源码仍有未提交修改，基线FW `775b0d789e5313c6110df37f649527416a4fef20`、DS `6e234b00ea9d22b31b60f44667500132edef9fff`。没有CI、提交、发布、Yucer页面改动、合并或产品采用。

## 全部批次

| 批次 | 状态 | 剩余 |
| --- | --- | --- |
| S0 体系架构 | 提案已交付 | 0 |
| S1 端身份与目录 | 本地完成 | 0 |
| S2 外壳与面板 | 本地完成 | 0 |
| S3 页面工作闭环 | 本地完成 | 0 |
| S4 配置与权限 | 本地完成 | 0 |
| S5 整体实施 | 本地完成 | 0 |
| S6 整体验收 | 外部/产品/人工与发布开放 | 4 |
| EG01 双面门禁 | 本地完成 | 0 |
| AF03 | 开放 | 与S6重叠 |
| AF06 | 开放 | 与S6重叠 |
| PF08 | 开放 | 与S6重叠 |
| PF09 | 开放 | 与S6重叠 |

FW75 DS本地任务剩余0；产品接入依赖可发布的DS新版本。主体系仍1阶段4项，与原AF/PF重叠不相加。
