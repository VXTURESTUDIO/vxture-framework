# S6 系统验收与复验

2026-12-15 FW62：用户批准R01–R06后六批仓内公共模块和开发宿主已本地完成（6/6，剩0批）；340源/53React/宿主类型、DS355/UI737、样式与token守卫、RSC入口及13守卫变异自测通过。8页×两尺寸、内容到概览审计导出链路、额外5跳转/状态检查、首屏宽屏1920无跳变通过。失败尝试保留，精确输入/七tarball/日志见[FW62](../30-design/framework-system-plan/fw62-operations-refinement.html)。FW775b0d7/DS6e234b0未提交内容，不是新CI或发布。S6顶层03–06仍4项，原AF03/AF06/PF08/PF09仍4项交叉不相加。生产存储/探针/权限绑定、真实平台与vxtpl采用、视觉验收及发布前提仍开放。

2026-12-15 FW61补充：[仓内覆盖缺口与六批建议](../30-design/framework-system-plan/fw61-framework-gap-audit.html)。以下验证是已有范围的历史结果，不能代表全部模块完成；S6-05扩展为仓内覆盖缺口收口及用户视觉确认，六个建议补建批次尚未启动。

2026-12-15。当前结果与剩余前提：[S6 HTML](../30-design/framework-system-plan/fw44-system-acceptance.html)。[全部批次](../30-design/framework-system-plan/fw38-system-batch-register.html)是当前计数入口；S6仍有4项验收任务，原4主批次不重复相加。

本页的 S6 复验流程用于历史验收。\`audit-vxtpl.mjs\` 和 \`test-vxtpl.mjs\` 需要原报告对应的产品候选快照。原报告记录了工作树改动，单独检出报告中的 HEAD 无法恢复完整输入。当前产品候选验收使用 [包发布流程](../50-deployment/10-package-release.md) 中的 RC 工作流，直接测试产品正式适配器。

## 验证对象

- 源码宿主：4117，真实DS/FW源码与本地开发样本。平台、模型、业务效果不是真实授权。
- 清洁消费者：`output/s6-acceptance/consumer/packed.json`，七个真实tarball与完整npm安装，无七包源码junction。
- 生产宿主：`output/showcase-candidate/<consumer>/examples/developer-site`。生产/components、/overview、/ai证明公开组件渲染；内部/frame页面在生产禁用。
- 实际产品：vxtpl工作树`edc96ba53d1c9e5fdd2ce347fde058f63e1f0c19`三适配器复制原文件后，对清洁七包严格类型与运行检查。现役路由没有切换，不称产品采用。

## 复验顺序

使用Node24、仓库pnpm10.30.3，设置`DS_CANDIDATE_ROOT`为实际DS候选。正式manifest中的DS17.0版本不变。

1. `pnpm check`，`pnpm test`，`pnpm test:react`。源码336项与React40项为本轮实际结果，新增测试后须更新证据而非借旧计数。
2. 设置`FW_ACCEPTANCE_OUTPUT=output/s6-acceptance`，执行`scripts/pl-final/stage-design.mjs`、`pack-consumer.mjs`、`build-browser.mjs`、`check-consumer.mjs`。这些脚本保留旧D段默认输出；S6使用独立目录，不覆盖历史。
3. 取消`FW_D_STAGE`及`FW_D_DESIGN_STAGE`，运行`test-consumer.mjs`取得清洁包协议证据。运行`test-storage.mjs`时显式设置隔离stage。只创建可丢弃PG/Redis容器，finally清理，不连接产品数据库。
4. `scripts/s6/install-next.mjs`为消费者完整安装Next、React相关工具，不使用工作区Next junction。设置`FW_PACKED_RECORD=output/s6-acceptance/consumer/packed.json`，执行`node scripts/showcase/run.mjs build`。构建隔离目录，不覆盖4117的.next。
5. 使用消费者自己的Next启动隔离生产宿主，记录`production-server.json`，运行`check-production.mjs`与`production-browser.js`。验证所有开发接口404、只读未导出方法405、无开发AI bootstrap；不要把预期拒绝归为UI错误。
6. 使用Playwright CLI的独立session依次执行`scripts/s6/page-matrix.js`、`panels.js`、`ai-coauthor.js`、`ai-layout.js`、`ai-lifecycle.js`、`ai-supplement.js`、`ai-final.js`。中间错误原日志保留。生命周期故障含3次503和1次403，最终矩阵应为零异常HTTP。
7. 设置实际`VXTPL_CANDIDATE_ROOT`，运行`audit-vxtpl.mjs`及`test-vxtpl.mjs`，复制未修改的产品适配器，使用公开包导入。产品正式manifest不能引用本地或未发布包。
8. `audit-external.mjs`只读核对GitHub保护、PR、main checks及匿名线上端点；不读取/输出凭证，不发起平台业务操作。匿名HTTP成功不代表真实平台验收。
9. `evidence.mjs --capture`生成输入与产物摘要；`evidence.mjs`检查时效；`test-evidence.mjs`执行10个篡改与错误归类拒绝。任何代码、tarball、结果变更都必须重新取得对应证据，不可只刷新摘要。

## 本轮修正

候选prepare移除FW `/pages/react`源码别名，CSS来源改为已安装包；宿主组合代码复制进入候选。Next与React必须来自同一清洁消费者，避免重复React dispatcher。内部禁用组件保留明确plane属性类型。开发AI hooks在生产不启动请求；旧AI样本HTTP入口生产返回404。

内部展示包仍private、不发布、不部署。生产构建是本机包消费验证，不是一个拟部署产品。

## 真实验收与发布

S6-03需要产品宿主的专用双产品/双端注册、真实主体授权及范围，取得正向、撤权、跨产品拒绝与原回执证据。FW不存储这些具体密钥或产品ID。

S6-04仍需vxtpl真实配置、工具链、DS5→17.1、路由/门禁/外壳/AI和历史迁移；切换验证后才删除旧模块。不得先删仍被路由引用的实现。

S6-05先收口FW61登记的仓内页面/机制覆盖缺口，按变更重验，再由用户确认页面视觉。agent审图与自动几何检查不能代签。

S6-06需要精确提交CI、独立人工review、受保护私有main与Environment、四包独立发布选择及受审就绪矩阵。当前保护403、Environment空规则且管理员可绕过，policy仍planned/private且仅App两包。本轮不改ready标志、版本、可见性，不合并或发布。

S2已有DS31项失败是保留债务，本轮未取得全DS通过。完整失败尝试和证据见S6 JSON。
