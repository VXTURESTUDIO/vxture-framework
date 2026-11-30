# PF01 实际验证记录

日期：2026-12-01。范围：两个私有嵌入包的构建、展示契约和执行边界。用户明确授权继续PF01，不以PF00尚未完成的外部验证冒充本批通过。

## 本地结果

| 项目 | 实际结果 |
| --- | --- |
| frozen安装、仓库契约、TypeScript构建/类型检查 | 通过 |
| 全部单元与既有规则回归 | 81项通过，0失败、0跳过 |
| 产品×平面×环境fixture | 2×2×2隔离；相同配置不同实例也隔离，dispose不影响其他实例 |
| 双包真实tarball安装 | 通过；纯Node消费者未安装React，SSR与类型正反例通过 |
| RSC与浏览器 | Node react-server条件通过；真实Next15.5.29 App Router构建、SSR/HTTP200通过 |
| server误入客户端 | Node browser条件、esbuild和真实Next客户端误导入均拒绝 |
| 敏感内容扫描 | tarball、浏览器bundle/Next chunks和HTML未发现指定秘密canary或server实现泄漏 |
| 证据门禁 | 源码、检查器、锁文件、构建、tarball与消费者产物绑定检查通过 |
| 证据门禁负向 | 六项篡改均以预期原因失败，恢复原字节后重新通过 |
| 依赖审计 | pnpm audit：No known vulnerabilities found |
| 发布拒绝 | release:prepare按预期拒绝planned阶段；未发布、未改private/readiness |

命令与复现见40-implementation/20-pf01-boundaries.md。原始报告在忽略目录output/pf01；CI独立重跑并保存报告、tarball和已验证浏览器产物。代码不包含真实平台凭证；扫描结果不等于已完成未来认证实现的安全审计。

## 缺陷处理与边界

首次Next检查发现现代子路径在旧node模块解析模式下不可见，现使用bundler并提供独立types条件；浏览器实现依然禁止。审计发现传递PostCSS漏洞，统一锁定8.5.26后复查无已知漏洞。检查器曾允许缺少某些产物字段，现改为强制字段，并用删除字段负向测试验证。

首次远端Linux CI暴露本地缓存掩盖的安装问题：frozen安装并不填充pnpm解析所需的离线registry元数据。隔离消费者现采用prefer-offline，容许获取公开测试依赖；两个私有包始终通过dependency与override双重固定为本次tarball，不请求私有registry。不将纯fixture验证误称为完全离线安装验证。

本批没有控件/CSS或产品页面，没有Figma/DS视觉验收；ResourceSnapshot只提供类型，不提供资源API或解析器。runtime展示scope仅实例内稳定，不能作为认证或持久缓存键。不提供真实会话、门禁、平台请求、权限或员工登录。

## 评审与发布

PF01使用叠加PR，base为codex/framework-repository-foundation。远端CI结论以该PR最新head检查为准；本记录不能替代人工评审。PF00私有保护、独立人工review、真实授权环境阻断继续保留。即使PF01工程验证通过，两个包仍private=true、0.0.0、release planned/readiness全部false，不合并或发布。

评审入口：[PF01 PR #2](https://github.com/VXTURESTUDIO/vxture-framework/pull/2)，基础为[PF00 PR #1](https://github.com/VXTURESTUDIO/vxture-framework/pull/1)。检查结果与产物以PR Checks页面的精确head运行记录为准。
