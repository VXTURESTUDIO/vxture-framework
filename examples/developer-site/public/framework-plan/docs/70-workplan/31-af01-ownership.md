# AF01 执行与退出清单

用户明确批准 AF01。分支 codex/framework-af01-ownership，叠加 AF00；本批不自动开展 AF02 或发布 DS。

| 项目 | 实际结果 | 验收入口 |
| --- | --- | --- |
| 锁定真实源码 | DS17/UI14/tokens6；17 来源；11 DS 文件与干净设计仓逐字对照 | 93-af01-ownership.json |
| 归属/公开 API/宿主职责 | 18 模式逐项唯一 owner/扩展点/兼容/退出依据 | 92/93 文档 |
| 隐式状态与副作用 | Cookie 域、存储、全局事件、ready、SSR、路由/布局策略已列出 | O01–O12 |
| Figma 回读 | 两文件，DS 组合/模板/draft 与 Framework 模板；Legacy/过时说明有实际实例证据 | 94-af01-figma.json |
| 最小迁移 | AF03-A 新入口 → B 消费 → C 清理；不破坏现有 key/导出 | 92 文档第4节 |
| 可执行防退化 | pnpm check 强制，13 定向测试，来源/owner/伪造完成/设计篡改反例 | scripts/af01、tests/af01-ownership.test.mjs |
| 全量工程验证 | 源测试与最终同 SHA CI/打包/浏览器产物核验 | 60-operations/92-af01-verification.md |

AF01 完成不等于 O01–O12 修复。运行时迁移状态明确 planned，其他产品、DS 发布、AI 实现和真实平台不作为本批结果。
