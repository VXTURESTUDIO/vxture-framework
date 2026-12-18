# 执行段A · 配发租约与持久事务

> 最新交付见[fw21](fw21-a-source-delivery.md)：完整A段协议宿主已补源码。本文保留当时实施与未完记录；所有运行验收仍未执行。

日期：2026-12-10。源码新增及静态审阅；未运行测试、类型检查、构建、数据库、Redis、浏览器、CI或真实平台调用。未发布、未部署，未改参考产品或现有页面视觉。

## 本轮实际修正

### 配发租约

ProvisioningInbox新增可选renew，既有兼容消费者可保持旧接口；新的createCustomerLifecycle明确要求renew，缺失即拒绝装配。Redis适配以单条Lua原子核对owner并PEXPIRE 30秒；过期或被其他worker取得时不能重新抢回。

共享receiver在效果前、缓存失效后、ACK前检查并续租。效果耗时超过租约时，旧worker可能已提交本地业务，但不能继续使用失效claim发送ACK；下一worker使用持久效果幂等记录跳过重复业务、重做缓存失效及ACK。租约仅协调worker，不替代产品事务围栏。历史自定义inbox未提供renew时不自动获得该保护，兼容行为和迁移要求明确保留。

批量drain将单条事件解析也放入逐条错误处理，坏记录计为deferred，不阻断同批其余记录；持久坏数据仍需人工定位/修复，不能删除后假装成功。

### 用量事务与确认

新增server公开createPostgresUsageOutbox、usageOutboxTransaction、usageOutboxSchemaSql。真实SQL实现namespace/workspace/原幂等键唯一约束，包含metric/amount/endUser的完整载荷指纹。冲突payload不覆盖；完整事实CAS确认，首次eventId/gated回执不被不同结果覆盖，replayed差异不改写首次凭证。

usageOutboxTransaction使用产品已打开的业务事务，不取新连接、不提交。standalone record自行打开事务，只适合独立事实；不能用它宣称和另一个业务事务原子。确认失败或丢响应保留pending，同一原幂等键report回放；从不重放reserve、gauge、模型或工具执行。

flushUsageOutbox读取pending有15秒等待上限、行快照有界，逐条25秒处理并支持取消；回执字段核对→缓存失效→持久确认。超时可能意味着远端/数据库已提交但响应未确认，不能声称业务回滚或改键重试。

### 配发业务效果事务

新增createPostgresProvisioningEffects与provisioningEffectsSchemaSql。一个PG事务：创建/锁定workspace anchor→核对不可变tenant→核对effectKey载荷指纹→判断生命周期seq/state→执行产品business.apply(db,event,key)→更新序列/效果记录→提交。相同effect相同内容不重复业务；同key改内容、跨tenant、同seq相反state拒绝；旧seq不覆盖新状态。事务失败回滚，提交结果未知时不把effects表未读取当作可执行新业务。

business.apply只负责产品自身数据更新，必须使用提供的db，外部HTTP须进入产品事务outbox。这是不可由通用FW替代的业务语义，JWT/签名/HTTP/幂等/锁/commit仍由既有框架及适配实现。此处未把平台产品注册ID或密钥保存为框架配置。

## 单一消费者继续装配

新增persistent-product-server.ts，复用已有product-server根，装配实际PG用量outbox、PG配发效果事务、Redis renewable inbox和C2 cache；验收报告/预算固定使用同一PG pool/schema。仅暴露recordUsageInTransaction，去掉standalone record捷径，避免业务写入与事实记录分开提交。构造阶段不执行SQL；migrationSql只返回待审内容。

新增offline-storage-fixture.ts，提供具体workspace投影及业务事实/outbox事务的PG夹具源码，不持有产品注册、密钥或网络端点，不自动执行。它覆盖存储闭环，不是完整的模拟IdP/平台，也不是正向平台联调证据。完整正向协议宿主夹具仍未完成，不把仅有回调/接口或单个存储夹具称为完整消费者验收。

## 文件与公开API

| 文件 | 交付 |
| --- | --- |
| packages/framework-server/src/provisioning.ts | claim严格true、owned renewal、ACK租约复核、逐条drain错误隔离 |
| packages/framework-server/src/delivery-stores.ts | Redis owner续租Lua，返回具备renew的明确类型 |
| packages/framework-server/src/usage-outbox-postgres.ts | PG旧UsageOutbox兼容实现、真实事务record、回执CAS、迁移SQL |
| packages/framework-server/src/provisioning-effects-postgres.ts | 持久tenant/seq/effect围栏与产品业务同事务 |
| packages/framework-server/src/customer-delivery.ts | outbox总等待/逐条上限、取消、快照及回执校验 |
| packages/framework-server/src/platform/customer-lifecycle.ts | preferred inbox必须renew，flush传取消信号 |
| examples/vxtpl-integration/persistent-product-server.ts | 一个持久消费者组合，SQL只返回 |
| examples/vxtpl-integration/offline-storage-fixture.ts | 具体离线存储夹具源码，尚未执行 |

## 状态与后续

A4持久事务/租约的核心机制已有具体实现，本轮补上此前仅由宿主自行负责的共享部分；源码静态核对不等于故障验收。仍需在PFN09验证超时、租约过期、并发、提交丢响应、重启、ACK未知和缓存失效失败等场景。

A5持久消费者与具体存储夹具已新增；完整正向OIDC/平台协议宿主夹具、packed消费者和实际产品接线仍未完成。A2身份兼容行为、A6最终API/迁移矩阵继续源审；UP05平台版本兼容性未解决，不阻挡其他仓内工作。之后按fw18进入B智能服务与治理、C非视觉页面逻辑/清理。D验证暂停，PL-FINAL不关闭，AF03/AF06/PF08/PF09四主批次不变。

关联：[执行段A记录](fw19-identity-commercial-consumer.md) · [执行安排](fw18-next-execution-plan.md) · [唯一任务表](fw15-platform-integration-final-batch.md) · [HTML进度](index.html#tracking)。


## 20:57 · A2/A4持久事实源审

按已授权范围继续，不改变视觉或本机检查状态。本轮静态审阅修正：

1. PG配发效果强制effectKey为sha256([namespace,event.id])，与receiver唯一规则一致，防同一事件因调用方误传新key而再次执行无seq业务效果；已有完整事件指纹拒绝同ID改内容。
2. PG用量pending读取同时核对行workspace_id/idempotency_key与JSON fact归属、完整载荷指纹及limit；不能从损坏行释放另一个范围的用量事实。
3. App serverContext在放行前核对JWT exp及ServerSession.accessExpiresAt严格未到期；JWT验签时的时钟容差不再等同于业务可继续使用已到期access token。
4. commercial ACK把外部expectedContext在异步授权前解析为不可变投影，防调用方对象变更影响原请求范围。

仅源码修正，未运行测试/类型检查/构建/数据库/浏览器/CI/真实调用/DDL，未改参考产品或发布。文件哈希已更新；本批继续进行，四主批次开放。完整正向协议宿主、packed验收和平台UP05仍未完成，无需用户操作。
