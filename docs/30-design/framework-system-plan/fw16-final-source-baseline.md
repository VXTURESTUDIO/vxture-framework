# PL-FINAL · PFN01链路和历史入口基线

2026-12-10。按当前工作树源文件提取目录与映射，未执行测试/构建/类型或浏览器检查；是来源矩阵，不是运行证据。基线HEAD不是本轮未提交改动的验证SHA，文件摘要见fw06-source-checkpoint.json。

## 检查ID逐项链路

共同读取路径：OperationsDiagnosticsPage→/client diagnostics.read→report-http→report→标准探针或最新PG回执。共同执行路径：IntegrationAcceptance→CapabilityVerificationWorkspace→verification-http→verification service→prepareAcceptanceInput→coordinator→executor→平台client→registered HTTP binding。执行前必须真实host授权/预算/目标目录；开发站没有该绑定不宣称已通。

| 检查ID | 名称 | 效果 | definition映射 | 源码机制/缺口 | 原请求恢复 |
| --- | --- | --- | --- | --- | --- |
| c1.registration | 注册与可信绑定 | read | framework.configuration | standard.ts 只读探针 | report.findRequest→coordinator.findRequest |
| c1.session | 员工身份与撤销 | read | framework.c1.identity | standard.ts 只读探针 | report.findRequest→coordinator.findRequest |
| workforce.access | 产品运营准入 | read | framework.workforce.eligibility | standard.ts 只读探针 | report.findRequest→coordinator.findRequest |
| workforce.members | 员工目录一致性 | read | framework.workforce.members | standard.ts 只读探针 | report.findRequest→coordinator.findRequest |
| c2.entitlements | 商业权益读取 | read | framework.c2.entitlements | standard.ts 只读探针 | report.findRequest→coordinator.findRequest |
| c3.provisioning | 开通目录与序列 | read | framework.c3.provisioning | standard.ts 只读探针 | report.findRequest→coordinator.findRequest |
| c3.ack | 开通回执 | write | c3.ack | executors.ts 专用执行器 | verification recover/reconcile→coordinator→PG；上游权威lookup按UP01–03 |
| c3.report | 用量上报与对账 | write | c3.report | executors.ts 专用执行器 | verification recover/reconcile→coordinator→PG；上游权威lookup按UP01–03 |
| c3.reserve | 事前额度预留 | write | c3.reserve | executors.ts 专用执行器 | verification recover/reconcile→coordinator→PG；上游权威lookup按UP01–03 |
| c3.gauge | 绝对用量水位 | write | c3.gauge | executors.ts 专用执行器 | verification recover/reconcile→coordinator→PG；上游权威lookup按UP01–03 |
| atlas.catalog | 合同与模型目录 | read | framework.atlas.catalog | standard.ts 只读探针 | report.findRequest→coordinator.findRequest |
| atlas.chat | 按路由调用 | billable | atlas.chat | executors.ts 专用执行器 | verification recover/reconcile→coordinator→PG；上游权威lookup按UP01–03 |
| atlas.data | 嵌入、解析与重排 | billable | atlas.data | executors.ts 专用执行器 | verification recover/reconcile→coordinator→PG；上游权威lookup按UP01–03 |
| runos.manifest | 协议与目录 | read | framework.runos.manifest | standard.ts 只读探针 | report.findRequest→coordinator.findRequest |
| runos.execution | 工具执行与分发 | billable | runos.execution | executors.ts 专用执行器 | verification recover/reconcile→coordinator→PG；上游权威lookup按UP01–03 |
| provider.visibility | 共享资源可见性 | read | framework.provider.visibility | standard.ts 只读探针 | report.findRequest→coordinator.findRequest |
| configuration.read | 配置生效链 | read | configuration.read | 内部治理：未注册接入probe；由所属服务提供 | report.findRequest→coordinator.findRequest |
| permissions.read | 本地角色与执行权限 | read | permissions.read | 内部治理：未注册接入probe；由所属服务提供 | report.findRequest→coordinator.findRequest |
| audit.read | 审计与回执恢复 | read | audit.read | 内部治理：未注册接入probe；由所属服务提供 | report.findRequest→coordinator.findRequest |
| c1.exchange | 用户身份换票 | read | framework.c1.exchange | standard.ts 只读探针 | report.findRequest→coordinator.findRequest |
| atlas.model | 按模型调用 | billable | atlas.model | executors.ts 专用执行器 | verification recover/reconcile→coordinator→PG；上游权威lookup按UP01–03 |

