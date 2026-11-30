# 包发布与人工review

仅发布npm库，不部署容器。私有源码与私有GitHub Packages；当前没有任何包正式发布。

## 两道review

1. **代码review**：短期分支 -> PR -> quality-gate -> 至少一名人工review -> squash main。main保护须强制检查及review并覆盖管理员。现有GitHub Free对私有仓不支持该保护；不能把PR存在当作已强制审批。
2. **发布审批**：main指定提交 -> 手动release-framework（默认dry_run）-> 保护预检 -> 真实打包/验收 -> 不可变tarball artifact -> package-release Environment人工批准 -> 再核验保护及SHA -> 发布同一artifact。不得由agent代替human点Approve。

当前审批候选reviewer为仓库管理员stonesmoker（GitHub ID163819449，来自当前登录账号）。正式启用时确认reviewer名单、self-review限制及触发人：必须启用prevent_self_review，发起人与批准人必须不同，不能让唯一reviewer发起后又无法批准。严禁用输入approved=true、Issue评论或仓库变量替代GitHub保护。

## 当前阻断

2026-11-30：组织VXTURESTUDIO为Free。创建package-release required reviewers被HTTP422拒绝（套餐不支持）；main protection读取HTTP403（需要支持私有保护的套餐）。Environment虽存在但protection_rules为空，不是有效门禁。

发布预检会读取仓库私有状态、Environment规则、管理员不可绕过、protected branch、PR review及quality-gate、当前main SHA及同SHA检查。API不可读取或缺任一项都失败；只有prepare没有packages:write，避免缺审批先取得发布权限。publish job在Environment之后再检查；该检测是防误配，不能代替GitHub本身强制保护。

需要组织升级到支持私有分支保护与Environment required reviewers的套餐，并重新核验API响应；本仓不改公开，也不假定某套餐名称必然覆盖所有规则。严格预检所需保护读取权限需与实际GitHub token权限核对，无法读取就保持阻断。

## 实现成熟度

release-policy.stage=planned、六项readiness=false；包private=true、版本0.0.0。PF01新增真实本地构建与exports，仅用于边界验证，不改变发布就绪状态。即使套餐问题解决，仍不能发布。后续实现、pack/消费者、隔离、浏览器边界、Figma及vxtpl验收完成后，经review变更为可发布版本。

publishConfig中不放access=public。GitHub Packages初次发布默认private，首次发布后必须核对包可见性、所属仓库和被授权产品的读取能力，不以源码私有推断包私有。

版本不可覆盖；发布先校验tarball SHA256、sourceSHA、包名和版本，预发布进入alpha/beta/rc对应dist-tag，不能误推latest。重跑遇到已存在版本会失败，不静默当成功，按registry内容/完整性审计后决定下一版本。

本轮只建立管线与审批阻断，不触发首次发布。main无保护时不能宣称仓库治理已收口，也不合并未经review的首批基础PR。

## 2026-12-01 审批预检补强

现在同时要求Environment防止自审，并查询当前main SHA关联的唯一已合并PR、merge_commit_sha、main目标分支、该PR最终head的人工批准；只接受配置reviewer且非PR作者，批准时间须早于合并。旧head批准、Bot、自审、dismissed、未解决changes-requested、无批准及不完整分页均拒绝。工作流增加pull-requests:read，不授予写入或管理权限。保护读取权限仍可能超出默认GITHUB_TOKEN，未实测可读取时保持阻断，不自动创建高权限PAT。

PR作者与发布触发人是不同检查：前者在PR记录校验，后者由Environment prevent_self_review强制。当前账号若同时为PR作者与唯一reviewer，不能自审，应由有权限的独立人类reviewer完成评审。代码检查不能替代GitHub保护或人类操作。
