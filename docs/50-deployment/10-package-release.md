# 包发布与人工review

## 公开源码仓的稳定版发布

Framework 2.1.2 使用已发布 DS 18.1.0。源码公开，GitHub Packages 保持私有。
在受保护的 FW main 上运行 `pl-final-validation` 的隔离验收，再以精确运行号和
attempt 触发 `prepare-stable`。公开工作流只保存 `source-proof.json`，
其中记录源码提交、摘要和验收运行号。

同一源码对应的七类验收证据与四份候选包放在维护者的 GitHub Release 草稿中，
草稿保持未发布。发布控制仓核对公开源码证明、草稿和 tarball 摘要，
由 `package-release` 环境的人类审批决定是否写入私有 registry。
产品从 registry 锁定正式包，再经产品 CI 和 Prod 审批部署。

## 私有稳定版准备（历史）

本批稳定候选固定 Framework `1.0.0` 与已发布 DS `18.0.0`。私有仓承接验收和只读打包。
在受审主干运行 `pl-final-validation`，输入私有证据 ZIP 的 asset ID 与 SHA-256。
归档包含 `acceptance.json`、`acceptance/` 下的七类发包证据和 `accepted-packages/` 的四份
tarball。`acceptance/stable-consumer.json` 记录 `frameworkSha`、`productSha`、
`designSystem`、`passed` 和有序 `packages` 列表，其中每包记录 `name`、`version`、
`file` 和 `sha256`。vxtpl 候选实际安装同一批 tarball，验证构建、隔离和代表性业务流程。Figma 对照与用户视觉验收使用对应记录。

稳定验收和源码 readiness 审查完成后，按精确验收运行和尝试号触发 `prepare-stable`。
该只读任务封存同一批包。控制仓通过私有请求核对归档 ID、摘要与七类证据，
分别以原生环境审批核验并写入 registry。

稳定版索引必须声明 `deferredAcceptance: ["realPlatformAcceptance"]`。vxtpl 从 registry 锁定正式包，
通过产品 CI 和 Prod 审批后，验收真实客户与员工登录、权限与撤权、C2/C3 和 Atlas／Runos 回执。
取得这些结果后才能关闭生产采用批次。生产仍由正式依赖检查保护。

## 2026-12-17 · AI RC 源码准备

`release-ai-candidate.json` 登记 `ai-framework` 和 `ai-framework-server` 同版
`1.0.0-rc.0`，使用已发布 DS `18.0.0-rc.0`。源码校验分别核对 App 和 AI
两对 manifest。AI 服务端打包后精确依赖同版核心包，候选清单参与源码摘要计算。
本次为源码和 tarball 工程验证。正式验收、审批及 registry 发布记录仍由各自流程产生。
AI 的候选流程按平台 §12.3 提案准备。该扩展仍待私有主干和控制仓只读验收。

在 `rc-validation` 选择 `ai` 并提供来自 vxtpl main 第一父链的精确 SHA。
工作流用 AF05 实际打包的两份 tarball 创建隔离消费者，再用 vxtpl 的 Prisma
存储适配器与临时 PostgreSQL 检查类型、CAS、撤权、回执恢复和可疑结果。
`prepare-ai-rc` 只读重验主干及当次 CI，核对验收记录并直接封存同一对 tarball。
`fw-ai-rc-<SHA>` 由独立控制仓 AI 工作流与请求核验，使用单独的 registry 写凭证。
实际包发布需该请求的原生环境审批。现场平台接通与生产部署另行验收。

## 私有 Free 仓的 App RC 准备

控制仓的只读产物验证和合成包写权限隔离已完成。私有 FW main 可以在
`rc-validation` 运行 App RC 工程验收，再通过 `prepare-app-rc` 生成
私有产物。准备任务两次核对当前主干、合入 PR、同提交 CI 与指定验收
运行和 attempt。该只读任务用同一提交的完整验收证据和包版本校验作为
打包条件，任务没有包写权限。
归档 `fw-app-rc-<SHA>` 供控制仓校验。PR 预审归档继续使用不同格式。
正式发布另经 `vxture/framework-release-control` 的保护规则、产物校验
及实际人工审批。现有 FW 原生发布工作流的保护检查保留。

