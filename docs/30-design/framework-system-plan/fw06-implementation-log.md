# Framework接口持续建设日志

## D工程交付完成 · 2026-12-11

最终报告fw28：284源测试、23 React、13隔离存储、7包消费及8证据反例通过；CI48602886623/9a856c6及artifact16431533187已下载核验。FW223个文件、DS349个公开包文件与候选规范化内容一致，原checkout/index不变。最终文档与输入摘要脚本剔除未构建DS preview、统一CRLF/LF，仍须PR21当前head CI复核；不借旧提交给新脚本盖章。D仓内实现无未完成项，真实/采用/发布与四主批次分账。

## D最终候选收敛 · 2026-12-11

本地当前284源测试、23 React、13隔离PG/Redis场景通过；严格FW四包、DS三包和公开样例类型通过。新增真实SSE分片UTF8、done与[DONE]双终态、撤权终止、Runos RPC/digest拒绝、两轮reasoning不泄露；配置与角色的状态/版本/回执/审计回滚和提交均用PG实测。恢复删除失败及多原记录隔离已验。图片选择→本机样本→显式确认→同源POST→PG回执的浏览器链路通过（atlas_parse_completed，request b25f2162-fdd0-487d-b7d4-673b52918f8c，receipt 0d856f24-61c3-4054-987f-69f736b109bd），已读清理后journal=0。

最后发现跨1024断点时DS WorkbenchLayout分支改变导致表单卸载，已在DS保持同一主区子树；23项React及真实1868→390→1868浏览器确认草稿不丢，342px主区、文档宽不溢出。DS UI首次DTS耗时144秒后成功，单独声明重试也成功；不是构建失败，不影响4117/3060。

已用独立Git index冻结授权范围，不改变当前checkout/index/预览。Framework draft PR21、DS stacked draft PR166，当前FW候选9a856c6/DS6d8a828；当前精确head CI48602886623运行中。前次CI失败链明确保留：48583914731浅克隆缺历史AF01；48584656632子进程未走stage；48587013009旧搜索关闭断言未等待；48600941744/48601594218是验证脚本未去ANSI颜色，不是通过结果。修复后必须以最终候选CI及下载产物核验，不能借60ce320/48586202993的历史通过。

目前D06/07仍未关闭。最终证据脚本校验输入摘要/7 tarball哈希/消费者类型/运行结果/清理/时效，并有8个篡改拒绝；候选CI正在执行相同检查。正式DS消费、真实平台注册/成本、vxtpl迁移、人工review和发布仍不计入本批；四主批次不变。

## D执行进展 · 工程、隔离存储、公开包及浏览器

已完成首轮严格FW四包构建、DS三包隔离构建、仓库检查；源测试从首轮273项/2失败修复到273全过，新增provider与可信员工归因回归后275全过。实际回归：旧协议兼容桥未捕获refresh端口、OBO输入在异步后才快照，均已修复。报告聚合60秒、单项15秒；完整宿主验证表明原统一15秒不足。可信workforce HTTP允许宿主附加product_id且仍由客户端核对回显。

真实新建PG16/Redis7临时容器九项通过：schema幂等、probe并发/CAS/原请求恢复、outbox事务回滚及原事实冲突、效果事务租户围栏、预算授权漂移、C2 CAS、租约owner及过期不重获、治理并发审计drain、恢复worker不重跑终态。首轮Redis容器因只读权限未启动，已指定非root用户修复并保留失败。临时容器按准确名称清理，未访问产品数据。

七tarball干净npm安装通过，公开根、platform/integration/operations及前端API实测；无符号链接借用FW/DS、无workspace源运行导入；Node browser条件与浏览器打包server导入均拒绝。完整消费者实际完成独立客户/员工OIDC+PKCE、registered预检、签名webhook→PG效果/Redis→ACK、四C3及Atlas JSON/SSE/data、Runos执行与回执查询、缺CSRF拒绝。使用本机模拟协议服务与临时生成身份，不是真实平台注册或成本证据。

独立46123浏览器已看到真实DS外壳/右侧栏与输入；确认后POST、原请求观察、已读回执清理及执行后刷新恢复通过，取消确认无POST/journal。记录了一次刷新期间403，显式只读刷新可恢复，不能称全生命周期最终验收通过。1280px标题操作区挤成逐字排布和390px右dock压成main=0均为实测缺陷：前者在DS HeaderContent改为有最小基础宽度的flex换行，后者FW按1024断点切DS已有单列WorkbenchLayout，桌面停靠保持。正重打包复验，不重启4117/3060。

DS源头实际仅修Avatar可选tone、ShellAgentButton未用running解构及标题配方响应式；均在design-controls现有dirty工作树原位精确修改，无发布。七包中的FW peer版本仅在隔离候选临时转17.1.0并记transformations，正式17.0.0源码manifest不改；不能据此声称正式DS采用。

当前仍在D01–D05收敛，未完成所有故障场景/最终快照复验。D06最终CI及D07退出尚未完成；已有结果不可冒充最终源码证据。记录位于output/pl-final/d，页面截图output/playwright/fw-d-*；四主批次仍开放，PL-FINAL不关闭。

## D阶段已批准 · D01执行中

用户在D计划后明确“批准，执行”，恢复fw26限定的隔离验证。旧日志的“不运行”是历史约束，当前以本条和fw26批准范围为准；产品数据、真实平台计费、参考产品修改和发布仍未授权。自动续建prompt已同步批准范围。

已冻结290个输入文件，Node24.14.0/pnpm10.30.3；首轮仓库检查因旧两位编号限制拒绝101文档，依平台070只约束Markdown及域编号规则、保留已批准fwNN规划稳定链接后复验通过。首轮隔离类型构建失败，真实暴露新增接口严格可选参数、nullable合并和若干返回对象上下文类型缺失；正在修复。DS源导出已更新而旧dist不含新组件，改为在output/pl-final/d独立复制DS源码并构建，绝不覆盖参考源或当前预览。首次复制缺少.bin导致tsup不可用，失败记录保留，已修复隔离工具链接继续构建。

当前未达D01通过；D02–D07未完成。证据：output/pl-final/d/input/source-manifest.json、engineering/check-first.txt、check-second.txt、build-first.txt、stage-first.json及design-*-build.txt。所有失败保留，不把C源码交付当运行通过；四主批次不变。

## D阶段规划 · 待批准执行

用户要求规划D具体任务批次。已形成[fw26 D01–D07](fw26-d-validation-plan.md)，覆盖基线工程、安全契约、隔离PG/Redis持久故障、干净公开包消费者、独立浏览器闭环、同最终快照CI证据和交付判定。明确隔离DDL/bootstrap与产品数据边界、失败修复复验规则、UP01–05及四主批次。仅文档与静态HTML同步，未启动任何验证或服务；C源码冻结不变。

## 2026-12-10 · C01–C09已批准执行与源码交付

本轮遵照用户“批准执行C阶段”继续实施。当前报告为[fw25](fw25-c-source-delivery.md)，批准边界保留在fw24；此前21:38改动及暂停为历史，不重复计数。

实际完成：报告/验证同步pending锁；确认时冻结context/target/sample/输入规范引用；校验并复制输入后才写journal；恢复写失败明确尚未派发；报告恢复查询/终态确认，验证按原请求累计六次观察；多个旧恢复记录独立查看；终态合并与中文阶段说明；报告服务端只读分流；取消前的probe派发前置检查；C1客户会话文案；持久消费者治理DDL、scheduler auditDrain及close等待；移除离线宿主重复治理DDL。保留既有DS布局、样式和人工预览状态。

逐动作与check链路、公开API、兼容路径及A/B跨域复核记录在fw25。源码摘要更新fw06-source-checkpoint.json；HTML静态文档同步，不重启4117/3060。没有测试、typecheck、build、PG/Redis夹具、浏览器、CI、平台探测、DDL/bootstrap、发布或部署；无新增运行证据。

当前PFN01–08为源码收口候选、运行待验；PFN09用户恢复前继续暂停，PFN10未关闭。UP01–05、真实平台/成本绑定、产品采用、review和发布仍未完成；AF03/AF06/PF08/PF09四主批次不减计数。

以下保留历史过程。

用户于2026-12-10凌晨明确授权持续实施，不等待其在线；页面视觉与本机人工检查状态保留。**未恢复测试、类型检查、浏览器、构建、平台探针或CI**。不发布/部署，不改参考产品或数据库，不触碰密钥。当前源码均未验证，不宣称接口全集实现完成。

## 当前检查点与续跑指令

继续本文件未完成项。实际Framework工作区为D:/MyWebSite/vxture/vxture-framework；DS不再改视觉；vxtpl/Karda/Atlas/Runos/平台均只读。主批次AF03/AF06/PF08/PF09仍4。连续工作可由本聊天heartbeat续跑（automationId 15caddfa-248b-4ff4-9323-2952b57227b5，半小时，用户已授权，晨间08:00后汇总；不可另建重复计划）。工作真正完成或用户停止时暂停跟进。

优先阅读并审阅现有新增代码，再做下一项；不能为节约时间用空类型/回调/假返回值冒充完整接口。检查点已写的模块如下。

| 模块 | 本轮实际源实现 | 仍待完成 |
| --- | --- | --- |
| Trusted transport | platform/transport.ts，操作白名单/固定path+method、opaque分区/plane/scope/generation/配置版本、取消/有界读取/流式lease、未知命令结果 | 已补http-binding具体固定协议HTTP装配和OIDC网络映射；真实vault/旧token生命周期迁移、全模块回显核对仍待完成，不能声称秒级接入已验 |
| C3旧路径纠偏 | customer-delivery/provisioning：ACK顶层seq、stable/bound/current_seq；对账ID不伪装delivery UUID；列表检查适用性；用量eventId允许实际缺失，Redis确认同步 | 兼容/迁移审阅，完整receipt数字字段，接入新transport；旧OIDC config仍持具体产品/客户端，尚未移除 |
| C3新客户端 | commercial.ts report/reserve/gauge/ACK/provisioningPage，reserve409无event_id/consumed0，绝对水位及分页parser | durable业务outbox新client适配、完整跨页扫描/失效组合、回显绑定核验 |
| C2 | entitlements.ts通过现有parser读取；旧parser保留enforcement字段 | 已另补createCachedEntitlementClient复用Redis45s marker CAS，单miss owner、无stale fallback；剩余完整batch模式和受控委托、产品特征矩阵解耦 |
| Atlas | atlas.ts JSON/SSE，终结done+[DONE]、流内error/断流、tools/reasoning，models/routes；atlas-data.ts embed/parse/rerank | 严格目录字段和parse各任务payload结构parser、错误信封/usage未测标记、合同画像兼容、宿主归因、其他容量端点盘点；no upstream leaks需复核 |
| Runos | runos.ts manifest协商mcp_versions、四工具、枚举分页、RPC id/isError、任务/call metadata、分发/执行状态 | service/OBO delegation可信绑定，成本主体profile，协议major；完整manifest/data字段与无total兼容需对供给源复核；未自动执行skill |
| Workforce | workforce.ts只读当前资格、分页成员完整快照、前后版本/owner数量核对；不提供资格发放命令 | events/history已补显式投影；context仍需完整schema；平台现行版本需对比14b8c4c固定源码；旧根API/staff写操作尚未隔离移除 |
| Provider sharing | provider.ts grant-hit解析，与宿主own/public集合合成、过期判断、严格scope查询 | 已另补provider-auth.ts RS256/issuer/exact aud/scope/act/mode/expiry、可选cost-subject画像及live检查；剩余工具入口、完整scope包含语义/失效缓存、grant invalidation整链；需复核新严格claim约束与现行平台兼容 |
| 产品配置 | contracts/configuration.ts注册/值校验/合并解释；operations/configuration.ts view/preview/apply/restore/history/同权限stamp复核；configuration-postgres.ts事务/CAS/版本/receipt/audit outbox；http.ts读写处理 | HTTP错误分类审阅、资源层注册适配/示例、预览过期/并发/unknown恢复说明、配置权限与业务消费者实际接线；DDL未执行 |
| 产品权限 | permissions.ts action目录、资格/角色/资源求交、query前后复核、commandFence与审计port | 角色CRUD/PG/HTTP和动作权限装配已有未验源码；完整成员快照同步、真实事务执行点绑定；不能仅凭stamp实现跨系统原子授权 |
| 审计 | audit.ts范围化分页/权限复核/有界CSV导出/公式注入防护 | 已另补audit-postgres.ts显式字段append、重复指纹冲突、范围SQL过滤与绑定游标；已补HTTP处理器/同库配置outbox事务drain；schema治理/索引审阅与实际接线仍待完成 |
| 接入诊断 | integration/probes.ts阶段/预算接口/显式执行/幂等占位/unknown/reconcile；probes-postgres.ts真实原子receipt存储及DDL文本 | 标准C1/C2/C3/Atlas/Runos探针定义、http安全接线、预算存储实现、超时挂起清理/receipt pending恢复、query返回前权限复核 |
| exports | server新增Node-only /platform、/operations、/integration，根兼容保留；纯contracts导出configuration | packed消费者/边界验证暂缓；正式包依赖和版本未改 |

