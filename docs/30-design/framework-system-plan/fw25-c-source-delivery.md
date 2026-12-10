# C阶段 · 动作链路与源码交付

日期：2026-12-10。用户已批准C01–C09。本阶段完成源码实施与静态审阅，运行待验；不把源码阅读称为测试通过。PL-FINAL仍开放，PFN09暂停、PFN10未关闭，AF03/AF06/PF08/PF09四主批次不变。

## C01–C09交付状态

| 项目 | 状态 | 实际交付与限制 |
| --- | --- | --- |
| C01 动作台账 | 源码交付 | 下方逐动作、逐check映射到公开adapter、HTTP、服务、执行器及存储；请求路由不是平台直连 |
| C02 异步生命周期 | 源码交付 | acceptance-runtime相同principal/scope/generation重复enter幂等；用户或范围改变使旧adapter失效，成功与异常均检查epoch；页面清理controller/timer，不把取消等待说成服务器回滚 |
| C03 确认与防重 | 源码交付 | 两页面同步pending锁；确认捕获context/target/sample/targetInfo，改变后不提交；输入先复制和校验再写journal；原requestId贯穿持久回执；服务器再次读取授权目录及合同目标 |
| C04 恢复与合并 | 源码交付 | report恢复通道接入页面，原请求最多六次自动只读查询；verification按scope/check/request计数，状态变化不重置；恢复列表未处理或存储失败阻止新执行；终态合并、旧记录选择和404不重跑 |
| C05 结论与侧栏 | 源码交付 | diagnosticExplanation共用中文阶段说明，覆盖费用授权、输入、身份、持久化、Schema、Skill与原请求；接入详情及常驻侧栏使用同一说明；协议码保留在原证据，不作为唯一结论 |
| C06 消费装配 | 源码交付 | 展示站保持明确未绑定；产品根通过公开包组合请求级服务；持久根补治理DDL文本、受信任scheduler的auditDrain及停止等待；无自动DDL、默认管理员或模拟成功注入 |
| C07 A/B接口一致性 | 源码审阅及必要修正 | 核对费用门禁转发、Atlas/Runos revision与合同、provider读前后权限、C2分区及C3租约/事务、PG治理authority；报告POST限制只读，写入/计费必须走验证输入链；C1会话文案修为客户域 |
| C08 兼容与文档 | 源码交付 | 新根不引用旧身份构造器，旧API保留同核兼容；移除离线宿主重复治理DDL组合；本报告成为C当前交付，fw23保留历史，不继续显示等待批准 |
| C09 冻结与交接 | 源码交付 | fw06-source-checkpoint.json冻结Framework逐文件SHA256及公开入口；fw11补待运行矩阵；HTML同步。摘要对应未提交源码，不冒充提交SHA、CI或产物 |

上述交付足以形成PFN01–08的当前源码收口候选。是否运行正确、packed可消费及真实平台兼容，仍须D阶段取得证据；发现问题应回填所属PFN，不修改“已测试”标记来消除问题。

## 动作到接口

共同链路：OperationsDiagnosticsPage / CapabilityVerificationWorkspace → createAcceptanceBrowserRuntime.adapter → createOperationsDiagnosticsClient → 产品同源固定路由 → bindAcceptanceServer → createRegisteredPlatformAcceptance → report / verification / probe coordinator → 固定平台客户端与PG持久回执。浏览器不提交产品注册、密钥、成本主体或平台地址。

下表路径沿用公开消费者的 `/api/operations/integration/report` 和 `/api/operations/integration/verification`；产品可配置自己的同源路径，不能由浏览器选择上游URL。

