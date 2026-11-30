# PF00 第二轮源码审计记录

日期：2026-11-30。只读审计；没有修改vxtpl/Karda认证或配发实现。来源工作树字节见21号台账；这是源代码审阅发现，不是运行时安全认证。新增16份来源快照，总计31份。

## 客户RP链路

| 入口/机制 | 已观察的行为 | 抽取约束与待验 |
| --- | --- | --- |
| GET /auth/login | PKCE S256、state/nonce；600s握手与每state浏览器绑定cookie；303顶级跳转，silent与switch分开 | 宿主控制origin/client/redirect；配置或存储失败不能换凭证；cookie安全项按部署验证 |
| GET /auth/callback | state格式与重复参数检查，绑定cookie；Lua匹配binding后单次消费；nonce、id/access sub与sid校验；会话写入拒绝时不放行 | 保持失败/不可用区分、删除绑定cookie与本地returnTo；真实浏览器与存储异常待验 |
| POST /auth/logout | Origin校验；先删除RP会话再跳IdP；清cookie；storage失败返回既有不可用门禁 | 无GET注销；退出/撤销清理竞态；注册post_logout目标须真实核验 |
| POST /auth/backchannel-logout | form content-type；唯一logout_token、8192字符限制；RS256/iss/aud与logout event、禁止nonce；sid/jti/iat/exp检查；存储确认后204 | 不是浏览器cookie鉴权；临时JWKS/storage故障503；请求总字节、重放jti策略与权威契约仍需逐项核对 |
| Redis store | client命名空间、绑定单次消费、sid索引、撤销围栏1200s、删除发布事件；refresh CAS与lease owner校验 | 共享化还需runtime/issuer/plane/配置隔离；不得直接复制单例Redis或inflight Map |
| refresh | 60s偏移、16s锁租约、6.5s等待；invalid_grant对比当前refresh后删除；晚到写CAS | 同客户端多个不同部署实例不得共享不相容状态；轮换token完整claims与sid约束需实现前负向证明 |
| returnTo/cookie | 同源相对路径，拒绝//、反斜线与控制字符；HttpOnly/Lax/Path=/，__Host前缀决定Secure | 路径检查不是业务路由授权；生产可信配置校验强制安全cookie，不让错误名字降级Secure |

## 工作人员RP差异

Karda使用独立workforce client、cookie及/operations回调。callback核对nonce、id/access sub、有效exp与可选sid一致，并调用workforce身份校验。logout采用小于等于2048字节form、CSRF及Origin/Fetch-Metadata等校验（该helper具体实现仍须完整审计）。

但当前读取到的login只存verifier/nonce/returnTo，callback只凭state取握手，没有vxtpl的browserBinding cookie步骤；也未见vxtpl同等重复code/state/error参数拒绝。PKCE和nonce不能代替发起浏览器绑定。此差异记为PF04抽取阻断，不能把“参考Karda”当“全部可直接复用”。未读取完整共用store/完成注销helper/员工backchannel和实际注册前，不宣称工作人员RP安全闭环。

## 配发与计量

- webhook先读取原文、验X-Vxture-Signature，HMAC-SHA256与常量时间比较，时间容差±300s，支持current/next轮换；JSON重序列化会破坏签名。req.text是字符串读取，严格原始字节、总body限制、重复t/非canonical时间戳处理仍需对权威规范审计，不能声称已完善。
- 生命周期event要求安全非负seq、workspace UUID、application/product、delivery匹配；错product不处理。部署DB缺失503，不把内存fixture当持久生产。
- Prisma apply在事务内记录delivery去重，按workspace/product有条件推进seq并更新instance；没有提交前不能发出成功收据。initialize是产品回调，外部副作用不能声称受数据库事务回滚保护。
- subscription变更/生命周期引发C2失效；ACK失败重试，receipt与current provisioned检查由reconcile保持。读票据与ACK工作空间写票据分开。
- usage原idempotency key作为x-request-id；service票据检查aud/act/mode/scope/workspace且无sub，10s超时。响应event_id/gated/replayed验证后先失效缓存，再markFlushed；失败保留原行，不能重新生成收费事件。完整HTTP错误分类/限流/重试等待与worker并发锁仍需对照权威契约及运行证据。

## 未决项归属，不自动移除门禁

| ID | 未决项 | 必须完成的批次/阻断 |
| --- | --- | --- |
| A01 | 当前客户平台wire schema、错误/限流及注册/部署SHA | PF00契约审计仍开放；PF03接网前必过 |
| A02 | Karda握手浏览器绑定/重复参数/注销与backchannel完整审计 | PF00审计仍开放；PF04认证抽取前必过 |
| A03 | OPS写/events/执行/库存完整schema及发布版本 | PF00台账保留partial；PF04/06/07各能力不可提前启用 |
| A04 | webhook原始字节/大小、签名严格格式及副作用边界 | PF07实现前必过，不能以已有源码替代安全设计 |
| A05 | 真实产品注册、业务权限目录与授权环境 | 接网验收依赖；fixture不能替代 |
| A06 | 私有仓review/Environment保护不可用及人工review | PF00治理收口与任何发布仍阻断 |

本轮增加覆盖深度，但没有将partial改成verified，也没有把未决项挪到后续就宣布PF00完成。单纯框架构建PF01可另行批准以无网络fixture准备；不自动开工。
