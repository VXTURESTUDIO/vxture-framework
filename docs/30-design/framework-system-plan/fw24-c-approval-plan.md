# C阶段 · 已批准任务清单

日期：2026-12-10。状态：**用户已批准执行C阶段；C01–C09源码交付，运行待验**。详细实施、动作链路、冻结与剩余项见[fw25交付报告](fw25-c-source-delivery.md)。以下保留审批时的范围与完成要求；批准不代表恢复测试、构建、浏览器、CI或真实调用。

本阶段属于PL-FINAL的PFN07/PFN08与PFN01回填，不新增主批次。A、B当前均为源码交付、运行待验，不能把它们当作已通过的依赖。本阶段交付目标是：逐个用户动作与现有接口连通、异步状态可解释、源代码/兼容入口/台账一致，并形成可用于后续统一验收的冻结清单。

## 审批基线：此前已发生的改动

21:38自动续建已经修改acceptance-runtime.ts和diagnostics.ts：补report恢复入口、相同scope重复enter去重、旧epoch错误转stale、确认/取消前置校验。均未运行验证，记录见fw23；此次审批不把这些改动抹去或重复记为新增成果。后续将它们纳入C阶段统一复核，必要时修正。没有回滚现有用户状态。

## 任务清单

所有C01–C09审批时初始均为待审批；当前逐项交付状态已归集fw25。以下完成要求是源码交付要求，运行通过仍归PFN09。

| 编号 | 任务及主要文件 | 具体范围 | 源码交付/完成要求 |
| --- | --- | --- | --- |
| C01 | 全动作链路台账；OperationsDiagnosticsPage.tsx、IntegrationAcceptance.tsx、CapabilityVerificationWorkspace.tsx及server/integration | 列出刷新/自动预检、单项预检、切域、进入验证、prepare/describe、确认执行、recover/reconcile和恢复记录确认；逐项追到公开adapter、同源HTTP、服务、执行器/存储 | 一行一个动作：check ID、是否只读/写入/计费、授权条件、请求/响应、状态变化、回执/恢复、未接入行为。没有只画UI或只声明回调的通过项 |
| C02 | 会话、范围与异步生命周期；client/acceptance-runtime.ts、diagnostics.ts及页面effects | 核对同scope重复进入、不同用户同scope、generation变化、切域/卸载、取消/超时和迟到成功/失败；检查组件真实消费的是新adapter | 旧请求不得写入新用户/新范围结果；重复进入不误取消正常工作；只取消等待不宣称服务器命令已回滚；所有controller/subscription清理路径明确 |
| C03 | 命令提交与确认；CapabilityVerificationWorkspace.tsx、VerificationSampleFields.tsx、verification service/HTTP | 确认对话框、重复点击、pending锁、已取消请求、requestId/输入快照、prepare后目标变化；覆盖C3及Atlas/Runos八类执行项 | 一次用户意图只有一个原requestId；重复确认不生成新业务动作；字段/图片/Schema与服务器同一输入契约；授权/预算/目标无效时不派发。不得自动重发计费或写命令 |
| C04 | 持久恢复与结果合并；diagnostic-recovery.ts、retainDiagnosticObservation、页面恢复轮询、report/verification | 分清report与verification通道；页面重载、journal不可读/不可写/删失败、六次有界观察、手动原请求查询、reconcile、404与旧revision | 查无不授予重跑权限；未知不能被本地未检查覆盖；终态不被旧响应回退；只有正确原请求得到终态或显式处理后才清恢复元数据；恢复不可用时给受控结论，不静默放开执行 |
| C05 | 结论、错误及常驻侧栏一致性；diagnostic-parsers.ts、OperationsDiagnosticsPage.tsx、CapabilityVerificationWorkspace.tsx | 区分未接入、未检查、运行中、失败、未知、规划中；核对预检/费用授权/执行/持久化/恢复各环节如何映射为用户结论 | 正文解释具体失败阶段与可用下一步；不以裸协议码作唯一结论；主内容与侧栏采用同一scope/check/request来源；Skill分发不显示业务执行完成；receipt_pending不显示已通过 |
| C06 | 开发站及消费者接线边界；developer-site诊断route、acceptance-server/browser、product-server、persistent-product-server | 确认展示站真实绑定/未绑定状态；模拟宿主与正式适配入口、bootstrap、CSRF、停止/销毁、auditDrain说明；核对所有公开入口实际被消费 | 未绑定展示保持明确未接入；本阶段不启动或替换当前展示服务、不注入模拟成功结果。examples只消费公开包；源码装配和packed证据分开；缺正式绑定有明确端口责任 |
| C07 | A/B跨域源码一致性复核；server identity/platform/integration/operations | 复核新permitExecution/执行器revision、Atlas合同摘要、Runos完整性、provider再次认证、PG治理authority和A段缓存/租约/事务的实际连接；修复阻断现有动作的仓内缺项 | 当前API/ports/消费方/文档一致；新费用门禁不能漏传或用attempt预算替代；旧回执不按新定义重跑；发现仓内缺项回到对应PFN，外部缺口明确保留，不用规划文字抵消源码缺失 |
| C08 | 兼容路径与文档清理；exports、示例、fw15–fw23、主HTML台账 | 核对deprecated调用方、重复协议/失效引用/过期状态；检查源码/配置ASCII规范及资源/DS责任边界 | 新路径不消费旧身份构造器；公共兼容API有保留理由和替代入口，不能直接删除不明外部调用方；当前状态唯一、历史过程明确标注，不再同时显示“已交付”和“尚未编写” |
| C09 | 源码冻结与D阶段交接；fw06-source-checkpoint.json、fw11验收矩阵、HTML | 冻结公开API/源文件清单、逐项完成状态、源码SHA256、待运行场景、上游/宿主/实际产品采用缺口和四主批次状态 | 一份C阶段交付报告能判断PFN01–08是否还有仓内实现余项。未满足时列出具体未完项，不强行标源码收口；PFN09/10保持待验/未关闭，无借用旧SHA证据 |

