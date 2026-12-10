# 平台接入本轮交付与继续实施清单

2026-12-10。本轮仅源码实施；没有运行测试、类型检查、构建、浏览器、CI、真实平台调用或部署。Git基线775b0d789e5313c6110df37f649527416a4fef20，本轮为未提交工作树，不能借用该基线历史验证。精确文件摘要见[源码检查点](fw06-source-checkpoint.json)。

## 本轮实际实现

| 链路 | 本轮源码交付 | 实际边界与剩余 |
| --- | --- | --- |
| C1 用户换票 | 标准探针通过已有CustomerProtocolRuntime.exchangeObo调用真实换票机制；核对主体、组织、工作区、audience/mode/scope/有效期；报告目录映射已补 | 宿主需要独立授权的客户验收会话；凭据/票据只在宿主及既有协议运行时使用，不进入输入、日志或回执；真实会话/撤销联调未验 |
| C2 权益读取 | 既有单项/批量、上下文校验机制保持 | 本轮没有新增运行证据；实际授权工作区/租户范围与平台联调未接 |
| C3 开通ACK | 新增第八个专用执行器；从宿主已提交效果账本读取workspace/seq/delivery/revision，拒绝浏览器自报开通；平台ACK后重新读账本复核；工作台入口映射到计量验证 | 必须提供provisioningFact、精确工作区绑定的commercial客户端和matchesWorkspace；此执行器不替产品执行开通业务，不证明平台ACK与业务事务跨系统原子性 |
| C3 计量/额度/水位 | 既有三个具体执行器；本轮补数量/事实键/预期拒绝/采集时间等专用DS表单 | 事实登记合法性、用量账务对账与隔离验收预算仍需宿主接线；不是任意输入即可信业务事实 |
| Atlas | JSON/SSE、按模型/路由与A1/A2/A3既有执行器；本轮补提示词、Token上限、返回方式及嵌入/解析/重排表单 | 工具调用/reasoning续接专项样本、完整文件上传/大图解析、真实目录/预算及流式逐事件页面仍需继续 |
| Runos | 预检从manifest扩展为manifest+完整分页枚举，核对total/重复/游标由现有客户端完成，探针revision升2；执行参数使用JSON对象字段 | 工具输入schema动态表单、Skill交付后实际执行、权威任务结果查询适配仍未完成；分发成功不当作业务执行成功 |
| 请求/恢复 | 固定字节请求、原requestId相关性；工作台加入持久原请求列表、选择恢复、本地回执查询、权威原请求对账、确认已读；日志损坏时阻止新执行 | 同源客户端只在宿主选用它并配置journal后持久生效；当前开发站仍无真实执行宿主、员工成本主体/预算/CSRF挂载；具体上游权威lookup仍由宿主提供 |
| 页面结构 | DS FieldGroup/Field/FieldLabel/Input/NativeSelect/Textarea替代单一自由JSON框；DS DialogForm替代原生确认；维持常驻右侧栏和已确认视觉；进入页面只自动预检 | 没有执行页面效果或工程验证；工具参数/解析页面的复杂数据仍采用受限JSON，不冒称完整schema编辑器 |

## 范围和并发补强

- PlatformCall新增expectedContext，只在本地传输层使用，不发送平台；ACK在异步工作区授权前固定上下文，实际dispatch前必须匹配，避免范围切换后向新范围写入。
- CommercialBinding增加可选matchesWorkspace，专用ACK验收强制提供并在发出前通过；回包再次核对workspace和既有平台product绑定回显。
- 工作台同步操作锁阻止同一渲染周期重复发起；检查项/范围/adapter切换取消旧请求，旧响应不写入新工作台。
- canReconcile由服务端定义是否注册reconcile推导；页面只有读取到支持能力后才展示权威对账操作，不凭一个前端方法假设平台有通用对账API。
- C1 exchange与C3 ACK已有专用源码机制，移出静态“规划中”；开发站未装配时仍显示“未接入”。宿主缺少其他定义时report仍保留verification_planned。

## 文件入口

- [标准只读预检](../../../packages/framework-server/src/integration/standard.ts)
- [专用执行器](../../../packages/framework-server/src/integration/executors.ts)
- [可信验证服务](../../../packages/framework-server/src/integration/verification.ts)
- [商业客户端](../../../packages/framework-server/src/platform/commercial.ts)
- [传输上下文](../../../packages/framework-server/src/platform/transport.ts)
- [工作台页面](../../../packages/framework/src/pages/CapabilityVerificationWorkspace.tsx)
- [能力表单](../../../packages/framework/src/pages/VerificationSampleFields.tsx)
- [同源诊断客户端](../../../packages/framework/src/client/diagnostics.ts)
- [原请求日志](../../../packages/framework/src/client/diagnostic-recovery.ts)

## 接下来按依赖继续

1. PL01：真实宿主装配员工session、CSRF、acceptance scope、journal用户隔离及PG回执/预算，具体路由挂载；开发站不伪造已接入。
2. PL02：接入独立客户验收会话、C2授权范围、C3已提交账本与精确工作区客户端；业务事实登记/ACK效果事务接口需要产品给出可靠实现。
3. PL03：Atlas目录与预算→结构化样本→JSON/SSE→权威结果；Runos目录/operation/schema→执行/回报→原任务结果。补工具/reasoning专项与大文件流程。
4. PL04：provider按需接入；vxtpl依赖切到可审阅FW包，反向删除重复实现。尚未修改参考产品，没有实际采用证据。
5. PL05：用户恢复后统一跑工程/故障恢复/产品验收并记录精确SHA、CI及产物。当前禁止运行，不以源码审阅替代。

