# PF00 验证结论与不可验证项

验证日期：2026-12-01（Asia/Shanghai）。本轮已执行现阶段可执行的检查，并明确记录失败及无法执行的条件。验证执行结束不等于PF00验收通过；总体结论为 **NOT ACCEPTED**。本记录替代“未完成，后续再看”的笼统状态。

## 最终收尾复核（优先于下列首次验证记录）

- **内部工程检查已全部通过**，最新机器记录见23-pf00-closeout-verification.json，engineeringChecksPassed=true。整体仍not-accepted，外部项没有伪装通过。
- JWT缺exp问题已经修复：requiredClaims包含exp，新增缺exp/非数字exp/容差3个回归；vxtpl独立PR114，commit f0a80c11e5557080dc82c832e67a79fc8ff23497。原工作树只同步这两份auth文件，其他页面改动未进入PR。修复尚未合并或部署。
- 本地vxtpl认证/票据/配发/计量回归 **85通过、0失败、0跳过**；独立工作树的oidc/session **21通过**（属于前述范围，不重复计数）。框架 **65通过**，Karda此前同字节 **15通过**，选定回归合计 **165通过**；5条HTTP拒绝检查仍通过。PR114远端build/test-coverage/quality-gate/audit/gitleaks/CodeQL全部通过。
- **撤回此前W05“接口版本一致性失败”的结论**：它来自把历史P1提案cost-context当成现行接口的审计错误。文档顶部M2校订优先，已提交平台615ef15027bd500a117267a736a3bb60b0d946c5的ProductOperationsRouter注册POST context，返回product_id/environment/cost_subject_id/enabled/ready/execution_available/quotas/resource_availability，与Karda相符。源提交/文件hash锁定于22-platform-contract-pin.json；新增反例禁止历史路径误用、source hash变化和“源码审阅=生产验证”。没有修改平台或Karda接口来消除误报。
- 诊断器已基于上述权威证据修正误报。它验证真实server/client源码与锁定hash；任何不匹配仍失败。**生产部署版本/已认证返回仍无法验证**，保留独立platform-deployed-schema阻断，不用源码一致代替线上证据。
- 当前剩余外部阻断只有两类：**真实接入条件**（本产品server配置、授权会话、平台部署/生产连接）与**审批治理条件**（私有保护不可用、无独立review、未审工作流不在main）。各项已尝试的证据和恢复条件在下方，无遗留“未读表格”等代理可执行待办。Karda安全差异及通用runtime隔离属于后续抽取前的强制实现约束，尚无共享实现可修，不把它们标为已修复。

以下保留首次验证结果，用于审计前后对照；缺exp失败和cost-context误判均已由上述最新记录覆盖。

## 已实际执行的结果

| 检查 | 实际结果 | 边界 |
| --- | --- | --- |
| 框架结构/配置/审批策略 | 59测试通过，0失败，0跳过 | 不是包实现或真实批准 |
| vxtpl认证/票据/准入/配发既有测试 | 71通过，0失败，0跳过 | 11个指定测试文件，本地密钥/注入transport，无真实平台正向授权 |
| vxtpl计量flush/buffer既有测试 | 11通过，0失败，0跳过 | 2文件，覆盖receipt/重放/失败保留；不是生产扣量 |
| Karda员工会话/CSRF/委托/执行/库存既有测试 | 15通过，0失败，0跳过 | 5文件，transport/fixture测试，名字中的live schema不是联网验收 |
| 既有测试合计 | **156通过、0失败、0跳过** | 不含下述额外定向反例 |
| 新增缺exp定向反例 | **失败：verifyToken接受无exp的正确RS256/iss/aud JWT** | 本地新密钥、fixture主体、无网络。源注释要求exp，jose仅校验已存在exp；当前options未requiredClaims，不代表全部调用点都可利用，但禁止宣称通用校验器完整 |
| 38份来源新鲜度 | 当前字节与登记hash一致 | HEAD不等于脏工作树已发布 |
| release:prepare | 按预期非零，planned拒绝 | 未发布、未将readiness改true |
| 两仓PR现有提交CI | 通过；平台SonarQube按原工作流跳过 | 跳过项不算通过；提交更新后须看新SHA |

现有测试命令（工作目录分别为产品portals/app）：

