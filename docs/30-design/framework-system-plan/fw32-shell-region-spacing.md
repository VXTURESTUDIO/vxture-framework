# CW02 · 左中右区域留白统一规范

日期：2026-12-13。用户在CW01宽度修正后进一步要求：上下留白统一规范，左右留白统一在左、中、右内容区域，页面不再单独设置。本批是CW01之后的区域责任收敛，覆盖其保留页面`py-xl`和外壳纵向padding的过渡实现。

## 规范与实现

| 层级 | 统一责任 |
| --- | --- |
| DS ShellContentRegion | 唯一的内容区域留白配方；默认`p-lg max-sm:p-md`，默认密度桌面四周24px、窄屏四周16px。跟随语义间距偏好，不由页面手写像素 |
| 中间区域 | ContentWidthContainer的`gutter="page"`调用ShellContentRegion；1440px上限在其内部无padding的内容容器。上下左右由同一个区域负责，不另设底部80px或页面32px留白 |
| 左侧内容/导航 | 普通左侧内容使用相同内容配方；ShellSidebarNav采用DS导航配方，保留现有sidebar token、折叠轨道和图标锚点。原分组水平padding移到导航body一次性设置，分组只负责纵向节奏 |
| 右侧验证面板 | WorkbenchLayout滚动body采用同一内容配方；标题区固定56px，左右24/16px与正文一致。原32px正文内边距移除 |
| 页面根容器 | 不设置`p-*`、`px-*`、`py-*`、外层margin或CSS padding；只做布局排列。页面标题、主要板块、表格、表单从区域内容边界开始 |
| 板块之间 | 采用DS ViewLayout/Grid/Stack提供的gap；不通过左右padding制造间距。DS Card、表单控件及工具栏内部的组件留白仍由各组件负责 |
| 工作台嵌入 | 独立工作台左右列各有一个区域；嵌入ProductShell时中间内容使用`inset="none"`避免第二次扣减，右侧仍由自身区域负责。模式切换保持同一输入节点和草稿 |

公共入口和门禁仍是独立的公共页配方，其1440px内容边界、1536px Header/Footer及固定最小Card已在CW01验收。本批不把公共页、AI辅助窗口或文档阅读器改成业务工作台。

已移除新版Frame的`py-xl`、历史展示根容器/标题的纵向padding、独立组件页`py-lg`及ResultPageTemplate外层`p-xl`；FW `.vx-shell-content`只保留无侵入的宽度组成。DS提供区域组件，FW继续只做装配，不新建私有留白布局。

## 任务与验收

- [x] DS区域组件、导航配方、工作台左右列统一；公开导出由生成脚本生成。
- [x] FW用户/运营/历史展示页面移除单独外层留白，保留组件内部语义。
- [x] DS模式切换测试确认输入DOM和草稿保留；内容宽度测试确认区域留白在1440px上限外。
- [x] 桌面及窄屏页面几何矩阵：13类页面×两视口，共26组通过，根容器padding为0，区域四周24/16px，主要内容宽度正确，无横向溢出；`output/content-regions/browser.json`。
- [x] 严格候选构建、284项源测试、33项React、DS宽度5项/区域2项及内部展示类型通过。
- [x] 七个实际候选tarball消费与区域公开导出/SSR通过；外部依赖采用链接，不冒称全新registry安装。
- [x] 架构HTML、DS使用规范、变更日志及统一进度台账同步。

本批FW源码基线为`775b0d789e5313c6110df37f649527416a4fef20`上未提交工作树；DS也包含既有未提交改动。独立DS候选记录为`output/content-regions/engineering/design-stage.json`，构建日志、测试、类型和实际候选包记录均在`output/content-regions/`。页面截图在`output/playwright/region-home.png`与`region-verification.png`。不借用CW01、HC01或历史CI宣称本批通过。

DS全库预览覆盖守卫还报告5个既有缺口：StageProgress、WorkCard、HeroBanner、HotFire和ShellBrandIdentity；本批新增区域已纳入ShellLayout展示，修改的WorkbenchLayout补充独立展示。守卫首轮6个/补充后5个缺口均保留在`preview-coverage*.txt`，全库预览覆盖不宣称通过。该项不阻断本批区域实现与本地几何验收，后续在DS全库预览收口时跟进。

本批区域实现待办0；未提交、无新增CI、未发布，等待用户视觉确认及正式包/产品采用。原AF03、AF06、PF08、PF09仍4个主批次，不因本地视觉子批次关闭而减计。
