# 执行段B · 智能服务、provider与产品治理

日期：2026-12-10。用户要求继续B段。状态：本轮核心机制和同一消费者的装配源码已实施；未运行类型检查、测试、构建、数据库、Redis、浏览器、CI或真实平台调用，不作为运行通过、真实成本授权或整批完成证据。

## N5 · Atlas及费用门禁

新增统一permitExecution，覆盖单次chat/model、A1嵌入/A2图片解析/A3重排及Runos工具/分发；在首个付费动作前传入固定target/task、不可变sample SHA256与byte数量、调用次数及每轮输出Token上限。尝试次数预算不等于成本预留。缺宿主费用授权或明确拒绝时生成cost_authorization_not_configured/denied失败结论，不发模型/工具执行请求。授权回调故障仍保持unknown，不推断已预留或已执行。

两轮对话在首轮前一次授权calls=2；旧permitConversation仅可进一步收紧，不能替代统一门禁。registered装配在费用授权前后重新核对员工subject/stamp/context；策略变化不释放已批准结果。输入指纹不包含原始prompt、图片或reasoning，不将这些写成费用证据。

Atlas目标现在携带规范化合同摘要，含additional解析目标。模型behaviorVersion、合同及选择器加入目标身份；调用前后重新取得授权目录，变更拒绝旧目标。JSON/SSE与A1–A3原客户端复用；SSE必须取得done及[DONE]完整终态，工具/推理续接仍保持两次独立requestId/同task与完整opaque reasoning，不把reasoning写入回执。

执行器revision变更：atlas.chat/model/data=5，runos.execution=4。老回执继续保留老revision，不删除、不以新定义自动重跑老unknown。

新增OIDC exchangeResource服务端机制：复用既有token-exchange/JWKS核验，绑定调用方产品act、audience/tool scope、subject/org/workspace和短期有效期；exchangeObo仍固定vxture并调用同核。禁止workforce冒用客户OBO。audience来自可信宿主，不是浏览器选择平台凭据的接口；真实授权仍由平台注册策略控制。

## N6 · Runos与provider

Runos保持manifest→完整discover→resolve→精确版本/合同摘要→Ajv输入校验→invoke→输出校验→report-outcome链路，新增执行前后目标复核。Skill分发只有取得并校验skill-package-v1 delivery digest、resource_count时才可记为分发通过；老交付缺完整性metadata时返回unknown/integrity_unconfirmed，不宣称已校验或已执行其业务。

provider可见集的产品/工作区匹配改严格true，并在intrinsic解析后再核对。资源reader已有全选集授权前置，本轮追加工作后重新验JWT/当前验证策略，比较验证revision和caller/jti/subject/tenant/workspace，再做当前可见集复核；策略或授权改变丢弃整份结果。verificationRevision仅为安全版本投影，不返回keys/token。operations成本主体票据仍不能进入workspace只读检索。

来源只读复核：Atlas 44dfef48c181a4e647d78fd6e52a5c2e22be9d67 的service/src/runtime/request-contract.ts；Runos 671a4c126f1739da2ada2aecb222ef9be9876943 的gateway/tool-schemas.ts和gateway分发约束。模拟合同只包含声明的request-presence子集，不冒充权威完整合同或真实供应适配行为。

## 产品治理的真实组合

新增/operations createPostgresProductGovernance：组合真实PG角色、权限解析、配置版本/预览/发布、审计及HTTP守卫。三个私有产品接口在同一product-server中按请求装配：configuration、roles、audit；不是平台租户管理功能。

所有服务消费同一live qualification与持久本地role state，不用中央owner身份代替本地业务action。配置还需明确configuration资源scope；审计action之外还需audit资源scope，只有显式"*"事实表示全局。角色管理复用既有grant ceiling及事务内revision围栏，空表不授首个用户权限。配置permitted与资源关系授权均严格true，不接受truthy异常值。

配置变更、角色变更及permission审计分别使用既有事务/审计sink；配置审计outbox由显式auditDrain工作器转入统一审计，不在浏览器循环内自动执行。DDL只返回migrationSql，未运行；宿主须配置真实连接池、连接/查询超时和最低权限，不能以单连接池承诺跨存储授权回查不会等待。

## 同一个离线消费者的扩展

| 文件 | 实际新增 |
| --- | --- |
| examples/vxtpl-integration/offline-intelligent-service.ts | 同一loopback服务的模拟Atlas合同/模型/路由、JSON/SSE/工具与推理续接、embed/parse/rerank；Runos四工具、精确version、schema、Skill digest；provider可见集 |
| examples/vxtpl-integration/offline-protocol-service.ts | 原有token端点按已声明audience签发模拟票据，并在实际路由校验对应audience；不是用vxture票据通吃Atlas/Runos |
| examples/vxtpl-integration/offline-product-host.ts | 同一PG/Redis消费者按check绑定对应client/票据；独立customer验收scope；实际PG本地role/config/audit；每次付费模拟dispatch核对预留、target、call、Token及策略stamp；provider读取前后实际FW守卫 |
| examples/vxtpl-integration/product-server.ts / persistent-product-server.ts | 增加请求级产品治理HTTP装配，仍固定同一pool/schema且不自动建表 |

离线角色初始状态通过返回的bootstrapRole结构化SQL及参数提供，须由隔离db-init显式审查执行，代码没有自动执行。未初始化时即使中央owner已登录也拒绝接入验证。acceptanceEnabled配置与本地role版本进入验收authority stamp和每次模拟dispatch费用围栏；禁用配置或变更角色后旧批准拒绝。

