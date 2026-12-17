# 执行段A · 源码交付清单与消费手册

日期：2026-12-10。用户批准继续完成A段。本页为A段当前交付记录，取代fw19/fw20中当时的“A5完整协议宿主未编写”状态。状态：**N1–N4源码交付已落地；未运行验证，不作为PFN09或PL-FINAL通过证据**。

## N1 · 完整离线协议宿主

| 文件 | 具体实现 |
| --- | --- |
| examples/vxtpl-integration/offline-protocol-service.ts | 显式启动的loopback协议服务。运行时生成RS256及临时客户/员工注册，Discovery/JWKS、authorize code/PKCE/nonce、token/refresh/OBO/service、userinfo/session-status、员工access/members/events、C2权益/席位、配发列表/ACK、report/reserve/gauge |
| examples/vxtpl-integration/offline-product-host.ts | 将该协议服务与真正公开包消费者连接，传入实际隔离PG/Redis；独立客户/员工会话、registered vault请求、真实PG回执/预算、权限与CSRF、实时目录、ACK已提交账本读取、签名webhook、浏览器bootstrap及close |
| examples/vxtpl-integration/persistent-product-server.ts | 同一consumer装配PG用量事务和配发效果围栏、Redis RP/inbox/C2 cache、请求级验收；只返回DDL、只暴露业务事务record |
| examples/vxtpl-integration/product-server.ts | 固定本端auth/access/resources、运营接口、验收与webhook路由；明确worker入口，无浏览器worker执行路由 |
| examples/vxtpl-integration/acceptance-browser.ts | 相同同源路径、会话分区、CSRF、journal、旧adapter失效与恢复 |

夹具只模拟已声明A段协议；运营context/history/mutate、Atlas/Runos/provider不是该模拟服务的已支持项目。未实现的模拟操作返回501；不以空结果冒充能力。业务产品中的相应FW协议已有源码，完整专项及装配归B/C与PFN09。

模拟源与宿主都在未发布examples目录。Framework运行包不保存具体产品注册或密钥；临时注册/签名密钥由显式启动的夹具宿主管理，内存销毁后失效，不写仓库或日志。常量offline_fixture只是模拟服务标签，不是产品凭据或正式产品code。

服务具备明确故障开关：outage、seats、authorized、generation、seq/provisioned、reserveRefused、consumeReplyLost、ackReplyLost；以及按sid撤销。用量同键同载荷回放原event，变载荷冲突；reserve拒绝不记录；ACK同seq保留原回执时间；gauge旧时间不覆盖新水位。故障开关是未来运行场景的入口，尚未执行，不列为已通过。

## N2 · 入口、恢复与退出接线

以下是未来恢复验证后的使用顺序，**本轮没有运行**：

1. 调用startOfflineProductHost，传入独立隔离库的pool/schema、独立Redis端口和loopback appOrigin。构造不自动执行DDL；返回migrationSql提交产品db-init审核。示例不启动产品HTTP服务，由调用方把root.handle挂到自己的loopback监听器。不能挂到当前人工检查展示站。
2. 客户/auth/login→模拟authorize→/auth/callback，员工/operations/auth/login独立完成；各自保存独立host-only cookie，刷新和撤销仍经FW机制。客户端不能传注册身份或直接提供所谓“已认证”对象。
3. 用已验证客户Request调用attachCustomer，绑定独立客户验收会话；员工browserSession请求通过requirePermission后返回opaque partition、scope/generation、当前员工session绑定CSRF。把这些值交给acceptance-browser.session和csrf getter，不把cookie/token写入浏览器journal。换用户或scope必须替换adapter。
4. 请求report/verification固定同源路径，经过员工本地权限、Origin/CSRF、逐probe权限/预算、实时目标目录及PG回执。catalog/执行器使用独立客户票据；provisioning-read单独service票据；不能将员工凭据退化为客户票据。
5. provisioningRequest生成合法签名模拟投递，仍通过root.handle真实receiver；效果在PG事务提交，失效共享C2缓存后ACK。显式workers.drain/reconcile处理未完成记录，不自动后台轮询。ACK验证从customer_lifecycle_anchor读取seq/state/tenant判定effectCommitted，不取浏览器标记。
6. commitBusinessFact在同一PG事务记录样本业务事实与用量outbox，workers.flush只上报持久事实，保留原幂等键，失效后确认。真实产品使用recordUsageInTransaction(existingDb,fact)，事务异常由产品回滚，不能用单独pool写入冒充原子。
7. 未知原命令通过recover读取持久回执；没有上游只读结果接口时保持unknown，不靠invoke/consume/chat重做。当前夹具不虚构UP01–UP03查询。
8. 停止宿主监听器与worker调度，调用close：拒绝新入口、等待已登记请求/worker，再dispose并关闭模拟服务。SSE在App销毁时关闭。紧急dispose不能回滚已提交业务；调用方仍须管理自行持有的外部业务事务和连接超时。外部业务事务不因record方法返回而自动提交。

