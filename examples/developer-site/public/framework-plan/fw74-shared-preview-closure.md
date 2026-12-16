# FW74 · DS 间距、配方与预览收口

2026-12-16。本批 3/3 本地完成，剩余 0。

## 完成范围

- DS 注册 `px-sidebar-inner` 与 `py-sidebar-inner`，统一消费既有 sidebar inner inset token，确保样式会实际生成。
- `MetricCard` 与 `WorkCard` 复用 `interactive` 焦点配方，保持链接交互并统一至当前 3px 焦点环；更新过期的2px类名断言。
- 新增 HeroBanner、WorkCard、StageProgress、HotFire、ShellPanelFrame 五个实际预览条目；ShellBrandIdentity 由 ShellChrome 条目明确覆盖。Preview provenance/coverage 检查扫描105条目，通过112组件、1个合理排除，无豁免。
- 为面板预览提供真实的开关和宽度交互，演示标题栏、上下文、内联草稿及关闭后的 inert。StageProgress 可重置、推进及到达完成状态；WorkCard 有真实页面锚点；HeroBanner 真实导航。

## 验证

- DS build、check-design-system、check-component-classes、preview coverage、design-preview TypeScript 均通过。
- DS 本批相关17项UI测试通过；FW check、381项源码、62项React、宿主类型检查通过。
- Framework 七包离线候选独立安装通过，无workspace links；因产品包现有对DS 17.0.0的peer声明，隔离候选转换为17.1.0，源码清单未改。
- 浏览器通过1868px/390px、暗色、HeroBanner导航、WorkCard两个状态及导航、进度0/25/100、图标素材下载、面板448/672展开关闭、关闭态inert、草稿保留；未见运行时错误。截图在 `output/playwright/fw74-*`，JSON含哈希。

第一次独立测试选择了一个已经迁移到 `metric-summary.test.tsx` 的旧断言文件，其2个断言仍要求已废弃的2px ring；按现行共享DS配方更新为3px后通过。第一次预览使用了重启前残留的Next dev生成CSS，dock动态宽度没有装载；确认CSS入口源文件正确后重启本地预览服务，重新执行全部交互与样式验证通过。初次预览路由直接首次编译耗时超过CLI导航限时，服务完成编译后再次导航成功。favicon的404为预览应用既有资源，不影响页面渲染，最终样例无pageerror。

## 记录边界

FW74/73均有源码改动但未提交，未进行新CI、合并、发布、线上改动或实际产品采用。FW73关闭两项类名错误与六个预览缺项；S6外部/产品/人工交付仍4项。正式包发布、第三方CJS测试、vxtpl消费和Yucer接入仍开放。

[本地DS预览](/pattern) · [共享页面留白示例](/frame/assistant) · [行内摘要示例](/components#metric-summary) · [系统批次表](fw38-system-batch-register.html) · [精确证据](fw74-shared-preview-closure.json)

## 全部批次

| 批次 | 状态 | 剩余 |
| --- | --- | --- |
| S0 体系架构 | 提案已交付 | 0 |
| S1 端身份与目录 | 本地完成 | 0 |
| S2 外壳与面板 | 本地完成 | 0 |
| S3 页面工作闭环 | 本地完成 | 0 |
| S4 配置与权限 | 本地完成 | 0 |
| S5 整体实施 | 本地完成 | 0 |
| S6 整体验收 | 外部/产品/视觉/CI人审开放 | 4 |
| EG01 双面门禁 | 本地完成 | 0 |
| AF03 | 开放 | 与S6重叠 |
| AF06 | 开放 | 与S6重叠 |
| PF08 | 开放 | 与S6重叠 |
| PF09 | 开放 | 与S6重叠 |

FW74剩余0；主体系剩1阶段4项。原AF/PF与S6重叠不相加。当前本地DS类名/预览覆盖遗留为0。后续转向实际产品消费与S6外部交付链路。
