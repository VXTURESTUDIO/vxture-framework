# 本地预览恢复记录

2026-12-14。用户报告本地服务不可用。本次为预览运行恢复，不新增体系实施批次，也不减少剩余任务。

## 发现与处置

- 初次检查 Framework 4117 与 DS 3060 均无监听，原两个预览进程均不存在。没有保存可用于确认原退出原因的日志；未证明是内存溢出、代码异常或宿主会话结束，不能将猜测当根因。
- 使用 Windows 独立隐藏后台进程分别启动现有 Next 15.5.29 源码预览。Framework 继续运行 `scripts/showcase/dev.mjs`，DS 继续运行现有 preview 源码；没有换用旧静态产物或改变正式依赖。
- Framework 启动与错误日志：`output/source-preview/recovery-2026-12-14/`；DS 对应目录：`D:/MyWebSite/vxture/vxture-design-controls/output/source-preview/recovery-2026-12-14/`。保存 PID、启动时间、输出及错误日志，便于下次定位。
- 当前内存检查有约11GB可用，非分页池约1.5GB；这些是恢复时状态，不能据此解释先前进程退出。

## 实际验证

浏览器实际打开以下6页，全部HTTP 200，页面标题、CSS和图片加载成功。运营入口与验证页保留ADMIN。最终这一轮页面检查没有脚本错误或HTTP错误响应；完整结果位于 `output/source-preview/recovery-2026-12-14/browser.txt`。

| 页面 | 检查 |
| --- | --- |
| `/frame/overview` | 首页及最近工作 |
| `/frame/landing` | 用户入口与门禁配方 |
| `/operations/frame/landing` | ADMIN运营入口 |
| `/operations/frame/integration/verification?workbench=quota&check=c3.reserve` | 额度验证与常驻进展 |
| `/framework-plan/fw38-system-batch-register.html` | 完整批次总表 |
| `http://127.0.0.1:3060/pattern` | DS组合组件预览 |

首次检查脚本在DS示例页使用无范围的main选择器，遇到多个main而失败，已改为等待一级标题并完整重跑；失败输出保留。首次访问DS时浏览器默认请求favicon.ico得到404，此为既有预览资源缺项，未导致服务退出，本次未修改DS图标资源。最终新一轮无该请求错误不代表已修复这一独立缺项。

本轮只恢复运行与记录结果，没有修改产品运行代码，没有重跑全量业务测试、构建、CI或发布。此前S1的测试证据继续绑定其原始输入，不能拿来证明本次服务长期稳定。后台进程已在多个独立命令与浏览器切换后继续监听；未建立长期可用性结论。

## 全部批次状态

| 阶段 | 当前状态 | 剩余任务 |
| --- | --- | --- |
| S0 体系架构 | 提案交付 | 0 |
| EG01 入口门禁专项 | 本地工程完成 | 0 |
| S1 端身份与目录 | 本地工程完成；此次预览中断已恢复 | 0 |
| S2 外壳与面板 | 下一阶段；部分基础已有 | 6 |
| S3 页面业务闭环 | 未完成 | 6 |
| S4 配置与权限分层 | 未完成 | 6 |
| S5 AI组合与连续性 | 未完成 | 6 |
| S6 展示与统一验收 | 待前序阶段 | 6 |

体系仍剩5阶段30任务。原4个主批次：AF03正式DS消费与兼容清理、AF06 vxtpl采用、PF08真实全面验收、PF09人审与发布，全部继续开放；与体系阶段交叉，不相加计数。

[全部批次与30项任务](fw38-system-batch-register.html) · [架构跟踪主入口](index.html#tracking) · [恢复详情HTML](fw39-local-preview-recovery.html)
