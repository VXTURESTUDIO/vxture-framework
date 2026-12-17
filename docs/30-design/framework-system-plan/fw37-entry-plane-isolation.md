# EG01 · 产品入口与门禁双平面隔离

日期：2026-12-13。承接 [SA01 系统架构](fw36-system-experience-architecture.html)；本批只落实产品入口、门禁及其服务端准入链路，不把 SA01 的全部目录、业务页面、配置或 AI 任务标记完成。

[HTML 交付与检查记录](fw37-entry-plane-isolation.html) · [架构跟踪入口](index.html#tracking) · [机器记录](fw37-entry-plane-isolation.json)

## 两端明确区分

| 项目 | 用户面 customer | 产品运营面 workforce |
| --- | --- | --- |
| 本地入口 | `/frame/landing` | `/operations/frame/landing` |
| 页面身份 | 用户工作台、全局统一账号、组织/工作空间 | ADMIN · 产品运营、内部员工账号、本产品运营范围 |
| 浏览器身份 | 页面 · 产品；DS 产品 favicon | ADMIN · 页面 · 产品；DS 运营 favicon |
| 正式认证路由 | `/auth/*` | `/operations/auth/*` |
| 正式准入读取 | `/api/access` | `/api/operations/access` |
| 准入前提 | 用户身份、工作空间、产品使用权、权益 | Workforce 身份、本产品运营资格 |
| 具体业务操作 | 继续执行产品业务授权与范围校验 | 继续执行产品本地动作/资源权限与修订校验 |
| 不具备的权力 | 不能因空间管理身份进入运营面 | 不能管理平台租户、销售、订阅和席位；不自动访问用户业务数据 |

端身份不只用颜色区分。公共页 Header 保持运营 ADMIN 标识，卡片增加常驻端标签、专用欢迎词与账号说明；用户和运营门禁分别提供拒绝文案。蓝色产品与橙色运营 favicon 复用 DS 已登记资源，不绘制或复制新的主资源。

保持现有公共页配方：Header 64px、Footer 48px、chrome 1536px、主内容 1440px；桌面卡片 416×560 最小尺寸，窄屏随可用宽度缩小，内容不足以容纳时才撑高。账号摘要及动作仍底部对齐。本批使用 DS `StatusBadge` 等现有组件，未手写替代视觉组件或调整卡片几何。

## EG01 任务清单

| 任务 | 本仓交付 | 状态 |
| --- | --- | --- |
| EG01-01 端与路径边界 | 统一 plane 定义、路由归属、返回地址与门禁目的地校验 | 已实现 |
| EG01-02 页面可辨认 | 用户/运营 favicon、标题、ADMIN、端标签、账号说明及门禁文案 | 已实现 |
| EG01-03 同一准入投影 | 服务端新鲜事实生成 decision；客户端严格解析、平面核对及晚到响应围栏 | 已实现 |
| EG01-04 后台复核 | 身份域、回调落库前验证、独立会话、成员权限与中央撤销检查 | 已实现 |
| EG01-05 开发入口贯通 | 独立同源服务端样本、双端登录/退出和回跳；禁止浏览器存储自行放行 | 已实现 |
| EG01-06 工程与视觉检查 | 单元、实际签名 IdP/Redis 集成、双视口门禁、英文及详细证据 | 本地通过；结果与摘要见下文及机器记录 |

## 服务端与接口审计

| 链路 | 结果与修正 |
| --- | --- |
| 宿主绑定 | 一实例固定一个 plane；构造时拒绝用户端混入 workforce authority/policy/writes/resource/history，也拒绝运营端混入 customer 适配。绑定 generation 检查继续执行。 |
| URL/回跳 | 对本地路径统一规范化，识别编码后的 operations 段；拒绝编码分隔符、重复转义、跨端、API 返回目标和认证循环。旧兼容构造器与 preferred bound 装配共用同一规则。 |
| OIDC | 原有 Discovery/JWKS、签名、aud、PKCE、nonce、浏览器绑定和一次性 state 继续保留。补用户域复核，拒绝员工主体、错误 userType/realm、委托 act/mode；员工保持 opr/operator/openid/roles/jti/sid 与无租户上下文约束。 |
| 兼容性 | 用户旧 token 缺省 realm/userType 仍允许，以已验证 issuer/audience 和会话绑定为前提；明确声明错误身份域则拒绝。未擅自改变平台 token 契约或要求不存在的端点。 |
| 回调落库 | 即使使用自定义可信 OIDC adapter，也先复核 subject/sid/expiry/身份域及注册 audience，再检查中央会话，最后才存储并设置 Cookie。失败无登录成功 Cookie。 |
| 会话 | 维持按产品/plane/绑定 namespace 的 Redis 会话、刷新锁、撤销墓碑及 Cookie。错误端 Cookie 即使重命名也不成为合法另一端会话；路径和请求 origin 复核后才返回上下文。 |
| 中央撤销 | preferred 注册装配使用已有 `/oidc/session/status`；旧客户兼容装配补接同一检查。客户 SSE 心跳现在也通过 serverContext 重核中央状态。被撤销不返回受保护内容。 |
| 入口事实 | `/api/access` 和 `/api/operations/access` 保留兼容字段，增加严格 `decision` 投影；拒绝请求 query 选择主体。用户空间/席位/权益与运营资格分开判断。 |
| 业务授权 | entry decision 只用于页面准入显示，不作为 API 凭证。用户 UI/data 权益两个轴继续区分；运营 requirePermission 继续核对本地动作、资源、审计及 authority revision。 |
| 成员读取 | members 读取也必须有 `members.read`，通过 staffRead 在读取前后复核资格/权限/会话与修订；平台 owner/member 资格不能替代本地动作授权。 |
| 读取围栏 | 通用 resolver 在返回受保护查询值前后比较 scope/generation/authority revision；变化则丢弃值。写操作继续要求业务事务内的权限围栏，此查询机制不声称解决写事务原子性。 |
| 客户端 | 严格允许字段、plane、scope、generation 和 revision；跨端/畸形/HTTP403 中伪造 allowed 均失败关闭。限制响应体 8192 字节、10 秒超时、禁止跳转；清除/取消/新读取后丢弃晚到结果。 |
| 门禁选择 | 新增用户 permission-required，不误用员工权限说明；运营不出现订阅/席位/工作空间动作。共 19 种用户状态与 13 种运营状态。 |
| 退出与恢复 | 返回地址固定在本端；退出同源检查、先删会话再清 Cookie；另一平面会话不随当前端样本退出清除。恢复后重读服务端 decision，不从 localStorage/sessionStorage 授权。 |

直接使用 `createBoundPlaneApp` 的自定义适配仍承担可信协议实现；其 customer.central 可选是旧适配兼容点。推荐 `createRegisteredPlaneApp` 已装配中央检查，旧 `createCustomerApp` 也已补接。框架不持有具体产品身份、注册信息或密钥，产品宿主提供独立可信端口。

## 开发预览与正式能力分开

本地 `/api/dev/entry`、`/api/operations/dev/entry` 是仅开发、仅 4117 loopback 的样本路由。服务端保留随机不透明样本 ID，两端使用不同 HttpOnly/SameSite=Strict Cookie；没有平台 token、员工账户或业务授权。生产环境返回 404。固定允许的 Host 与 Origin 必须匹配，忽略 forwarded headers；外站、混合 localhost/127.0.0.1 origin 或错误 fetch-site 请求均拒绝。

样本不再使用 sessionStorage 的 sample-active 字符串作为准入依据。Next 开发热更新曾重建模块级 Map，造成切到另一端时原样本失效；现把同一进程的无权威样本存储放在专用 global Symbol 下，重载不丢会话，重启进程仍会清空。正式会话继续由宿主 Redis 管理。

`/frame/*` 的业务直达场景仍是用于检查视觉的 fixtures；本批没有把整个展示站伪装成有真实账号保护的产品，也没有关闭这些人工检查入口。实际 RP/业务门控在单元与签名 HTTP/真实 Redis 集成环境中单独验证。外部平台真实身份和产品部署验收不由本地样本替代。

## 验证与失败记录

本地最终结果：`pnpm check`、严格候选构建与 `pnpm test` 通过，294 项源码测试全部成功；两个平面的签名 IdP / 真实 Redis 集成共 32 组（用户 17、运营 15）通过。19 种用户门禁、13 种运营门禁及两种入口在 1868px / 390px 两个视口共 68 组检查全部通过，桌面卡片均为 416×560px；9 组登录、回跳、伪造存储、退出隔离、外站拒绝及中英文流程通过，最终检查窗口内浏览器错误为 0。

内部展示站源码类型检查通过，使用当前 DS 候选与显式公共入口 alias，沿用展示检查的 skipLibCheck=true；框架库候选构建仍使用严格声明检查。实际生成并消费七个本地候选 tarball，产物 SHA256 全部保留。没有运行本次改动的远端 CI、正式产品生产构建或真实平台账号验收。

最终具体数量、SHA256、日志、产物目录和浏览器结果见机器记录及 HTML。基于 FW HEAD `775b0d789e5313c6110df37f649527416a4fef20` 的未提交工作树；HEAD 不能代表当前输入，需结合文件摘要。DS 使用当前本地候选产物，正式依赖 DS17 的 pin 不变。

保留首次失败：DS dist 陈旧导致候选构建失败后重建；本轮早期文档资源目录不符合编号规则后修正为 35-assets；独立展示类型检查补齐 alias 后通过（Next 自身声明的检查使用既有 skipLibCheck=true 展示配置，库候选仍严格检查）；测试 fixture 错误复用变更后的 claims 已修正；Next 把 __dev 视为私有路由导致404，改为 dev；localhost 与127.0.0.1内部地址差异导致403、预览重启中请求断开、开发模块重载使样本丢失，均保留原失败输出并重新验证。不将旧失败或旧 CI 描述为本次通过。

## 交付边界与后续

本批目标是本仓入口、门禁及通用服务端机制。工程实现、实际本地验证、用户视觉确认、真实平台验收、正式产品采用和发布分别记账。本轮不提交、不开新 PR、不执行 CI、合并、发布或产品迁移；已有大量未提交工作保留。

SA01 的模块目录、全部页面类型、配置分层与 AI 仲裁仍按 S1–S6 后续范围执行，不能因 EG01 完成就标记全部完成。原 AF03、AF06、PF08、PF09 仍为 4 个主批次；真实平台/产品采用和人工发布门禁未被消除。推荐下一步围绕两端模块/页面目录与统一外壳策略继续，而不是继续增加互不关联的页面。
