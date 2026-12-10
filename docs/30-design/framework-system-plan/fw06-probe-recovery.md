# FW06 · 探针回执竞争与进程恢复（源码，未验证）

## 本轮修正

- `ProbeStore.transition`新增必需的previous完整回执参数，PG UPDATE同时比较完整JSONB旧payload。只比较state不足以防止unknown→unknown并发对账的覆盖；现在相同state但不同观察结果也会CAS失败。
- coordinator的persist若CAS失败，重新读取并返回同一回执的实际胜者；不会返回自己的未提交结果。若持久化/读取无法确认，返回receipt_pending，evidence统一unknown/receipt_persistence_unconfirmed，不伪称成功或失败已经落库。
- 回执读取统一parseProbeReceipt、主体/definition/context匹配和返回前权限复核。对账返回null以及返回既有终态也走权限检查；run幂等返回和持久化后同样复核，不在数据库等待期间跨权限泄露。
- parseProbeReceipt校验观察时间不能早于开始，evidence引用最多32项。run检查存储返回的definition/revision及新插入ID，scope变化后的unknown不携带旧证据引用。
- 配置探针拒绝空readiness目录，避免空对象every(Boolean)误报配置完整。

## abandoned维护机制

新增 `createPostgresProbeRecovery(pool,schema).markAbandoned(partition,olderThanMs,limit)`。只由可信后台worker调用，不向浏览器提供partition或维护入口。PG事务内SKIP LOCKED读取超时reserved/running，完整旧payload校验后标记unknown/executor_abandoned；默认10分钟，最低10分钟，大于框架允许的5分钟执行timeout。一次最多500项。

该维护操作不重跑executor、不返还预算、不把超时当作外部已经取消、不恢复旧上下文权限。迟到executor写入因旧payload CAS失败而不能覆写维护状态。之后只允许产品提供的authoritative reconcile查询实际结果。未提供reconcile的模块保留unknown，不能通过重新生成requestId伪装恢复。

worker提交响应丢失可再次调用维护：已unknown的行不会再次选择，原业务executor从未重新执行。事务失败不批量删除记录。DDL和调度均未执行；新store接口消费方需同步新增previous参数，本轮新模块尚未发布。

## 剩余限制

1. 预算占位和回执占位仍是两个事务，可能保守消耗预算/留下reserved；维护转unknown，不提供免费重试。不能声称两者原子提交。
2. 标准只读探针没有伪造对账函数；真实write/billable探针需自行提供权威receipt查询，缺失时不得重跑。
3. 原业务输入不保存回执，不能依靠此worker重建或重新执行请求；回执refs也不保存秘密。
4. receipt_pending是响应的保守状态，不保证已在数据库写入这个状态；调用方应重新读取原ID，不能把它解释成业务失败。
5. 存储worker本身的连接/查询超时需要宿主PG pool配置，不能把executor deadline当成数据库deadline。
6. 所有并发、失联、权限撤销、PG SQL和API兼容仅做源审阅，未测试、类型检查、编译、浏览器或真实调用。页面保持不动，4主批次未关闭。
