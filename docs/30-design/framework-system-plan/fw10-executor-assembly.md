# 平台接入执行器与宿主装配

状态：源码已新增，未运行验证，尚未挂载真实产品。

## 服务与路由

`createPlatformAcceptanceRuntime`组合readDefinitions、七项执行定义、ProbeCoordinator、报告/验证服务及两个安全HTTP handler。宿主提供员工authority、产品注册vault、独立验收范围的协议客户端、PG ProbeStore、原子预算permit以及员工session/Origin/CSRF校验。

- reportHttp：GET显式刷新，GET check白名单按项读取，GET id/requestId查原回执，POST只读或开通协议项目显式执行。
- verificationHttp：GET id读取验收目录/预算说明，GET id/requestId查询原回执，POST接受id/input/scopeKey/generation/requestId/confirmed。
- 前端`createOperationsDiagnosticsClient`只接受同源路径与CSRF读取端口；首次报告建立展示scope，之后不同scope必须由宿主enter/clear切换，不能默默跟随新身份。
- `configured`只列实际可用检查，不能因为框架注册了executor就称产品已接入。
- `VerificationHost.prepare`返回展示scope，不是授权。真实客户端、验收工作区和授权由execution binding解析。客户C2/C3不可使用员工票据。

## 七项执行定义

| 检查 | 目标来自宿主 | JSON样本 | 行为 |
| --- | --- | --- | --- |
| c3.report | 授权计量metric | amount字符串、factKey、expectation=accepted | 固定业务事实幂等键上报；不以新requestId重复扣量 |
| c3.reserve | 授权额度metric | amount字符串、factKey、expectation=accepted或quota_refused | 核验接受或硬限拒绝；执行器不追加业务副作用 |
| c3.gauge | 授权资源metric | value字符串、observedAt | 核对applied/较新水位；拒绝旧观测错误覆盖 |
| atlas.chat | 授权taskProfile | prompt、limit(1–1024)、stream布尔 | 真实JSON/SSE调用，验证终止并记录实际模型 |
| atlas.model | 授权modelCode | 同上 | 指定模型调用，独立探针定义与预算 |
| atlas.data | 授权modelCode且operation固定 | embed: texts；rerank: query/candidates；parse: task/pages | 调用现有A1/A2/A3客户端校验响应 |
| runos.execution | 授权capability/operation/version | arguments对象 | 实际invoke，保留executed/distributed及交付摘要 |

样本不接受endpoint、产品/客户身份、凭据或任意模型选择。parse验收只接收小型base64样本，不开放任意imageRef URL；当前工作台4096字符上限限制图像尺寸，完整大文件上传需要独立受控宿主资源流程，不能据此声称文档解析产品体验完备。

Runos执行前增加resolve并核对operation；executed成功后调用reportOutcome并要求acknowledged，否则记录unknown并保留task。分发成功不表示技能业务执行完成，distributed不自动报告业务success。真实外部效果仍需权威对账。c3.ack需产品业务落库与平台事件联调，不由通用executor模拟。

## 持久结果

PG ProbeStore新增可选latest，按partition/scope/generation/definition/subject/完整context隔离取最近回执；coordinator再次校验定义版本、主体与权限。report对写入/计费检查读取latest，不重新执行。缺少latest实现返回unknown，不回退为“未执行”。仅最新结果，不是完整历史分页。

原请求查询返回requestId；404不等于请求未执行。binding.reconcile可提供权威只读恢复，禁止重跑原动作。当前recover查询既有状态，主动reconcile仍走协调器现有reconcile入口。不得将scope改变后的旧结果搬到新scope。

## 产品采用

`examples/vxtpl-integration/acceptance-binding.ts`提供包级公开API装配样例，不引用跨仓源码。不自动改变vxtpl依赖、删除旧实现或应用DDL。正式可消费包受现有人审/发布门禁约束；目前PL04只有装配准备，未完成产品迁移。

C1内置探针现要求独立customerIdentity绑定，缺失返回unknown；旧identity端口不能代替客户会话。已知缺口：页面旧c1.session名称仍需在下次用户内容修订中对齐；完整历史、前端原请求持久保存、工具回报异常恢复、独立ack事务、真实vault/模型目录/预算和vxtpl采用尚未闭环。


外部task/call固定为acceptance-<已持久ProbeReceipt.id>，由coordinator第四参数传给执行器；用户不能指定。恢复宿主根据原回执重建上游查询目标，不随机生成第二任务，不重新执行。该规则只表示关联可还原，具体上游查询仍由权威reconcile实现。


前端新增createDiagnosticRecoveryJournal，可选Storage实现只存原请求元数据；命令先写后发、写失败不执行。pendingRecovery按当前scope/generation列出待查记录，显式确认后删除；不存样本或响应、不自动重放。真实产品Storage选择与界面恢复呈现仍待装配，开发站未挂载。


自动化原则：只读项目统一自动预检；写/计费项目显式发起后自动完成可观测流程。report计量执行自动做同键回放并比对replayed/eventId，异常保留原键返回unknown。平台协议存在但Framework专用验证器未装配的项目保留标规划中；不因接口存在就显示已可验证。人工场景仅保留外部协调与异常条件，详情折叠。