| 用户动作 | adapter / 同源HTTP | 服务与状态 | 授权、恢复与未绑定行为 |
| --- | --- | --- | --- |
| 进入 / 自动预检 / 刷新状态 | read → GET report | report.read依目录执行只读探针；写/计费项只读取latest回执 | 员工实时authority前后核对；C2/C3使用独立客户验收绑定；缺定义为规划中，缺绑定为未接入，不自动写入或计费 |
| 单项重新核验 | run(id,requestId,true) → POST report | report.run → coordinator.run → reserve/CAS/原requestId回执 | 仅effect=read；服务端同样拒绝写/计费ID；pending同步锁；丢响应保留unknown并查询原请求 |
| 切域 / 切验证项目 | navigate / onSelect | 选择既有页面，不发命令；check/scope切换清理输入与等待 | busy时限制导航；卸载取消等待；旧adapter的成功/异常不得写入新用户 |
| 进入验证工作区 | 固定workbench与check参数 | 八项执行检查复用同一workspace，未显式确认不执行 | 目标参数只是页面选择，不能授予执行权限 |
| 读取验收范围 | verification.prepare → GET verification?id | verification.prepare → live catalog / trusted presentation | workforce scope/generation匹配；目标由平台目录与宿主allow求交，不接受手工服务地址 |
| 读取工具规范 | verification.describe → GET verification?id&target | catalog.describe → 精确Runos版本与合同摘要 → inputSchema | 规范读取失败不派发；target含合同/版本身份，后续变化由服务器拒绝 |
| 编辑样本 / 图片读取 | VerificationSampleFields → sample字符串 | DS字段与本地结构化样本；uploadEpoch丢弃迟到文件读取 | 无平台请求；Atlas图片限制与服务端输入检查分别保留；PDF/Office/大文件仍为UP04 |
| 请求执行 / 确认执行 | verification.run → POST verification | 原requestId、冻结输入、scope/generation → verification.run → prepareAcceptanceInput → coordinator | 显式确认、当前授权、次数预算、paid permitExecution分别执行；未知结果不能新建意图重跑 |
| 自动观察原请求 | report.recover / verification.recover → GET对应路径?id&requestId | findRequest读取PG原回执，不调用execute | 每个原请求一轮最多六次；report显式刷新可启动下一轮只读观察；verification可手动查询；404保留未知与journal |
| 手动查询原请求 | verification.recover | 同上；选旧journal记录只影响当前侧栏观察，不覆盖更新请求终态 | 原check/request匹配；不把当前检查的其他请求误作原回执 |
| 平台原请求对账 | verification.reconcile → POST action=reconcile | 原回执 → definition.reconcile → CAS结果 | 仅canReconcile时提供；不是重发原命令；缺上游查询返回受控未知，UP01–03继续保留 |
| 确认已读回执 | acknowledgeRecovery → 本地journal.complete | verification显式确认已知终态；report收到匹配终态后自动确认元数据 | 只删该用户、范围、check、request的恢复元数据，不删服务端证据；失败继续阻止新请求 |
| 退出 / 换用户 / 销毁 | runtime.clear / enter / dispose | epoch失效、abort；按opaque principal分区保存恢复记录 | 不清其他用户记录；忘记当前元数据是宿主显式选择，不代表业务回滚 |

## 检查到执行器

| check ID | 平台或宿主机制 | 执行性质与持久性 |
| --- | --- | --- |
| c1.registration | framework.configuration → 可信注册就绪投影 | 只读，不返回密钥或网络拓扑 |
| c1.session | framework.c1.identity → 独立customerIdentity | 客户会话及中央撤销；员工域在workforce单列 |
| c1.exchange | framework.c1.exchange → customerExchange → 共享OIDC换票 | 只读核验短期票归因，票据不进入浏览器或证据 |
| workforce.access | framework.workforce.eligibility → workforce.access | 实时产品运营资格，不替代本地动作授权 |
| workforce.members | framework.workforce.members → workforce.members完整分页 | 同revision目录；不以残缺列表执行本地成员删除 |
| c2.entitlements | framework.c2.entitlements → entitlement client | 独立客户绑定；共享workspace缓存分区与失效围栏 |
| c3.provisioning | framework.c3.provisioning → scanProvisioning | 只读目录、stable生命周期与序列 |
| c3.ack | executor revision 1 → committed provisioningFact → commercial.ack | 写入；效果提交、租约与失效后才ACK；PG原请求回执 |
| c3.report | executor revision 2 → commercial report / replay comparison | 写入；同业务事实原幂等键；PG回执；业务outbox与事实同事务 |
| c3.reserve | executor revision 2 → commercial reserve | 写入；核对拒绝、consumed及业务不执行；未知不自动重放 |
| c3.gauge | executor revision 2 → commercial gauge | 写入；核对采集时间和applied水位；PG回执 |
| atlas.catalog | framework.atlas.catalog → contract / models / routes | 只读；合同指纹与目录，不发生成请求 |
| atlas.chat / atlas.model | executor revision 5 → JSON/SSE / 对话续接 | 计费；首次前完整一或两次成本授权，调用后复核目标及合同；PG回执 |
| atlas.data | executor revision 5 → embed / parse / rerank | 计费；相同费用门禁、输入边界与结果归因；PG回执 |
| runos.manifest | framework.runos.manifest revision 2 → manifest / enumerate | 只读；完整目录及协议，resolve不等于业务执行 |
| runos.execution | executor revision 4 → resolve / invoke / report_outcome | 计费；精确版本、输入输出Schema、task/call绑定；Skill缺摘要为完整性未知 |
| provider.visibility | framework.provider.visibility → provider.resolve | 资产提供者只读检查；真实资源reader在读前后重验JWT/visibility/revision，失效整份丢弃 |
| configuration.read / permissions.read / audit.read | /operations治理服务及PG配置/角色/审计 | 产品内部治理，仍留在本身板块；不伪装成平台公共接入验收；各host按当前authority装配 |