## 顺序与阶段检查点

1. C01先冻结动作目录，避免只修局部异步而遗漏页面入口。
2. C02–C04完成会话/提交/恢复主链，检查点交付“动作→原请求→回执”的源码矩阵。
3. C05–C07统一结论、消费者接线与跨域接口；只修现有链路所需缺项，不新增业务板块或视觉重构。
4. C08–C09清理当前状态并冻结交付；源码未闭项不得通过改台账消失。

默认批准后的实施方式为C01–C09顺序持续推进，同一审批范围内不逐项再次等待确认。若发现必须新增平台契约、修改参考产品、改变已定稿视觉或恢复验证的事项，仅记录为范围外需求，继续其他可做项，不擅自扩大范围。

## 明确保留的边界

- 保持当前页面布局、DS视觉、尺寸、颜色、组件样式和本机人工检查状态。本阶段可修已有交互状态、按钮可用性和结论说明；不启动新的页面视觉设计。
- 不运行测试、类型检查、构建、PG/Redis夹具、浏览器、CI或真实平台探测；可编写待验场景说明，不能把源审命名为测试通过。
- 不启动离线协议服务、不执行DDL/bootstrap、不将模拟adapter注入现有展示站，不发布、不部署、不改vxtpl/Karda/Atlas/Runos/平台仓。
- Framework不保存密钥或具体产品注册身份；必要的宿主授权/业务事实仍由可信绑定提供，不做默认true兜底。
- UP01–UP05、真实成本主体/平台注册绑定、实际产品迁移与正式发布分别列账，不把它们与仓内源码交付混合。

## 验收与关闭口径

审批通过后只授权源码实施和静态审阅。C01–C09交付齐备且A/B相关仓内缺项解决，才可报告“PFN01–08源码收口、运行待验”；否则只报告完成的具体任务和未闭项。PFN09统一运行验收与PFN10最终交付满足之前，PL-FINAL不能关闭。

四主批次AF03、AF06、PF08、PF09继续开放。当前唯一主动清单仍为PL-FINAL；C审批不会自动授权产品迁移、人审合并或发布。批准后实施调度已恢复；测试暂停没有解除。C源码交付后，后续调度不得越过D阶段的运行授权边界。

**审批结果：用户“批准执行C阶段”；实施范围为以上C01–C09及明确边界。**

关联：[PL-FINAL任务表](fw15-platform-integration-final-batch.md) · [此前C阶段改动](fw23-client-closure.md) · [B段交付矩阵](fw22-intelligent-governance.md) · [当前执行安排](fw18-next-execution-plan.md) · [HTML台账](index.html#tracking)。
