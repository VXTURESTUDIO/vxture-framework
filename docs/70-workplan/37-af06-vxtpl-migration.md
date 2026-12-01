# AF06 产品迁移与阻断

状态：部分实施，未达产品迁移退出条件。用户批准整体AF06，不授权绕过发布审批或把未发布库写入产品正式依赖。

## 已执行

- 只读固定源工作树200279a4（203项dirty/276份来源哈希）与远端main449e171，详见output/af06/product-baseline.json。独立管理工作树基于最新origin/main，源修改原样保留。
- examples/vxtpl-integration/src提供产品自有PostgreSQL CAS、客户/工作人员独立注册装配、App server到AI server的请求级授权绑定。不是第五个通用包，不发布、不复制框架实现到产品。
- PostgreSQL真实容器5组：首次插入、并发CAS、重开与旧版本拒绝、service role无DDL/delete、键隔离。上下文注入6组：服务端opaque身份、客户执行链、产品权限复核、workspace切换、员工无客户回退、错误产品拒绝。后者不是live SSO。
- 产品隔离分支scripts/framework-candidate保留可评审候选，不挂载、不改变现有登录、路由、依赖、Docker或生产DDL。

## 本次实际外部检查

2026-12-02重新读取：框架main保护HTTP403（套餐限制），package-release protection_rules为空，PR18 OPEN/reviews空/mergeCommit为空。四包private0.0.0、release planned，不存在已批准正式发布版本。AF03 DS发布仍按用户要求暂缓。不能用file依赖/本机link/复制框架源码/自审合并规避。

源树Node22容器与框架Node24、远端main DS5与dirty设计DS17也不同。不能在缺可消费版本时全量替换主产品再称已迁移。可信staff注册和产品权限/成本配置未验，不能以客户owner或开发sample生成员工授权。

## 任务状态

| 任务 | 状态与剩余 |
| --- | --- |
| M01 基线 | 哈希快照与隔离工作区已完成；dirty对main逐项采纳仍待办 |
| M02 依赖/运行时 | 正式版本发布阻断；Node24/容器尚未迁移 |
| M03 产品配置 | 独立双平面装配候选已实现；品牌/路由/可用能力完整目录待接 |
| M04 客户接入 | App→AI请求级绑定候选通过；现有认证替换和真实平台未实施 |
| M05 员工接入 | 独立注册/缺配置拒绝候选；真实staff环境、角色策略/审计待接 |
| M06 Shell/门禁 | AF03依赖与设计差异阻断，尚未替换 |
| M07 AI持久化执行 | PostgreSQL CAS和DDL候选通过；Prisma映射/db-init增量/可靠worker/Atlas/Runos/审计/对账证据/历史草稿待接 |
| M08 AI前端 | 未迁移，不宣称旧两套实现已统一 |
| M09 设计与清理 | 当前设计基线正在复验；不提前删除旧代码，不宣称HTML/Figma已同步 |
| M10 产品验收 | 未通过，候选测试不是产品设计门禁/生产构建/平台live验收 |

剩余仍4个执行批次AF03、AF06、PF08、PF09；AF06不减计数。下一步先取得正式发布/读取条件和staff接入配置，再以独立产品PR切换；框架候选不作为正式发布替代。
