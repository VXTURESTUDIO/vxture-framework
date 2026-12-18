# PFN02＋PFN06 · 身份机制与公开包装配

日期：2026-12-10。状态：源码已新增和重构，未运行类型检查、测试、构建、浏览器、CI或真实平台调用；不作为批次验收证据。

## 共享机制与兼容入口

| 机制 | 优先入口 | 历史入口与处理 |
| --- | --- | --- |
| RP/Web处理器 | createBoundPlaneApp | createCustomerApp/createWorkforceApp 已标记deprecated，改为兼容装配并调用同一处理核心 |
| OIDC | createBoundOidcClient(namespace, plane, host) | createOidcClient保留兼容；两者使用createOidcOperations唯一协议实现 |
| 刷新/OBO/商业缓存 | createBoundProtocolRuntime | createCustomerProtocolRuntime/createPlaneProtocolRuntime复用同一协调核心 |
| 员工中央资格及操作 | createBoundWorkforceAuthority | createWorkforceAuthority保留兼容；复用同一协议实现 |
| 客户实时准入 | /platform createRegisteredCustomerAccess | 旧App组装方式仍在兼容区；优先路径使用registered HTTP，不要求产品补写端点 |
| 验收服务 | /integration createRegisteredPlatformAcceptance | 组合registered HTTP、客户端、实时目录、标准预检、PG回执/预算及安全HTTP |
| 浏览器页面adapter | /client createAcceptanceBrowserRuntime | 会话范围切换、旧adapter失效、CSRF及用户隔离journal统一装配 |

新App配置仅包含plane、environment、appOrigin、cookieName和TTL；不持有productCode/clientId/productId/密钥。OIDC和员工协议在单次操作期间从可信宿主读取必要注册字段用于协议归因，操作前后检查opaque namespace对应的注册/凭据版本；不把原始密钥保存为框架配置。旧入口仍持有旧配置，明确是兼容区，不能把它描述为全仓已没有这些字段。

OIDC使用固定平面、PKCE、nonce、JWT/JWKS及现有换票核验，网络绑定仍区分public issuer和受控网络地址。优先入口的Discovery/JWKS缓存为操作级；宿主可在既有pinned network端口管理公钥缓存。相比旧长生命周期缓存，其性能需在PFN09实测，不提前声称等价。

客户准入先读取45秒CAS商业缓存，再实时读取席位，核对subject/org/workspace/product以及前后上下文；席位不缓存、不由订阅或本地标签推导。product-access路径和响应约束定向复读vxtpl product-authority.ts及其既有测试源；本轮未执行测试，当前platform仓未找到该路由实现，真实部署版本仍须核对。

## 服务端与浏览器完整装配路径

1. examples/vxtpl-integration/identity.ts：两平面分别传入不可变opaque namespace及宿主注册/vault端口，组装Redis RP、共享协议和App处理器。资源展示继续使用既有纯投影函数，宿主提供可信产品归因；不是身份授权来源。
2. acceptance-server.ts：固定report和verification同源路径，按请求解析员工会话/策略/独立客户验收范围，创建registered acceptance runtime，返回有界JSON后dispose。pool/schema可共享，actor不可做全局变量。
3. registered-runtime.ts：按check ID选择授权绑定，创建真实协议客户端及实时目录，统一PG持久回执/尝试预算和HTTP守卫；缺模块保留未接入，不放宽操作目录。迁移仅返回SQL，由产品db-init审批应用。
4. acceptance-browser.ts：相同路径，宿主提供sessionStorage、session-bound CSRF getter和不含token的用户分区。进入会话后取新adapter；换用户/范围替换adapter；退出清当前用户恢复元数据；不清其他用户或产品草稿。

员工操作上下文与客户验收上下文分别比较，不能强制两平面相等，也不能以员工凭据替客户凭据。每次registered transport.current都重新检查员工subject/stamp/context，实际客户/模型/工具范围另行固定。单请求同check不能切到另一个验收范围。跨请求时，宿主authority stamp必须包含授权验收范围和成本策略版本；范围或策略变更须改变stamp/generation，避免相同员工会话下旧请求跨范围复用。

两调用模型场景仍必须提供permitConversation，预留整个场景成本；PG尝试次数不是费用授权。provisioningFact必须来自已提交账本。未知结果只查询原请求，缺上游lookup保留unknown，不能自动重跑。CSRF、权限审计、成本主体及真实绑定是产品宿主的必要事实端口，示例不提供默认放行实现。

## 剩余与退出要求

PFN02/PFN06的本轮源码结构已落地，但仍需本批最终调用图/兼容行为复核、真实最小宿主绑定及干净packed消费者验收。现有开发展示站未注入真实平台adapter，未改为假通过；旧src/planes.ts保留deprecated兼容候选，不是新示例依赖。没有将vxtpl切换到未发布包，也没有改变产品清理任务状态。

PFN03–05逐项链路、PFN07页面异步、PFN08台账与兼容清理继续在PL-FINAL推进。PFN09按用户要求暂停，PFN10未达到关闭门槛；AF03/AF06/PF08/PF09四主批次不关闭。

关联：[PL-FINAL任务表](fw15-platform-integration-final-batch.md) · [调用图](fw16-final-source-baseline.md) · [实施日志](fw06-implementation-log.md) · [HTML进度](index.html#tracking)。