## 下一轮执行顺序

1. 对上述新增文件逐段源审阅：运行时校验、超时/取消/reader释放、输入mutation、跨scope迟到、防错误透传、TS strict边界。**不运行任何测试/编译/类型检查**。
2. 用既有OIDC/RP存储机制做可信宿主绑定适配：framework不内置/保存密钥及productCode/productId/clientId；密钥/原始token只留宿主vault绑定。保留PKCE/state/nonce/CAS/refresh/revocation，不删安全能力。
3. C2完整读与45秒缓存、C3完整outbox/reconciliation与trusted transport衔接；核对平台回显身份、batch允许模式和release channel。
4. 补Atlas完整字段与结构parser、Runos上下文/协议画像、provider入站验签/共享失效；平台契约优先于旧vxtpl。
5. 补配置/角色/审计/诊断的实际通用存储与HTTP适配，不扩展到租户/销售/席位管理。已有页面只保留效果，不接真实付费平台。
6. 补全部新入口使用指南/host binding示例/模块能力注册与依赖；维护M01–M18/33组能力覆盖。单一上游未决不阻挡其他独立工作。
7. 北京时间2026-12-10 08:00后给晨间摘要：哪些是源码、哪些未验、哪些待上游，文件链接与剩余4主批次；未做完继续已授权实现。

## 源依据

- 平台现行provisioning ACK/usage router及shared entitlement、sharing types。
- vxtpl门户chat/atlas-client.ts、runos/client.ts作为真实调用方参考；其旧固定MCP版本、非流式子集不足不照搬。
- Karda configuration contract/service、operations authority/platform-contract作为实际角色/配置案例；产品专属SQL/层级/秘密不复制。
- Atlas供给方runtime/controller/types与embedding/parse/rerank的request/response。
- Runos供给方mcp.controller.ts及tool-schemas.ts。源码hash快照另见fw06-source-checkpoint.json。

当前没有真实接入/测试通过结论、没有改造Karda/vxtpl部署、没有发布。页面开发服务24471此前已恢复；除非用户报告失败不要主动浏览页面或修改其审核状态。


## 后续源审阅发现与修正

- 新commercial gauge/ACK已要求CommercialBinding核验回显workspace/product；无具体产品身份保存在新client配置。
- 旧UsageReceipt.eventId允许null后，Redis outbox确认同步兼容；不得把wire允许缺字段变成永久无法confirm。
- Configuration layers约定必须含目标revision0空槽，首次写入不再因没有current行而无法预览；PG adapter提供该槽。
- Transport处置command已发出后disposed/context_changed/invalid_response为unknown_outcome，防止错误鼓励重放。
- A3 rerank先检查candidates数组，再建立集合，避免运行时对非数组map。
- C2保留quota pool enforcement；新增有界缓存owner/CAS，invalidate阻止迟到回填。缓存失败无旧权益兜底。
- Provider入站验证尚未接产品：profile严格/iat要求/OBO sub UUID等必须进一步对权威契约源审阅，未测试。
- Audit PG游标已修复微秒保真：查询to_char输出UTC六位小数，cursor保留原始timestamp，不经JS Date降为毫秒。待统一验收。
- Probe read末尾已补authority复核，执行/对账等待补AbortSignal deadline竞争，executor忽略signal也返回unknown不盲重跑；ProbeStore仍需完整payload校验，预算permit与receipt占位并非单一数据库事务。下一轮加强，不能声称完整安全生命周期已验。
- 所有新文件均未运行编译/类型/测试；下一轮必须首先源审阅严格类型与潜在运行时边界。记录未验不等于允许忽略实现问题。


## 04:15 检查点 · 第一轮持续跟进（2026-12-10）

继续源实现，保持页面与人工反馈不变；未执行任何测试、类型检查、编译、浏览器或平台调用。

### 本轮新增/修复

- transport：冻结operation目录；发送前递归快照并冻结JSON（拒绝getter、异常prototype、超深/超大内容），headers/query复制。current/dispatch/读取/流读取受同一deadline约束，host忽略signal也不会无限等待；迟到响应主动取消。命令已发出后scope变化/销毁不误判为可安全重试。
- C3：commercial.scanProvisioning有界全量分页、跨页workspace去重、游标环检测、channel适用性和前后上下文围栏；不根据某页缺席删除空间。gauge回显value/时间/64位上界加校验。
- commercial-outbox.ts：新增真实PG表DDL文本、业务事务内record（不自行commit）、稳定业务幂等键/载荷冲突、pending/claim/confirm/release和report worker。只事后report，reserve/执行不进入重投队列；先失效C2缓存再确认，失败复用同一键。DDL未执行、未接真实业务事务。binding.client(fact)仍需标准宿主绑定实现，不能当完整迁移闭合。
- C2：Redis cache加非创建式isCurrent读取围栏，cached client返回前再次核对值/marker，invalidate不能被迟到结果掩盖。旧CommercialCachePort增加可选能力保持旧调用；新cached client要求此能力，已有Redis工厂提供。
- probes：新增完整parseProbeReceipt（context、状态/evidence一致性、指纹/ID/时间/字段），PG transition限制状态边与完整context，读取不跨bindingRevision；输入和authority先快照，避免await期间外部变更载荷。
- configuration：公共命令快照、authority context复制、revision上界校验，防止preview/apply等待期间变更输入/权限对象。
- Atlas：新增atlas-parsers.ts显式models/routes/contract投影，保留behaviorVersion/工具支持/上下文窗口/能力状态；parse的layout/ocr/table/formula分别校验并投影字段，丢弃未知上游载荷。核对供给方request-contract后将taskId改为必填（旧可选类型与实际API不一致），所有数据面校验required taskId。
- budget-postgres.ts：新增按opaque分区/范围/主体/definition的PG原子窗口计数、同requestId去重、策略版本复核；超时不释放配额，不与探针重跑等价。budget事务独立于receipt事务：可能保守占位，不能因此重复执行或放宽限制。

### 下一轮优先项

1. **标准宿主绑定仍是最大缺口**：transport目前只到安全dispatch端口。需要具体注册绑定/可信endpoint/HTTP协议适配，保持密钥、原始token及产品注册值只在宿主vault/注册服务，不搬到Framework配置；不要新增一个同义回调冒充完成。
2. 新C3 outbox需与真实业务事务装配/旧Redis receiver兼容方案，provisioning新客户端和旧inbox之间还未形成无产品code副本的完整组合。
3. probe标准定义（configuration/connectivity/authorization/exercise）、HTTP安全入口、预算permit接到coordinator、未知持久回执恢复；历史“最小payload校验”项已被本轮完整parser覆盖。
4. Atlas错误信封与请求合同应用、Runos严格协议画像/成本主体与delegation；当前任务属性必须由可信绑定匹配token，不能接收browser自报身份。
5. Workforce events/context/history完整schema、role CRUD/PG适配、审计HTTP/outbox drain仍未完成。
6. 本轮所有新增SQL/TS仍只做源码审阅，无类型/运行验证结论；按用户原要求继续暂缓，不偷偷运行“轻量验证”。

原4主批次未关闭，FW02/FW05/FW06均部分源码实施。无须用户操作，按计划继续。


## 04:55 检查点 · HTTP装配与运营机制（2026-12-10）

本次仍为源码实施和源阅读；没有运行测试、类型检查、构建、浏览器、CI、DDL或真实平台请求。页面和人工反馈状态保持不动。以下不等于实际产品对接或验收通过。

### 实际新增

- `platform/http-binding.ts`：新增具体HTTP适配，Framework固定操作路径/方法、JSON/query、无cookie/重定向及取消围栏，宿主仅完成可信注册origin查询和vault授权。校验授权前后业务载荷保持不变，只允许规定位置注入注册归属/凭证；固定分页参数与协议/幂等header不得被改写。仍未完成原始token生命周期从旧root API迁出的迁移，不能声称完整无凭证宿主体系已闭合。
- `oidc-network.ts`、`oidc.ts`：新增精确public endpoint到内部network endpoint映射，issuer不重写，拒绝未登记地址，JWT公钥解析仍使用jose；作为OIDC工厂第三可选参数接入，兼容旧调用。仅URL映射，不保存产品注册值或密钥。
- `platform/workforce.ts`：纠正events响应没有product_id的事实；明确事件顺序/UUID/游标与范围围栏。usage/costs改为投影后交给既有history parser，不原样透传载荷，核对产品/环境及请求筛选。新增environment可信绑定；context完整parser和execution grant/token生命周期仍未闭合。
- `integration/standard.ts`：七类只读标准探针定义（配置、C1会话、C2、C3、Atlas合同/路由、Runos manifest、员工准入），不默认执行付费生成/写操作。C1中央撤销验证仍是宿主真实认证适配职责，不能把回调声明当完成。
- `integration/http.ts`：显式目录/回执查询、运行/对账HTTP入口，脱去主体/内部范围/指纹，禁止报告加载时隐式调用。
- `operations/http-security.ts`：公共HTTP安全装配，已验证员工资格/session与固定appOrigin，Origin/Fetch-Site/CSRF和JSON约束；会话与CSRF真实性由宿主实现。
- `operations/audit-http.ts`：只读查询和CSV导出入口，使用既有授权/资源范围与no-store，不提供任意审计写入端点。
- `operations/http.ts`：畸形JSON归invalid_value/400，避免误报503。
- `operations/audit-postgres.ts`：新增configuration audit drain，在同一个PG事务中SKIP LOCKED读取outbox、写不可变审计、核对重复指纹、删除源记录。稳定事件ID由partition/level/scope/revision生成；提交响应丢失后可再次drain，不会重新执行配置写入。要求配置表和审计表处于同库同schema，宿主通过可信worker调度；没有执行数据库迁移或装配真实worker。跨库投递不是本实现能力。
- `operations/audit.ts`：修正cursor上限被通用512字符限制提前截断的问题；权限快照复制context/resourceKeys，防止宿主可变对象在await后掩盖授权变化。

### 契约与后续缺口

1. 参考Karda execution-client发现context包含quotas分页完整性、quota_policy、provider audience及成本主体；当前平台检出中未检索到对应execution context实现，历史14b8c4c只确认员工准入类型。本次不照搬Karda到公共契约，context parser/成本主体票据须继续固定权威源。
2. 可信HTTP绑定是具体传输适配，不是所有产品vault的实现。新接口不落盘密钥/产品注册身份；旧OIDC/root接口仍有原始token和产品配置，需要逐步适配兼容。
3. Role CRUD/PG、成员完整快照同步、provider工具执行及可见性失效、C2批量/委托模式、C3旧inbox与新client组合、Atlas完整错误合同和Runos成本主体协议仍未完成。
4. 本次审计drain不宣称配置历史/审计全链路验收；连接中断、并发、权限撤销、SQL迁移及HTTP端点均未执行验证。
5. 继续按FW02/FW05/FW06分模块推进；原AF03/AF06/PF08/PF09仍4个主批次未关闭。晨间08:00后整理已实现/未验/上游缺口，未完成继续实施。


## 05:15 检查点 · 产品角色事务与授权装配（2026-12-10）

新增 `operations/roles.ts`、`roles-postgres.ts`、`role-permissions.ts`、`roles-http.ts`，并更新operations exports及permissions resolver。已写出本地角色put/remove/assign、动作授予上限、修订CAS、请求指纹幂等、PG状态/回执/审计原子提交及HTTP安全入口；不是仅类型/回调。平台准入仍实时求交，无owner全权绕过，不提供租户/平台员工准入管理。

源审阅修正：permission fact/context/resource在首次await边界快照，action集合进入权限stamp；避免外部可变对象改变授权围栏。本地角色事务内复核不重新打开角色store，用宿主当前资格/资源复核，防止同分区跨连接重入死锁。本地revision在锁内核对；远程资格与本地事务仍不具备分布式原子提交保障。

装配、bootstrap与容量边界见 [角色机制](fw06-role-mechanism.md)。100角色/500动作/5000分配有界聚合，完整成员同步、离职清理、管理员锁死策略、真实宿主采用和UI仍未实现。没有改页面或参考产品；没有执行测试/类型/构建/浏览器/数据库/CI。新增文件全部未验，FW05/FW06继续进行，4主批次不关闭。


## 05:41 检查点 · Atlas错误合同、输入与SSE修正（2026-12-10）

新增 `platform/atlas-contract.ts`，更新atlas/atlas-data/http-binding/runos及exports。已写JSON错误信封有界读取/安全投影、供给方retryable分类、合同c1指纹核对、最终授权请求的存在规则校验。合同可选以兼容已有入口；未提供画像者没有动态合同约束，不能宣称全局已装配。5xx生成错误保持unknown_outcome，不因retryable而自动重复付费请求。

