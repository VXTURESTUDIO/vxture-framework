# HR06 · 首页链接板块与底部安全区

2026-12-15，本地修正完成。原底部24px常规留白不足；DS主页面内容容器采用3xl（默认48px）及设备安全区最大值。留白唯一归ContentWidthContainer→ShellContentRegion，不在页面/卡片叠加；左右宽度保持1440，未生成footer。

新增WorkspaceQuickActions与WorkspaceShortcuts两块，可独立导入、选装、重排，空items不占位。复用现有DS SectionHeader、ViewLayout、Grid、EntryCard，宿主仅传链接/图标/文案/onNavigate。六个样本入口连接现有AI面板、待执行列表、最近工作详情、全部工作、空间设置、空间权限；目录投影过滤空间配置链接，范围锁定不残留旧入口。授权仍由宿主后端执行。

336源码、45React、DS12选定（UI7/系统宽度5）、12浏览器及DS两包/FW严格候选七包/宿主源码类型通过。浏览器脚本与控制台错误0，桌面实际1440可用宽/48底部，768/390同样48底部且正文无横溢；六入口均验证，组合可独立关闭。服务恢复与过程类型/超时失败日志保留。无新CI、完整生产矩阵、发布、真实平台写入、实际产品采用；DS既有31失败保留。

[当前首页](/frame/overview) · [板块组合](/components#home-blocks) · [机器证据](fw49-home-links-safe-area.json) · [全部批次](fw38-system-batch-register.html)

S0提案已交付，EG01/S1/S2/S3/S4/S5本地完成。S6仍1阶段4验收：真实平台与双产品、vxtpl正式采用、用户视觉确认、人审与发布前提。原AF03/AF06/PF08/PF09仍4项开放，交叉不相加。基线775b0d7上的未提交输入由hash记录；历史报告不改写。
