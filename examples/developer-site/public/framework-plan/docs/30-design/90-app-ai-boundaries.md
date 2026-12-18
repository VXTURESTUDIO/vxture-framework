# DS、应用框架、AI 领域框架与产品边界

> 本轮 Framework 系统规划与详细实施跟踪：[HTML 主入口](framework-system-plan/index.html#overview) · [批次与进度](framework-system-plan/index.html#tracking) · [决策记录](framework-system-plan/index.html#records)。原 AF/PF 历史证据与主批次计数继续保留；本轮未执行统一检查。

本决策实施平台 product_260 的 2026-12-01 修订提案；平台工作区 `D:/MyWebSite/vxture/framework-app-ai-authority`，分支 `codex/framework-app-ai-authority`。两个 PR 均须人工 review；提案不是已发布平台规范。既有接口 pin 和历史验收证据不改写。

## 包与依赖

| 包 | 职责 | 当前状态 |
| --- | --- | --- |
| `@vxturestudio/app-framework` | 应用外壳、门禁、会话协调、资源展示 | 原 product-framework 更名，private 0.0.0 |
| `@vxturestudio/app-framework-server` | 产品 BFF 中的身份/平台协议机制与端口 | 原 server 更名，private 0.0.0 |
| `@vxturestudio/ai-framework` | 对话、运行、确认、产物的受控模型与 UI | AF02纯contracts已实现，UI/transport未实现 |
| `@vxturestudio/ai-framework-server` | 运行/事件/取消/恢复/工具协调端口 | 规划，未创建包 |

产品前端组合 App + AI，两者各自消费 DS，不相互导入。产品 BFF 组合两个 server，固定产品身份、凭证端口、授权策略与存储。两种 server 都不依赖 React/DS；仅引用所属领域的纯入口。依赖与状态由根 `framework-boundaries.json` 机器检查，不用文档宣告四包已经实现。

保留现有 `packages/framework` 与 `packages/framework-server` 目录、`ProductShell` 符号和 CSS 前缀，避免把包更名与组件 API/样式迁移混成一次不可审阅的变更。公共安装/import 名改为 app-framework；旧包从未发布，无运行时兼容代理。历史审计中的旧名不重写。

四包独立 SemVer/变更记录/发布候选；每个 server 声明其纯契约兼容范围。App 不因 AI 独立更新而改版。当前依然 private 0.0.0/planned，不在本批实现发布选择器或解除人工审批门禁。

## 唯一归属与扩展点

| 能力 | 唯一归属 | 上层提供 |
| --- | --- | --- |
| Button/Input/导航/通用面板/身份视图/偏好控件 | DS | 公开 props、受控值、文案和回调 |
| G1–G9 模式、目录、上下文、默认目的地、门禁状态 | App | 产品品牌/路由/已验证展示模型 |
| 辅助区域宿主：停靠/抽屉/整页、可用空间/关闭恢复 | App | 单一受控内容区域、焦点与布局意图 |
| 对话列表/消息/输入/运行/工具确认/产物 | AI | 产品能力声明、数据与传输端口 |
| 身份/租户/准入/标准平台协议 | App server | 产品独立配置/凭证/存储/授权/审计 |
| 运行事件/取消/恢复/工具协调协议 | AI server | 产品模型端口/工具注册/业务事务/策略 |
| 智能体定义、人设、知识、工具实现、业务工作流 | 产品 | 真实业务与安全决策 |

现有 DS ShellUserMenu/ShellScopeButton 等不能仅因成熟而永久保留平台语义；AF01 区分通用视觉与 App 配方，列明公开 API、迁移顺序和兼容期后再改 DS。不得先复制成熟组件再称“框架化”。稳定纯视觉（消息气泡、编辑器容器）才可能归 DS；发送/运行/付费/确认不归 DS。

不允许 App 直接引用 AI。G7 发出宿主事件，由产品决定展示 AI 内容。AI 通过显式适配器获得展示上下文与生命周期通知，不窥探 App Provider、cookie 或缓存。关闭面板不隐式取消任务；重新打开不自动发送。原属性面板恢复由宿主布局负责。

## AI 契约审阅清单（尚未实现）

- 明确 Conversation/Message/Run/Artifact/Confirmation/Context 的身份、版本、顺序及终态；模型结束与运行成功分离。
- scope 为服务端验证后的不透明键及 generation，customer/workforce 范围分别建模。上下文切换保留同 scope 草稿、清理旧输出，禁止以缺 workspace 放行。
- SSE/流事件需要 schemaVersion、runId、eventId、seq、游标、去重/缺口/重连/终态规则。不能只用追加字符串驱动状态。
- 取消有请求、受理、最终结果三阶段；断开订阅不等于取消。结果未知禁止自动重试写入，恢复先查询权威状态。
- 工具确认包含 operation/version/expiry/intentId；后端重新核验 scope、业务权限、必要 step-up、幂等与审计，不接受模型文本作为授权。
- 模型/工具/计费/存储为产品注入端口；框架不选择模型供应商，不内置额度或固定轮数，不重报平台已计量用量。
- 协议须有可执行正反例，覆盖跨产品/平面、晚到事件、重复/乱序、撤权、过期确认和未知写入结果，再实现 UI 与服务协调。

## 验收

`pnpm check` 扫描实际包清单、依赖声明与 TS AST 的静态/动态/重导出/type import。`tests/framework-boundaries.test.mjs` 注入非法跨域、server→DS、计算 import、相对路径逃逸等反例。不能以 lint 代替 tarball/浏览器/Next 真正边界验收；既有 PF 负向控制全部保留。

本批只更名与展示站身份更正，无新视觉组件，沿用已验 DS；不将 AI 规划伪装成可用演示。真实平台、vxtpl 消费、DS 职责迁移、Figma 新组件与生产授权都不能由本批推定完成。
