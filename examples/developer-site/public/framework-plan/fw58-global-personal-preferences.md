# HR21 · 全局四项个人偏好

2026-12-15，本地工程与浏览器验证。

全局四项个人偏好：主题mode、密度density、字号fontSize、内容区宽度contentWidth，唯一修改入口为User Panel。应用header、公共入口、门禁和组件预览不再提供重复主题或宽度按钮；根宿主一次装配AppPreferencesProvider，所有路由继承。

默认参数、持久化namespace和SSR bootstrap同源；跨用户/运营展示及跨标签同步，语言独立保留。旧HeaderTools theme参数与ShellThemeTool兼容导出标记deprecated且不渲染控件。onPreferencesChange回传完整四项加locale；外壳不再重复保存width。全宽页保存偏好并忽略当前宽度上限，返回限宽页恢复。匿名门禁仅继承偏好，不伪造账号面板。实际产品自行选择产品/账号范围的存储适配器。

check/336源码/49React/类型/严格候选七tarball通过；新增User Panel逐项切换、跨配方及卸载重建恢复测试，实际包核对旧快捷入口不再渲染。浏览器修改dark/comfortable/large/wide，刷新水合后与运营页一致；跨标签实时同步，最后恢复原值。入口与组件预览无重复入口，恢复后新组件页错误0。首次漏ThemeTool兼容导出导致类型/HMR错误、一次验证脚本括号错误及内存阈值重启超时均留档。刷新首个SSR宽度仍default、水合后恢复wide，本批未解决该初始宽度跳动。

| 批次 | 状态 | 剩余 |
| --- | --- | --- |
| S0 | 提案交付 | 0 |
| EG01 | 本地完成 | 0 |
| S1 | 本地完成 | 0 |
| S2 | 本地完成，DS旧失败保留 | 0 |
| S3 | 本地完成 | 0 |
| S4 | 本地完成 | 0 |
| S5 | 本地完成 | 0 |
| S6 | 本地工程完成，整体未验收 | 4 |
| AF03 / AF06 / PF08 / PF09 | 原四项开放，与S6交叉 | 4，不相加 |

HR21本批剩0；体系仍1阶段4项：真实平台/双产品验收、vxtpl实际采用、用户视觉确认、人工review与受保护发布。DS旧31、另2结构断言及既有lint错误继续保留。无新CI、生产全矩阵、发布、实际采用或平台写入。来源是775b0d789e5313c6110df37f649527416a4fef20上的未提交输入；精确文件与日志hash见JSON。下一步本地从User Panel检查偏好，不扩大业务功能。

[当前页面](/frame/shell-page) · [精确证据](fw58-global-personal-preferences.json) · [全部批次](fw38-system-batch-register.html)
