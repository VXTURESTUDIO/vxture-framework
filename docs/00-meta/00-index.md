# 文档地图

- [S5 AI组合与连续性](../30-design/framework-system-plan/fw43-ai-composition-and-continuity.html)：四容器、双端隔离、共创和任务恢复，336源码/40React/63浏览器；当前余S6一阶段6任务、原4主批次。
- [AI组合接入指南](../40-implementation/108-ai-composition-and-continuity.md)：包边界、profile、单会话journal、权威恢复、DS区域、业务草稿采纳与生产职责。

- [S4配置与权限分层](../30-design/framework-system-plan/fw42-configuration-and-permissions.html)：六任务、两端配置与本地角色、事务审计和326源码/38React/67浏览器/8PostgreSQL；当前余2阶段12任务、原4主批次。
- [配置与权限接入指南](../40-implementation/107-configuration-and-permissions.md)：schema/来源、编辑器、双平面工厂、HTTP、成员/资源边界与生产宿主职责。

- [S3工作对象闭环](../30-design/framework-system-plan/fw41-work-object-workflow.html)：六任务、同一对象五页面、DS复用、草稿/冲突/回执恢复及312源码/38React/46浏览器检查；当前余3阶段18任务、原4主批次。
- [工作对象接入指南](../40-implementation/106-record-workflow.md)：纯pages入口、model/adapter/persistence、版本与原请求、内部样本和正式业务边界。

- [S2 外壳与面板交付](../30-design/framework-system-plan/fw40-shell-and-panels.html)：六任务、同端面板、恢复及区域仲裁；301源码/38React与浏览器证据；DS31项既有失败明确保留。当前余4阶段24任务、原4主批次。
- [外壳与恢复接入](../40-implementation/105-shell-panels-and-recovery.md)：DS/FW/宿主职责、范围恢复、检查器优先与稳定辅助区域。

- [全部体系批次与 S1 交付](../30-design/framework-system-plan/fw38-system-batch-register.html)：S0–S6 全表、EG01 已完成专项、当前剩余3阶段/18任务及原4主批次交叉关系；S1历史证据保留；统一模块/页面目录、双端导航及本地验证。
- [模块/页面目录接入方法](../40-implementation/104-product-page-catalog.md)：纯目录装配、投影、子页/别名/启用/显示权限与业务授权边界。

- [EG01 产品入口与门禁双平面隔离](../30-design/framework-system-plan/fw37-entry-plane-isolation.html)：双端页面身份、favicon、准入投影、回调身份域、成员权限和中央撤销；294项源码、32组签名/Redis集成、68组门禁视口及9组流程通过。开发样本与正式平台边界分别记录。

- [SA01 双平面与页面体系架构](../30-design/framework-system-plan/fw36-system-experience-architecture.html)：先定义用户/运营平面、端身份与favicon、业务页面分类、配置分层、导航、门禁面板及AI模式；DR01作为现状差距附录。

- [DR01 页面设计逻辑逐项诊断](../30-design/framework-system-plan/fw35-page-framework-design-review.html)：逐页职责、结构差距、交互链路、DS复用与建议修正顺序；本轮仅诊断，未重构产品页面。

- [HY01 开发预览水合根因](../30-design/framework-system-plan/fw34-hydration-root-cause.md)：服务端/客户端ID对照、独立复现、根Provider挂起边界及本地修复证据。

- [CW03 Framework区域留白全面走查](../30-design/framework-system-plan/fw33-region-walkthrough.md)：72个页面/状态双视口、66组公共门禁、两处补漏及独立开放的开发态水合问题。

- [CW02 左中右区域留白统一](../30-design/framework-system-plan/fw32-shell-region-spacing.md)：区域容器统一四周留白，页面移除外层padding，导航和验证面板共用DS规范。

- [CW01 内容宽度与页面留白收敛](../30-design/framework-system-plan/fw31-content-width-convergence.md)：1440px可用内容、DS统一安全留白、双端页面/门禁/响应式矩阵。

- [HC01 产品 Header 面板一致性](../30-design/framework-system-plan/fw30-header-panel-consistency.md)：产品级唯一配置、跨路由面板、认证变化与逐页对比。

- [HR01 工作空间首页恢复](../30-design/framework-system-plan/fw29-workspace-home-restoration.md)：DS 首页/任务卡、FW 通用配方、本地入口与实际验证。

