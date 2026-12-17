# PF00 执行与收口清单

日期：2026-12-01。状态：本轮验证已执行完，整体未通过；失败和不可执行条件见60-operations/20-pf00-verification.md。以下区分文档/检查器交付与运行实现，不能把后续验收提前标为通过。

| ID | 任务 | 本轮结果 | 完成依据 / 未完成的具体动作 |
| --- | --- | --- | --- |
| T01 | DS/框架/产品职责、双包嵌入、双平面边界 | 文档完成，待人工review | 10架构、40决策，平台PR767；无秘密、无跨产品凭证共享、无容器 |
| T02 | Header多模式、中部长组件、G8纠正 | 契约与检查完成，UI未实现 | 60/61号契约schemaVersion2：G8固定button-group，只允许buttons{id,labelKey,functionKey}；拒绝任意action/slot；PF05做实际DS/HTML/Figma/浏览器 |
| T03 | RP登录/退出/撤销、配发与计量来源核查 | 本轮定向源码审计完成，差异未修复 | 38份字节快照与70号审计；W01原先把可选claims写成必需校验，已纠正；Karda绑定/注销围栏/写存储/报错差异已明确，不直接复制 |
| T04 | 所有能力逐端点权威wire schema、错误、版本 | 已审查，版本一致性未通过 | 相关视觉表格与OPS共用command/执行已实际核对；W05路径/响应版本不同，生产schema无部署/会话样本，不能验为相符 |
| T05 | 发布预检检查实际人类批准 | 检查器与负向验证完成，线上权限未验 | 精确main SHA→已合并PR→最终head人工批准；非作者/非Bot/同head/合并前/未dismiss/无changes；Environment防自审 |
| T06 | 本地质量、来源新鲜度与远端同提交CI | 实际执行通过 | pnpm check/test、38源码hash、diff-check；首次运行失败时必须修正并重跑，不沿用旧报告 |
| T07 | GitHub私有保护、独立人工review | 外部阻断 | 2026-12-01复查main保护403；Environment rules=[]、can_admins_bypass=true；两PR reviews=[]。保护及独立review均不可由agent模拟 |
| T08 | 独立产品注册/部署SHA/真实授权环境 | 已尝试，无法验证 | Discovery200；127本地session匿名、login503未配置、access开发open；生产session两次连接中断；配置缺值，无法继续正向联调 |
| T09 | PF00退出确认 | 未满足 | T04、T07、T08未完成，不改release planned/private、不合并、不发布、不自动PF01 |

## 可执行检查

```powershell
pnpm check
pnpm test
pnpm check:contracts --sources D:/MyWebSite/vxtureagents/vx-agent-vxtpl D:/MyWebSite/vxturestudio/vxture-karda
pnpm release:prepare
```

前三条应成功；release:prepare此阶段必须失败（planned未批准），若意外成功就是门禁回归。台账source hash检查失败时先审查来源变化，不能只改hash。CI不持有兄弟仓，不能冒称其检查源码新鲜度。Header配置测试只验证配置结构/规则，不等于渲染或授权。

## 每项开放问题的实际强制点

- A01/A03：21台账每行schemaStatus=partial-source-inventory、readiness=blocked-for-extraction，包private且无exports；完整schema、语义和平台版本核对前不创建对应联网adapter。台账检查禁止伪造ready/live通过。
- A02/A04：70号列出需设计/修复的具体差异，归属PF03/04/07实现前验收。本轮只审计，不修改Karda或将弱实现当通用标准；风险不会因为转为实施任务而消失。
- A05：真实验收live=not-run，后续packed/隔离测试不替代真实身份；release readiness仍false。
- A06：GitHub预检前后两次fail closed；PR作者不自审，Environment防自审，默认dry-run，不发包不改公开。

## 需人工/外部动作

在支持私有仓规则的GitHub套餐/权限下启用并验证main与Environment保护；安排非PR作者、已配置且有权限的人类reviewer。保护查询所需权限也必须有真实证明。平台授权环境与产品注册证据在联网验证前提供，不能从代码中的变量名推断已注册。

当前框架PR1、平台规范PR767仍等待review。即便所有CI通过，也不等于以上两项已经完成。

最终本轮验证报告：[20-pf00-verification.md](../60-operations/20-pf00-verification.md)。既有测试156通过，另加缺exp反例实际失败；5条HTTP拒绝分支符合预期。已执行不等于已验收，不再以“尚未读取表格”作为停工理由。

## PF00 最终工程收尾

最新复核结论：内部工程交付与当前可执行检查完成，正式验收仍由外部条件阻断，不宣布PF00正式通过。

| 项目 | 最终处置 |
| --- | --- |
| 缺exp缺陷 | 已修复并补回归，独立vxtpl PR114，远端CI通过，尚未合并/部署 |
| W05接口差异 | 核对M2与平台提交后确认是此前历史提案误用；撤回误报，锁定context路由及source hash，新增6条检查 |
| 框架本地验证 | 65测试通过，38源码新鲜度通过，缺exp反例现拒绝，context源/消费者引用一致 |
| 产品回归 | vxtpl85、Karda15通过；与框架合计165，独立工作树21测试不重复计数 |
| 实际HTTP | 5条拒绝分支通过；Discovery可达；local是未配置开发放行，不能真实授权 |
| 正向联调/生产schema | 已尝试，缺本产品启用配置/授权会话与可验证部署；生产session连接失败，记录为无法验证 |
| GitHub保护/人工review | API403/空环境规则/无review；已验证不满足，禁止绕过 |
| 工作流运行/发布 | main未审工作流404；必须保护与人工评审完成后合并才能实际运行，不为消红先合并 |

最新事实快照：60-operations/23-pf00-closeout-verification.json。原21号事实快照保留首次失败记录。这里“工程收尾”不修改原定正式退出标准，不开放PF01、不解除发布门禁。后续只在外部条件有变化时复验对应项，不反复把同样条件列成未执行任务。