```text
vxtpl: node --import tsx --test app/auth/lib/pkce.test.ts app/auth/lib/oidc.test.ts app/auth/lib/return-to.test.ts app/auth/lib/session.test.ts app/auth/lib/claims.test.ts app/entitlement/product-authority.test.ts app/entitlement/platform-client.test.ts app/lib/s2s-token.test.ts app/provisioning/lib/verify.test.ts app/provisioning/lib/handler.test.ts app/api/webhooks/vxture/route.test.ts
vxtpl: node --import tsx --test app/usage/lib/flush.test.ts app/usage/lib/buffer.test.ts
karda: node --import tsx --test app/operations/lib/session.test.ts app/operations/lib/logout-csrf.test.ts app/operations/lib/accounts-authority.test.ts app/operations/lib/execution-client.test.ts app/operations/lib/inventory-client.test.ts
```

## 实际HTTP与配置检查

| 目标与方法 | 实际响应 | 可以确认 / 不能确认 |
| --- | --- | --- |
| Accounts /.well-known/openid-configuration GET | 200；issuer/accounts、token/oidc/token、jwks/oidc/jwks | Discovery可达；不能证明产品注册或授权 |
| localhost:4000 session/access GET | 最初各12s超时 | 不是最终“服务不可用”结论；随后换127地址重试成功 |
| 127.0.0.1:4000 /auth/session GET | 200 authenticated=false | 未登录；无真实账号会话可验证 |
| 同源 /api/access GET | 200 status=open reason=dev-no-oidc | 开发放行，不是平台准入成功 |
| 同源 /auth/login GET | 503 sign-in is not configured | 当前预览没有可用OIDC配置；不能继续真实授权码回调 |
| 同源 /auth/events GET | 204无cookie | 无身份分支正常；未验证认证后的撤销SSE |
| 同源 /auth/callback GET，无state | 303 /gate?from=%2Fhome&result=callback | 拒绝无握手回调，未创建会话 |
| 同源 /auth/logout POST，Origin=https://invalid.example | 403 | 跨Origin拒绝，不发真实退出 |
| 同源标准/旧webhook POST，无签名body={} | 两者均401 | 两路均拒绝无签名，无DB/ACK写入；不是合法投递正向验收 |
| 同源backchannel POST，invalid票 | 503，因OIDC关闭 | 未启用拒绝；不能当签名/撤销真实链路成功 |
| https://vxtpl.vxture.com/auth/session GET | 两次UND_ERR_SOCKET | 生产连接中断，无法确认生产登录态；未使用浏览器凭证或秘密绕过 |

只输出配置存在布尔值，未输出secret内容。检查当前命令进程与产品根/portals/app的.env/.env.local：vxtpl未启用OIDC且未发现client secret、redirect、platform API配置；Karda对应workforce开关/client/secret/product UUID也未配置。检查范围不代表已读取部署主机或平台登记库。不能从环境缺值推断平台注册不存在，也不能借另一个产品的凭证完成验证。

## 接口一致性逐组判定

这里只记录消费审计和差异，不复制平台API权威正文。源见21号台账；飞书通则与运营API链接保留原件。

| ID | 已核查的请求/响应/身份要点 | 判定 |
| --- | --- | --- |
| C01 | opaque cookie→verified server session→最小展示；本地anonymous200 | 本地匿名分支通过；认证正向无法验证 |
| C02 | workspace/session、订阅/席位独立；本地dev-no-oidc | 开发分支已验证；真实产品准入无法验证 |
| C03 | code/refresh表单、Basic、PKCE/state/nonce、binding/store、logout/backchannel | **缺exp反例失败**；真实code/refresh/撤销无法验证 |
| C04 | OBO subject_token vs service workspace；client/aud/act/mode/scope隔离 | 源码/单测通过现有范围；单产品缓存假设禁止直接共享，真实grant无法验证 |
| C05 | 视觉读取C2单产品/批量端点、订阅字段、tier/bundled/limits/pools及45s | 原件已读；本地parser unknown→0差异保留，部署快照无法验证 |
| C06 | product-access请求无浏览器选scope，响应subject/product/org/workspace一致 | 注入scope反例通过；当前发布schema样本及授权真实值无法验证 |
| C07 | roster只读前10项摘要，权限范围不从人数推断 | 源码核查完成；不能将摘要当完整名单，真实分页/发布样本无法验证 |
| C08 | allowed Origin/no query、无cookie204、20s心跳及revoked | 无cookie实际分支通过；真实注销传播无法验证 |
| C09 | 标准路由转发、原文HMAC/轮换、seq/幂等事务、provisioning读票/ACK写票分开 | 既有测试与无签名HTTP通过；body界限/严格header与外部副作用需修复设计，真实投递/登记无法验证 |
| C10 | counter必填体、幂等范围、report/reserve区别、event收据和失效先于markFlushed | 表格已视觉读取且11个计量测试通过；真实扣量/余额无法验证 |
| W01 | 独立员工client/cookie、claims及logout helper/store/backchannel | 审计完成，浏览器binding/晚到callback围栏/存储错误处理差异禁止直接复制；真实员工会话无法验证 |
| W02 | ProductDelegation Basic编码、server-held subject_token；owner不授业务权 | 文档与模拟HTTP/错误边界测试通过；当前授权目录/准入正向无法验证 |
| W03 | OperationsView/Member、nullable显示、精确revision、分页409重读 | 文档共用schema已读，现有范围测试通过；真实目录分页/人员撤销无法验证 |
| W04 | OPS02/03/04共用command字段、reason、If-Match、幂等；OPS11持久事件；412与409区分 | 原件参数审阅完成；Karda无该adapter，框架也未实现，不能执行写联调 |
| W05 | GRANT/EXEC/CTX原件、严格员工/任务二选一、票据profile/purpose/act等 | **契约版本一致性失败**：当前目标cost-context与Karda历史context路径及response形状不同；缺部署SHA无法决定沿用/迁移，禁止自动改路径 |
| W06 | M2库存票scope/purpose/300s/无员工claims、精确string、900s、回执/冲突/unknown | 模拟测试通过；原件仍标本地未发布，不能确认当前生产能力或发真实库存 |

