# 工作空间与开发

Node24、pnpm10.30.3。PF01已加入双包真实构建与消费者验证；React19是/react入口的optional peer，server仅type-only依赖contracts。CI运行仓库结构、契约台账、审批负向测试和packed/browser/Next边界验收；不冒充产品组件视觉验收。

```text
packages/framework/          纯契约、scope协调、受控React状态（暂不可发布）
packages/framework-server/   Node展示scope隔离基础（暂不可发布）
scripts/release/             保护核验、准备、不可变产物发布
tests/                       台账/来源新鲜度机制及审批策略正反向验证
docs/                        架构、契约、实施、发布与批次
.github/workflows/           PR/main质量门禁、手动发布流程
```

`pnpm check`检查文档编号、包归属、规划阶段不可发布和审批工作流结构；`pnpm test`证明无review、允许管理员绕过、main无保护、无质量检查和错误仓库等情况会拒绝。`release:prepare`当前应失败：实现和验收尚未完成。

PF01已增加build/type-check、真实packed消费者、SSR/RSC/browser、server导入负向测试、隔离矩阵和证据时效。具体命令见20-pf01-boundaries.md。release-policy的readiness是发布门禁，不是测试证据；保持全部false。未来prepare还必须实际执行其要求的检查脚本，缺任何脚本都失败，PF01并未补齐整个发布验收流程。

本批精确验证Node24、React19.2.7、Next15.5.29 App Router；只证明边界消费者，不代表已完成平台/产品接入。DS尚未引入，后续按已确认版本单独验收。

GitHub Packages的@vxturestudio发布使用本仓GITHUB_TOKEN，@vxture DS读权限独立。在首次引入DS前，配置明确具有读权限的CI凭证或受支持的package access；不将PAT写进npmrc。产品侧也需为私有框架包配置明确读权限，不默认所有产品仓都能读取。

不新增Dockerfile/compose/Kubernetes；产品最终将前端和server包构建进自己的静态资源/BFF镜像。

台账检查及来源新鲜度命令见30-design/20-interface-ledger.md；CI不具有兄弟仓源码，不声称已检查工作树新鲜度。
