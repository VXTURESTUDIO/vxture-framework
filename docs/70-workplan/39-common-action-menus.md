# 通用菜单与操作目录

日期：2026-12-08。Owner批准统一菜单结构及常用操作语义。实施叠加DS PR165与Framework PR20，未发布major候选，正式DS17依赖不改。

| 子批次 | 内容 | 当前状态 |
| --- | --- | --- |
| MN01 | DS统一Dropdown/Context行、ActionMenu分组/链接/危险态、无组名默认 | 已实现，CI待验 |
| MN02 | Framework纯操作词典、可覆盖组序/名称、DS适配器及开发站 | 已实现，CI待验 |
| MN03 | 类型/行为/七tarball/Next/菜单54组合/截图及3060预览 | 进行中 |

默认组序：access访问 → modify修改 → share复制与共享 → order排序 → pin固定 → lifecycle生命周期 → danger危险。词典18项只提供默认名称/图标/组，不自动增加操作、权限、快捷键或执行行为。copy与duplicate、pin与moveToTop明确不同。/actions是纯TS入口无React/DS依赖；/actions/react只引用DS公开类型并绑定产品回调/链接。默认标准排序，order=provided保留产品输入顺序；groupOrder显式覆盖且必须覆盖全部请求组，重复key/未知action/空名称拒绝。默认英文，zh-CN按需选择，产品label显式覆盖。

DS保留顺序，不按中文名称猜测；无组名也保留分隔线。原生anchor整行可点击，外链尾部标记与noopener noreferrer；GroupLabel为可选语义组名。删除适配沿用DS确认判别联合，不由词典自动确认或删除。产品仍提供真实授权、允许动作、路由、状态、执行及确认文案。禁用前端不构成后端授权。

Framework展示站新增实际词典消费，DS展示通用视觉与fixture数据；禁止DS反向依赖Framework。其他产品迁移是后续范围，本轮只列差异，不修改其代码。既有AF03/AF06/PF08/PF09四主批次不因此减少，人审/发布门禁不变。验证须最终同SHA CI及实际tarball，不借旧green；本机内核非分页池异常仍走串行轻量工具、CI构建及3060静态产物，不新增本机浏览器进程。
