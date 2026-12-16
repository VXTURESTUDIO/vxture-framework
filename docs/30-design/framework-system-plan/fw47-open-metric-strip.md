# HR04 · 找回Figma工作一览

2026-12-15。Figma确有原设计：[工作一览15:137](https://www.figma.com/design/2dlR42seWXdkTOrbqOJqNj?node-id=15-137)，位于Frame/Home/Overview组件15:610；02模板页23:2为实例。本次只读，未创建或修改Figma。

原结构：1440×108.5，左标题区354，间距24，右侧1062分三个354数字项；无填充，左右描边0，上下1px。数字项左侧1px竖线。旧套件source/styles/frames.css的home-summary与source/browser/home.js的workspaceHomeSummary是对应实现。

已将DS MetricGrid strip配方恢复为左标题/说明＋右3或4项等分数字，无卡面/圆角/左右框，仅上下横线与列间竖线。复用DS SectionHeader和MetricCard读数；FW仅传title/description/items，3项自动三等分，4项四等分。默认标题“工作一览”，数字行display-xs默认30px；不重复每项说明。窄屏标题上置、数字两列。原独立summary卡片可显式选择。

此前“整张data Card”是错误中间方案，已撤回，不记为用户认可。HR03原记录保留历史，当前默认以本记录为准。

336源码、43React、DS48相关测试、DS两包与FW严格构建、宿主类型及6项浏览器通过。浏览器核对透明底色、无背景图/圆角/左右框、上下1px、左标题区、3/4等宽与筛选跳转、768/390无溢出，脚本与控制台错误0。无新CI、生产矩阵、发布、实际产品采用，DS既有31失败保持。

[查看首页](http://127.0.0.1:4117/frame/overview) · [3/4项组合预览](http://127.0.0.1:4117/components#home-blocks) · [接入指南](fw47-open-metric-guide.md) · [机器记录](fw47-open-metric-strip.json) · [全部批次](fw38-system-batch-register.html)

体系剩S6一个阶段4项验收；原AF03/AF06/PF08/PF09仍4且重叠不相加。S0提案、EG01/S1–S5本地完成。基线775b0d7上未提交输入由文件哈希绑定；原S6包继续为历史，不改成当前全矩阵已验收。