源审阅发现并修复SSE把所有error当终态的问题：Atlas权威源码明确UPSTREAM_FRAME_UNPARSEABLE是单帧可恢复事件，应保留后续usage与done。新事件提供terminal标志，成功仍要求done+[DONE]；每帧复核scope，防止yield暂停后同chunk迟到输出。chat/A1-A3与Runos业务输入在await前快照，畸形候选/null页面改为输入拒绝。

详细范围和装配缺口见 [Atlas合同机制](fw06-atlas-contract.md)。没有测试/类型/构建/浏览器/CI/真实请求，没有修改视觉或参考仓。后续优先provider授权执行入口、C2批量契约、旧C3组合、员工context/成本主体权威源和真实宿主装配；原4主批次继续未收口。


## 06:10 检查点 · Provider读取与共享范围（2026-12-10）

新增provider-reader.ts，连接入站验签、可信上下文匹配、读取前全部资源scope授权、读取后撤销/过期/范围复核与整体有界等待，仅允许非付费只读查询。Provider特定工具协议/写命令并未实现，不能据此声称Provider全集完成。

从平台签发与sharing权威源码发现并修复：scope必须精确tool:audience；org/tenant允许null，workspace必需；OBO sub不强行裸UUID；knowledge_base apply包含retrieve。共享资源按type校验scope，重复平台资源行拒绝；新增invalidate使在途及已发快照失效。事件订阅/跨进程传播仍待接线，平台TTL物化不具有实时强一致撤销保证。

见 [Provider机制](fw06-provider-mechanism.md)。本轮全部源码未验；无测试/类型/构建/浏览器/CI/平台调用，不改页面或参考产品。继续其他接口模块，4主批次未关闭。


## 06:38 检查点 · 探针竞争与abandoned恢复（2026-12-10）

源审阅修复probes/probes-postgres：transition加入完整previous payload CAS，阻止相同state并发对账覆盖；CAS败者返回实际存储胜者，存储不可确认统一receipt_pending/unknown，不输出未提交成功。read/reconcile/幂等返回/持久化后补完整回执和权限围栏，范围变更不保留旧证据引用。

新增createPostgresProbeRecovery可信维护worker，以PG事务/SKIP LOCKED把至少10分钟的reserved/running转unknown，不重新执行、不释放预算，不宣称外部任务取消。配置标准探针空readiness不再误判完整。详见 [恢复机制与限制](fw06-probe-recovery.md)。新store.previous接口必须由消费实现同步；没有运行DDL/worker或任何测试/类型/构建/浏览器/CI/真实请求。

仍待真实billable探针对账和宿主调度；预算与receipt两个事务可能保守占位，未声称完整原子性。按计划继续其他接口，原4主批次不关闭。


## 07:09 检查点 · C2批量读取及缓存故障恢复（2026-12-10）

对照平台现行entitlements router/query/s2s-scope，新增独立commercial.entitlements-batch操作与createBatchEntitlementClient，写出products编码、20项界限、完整响应集合/逐信封校验及selection/context前后复核。普通own绑定只允许1产品；delegated资格/票据仍归宿主vault和平台，不因mode声明授予权限，不使用旧共享口令。HTTP最终batch query严格保持输入范围。

现有单读Redis缓存新增原子deleteIfCurrent，失败清理仅自己的loading marker；cached read加入整体15秒取消等待、返回前scope再复核，清理最多2秒。批量缓存尚未实现，不错误复用单读key。见 [C2批量机制与缺口](fw06-c2-batch.md)。本轮未运行任何测试/类型/构建/浏览器/CI/DDL/真实平台调用，页面保持；4主批次仍未完成。


## 07:38 检查点 · C3既有inbox与注册传输桥（2026-12-10）

新增platform/provisioning-adapter.ts，连接新CommercialClient的provisioningPage/ACK到既有receiver/inbox，含wire投影、显式维护组合、workspace/context围栏。旧receiver改用最小list/ack端口；不启动worker或执行平台请求。旧receiver仍持productCode和HMAC secret回调，不能把兼容桥当无身份/密钥生命周期迁移完成。

源审阅补tenant anchor核对与reconcile跨页workspace去重；Commercial usage/gauge/ACK业务输入await前快照，避免等待期间变更回显校验。见 [C3桥接机制与限制](fw06-c3-adapter.md)。真实宿主vault、签名迁移、业务effect事务与worker仍需接线，所有源码未验；无测试/类型/构建/浏览器/CI/DDL/真实请求，页面保留。4主批次继续未完成。


## 08:08 晨间结果（2026-12-10）

已整理 [晨间结果：文件、模块状态、未验与缺口、4主批次](fw06-morning-results-2026-12-10.md)。本轮未提交工作树不使用旧HEAD/历史CI冒充通过。能力仍未完成，继续已授权实施；不恢复测试或改变页面检查状态。

本次另补provisioning-adapter的host绑定/匹配等待15秒deadline，ACK已发送后的未确认仍unknown_outcome；目录读取传同一signal。源码未验。


## 08:37 检查点 · 员工资格完整快照镜像（2026-12-10）

新增operations/member-snapshot.ts：复用workforce.members完整分页与owner/修订复核，PG事务内按opaque分区锁写资格主体镜像。旧revision不能覆盖新revision，同revision不同指纹拒绝；分页失败/超过上限不更新旧镜像。提交前再核平台准入/目录revision及当前binding，提交响应未知返回unknown_outcome。DDL仅文本，未执行。

镜像只保存有效员工主体引用，不保存姓名、平台owner权限、密钥或具体产品注册身份，不自动授予本地角色，不把历史镜像当实时授权来源。人员离职仍依赖实时平台资格；角色历史分配保留以避免默默删除，撤销事件订阅与显式清理策略继续待办。snapshot上限5000，需可信host提供同范围directory；网络与PG timeout由宿主配置，跨系统非原子快照。没有真实worker调度、平台调用或数据库变更。

FW05/FW06继续源实施；所有新增源码未测试/类型检查/构建/浏览器/CI，页面状态保留；晨间报告之后的续修记录在此，4主批次不关闭。


## 09:07 检查点 · 可信绑定等待与成员扫描期限（2026-12-10）

继续源审阅，修复workforce响应post的畸形记录/产品核对异常未经标准错误投影的问题，产品回显matcher在同一lease signal下有界等待；access的subject前后读取同一15秒deadline。members新增可选AbortSignal，默认完整扫描120秒，分页和前后资格读取共用signal，避免每页独立重置期限导致整个扫描长时间悬挂。

C2单/批读取将宿主selection/matches和context读取纳入整体15秒signal，平台HTTP与回显范围检查共用期限。没有新增注册身份存储，没有运行接口请求。此项仅等待边界与错误源修正，不解决workforce context权威schema、成本主体执行授权或真实vault接线；不能当模块完成。

所有本轮文件仍未测试/类型检查/构建/浏览器/CI；未改页面和人工状态，未操作参考产品/数据库/部署。四主批次仍未关闭，继续未完成接口源实现。


## 09:41 检查点 · Runos枚举完整性

对照Runos gateway.service源码，total表示整个命中集合且跨页保持。已补enumerate跨页total一致性、末页累计数量等于total、空页带cursor拒绝及100000项总限；manifest+RPC共享单调用deadline，完整枚举默认120秒总期限。capability响应深快照，callId有回显时核对。全部源实现未测试/类型检查/构建/浏览器/平台调用，cost-subject/delegation仍待真实装配；4主批次未关闭。

同轮用户明确要求的视觉调整单独实施：账号中心ghost；欢迎语使用可选welcomeName=RUYIN WORK；Header/Footer外层全宽、内部1536且无左右padding；DS双品牌文字依据Yucer 67404d5c public-page.module.css的24px/600改用Heading xl语义token，保持品牌字体和32/24组件图形。未运行测试或浏览器。


## 运营页与vxtpl反向采用 · 用户明确授权

新增contracts/diagnostics.ts、pages/OperationsDiagnosticsPage.tsx、server/integration/report.ts，开发站runtime/integration改为FW组件并新增运行与接入导航组。19项检查目录含协议、验收、风险，未绑定时不运行/伪造结果。只读盘点vxtpl status/verification/route/page；明确先迁FW、vxtpl改消费、再清理旧代码并以产品验收闭环。详见[迁移链和平台侧需求](fw07-vxtpl-adoption.md)。宿主adapter/HTTP与vxtpl依赖切换仍未完成，页面不是实际能力验收通过。未执行测试/类型/构建/浏览器/CI；4主批次未关闭。

本轮续补开发站只读/api/operations/diagnostics：仅开发/loopback可读，返回实际本机进程uptime与观测时间，平台检查全部not_configured，不接凭据不执行探针。页面手动刷新消费该数据，未接模块验证按钮禁用；没有把展示假成功当平台接通。


## 产品运营平面重排 · 用户授权视觉实施

新增pages/OperationsWorkspacePage.tsx，重做OperationsDiagnosticsPage；七运营页统一DS ViewHeader/SectionHeader/StatusBadge/Table/EmptyState，补搜索分类、选中详情、配置分区和明确空态。frameNavigationGroups单源供侧栏/Launcher使用三组四字导航。实际内容/配置/审计持久功能尚未接线，按钮不伪造提交。详见[页面配方与功能边界](fw05-operations-page-design.md)。未运行测试/类型/构建/浏览器/CI；4主批次未关闭。


## 10:37 检查点 · 运营报告安全HTTP

新增integration/report-http.ts：薄宿主路由共用员工session/Origin/CSRF校验，GET显式刷新，POST仅允许id/requestId/confirmed，拒绝body选择subject/plane/workspace/endpoint/凭据。report service补authority/config/runtime快照、证据code/outcome校验和run整体120秒deadline；不存在真实凭据或平台调用。catalog每项冻结防止外部修改风险/验收定义。

vxtpl迁移目标的report HTTP已经有具体源码，真实vault/session/探针样本和候选包消费仍未装配；未改参考产品，不把薄路由视作迁移完成。按用户后续授权可开展vxtpl反向采用，但本次先完成FW能力与审阅。未运行测试/类型/构建/浏览器/CI；4主批次未关闭。

用户指定的视觉修正另记：业务ProductShell移除Footer渲染、import及props，仅入口/门禁保留；JSX中文字属性与文本改为JS字符串表达式，修正字面Unicode转义显示。没有再改视觉。


## 接入工作台重做 · 恢复权威分类和阶段

用户指出前版通用列表丢失vxtpl成熟分类/阶段。本轮只读核对平台product_200 §1/7、product_210及vxtpl platform-check page/types，恢复平台六步指引+vxtpl三阶段验收；C1/C2/C3/Atlas/Runos分类卡+DS Accordion，扩展治理独立。新增IntegrationAcceptance，接入概况合为一张DS语义表面，标题图标补齐，取消长表格/空详情栏。恢复换票和按模型调用目录至21项，实际executor/预算/模型选择仍待装配，不宣称能力完成。详见[依据与设计](fw06-acceptance-information-design.md)。未测试/类型/构建/浏览器/CI；4主批次保留。


## 11:08 检查点 · 原请求回执恢复

补ProbeStore.findRequest和PG完整范围/主体/definition/request_id查询，coordinator查询前后校验authority及回执内容。report service/HTTP新增GET id+原requestId读取回执，HTTP响应丢失时无需再次run即可取得已持久化结果；404不等于请求未执行，不授权重跑。查询没有消耗新预算，也不调用executor。新存储接口消费方需同步实现。真实客户端原请求键保存/恢复UI仍待装配，不能据此称未知结果闭环已验。

不改变当前页面视觉与人工状态；未执行测试/类型/构建/浏览器/CI/DDL/真实平台调用。框架未保存密钥或产品注册身份；四主批次仍未完成。


## 折叠操作常驻与品牌渐变 · 源码完成待确认

平台接入页检查项的状态和执行按钮移出AccordionContent，与标题同排且独立于展开触发器。展开区只保留目的、标准、协议与结果说明。DS Card增加appearance=brand，使用主题primary/card混色渐变，本页全部卡片统一引用；Accordion标题容器支持独立右侧操作。没有运行测试、类型检查、构建、浏览器或CI，没有新增SHA/CI/运行产物验收证据。

本项源码已实施，实际视觉待用户确认；接口装配与vxtpl反向采用仍未完成。AF03/AF06/PF08/PF09四主批次仍开放，发布保护和人审阻断保持；下一步按用户反馈继续视觉修正，待明确授权后统一验证。


## 接入工作台科技感配色与信息层级 · 待视觉确认

