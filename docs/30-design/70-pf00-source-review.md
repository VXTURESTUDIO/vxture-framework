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

## 2026-12-01 补充核查（覆盖上文待读helper表述）

新增7份来源快照，总计38份。Karda logout-csrf、logout-response、共用session-store、员工backchannel及logout claims helper已读取。

- logout CSRF为本client secret和session生成HMAC，固定64位hex并常量时间比对；校验Origin与Sec-Fetch-Site。无Origin/null只在same-origin metadata且session token有效时接受。删除失败503，删除成功后303转GET至Accounts并清cookie，避免307携带表单重发。
- Karda takeAuthState为GETDEL，只做单次消费，没有绑定发起浏览器。putSession调用Redis multi/exec但未观察到逐条结果错误检查；deleteSessionsBySid移除现有会话但没有vxtpl同等revoked sid晚到callback屏障。共享化必须设计并验证浏览器绑定、事务失败及撤销后重建反例，不能照搬。
- 员工backchannel使用独立client验token、logoutSid要求event/nonce缺失/sid/jti/iat/exp；读取入口未观察到content-type、唯一logout_token、大小上限、有限iat窗口等vxtpl同等检查。JWT验证错误统一400，临时密钥故障区分仍需改进设计。存储删除失败503。这里只说明观察差异，不将每项差异都自动宣称可利用漏洞。
- Karda workforce helper使用宽松opr_格式正则与truthy active_org/workspace排除。更强约束来自session/transport边界，不能只抽identity helper就宣称已验证完整身份。claims共同签发只依赖权威明确保证，不能自行强加不存在的字段契约。
- vxtpl标准webhook路径/api/webhooks/vxture已存在，直接转出原provisioning处理器并单独声明force-dynamic。旧路径与新路径不双处理；线上登记迁移尚未核验。框架规范必须保留标准入口，不能误写成缺失标准路由。
- 飞书通则再次核对C2、webhook标准路径与X1错误；部分导入表块仅呈现为图像，本次未完成全部表格schema核对。OPS11和错误章节现已核对：持久分页，无SSE/push；人员写revision冲突412与名单翻页409语义不同，不能沿用库存profile的409规则混写。

A02/A04的本轮源码阅读任务完成；发现问题没有修复，实施前仍阻断。A01/A03的完整wire/schema/生产版本尚开放；A05/A06外部条件未满足。完整清单以../70-workplan/20-pf00-closeout.md为当前执行入口。

## 2026-12-01 执行验证的最终补充

本轮不再停在源码阅读：vxtpl71+11、Karda15、框架59项既有测试全部执行通过。5个真实本地HTTP拒绝分支符合预期；本地合法登录/真实准入不可验证的原因已由接口503未配置和配置布尔检查证实。

新增本地签名反例确认vxtpl verifyToken接受无exp JWT；这是源注释所声明“exp必须校验”的失败，不能因既有测试全绿忽略。还确认当前运营目标cost-context与Karda历史context调用及response形状不同，缺部署版本不能判断兼容。相关原件表格本轮已通过截图读取，不再沿用“图片未读”作为停工理由。

最终逐组、逐条件结果见../60-operations/20-pf00-verification.md，机器事实快照见21-pf00-verification.json。没有修改vxtpl/Karda源代码或触发真实收费/配发/权限写入；失败项不视作已修复。PF00验证执行有结论，整体验收仍不通过。

## 最终修复与误报撤回

vxtpl缺exp已补requiredClaims与3个回归，PR114/commit f0a80c1，尚未部署。W05 cost-context差异此前是本代理的审计错误：忽略文档M2优先级，也未及时核对平台已提交router；现核定平台615ef150的context路由与字段对应Karda。22号pin记录来源并新增负向控制，不能为修误报改产品接口。最新source字节、修复复验与实际外部阻断见60-operations/23号记录。
