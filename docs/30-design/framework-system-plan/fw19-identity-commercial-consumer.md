# 执行段A · 身份商业闭环与消费者进展

> 最新交付见[fw21](fw21-a-source-delivery.md)：完整A段协议宿主已补源码。本文保留当时实施与未完记录；所有运行验收仍未执行。

日期：2026-12-10。当前为源码实施与静态审阅，未执行测试、类型检查、构建、浏览器、CI、真实调用、DDL、发布或部署。产品参考仓只读，现有视觉与本机人工检查状态未变。

## A1 · 权威源码与版本差异

| 链路 | 源码来源与协议 | 本轮结论 |
| --- | --- | --- |
| C1 OIDC/中央状态 | 当前platform 0dbed1ace7d9c3460d76605ee0f5d5612734bbf9 的bff/auth-bff/src/routers/oidc.router.ts：Discovery、token、POST /oidc/session/status；状态检查要求confidential Basic、JSON且无query，返回valid/next_check_at | 路由源码存在，bound OIDC新增同核central调用；active=false，不建立后台轮询。未验证实际部署/注册权限 |
| C1 workforce | 原锁定platform 7cd31f61fe69cf7d633cd1617fbe9c89eb3ae7f6，framework-pf00-authority中的product-operations.router.ts：access/members/events/mutate/context/usage/query/costs/query | 当前platform检出不含该源文件；不能将旧来源当最新部署事实。现有客户端沿锁定协议保留，部署兼容性待明确 |
| C2权益 | 当前platform platform-entitlements.router.ts，GET /platform/entitlements，single product或最多20 products；45秒缓存契约 | 既有客户端及CAS机制保留；补共享opaque工作区缓存分区与后台失效入口 |
| C2个人席位 | 原锁定platform 7cd31f6中的platform-product-access.router.ts及app.module注册：GET /platform/product-access，严格OBO用户票据、拒绝delegated/service、拒绝任何query；subject/org/workspace/product均从票据取 | 路由及vxtpl调用源已找到；当前platform未包含该路由，未核对部署版本；不发明替代URL或用订阅当席位 |
| C3配发列表 | platform-provisioning-read.router.ts、ProvisioningReadGuard，GET /platform/provisioning，专用provisioning-read授权 | 与workspace写授权独立；本轮ACK适配强化预期context/workspace及平面核对 |
| C3 ACK | 当前platform platform-provisioning.router.ts，POST /provisioning/ack；seq要求stable channel-bound client，返回binding/seq/current_seq等；原7cd31f6快照ACK响应仅workspace/product/time/replayed | 明确跨版本差异。FW严格路径不得吞掉缺失字段伪装确认；需确认同一平台版本同时具备product-access、员工运营和stable seq ACK |
| C3 report/reserve/gauge | 当前platform platform-usage.router.ts及usage-view.ts；POST /usage/consume，report可幂等回放，reserve拒绝409；PUT /usage/gauge | 不增加未知命令重试。端点源码、回执解析和投递失效顺序继续源审；原请求只读查询仍属UP03 |

两个平台检出只是来源证据，不代表本轮已确认线上服务版本。新增UP05版本兼容性需求：确认/提供同时包含上述能力的权威合同与发布快照；未修改平台仓、未向外发消息。该差异不阻挡FW其它机制实施。

## A2 · 身份生命周期源码修正

新增公开createRegisteredPlaneApp，包内一次性组合bound OIDC、协议协调器、员工authority、Redis RP/商业缓存与共享App；示例identity.ts只转导出，不再复制装配。两平面构造条件独立；员工OIDC和authority的宿主generation均需有效。构造失败清理已创建运行时，dispose使旧绑定失效。

客户优先装配新增中央状态核验，首次callback写本地session前及serverContext请求读取时复核；active=false，不声明用户活动，不向客户SSE添加中央状态轮询。需要pinned network精确登记/oidc/session/status。bound OIDC已按next_check_at进行请求驱动调度，并合并同一会话并发检查；只保留sid/token哈希及检查时间，最多1024项，到期不超过token或60秒。检查前后核对绑定版本，失败清记录；不缓存原token/注册信息，不建立后台轮询。性能或平台限流效果未验证。

所有平面在JWT核验后重读本地session，发现撤销或accessToken变化不释放旧上下文；准入读取后再次核对本地session及客户org/workspace；session展示读取profile后同样核对本地session。刷新完成写回前重查绑定generation。原商业缓存协调器不再用其他请求的loading marker覆盖填充；CAS写入及旋转只接受true。