用户指出整体仍像草稿。本轮将概况重构为标题条+四张独立统计卡，加入图标、品牌色突出数字、等宽数字与说明。DS Card增加data配方，提供蓝/天蓝双层渐变、轻品牌边缘与顶部高光；brand配方降为内容卡层级。同步优化分类标题图标、六步编号竖线、验收标准内衬和观测信息留白。“已接模块”更正为“已接项目”，避免将检查数当模块数。

本轮未运行测试/类型检查/构建/浏览器/CI，无新增运行验证SHA或产物；视觉等待用户确认。真实接口装配、持久回执恢复与vxtpl反向采用仍待完成；AF03/AF06/PF08/PF09四主批次仍开放，人审发布阻断不变。下一步继续按用户视觉反馈修正，待明确授权后统一验证。


## 展开箭头移至行尾 · 源码修正

DS AccordionTrigger增加独立actions插槽，采用共享网格列布局，顺序为标题、状态/执行操作、最右展开箭头。操作区与展开按钮为兄弟节点，避免按钮嵌套；标题与箭头仍可触发展开。平台接入页全量采用该插槽。未测试/构建/浏览器检查，无新增运行证据；待用户确认。AF03/AF06/PF08/PF09四主批次仍开放，接口装配与产品采用待完成。


## 能力验证归位 · 源码实施待确认

平台接入的c3.report/reserve/gauge、Atlas真实调用及Runos执行改为前往对应能力验证；c3.ack留在协议验收。新增FW五板块验证工作台、公开prepare/run/recover适配器和纯契约映射，补范围/预算、授权目标、验收样本、要求、结果与原请求回执区。产品能力页补五入口；开发展示包串联专用verification路由，接入页/能力页使用同一个状态容器，工作台结果回到接入汇总。运行中/未知状态禁止新执行，查询原请求不重跑。

实现状态为源码完成待视觉确认；未运行测试/类型检查/构建/浏览器/CI，无新增运行验证SHA/产物。真实授权目录、预算与专用executor未装配，开发站明确未绑定且禁用执行；当前通用样本输入后续需按各能力规范细化，刷新后持久报告恢复仍待装配。详见fw06-acceptance-information-design.md。AF03/AF06/PF08/PF09四主批次仍开放，发布人审阻断保持；下一步继续能力输入规范与可信宿主装配，视觉待用户确认后统一检查。


## 产品能力与验证职责纠偏 · 源码完成待确认

用户指出产品能力仍放成验证工作。已移除产品能力页验证入口及固定五项平台技术模块，新增ProductCapabilityDefinition并由产品传入业务能力目录；页面展示定义、版本状态、功能入口、权限动作和依赖，目录未接入不伪造数量或记录。验证统一归平台接入二级路由integration/verification，新增验收总览/五板块局部导航，移除工作台重复导航，主侧栏及Launcher激活平台接入。

无新增测试/类型检查/构建/浏览器/CI，无运行验收SHA/产物；视觉待用户确认。产品能力目录持久接线、配置写入、真实验证adapter与回执恢复仍待完成；AF03/AF06/PF08/PF09四主批次开放，人审发布阻断保持。下一步按该信息架构继续细化产品运营内容，不把协议检查目录当产品能力。


## 产品配置独立导航分组 · 源码完成待确认

按用户反馈将基础设置/能力设置/运行策略/版本记录提至主侧栏产品配置分组，四个独立可直达页面；同步Launcher、搜索目录和其他配置入口。删除内容区二级导航和本地section切换状态，FW以configurationSection接收宿主路由。原configuration地址兼容基础设置并高亮该项；页面直接以具体设置命名，避免重复标题。

未运行测试/类型检查/构建/浏览器/CI，无新增运行验证SHA/产物；视觉待用户确认。配置存储/版本写入和其他真实接口装配仍未完成，AF03/AF06/PF08/PF09四主批次仍开放，人审发布阻断保持。下一步按用户反馈继续整理运营平面页面，统一检查待授权。


## 接口续建 · Runos完整交付内容与包摘要（源码未验）

按已授权接口建设只读核对Runos gateway.service.ts、envelope.ts、contract-schema.ts、canonical-digest.ts，确认原客户端仅拼接text丢弃resource/image/audio/link，Skill附属资源无法交付。新增platform/runos-content.ts，保留并冻结五类MCP内容块，校验结构、base64、总大小及数量，不自动获取URI/写文件/执行资源。runos.ts成功结果新增content数组，原text与structured数据继续保留；补错误响应call_id关联核对。

distributed返回另验首个SKILL文本、相同能力/版本skill URI、相对路径/重复路径/资源数/单文件大小；对skill-package-v1按上游相同递归键排序算法核验完整content+resources的SHA256，保留deliveryDigest/format/resourceCount。注册content_digest与交付包摘要分开，旧响应缺交付摘要时明确null，不伪称完整性已验证。上游增补类型若不支持则明确失败，不再静默丢块。没有引入MCP SDK运行依赖。

只源码阅读和编辑，无测试/类型检查/构建/浏览器/CI/真实调用；未修改参考产品，未保存密钥或产品注册身份。真实交付兼容性与打包消费者未验，AF03/AF06/PF08/PF09四主批次仍开放。

## 用户反馈 · 标题区页签与验收交互收敛（源码未验）

用户要求功能切换置于标题操作区并使用Tab卡。DS TabsList新增brand外观（品牌浅色组背景、选中卡面/品牌文字/浅边缘，无下划线）；FW采用受控Tabs/TabsList/TabsTrigger/TabsContent，将六个功能页签放在刷新状态之前。总览与验证页共用平台接入页头和刷新操作，页签与二级URL关联；运行中禁止切换。runtime保留普通页面容器。

总览移除重复概况横幅，保留四统计卡、观测状态、01预检/02真实调用/03人工联调、回执；六步实施说明下移为底部可展开指引，不混同验收进度。具体验证页移除重复标题/导航/刷新按钮，增加读取状态→确认范围→执行→核对回执操作提示；范围读取依赖已读取报告。协议执行入口也保存running/unknown与原请求ID，未知/执行中禁止新执行。回执列表合并报告与当前记录并按请求/回执去重，已取得报告结果不再因页面内无临时记录而显示空。

真实执行适配器、预算和授权目录仍未装配，刷新后回执持久恢复仍依赖宿主，不将内存状态当持久能力。本轮未运行任何测试/类型检查/构建/浏览器/CI，无新增运行验证SHA/产物；需用户确认后统一检查。AF03/AF06/PF08/PF09仍四主批次，人审发布阻断保持；继续按已授权范围完善接口和源审问题。


## 用户参考Yucer · 紧凑标题栏与浅色内容结构

根据用户提供线上截图调整结构；本地Yucer旧源码不存在线上deal-command-summary，已记录来源限制，没有冒称逐像素对齐。DS ViewHeader增加command配方，FW接入工作区使用紧凑标题+读取状态+功能/时间次级信息，右侧页签与刷新保持。四个大统计卡改为同一轻渐变数据带；DS brand/data降低渐变染色，分类卡移除实色图标方块，使用品牌线性图标和浅虚线分隔。所有尺寸/文字档走DS语义配方，无下划线。

源码已实施，视觉待用户确认；未执行测试/类型检查/构建/浏览器/CI，无新增运行验证SHA/产物。真实执行器、授权目录、预算及持久回执装配仍待完成；AF03/AF06/PF08/PF09四主批次仍开放，发布人审阻断保持。下一步按用户效果反馈继续收敛页面，统一检查待授权。


## 12:10 接口续建 · Provider可见集上下文与总时限围栏（源码未验）

源审发现provider.resolve先读context再发请求，却未比较请求lease.context；若中间范围变化再恢复，最后current相等不足以证明可见集来自原范围。本轮补请求lease与初始context核对、epoch核对和不符时取消响应；最终current复核仍保留。可见集整次resolve加15秒总时限，调用方signal合并，host matches/intrinsic/current均有界等待，避免host不响应中断导致provider读取无限悬挂。释放快照前再次检查取消。读取器资源选择按固定身份元组判重复，防止JSON属性顺序不同绕过重复选择校验。

只读核对平台platform-sharing.router.ts，确认visible-set资产提供方专用、使用当前S2S caller范围、delegated reporting票拒绝；没有把operations成本主体票接入普通workspace资源读取。平台旧头trust-declared仍是上游已登记限制，本轮不改平台或参考产品，不以FW围栏宣称平台旧凭据问题已解决。

本轮仅源码阅读/编辑及HTML台账同步，未测试/类型检查/构建/浏览器/CI/真实调用，无运行SHA或产物证据。保留人工页面/视觉状态；Framework不保存凭据或产品注册身份。真实host接线、vxtpl反向采用及接口统一验证仍未完成；AF03/AF06/PF08/PF09四主批次仍开放，人审发布阻断保持。下一步继续可信绑定、执行输入与持久回执装配，不重复晨间报告。


## 页签形态与一级页面标题纠正 · 用户效果反馈

用户截图确认预览已加载新结构，问题是整组胶囊Tab形态不符合参考，而非刷新缓存。本轮DS Tabs新增workspace配方，透明无框组容器、平铺独立页签，当前项浅蓝卡面/品牌文字，无组阴影与下划线；FW标题操作区改用该配方，刷新按钮留独立间距。

用户进一步指出平台接入是一级页面标题。前轮command错误采用Heading default，本轮在DS ViewHeader修正：所有layout都使用h1+Heading xl及默认页面标题图标2xl；command仅压缩间距和次级信息，不降低页面标题层级。前轮文档中command为Heading default的记录由此覆盖。页签、状态与刷新归属保留。只改源码/文档，不运行测试/构建/浏览器；未重启预览或操作用户浏览器。四主批次仍开放，真实接口装配与统一验收待完成。


## 获取实际Yucer组件并重排验收板块 · 源码未验

之前只读本地旧origin/main，未先fetch导致漏掉用户指定组件，是错误的来源判断。本次fetch取得origin/main b7af85c0，实读deal-command-summary.tsx/.module.css与deal-workspace.module.css；参考仓工作树未切换或修改。DS workspace页签依据实际CSS补虚线竖分隔、浅蓝选中态和底部蓝色指示线，文字hover仍不划线；不声称已确认该提交就是线上部署SHA。

用户指出检查分组混乱。IntegrationAcceptance维持三个连续验收阶段，阶段内新增身份认证/运营授权/商业通道/智能服务/产品治理五个纵向标题板块，相关卡片只在板块内并排。workforce.access/members从C2移至独立员工运营授权卡，C2仅商业权益；C3、Atlas、Runos和产品本地治理按职责归位，阶段无相关项目时不显示空板块。

本轮仅源码与文档，未测试/类型检查/构建/浏览器/CI，无新增运行SHA或产物；真实授权目录、执行适配与产品反向采用仍未完成。AF03/AF06/PF08/PF09四主批次开放，人审发布阻断保持。下一步继续按用户反馈梳理板块与实际接口装配，统一验证待授权。


## 12:40 接口续建 · 诊断读取授权与回执时限（源码未验）

源审诊断report服务发现：只读报告只在开始/结束复核员工授权，多个检查之间仍可能在已撤权上下文继续调用；各检查timeoutMs未生效；原请求回执读取缺少总时限和HTTP取消传递。已补每个检查前authority/context/stamp复核、15秒报告总时限与单检查定义时限合并、重复definition ID/非法时限初始化拒绝。原请求查询补ID格式、15秒等待上限、请求AbortSignal穿透，HTTP断开不再无界等待；run与findRequest投影返回原requestId，便于恢复关联。不会因为查无回执重跑，也不发起新的计费探针。

现有只读报告仍是显式刷新按read定义采集，不是所有真实调用结果的持久历史接口；预算/真实目录/样本执行适配和产品采用仍待装配，不能以此宣称闭环已验。保留当前页面和人工浏览器状态，无视觉变化。未执行测试/类型检查/构建/浏览器/CI/真实调用，无新增运行SHA或产物。AF03/AF06/PF08/PF09四主批次开放，人审发布阻断保持；下一步继续可信执行输入与回执持久查询机制，晨间报告不重复发送。


## 13:10 接口续建 · 标准只读检查真实装配缺口（源码未验）

源审发现report的页面目录ID与standard探针ID未完整映射，已实现的C2权益、C3开通检查会被当作缺definition。补c2.entitlements、c3.provisioning及workforce.members映射；标准员工探针新增完整分页成员目录检查，使用现有目录客户端的版本/完整性校验。Atlas目录检查原只检查contract/routes，现同时读取models，避免未验证模型目录即报完整通过。C3从仅检查第一页改为scanProvisioning只读遍历，不写业务、不发送ACK；分页不完整不能被首屏可达掩盖。

standard执行加有界等待与取消前后复核，host configuration/identity/clients和transport.current等待使用传入signal，员工access传递该signal；不因host忽略signal一直挂起。这里只读检查机制补齐，不把员工令牌当客户C2/C3授权；host必须给独立scope绑定，缺少真实绑定仍未接入。