App 两份源码 manifest 将 RC 版本固定为 `1.0.0-rc.0`，继续使用已发布的
DS `18.0.0-rc.0`。GitHub 源码仓与 registry 包可见性独立于 npm manifest
的 `private` 打包标记。版本进入源码不提升 release policy 的就绪标记。
FW 原生 `release-framework` 的打包和发布仍要求本仓已核准的 readiness
和同一提交的完整验收索引。

## RP03 · 正式 DS RC 与 FW 发布工作流

DS `18.0.0-rc.0` 已发布并验证完整性。FW 的开发依赖、App 和内部 AI
UI 的 DS peer 都固定到该版本，方便本仓统一构建。AF01 历史审计通过独立
开发依赖保留原始 DS 17.0.0 的源码证据。App 两包仍按候选计划预留版本，
源码的发布就绪标记在正式验收前保持 planned。

先运行 `rc-validation` 获取同一主干和指定 vxtpl 提交的验收产物，再用
`release-framework` 的 `dry_run=true` 准备不可变包。正式运行提供
`acceptance_run_id` 和 `dry_run_id`，GitHub 环境审批后下载前一轮包，
校验源码、通道、包组及证据摘要，随后发布。发起正式运行不会重新打包。

两侧预检用短期工作流令牌的 `checks: read` 读取检查结果。其余读操作
使用仅限 VXTURESTUDIO/vxture-framework 的 `FW_RELEASE_AUDIT_TOKEN`，
要求 Administration、Actions、Contents、Pull requests 及默认 Metadata 只读。
令牌待组织开通保护后配置。GitHub 官方说明 Free、Pro 和 Team 的 required
reviewers 仅适用于公开仓。私有 FW 需要同时支持分支保护和该原生审批规则的
组织方案，待实际读取确认后再执行发布。

2026-12-16本轮owner再次批准single-maintainer模式，优先于以下历史独立审查条款。
唯一维护者stonesmoker/163819449：main仍要求PR与当前CI、管理员不可绕过，
required_approving_review_count=0；package-release指定该人类审批，
prevent_self_review=false、can_admins_bypass=false。Agent不代替人类执行审批。
来源依据平台product_260 §12.1。源码要求该账号发起并合并的唯一PR、精确SHA/CI，
未解决changes-requested继续阻断；不声称存在第二人review。

DS已实际配置并重新读取验证上述main/Environment规则。FW实际写入main保护仍
HTTP403，写入required reviewer环境仍HTTP422（套餐不支持），已保留原始结果。
因此FW仍不能发包，不因单人模式或聊天批准绕过GitHub环境审批和套餐限制。

本轮还登记release-candidate.json：App两包1.0.0-rc.0与DS18.0.0-rc.0的未应用提案。
正式App源码仍private/0.0.0；本地rehearse-app单独复制已构建库、应用明确记录的
候选manifest转换，打包/安装到隔离目录并验证实际vxtpl适配器。它不会生成正式
发布验收索引，不改产品依赖，也不能作为已registry安装的证据。

2026-12-16 RP01修订优先于下文历史“所有通道八类材料”的表述。平台权威修订在
`D:/MyWebSite/vxture/framework-app-ai-authority/docs/30-design/product_260_product-framework.md`
§12，已获owner批准实施，尚未PR合并。当前支持rc/stable与app/ai/all独立选择。
现有private/0.0.0和planned标记均未自行提升，实际发布仍阻断。

RC要求frameworkImplementation、packedConsumers、productIsolation、
browserServerBoundary、candidateHostAcceptance五类精确材料；明确延期
figmaParity、vxtplAcceptance、realPlatformAcceptance、userVisualAcceptance，
不能把合成宿主测试填成真实采用。稳定包和 Prod 的当前验收顺序见本文首节。
两通道都要求精确main提交CI、独立代码review、受保护环境审批与审批前后复核。

