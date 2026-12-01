# PF03-A/B 客户协议机制

2026-12-01。叠加PF03源码审计PR #4，不修改产品工作树、不合并基础PR、不改变发布readiness。

## 交付范围

server根入口新增`createCustomerProtocolRuntime`、`parseCommercialEnvelope`、`CustomerProtocolError`、`createRedisCommercialCache`及端口类型。仍是Node-only内嵌库；无React/DS、容器运行时依赖、共享服务或新增平台接口。测试中的临时Redis容器只是验证工具。

| 审计缺口 | 实现 | 本轮验证 |
| --- | --- | --- |
| 全局refresh pending | runtime独立Map；外部存储namespace含product/issuer/client/plane/channel/generation/deploymentId | 同client/session的两个实例分别刷新；单实例并发只刷新一次；相同配置的实例也不会共享pending |
| S2S配置缓存混用 | runtime独立OBO缓存与single-flight，key含固定aud/scope/mode及可信上下文/subject token指纹 | 实例、workspace、subject token分离；返回product/aud/mode/scope/sub/org/workspace/expiry逐一负测；无service接口和自动降级 |
| 上游正文进入异常 | 受控错误枚举、固定message、不保留cause/body；不暴露任意上游code | refresh/兑换/缓存异常canary不进入message、JSON及stack；仅受控invalid_grant删除旧会话 |
| C2缓存缺schema | 网络/缓存共用严格解析器，完整required字段和有限数值，允许新增字段/未知status | 每个缺字段均拒绝；损坏同scope缓存丢弃后重载；投影不保存个人席位/subject |

会话协调保留60秒提前刷新、16秒owner lease、6.5秒竞争等待及旧refresh CAS；暂时故障不退出用户，晚到invalid_grant不能删除新会话，missing/revoked会话不能被rotate复活。所有存储原子性依赖产品实现SessionPort，尚未用真实Redis证明完整SessionPort。

C2商业视图按workspace共享，不缓存个人席位。实际Lua采用45秒marker、原子compare/write与KEEPTTL。失效期间旧回复写入失败并重新读取，避免恢复已撤销的商业结果。真实Redis7.4.11测试通过reservation、失效围栏、TTL保留、删除后不复活、不同key隔离。容器固定镜像digest、禁网络/端口映射、禁持久化，测试结束清理。可用`pnpm test:pf03:redis`重跑；Docker缺失或失败会失败退出，不跳过。CI也必须执行此项。

## 使用边界

- identity取产品可信配置，deploymentId由产品定义且不同部署必须不同，同一部署worker保持一致；generation变化需新建runtime并dispose旧实例。
- 产品持有JWT验证、凭证访问、HTTP请求超时/取消、路由、cookie、平台授权与席位检查。浏览器不可直接传入这些端口或任意subjectToken。
- refresh端口返回前必须完成JWT校验并确认subject；exchangeObo端口必须以本产品凭证兑换并验证票据。库仅做上下文一致性防护，不以未验证JWT payload授予权限。
- freshSession不是认证判定，最终请求仍需JWT/会话授权。没有refresh token时返回存储会话供宿主验证，不能直接当已登录。
- SessionPort必须使用传入namespace，并提供原子租约、条件rotate/remove及撤销屏障。Redis缓存适配器只解决C2，不冒充完整会话存储。
- dispose阻止晚到结果进入实例缓存，不撤销已经发出的原子存储指令；宿主控制超时、资源限制、撤销与配置切换顺序。

## 验证及下一步

本地`pnpm check`、`pnpm test`通过，110项0失败0跳过；其中12项新增协议测试覆盖并发、隔离、失败关闭、晚到回复和C2，另有2项打包规则正反向测试。PF01原禁止所有包出现refreshToken字段名，随server协议端口实现细化为：仅server可声明字段，前端仍禁止；环境读取、凭证名、固定fixture和私钥/PAT标记仍禁止，反例不能删除。打包消费者新增真实server导出及严格解析检查。完整打包/Next/浏览器和CI结果以PR精确head的检查为准。

本轮为PF03-A/B机制实现，加C2部分真实Redis验证。A中的完整平台错误/限流和部署契约仍需核对，B的四项缺口在新库中已有对应机制和回归，原vxtpl源码尚未迁移。60-operations/61号JSON保留旧产品源码的失败观测，不能改成通过冒充迁移。

本机独立消费者验证曾在安装带React/Next的消费者依赖时达到240秒超时，`pnpm test:packed`退出1；此前纯Node消费者已执行，但不能据此声明本机整套打包验证通过。PR #5首次CI在干净Linux环境完成全部打包消费者、浏览器边界与Next正反例；最终验收仍须核对PR最新head的完整CI，而非借用先前提交绿灯。本机超时未通过延长时限、跳过安装或改弱断言掩盖。

PF03-C仍需RP/JWT/JWKS、PKCE/state/nonce、真实会话存储/跨进程撤销测试；PF03-D仍需同源协调和产品适配；PF03-E仍需专用已注册环境与平台部署核验。本轮不是完整PF03纵切验收，也没有发布。
