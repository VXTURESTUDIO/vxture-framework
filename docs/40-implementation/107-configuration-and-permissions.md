# 配置与权限分层接入

S4 本地工程入口。总批次与验收证据见 [fw42](../30-design/framework-system-plan/fw42-configuration-and-permissions.html)，[全部阶段](../30-design/framework-system-plan/fw38-system-batch-register.html)。本指南描述库和宿主的职责，不代表真实产品已迁移或取得平台权限。

## 四类责任

| 范围 | 来源与维护者 | 可影响内容 | 不在此范围 |
| --- | --- | --- | --- |
| 产品业务配置 | 产品宿主定义 schema；产品运营维护 | 产品默认行为、业务能力开关、运行约束 | 租户商业治理、平台员工准入、密钥、产品注册绑定 |
| 空间业务配置 | 当前用户的已验证空间；空间管理员维护 | 当前空间允许覆盖的业务设置 | 其他空间、产品全局、平台成员管理 |
| 个人显示偏好 | Header 账号面板及既有偏好 provider | 字号、内容宽度、显示密度等个人体验 | 产品配置版本与发布 |
| 部署绑定 | 产品服务端环境及可信注册表 | 身份域、产品绑定、端点与凭证访问 | 浏览器配置编辑器、FW 内置产品身份 |

产品运营与空间管理员是不同身份域。运营员工使用 workforce 工厂；用户空间使用 customer 工厂。不得把身份域判断改为一个可由浏览器切换的参数。

## Schema、来源和实际消费

从 `@vxturestudio/app-framework/contracts` 使用 `defineConfigurationRegistry`、`validateConfigurationValues` 和 `effectiveConfiguration`。schema 与业务键由产品定义，FW 不提供通用产品的全能配置表。

每个字段明确 `type`、`default`、`layers`、`merge`、`consumer` 和 `timing`；层级必须按低到高的显式顺序提供。`replace` 表示普通覆盖；`min/max/and/or/intersection` 用于逐层收紧约束。空间请求值与最终生效值可以不同，编辑器同时展示本层设置、生效值及来源链。

`consumer` 和 `timing` 是接入契约，不会自动执行产品业务。宿主必须让实际读取方采用相同 evaluator：展示字段在展示时读取，下一执行设置在受理新请求时取得不可变快照，当前围栏在每次受保护动作前重新判定。不要让配置页与业务执行分别实现合并规则。

内部样本中，并行上限实际控制工作样本的执行受理，复核要求及执行时限进入原执行回执的策略快照；后续配置发布不会改写旧回执。复核要求是结果需要复核的标记，不等同于本批新增审批系统。欢迎说明、工作模式和导出开关展示 schema 存取扩展能力，尚未接入正式首页、流程引擎或导出业务消费者，不据此声称这些产品能力已经实现。真实产品消费和采用在 S6/PF08/AF06 单独验收。

## 编辑器与页面

纯入口 `@vxturestudio/app-framework/pages` 导出 `createConfigurationEditor`；React 入口 `/pages/react` 导出 `ConfigurationWorkspace`、`RoleWorkspace`。

配置编辑器接收固定 `WorkflowContext`、`ConfigurationEditorAdapter`、`ConfigurationEditorStore` 和请求编号工厂。adapter 提供 `read/history/preview/apply/reconcile`，不硬编码产品端点。store 必须按 plane、scopeKey、generation 隔离；敏感配置不得进入浏览器或草稿。新会话代际不能复用旧会话请求。

协调器维护值、草稿基准、差异计划、待确认原请求和版本结果。字段或说明修改会使旧预览失效；发布前先保存原请求日记；冲突保留草稿，由用户读取最新版本、比较并明确 rebase，再重新预览。恢复历史版本也要预览，并创建新版本，不能覆写历史。

页面沿用 DS `ViewLayout/ViewHeader/Section/PanelCard/FieldGroup/Field/DataTable/DetailList/Dialog`。配置字段使用标准两列 FieldGroup，窄屏降为单列；业务页没有 Footer，没有页面根级横向 padding。个人显示偏好继续在 Header 面板。版本及审计属于当前配置链路的子页，不增加浮动导航明细。

`RoleWorkspace` 接收固定上下文、宿主成员目录、当前角色状态、动作授权上限、adapter 和原请求 journal。确认展示成员/角色、变更前、变更后和原因。不能把页面按钮禁用或 `canManage` 当作 API 授权。

## 服务端配置事务