## 实际修复的边界问题

1. React busy状态尚未提交时的快速重复点击：以同步controller引用锁住，不只依赖渲染状态。
2. 旧unknown/running回包覆盖同request终态：retainDiagnosticObservation统一合并；新只读快照不能掩盖尚未确认的本地意图。
3. 验证轮询随running/unknown变化重置次数：按原请求保存预算，状态变化不重置；重载后的恢复是新的有限观察周期。
4. 确认弹层打开后使用了变化的输入：保存并比较确认快照，变化后要求重新确认；新执行清理旧恢复选择。
5. 更早的恢复记录无法查看：侧栏单独保留当前选中原请求的观测，最新检查结论仍按原合并规则保留。
6. 写journal前尚未检查输入或取消：先校验和复制命令，取消/无确认不记意图；journal写失败明确为尚未派发，阻止继续执行。CSRF等待期间取消/失败且尚未调用transport时返回not_dispatched，只清理该条确定未派发的元数据；已经调用transport的失败仍为unknown，不按此规则清除。
7. 报告根POST可能接收写/计费项：服务端现在只接收只读项，真实执行必须使用完整验证输入契约。
8. 持久消费者缺治理DDL和审计worker：migrationSql按是否启用governance补齐；workers.auditDrain仅供受信任宿主scheduler，并纳入close等待。离线host重复DDL组合已移除。

## 公开入口、兼容与宿主责任

- 前端 `/client`：createAcceptanceBrowserRuntime、createOperationsDiagnosticsClient、createDiagnosticRecoveryJournal；`/contracts`：诊断DTO、解析、currentDiagnosticObservations、retainDiagnosticObservation及diagnosticExplanation；`/pages`保留既有DS页面组件。
- 服务端根：createRegisteredPlaneApp；`/platform`：createRegisteredCustomerAccess、createCustomerLifecycle和固定协议客户端；`/integration`：createRegisteredPlatformAcceptance、PG回执/预算、报告/验证HTTP；`/operations`：createPostgresProductGovernance及治理存储/审计drain。
- createCustomerApp / createWorkforceApp / createOidcClient等历史API继续同核兼容。替代与保留原因见fw21；旧src/planes.ts及acceptance-binding.ts不进入新消费者根。未获授权，不删除未知外部调用方。
- host提供可信session/registration/vault、CSRF、PG/Redis、成本授权、业务事实事务、scheduler及产品配置/本地权限策略。FW实现协议，不持有产品注册配置。缺permitExecution时计费执行失败关闭；次数预算不是成本授权。
- developer-site诊断route依旧只有本地未绑定只读投影；完整offline host不是当前展示服务，不冒充真实平台，也不代表vxtpl已经采用。

## D阶段交接与未完成项

本次实际仅阅读/编辑源码与文档、生成SHA256及同步静态文档。没有测试、typecheck、build、PG/Redis、浏览器、CI、平台探测、DDL/bootstrap、发布或部署；没有新的提交SHA、CI run或打包产物可作运行证据。冻结基线为fw06-source-checkpoint.json所列逐文件摘要。

PFN09仍待用户恢复统一验证：重点覆盖同用户重复enter、跨用户同scope、迟到成功/异常、确认后输入/Schema变化、同tick双击、六次轮询、journal读写删除失败、多个恢复记录、404、已知终态与旧回包、取消前后派发、费用缺绑定、治理DDL/审计drain关闭及真实公开包consumer。详见fw11。

UP01 Runos原任务查询、UP02 Atlas原请求查询、UP03 C3原事实查询、UP04受控大文件、UP05不同平台版本契约组合继续外部列账。不借管理审计接口代替运行态查询，不对unknown自动重跑。真实成本主体、平台注册与供应服务绑定、vxtpl/Karda迁移、人工review及正式发布均未完成。

下一阶段为D统一验证及PFN10最终交付；测试暂停仍有效，不能自动开始运行。四主批次仍为4个，本次源码交付不扣减。

关联：[批准的C任务边界](fw24-c-approval-plan.md) · [PL-FINAL唯一清单](fw15-platform-integration-final-batch.md) · [A段交付](fw21-a-source-delivery.md) · [B段交付](fw22-intelligent-governance.md) · [待验矩阵](fw11-validation-matrix.md) · [源码摘要](fw06-source-checkpoint.json) · [HTML进展](index.html#tracking)。