五个PL子批次均未退出；AF03、AF06、PF08、PF09四主批次仍开放。本轮没有新增平台接口需求的臆造实现；若平台缺少任务/计量权威查询或跨产品退出控制接口，保持显式缺口，不用重新执行冒充结果查询。发布与人审独立保留。


### 17:57 预算机制续修（源码未验）

PG预算尝试增加authority_fingerprint，绑定完整context/主体/定义版本/策略及窗口；旧grant跨generation或策略变化不再复用，缓存返回同样做COMMIT前live复核。schema helper增加兼容ADD COLUMN，未实际执行DDL；旧行无指纹拒绝复用。宿主策略变化仍须同步authority stamp。详见实施日志与验收矩阵。


## 继续增量：真实目录与统一持久装配

新增catalog.ts，从Atlas、Runos、C2读取实际目录，经本地策略求交；Runos固定版本；Atlas endpoint/model/taskProfile分开且显式模型回包一致。新增目录runtime及postgres-runtime.ts，实际组合PG回执/预算/安全HTTP/统一authority，自动预检逐项授权。返回迁移SQL不执行。当前仍未真实宿主挂载/运行验证，无产品采用或发布证据。


### 18:27 专项源码增量

Atlas工具echo双轮、opaque reasoning续接已接执行器，JSON/SSE沿既有客户端；首轮前强制整个两调用成本预算与每轮目标复核，未接预算时拒绝。chat/model revision4。页面尚未暴露scenario，真实宿主与运行证据均缺。共享HTTP安全加有界授权/取消、严格布尔、会话前后复核及可选sessionRevision。未更改人工页面状态。


## 最新覆盖前文剩余项

Atlas专项已接工作台，Runos Schema只读查询/前后校验/版本/指纹已贯通，图片解析新增有界文件选择与完整载荷链。Ajv锁与离线ignore-scripts安装成功；仍没有工程或真实平台验证。具体FW余项和已核查的上游权限/查询缺口见[最新清单](fw14-framework-remaining-and-upstream.md)，前文“专项没有UI”及“解析只能小型手填JSON”为历史，已被本轮源码替代。


### 19:04 审计机制源审

补齐审计单页查询/整体导出有界取消、授权与页面快照、严格布尔、资源集合与分页完整性，以及CSV前导空白公式保护；HTTP传递request.signal。未改视觉、未运行验证，不改变批次退出状态。


### 仓内收口继续

补原request自动只读轮询与终态单调合并，probe.read补后置授权；新增无密钥/产品配置的配发共享内核及registered组合，旧接收器成为deprecated同核桥。仍有旧delivery/OIDC装配迁移与统一验收待办，不声明全仓完成。


### 本次继续完成的迁移入口

新增registered用量投递，保留原UsageOutbox存储/幂等事实/失效确认并经宿主校验stable/customer/workspace/end-user与完整context。新配发内核不接收密钥/产品配置，旧API仅作deprecated同核桥。旧OIDC产品装配、参考消费者迁移与运行验证仍未完成，不能把这次适配入口当采用证据。


### 19:34 provider源审

补provider认证总等待上限、取消、显式验证配置快照/前后复核与可选revision；reader归属/撤销要求严格true。未改视觉或执行验证，缺宿主revision时不宣称完整策略版本围栏。


## 20:19 自动续建 · PFN03/PFN06实时授权与有界等待源审

继续PL-FINAL，没有改页面、样式、浏览器状态或参考产品。源审修正四处机制：

- registered验收装配：员工authority复制为有界不可变快照，校验workforce/subject/stamp；读取实际验收context前后再次核对员工授权，防宿主复用并原地修改同一个对象使旧比较基线跟随变化。已有独立验收范围固定和check级范围围栏保持。
- registered用量投递：整个client.report也进入15秒有界等待；即使定制客户端忽略AbortSignal也不会永远阻塞outbox。请求已交付后超时仍为unknown，保留原fact幂等键，不主动重跑业务。
- C2权益与缓存：绑定匹配、CAS写入和缓存版本围栏必须严格返回true；异常truthy值不当作成功。
- C3水位/ACK：响应产品归属匹配使用lease.signal有界等待；产品及预期工作区匹配必须严格true，拒绝错误类型。命令发出后的结果不明仍沿既有unknown恢复语义。

只做源码编辑和逐段阅读，未运行类型检查、测试、构建、浏览器、CI、真实平台调用、DDL或发布。四文件SHA256更新在fw06-source-checkpoint.json；本批状态仍为进行中，不以本轮安全修补替代PFN03/PFN06整体验收。

后续仍按PL-FINAL复核C1/C2/C3/Atlas/Runos/provider及治理依赖、页面异步与旧入口清理；PFN09暂停、PFN10未关闭。UP01–UP04上游查询/文件策略缺口保留；AF03/AF06/PF08/PF09四主批次仍开放。当前无需用户操作。
