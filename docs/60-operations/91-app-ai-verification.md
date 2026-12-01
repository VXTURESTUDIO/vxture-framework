# AF00 验证记录

本批范围：两包改为 app-framework/app-framework-server；四包职责和 AF00–AF06 规划；AST/依赖门禁与反例；开发者展示站身份更正。AI 包未创建，DS 未迁移或发布。

本地实际结果：

- `pnpm install --offline --frozen-lockfile --ignore-scripts` 成功，精确锁文件无需重新解析。
- `pnpm check` 成功；`pnpm test` 168/168，含实际包遍历及跨域/视觉依赖/动态导入/相对越界反例。
- `pnpm test:showcase` 成功：20 场景、1440/853/390 三窗口、DS 标题错误样式拒绝与五项证据篡改拒绝；已看桌面/390 截图。生产预览 4117 已重启为更名后的构建。
- `pnpm test:packed` 失败：第二独立消费者安装 `spawnSync ETIMEDOUT`（240 秒）。纯消费者已执行到第二安装前；不能把局部执行称为完整打包通过，也不修改超时或跳过安装以冒充成功。
- 旧 pin、审计快照和历史验收未改写；新增检查器及规则纳入 inputDigest，旧 packed 证据不再有效。

最终 PR 必须以精确 head 的完整 CI 验证 source/packed/Next/浏览器与全部 PF 回归，下载并核对 artifact 后才能声称工程验收。真实平台、产品迁移、DS 拆分、AI 功能、Figma 新组件均不在以上结果之内；人工 review/发布保护继续独立阻断。
