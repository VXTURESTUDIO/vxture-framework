# PF00 契约决策与评审材料

日期：2026-11-30。当前是部分核对的基础交付，不是 SDK 实现或平台联调通过。当前 PR 不进入 PF01，也不发布 npm 包。

## 依据与证据等级

机器台账见 [21-interface-ledger.json](21-interface-ledger.json)：16 个能力分组、38 份本地源码快照、4 份飞书参考。一个分组可能包含多个端点，不称为逐端点完整 schema。源码 SHA256 是读取时的工作树字节；HEAD 只标记当时基线，不证明未提交内容已上线。

用户提供的三份文档已经针对当前状态、配置、准入、人员分页及引用进行了阅读；进一步读取了《产品运营授权、计量与成本 API 参考》的 M2 状态、库存与 OPS08/09/10/11及错误规则。不是整本文档全部历史章节逐段核对。云端只记录标题、链接、阅读范围和必要约束，不另建平台 API 权威副本。

文档含历史状态：Karda 索引写 0.12.76，较新产品文档写 0.12.79；平台库存 M2 和 UI M4 标注本地验证、未发布。不能由其中一个版本号推断全链路上线；部署 SHA、独立产品注册和真实权限目录仍待验证。

## DS、框架与产品的边界

| 内容 | DS | framework / framework-server | 产品 |
| --- | --- | --- | --- |
| 基础控件与视觉 | tokens、字号/密度、按钮、输入、标准导航/面板 | 组合已有 DS；不覆盖内部字体/尺寸 | 提供业务语义与内容 |
| 门禁 | 展示原语 | 一套布局和客户18状态预设；400px；受控动作模型，员工只用适用状态 | 品牌、启用集合、可信目的地和状态数据 |
| G1-G9、用户/租户面板 | 标准控件 | 稳定分组与多模式布局、最小展示模型；无 Header 登录入口 | 目录/路由、组织简称与全称、工作空间/员工范围 |
| 会话与准入 | 不承担 | server 提供已核实协议/校验，前端只消费同源脱敏模型 | 产品注册、凭证、存储、路由和每个业务 API 的授权决策 |
| 资源/用量 | 展示原语 | 保留单位/来源/时点/未知值，按契约处理分页、收据、失效 | 资源键、任务编排、业务计量时机、数据和审计落地 |

框架不提供全平台万能账户，不将品牌名当产品 ID。产品 code 与工作人员 product UUID 是不同概念。工作人员是独立登录与授权平面，不能由租户 owner、浏览器 plane 参数或一个角色开关切换得到。

## 四类凭证必须分开

| 类型 | 来源与用途 | 明确禁止 |
| --- | --- | --- |
| 客户 RP / OBO / workspace service | 产品客户 client 与已验证组织空间，按各端点选择模式 | OBO 失败退 service；跨产品借票；把展示 fallback 当身份 |
| 工作人员 RP / ProductDelegation | 独立 workforce client/cookie；server-held subject_token 查询本产品准入 | 自动换成 L1 mgmt 票据；沿用客户订阅/席位或缓存准入 |
| 工作人员能力执行 | 员工或明确 task grant，绑定产品 UUID、stable/beta、任务及调用 | owner 自动获得内容/执行权；未知付费调用盲目重试 |
| InventoryReporter | 注册运营 client + 显式计量 profile；无员工登录也可上报 | 冒充员工执行或客户 workspace；unknown 转 0；自行配置 Opera profile |

OPS08 每次受保护操作前实时查询。200 authorized=false 是拒绝；401 是无效身份；503 是不可用。owner 仅给人员管理职责，产品仍检查内容/导出/执行等业务权限。OPS09 游标绑定产品和 revision；409 从首页重读，完整分页前不能清理本地角色。revision 为十进制字符串，不能转 JS Number。

OPS10 的 grant/revoke/transfer 与 If-Match、Idempotency-Key 已定位；OPS11持久分页与错误规则已定向核对，共用command schema和生产版本仍待核实。configure/recover 留 Opera 治理，不自动开放给产品。工作事件不能未经核实就宣称是 SSE 或注销传播通道。

## 双包入口决策（PF01 验证前不导出）

仍保持两个包。计划 `@vxturestudio/product-framework/contracts` 为无 React/DS/Node 副作用的纯 DTO 子路径；`/react`、`/client` 独立入口。server 只以 type-only 引用纯契约，禁止从前端根入口引入 React。PF01 用真实 tarball 安装、依赖图和 RSC/Node/browser 构建验证；如果打包工具使纯契约仍引入 React 或 peer 安装冲突，应停下提交契约包拆分提案，不静默增加第三包。

server 包由产品 BFF 调用：产品注入只读可信配置、credential provider、会话/锁/审计存储端口、fetch/clock 等边界。不存在按浏览器 productId 选凭证的通用代理。每 runtime 固定产品/部署/plane，配置轮换产生新 generation。秘密只在产品 server 内存/秘密服务，日志、浏览器模型和 tarball 不出现。

