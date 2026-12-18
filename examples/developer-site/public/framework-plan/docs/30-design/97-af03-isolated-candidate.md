# AF03：正式发布前的隔离迁移候选

用户授权遵守 DS 发布规范并继续其他工作。本候选先完成可独立验证的接线，不把未发布 DS 写入正式依赖。评审分支 `codex/framework-af03-candidate` 叠加 AF03 首批 PR15；原 Framework runtime、导出、DS17 依赖及 AF01 历史来源不变。

## 一个实现，不维护第二套外壳

`scripts/af03/migration.json` 是待提升的精确编辑清单：记录两个原文件的规范化 SHA256、每个唯一替换片段及结果 SHA256。`stage.mjs` 只复制到新建的 `output/af03-candidate/stage-*`，原文件漂移、重复片段、编辑错误都拒绝；迁移结果仍经过包边界 AST 检查。清单不是长期产品入口，正式 DS 发布后在独立 PR 提升到原文件，并重做当前消费审计，历史 AF01 报告保持不变。

候选绑定 DS 仓库提交 `3e3977501bc0f7ff211cc54b992d08af3f7f8b78`。运行时要求干净检出并重新构建 tokens → UI → system；不复用未证明来源的 dist。候选只通过构建 alias 消费该产物，不增加生产 file/link 依赖，不冒称 registry/packed 消费。

## 接线范围

- O08：品牌使用 DS 公开 truncate；G8 使用 spacing="actions"。移除品牌内部选择器及 role=group 穿透。
- O09：搜索输入、结果列表、AI 入口及浏览器底部反馈使用 DS 公开组件。App 继续持有请求代次、AbortSignal、目录验证、路由、滚动容器检测和返回焦点；DS 持有视觉与输入模式。
- O12 部分：assistant.onOpen 支持产品宿主回调，存在回调时优先，否则保留 href；无入口时禁用。不引入 AI 包依赖，不授予权限。完整辅助区宿主及语言目录仍待实施。
- 页面底部安全区引用修正：侧栏 `--shell-sidebar-safe-inset` 在 compact 下为 56px，不能充当页面统一 80px 的约定。页面内容使用 DS 基础间距 `calc(var(--vx-spacing) * 20)`，不覆盖 DS 侧栏规则。

## 执行与验收

```powershell
pnpm test:af03:candidate D:/MyWebSite/vxture/vxture-design-controls
node scripts/af03/check-evidence.mjs
pnpm check
pnpm test
```

CI 独立检出同一 DS SHA，安装冻结依赖并重建，以独立 job 生成证据。候选严格类型检查保留 skipLibCheck=false；真实 Chromium 检查双平面 × 三窗口 × 三密度 × 三字号，共54组合，另有搜索 IME/焦点/范围切换晚到结果、AI回调、长品牌、短页及底部真实短线等交互。坏 G8 间距注入必须被断言拒绝；证据检查另做六项篡改反例。JS/CSS/六截图、完整候选输入和 DS 构建入口均记录摘要。

通过这些检查只表示源码候选可评审，不表示正式包升级、vxtpl 消费、真实授权、Figma 库发布或 AF03 整体完成。vxtpl 现有工作树大量未提交改动，本次只读检查；正式迁移需独立审阅与产品 design gates。

## 提升条件

1. DS PR163 人工 review/合并，main CI 通过，另走版本准备 PR 和受控发布。
2. Framework 精确安装正式版本，对当前消费源重新审计，提升编辑清单并删除已提升部分，运行全部 packed/Next/浏览器检查。
3. vxtpl 独立接线并跑 design-reuse、check:design 和 check:design:evidence，更新 HTML/Figma 映射。
4. O01–O07/O12 剩余接线及 C 阶段公共旧入口清理分别跟踪，不因本候选通过关闭。

已知范围：窄屏保留现有 Header 内部横向滚动。无文档级横向溢出不代表九组在窄屏同时可见；本批不声称完成移动顶栏重排。验证夹具只显示外壳样本，不代替开发者展示站或vxtpl。