未改视觉或人工浏览器状态，未运行测试/类型检查/构建/浏览器/CI/真实平台调用；无新增运行SHA或产物。真实执行适配、模型选择预算、持久回执历史与vxtpl反向采用仍待完成。AF03/AF06/PF08/PF09四主批次开放，人审发布阻断保持；继续推进接口装配，不重复晨间通知。


## 13:40 接口续建 · 可信HTTP绑定查询与协议头约束（源码未验）

源审RegisteredHttpBinding发现host授权后只核对原查询键，新增任意query仍可穿过；accept/content-type也未列入不可改动协议头。本轮新增按固定operation的授权归因查询白名单，仅允许C2/provider的workspace/product、batch products及开通product由可信注册宿主补充；拒绝重复键、未知新增键、控制字符/超长值、删除或改变原始查询。accept/content-type与MCP版本/幂等/if-match/request-id同样必须在授权前后保持，避免JSON/SSE协商被vault隐式改写。仍由宿主负责真实归因授权，不在FW保存产品注册值或凭据。

本轮无视觉修改、参考产品修改或页面操作，未执行测试/类型检查/构建/浏览器/CI/真实调用；无新增运行SHA/产物。query白名单与所有真实宿主适配需统一运行验收，配置、预算、真实执行与vxtpl采用仍未闭环。AF03/AF06/PF08/PF09四主批次开放，人审发布阻断保持；后续继续按现有平台契约完善绑定和实际执行输入，不重复晨间报告。


## 固定验收目录移除章节搜索

按用户反馈删除接入预检/真实调用章节搜索框、queries状态、文本筛选与无匹配空态，保留阶段分类及板块完整展示。固定验收清单不再隐藏检查项。未测试/类型检查/构建/浏览器/CI；视觉待用户确认，四主批次与接口装配未完成状态保持。


## 用户批准接入领域重构 · 源码完成待确认

顶层页签由验证动作改为接入总览/身份认证/运营授权/权益计量/模型服务/工具服务/可选资源共享。新增纯领域映射与边界清单，平台接入不再统计或展示configuration.read/permissions.read/audit.read等内部治理项；原运维诊断接口目录未删除。总览改为领域摘要和问题入口，具体领域展示其预检/真实调用/人工联调，旧验证链接保持可用且归属正确领域。资源共享默认关闭，宿主sharingEnabled显式启用；未以普通产品假冒资产提供方。

源码实施待效果确认，未执行测试/类型检查/构建/浏览器/CI，无新增运行SHA/产物。真实产品目录、授权预算/执行适配、持久回执及vxtpl反向采用仍未完成，AF03/AF06/PF08/PF09四主批次开放，人审发布阻断不变。下一步按领域继续接线并按用户反馈修正，统一验证待授权。


## 内部能力迁移到产品管理/产品配置 · 源码完成待确认

按用户要求先迁入口与已有检查机制：新增产品管理/权限管理页；操作审计从运行保障迁到产品管理（地址保留audit）。配置生效链组合到产品配置各页面，本地角色与执行权限组合到权限管理，内部审计/回执恢复组合到操作审计。InternalGovernanceCheck复用现有report读取实际状态、标准和回执，不只从平台接入目录删除。开发站共享只读adapter传入内部页，未接线保持明确未接入；角色目录尚未装配不伪造CRUD。

本轮未测试/类型检查/构建/浏览器/CI，无新增运行验证SHA/产物。内部检查当前复用整份只读报告采集，按需单项采集、配置/角色/审计真实持久接口仍未完成。AF03/AF06/PF08/PF09四主批次开放，人审发布阻断保持；下一步优先补内部能力的实际接线和按需读取，统一验证待用户授权。


## 平台接入主线任务清单与按需报告续建

按用户要求新增fw08-platform-integration-tasks.md，PI01–PI14逐项记录源码范围、真实接线缺口、优先级与退出条件，HTML #tracking置顶直接展示任务表与文档链接。当前先推进PI10/PI11结合PI02，再逐域真实适配，最后vxtpl反向采用与统一验证。四主批次不变。

本轮实现report.read请求检查白名单和安全HTTP check查询，只采集指定read检查，不再强制每页采集整份诊断目录；拒绝重复/未知/空列表及参数混用。前端同源适配与真实执行器仍待装配，未将新增接口能力当实际接线完成。未运行测试/类型检查/构建/浏览器/CI，无新运行SHA/产物；不发布部署。


## 领域页重复标题与半宽留空修正

删除领域页重复板块标题与boards层，直接按阶段展示协议分类卡。单卡跨满两列，多卡才并排；身份认证单个人工联调卡全宽，商业多场景保持两列。各领域共用规则，预检说明改为当前领域含义。未运行测试/类型检查/构建/浏览器/CI；源码完成待视觉确认，真实接口装配和四主批次未完成状态不变。


## 验收章节编号歧义修正

各领域仅呈现适用阶段，固定01/02/03在无真实调用领域出现01直接03。统一删除验收章节数字前缀，保留接入预检/真实调用/人工联调名称，不暗示缺失步骤或伪造连续完成进度。协议C1/C2/C3标识及底部权威六步实施指引编号保留原义。未测试/构建/浏览器检查；源码完成待效果确认，四主批次仍开放。


## 页签顺序保持C1/C2/C3连贯

接入领域单源顺序改为接入总览→身份认证(C1)→权益计量(C2/C3)→运营授权→模型服务→工具服务→可选资源共享。页签与总览卡共用目录顺序，不改变各域授权归属。补清除另一处人工联调标题残留03前缀。未测试/构建/浏览器检查，源码待效果确认，四主批次仍开放。


## 运营授权移至接入领域最后

按用户反馈，运营授权属于独立员工平面，移至领域目录最后，不穿插客户C1/C2/C3与模型/工具/共享服务之间。页签和总览卡片共用目录同步调整。未测试/构建/浏览器检查；四主批次仍开放。


## 宏观接入路线归位总览顶部

六步实施指引从各领域页底部折叠区移出，提炼IntegrationImplementationGuide，仅在接入总览统计之前默认展开。标题改为平台接入路线，说明实施顺序不代表验收已完成。领域页只保留对应验收和结果，避免宏观路线重复或埋底。未测试/构建/浏览器检查；四主批次及真实接线缺口保持。


## L1服务来源标签与回执列表归位

Atlas/Runos从标题字符串拆出为功能标题后方DS info标签，功能主语优先，来源次之；C1/C2/C3协议前缀保持。完整接入回执列表仅在总览展示，领域页检查项有观测结果时提供查看回执入口并跳转总览锚点；执行工作台本次结果/原请求查询保留。运行状态页既有回执区域保持。尚未补列表领域/时间筛选，真实持久历史仍待接线，不宣称完整回执中心完成。未测试/构建/浏览器检查；四主批次仍开放。


模型领域预检与真实调用卡片标题统一为“模型服务”，后置Atlas来源标签保留，与领域页签一致。未测试或浏览器检查。


## 全领域人工联调说明细化

新增manual-integration.ts八个场景内容目录，涵盖六个接入领域；每项明确前置条件、步骤、通过判定和证据，加入撤权、重复投递、旧序列/旧水位、SSE中断、未知结果原请求恢复、Skill完整分发与检索前授权等异常路径。IntegrationAcceptance统一全宽卡展示，流程/判定内部两列，去掉不同领域不同结构的简略文案。未执行联调，不将待人工核验标签当真实签署；持久证据/操作者/时间录入仍待宿主能力。未测试/构建/浏览器检查；四主批次仍开放。


人工联调四项标题补DS图标：前置条件shield-check、操作流程list-checks、通过判定check、验收证据clipboard，统一sm尺寸与primary-text配色。未测试或浏览器检查。


## 接入卡片标题与检查任务交互美化

卡片标题补语义DS图标，检查项区分只读list-checks与执行terminal；检查行增加品牌浅色hover/展开背景与过渡，继续继承DS标题hover颜色、焦点态与最右展开箭头，无文字下划线。查看回执/前往验证/执行/刷新/范围读取补动作图标；总览领域卡增加轻边缘hover，人工联调场景、工作台上下文/要求/回执与六步路线标题补图标。正文长描述不逐段堆图标，保持信息层次。交互提示不伪造任务成功或可执行权限。未测试/构建/浏览器检查；源码待用户确认，四主批次及实际接线缺口不变。


接入总览领域卡的已核验/待处理标签移至功能标题后，标题与标签统一gap-md、标签间gap-sm，说明保持下行，删除单独标签行。未测试或浏览器检查。


## 检查任务图标按语义区分

移除所有只读任务共用list-checks的粗粒度规则，按check ID映射DS图标：商业权益wallet、开通目录package、ACK receipt、计量chart-line-up、额度coins、水位gauge；身份/员工/模型/工具/共享分别使用证书、指纹、票据、成员、CPU、流程、资料、拼图与解锁。C2卡标题改wallet；核验动作check、执行动作trigger，刷新使用refresh，避免清单图标满页重复。未测试/构建/浏览器检查；四主批次仍开放。


## 补齐任务层Atlas/Runos标签化

之前只拆卡片标题遗漏了任务label。本轮从诊断目录移除任务名Atlas/Runos前缀，新增diagnosticSource按稳定检查ID解析来源，在检查任务、执行工作台标题、回执条目后方统一DS info标签；选择列表用纯功能名称，来源由工作台标题标签提供。保持协议/接口描述中的服务名，不改检查ID与调用归属。未测试/构建/浏览器检查；四主批次仍开放。


## 14:44 接口续建 · C2请求上下文与按需报告输入快照

C2单项/批量客户端补初始context与实际请求lease.context比较，不符立即取消响应，避免范围切换后又恢复时只比较最终current漏掉错误请求范围；单项释放前补取消检查。按需报告requestedIds在首个await前快照并检查数组，防止调用方修改选中目录或错误类型先触发includes异常。仅源码续修，未修改页面/参考产品，未测试/类型检查/构建/浏览器/CI，无新增运行证据。PI02/PI05/PI11机制仍待真实接线与验证，四主批次AF03/AF06/PF08/PF09开放。


## 同级Card标题统一DS配方

检查分类Card此前手写图标sm(16px)+Heading default，人工联调Card为DS SectionHeader level3默认lg图标，产生明显差异。本轮删除分类Card手写标题组合，统一使用SectionHeader level3及其默认图标/字号/间距，来源标签走titleSuffix，计数走action。同级卡片不再单独指定图标sm；检查项和正文小标题仍按各自语义档。未测试/构建/浏览器检查；源码待效果确认，四主批次仍开放。


## 平台接入页面定稿，按跳转链路优先补实现

记录用户确认布局/内容/交互定稿，后续保持页面视觉，优先追踪全部前往验证链路。发现工作台仅有前端adapter端口，缺服务组合，新增verification.ts/verification-http.ts串联可信范围、目录、样本验证、持久探针执行和原请求恢复；强制员工权限/范围前后复核、目标仍有效和安全HTTP，复用现有coordinator和PG回执。没有添加真实产品身份或密钥。具体executor、专用输入解析、浏览器同源adapter及vxtpl装配仍未完成。

未测试/类型检查/构建/浏览器/CI；用户定稿不等于已恢复运行验证，无新增运行SHA/产物。PI10/PI11本轮部分推进，AF03/AF06/PF08/PF09四主批次仍开放，人审发布阻断保持；下一步继续逐域executor和前端同源适配，不退回纯视觉修饰。


## PL01启动 · 批次规划与同源诊断客户端

用户批准规划执行，新增fw09-platform-link-batches.md，PL01链路基础→PL02身份权益→PL03模型工具→PL04共享及产品采用→PL05统一验收，HTML tracking置顶表格。PL01新增client/diagnostics.ts与contracts/diagnostic-parsers.ts并公开导出，复用安全HTTP接口；同源路径/CSRF、限体积响应、报告/范围/回执白名单投影、scope取消与晚到响应丢弃、写操作不自动重试，原请求查无不授权重跑。尚未挂载真实宿主或产品前端，不宣称链路已通。

PL01进行中，PL02–PL05剩4个执行子批次（PL01亦未完成）；总主批次AF03/AF06/PF08/PF09仍4个开放。未测试/类型检查/构建/浏览器/CI，无新增运行SHA/产物。下一步补真实宿主/前端scope与CSRF接线、持久恢复及C3专用执行器；发布人审阻断保持。


## PL01–PL05连续实施 · 执行链源码推进

用户授权整体持续推进，无逐批审批。新增executors.ts七个具体定义：C3 report/reserve/gauge、Atlas chat/model/data、Runos invoke，复用实际协议客户端而非只增加callback。输入profile逐项白名单，target仅由宿主授权目录解析；计量事实固定幂等键，SSE等待终态，Skill分发不冒称执行成功；数据parse仅支持小型base64测试样本，完整文件流程待补。新增runtime.ts组合持久coordinator、报告、验证服务及HTTP。客户端补有界CSRF/fetch/reader等待与协议原请求查询。