浏览器模型候选：带 schemaVersion 的 SessionSnapshot、GatePresentation、WorkspaceSummary、ProductAccessSnapshot、ResourceSnapshot；客户与员工为 discriminated union，不能用 workspace=null 表示全租户。资源用 loading/ready/unavailable/unsupported 表达状态，未知数字保留 null；display scope 只供并发隔离，不能授权。动作 ID 由受控枚举选择并交给宿主路由，不能传任意 URL 或任意 ReactNode 绕过门禁。

内部已验证 server context 由校验器产生，不能通过 TypeScript 类型断言“变成可信”；操作仍在最终目标端独立验证票据和权限。错误模型区分 anonymous/denied/unconfigured/unavailable/invalid-response/conflict/rate-limited/unknown-outcome，保留安全 correlation ID，不能把上游 body/token 透传给浏览器。

## 兼容与迁移

| 项目 | PF00 决策 | 仍需证明 |
| --- | --- | --- |
| 工具链 | Node24、pnpm10.30.3 | 当前 check/test 可运行 |
| 前端宿主 | React19、Next15 App Router、DS17 为首个候选 | 包导出、样式依赖、SSR/RSC、packed 安装及设计证据 |
| 服务宿主 | Node24 BFF，Next 处理器先留产品 | framework-server 不进入浏览器；宿主 cookie/header/stream 适配 |
| 版本 | 双包首轮契约同版本；DS 独立版本 | 精确依赖、迁移说明、旧协议兼容，不能静默升级产品 |
| 抽取方式 | 每能力先双实现对照，再切受控 adapter | vxtpl 原入口/状态/错误与授权语义保持；稳定后删除重复实现 |
| 回退 | 产品锁定上一个已验收版本及原 adapter | 不能回退为跳过授权；同一业务写操作不能双发 |

## 已发现风险与后续输入

1. vxtpl S2S 模块缓存依赖单产品进程假设；共享前改实例隔离，覆盖 issuer/client/plane/mode/scope/credential generation。不是直接复制 Map。
2. C2 已有 stage/client/product/workspace、45s 与失效写入围栏，需保留；不能错误当成仅 workspace 缓存，也不能把个人席位结果放入共享快照。
3. 当前容错配额 parser 的缺失转 0 不可成为框架资源模型。前10名花名册摘要也不等于完整名单。
4. 第二轮已读取客户RP login/callback/logout/backchannel、浏览器绑定/store及配发签名/事务来源，发现工作人员握手绑定差异；具体见70-pf00-source-review.md。完整权威wire schema与运行反例仍未完成，源码阅读不等于实现已验收。
5. 运营目录、授权环境、凭证注册及部署版本未验证，真实联调全部 not-run。Karda 源码只读，本批不迁移它的产品业务权限。
6. GitHub Free 私有仓保护仍不可用，package-release 无 required reviewers，main 无有效强制保护。PR 存在不等于审批完成；维持 planned/private，不代替人类 review。

## PF00 状态及退出条件

PF00.1 仓库治理材料与保护预检已实现；人工 review 和真实保护配置阻断。PF00.2 已完成第一轮源码/文档差异盘点、包边界决策和威胁验收矩阵；完整逐端点 wire schema 与上述未决项仍开放。因此 PF00 为部分交付，不能宣布验收收口或自动进入 PF01。

本批可验：`pnpm check`、`pnpm test`、台账来源字节核对。前两者由 CI 执行，不能访问兄弟私有工作树；来源新鲜度需在本地显式提供两个根目录。两者均不证明身份验证实现或实际平台授权。

Header模式修订：G4–G7可显隐并支持一个连续单行长组件区域；常态G6为图标，展开搜索收起导航为菜单图标。具体配置约束与搜索冲突/状态恢复见60-header-modes.md和61-header-modes.json；覆盖此前“所有页面固定显示九组”的表述。

## 2026-12-01 验证结论

具体执行已完成并记录于../60-operations/20-pf00-verification.md：156项既有测试通过，5个实际HTTP拒绝分支通过；额外missing-exp反例失败，W05当前目标与历史adapter版本一致性失败。真实customer/workforce正向授权、生产schema与GitHub审批执行按实际尝试判为无法验证或不符合条件。不是“未做完留待后续”；是带失败和外部阻断的NOT ACCEPTED结论。不删除既有未决约束、不改包private/planned。

## 最终收尾更正

缺exp已在独立vxtpl PR114修复并回归；此前W05差异结论撤回：误把历史P1 cost-context当成现行接口。M2校订和平台615ef150源实现均为context，现已锁定22号source pin并加负向控制。源码一致不等于生产已验证。最新工程检查全部通过；正式PF00仍受真实环境和审批治理外部条件阻断。详见60-operations/20、23号最终复核记录，优先于本文此前阶段状态。