工作流release-framework默认rc/app；rc仅接受`-rc.N`并发布到rc，stable仅接受
无后缀版本并发布到latest。不存在从rc证据直接晋升stable的路径。验收材料与
不可变产物均绑定channel、selection、sourceSha和源码摘要；跨通道/包组拒绝。
App包对可先验收/发布，AI仍可保持private/0.0.0，不是App RC的发布前提。

新增rc-validation主干工作流要求受审vxtpl精确提交，构建/类型/源码测试、真实
tarball消费者、隔离、浏览器/RSC边界及该产品适配器在已安装包上的验证完成后
才生成`framework-release-acceptance-rc-<selection>-<SHA>`。此工作流未远端执行；
缺当前DS正式候选、干净提交或产品适配器提交时继续失败关闭。稳定材料仍走
pl-final-validation及完整受审汇总，发布所需证据见本文首节。

prepare和publish消费相同选择和证据。publish先验证整个tarball集合，再检查所有
版本均明确E404，E401/E403/网络错误不得当作不存在；已有版本拒绝发布，不覆盖。
DS/FW/vxtpl兼容组合使用精确版本与lockfile integrity，当前vxtpl新增audit:cohort
仅验证准备条件，不能代替实际registry安装或平台验收。

本轮只读复核仍为FW私有仓main保护HTTP403、package-release无审批规则且允许
admin bypass；没有修改这些配置或提升readiness。DS公开仓无main保护/审批环境
也单独登记，不能借FW的规则称DS已经受保护。

仅发布npm库，不部署容器。私有源码与私有GitHub Packages；当前没有任何包正式发布。

## 两道review

1. **代码review**：短期分支 -> PR -> quality-gate -> 至少一名人工review -> squash main。main保护须强制检查及review并覆盖管理员。现有GitHub Free对私有仓不支持该保护；不能把PR存在当作已强制审批。
2. **发布审批**：main指定提交 -> 手动release-framework（默认dry_run）-> 保护预检 -> 真实打包/验收 -> 不可变tarball artifact -> package-release Environment人工批准 -> 再核验保护及SHA -> 发布同一artifact。不得由agent代替human点Approve。

当前审批候选reviewer为仓库管理员stonesmoker（GitHub ID163819449，来自当前登录账号）。正式启用时确认reviewer名单、self-review限制及触发人：必须启用prevent_self_review，发起人与批准人必须不同，不能让唯一reviewer发起后又无法批准。严禁用输入approved=true、Issue评论或仓库变量替代GitHub保护。

## 当前阻断

2026-11-30：组织VXTURESTUDIO为Free。创建package-release required reviewers被HTTP422拒绝（套餐不支持）；main protection读取HTTP403（需要支持私有保护的套餐）。Environment虽存在但protection_rules为空，不是有效门禁。

发布预检会读取仓库私有状态、Environment规则、管理员不可绕过、protected branch、PR review及quality-gate、当前main SHA及同SHA检查。API不可读取或缺任一项都失败；只有prepare没有packages:write，避免缺审批先取得发布权限。publish job在Environment之后再检查；该检测是防误配，不能代替GitHub本身强制保护。

需要组织升级到支持私有分支保护与Environment required reviewers的套餐，并重新核验API响应；本仓不改公开，也不假定某套餐名称必然覆盖所有规则。严格预检所需保护读取权限需与实际GitHub token权限核对，无法读取就保持阻断。

## 初始实现阶段记录

release-policy.stage=planned、八项readiness=false；四包private=true、版本0.0.0。真实本地实现和候选包验证不改变发布就绪状态。即使套餐问题解决，仍不能发布。实现、pack/消费者、产品隔离、浏览器边界、Figma、vxtpl采用、真实平台及用户视觉验收均须有精确材料，经review后才能变更为可发布版本。

publishConfig中不放access=public。GitHub Packages初次发布默认private，首次发布后必须核对包可见性、所属仓库和被授权产品的读取能力，不以源码私有推断包私有。

版本不可覆盖；发布先校验tarball SHA256、sourceSHA、包名和版本，预发布进入alpha/beta/rc对应dist-tag，不能误推latest。重跑遇到已存在版本会失败，不静默当成功，按registry内容/完整性审计后决定下一版本。

