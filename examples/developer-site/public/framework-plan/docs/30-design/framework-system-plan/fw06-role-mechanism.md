# FW06 · 产品本地角色机制（源码实施，未验证）

范围：产品员工运营端的本地动作权限。平台负责员工认证及产品准入，Framework仅持有opaque分区、员工主体引用、本地角色/动作映射、修订及审计；不创建平台账号，不变更平台owner/member资格，不管理租户。

## 源文件与装配

| 文件 | 职责 |
| --- | --- |
| operations/roles.ts | 角色创建/修改/删除、成员角色分配、CAS、相同requestId去重、授予上限 |
| operations/roles-postgres.ts | PostgreSQL分区事务锁、状态/回执/不可变审计原子提交、DDL文本 |
| operations/role-permissions.ts | 当前平台资格与SQL本地角色动作求交；管理权限适配，避免锁内重入 |
| operations/roles-http.ts | GET管理读取、POST显式命令，接公共Origin/CSRF安全入口 |
| operations/permissions.ts | 动作目录、资源关系、审计；查询前后复核和命令围栏 |

1. 产品声明动作目录与管理动作名称，不把产品注册code/ID/clientId放进Framework配置。
2. 宿主用审阅过的数据库迁移安装 `productRoleSchemaSql` 和 `auditSchemaSql`，二者同库同schema；本轮没有执行DDL。
3. `createPostgresProductRoleStore`保存角色与分配；`createProductRolePermissionPort`从宿主的当前已验证员工资格、资源范围组合本地角色动作。`createProductPermissionResolver`消费该port。
4. `createProductRoleAdministrationAccess`使用同一动作权限判断管理读取/修改，不存在平台owner绕过。该适配的recheck仅读当前宿主资格/资源版本，不在角色事务锁内用另一连接重新打开角色存储，避免自锁。
5. `createProductRoleService`提供put/remove/assign；put兼容创建与修改。删除仍被引用的角色返回in_use，必须显式解除分配，避免隐式批量权限变化。
6. `createProductRoleHttpHandler`搭配 `createOperationsHttpSecurity` 由产品挂载为私有运营路由。没有页面改动，没有自动挂载/公开端点。

## 授权和事务

- 平台准入、产品角色、资源范围缺一不可。平台资格失效后，历史角色分配不能恢复准入。
- 本地角色配置动作成为明确授权集合；只有未配置actions的新port兼容旧静态roles配方。提供actions时，即使角色名称相同，也不能绕过动作目录授权。
- 管理者只能授予/修改其当前自身拥有的动作范围；修改既有角色、移除既有分配同时校验旧/新动作，避免通过替换高权限角色绕过限制。
- 本地总revision覆盖角色定义及分配，第一次写入也受PG advisory transaction lock约束。进入事务后核对授权时观测revision，提交前再次检查平台/资源围栏。
- 状态、请求回执与不可变审计在同一数据库事务提交；数据库COMMIT响应丢失返回unknown_outcome。恢复必须使用同一requestId和相同命令，不能生成新键盲写。
- 空目录没有自动首用户/owner全权；初始权限需要产品宿主受审阅的bootstrap迁移。当前没有自动bootstrap或平台权限分配能力。
- 远程资格检查与本地PG COMMIT并非跨系统原子事务；严格撤销必须依赖平台实时状态/本地事件版本传播及业务执行点校验。不能将stamp声明为分布式授权原子性。
- 业务命令必须在自身事务执行点验证角色revision与资源围栏；当前resolver的commandFence不自动包办所有业务数据库。

## 实际限制及后续

源码实现上限为100角色、每角色500动作、5000员工分配；为有界通用实现，未做容量验证。读取管理目录需要管理读取权限，并不提供普通成员枚举。角色主体引用不等于平台成员名录。完整成员快照同步、离职清理策略、角色管理UI、锁死最后管理员的产品策略及真实宿主装配继续待办。当前SQL状态使用一个分区JSONB有界聚合，并非高并发大型IAM数据库；实际产品压力和迁移需后续统一验证。

没有运行测试、类型检查、编译、浏览器、真实数据库或平台调用；未声明能力验收通过。主AF03/AF06/PF08/PF09仍4批未收口。
