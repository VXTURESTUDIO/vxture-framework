# HR09–HR13 · 首页视觉与容器收敛

2026-12-15，本地实现修正及现场走查完成。工作进展/值得关注去副标题，Card采用既有DS brand浅渐变。三个下部板块均改用DS Section headerVariant="plain"，仍由SectionHeader输出h2/default，不画多余分隔线及底部留白，标题到Card唯一gap-md/default16。此前误用页面ViewLayout的32间距，叠加标题留白造成过大空隙。

首页外壳采用DS ambient蓝青渐变，header透明继承同一背板。1px分隔线以primary12%和border混合为蓝灰色，无阴影。业务页default/background保持。图形/布局不拦截输入，不新增图片或动画依赖。

默认容器明确1536=1440+48×2。DS ContentWidthContainer将page wrapper居中并封顶净宽+2×gutter；既有净宽三档1200/1440/1920保持，桌面外框相应1296/1536/2016。不是把1440元素放在全宽24留白里。窄屏gutter16，中屏24，桌面48。默认1868实测outer1536/x166，content1440/x214；390实测outer390/content358/padding16，无横溢，底部80。

336源码、46React、宿主源码类型、严格候选七包、DS两包构建及宽度5通过。DS结构66项64过2失败，两个Header旧grid断言保留，不在历史S2选定31范围；两组不相加冒充全量。现场新标签错误0，三档偏好实测后恢复default，viewport复原。一次layout.js脚本异常刷新恢复；开发日志记录内存阈值自动重启，Ready68.5秒/编译29.6秒后HTTP200。现有错误标签可能保留连接失败文档，提供正常预览。未宣称永久解决开发进程稳定性。

[当前首页](/frame/overview) · [精确证据](fw51-home-section-and-ambient.json) · [全部批次](fw38-system-batch-register.html)

S0提案已交付；EG01/S1/S2/S3/S4/S5本地完成；S6仍1阶段4验收。AF03/AF06/PF08/PF09原4项开放，与S6重叠不相加。775b0d7未提交输入hash记录，无新CI/完整生产矩阵/平台写入/发布/实际采用。
