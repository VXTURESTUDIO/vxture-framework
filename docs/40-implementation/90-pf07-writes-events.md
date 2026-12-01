# PF07 写操作与事件

## 范围和归属

本批实现客户配发签名/持久化 inbox/对账/ACK、已发生用量的 report outbox，以及员工产品人员目录的 grant/revoke/transfer 与有序事件。源码依据为87号锁定，平台7cd31f6。它们是嵌入产品的库，不是中心服务；没有运行后台定时器、读取环境变量、内置产品凭证或自动开放内部任务路由。

DS 本批无新增视觉组件；前端新增纯协议客户端，不创建管理页面、确认弹窗或自造按钮。实际产品界面迁移仍归 PF08，既有 DS 外壳/门禁回归必须继续通过；功能浏览器夹具的原生按钮仅作协议测试，不是交付设计稿。

本批不提供平台治理 configure/recover、task grant、付费能力执行、gauge 上报或自动 reserve。原计划中的付费调用失败禁止自动创建新调用，这条边界由本批“没有 dispatch/reserve 能力、未知写结果不自动重试”执行；完整付费业务流程不能宣称已交付。

## 员工写入

客户 createCustomerApp 不拥有员工写能力。createWorkforceApp 只有配置 writes.verifyStepUp 和 writes.audit 后才能写，未配置失败关闭；Owner 角色仍不能替代产品 policy。必需本地权限：members.grant/revoke/transfer，resource 为目标 opr subject；事件为 members.events、resource=null。

顺序：严格命令/版本/幂等键校验 → 同源 POST → 中央会话与实时产品关联 → 产品 policy/既有权限审计 → Owner/版本核对 → 产品服务端 step-up → 持久化 attempt 审计 → 再核对会话与关联/权限/版本 → 固定 Accounts mutate → 验证提交响应 → 本地会话核对及结果审计 → 最小提交收据。

产品的 verifyStepUp 接收已验主体、session ID、动作、目标和版本，必须核验近期认证或 MFA 等实际服务端证据。浏览器布尔值不是证据。现行平台未确认统一 step-up 交换 API，因此没有虚构端点；产品不能用恒 true 实现替代生产验证。夹具恒定结果只用于离线正反场景。

命令来自 `/mutations` 的 StaffCommand 联合：grant(subject,role,reason)、revoke(subject,reason)、transfer(subject,previous_owner_role,reason)。reason trim1..500，无控制字符；不允许治理命令、额外字段、客户身份。If-Match 必须是带双引号的非负有界 bigint 字符串；Idempotency-Key 为1..128无空格 printable ASCII，产品持有同一意图的稳定键。

默认路由 POST `/api/operations/members/mutate` 只接 `{command}`，身份/产品/token 全由服务端取得。GET `/api/operations/members/events?after=0&limit=100` 只返回一页事件，不赋权、不缓存人员权限。产品可直接调用 app.mutateStaff / app.staffEvents 并自行挂载路由。新路由拒绝重复查询参数、非 JSON、超过8KiB请求、非同源及错误平面。

Accounts 层继续负责产品绑定、当前员工、最后Owner保护、人员更改、revision递增、事件、幂等记录和成功审计的数据库原子事务。库不重新实现这套平台业务决策。中央同键异载荷409，过期版本412，缺前置428保持明确错误；前端不自动重新读取版本并重提。

发送后断网、5xx、损坏成功响应、响应scope异常或提交后审计失败均为 unknown_outcome。客户端不重试、不生成新键、不切service身份。先重新读取当前关联/目录/事件，由人确认；可以显式请求重放，但仍必须满足当前Owner、产品policy、step-up和版本，不能借旧收据重获权限。自我移交后仅返回最小提交收据，不返回可作为权限使用的旧名单；下一次写必须重新准入。

成功公共DTO只含schema/plane/scopeKey/status/revision/idempotencyKey。结果审计记录哈希operationId、主体/目标/动作/版本/结果，不含token、原始请求正文或原因文本。产品必须持久化审计；本地提交后审计失败不能当作平台回滚。

`createStaffMutationClient` 在 `/client`：产品用已验证会话scopeKey调用enter，匿名clear、卸载dispose。并发提交busy拒绝，范围切换取消并拒绝晚到响应；已发送的取消仍为未知。8秒超时、有界响应；429只展示退避值，不自动重发。事件严格递增、无重复eventId、nextCursor必须等于最后revision；产品显式请求下一页并据此失效缓存，再向权限API核验。

## 客户内部上报

