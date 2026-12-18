# Karda 产品运营案例与 Framework 收敛

日期：2026-12-09。用户指定 Karda 为首个产品运营实现案例，同时明确其实现并非最优方案。本文为源码审阅与架构输入，不修改 Karda、不证明现场接通。

## 认证与授权分层

产品运营账号使用 Accounts 的 workforce 内部员工认证域。Framework 不建立产品自己的运营账号库、密码或身份签发体系，也不将客户账号升级为员工账号。共用 Accounts 身份源，不代表客户与员工共用 RP 会话。

| 层次 | 权威与职责 | Framework 的统一能力 |
| --- | --- | --- |
| 员工认证 | Accounts workforce：账号有效性、登录、会话与撤销 | 独立 RP 接入和安全上下文；具体客户端、凭证与产品绑定由宿主可信适配提供 |
| 产品资格 | 平台当前产品关联、owner/member及资格版本 | 标准实时准入客户端、结果解析、成员快照和变更围栏；不能用本地镜像授予资格 |
| 产品操作授权 | 本产品的能力目录、业务职责与资源范围 | 可复用的权限求值与审计机制，产品声明动作/角色/资源；没有权限时默认拒绝 |
| 业务约束 | 各操作自身的版本、审核、资源归属和安全条件 | 命令前置检查、CAS/幂等、影响预览、确认、回执与未知恢复 |
| 运营外壳 | Framework编排，DS默认样式 | 统一门禁、导航、配置、诊断及审计配方，业务内容接入插槽 |

有效员工会话只是第一层。平台管理员身份、客户owner、产品owner与内容权限不得互相替代。平台关联owner/member由平台管理；产品内部业务角色分配是另一类操作，可在既有平台资格范围内执行，不得借此创建平台资格。

## 此前未定位接口的更正

Karda 接入记录216明确引用平台提交 `14b8c4c50c2f539dfcb0718ef7c22d2612f72184`。已通过本地 Git 对象读取该提交的 `bff/auth-bff/src/routers/product-operations.router.ts`，确认真实存在：

- POST `/oidc/operations/access`
- POST `/oidc/operations/members`
- POST `/oidc/operations/events`
- POST `/oidc/operations/mutate`

该版本要求 confidential workforce client 的 Basic认证和员工 subject_token；服务端从已登记客户端解析产品，不接受浏览器指定产品资格。其 mutate 是平台受约束的人员关联命令，不因此成为默认产品运营业务。

此前只搜索当前平台工作树得出“接口未定位”，不能进一步推断接口不存在。现已找到固定版本证据，撤销以“完全未定位”为由的阻断；仍需核对适用版本、后续演进与实际部署绑定。Karda文档中的历史CI/上线记录是该产品历史证据，不作为本轮Framework验收结论。

## 可复用内容与重构范围

| Karda参考实现 | Framework目标 | 不直接复制的部分 |
| --- | --- | --- |
| operations/lib/platform-contract、authority | 产品资格、同版本完整成员分页、实时校验、提交前复核 | karda字面量、产品UUID/凭证存储、特定环境命名与错误字符串 |
| operations/lib/session、identity、page-access | 员工会话、门禁login/denied/unavailable、撤销和恢复 | 产品路由耦合；不能单凭页面通过就放行API |
| operations/lib/access | 业务权限求值与范围、授权前后版本围栏 | Karda数据库/SQL/库范围；现有owner一律放行分支与后续设计“owner仅授权管理”的差异须专门审阅 |
| kb/configuration、operations/settings | 设置schema、作用域、预览、不可变版本、发布/回退与审计 | 知识库领域/生产模式等配置键，PG表与存储实现 |
| operations/audit及management | 稳定游标、筛选、导出范围交集、授权复核 | Karda知识/生产审计类型和数据查询 |
| execution-client / inventory-client | 执行、用量、成本、存量接口的完整适配输入 | 工作负载业务实现、产品私有任务及存储盘点算法；需另核对应平台版本 |
| operations-shell / management-frame | 运营外壳、页面级准入、统一DS组合 | 旧DS版本、硬编码蓝色/间距、Karda菜单和与旧工作台并存结构 |
| diagnostics | 接入中心入口参考 | 当前代码明确placeholder，不能当完整接入诊断迁移完成 |

## 不直接继承的差异

Karda当前工作树同时包含历史运营实现和统一知识核心迁移。360/340文档有后续基线覆盖提示；390设计明确平台owner自动权限仅人员角色管理，而旧access.ts的permits对owner直接返回true。该差异仅登记为当前源码与目标设计不一致，尚未核对所有运行路径，不据此宣称线上越权。Framework不能将其中任意一份直接固化为通用授权策略。

运营“人员与角色”至少分为平台资格的只读呈现/平台入口，以及产品内部业务角色管理。默认产品框架不提供平台资格发放、租户管理或销售管理。配置页仅管理产品能力/内容/行为；身份和凭证配置不进入产品设置表单。

## 实施输入

FW02固定四层独立上下文与结果模型，提供完整Accounts产品资格客户端及宿主绑定；FW03统一运营门禁/外壳；FW05抽取配置与产品权限管理机制；FW06结合vxtpl接入诊断和Karda运营执行接口；FW08以两个产品绑定检验复用。

Karda是机制与真实需求参考，不是样式或架构标准。后续优先确定统一契约，再迁移成熟机制；不整套复制页面，不建立第二套账户体系。本轮无代码迁移、无测试/浏览器/平台调用。