PG store补latest，coordinator按主体/完整scope/定义版本复核，report对已配置写/计费项目读取最新持久结果，刷新不重跑；缺存储实现显示unknown。standard补provider可见集探针。examples/vxtpl-integration补公开包API装配样例，实际vxtpl依赖未切换、旧代码未删；当前无获批发布包/产品验证不能以跨仓源码import冒充迁移。新增fw10执行器说明、fw11验收矩阵，记录C1客户/员工session语义、ACK事务、Runos回报、历史分页、原请求持久保存等剩余项。

源码已实现但未运行，不修改定稿视觉/人工浏览器状态。未测试/类型检查/构建/浏览器/CI/DDL/真实平台调用/发布部署，无新增运行SHA或产物。PL01–PL05均部分推进未退出，AF03/AF06/PF08/PF09四主批次仍开放；下一步继续真实宿主和前端生命周期装配、缺失结果回报及产品消费，验证等待用户明确恢复。


连续续补：Runos执行定义在invoke前resolve并核对operation，executed成功后reportOutcome确认acknowledged，回报失败返回unknown+task，不重复执行工具；distributed不报告业务成功。核对上游OperationContract.operation。C1内置探针新增独立customerIdentity绑定，缺失unknown，不再用员工identity替代客户验收。旧页面c1.session名称与客户语义仍需后续内容对齐，未擅改定稿视觉。未运行测试或真实调用，执行闭环仍待工程/产品验证。


## 15:21 PL01/PL03续修 · 外部任务与持久回执固定关联

源审发现executor随机生成task/call ID，进程在上游完成但本地落回执前退出时，恢复方无法从已持久回执还原上游关联。ProbeDefinition.execute增加可选执行元数据，coordinator传入已持久receiptId/requestId；具体执行器以acceptance-<receiptId>确定task/call，恢复宿主可从原回执推导查询目标，无需重跑。此元数据不来自用户样本，不含产品身份或凭据。兼容既有三参数read定义；具体付费executor要求经coordinator调用。另补宿主目标目录条目字段校验，防止缺字段目标进入执行。

未改视觉/页面与参考产品，未测试/类型检查/构建/浏览器/CI/真实调用；无运行证据。权威reconcile具体宿主查询、原请求前端持久保存、产品装配仍未完成；PL01–PL05均未退出，四主批次仍开放。


## 用户本地查看关联能力页面检查点

按用户要求先记录，新增fw12-local-capability-review.md整理18个本地关联页面、入口与检查重点，HTML tracking置顶能力工作台快捷链接。开发站真实宿主/执行adapter仍未挂载，禁用执行或未接入不冒充已通链；资源共享默认未启用。未运行测试/构建/浏览器检查或改变当前浏览器状态，批次开放状态保持。


## 15:51 PL01续建 · 原请求元数据刷新恢复

新增client/diagnostic-recovery.ts，实现Storage日志：每个scope/generation/check/request独立key，写后确认、重复key冲突检查、限体积解析和范围过滤。仅保存请求ID/时间/通道，不保存样本、目标、业务响应或凭据。诊断客户端可选journal在发送命令前先写记录；持久写失败即不发送，提供pendingRecovery和显式acknowledgeRecovery，恢复只列原请求供recover查询，没有自动重跑API。完成记录也保留到消费方确认，避免响应到达后页面刷新丢失最后关联。

当前未将journal接入开发站用户页面，未改定稿视觉/人工状态；具体产品须选择Storage隔离策略和用户切换清理，不把可选端口存在当产品已安装。未测试/类型检查/构建/浏览器/CI；PL01–PL05和四主批次仍开放。


## 用户新规则：优先自动验证、缺能力标规划中、简化交互

平台接入页刷新入口改为自动预检，沿现有report只读采集，不自动运行写入/计费。report缺definition明确verification_planned；目录保留重要c1.exchange/c3.ack并标规划中（平台接口存在，专用验收链未装配），不再显示可执行按钮。实际宿主提供definition时可覆盖静态待办；开发站只读样本也显示真实规划状态。

计量report执行定义复用vxtpl同键回放思路，一次显式执行自动完成首次上报、同事实同幂等键重放、replayed/eventId比对；不需要人工第二次点击。首次成功后回放不可确认返回unknown+原键，不能重跑业务。无eventId契约允许时比较null不伪造平台事件证据；仍不能称完整账务对账完成。人工联调默认显示通过判定，前置条件/步骤/证据收进DS Accordion，减少首次阅读量，原四部分内容完整保留。修正任务语义图标与动作图标的错位。

本轮没有执行真实验证/测试/类型检查/构建/浏览器/CI；用户要求自动化指产品验收能力，不擅自恢复开发运行验证。真实宿主/目录/执行接线、撤权/退出等外部操作接口与权威对账缺口继续记录，四主批次和PL01–PL05均开放。


## 验证工作台常驻双滚动区

用户确认主区配置/执行、右侧常驻观察/恢复设计。DS新增WorkbenchLayout，复用两个ScrollArea，左右2:1独立滚动、无关闭/浮层状态，FW统一引用；原SplitViewLayout是导航形态不适用，本形态有五类工作台复用价值故沉淀DS。主区保留项目/范围/目标/样本/执行；右侧结论优先、真实执行进展、回执恢复与可展开验收要求。删除重复四步横幅与右侧三卡堆叠，大空态缩成说明。进展仅根据实际报告/范围/请求/回执，未伪造中间服务端步骤。未测试/类型检查/构建/浏览器/CI；DS新配方高度暂68dvh，实际屏幕/键盘统一验收待用户恢复，四主批次保持开放。


## 16:24 PL01恢复链续建 · 原请求权威对账

此前verification recover只读取存储回执，无法触发已注册reconcile更新unknown。新增service.reconcile(id,原requestId)，按当前员工/完整范围查原回执，再调用既有coordinator.reconcile并前后复核authority，不重新run、不再次占用执行预算。安全HTTP新增独立POST action=reconcile白名单（员工session/Origin/CSRF仍必需），GET recover保持纯查询；同源客户端提供显式verification.reconcile。没有权威reconcile定义时拒绝，不假设平台存在通用对账端点；查无仍do_not_reexecute。

本轮未修改定稿页面/人工浏览器状态或参考产品，未测试/类型检查/构建/浏览器/CI/真实调用；无新增运行证据。权威平台查询具体适配、前端呈现及产品挂载仍未完成，PL01–PL05和AF03/AF06/PF08/PF09四主批次开放。


## 用户报告页面错误 · WorkbenchLayout公共导出缺失

源码定位：design-ui layout入口已导出WorkbenchLayout，但design-system显式generated-reexports缺少该值，FW从伞包导入得到缺失组件。已同步源码公共再导出（288→289），不改消费者为内部路径。现有生成器只读已构建dist，本轮禁止build，因此没有用旧dist重生成以免覆盖新导出；下次正式构建再由生成器确认。未运行测试/构建/浏览器检查，未声明实际页面恢复已验，等待用户刷新效果。


## 验证工作台改为页面级常驻右侧栏

按用户更正，右侧栏挂到ProductShell body，与左侧导航、main同层，从应用Header下方到视口底部；不再受正文ContentWidthContainer和68dvh局部卡片限制。新增内部ShellInspectorContext提供停靠目标，由DS WorkbenchLayout portal承载，保持同一份工作台状态与事件；离开工作台自动卸载，不留下空侧栏。侧栏无关闭入口，标题固定使用DS h-header-lg（默认56px），标题之外的结论、进展、回执和要求由DS ScrollArea独立滚动。主内容跟随应用main滚动。未运行测试、类型检查、构建或浏览器检查，实际视觉与窄屏行为待统一验收。PL01–PL05及AF03/AF06/PF08/PF09仍开放，无发布或产品采用证据。


侧栏滚动条：DS ScrollArea/ScrollBar新增hint配方，采用2xs宽度（默认4px）、foreground 15%对比度、无轨道边框/内边距，pointer-events-none不提供鼠标拖动；保留原生滚轮/触控板/键盘滚动。WorkbenchLayout右侧栏引用hint，标题仍独立固定56px。仅源码修改，未测试/构建/浏览器检查。


侧栏材质修正：页面级右侧栏底色从card调整为background，与主内容区一致，避免与Header白色材质融为一体；分隔线使用border语义色60%混合，保留浅色分区边界。固定标题继承侧栏底色，56px与独立滚动不变。未测试/构建/浏览器检查。


Header与侧栏分界：DS ShellHeader的card/background实体表面统一增加1px border语义底线，并设置relative z-10使既有sticky阴影可以覆盖下方区域。透明公共页配方保持transparent。应用Header全宽分界不依赖FW局部覆盖，尺寸和侧栏56px标题不变。未测试/构建/浏览器检查。


主内容区滚动条：DS globals-base新增vx-scrollbar-hint原生滚动区域配方（thin、foreground15%、透明轨道、WebKit 2xs宽与隐藏箭头），FW ProductShell main统一引用。保留原生滚动与可访问交互；各浏览器对thin宽度实现不同，不宣称所有浏览器精确4px。未测试/构建/浏览器检查。


按用户最终选择隐藏主内容区原生滚动条（DS vx-scrollbar-hidden），保留滚轮/触控板/键盘滚动；右侧栏细弱提示配方保留。DS ShellScrollFeedback删除按钮、边框、点击滚动和底部文字装饰，改为caret-double-down静态双线箭头，pointer-events-none不阻挡页面；到达底部或无溢出时不显示。旧onScroll仅保留可选废弃类型兼容且不执行，FW删除滚动回调及不再使用的减少动效监听。未测试/构建/浏览器检查，当前效果待人工确认。


## 17:25 PL01/PL02/PL03续修 · 指令快照与可信目标绑定

源审发现同源客户端在异步取得CSRF之后才序列化调用方样本，等待期间输入可被外部改动。本轮改为首次等待前序列化并按UTF-8限制64KB，发出固定字节；report/verification执行响应同时核对check ID与原request ID，避免错误关联。恢复日志严格限制元数据字段和请求/时间类型；同一scope/generation/check/request/channel重复登记保留首次时间，不因新时间字符串误报冲突，跨通道复用仍拒绝。此幂等登记不授予重复执行权限，执行幂等仍由服务端coordinator约束。

可信目标原先只有opaque ID参与持久命令指纹，宿主在准备与执行间若把同一ID映射到另一metric/model/tool，可能改变实际调用目标。本轮新增prepareAcceptanceInput：在服务端按当前授权目录解析selector/operation/version，计算目标语义SHA256并加入命令指纹；executor再次读取授权目录并逐项验证后核对目标指纹，变化即conflict，不调用平台。runtime组合已切换到此机制，七个exercise定义revision升为2，旧revision回执不冒称新定义已核验。不向浏览器暴露selector或加入产品身份/密钥。独立直接组装executor的宿主也必须调用新prepare函数，parseAcceptanceSample仍只负责业务样本解析。

实际未安装宿主路由/凭据或修改参考产品；无真实平台调用、测试、类型检查、构建、浏览器检查、CI或发布。目标回溯仍需要宿主保留原授权目录/历史版本，receipt只有完整输入摘要而非敏感原样本；不宣称未知请求已具备全部权威查询适配。PL01–PL05均未退出，AF03/AF06/PF08/PF09四主批次仍开放。继续真实宿主绑定、C1换票/ACK专用验收、前端恢复接线与产品采用。


侧栏总标题字号：DS WorkbenchLayout从text-heading-default（默认18px）改为text-title-sm（默认14px、title字族vx-font-sans、semibold），不单独覆盖字重/字体，继续随字号偏好缩放。56px标题栏高度保持。未测试/构建/浏览器检查。


## 平台接入标题层级与侧栏内部文字整体收敛

纠正上一轮仅改侧栏总标题的遗漏：侧栏执行结论/执行进展统一DS SectionHeader title-sm（默认14px）及sm图标，结论文字从title-default改body正文，协议折叠标题同步title-sm，正文与辅助说明沿用body默认/小号，保留56px常驻总标题。接入总览领域卡与预检/人工联调卡使用Title default（默认16px）；接入预检、真实调用、人工联调、回执、实施路线、工作台段落使用Heading default（默认18px），消除h2隐式lg放大。继续复用DS SectionHeader的family/size公开配方，不写px、字体或字重覆盖；页面ViewHeader一级保持原层级。未测试/类型检查/构建/浏览器检查。


## 持续平台接入实现 · C1换票、C3ACK及工作台纵向链路

本轮完成源码：C1用户换票探针调用既有可信运行时，不泄露票据；C3新增ACK专用执行器，宿主已提交效果账本→精确workspace预授权→ACK→账本复核，未提交拒绝。传输新增expectedContext固定异步授权前的范围；商业客户端新增matchesWorkspace验收前断言及回显核对。Runos预检升级manifest+完整分页目录，revision2。C1.exchange与C3.ack移出静态规划中但实际宿主缺失仍未接入。