所有通过离线宿主root.handle返回的响应带x-framework-fixture: offline-only；目录scopeLabel亦明确OFFLINE FIXTURE ONLY。该宿主不接入现有展示站、不持久化到真实产品数据库，也不把模拟通过写为真实平台验收。完整报告区分源码、fixture运行和真实平台三类。

恢复边界：同一部署重新组装正式consumer时保持namespace、schema、注册generation和宿主身份策略，PG/Redis持久记录可继续读取。离线服务临时注册重启后失效，所以完整离线宿主重新启动不是同一个部署的恢复证据；持久层重启恢复另用已冻结同一宿主绑定和隔离故障场景验证，不能拿新随机注册冒充原scope。

## N3 · 兼容API与迁移表

| 历史入口 | 优先入口/实现 | 保留及迁移说明 |
| --- | --- | --- |
| createCustomerApp / createWorkforceApp | createRegisteredPlaneApp → createBoundPlaneApp | 历史入口deprecated，旧产品配置仅在兼容装配保留；Web/RP处理器同核。新consumer不依赖旧构造器 |
| createOidcClient | createBoundOidcClient | 同一createOidcOperations协议；新入口单操作宿主注册绑定、immutable namespace/plane复核，不持久保留注册或密钥。Discovery/JWKS缓存生命周期变化需性能验收 |
| createCustomerProtocolRuntime / createPlaneProtocolRuntime | createBoundProtocolRuntime | 同一刷新租约/OBO/C2协调机制；历史identity配置入口保留，不强行删除未知外部消费者 |
| createWorkforceAuthority | createBoundWorkforceAuthority | 同一员工协议机制；产品本地权限与平台资格求交，owner不默认放行业务 |
| createProvisioningReceiver | createBoundProvisioningReceiver / createRegisteredProvisioningRuntime / createCustomerLifecycle | 签名与产品归属由宿主vault绑定；共享inbox/effect/ACK同核。新的lifecycle要求renew，旧自定义inbox未提供时不自动获得续租保护 |
| createCustomerDeliveryClient | /platform createRegisteredCustomerDelivery | 历史OIDC/config/错误与响应投影保留兼容；本轮移除其手写fetch，改用同一registered HTTP/PlatformTransport读取与取消机制。优先入口严格使用新版回执，不能把新字段要求静默强加旧接口 |
| createRedisUsageOutbox | createPostgresUsageOutbox + usageOutboxTransaction | 两者适配同一UsageOutbox/flush机制。旧Redis不删除；PG业务同事务必须使用传入db，数据迁移/保留及Redis no-eviction由宿主明确执行 |
| per-context C2缓存 | EntitlementBinding.cachePartition + createEntitlementCacheInvalidator | 客户优先准入强制共享工作区opaque分区，后台同分区失效；旧缓存不自动迁移或声称跨用户失效已装配 |
| acceptance-binding.ts / src/planes.ts | product-server + persistent-product-server + acceptance-browser | 旧候选保留历史且deprecated身份构造不进入新路径。参考vxtpl/Karda仍只读，实际产品迁移未完成 |