注销先销毁本地会话；中央end-session故障时仍返回清cookie的本地退出响应。旧身份配置入口继续标记兼容，未将历史调用方当已迁移。

## A3/A4 · C2失效与C3可靠交付

新增/platform entitlementCacheKey、createEntitlementCacheInvalidator和EntitlementBinding.cachePartition。宿主提供64hex opaque分区，语义必须包含注册/环境/workspace以及必要绑定版本。客户准入优先路径必须提供；后台invalidate使用同一个分区。原按用户context缓存的旧接口保留，不能宣称旧调用方自动获得工作区失效能力。读取结束复核分区/上下文，继续保持CAS防晚填充与45秒TTL。

新增/platform createCustomerLifecycle：组合既有配发inbox/效果/ACK和registered用量投递/outbox；效果提交→缓存失效→ACK，report→缓存失效→confirm顺序在框架明确组装。同实例flush合并并发，不启动计时器、网络或DDL。不同进程仍依赖持久存储及原幂等键；不能把单实例合并描述为分布式exactly-once。

ACK预先核对customer平面、expectedContext、expectedWorkspaceId，传入真实commercial客户端，响应再次核对；未知结果保留unknown。列表客户端全程有界等待。PG commercial outbox增加有界读取/逐行20秒处理/5秒释放、不可变行快照、report accepted/intent核对与严格claim/confirm；不会把reserve、gauge或业务动作放入重试队列。

事务边界仍由产品真实存储负责：UsageOutbox.record必须和业务事实同事务，ProvisioningEffects.apply必须在业务事务中围栏seq/tenant/effectKey。框架无法把分开的PG提交和Redis记录变成原子事务。PG commercialOutboxTransaction已有真实事务接口，不能和旧UsageOutbox形状偷偷混用。

## A5/A6 · 公开消费者与入口清单

| 文件/公开入口 | 职责与状态 |
| --- | --- |
| server根createRegisteredPlaneApp / registered-app.ts | 真实包内身份组合源码；无产品注册常量或密钥 |
| /platform createCustomerLifecycle / customer-lifecycle.ts | 真实配发/交付/缓存失效组合源码；无调度器或DDL |
| examples/vxtpl-integration/product-server.ts | 一个产品总入口：独立客户/员工App、请求级验收、安全webhook和显式worker方法；验收先经过integration.read/execute本地权限，再交由每probe权限与CSRF守卫 |
| acceptance-server.ts / acceptance-browser.ts | request-local PG/目录/HTTP装配与同源CSRF/journal/adapter生命周期；两端固定路径一致 |
| examples/vxtpl-integration/README.md | 必要宿主事实/策略、共享cachePartition、outbox事务边界、销毁前等待worker、固定路由归属及兼容版本限制 |

示例根仅消费公开包，没有跨仓源码import；不是已运行的产品BFF或实际vxtpl迁移。原src/planes.ts兼容候选保留并deprecated。

## 当前任务状态与余项

- A1：来源与跨版本差异已记录；缺统一部署合同/版本，UP05，不冒充端点已上线。
- A2：身份组合和会话晚到修复已落源码；客户中央状态next_check_at请求驱动调度已补；完整兼容复核仍需继续，运行未验。
- A3：共享缓存分区/后台失效机制已落源码；宿主必须保证注册/工作区分区一致，实测未验。
- A4：生命周期组合和ACK/outbox围栏已落源码；仍需逐项检查lease到期、效果耗时、持久事务和故障恢复。未声称分布式原子已验证。
- A5：统一公开包服务端根已新增；具体离线完整宿主夹具、持久端口实装和干净packed消费者仍未完成。
- A6：API与宿主边界说明已新增，待A2/A4/A5收口后最终冻结；旧入口兼容行为尚未运行验证。

后续继续本执行段剩余项，再进入B智能服务及治理依赖、C页面逻辑及清理。D工程验收继续暂停，PL-FINAL未关闭；AF03/AF06/PF08/PF09四主批次保持开放。

关联：[执行安排](fw18-next-execution-plan.md) · [PL-FINAL](fw15-platform-integration-final-batch.md) · [源码摘要](fw06-source-checkpoint.json) · [HTML台账](index.html#tracking)。


## A4/A5持久实现追加

新增PG UsageOutbox同事务record、PG配发业务效果tenant/seq/effect围栏、Redis owner续租及ACK前租约检查；持久消费者固定PG/Redis装配，新增具体离线存储夹具。全部只实施源码未运行。完整正向协议宿主、packed验收及身份兼容复核未完成。详见[持久事务与租约记录](fw20-persistent-lifecycle.md)。