本轮只建立管线与审批阻断，不触发首次发布。main无保护时不能宣称仓库治理已收口，也不合并未经review的首批基础PR。

## 2026-12-01 审批预检补强

现在同时要求Environment防止自审，并查询当前main SHA关联的唯一已合并PR、merge_commit_sha、main目标分支、该PR最终head的人工批准；只接受配置reviewer且非PR作者，批准时间须早于合并。旧head批准、Bot、自审、dismissed、未解决changes-requested、无批准及不完整分页均拒绝。工作流增加pull-requests:read，不授予写入或管理权限。保护读取权限仍可能超出默认GITHUB_TOKEN，未实测可读取时保持阻断，不自动创建高权限PAT。

PR作者与发布触发人是不同检查：前者在PR记录校验，后者由Environment prevent_self_review强制。当前账号若同时为PR作者与唯一reviewer，不能自审，应由有权限的独立人类reviewer完成评审。代码检查不能替代GitHub保护或人类操作。

## 2026-12-15 FW65 · 四包工程准备

发布矩阵与 Framework 四包边界一致：

| 工作流 packages | 包范围与顺序 |
| --- | --- |
| app | app-framework → app-framework-server |
| ai | ai-framework → ai-framework-server |
| all（默认） | App 两包 → AI 两包 |

不提供会遗漏核心依赖的单独 server 发布。同一通道的三种选择应用相同验收范围和人审要求。`workspace:*` 必须经 pnpm pack 转换为同批核心包的精确版本；正式打包使用固定 pnpm，并明确禁用生命周期脚本。准备和发布均读取 tarball 内 package.json，对照源码检查包名、版本、exports、完整依赖和 peerDependencies。

离线盘点命令 `pnpm release:audit` 写入 `output/release-audit/report.json`。报告区分代码、验收材料、未提交状态和未查询的远端保护；`publishable` 始终为 false。盘点成功只说明清单检查执行成功，`pnpm release:audit --strict` 在已知阻断未消除时退出非零。不会调用平台或GitHub，不修改任何准入标记。

正式验收核查命令为 `pnpm check:evidence`，材料入口为 `output/release/acceptance.json`：

```json
{
  "schemaVersion": 1,
  "sourceSha": "完整40位提交SHA",
  "sourceDigest": "当前包、宿主样本、检查器及锁文件摘要",
  "acceptance": {
    "frameworkImplementation": {
      "status": "passed",
      "artifacts": [{"path": "output/release/acceptance/implementation.json", "sha256": "文件SHA256"}]
    }
  }
}
```

上例仅展示结构，不能作为通过材料。稳定发包必须提供七类：`frameworkImplementation`、`packedConsumers`、`productIsolation`、`browserServerBoundary`、`figmaParity`、`vxtplAcceptance`、`userVisualAcceptance`。每类至少一份独立、存在且哈希一致的产物。缺项、旧提交、旧源码摘要、文件变更、跨目录链接和复用其他类别产物均拒绝。文件哈希只能证明材料一致性，材料内容是否充分仍需人审，不能把任意JSON标成passed替代真实验收。

工作流另要求 `acceptance_run_id`：仅接受本仓 main 上、相同 source SHA、已成功完成的 `pl-final-validation.yml` 运行；从该运行下载 `framework-release-acceptance-<SHA>`。发包使用专用验收产物，其输入是对应的候选产品和视觉确认记录。工程 validation artifact 用于提供证据和 tarball。

产物清单包含 selection、sourceSha、acceptanceDigest 以及完整包名/版本/文件哈希；发布前验证整个选择集，再进行首个发布。两道保护预检均要求唯一已合并且独立人工评审的 PR、相同 SHA 的完整成功 checks、同提交的验收运行。prepare补齐冻结依赖安装；publish继续在Environment审批后重新校验，仅该job有packages:write。

`pnpm test:release` 在隔离目录生成假设版本四包，验证真实pnpm转换、三个依赖完整的选择及篡改拒绝，不修改正式版本、不发布。该演练不证明线上GitHub保护或正式发布成功。当前工作流仅完成代码准备，需后续精确提交CI、人审与真实验收材料，S6-06保持开放。