从 `@vxturestudio/app-framework-server/operations` 使用现有 `createConfigurationService`、`createPostgresConfigurationStore`、`configurationSchemaSql`、`createConfigurationHttpHandler`。宿主负责数据库连接、schema 名、固定产品与空间目标、可信层级关系、已验证身份及动作权限。

同一事务内锁定目标、检查当前 revision、保存版本、写入幂等 receipt 和配置审计 outbox。预览指纹绑定 schema、来源层版本、命令与当前权限；过期或上下文改变需重新预览。业务事务完成前后复核身份和权限；权限服务与数据库之间不是分布式原子事务，真实资源围栏仍由宿主提交路径实施。

`reconcile(command)` 只读取原 requestId/subject 对应回执，并核对请求摘要，不重放发布。HTTP 配置命令增加 `action: "reconcile"`，不携带 previewToken。所有 POST 仍经过同源/CSRF 校验，包括只读回执查询。

`createConfigurationAuditDrain` 将 outbox 转存到统一审计存储，保留 customer/workforce plane。迁移给旧 outbox 行添加 workforce 默认值；已有历史含义不变。转存失败保留 outbox，可继续投递，不重放业务发布。

## 双平面本地角色

| 责任 | 产品运营 | 用户空间 |
| --- | --- | --- |
| 解析 | `parseProductRoleState` | `parseWorkspaceRoleState` |
| 服务 | `createProductRoleService` | `createWorkspaceRoleService` |
| PostgreSQL | `createPostgresProductRoleStore` | `createPostgresWorkspaceRoleStore` |
| 本地动作 | `effectiveProductActions` | `effectiveWorkspaceActions` |
| 当前权限组合 | `createProductRolePermissionPort` | `createWorkspaceRolePermissionPort` |
| 角色管理 access | `createProductRoleAdministrationAccess` | `createWorkspaceRoleAdministrationAccess` |
| 动作及资源解析 | `createProductPermissionResolver` | `createWorkspacePermissionResolver` |
| HTTP 会话校验 | `createOperationsHttpSecurity` | `createWorkspaceHttpSecurity` |
| 角色 HTTP | `createProductRoleHttpHandler` | `createWorkspaceRoleHttpHandler` |

运营 subject 必须属于既有 opr 身份域，空间 subject 拒绝该前缀（包括大小写变体）。用户工厂不是运营工厂的身份域别名。共享历史类型名不表示共享身份与权限。

角色 SQL 状态与回执按宿主提供的 partition 锁定。partition 必须包含产品部署、plane、当前空间；不能把多个空间交给同一个角色分区。角色变更、revision CAS、幂等 receipt 和审计记录同事务提交；任何一项失败都回滚。

空间成员分配强制调用宿主 `memberAllowed(subject, authority)`，且在提交前再次核验。成员目录必须来自当前已验证空间；不能只检查输入 ID 的格式。运营角色赋值也不能产生平台员工准入资格。

授权规则是“当前平台准入 ∩ 本地动作 ∩ 当前资源关系”。动作列表不能超过操作者授权上限；本地管理员没有 Owner 通行证。读取操作前后核对平台、角色版本与资源范围；写操作取得 command fence 后，宿主在业务事务中核对该 stamp。角色服务 `recheck` 在持锁期间不能重新从另一连接打开同一角色存储，以免死锁。

首次管理员必须来自经审阅的宿主初始化迁移。空角色表不能把第一个访问者自动提升为管理员。示例中的固定管理员只是内部 fixture 的初始化数据。

角色 HTTP 保留原 POST 命令格式；查询原回执使用 `{ action: "reconcile", command }`。同样校验会话、身份域、同源和 CSRF。选择哪一个安全工厂由宿主固定，不接受浏览器提供的身份域。

## 失败与边界

明确拒绝、revision 冲突和被使用的角色不能当作成功。网络断开、超时或无法证明结果时保留原请求，页面只读查询；查不到回执不等于已回滚，不允许自动创建新请求重试。后台无法提供最终证据时继续保持待确认，交由宿主的持久事务与恢复流程核实。

内部开发 BFF 仅在 development、允许的 loopback 4117 Host/Origin 下开放。HttpOnly 样本 cookie 隔离浏览器；空间分区隔离配置、草稿、角色与审计。内存事务用于展示与故障注入，进程重启会丢失样本数据并改变 generation；它不是生产存储，也不连接真实平台。

本批验证了独立 PostgreSQL 的真实 SQL/CAS/审计回滚与 outbox 恢复。尚未执行新生产宿主构建、新 CI、真实平台、vxtpl/Karda 采用、人审或发布；正式 DS 17 依赖 pin 保持不变，候选验证使用当前本地 DS 17.1。
