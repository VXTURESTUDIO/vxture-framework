# AF01 实际验证与退出

本批是职责审计、公开契约和迁移设计；DS/Framework 运行时及 CSS/Figma 组件未修改。18 个 owner 判据、12 项待迁移差异，不是 12 个已修复问题。

## 已执行

- 读取真实 DS17/UI14/tokens6 的发布源映射与本地源码。11 个 DS 源文件经 CRLF 规范化与干净提交 29254ef5a342315256b022b3023a1f5ec348e372 一致；另外 UI 布局、token 存储及四份 App 来源，共17项有哈希和 AST 观察。
- Figma 使用会话执行只读回读：DS 文件 Fxrb8llzofI9MuNqQvTSEJ 的组件组、模板和 Shell draft；Framework 文件 2dlR42seWXdkTOrbqOJqNj 的组件与参考。已解析 Account/User/Tenant 模板的实际 component 引用与 Legacy 关系；ShellPreferencePanel 截图已查看。
- `node --test tests/af01-ownership.test.mjs`：13/13；包含源码漂移、删观察/模式/兼容/差异、改 owner、伪造来源/设计节点、未迁移标完成、版本错配及快照篡改反例。
- `pnpm check` 成功，所有后续 CI 都必须执行该来源/归属门禁。
- `pnpm test`：181/181，0失败；旧 PF 安全/协议/发布负向测试全部保留。

本地未重复执行全部 packed/浏览器验收，不将 AF00 的证据借作当前输入的通过证明。新的检查器、台账和 Figma 摘要纳入 inputDigest，因此此前 packed 报告自动失效。当前生产预览的运行时代码没有改动；无需为审计假造视觉差异。

## 最终工程退出

PR 最终 head 的完整 CI 必须包含 source/Redis/packed/Next/浏览器/全部 PF/展示站/证据负向检查，下载 artifact 核对报告间 input/build digest、两 tarball 哈希/manifest 与截图，保存 output/af01/final-verification.json，再标 ready。最终事实以该精确 SHA 记录及 PR 检查为准；下述本地结果不能替代它。

本批不声称完成 DS 迁移、全库 Figma token/响应式一致、AI 功能、真实平台授权或 vxtpl 实际消费。人工 review 和发布保护仍独立阻断；未改 private 0.0.0/planned，不合并发布。下一步须按获批批次推进，O01–O12 在 AF03-A/B/C 有各自验收，不能因为台账存在而标关闭。