createCustomerDeliveryClient 需要产品独立issuer/client、platformBaseUrl、productCode、environment/deploymentId与authorization端口。内部重新获取并验签服务票：provisioning:read 没有workspace/subject/org/tenant；ACK/report则是工作空间绑定tool:vxture service票。核对aud/act/mode/scope/workspace/expiry，绝不借OBO、另一产品或旧共享口令重试。不缓存service票，不因工厂相同配置而共享进程状态。

平台客户写接口和员工人员目录没有环境字段，影响产品正式数据。当前仅stable开放这些写操作；beta返回拒绝，不把本地隔离namespace当作平台隔离。客户配发read可只读检查；beta不apply/ACK生命周期。客户订阅和grant失效通知可失效本地beta缓存，不产生平台写入。需平台提供明确环境契约后另行扩展。

计量fact为workspaceId、metric、正整数字符串amount（最大signed bigint）、稳定idempotencyKey及可选裸UUID endUserId。仅支持已发生事实 report，不支持 reserve。产品以业务事务写入自己的 UsageOutbox；Redis适配器提供同产品namespace×workspace×key去重和异载荷冲突，确认时比较完整fact，不按裸key批量清除。

flushUsageOutbox有界逐项读取：上报 → 校验event_id/gated/replayed收据 → 缓存失效 → compare确认。丢失收据、缓存失效失败或确认失败保留原fact，下次任务使用同一键显式重投，不创建新的消费意图。gated=true仍表示事实已记录，不误当作reserve拒绝。产品拥有任务调度和内网任务鉴权，框架不挂浏览器flush路由。

## 配发与恢复

createProvisioningReceiver仅处理四个已确认类型：tenant.provisioned/deprovisioned、subscription_changed、grant.invalidated。最多1MiB原始字节，8秒有界读取；HMAC-SHA256严格校验timestamp+原始字节，±300秒、重复timestamp拒绝、有界签名列表、支持轮换secret和constant-time比较。严格UTF-8解码，delivery/event头必须与签名正文一致，拒绝错误产品/tenant/workspace/版本。订阅与grant通知无seq，不能默认为0混入生命周期。

Redis inbox原子保存载荷fingerprint、不可变tenant anchor、单调seq和pending effect。同ID不同载荷冲突；同版本相反状态冲突；旧版本不倒退。大序号以十进制字符串保存/比较，避免Lua双精度改写。投递入库后才处理副作用，lease按owner比较完成和释放。无TTL的事实保留，产品自行按审计/幂等保留期归档，禁止无条件清空记录。

effects.apply接收事件与稳定effectKey。产品必须在自己的事务内完成seq/tenant围栏、effectKey去重和本地初始化；外部调用写入产品事务outbox。框架不能跨Redis与产品数据库回滚。处理lease超时/崩溃可能重复回调，因此产品的幂等事务是生产必需条件，不能拿异步回调当“恰好一次”。实现队列不依赖框架内存锁。

执行顺序：当前seq检查 → 产品事务副作用 → 本地缓存失效 → 对当前provisioned版本ACK → owner比对完成队列。任一步失败保留pending；新deprovision使旧ready任务失效。handle可确认已持久化投递；产品必须安排drain周期恢复，不以webhook200证明所有业务已就绪。reconcile使用独立read票，有界分页/循环检测，按单调版本逐项补齐，pending跳过；它不是平台一致性全量快照，不能据缺项删除本地空间。

**平台已知边界：** ACK当前只核对产品/工作空间，detail.seq为证据，不原子约束版本。框架在发送前检查当前版本，但不能排除发送过程中平台撤销；不宣称消除了该竞态。平台必须先升级ACK版本契约，产品再升级消费者。该问题不通过产品自报ready或本地锁伪造解决。

## 持久性与验证

Redis适配器仅保存协议记录，产品业务原子事务仍由产品端口实现。生产需产品配置Redis持久化、备份与no-eviction，或实现事务数据库端口；测试Redis无持久化仅验证Lua原子性与跨实例行为，不代表生产持久性已部署。示例不内置内存生产fallback。

运行pnpm check、pnpm test、pnpm audit --audit-level high、pnpm test:pf07:integration、pnpm test:packed、packed集成和pnpm test:pf07:browser。六项源码安全变异和八项证据篡改必须失败。PF03–PF06与既有设计/browser/Next/包边界全量CI保留。证据output/pf07含source/packed集成、浏览器报告及截图，精确对应input/build摘要。

真实平台写入、实际step-up提供方、生产数据持久性、真实产品事务与部署未验；本批不代替PF08迁移与PF09发布。包保持private0.0.0/planned，PR人工review、不自动合并发布。
