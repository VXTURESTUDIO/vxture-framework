# AF02：AI 纯契约、状态机与双平面边界

用户批准 AF02。本批新增 `@vxturestudio/ai-framework` 的纯 `/contracts` 入口，private 0.0.0；无 UI、模型、网络、存储、工具实现或 server 包。不声明 AI 完整功能、真实授权、产品接入或 Figma 完成。平台端点/票据/授权继续遵循既有权威，本契约是产品内部展示与协调模型，不是新平台 API。

## 1. 包与调用边界

产品前端组合 App 外壳与 AI 领域内容，产品 BFF 将现有服务转换为契约；两框架不相互导入。AF02 包无第三方依赖、React/DS/App/Node/DOM 导入，Node/RSC/浏览器可求值。AI server 仍规划中；不要为满足“四包”目标创建空 server 或把权限判断放进前端。

`parse*` 验证的是对象形状，不证明数据来源或授权。产品 BFF 固定可信 product/deployment 身份，解析已验证会话、当前资源范围、平台 grant 和本地 policy；客户端 productId/scope/intent 只能用于一致性核对，不能选择凭证、actor 或授权范围。浏览器展示 fallback 不进入 BFF 权限决策。

## 2. 数据与限制

全部 DTO 使用 schemaVersion=1、显式联合类型和严格字段白名单，未知版本/类型/字段拒绝，不强转字符串/数字，不反射原始错误内容。对象复制并冻结；不调用输入的 getter。输入来自 JSON-compatible 对象；不把对抗性 JS Proxy 当安全沙箱。JSON body 字节/解码/超时限制由产品 transport 负责，本包限制投影大小。

| 对象 | 字段与约束 | 归属 |
| --- | --- | --- |
| AiScope | productId、deploymentId、plane、opaque key、generation | BFF 生成，浏览器只做比较与隔离 |
| Conversation | scope、id、revision、title、updatedAt | 产品持久化、授权分页；框架解析展示 |
| Message | id、revision、role、state、text | 不执行文本/HTML/模型指令；UI 后续安全呈现 |
| Artifact | id、revision、state、title、opaque reference | 不带下载 URL、密钥或任意可执行内容；产品鉴权解析 reference |
| Confirmation | id、operationId、version、intentId、expiresAt、summary、state | 服务端绑定实际工具意图，summary 仅供展示 |
| RunSnapshot | scope、conversation/run、revision、status、lastSeq/cursor、modelCompleted、cancellation、confirmation、messages/artifacts | 经过授权的状态对账结果，不由模型文本推断 |
| Draft | scope、conversation、version、text、context、status、intent | 浏览器受控草稿；持久化由产品决定 |

ID 为1–160个受限ASCII字符，标题256、确认摘要2048、单条文本32768个UTF-16 code units；投影最多128消息/64产物，消息总文本262144；近期重放窗口16事件。这些是有界协议安全上限，不是产品套餐/轮数/费用。产品可采用更小的业务限制，不在框架硬编码模型、500字或每分钟轮数。更改上限需契约 review。

customer/workforce 使用同一不透明范围形状，但 plane 必须不同。worker 的授权可能是产品、操作资源集或明确租户范围，不强制 workspace 字段；无 workspace 从来不代表无限范围。key 必须由服务端绑定到当前 actor/资源与权限版本；代际切换使用 generation，覆盖 A→B→A 的晚到响应。浏览器字段不取代服务端绑定。

## 3. 运行状态机

| 当前状态 | 允许的下一状态 |
| --- | --- |
| queued | running、cancelling、failed、cancelled、outcome-unknown |
| running | awaiting-confirmation、cancelling、succeeded、partial、failed、cancelled、outcome-unknown |
| awaiting-confirmation | running、cancelling、failed、cancelled、outcome-unknown |
| cancelling | cancelled、succeeded、partial、failed、outcome-unknown |
| succeeded / partial / failed / cancelled | 无，终态不可经事件复活 |
| outcome-unknown | 无自动事件转换，必须对账快照 |

`confirmation.required` 原子地进入 awaiting-confirmation；`confirmation.resolved` 回到 running 并保留明确结果。普通 `run.status` 不允许跳进 awaiting-confirmation 而缺确认内容。拒绝确认不自动断言整个运行失败，由服务端后续明确状态决定。

`model.completed` 仅设置模型阶段完成，不将运行改为 succeeded。工具、产物、复核、提交仍可能失败。取消受理后依然可能先完成真实任务，所以 cancelling→succeeded/partial 是显式允许的竞争结果；不得把点击取消直接当 cancelled。

Message 的 revision 单调增加、role 不变；complete/failed 不被流事件改回 streaming。Artifact 的 ready 不退回 draft，unavailable 只允许明确进入 processing 恢复；引用失效可标 unavailable。恢复不是盲目回放字符串，而是读取权威快照。

## 4. 有序事件与恢复屏障

事件包含 schemaVersion、完整 scope、conversationId/runId、eventId、seq、revision、cursor、occurredAt、type/payload。只支持 run.status、model.completed、message.upsert、artifact.upsert、confirmation.required/resolved、cancel.accepted；不存在“模型发一个 tool.execute 就能执行”的事件类型。