页面补八种执行项专用DS表单、DS确认、原请求持久列表/选择/恢复/权威对账/确认已读，canReconcile由服务端推导，同步锁和取消防旧响应污染；页面进入只自动预检，不运行写入或付费操作。复杂工具参数与小型解析页仍采用受限JSON；真实宿主、目录、成本主体、预算、CSRF和journal隔离尚未安装。

详细文件、模块边界、未验与缺口见[本轮交付清单](fw13-platform-integration-progress.md)。未运行测试/类型检查/构建/浏览器/CI/真实调用，无新增验证SHA/产物；未修改参考产品或发布。PL01–PL05均未退出，AF03/AF06/PF08/PF09仍四主批次开放。


## 17:57 PL01续修 · 预算授权幂等范围隔离

源审发现PG预算尝试表以partition/scope/subject/definition/request为键，但缓存granted没有绑定generation、bindingRevision、definitionRevision及策略/窗口。Coordinator回执以generation隔离，若新generation复用旧requestId，旧预算grant可能被当作新执行许可；旧记录快速返回分支也漏了提交前live权限/策略复核。

本轮在attempt新增authority_fingerprint，覆盖完整opaque context、主体、定义版本、策略版本/额度/周期和窗口；重复原请求只在摘要完全匹配时复用预算判定，否则conflict，避免跨范围版本或新窗口复用许可。缓存分支和新分支都在COMMIT前复核live scope/actor/policy。增加输入快照及策略revision类型/控制字符检查。schema helper提供ADD COLUMN IF NOT EXISTS；未执行任何DDL，旧行缺摘要时拒绝复用，不回填伪造授权。预算表升级未安装前查询失败关闭；需要在恢复工程验证时覆盖新建/升级路径。

未改页面/视觉/参考产品，未测试/类型检查/构建/浏览器/CI/真实调用/DDL/发布，无新增运行SHA/产物。宿主必须把权限/预算策略变化反映到可信authority stamp，当前真实装配仍未完成；PL01–PL05与AF03/AF06/PF08/PF09均开放。


## 平台接入持续实施 · 真实目录与PG统一装配

新增catalog.ts：Atlas caller模型/endpoint目录生成opaque目标，嵌入/重排按类型筛选；Runos完整discover后对本地许可能力resolve固定版本/operation，再次授权；C3 metric从权益quota_pools读取，counter/gauge用途由宿主allow明确判定。ACK已提交fixture与无法从协议发现的parse路由由宿主additional登记，不猜测模型类型。没有浏览器selector或具体产品注册身份配置。

修复Atlas把endpoint当taskProfile，新增selectorKind并纳入目标指纹。Atlas三项定义revision3；ACK revision1，其余revision2。JSON/SSE/A1/A2/A3显式模型回包核对请求modelCode。verificationHTTP对OperationsHttpSecurity拒绝正确返回403。

新增createCatalogPlatformAcceptanceRuntime绑定同一目录prepare/targets，createPostgresPlatformAcceptance实际装配PG store/预算/安全HTTP与统一actor/scope来源，自动预检也逐definition调用allow并前后复核。捕获session的ports须每请求构造，只共享PG pool；返回migrationSql交产品流程，不执行DDL。尝试预算不是费用授权，paid仍须真实cost subject及平台预算。

未改视觉/浏览器状态、参考产品，未测试/类型检查/构建/浏览器/CI/真实调用/DDL/发布。实际宿主session/vault/验收scope/成本主体/账本/CSRF仍待接线；Atlas工具/reasoning专项、Runos权威查询/Skill实际执行、大文件未完成。PL01–PL05均未退出，AF03/AF06/PF08/PF09四主批次开放。


## 开发浮动导航收敛为板块间切换

按用户反馈，统一修改目录源生成器和shadow浮动导航：用户/运营功能页面各合并为应用外壳单入口，板块内页面依自身侧栏/Launcher/Tab导航；移除浮动目录中可经header到达的帮助/AI与验证子页；历史六页按端合为一个外壳入口。独立公共入口、准入流程、无法直接切换的门禁状态、布局样例与公共参考保留。目录routePrefixes把细分页面/查询参数归属到外壳高亮，上一项/下一项按收敛目录走。当前场景反馈继续绑定真实URL，保留既有localStorage记录；未改面板展开/隐藏策略，不影响产品路由或页面功能。已同步本地catalog.json/navigator.js与HTML文档副本。未测试/类型检查/构建/浏览器检查。


## 18:27 接口续建 · Atlas工具/推理续接专项与HTTP授权围栏

新增atlas-conversation.ts并接入Atlas chat/model执行器。样本可选scenario=tool-roundtrip或reasoning-continuation：前者强制模型调用唯一内置echo函数、校验参数、以原toolCallId回送确定结果，再检查最终回答；没有产品工具或外部动作。后者保留首轮完整opaque reasoning envelope，在第二轮assistant历史原样续传，不把推理内容放入回执。JSON/SSE均通过既有客户端，SSE必须等done+[DONE]才组装历史；流文本/工具数有界，两轮共用原持久task并使用确定turn请求ID，不自动重试。

两次模型调用必须在首个调用前由宿主permitConversation为整个两调用/每调用Token上限保留真实成本预算；未提供或非true拒绝，不用一次probe尝试额度冒充两次费用授权。两轮调用前后重新解析授权目标并核对指纹；缺推理包/工具不匹配只记专项失败，不调用未知外部工具。chat/model定义revision4，data仍3；现有前端表单没有暴露scenario选择，本轮保留人工页面视觉，需要后续获授权页面批次再接选项。真实预算与模型能力尚未挂载，故不宣称专项验收完成。

共享OperationsHttpSecurity补15秒有界等待、request取消、会话快照、authenticated/CSRF严格true、Origin/CSRF之后再次读取会话并核对完整scope与可选sessionRevision，避免授权等待期间换会话/范围。sessionRevision未提供的旧宿主只能校验context，需真实宿主提供稳定session/权限版本，不把可选字段当已安装。

未改视觉/浏览器状态或参考产品，未测试/类型检查/构建/浏览器/CI/真实调用/DDL/发布；新增源码没有运行证据。PL01–PL05与AF03/AF06/PF08/PF09四主批次仍开放，下一步继续宿主成本/会话接线、Runos权威恢复与文件流程。


## 用户要求立即继续 · 工作台专项、Runos规范校验与图片解析

本轮完成源码链：Atlas专项scenario已接页面；Runos真实inputSchema只读describe从catalog/service/HTTP/client贯通至工作台，按规范编译Ajv校验输入/输出，固定版本/调用归因及契约指纹。供应方不明确失败和回报未确认保持unknown；Skill分发与业务执行结论分开。修复canReconcile元数据此前丢失的问题。

图片解析由手填小Base64 JSON改为DS文件输入，1–4张PNG/JPEG/WebP各1MiB，前后端校验签名、规范Base64和页号；选图只本机组样本，确认后提交，parse专用输入上限8MiB、样本6MiB，其他探针保持64KiB默认。没有新增平台files端点或接受任意imageRef。

新增ajv精确8.20.0及同源Runos锁定的依赖摘要；首次pnpm add锁解析过慢已中止，保留原锁内容后仅合入Ajv依赖条目，随后pnpm install --ignore-scripts --offline --frozen-lockfile --filter @vxturestudio/app-framework-server成功（锁一致、13项、31.9s）。这是依赖安装，不是测试/构建/类型验证，未运行脚本或访问浏览器。

[FW剩余及上游需求](fw14-framework-remaining-and-upstream.md)记录Runos只读原请求查询当前仅管理审计面可用、Atlas/C3原请求权威查询缺口、受控文件策略；不跨权限消费、不重新执行冒充恢复。FW动态Schema字段生成仍未完成，有界图片不是完整PDF/Office处理。未测试/类型检查/构建/浏览器/CI/真实调用/发布，五PL及四主批次仍开放。


继续补齐Runos按规范填写：常见对象Schema生成字符串/数值/布尔/枚举/必填字段，数组/对象用JSON控件，提供按规范/JSON切换，复杂组合Schema回到完整JSON输入，同一服务端Ajv校验。目标或scope切换重置原参数，规范加载失败阻止执行；无新手写DS布局。本轮FW剩余/上游边界见fw14，不把尚未运行的输入和文件交互当已验。


## 19:04 非视觉源审续修 · 审计查询与导出完整机制

ProductAudit查询/导出此前未接request.signal，底层store/access不返回可长期挂起；授权结果也未快照、allowed仅按truthy。新增可选signal且HTTP传入取消信号，单页15秒/整份导出60秒总等待上限，逐页和最终授权复核使用同一有界signal；读操作即使宿主忽略取消也不释放晚到数据。授权/页面快照、allowed严格true、资源集合限量去重排序，时间字段严格字符串且长度有界。单页重复ID、非法游标和空页带nextCursor拒绝，避免无进展扫描。

CSV公式中和从仅行首=+@-扩展至前导空白再公式符，防止带空格前缀的事件文本落入电子表格执行。查询输入在首次await前安全快照；导出仍整份结果在授权稳定后返回，不流出半份数据。只读源码修改，不修改页面或参考产品；未测试/类型检查/构建/浏览器/CI/真实调用，无新增运行证据。四主批次与PL01–PL05未退出，仍继续其余FW机制收口。


## 仓内链路收口继续 · 原请求自动观察与配发公共内核

工作台对running/unknown原requestId增加最多六次纯查询轮询（首个1.5秒、间隔3秒、单次10秒），仅调用recover，不自动reconcile，更不重发业务或付费操作；scope/check/请求变化取消。新增retainDiagnosticObservation合并并去重同请求记录，已确认终态不被迟到running/unknown或更旧结果覆盖。probe读取回执补存储读取后authority复核，authority先快照并严格allowed=true。

旧配发接收器拆出createBoundProvisioningReceiver公共机制：只接opaque namespace/environment及宿主签名验证/归属绑定，不接productCode、HMAC密钥或OIDC配置；共享原inbox/claim/seq/tenant/效果幂等/ACK/列表对账实现。宿主不得改写签名事件；深快照比较完整payload，执行效果与ACK之前再核对live归属。签名验证给字节副本且有界等待；列表物化只许添加application归因，不能更改已有事实。新增createRegisteredProvisioningRuntime将此内核与registered transport直接组合，未挂载路由/轮询/DDL。

历史createProvisioningReceiver改为deprecated兼容桥复用同一内核，旧产品调用未切换所以没有删除公共API；旧createCustomerDeliveryClient和OIDC产品装配仍需迁移收口，不把新入口存在当旧身份/配置路径已全清。新增/旧路径差异记录明确，不新增参考产品修改。

仅源码与文档，未测试/类型检查/构建/浏览器/CI/真实调用/发布；全部新增结构尚无运行证据，PL01–PL05及AF03/AF06/PF08/PF09均未退出。


继续收口旧用量投递：新增createRegisteredCustomerDelivery(namespace,host)，通过host.usage为原持久workspace/end-user事实解析注册transport与commercial client，不持有productCode/baseURL/OIDC配置；校验stable通道、customer平面、live matches，并传expectedContext锁定授权前范围，回包前再复核归属与scope。复用原幂等键，回包不明确或范围变化保持unknown。list/ack复用registered provisioning adapter，非第二套HTTP协议。

flushUsageOutbox改接最小namespace/report协议，新适配器可直接消费既有UsageOutbox与失效回调；原createCustomerDeliveryClient标deprecated兼容。没有删除旧消费者或修改参考产品；旧OIDC/config装配仍是待迁移兼容区，不能声称全仓已无历史产品配置。示例仅导出公开包新装配入口，未使用跨仓源码。


## 19:34 非视觉源审 · provider认证与实时策略围栏

verifyProviderRequest新增request取消/15秒总等待上限，覆盖宿主verification、JWKS/JWT验签和registration/revocation检查；不因宿主忽略signal永久挂起。显式投影issuer/audience/scope/keys/operationsEnabled，字段类型与布尔严格校验，认证结束再取verification配置比较，含可选revision，防异步期间换验证策略。未提供revision的宿主仅能比较原显式配置字段，不宣称完整撤权版本绑定已安装；keys函数不按引用比较，避免正常JWKS resolver包装或密钥轮换误拒绝。原issuer不改写、RS256/act/mode/短期票/成本主体与workspace隔离保持。

provider reader的租户归属和撤销检查均改为必须返回true，拒绝truthy异常结果；授权查询仍为只读、非计费，前后scope/可见集复核后才释放整份结果。没有增加平台端点、凭据或具体产品身份配置。

未改页面/浏览器状态/参考产品，未测试/类型检查/构建/浏览器/CI/真实调用/发布，无运行证据。四主批次及五PL子批次仍开放；继续仓内身份/权限绑定审阅。