> 本轮 Framework 系统规划与详细实施跟踪：[HTML 主入口](../30-design/framework-system-plan/index.html#overview) · [批次与进度](../30-design/framework-system-plan/index.html#tracking) · [决策记录](../30-design/framework-system-plan/index.html#records)。原 AF/PF 历史证据与主批次计数继续保留；本轮未执行统一检查。

- [AF03受控迁移](../30-design/96-af03-controlled-migration.md)、[执行清单](../70-workplan/33-af03-controlled-shell.md)、[验证与发布阻断](../60-operations/94-af03-verification.md)：候选实现与正式消费分开记录。

- [AF02 AI契约与状态机](../30-design/95-af02-ai-contracts.md)、[执行清单](../70-workplan/32-af02-ai-contracts.md)、[验证范围](../60-operations/93-af02-verification.md)：纯契约实现，不是AI完整功能。

- [DS/App/AI/产品职责与依赖](../30-design/90-app-ai-boundaries.md)：当前命名与架构决策。
- [AF00-AF06 推进清单](../70-workplan/30-app-ai-batches.md)：现有包更名、DS 拆分、AI 契约及产品验证。
- [DS/App 组件归属盘点](../30-design/91-ds-owner-inventory.md)：DS17 实际公共 API 与消费者首轮审查，待源码/Figma 深审。
- [AF01 完整归属与迁移契约](../30-design/92-af01-ownership.md)：18 类模式、12 项差异及公开 API/兼容设计。
- [AF01 机器来源与归属台账](../30-design/93-af01-ownership.json)：实际安装源码和消费者的哈希、导入/副作用与唯一 owner。
- [AF01 Figma 回读](../30-design/94-af01-figma.json)：两个文件的实际节点、实例引用和局部几何。
- [AF01 执行清单](../70-workplan/31-af01-ownership.md)与[验证记录](../60-operations/92-af01-verification.md)。

本仓是私有产品通用框架源码仓，不是产品运行服务。PF01提供本地构建与tarball边界消费者，尚无正式发布的框架包。

| 文档 | 内容 |
| --- | --- |
| [权威来源](../10-standards/10-authority.md) | 平台规范、文档编号与范围 |
| [框架范围](../20-specs/10-framework-scope.md) | 前端/server/产品职责及配置模型 |
| [架构](../30-design/10-architecture.md) | 双包、实例隔离、敏感依赖和运行边界 |
| [接口账本](../30-design/20-interface-ledger.md) | vxtpl已有接口入口与待核对字段 |
| [本地工作](../40-implementation/10-workspace.md) | 目录、命令、真实打包消费者和兼容矩阵 |
| [包发布](../50-deployment/10-package-release.md) | PR review、Environment审批与阻断项 |
| [保护状态](../60-operations/10-protection-status.md) | GitHub实际配置与套餐限制 |
| [批次](../70-workplan/10-framework-batches.md) | PF00-PF09及验收 |
| [Agent交接](../90-memory/10-agent.md) | 执行边界和后续工作 |

- [双平面安全边界](../30-design/30-two-plane-security.md)：客户/工作人员隔离、karda参考与待核实契约。

- [PF00决策与阻断](../30-design/40-pf00-decisions.md)：边界、凭证、纯契约入口、候选兼容与未验项。
- [威胁验收矩阵](../30-design/50-pf00-threat-acceptance.md)：后续实现的正反向证据要求。
- [机器接口台账](../30-design/21-interface-ledger.json)：来源快照与能力组核对状态。

- [Header模式契约](../30-design/60-header-modes.md)：显隐、单行长组件与搜索冲突/恢复。
- [第二轮源码审计](../30-design/70-pf00-source-review.md)：客户RP、工作人员差异与配发/计量审计待办。

- [PF00执行与收口清单](../70-workplan/20-pf00-closeout.md)：逐项结果、阻断与强制点。

- [PF00实际验证结论](../60-operations/20-pf00-verification.md)：156既有测试、失败反例、HTTP/GitHub结果与无法验证条件。

- [平台接口来源锁定](../30-design/22-platform-contract-pin.json)：M2现行context与历史P1提案的区分，源码审阅不代表已部署。

- [PF01边界实现与验收](../40-implementation/20-pf01-boundaries.md)：本地导出、私有tarball、Next与浏览器隔离证据。
- [PF01实际验证记录](../60-operations/30-pf01-verification.md)：81回归、真实消费者、六项证据篡改反例与发布拒绝。
- [PF02受控门禁](../40-implementation/30-pf02-gates.md)：单卡片、多状态、DS17消费、恢复层与真实打包/浏览器验收。
- [PF02验证与阻断](../60-operations/40-pf02-verification.md)：DS私有包401、Next兼容发现、真实已验与未验范围。
- [PF02 Figma快照](../30-design/80-pf02-figma-snapshot.json)：共享卡片及31个状态实例的实际回读。
- [PF03开工前核查](../60-operations/50-pf03-readiness.md)：DS读取已解除，真实授权环境、平台wire与发布保护的剩余阻断。
- [PF03源码核查](../60-operations/60-pf03-source-audit.md)：25个来源、82回归、7探针、4项抽取缺口与后续小批次。
- [PF03机器证据](../60-operations/61-pf03-source-audit.json)：源码哈希与离线观测；CI验证一致性及篡改拒绝，不能冒充线上验收。
- [PF03协议机制](../40-implementation/40-pf03-protocols.md)：独立runtime、OBO缓存、固定错误、严格C2与真实Redis缓存验证；未交付完整RP。
- [PF03客户RP与验收](../40-implementation/50-pf03-rp.md)：登录/刷新/撤销/准入/同源协调及真实Redis、跨进程、packed/浏览器测试；live与vxtpl迁移边界独立记录。
- [PF04工作人员接入](../40-implementation/60-pf04-workforce.md)：独立RP/实时中央关联/产品权限端口/审计/Owner目录、真实Redis及双平面浏览器验收。
- [PF04来源快照](../30-design/83-pf04-source-pin.json)：9份来源、三条只读中央协议，非部署证明。
- [PF05产品外壳](../40-implementation/70-pf05-shell.md)：G1–G9、DS面板/导航/偏好/Footer、产品区域与打包浏览器验收。
- [PF05 Figma模式快照](../30-design/84-pf05-figma-snapshot.json)：桌面双平面四模式，运行交互由浏览器验证。
- [PF06资源只读](../40-implementation/80-pf06-resources.md)：双平面资源/员工分页历史、精确读数、DS面板与权限前后复核。
- [PF06来源锁定](../30-design/85-pf06-source-pin.json)：实际平台只读接口来源，不代表部署验收。
- [PF06 Figma读数参考](../30-design/86-pf06-figma-snapshot.json)：DS实例状态与独立费用读数参考，完整运行验收以浏览器为准。
- [PF06实际验证](../60-operations/80-pf06-verification.md)：CI实际结果、artifact哈希、失败安装记录与真实平台未验边界。
- [PF07写入与事件](../40-implementation/90-pf07-writes-events.md)：员工命令/step-up/审计与客户配发/计量持久化恢复，DS/产品/平台边界。
- [PF07接口来源](../30-design/87-pf07-source-pin.json)：五条现行平台接口、stable写保护、ACK与step-up未验限制。
- [PF07验证与退出](../60-operations/90-pf07-verification.md)：本地实际结果、安装超时、最终PR同SHA检查及artifact核验程序。
- [开发者统一展示站](../40-implementation/91-developer-showcase.md)：4117统一预览、双平面六模块、交互样本与可执行浏览器验收。

- [AF03隔离迁移候选](../30-design/97-af03-isolated-candidate.md)：发布前可独立完成的接线、证据和正式提升条件。
- [统一进度与批次汇报](../70-workplan/34-progress-and-reporting.md)：AF/PF剩余批次、已有验证与每次交付的六项强制汇报。

- [AF04 yucer参考与AI面板设计](../30-design/98-af04-yucer-ai-panel.md)：最新远端来源、问题分级、DS/App/AI/产品边界与受控界面。
- [AF04执行清单](../70-workplan/35-af04-ai-ui.md)：设计/代码/打包/浏览器/Figma/最终评审逐项状态。
- [AF04验证与限制](../60-operations/95-af04-verification.md)：实际tarball、浏览器、反例、精确head CI和未交付能力。
- [AF05 AI服务端机制](../40-implementation/92-af05-ai-server.md)：原子命令/执行围栏/事件/确认取消/对账与产品端口。
- [AF05验证](../60-operations/96-af05-verification.md)：真实SQLite/进程退出/HTTP/SSE、packed、浏览器、反例与最终head退出。
- [AF06产品迁移](../70-workplan/37-af06-vxtpl-migration.md)：基线、PostgreSQL/双平面候选与未完成迁移及发布阻断。

- [109 系统统一验收与复验](../40-implementation/109-system-acceptance.md)

- [110 首页板块组合与重点统计](../40-implementation/110-home-block-composition.md)

- [111 产品运营工作台装配](../40-implementation/111-operations-workspaces.md)