付费模拟使用有界内存费用账本，只能代表fixture。真实费用主体与上游预算预留必须由宿主独立授权并在vault dispatch执行；本轮没有真实成本主体绑定/计费验证，也没有把内存记录冒充持久预算。FW费用门禁、合同/版本/输入/回执机制已有源码，生产授权事实本身不能由FW编造。

provider.readSharedResource方法验证客户会话后mint独立provider票据，使用真正verifyProviderRequest/visibility/reader；读前检查、读后重新认证及可见集复核。revokeDuringRead源场景可模拟在检索中撤权，但本轮没有执行。

模拟故障源开关：不完整SSE终态、错误模型、错误工具输出、report-outcome未确认、可见性撤销、模型/工具版本变化，以及原A段超时/额度拒绝等。Atlas reasoning仅在模拟对话继续传递，目录日志不含prompt/image/reasoning。所有模拟响应仍offline-only，未注入当前人工展示页。

## 支持边界与退出状态

- 本轮已实施：统一计费前门禁及装配传递、Atlas合同/目标后置复核、Runos完整性结论、provider再次认证/策略版本、PG治理组合及同一离线consumer扩展。
- 未验：新增类型/exports、干净packed消费、隔离PG角色/配置/审计事务、真实provider授权变化、JSON/SSE断流/双轮/Schema/Skill、预算拒绝与策略变化、真实平台注册/成本主体和供应服务。没有新的测试、CI或artifact结果。
- 未自动关闭：C段跨域审阅、非视觉页面状态与源码清理，PFN09统一验收与PFN10最终交付；B源码矩阵见下表，PL-FINAL继续。真实成本绑定属于宿主实际授权，缺上游只读查询仍按UP01–UP03保持unknown，文件策略UP04、版本UP05保留。
- 不能调用的接口：平台executions/validate在锁定源码要求Atlas/Runos delegated reporter，产品调用方不能借用该管理/记者身份；本轮未将此接口包装成普通产品“验证”捷径。

AF03/AF06/PF08/PF09四主批次继续开放；未修改平台、Atlas、Runos、vxtpl或Karda，未发送外部消息，未发布部署，不改视觉。

关联：[当前计划](fw18-next-execution-plan.md) · [PL-FINAL](fw15-platform-integration-final-batch.md) · [A段交付](fw21-a-source-delivery.md) · [HTML台账](index.html#tracking)。


## B段源码交付矩阵（本轮结束状态）

| 检查/能力 | 权威实现与公开装配 | 当前消费者/证据链 | 恢复及边界 | 状态 |
| --- | --- | --- | --- | --- |
| atlas.catalog | atlas.contract/models/routes → standard.framework.atlas.catalog | registered acceptance按check绑定atlas audience → 同一offline智能服务 | 合同摘要/目录前后scope核对 | 源码已装配，未运行 |
| atlas.chat / atlas.model | catalog目标/合同摘要 → permitExecution → JSON或SSE → executor revision5 → PG回执 | 同一host模拟JSON/SSE及两轮工具/推理续接，真实FW解析器/协议执行 | 断流或晚到保持unknown；每轮原requestId；无上游lookup不重做 | 源码已装配，真实成本主体未绑定 |
| atlas.data | embed/parse/rerank同一客户端 → permitExecution → 页/向量/分数核对 → revision5 | 同一host A1–A3/固定解析route，目录和执行器同源 | 已有有界图片协议；PDF/Office/任意URL不扩张 | 源码已装配，未运行 |
| runos.manifest | manifest + 完整enumerate只读预检 | 同一host四工具manifest及MCP协议 | 管理审计API不作运行时结果查询 | 源码已装配，未运行 |
| runos.execution | resolve精确version/合同摘要 → 输入/输出Ajv → invoke/outcome → revision4 | 同一host echo executor及Skill包分发/摘要 | 供应方结果或outcome不明保持unknown；Skill缺摘要不计完整性通过 | 源码已装配，未运行 |
| provider.visibility | visible-set + intrinsic求交 → standard只读预检 | 同一host provider visibility，正确vxture票据 | 必须严格产品归属/工作区匹配，权限变化丢弃 | 源码已装配，未运行 |
| provider读取 | provider audience独立OBO票据 → verifyProviderRequest → 全选集授权 → 本地只读工作 → 再认证/版本/可见集 | 同一host readSharedResource及撤权源开关 | 成本主体operations票据拒绝workspace读取；不做模型或工具动作 | 源码已装配，未运行 |
| 配置/本地角色/审计依赖 | /operations createPostgresProductGovernance → 实际PG stores、HTTP guard、统一permission port | 同一product-server三私有接口；PG role/config revision进入验收stamp和每次模拟付费授权 | 显式bootstrap SQL；无平台owner放行；配置审计drain由宿主显式调度 | 源码已装配，数据库/权限/审计未验 |

本轮N5/N6的核心源码、同一消费者装配和能力矩阵已形成，按“B段源码交付、运行待验”记账。前文“B最终矩阵待完成”为矩阵落地前的过程状态，当前已由本表补齐；C跨域源码/非视觉交互复核与PFN09/10仍开放。生产费用授权事实、真实平台版本和实际产品采用分别追踪，不能由fixture或源码推断。