调用方必须提供的内容严格限于：注册/vault与签名可信事实、已验证会话/授权范围、业务数据事务、独立成本授权、产品本地权限/审计、存储连接及部署origin。JWT、PKCE、换票、HTTP路径/编码、幂等、CAS、持久回执、缓存失效顺序及worker协调属于FW；consumer不复制这些实现。

新表migrationSql包含outbox/tenant-anchor/effect以及probe/预算，全部只返回未执行；旧表升级/回填与权限最小化仍属于PFN09迁移验收场景。非正式0.0.0依赖不假装已有registry版本。示例包明确列peer包及jose版本；恢复packed验收时在隔离消费者安装精确tarball，不能用跨仓源码paths作为packed通过证据。

## N4 · 平台版本支持矩阵

| 能力 | 锁定平台7cd31f6 | 当前检出0dbed1a | FW行为与宿主要求 |
| --- | --- | --- | --- |
| product-access个人席位 | 路由/注册存在，OBO-only、无query | 未找到路由 | 优先准入严格实时读取。404/授权失败拒绝，不用C2订阅代替席位。宿主须确认实际服务含该路由 |
| 员工operations access/members/events/mutate/context/history | 路由存在 | 未找到该路由文件 | 保留锁定协议，未接入时不可假放行、不可借平台管理凭据。宿主须确认员工注册及实际路由版本 |
| stable seq ACK | 旧回执缺binding/seq/current_seq等 | 当前源码含完整字段与stable client要求 | 新ACK要求bound/seq一致；缺字段保留unknown，不能记完成。旧兼容投影不视为新版ACK验证通过 |
| C2 single/batch | 已有契约 | 当前路由存在 | 单产品/最多20产品按授权范围核对；delegated-reporter不是浏览器可选开关 |
| C3 report/reserve/gauge及provisioning-read | 已有来源 | 当前路由/守卫存在 | 按原幂等事实和stable/独立read授权执行；没有UP03只读事实查询时不重做未知命令 |

UP05依然是外部待确认：需要一个同时具备这些能力的权威平台合同/部署版本。FW不拼接两个检出结论宣称某个实际部署兼容；未修改平台或发送需求。模拟服务有意实现“所需组合合同”，它只证明未来可验证的消费形状，不能消除UP05。

## A段状态与下一步

N1完整A段协议宿主、N2入口/恢复/退出接线、N3兼容迁移表、N4版本支持矩阵的源码与文档交付已形成。A段按**源码交付完成、运行待验**记录；不将PFN02/03/06整个批次标验收通过，后续B/C跨域源码一致性和PFN09仍要复核。

未执行的检查包括：类型/构建/源与packed消费者、真实隔离PG/Redis、事务失败/租约过期/重启恢复、OIDC正反流程、CSRF/换用户/撤销、ACK/计量未知结果、缓存失效失败及浏览器交互。没有新运行日志、CI SHA或artifact。源码输入SHA256见fw06-source-checkpoint.json，不借旧绿灯。

下一步可按已批准总计划进入B段：Atlas（JSON/SSE、三种选择器、A1–A3、两轮成本）、Runos/provider/治理依赖，扩展同一consumer；C段非视觉交互与清理随后。D验证保持暂停。PL-FINAL仍进行中；AF03/AF06/PF08/PF09四主批次继续开放，未迁移参考产品、未发布或部署。

关联：[当前执行计划](fw18-next-execution-plan.md) · [PL-FINAL](fw15-platform-integration-final-batch.md) · [来源/调用图](fw16-final-source-baseline.md) · [HTML台账](index.html#tracking)。