恢复新增显式POST action=reconcile+id/requestId，服务通过原请求查持久回执并调用既有权威reconcile；GET recover不产生恢复写入。宿主缺权威reconcile时明确拒绝，不能自动run。客户端新增verification.reconcile，尚未挂载当前页面。


### 2026-12-10 17:25 目标稳定性补强（源码未验）

七个exercise定义revision=2。直接装配方使用prepareAcceptanceInput(binding,id,input,context,signal)返回target/sample/targetFingerprint供coordinator；parseAcceptanceSample仅做样本解析，不再足以直接传入具体executor。runtime已经统一装配。指纹覆盖target ID、selector、operation、version，不包括展示label；执行前重新读取当前授权目录并比较。旧revision回执保持历史，未知结果按原request恢复，不重新执行。原目标历史目录及权威查询仍由具体宿主提供，未运行验收。


### 最新：第八项执行器与只读补强

新增c3.ack（revision1），sample为expectation=ready，不接受浏览器workspace/seq/效果成功输入。binding.provisioningFact返回授权target对应已提交事实与revision；commercial的matchesWorkspace必须存在；ACK前后检查对应workspace和账本版本。现有七项保持revision2。C1换票标准探针复用CustomerProtocolRuntime.exchangeObo，Runos manifest探针revision2会完整enumerate。目标历史查询/真实宿主/原子账本仍未接；[本轮详细说明](fw13-platform-integration-progress.md)。


### 最新：目录和持久组合入口

优先createPostgresPlatformAcceptance或createCatalogPlatformAcceptanceRuntime。前者组合PG/预算/Origin及CSRF/逐项权限，migrationSql不执行。catalog.clients提供与opaque context匹配的transport以及独立customer C2/C3验收客户端；catalog.allow必须显式授权，目录可见不等于可执行。Atlas chat用endpointCode；data/model用明确模型，自定义taskProfile显式标注。Runos先stable摘要筛选再resolve精确版本，精确目标再次授权；只按精确版本授权的host须支持stable只读预筛选或additional精确登记。parse与ACK fixtures由additional提供。

Atlas chat/model/data revision3。新selectorKind参与指纹；未设置时保持原序列摘要。PG装配按请求创建actor捕获闭包，禁止跨用户global current。尝试计数不替费用授权。源码未验。


### 最新Atlas对话专项

chat/model revision4，可选样本scenario=tool-roundtrip|reasoning-continuation。必须提供execution.permitConversation原子保留整个两调用成本额度，包含原持久task/目标/每调用Token上限；现有attempt预算不替代。内置echo只处理固定字符串，reasoning保持opaque；JSON/SSE两调用有界且无重试，前后目标均复核。UI表单尚未暴露scenario，不能称用户可用；专用宿主成本接口未装。data保持revision3。OperationsHttpHost可提供sessionRevision覆盖同scope下会话/权限变化，缺失仅context复核。


### 本轮工作台与Runos规范链最终增量

describe(id,target)为FW内部同源只读接口，安全守卫+完整scope+目录求交+契约指纹，非平台新端点。options.canDescribe由服务端注册推导。工具UI常见Schema转DS字段并保留JSON模式；runos执行revision3固定精确version/call和契约摘要，Ajv编译/async失败关闭，输入/输出校验后才汇报；不明确供应方失败和失败汇报未确认保持unknown。compile依赖ajv精确8.20.0，与Runos一致；frozen offline ignore-scripts安装成功，未执行测试。

图片parse使用4页×1MiB PNG/JPEG/WebP，样本6MiB、服务/HTTP/专用probe8MiB，base64和签名/页号校验，文件名/文件内容不写probe回执。data revision4，chat/model4；其它定义仍默认64KiB输入。超大图/PDF/Office不属已完成功能。canReconcile现在来自coordinator明确元数据，之前读取隐藏函数的逻辑已修。


### 配发和旧outbox迁移入口

/platform公开createRegisteredProvisioningRuntime及createRegisteredCustomerDelivery。前者绑定宿主签名验证/事件归属/列表物化+共享inbox效果/ACK内核；后者保留opaque namespace，host.usage按持久事实绑定workspace/end-user、stable通道和transport，复用commercial.report并pin expectedContext。flushUsageOutbox已接受最小namespace/report接口，避免重新实现存储。旧receiver/delivery入口deprecated且旧消费者未改，不声明兼容区已清空。


### PFN02＋PFN06统一装配

新增/integration createRegisteredPlatformAcceptance，按check选择可信host/vault绑定，实例化registered HTTP、商业/权益/员工/provider/Atlas/Runos客户端，并组装live catalog、PG回执/预算、安全HTTP。员工authority与独立验收context分别核对，scope/成本策略变化必须更新authority stamp。公开包消费者及身份机制迁移见[fw17](fw17-identity-and-consumer-assembly.md)。本段仅源码进展，未验运行。


### B段当前执行器契约

Atlas chat/model/data revision5，Runos revision4，所有计费验证均要求permitExecution绑定固定target/task/inputFingerprint/调用数/Token上限；缺失明确未配置失败。permitConversation仅进一步收紧，不能替代。Atlas目标带合同摘要并调用后复核；Skill无package完整性元数据保持unknown。provider及PG治理同一consumer装配见[fw22](fw22-intelligent-governance.md)。前文revision3/4为历史；未运行验证。
