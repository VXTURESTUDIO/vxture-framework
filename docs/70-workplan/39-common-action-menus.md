# 通用菜单与操作目录

日期：2026-12-08。Owner批准统一菜单结构及常用操作语义。实施叠加DS PR165与Framework PR20，未发布major候选，正式DS17依赖不改。

| 子批次 | 内容 | 当前状态 |
| --- | --- | --- |
| MN01 | DS统一Dropdown/Context行、ActionMenu分组/链接/危险态、无组名默认 | 工程验收通过 |
| MN02 | Framework纯操作词典、可覆盖组序/名称、DS适配器及开发站 | 工程验收通过 |
| MN03 | 类型/行为/七tarball/Next/菜单54组合/截图及3060预览 | 工程验收通过 |

默认组序：access访问 → modify修改 → share复制与共享 → order排序 → pin固定 → lifecycle生命周期 → danger危险。词典18项只提供默认名称/图标/组，不自动增加操作、权限、快捷键或执行行为。copy与duplicate、pin与moveToTop明确不同。/actions是纯TS入口无React/DS依赖；/actions/react只引用DS公开类型并绑定产品回调/链接。默认标准排序，order=provided保留产品输入顺序；groupOrder显式覆盖且必须覆盖全部请求组，重复key/未知action/空名称拒绝。默认英文，zh-CN按需选择，产品label显式覆盖。

DS保留顺序，不按中文名称猜测；无组名也保留分隔线。原生anchor整行可点击，外链尾部标记与noopener noreferrer；GroupLabel为可选语义组名。删除适配沿用DS确认判别联合，不由词典自动确认或删除。产品仍提供真实授权、允许动作、路由、状态、执行及确认文案。禁用前端不构成后端授权。

Framework展示站新增实际词典消费，DS展示通用视觉与fixture数据；禁止DS反向依赖Framework。其他产品迁移是后续范围，本轮只列差异，不修改其代码。既有AF03/AF06/PF08/PF09四主批次不因此减少，人审/发布门禁不变。验证须最终同SHA CI及实际tarball，不借旧green；本机内核非分页池异常仍走串行轻量工具、CI构建及3060静态产物，不新增本机浏览器进程。


## 最终工程证据

DS运行bc373ab7d88875e81ba08328ae5046f2bbb45d32，CI47955924274的quality-gate/preview-build/Sonar全过；UI45文件719测试、DS17文件363测试、audit/构建/类型/lint/格式/guardrails及13变异通过。下载并核验controls18/foundations36/组合54/图片6/菜单54/Shell27报告，已查看有组名/无组名截图。菜单专项覆盖行对齐、外链原生anchor、禁用、54主题密度字号窗口、确认返回焦点、选择回调与右键共享结构。

Framework运行3ffc42a11a8f9003342d2d91363e08660038f145，CI47956403839候选通过，264源测试、15React、四包类型、七tarball/Next生产，下载后核验全部七包SHA256。/actions在React/DS解析被拒绝的子进程仍可导入，删除缺确认/未提供目的地/非法配置反例通过。

失败尝试保留在output/base-convergence/menu-*-failed.txt及DS output/base-ui-migration/menu-*.log：首轮header示例误用actions已改action；React新入口按现有source harness解析，packed入口由源测试和Next独立验；早期DS类型索引/链接联合修正，测试改等候延迟挂载/关闭动画、inset断言检查交互行而非内部文本，不关闭门禁。宽度初轮真实溢出修为w-max并约束available-width，高度受available-height约束；禁用链接不再保留href。

3060已更新到上述DS CI生产静态产物，HTTP/所有引用脚本样式200。此模式避免受内核非分页池异常影响的本机编译，保留客户端交互与RSC导航。不是正式发包。当前MN01–03工程执行完成、剩0；三仓PR165/20/771待独立人工review，不自审合并发布。其他产品未迁移，原AF03/AF06/PF08/PF09仍4主批次。


2026-12-08展示反馈续修：菜单组名去掉图标列缩进、字号/颜色弱化。DS追加donut紧凑图例/当前行transform强调、工具组共享样式、48px紧凑身份和1lh行内点击框、在线点增大、账户标识固定4/5槽及占位。Framework正式ShellScopeButton改传label/contextLabel，去掉自行拼接不同字号的组织/工作区span；层级由DS唯一实现。DS3e95e3c及本Framework提交须新同SHA CI，原退出证据不当作新增视觉验收。


十项反馈的最终候选DS f954bca：组名弱化/顶头、donut图形与图例比例/仅已知当前行transform、工具组唯一共享配方、固定8px在线点、48px紧凑身份、1lh完整行内链接框、组织/工作区同字号不同强调、组织/个人简短标签、账户标识默认五位可选四位与占位。Framework正式范围按钮使用DS contextLabel，未复制样式。新增27窗口/密度/字号浏览器用例、hover文档坐标检查、字体偏好切换无几何过渡；此前旧菜单测试需等待初始键盘焦点的时序修正保留。完整退出以f954bca和本提交的同SHA CI及实际tarball、截图/3060产物核验为准，不能借前一版通过。