## 用户要求一个批次彻底完成 · PL-FINAL规划建立

建立fw15-platform-integration-final-batch.md，将PL01–05仓内余项归集为单一PL-FINAL清单PFN01–10，包含真实差异、OIDC/兼容区、全部协议、治理依赖、完整宿主装配、页面闭环、清理、统一验证和最终交付。当前任务均待本批复核，不把既有源码自动勾为通过。后续优先按此单一清单执行，保留历史义务与四主批次。用户本次要求规划，不恢复此前暂停测试/构建/浏览器/CI的约束；先做PFN01–08，只有PFN09–10证据满足才称本批完成，禁止仅源码新增就宣称仓内全完。


## PL-FINAL获批开始 · PFN01基线与PFN06浏览器装配

用户明确批准。新增fw16逐check ID来源/definition/恢复矩阵和旧OIDC/app/delivery/provisioning调用图；将仓内差异和宿主/上游缺口分开，初始任务不自动通过。新增/client createAcceptanceBrowserRuntime，完整组合同源client、CSRF、用户分区持久journal与页面adapter；enter(principalPartition,scope)后取得当前adapter，换用户/范围取消旧client且旧adapter拒绝再用，晚到响应通过epoch丢弃。clear先使旧client失效，再可选择删除当前用户分区记录，删除失败不恢复可执行状态。dispose不清其他用户或产品草稿。opaque partition不是注册身份/密钥，namespace与partition长度匹配日志约束。

新增examples/vxtpl-integration/acceptance-browser.ts只用公开/client；宿主须在enter后替换页面adapter，不能用稳定旧adapter跨用户。未改变开发站当前未绑定状态，未运行测试/类型检查/构建/浏览器/CI，不发布，不修改参考产品。PFN02及最终消费者仍未完；PL-FINAL进行中，四主批次和五旧PL义务保持。


## PL-FINAL · PFN02＋PFN06身份与服务端装配源码

日期：2026-12-10。状态：源码已新增和重构，未运行类型检查、测试、构建、浏览器、CI或真实平台调用；不作为批次验收证据。



共享App Web处理器从注册配置中提取；兼容App调用同核。新增createBoundOidcClient/createBoundWorkforceAuthority/createBoundProtocolRuntime，保留单一协议实现。新增registered客户准入、registered acceptance请求级服务端、public identity/server/browser装配示例；标准预检和目录支持独立客户验收scope并复核员工授权。新增commercial.access固定已有路径；vxtpl定向源码来源已读，platform仓路由未找到，部署版本未验。所有实现未测试/类型检查/构建/浏览器/CI/真实调用，未发布，不改参考产品。完整迁移手册[fw17](fw17-identity-and-consumer-assembly.md)。本批仍进行中，四主批次及旧PL义务保留。


## 20:19 自动续建 · PFN03/PFN06实时授权与有界等待源审

继续PL-FINAL，没有改页面、样式、浏览器状态或参考产品。源审修正四处机制：

- registered验收装配：员工authority复制为有界不可变快照，校验workforce/subject/stamp；读取实际验收context前后再次核对员工授权，防宿主复用并原地修改同一个对象使旧比较基线跟随变化。已有独立验收范围固定和check级范围围栏保持。
- registered用量投递：整个client.report也进入15秒有界等待；即使定制客户端忽略AbortSignal也不会永远阻塞outbox。请求已交付后超时仍为unknown，保留原fact幂等键，不主动重跑业务。
- C2权益与缓存：绑定匹配、CAS写入和缓存版本围栏必须严格返回true；异常truthy值不当作成功。
- C3水位/ACK：响应产品归属匹配使用lease.signal有界等待；产品及预期工作区匹配必须严格true，拒绝错误类型。命令发出后的结果不明仍沿既有unknown恢复语义。

只做源码编辑和逐段阅读，未运行类型检查、测试、构建、浏览器、CI、真实平台调用、DDL或发布。四文件SHA256更新在fw06-source-checkpoint.json；本批状态仍为进行中，不以本轮安全修补替代PFN03/PFN06整体验收。

后续仍按PL-FINAL复核C1/C2/C3/Atlas/Runos/provider及治理依赖、页面异步与旧入口清理；PFN09暂停、PFN10未关闭。UP01–UP04上游查询/文件策略缺口保留；AF03/AF06/PF08/PF09四主批次仍开放。当前无需用户操作。


## 用户要求规划下一步 · PL-FINAL执行段安排

新增[fw18下一步执行计划](fw18-next-execution-plan.md)：先A身份商业闭环及完整公开包消费者，再B智能服务/provider/治理依赖，再C非视觉页面逻辑及清理，D统一验收继续暂停。A1–A6列明端点来源、身份、C2、C3、消费者与迁移契约任务及源码退出要求。本轮仅规划与台账同步，未新增机制实现、未执行验证，未改变四主批次和参考产品只读范围。


## 执行段A获批推进 · 身份商业闭环与统一消费者

新增createRegisteredPlaneApp包内身份组合，示例identity仅转导出；新增createCustomerLifecycle组合效果→失效→ACK和report→失效→确认，新增C2 opaque工作区缓存分区与后台失效。product-server以公开包构建客户/员工/验收/webhook/worker统一根。客户bound OIDC复用现有中央session/status，active=false且不加后台轮询；JWT后/准入后/profile后重读本地session，刷新写回前核绑定，中央注销失败仍完成本地退出。ACK pin context/workspace，PG outbox有界等待及严格回执确认。

原平台锁定快照找到product-access及员工运营路由；当前平台无这两份路由但有新版stable seq ACK，明确记UP05版本兼容性，不推断部署可用。来源、API、实际完成及余项见[fw19](fw19-identity-commercial-consumer.md)。A2请求驱动状态调度、A4租约/事务源审、A5具体完整离线宿主仍需继续；本段未全部完成。

未改视觉/本机检查状态/参考产品，未运行测试、类型、构建、浏览器、CI、真实调用或DDL，未发布。源码摘要更新；PL-FINAL继续，四主批次开放。


A2追加源码：bound OIDC中央状态使用next_check_at请求驱动调度、同会话single-flight、1024项上限、token到期/60秒封顶，仅保存session/token哈希与时间。绑定核对前后进行，失败清缓存、dispose清理；不创建后台轮询。仍未运行验证。fw19已同步，完整兼容复核、A4事务/租约、A5具体离线宿主余项保持。


## A4/A5 · 配发租约与持久事务源码

新增owner原子续租，效果前/失效后/ACK前检查；首选lifecycle必须支持renew，失去claim不ACK。新增PG UsageOutbox同业务事务record及完整事实/首次回执围栏、PG配发效果tenant/seq/effect持久事务。旧flushUsageOutbox有界读取/逐条处理与取消，drain坏记录逐条隔离。persistent-product-server组合PG/Redis并仅提供业务事务record；offline-storage-fixture为具体存储夹具源码，非完整模拟身份/平台。记录[fw20](fw20-persistent-lifecycle.md)。未运行测试/类型/构建/数据库/Redis/浏览器/CI/真实调用/DDL，未发布，未改视觉或参考产品。完整协议宿主、packed及兼容验收仍未完；四主批次开放。


## 20:57 · A2/A4持久事实源审

按已授权范围继续，不改变视觉或本机检查状态。本轮静态审阅修正：

1. PG配发效果强制effectKey为sha256([namespace,event.id])，与receiver唯一规则一致，防同一事件因调用方误传新key而再次执行无seq业务效果；已有完整事件指纹拒绝同ID改内容。
2. PG用量pending读取同时核对行workspace_id/idempotency_key与JSON fact归属、完整载荷指纹及limit；不能从损坏行释放另一个范围的用量事实。
3. App serverContext在放行前核对JWT exp及ServerSession.accessExpiresAt严格未到期；JWT验签时的时钟容差不再等同于业务可继续使用已到期access token。
4. commercial ACK把外部expectedContext在异步授权前解析为不可变投影，防调用方对象变更影响原请求范围。

仅源码修正，未运行测试/类型检查/构建/数据库/浏览器/CI/真实调用/DDL，未改参考产品或发布。文件哈希已更新；本批继续进行，四主批次开放。完整正向协议宿主、packed验收和平台UP05仍未完成，无需用户操作。


## 用户要求下一步规划 · A段收口与B段贯通

更新fw18当前执行安排，明确N1完整离线协议宿主、N2入口接线/持久恢复、N3兼容API迁移表、N4平台版本矩阵为最近交付；之后N5 Atlas、N6 Runos/provider/治理、N7非视觉页面闭环及源码冻结。不是新增独立批次，均回填PFN。现有存储夹具不算完整协议宿主；当前禁止执行任何验证。只更新计划与HTML，未声称新增实现，四主批次不变。


## 用户批准完成A段 · N1–N4源码交付

新增offline-protocol-service显式loopback模拟IdP/商业端点及offline-product-host，将真实公开consumer/PG/Redis/双平面session/本地权限/CSRF/目录/PG账本/回执/browser bootstrap连接。仅examples生成临时密钥和注册，Framework不保存身份/密钥。模拟响应offline-only，不注入现有展示站。增加consumer close等待已登记请求/worker，失败构造清理。旧delivery手写fetch替换为registered HTTP/transport同核，保留兼容投影和错误。

fw21冻结N1完整协议宿主、N2接线/恢复/停止、N3兼容迁移、N4平台版本矩阵；A段按源码交付完成/运行待验记账。未运行测试/类型/构建/数据库/Redis/浏览器/CI/真实调用/DDL，未改参考产品或视觉，未发布部署。UP05外部待确认；B/C及PFN09/10仍未完，四主批次开放。


## B段继续实施 · 智能服务与PG治理组合

用户要求下一执行段B。本轮统一所有计费验证permitExecution（目标/输入指纹/调用数/Token），在registered授权前后核员工authority；Atlas目录目标含合同摘要、调用后复核；Runos Skill无完整性元数据记unknown。新增OIDC exchangeResource复用T1同核aud/act/scope/用户/工作区核验。provider再验JWT及verificationRevision后释放整份结果；可见集和权限/配置strict true。

新增/operations createPostgresProductGovernance，同一PG本地角色/配置/审计及HTTP；同一离线宿主增加智能协议服务、对应audience票据、审阅bootstrapRole SQL、角色配置stamp和模拟费用目标/call/token围栏，provider真实reader只读路径。Atlas revision5/Runos4，旧回执不重跑。详情[fw22](fw22-intelligent-governance.md)。未运行类型/测试/构建/数据库/Redis/浏览器/CI/真实调用/DDL，未改视觉/参考产品，未发布部署；真实成本主体和上游缺口未解，B最终矩阵、C及PFN09/10仍开放，四主批次不变。


B段交付补充：fw22已形成逐check ID客户端/费用/执行/持久回执/恢复矩阵，N5/N6按源码交付、运行待验记账；模拟请求日志仅保留2048条安全task/request/operation摘要，不含prompt、image或reasoning。C及PFN09/10继续开放；实际平台/费用/产品采用无新增通过证据。


## 21:38 · C段开始源审：同源adapter生命周期与报告恢复

读取最新日志与未提交client源码后，继续既有PL-FINAL C段非视觉工作。本轮修正：

- acceptance browser adapter补齐report通道recover/pendingRecovery/acknowledgeRecovery；此前仅verification通道完整暴露，report journal虽已记录却缺统一adapter恢复入口。report与verification恢复列表各按channel筛选，不重复执行原操作。
- 相同用户/范围/generation重复enter不再无条件取消当前请求或替换adapter；真正范围变化仍使旧adapter失效。scope快照在clear/dispose/换用户时清理。
- withClient错误路径也核对epoch；换用户期间旧请求失败统一成为stale，不把前一用户的unknown/error落到新用户结果区。
- 客户端在写journal前拒绝已取消signal；verification.run必须显式confirmed=true，report.run检查确认字段类型，避免确认缺失或未发起就生成错误恢复元数据。取消发生在实际派发后仍保留原请求恢复语义。

仅修改非视觉client机制，未操作浏览器或当前人工页面；未运行测试/类型/构建/CI/数据库/真实调用。源码哈希已更新，不能认为上述行为已运行通过。C段其余页面动作/异步终态/兼容文档清理与PFN09/10仍未完成；四主批次继续开放，无需用户操作。


## 用户要求C阶段详细规划并审批

仅只读核对现有页面/client/recovery源码并新增fw24 C01–C09审批清单，更新HTML及当前状态；未新增C代码修改。21:38源审改动作为已有未验基线保留。按最新用户审批要求，已通过automation_update将15caddfa-248b-4ff4-9323-2952b57227b5设为PAUSED并取得返回确认，防审批前自动续建。审批对象为整段源码任务及边界，不自动恢复测试/类型/构建/浏览器/CI，不发布或改参考产品；四主批次开放。