## 完整机制入口及调用关系

| 路径 | 已有调用点/来源 | 收口决定 |
| --- | --- | --- |
| createCustomerApp/createWorkforceApp | index.ts公开；customer-app.ts同一createPlaneApp，内部createOidcClient/createPlaneProtocolRuntime/createWorkforceAuthority | PFN02重点：本轮已拆共享createBoundPlaneApp；旧配置仅在deprecated兼容装配保留，源码行为与消费者待最终复核 |
| createOidcClient | customer-app.ts及旧customer-delivery.ts | 单一OIDC协议源码保留；新宿主入口应提供注册解析/授权租约并复用机制，不创建第二套token/JWKS协议 |
| createProvisioningReceiver | index.ts历史公开API | deprecated同核桥；优先createBoundProvisioningReceiver或/platform createRegisteredProvisioningRuntime |
| createCustomerDeliveryClient | index.ts历史公开API，旧OIDC装配 | deprecated历史实现；优先/platform createRegisteredCustomerDelivery，既有UsageOutbox以namespace/report最小协议复用 |
| createCatalogPlatformAcceptanceRuntime | integration/runtime.ts | 目录prepare/targets/describe、执行/报告/安全HTTP的共同组合；用户authority/费用仍需要可信宿主 |
| createPostgresPlatformAcceptance | integration/postgres-runtime.ts | PG回执/预算+统一live authority+HTTP guard，不自动DDL；read定义在报告路径也逐项授权 |
| createOperationsDiagnosticsClient | framework/client/diagnostics.ts | scope、CSRF、journal依赖需完整生命周期装配；此前仅公开client且消费方自行拼接，归PFN06 |
| provider资源读取 | /platform provider-auth/provider/provider-reader | 独立只读提供方域，非通用租户管理；成本主体token不得伪装workspace读取 |
| configuration/roles/audit | /operations公开服务/PG/HTTP | 产品内部治理，不注册为平台接入业务领域；依赖其权限/审计机制但不让接入页变治理管理页 |

## 当前明确未完项（不能算外部凭据问题）

1. PFN02：新增共享App/OIDC/员工authority及opaque host优先装配；兼容行为、宿主和完整消费仍待最终复核。
2. PFN06：浏览器门面与请求级registered/PG/HTTP服务已组装；新增identity/server/browser公开包示例，真实宿主及packed消费者尚未验收。
3. PFN07：read-report最新回执与页面内存回执合并/轮询/权限撤销/错误码解释仍需逐项源审。
4. PFN08：旧文档状态、源码导出、迁移示例与兼容路径仍需一次整体清理。
5. PFN09：全部新增实现未统一运行验证，现阶段暂停。

UP01–UP04为上游查询/文件策略缺口，既有错误/unknown/planned应有明确行为；不虚构接口，也不将这些当作FW仓内实现完成的理由。


本轮新增入口和迁移限制见[fw17](fw17-identity-and-consumer-assembly.md)，源码摘要见fw06-source-checkpoint.json；所有运行验证仍暂停。


## A段当前交付覆盖

完整A段离线协议宿主及持久consumer已补齐源码，见fw21；旧delivery的HTTP已改走registered HTTP/transport同核，历史响应投影继续兼容。N1–N4源码已交付，未运行验收；B/C及PFN09/10未关闭。本文早期“完整消费者未编写”记录以fw21为当前状态，不推断真实产品采用。