1. 事件必须匹配 product/deployment/plane/key/generation、conversation 与 run，否则 scope-mismatch 原样保留投影，不消费游标。
2. 新事件要求 seq=lastSeq+1、revision递增、cursor变化。时间戳是展示/确认判断信息，不代替排序。整个事件通过后才推进投影和游标，不支持部分更新。
3. 最近16事件中，同 seq/id 的完整规范化内容相同可幂等忽略；相同id/seq不同内容进入 recovery-required。更早的旧事件不能确认一致性，亦需对账，不无限保存内容。
4. 缺口、非法状态转换、投影超限或冲突一律停止追加、保留已验证投影。恢复屏障期间不接受“补来了一个事件就继续”的隐式推进。
5. 断开只改变 sync 状态，保留任务状态；重连先授权查询/游标对账。`recoverRun` 要求同范围同run、seq/revision不后退，相同版本内容不得变化；终态不复活。具体 SSE、WS、游标签名/期限、重放存储由 AF05 的产品端口适配，不在此发明平台 transport。

投影包含的 recent 仅用于最近事件一致性，不是审计日志或安全凭证。所有游标/意图都需产品服务端重新绑定 actor、范围和任务。新的 scope 使用新的投影，不能靠清空请求参数继续旧运行。

## 5. 确认、取消与未知结果

**确认**：确认数据由服务端固定 operation/version/intent/expiry。`createConfirmationCommand` 仅预览无副作用DTO；实际提交使用 `prepareConfirmation`，本地状态进入 submitting，禁止再次准备。服务端重新核验用户、scope、run revision、工具权限、业务版本、过期、必要step-up、幂等和审计后才执行；UI批准本身不授权。

确认过期按 now>=expiresAt 拒绝，now由宿主传入；本地时钟不是安全依据，服务端再次判断。相同确认id刷新需 version递增、新intent且operation不变。结果未知进入 recovery-required，不自动发 approve，也不换intent重试；恢复必须有匹配原intent的 resolved/not-committed/unknown 对账结果。unknown继续阻断。

**取消**：`requestCancellation` 返回命令与本地 requested 状态，不改变服务端 snapshot/revision。`cancel.accepted` 只有匹配请求才进入 cancelling；最终 cancelled/succeeded/partial/failed 由明确事件决定。请求超时用 cancellationOutcomeUnknown 阻断；恢复需要原intent的 accepted/not-accepted/unknown 收据，并与快照一致。关闭、收起、切路由或断开流都不调用取消。

**发送**：`prepareSubmission` 只从current上下文的draft/failed生成命令和submitting草稿。pending/unknown时不允许再次发送或修改原文本。收据必须同scope、intent、draftVersion；committed清空草稿，not-committed保留为failed，可由用户显式创建新意图；unknown保留并阻断。结果未知不意味着失败，也不能把一次普通GET未见任务当作明确not-committed证明。

服务端幂等记录须绑定产品部署、已验证scope/actor、命令类型/目标、intent与规范化payload指纹；相同intent不同内容拒绝。确认/取消/发送的状态收据是产品授权端口的责任，解析器不会验签或证明事务提交。生产事务、消息投递和计费语义等待 AF05/AF06；本批不宣称 exactly-once 执行。

## 6. 上下文与宿主生命周期

同scope草稿可显式恢复，换product/deployment/plane/key/generation立即得到空草稿。产品可保管每scope独立草稿，不能把全局草稿自动填给新账号。stale上下文禁止发送；更新上下文需要产品明确获取当前已验证范围，不提供“浏览器点一下就提升权限”的能力。

打开AI面板、恢复路由、显示历史、重新连接都是展示/读取，不自动提交文本、确认、付费或工具。App通用宿主负责主内容保持挂载、可用区域与焦点恢复；AI负责这些状态，产品接线。AF02没有新增 Header、面板或其他 DS 组件，因此没有新 Figma UI；AF01设计差异仍待 AF03。

## 7. 产品/BFF 适配端口义务（设计，不是 server 实现）

| 端口 | 必须执行 | 不得执行 |
| --- | --- | --- |
| scope/context | 已验证会话→不透明范围+generation；核验租户/员工资源策略 | 使用浏览器字段选择凭证或空workspace放行 |
| conversation/history | 按当前授权范围分页，返回纯实体 | 拉取其他产品或其他账号的全部历史 |
| submit/status | 验证命令、业务限额、稳定意图、提交收据；未知则查意图状态 | 超时改用新intent自动重发/重复计量 |
| subscribe/replay | 验证scope/run/cursor；流量限制，重放/缺口/终态一致 | 仅凭游标可访问；把模型结束当运行成功 |
| confirmation/tools | 验证operation绑定/版本/expiry/policy/step-up/audit及产品事务 | 执行模型自由文本、使用summary作真实工具参数 |
| cancel/reconcile | 绑定原意图，分别返回受理与最终结果 | 关闭连接即认为服务端终止 |
| artifact | 解析opaque reference前重验资源权限，安全预览/下载 | 将临时密钥或危险URL放进DTO |

模型供应商、工具实现、人设、知识库、业务编排、存储和计费仍归产品。平台已计量的Atlas等用量不能由此再上报一次。AF05可以实现这些通用协调机制，但具体平台协议缺口仍须核实权威后处理。

## 8. 可执行验收

25个专项测试覆盖上述状态与反例，全部迁至实际tarball消费者再次运行；独立离线安装无React/DS/App；TypeScript正负消费者、browser bundle与7个Chromium纯函数场景。六个真实源码变异必须被同一测试检出；八个证据篡改反例验证时效、场景/反例完整性与产物路径。其余PF/AF01/展示站全量CI继续执行。

release-policy仍只列已有App候选，AI contracts未纳入可发布流程；新增包private=true/0.0.0，根检查禁止依赖与非contracts导出。AI server未创建，App代码/DS/CSS/Figma/vxtpl产品都未改。最终按本批精确head CI和下载产物核验，不借AF01结果。
