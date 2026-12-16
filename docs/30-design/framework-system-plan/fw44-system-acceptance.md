# S6 统一验收 · 本仓交付，外部验收开放

2026-12-15。当前体系剩S6一个阶段、4项验收任务；原AF03/AF06/PF08/PF09仍4个主批次，与体系重叠，不相加。S6六项中本仓可独立关闭的01、02已完成，其余逐项保留。

[架构跟踪](index.html#tracking) · [全部批次](fw38-system-batch-register.html) · [接入指南](fw44-system-acceptance-guide.md) · [完整机器证据](fw44-system-acceptance.json)

## 六项任务

| 任务 | 状态 | 证据或剩余前提 |
| --- | --- | --- |
| S6-01 最终页面/面板/AI矩阵 | 完成 | 130页面/视口、40面板比较、34外壳/恢复、63 AI检查通过；最终窗口无脚本、水合和异常HTTP。 |
| S6-02 packed / 生产宿主 / 异常证据 | 完成 | 真实七tarball清洁安装、9组PG/Redis/OIDC集成、13组存储故障、28生产宿主、9生产浏览器、10证据篡改拒绝通过。 |
| S6-03 真实平台与双产品范围验收 | 待真实环境 | 当前没有专用双产品/双端注册和可追溯真实身份授权证据；未使用现有浏览器会话代替后端验收。 |
| S6-04 vxtpl精确采用及旧实现对账 | 候选通过，未正式采用 | 实际vxtpl三份适配器原文件通过严格类型和7绑定检查；99份现役文件无FW消费；依赖仍DS ^5，未发布FW版本，旧链路仍在运行。 |
| S6-05 用户视觉确认与剩余缺口收口 | 审阅材料就绪，待用户确认 | 已形成桌面/390px截图与可点击页面矩阵，保留用户当前页面；自动化和agent审图不代替用户确认。 |
| S6-06 人审 / 发布前提核验和独立交付 | 发布前提未满足 | GitHub私有保护403、Environment无审批规则且允许管理员绕过；PR未人审，本轮未提交/新CI/合并/发布。四包选择器与正式ready核验另需受审变更。 |

## 实际验证

336源码、40React、267源码浏览器检查（130页面/视口＋40面板比较＋34外壳＋63AI）、七tarball清洁npm安装；9组本地PG/Redis/OIDC集成、13组存储故障、7实际vxtpl适配器绑定、28生产宿主＋9生产浏览器检查、10证据篡改拒绝。

真实PG/Redis和OIDC密码学执行在隔离本机服务完成；C1/C2/C3/Atlas/Runos上游为回环模拟服务，不是真实平台授权或付费模型。AI故障脚本的3次503与1次403是刻意反例，最后13检查和130页面矩阵异常HTTP为0。

生产修正：移除FW页面源码回退，补齐复制的宿主组合代码；Next与React同处清洁消费者；开发AI不在生产发起bootstrap；旧AI样本端点生产404。开发展示内部包在生产禁用，不部署。

## vxtpl替换对账

实际vxtpl三份适配器原文件通过严格类型和7绑定检查；99份现役文件无FW消费；依赖仍DS ^5，未发布FW版本，旧链路仍在运行。

| 现役实现 | FW迁移目标 | 删除旧代码的前提 |
| --- | --- | --- |
| auth / 回调 / 退出 / SSE | RegisteredPlaneApp及独立customer/workforce | 真实双端会话与撤销通过后原路由切换 |
| entitlement / provisioning | CustomerLifecycle、C2缓存、C3 outbox与effects | 受审db-init增量、原事件与回执对账 |
| product-chrome / product-content / product-framework.css | ProductShellPage、页面目录、DS配方 | DS5→17.1和产品页面逐页采用验收 |
| platform-demo | OperationsDiagnosticsPage与acceptance BFF | workforce授权、预算范围和真实回执 |
| chat / 模型与工具业务 | AiSession、AI server及产品执行端口 | 产品现有调度/模型/工具/审计/历史绑定 |

旧路由仍在使用，不能先删除。未修改正式依赖、生产DDL或部署。

## 发布前提

环境package-release的protection_rules为空、can_admins_bypass=true，main保护和rulesets读取403。主分支无当前check-run；当前工作树基线775b0d789e5313c6110df37f649527416a4fef20上未提交，不借PR20旧head绿灯。release-policy仍planned、六项false、private0.0.0，仅列App两包；AI独立选择器及正式版本还需受审实现。

## 全部批次

| 批次 | 当前状态 | 剩余 |
| --- | --- | --- |
| S0 体系架构 | 提案已交付，持续同步 | — |
| EG01 入口门禁专项 | 本地完成，覆盖S1/S2部分 | 0 |
| S1 端身份与目录 | 本地工程完成 | 0 |
| S2 外壳与面板 | 本地工程完成；DS既有31失败保留 | 0 |
| S3 页面工作闭环 | 本地工程完成 | 0 |
| S4 配置与权限分层 | 本地工程完成 | 0 |
| S5 AI组合与连续性 | 本地工程完成 | 0 |
| S6 展示与统一验收 | 本仓验证交付，外部验收未关闭 | 4 / 6 |
| AF03 AI头部及DS映射 | 原主批次仍开放 | 保留 |
| AF06 vxtpl精确采用 | 候选通过，实际产品未挂载 | 保留 |
| PF08 产品迁移与采用 | 实际产品迁移和线上验收未完成 | 保留 |
| PF09 人审与发布收口 | 保护、人审及发布前提未满足 | 保留 |

## 失败与债务

首轮禁用组件类型、Next/React重复运行时、旧面板选择器、启动竞态和脚本解析失败均保留原日志。S2已有DS31个失败仍单列，未宣称DS整库全绿。用户视觉确认未由agent代签。

## 复验与交付边界

工程输入318份，七tarball与37份证据逐项SHA256绑定。运行scripts/s6/evidence.mjs核验当前输入，scripts/s6/test-evidence.mjs核验10个篡改/错误归类反例。完整验收说明见109号指南。无新CI、合并、发布或产品上线。

文档复验：S6报告、全部批次与架构tracking在1868/390及全部报告链接共32项通过。修正原tracking表格窄屏横向溢出和S6旧banner计数；首轮失败保留。
