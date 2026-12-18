# 本地关联能力页面检查点

已记录当前实现，供用户本地逐页查看。未启动测试、构建或浏览器自动检查，未改变当前浏览器页。

重要：当前开发站未挂载真实可信宿主/执行适配器，验证按钮禁用或显示未接入属于当前实际状态，不是已完成真实平台接线。资源共享仅资产提供方启用，开发站未开启。

| 页面 | 本地链接 | 查看重点 |
| --- | --- | --- |
| 平台接入总览 | [平台接入总览](http://127.0.0.1:4117/operations/frame/integration) | 接入路线、领域状态与回执总入口 |
| 身份认证 | [身份认证](http://127.0.0.1:4117/operations/frame/integration?domain=identity) | C1检查与人工联调 |
| 权益计量 | [权益计量](http://127.0.0.1:4117/operations/frame/integration?domain=commercial) | C2/C3检查及验证跳转 |
| 模型服务 | [模型服务](http://127.0.0.1:4117/operations/frame/integration?domain=models) | Atlas检查及验证跳转 |
| 工具服务 | [工具服务](http://127.0.0.1:4117/operations/frame/integration?domain=tools) | Runos检查及验证跳转 |
| 运营授权 | [运营授权](http://127.0.0.1:4117/operations/frame/integration?domain=operations) | 员工准入和目录检查 |
| 计量验证工作台 | [计量验证工作台](http://127.0.0.1:4117/operations/frame/integration/verification?workbench=metering&check=c3.report) | 验收目标与业务事实样本 |
| 额度验证工作台 | [额度验证工作台](http://127.0.0.1:4117/operations/frame/integration/verification?workbench=quota&check=c3.reserve) | 额度请求与拒绝判定 |
| 资源水位验证 | [资源水位验证](http://127.0.0.1:4117/operations/frame/integration/verification?workbench=resources&check=c3.gauge) | 资源用量与采集时间 |
| 模型调用验证 | [模型调用验证](http://127.0.0.1:4117/operations/frame/integration/verification?workbench=models&check=atlas.chat) | 可切换路由、指定模型与数据任务 |
| 工具执行验证 | [工具执行验证](http://127.0.0.1:4117/operations/frame/integration/verification?workbench=tools&check=runos.execution) | 工具参数、执行与分发结果 |
| 产品能力 | [产品能力](http://127.0.0.1:4117/operations/frame/capabilities) | 产品业务能力目录，当前待产品数据 |
| 权限管理 | [权限管理](http://127.0.0.1:4117/operations/frame/permissions) | 本地角色/执行权限检查 |
| 操作审计 | [操作审计](http://127.0.0.1:4117/operations/frame/audit) | 内部审计与恢复检查 |
| 基础设置 | [基础设置](http://127.0.0.1:4117/operations/frame/config-general) | 产品基础配置 |
| 能力设置 | [能力设置](http://127.0.0.1:4117/operations/frame/config-capabilities) | 能力配置 |
| 运行策略 | [运行策略](http://127.0.0.1:4117/operations/frame/config-runtime) | 时限与恢复配置 |
| 版本记录 | [版本记录](http://127.0.0.1:4117/operations/frame/config-versions) | 配置版本与生效检查 |

实施进度见[批次任务](fw09-platform-link-batches.md)及[执行链缺口](fw10-executor-assembly.md)。PL01–PL05和四主批次仍开放，源码未验，不发布部署。
