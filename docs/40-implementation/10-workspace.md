# 工作空间与开发

Node24、pnpm10.30.3。当前无第三方运行依赖，CI运行仓库结构、契约台账完整性和审批机制负向测试；不冒充组件构建/浏览器验收。

```text
packages/framework/          前端框架（规划，暂不可发布）
packages/framework-server/   产品BFF通用库（规划，暂不可发布）
scripts/release/             保护核验、准备、不可变产物发布
tests/                       台账/来源新鲜度机制及审批策略正反向验证
docs/                        架构、契约、实施、发布与批次
.github/workflows/           PR/main质量门禁、手动发布流程
```

`pnpm check`检查文档编号、包归属、规划阶段不可发布和审批工作流结构；`pnpm test`证明无review、允许管理员绕过、main无保护、无质量检查和错误仓库等情况会拒绝。`release:prepare`当前应失败：实现和验收尚未完成。

PF01开始增加build/type-check/lint、真实packed消费者、SSR/RSC/browser、server导入负向测试、隔离矩阵和证据时效。release-policy的readiness仅是公开进度开关，不是测试证据：prepare还必须实际执行build、test:packed、test:isolation、test:browser-boundary、check:evidence，缺任何脚本都失败。

候选支持范围：Node24、React19、Next15 App Router作为首个宿主、DS17；除Node24为当前工具链外，其余尚待实现和实际兼容验证，不宣布已支持。

GitHub Packages的@vxturestudio发布使用本仓GITHUB_TOKEN，@vxture DS读权限独立。在首次引入DS前，配置明确具有读权限的CI凭证或受支持的package access；不将PAT写进npmrc。产品侧也需为私有框架包配置明确读权限，不默认所有产品仓都能读取。

不新增Dockerfile/compose/Kubernetes；产品最终将前端和server包构建进自己的静态资源/BFF镜像。

台账检查及来源新鲜度命令见30-design/20-interface-ledger.md；CI不具有兄弟仓源码，不声称已检查工作树新鲜度。