飞书表格的AX不可读没有继续作为阻断：本轮已通过截图视觉核对C2信封、C1换票、C3消费与配发列表相关表格。原件包含历史/目标/本地实现状态；**阅读完成不消除版本冲突**。完整生产wire一致性无法验证的原因是缺少可绑定的已部署版本/注册/会话/样本，以及已发现W05差异，不能把“看过文档”写成“线上schema相符”。

## 明确无法执行或未通过的项目

| 项目 | 实际尝试与证据 | 当前结果 | 恢复验证所需条件 |
| --- | --- | --- | --- |
| 真实customer/workforce正向联调 | 配置存在检查、Discovery、local session/access/login/events、生产session两次请求 | **无法验证** | 本产品合法注册/受信平台地址、启用的server配置、授权测试会话及测试workspace/员工；不在聊天传secret |
| 生产接口版本一致性 | 文档原件视觉/文本核对与Karda/vxtpl源码对照 | **未通过/无法确认部署兼容** | 平台owner固定适用契约与部署SHA，尤其context版本；本批不擅自改平台或产品端点 |
| GitHub强制保护 | main/protection API403；Environment rules=[]、admin bypass=true | **不符合要求** | 支持私有保护的套餐及有效配置，API重验；不改公开、不绕过 |
| 当前PR独立人工review | framework PR1 reviews=[]；platform PR767 reviews=[] | **不符合要求** | 非PR作者且有权限、已配置的人类reviewer实际批准；agent不能代审 |
| GitHub托管release preflight真实执行 | main上的release.yml查询404 | **当前无法执行** | 经独立review且保护有效后合并工作流；不能为了测试先合并未审代码，也不能本地伪造GITHUB_ACTIONS |
| 新包运行时/SSR/RSC/browser、HTML/Figma | 两包清单private0.0.0且无exports/源码实现 | **PF00不适用，尚无对象可验** | PF01/PF02/PF05实施后验；不将这些列为本轮跑过 |

本轮验证已经给出逐项结果；PF00整体仍为失败/阻断，不能批准发布或声明收口成功。问题修复归属写入批次：缺exp与RP隔离在客户/员工实现前强制修复和加入负向测试；平台版本由权威确认。只有条件改变才能重新跑相应验证，不重复写“待验证”而不执行。

## 可重复诊断

```powershell
pnpm verify:pf00 D:/MyWebSite/vxtureagents/vx-agent-vxtpl D:/MyWebSite/vxturestudio/vxture-karda D:/MyWebSite/vxture/framework-pf00-authority
```

执行框架checks/test、来源新鲜度、planned发布拒绝、缺exp本地反例、HTTP和GitHub只读探测，产物output/pf00/verification.json。有failed/unavailable时明确exit1，不能把这条命令的红色当需要放宽的测试；它不在普通CI内冒充兄弟仓/真实会话已存在。当前审阅快照另存21-pf00-verification.json；是带时间的事实记录，不是永久有效授权或通过证书。
