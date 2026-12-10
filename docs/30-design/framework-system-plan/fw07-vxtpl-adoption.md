# FW07 · vxtpl能力迁入与反向消费

用户于2026-12-10明确：vxtpl已有且实际验证的对接机制应先在Framework实现，再反向清理vxtpl旧代码并改用Framework架构，以真实产品验证复用。此授权允许修改本机vxtpl集成工作树；不授权部署/发布，不恢复测试/浏览器。不能只完善展示页，不完成产品闭环。

## 当前源码基线

参考集成工作树 `C:/Users/Stone Smoker/.codex/worktrees/vxtpl-af06-integration/vx-agent-vxtpl`。本次只读盘点未改产品源。已有 `platform-demo/verification.ts`、`verification.test.ts`、`runos-sample.ts`、`types.ts`，`api/platform-check/route.ts` 和 `lib/status.ts`；用户确认曾实际验证，本轮未重验，不能将旧证据转移为新Framework代码已验。

## 逐文件迁移链

| 现有vxtpl | Framework目标 | vxtpl最终保留 |
| --- | --- | --- |
| lib/status.ts buildStatus/parseDbUrl | integration/report + 宿主配置presence投影 | 环境读取及部署身份映射；不在Framework保存产品code/ID或密钥 |
| verification.ts checkIssuer/session/exchange | 标准C1定义、固定网络OIDC、可信vault/session适配 | 当前产品session与vault连接，无平台协议副本 |
| verification.ts checkEntitlements/access/roster | platform/entitlements、workforce、产品customer准入适配 | 当前已验证主体/范围绑定；客户与员工端分别实例化 |
| verification.ts checkProvisioning | 商业目录/ACK/inbox桥 + 宿主落库观测 | 产品业务效果和事务锚点 |
| verification.ts c3-replay | durable probe coordinator + budget + commercial report | 指定验收账号/工作空间及1单位样本规则 |
| verification.ts Atlas路由/模型推理 | atlas client + 目录 + 显式billable定义 | 产品样本、模型选择/业务规则 |
| runos-sample.ts | runos client/协议解析 + 显式执行探针 | 固定只读能力/HTML样本/期望转换验证 |
| api/platform-check GET/POST | 通用report/probe HTTP + Origin/CSRF/权限 | Next薄路由和宿主session装配 |
| platform-check/page.tsx | OperationsDiagnosticsPage + 通用目录/回执 | 产品导航入口与adapter |

## 本次实际推进

1. Framework新增纯diagnostics契约与19项明确检查目录，涵盖身份/准入、商业生命周期、AI及授权治理；每项有目的、现有协议、验收要求和read/write/billable分类。
2. 新增OperationsDiagnosticsPage，真实分组/详情/验证状态/回执/人工验收，运行状态含依赖、任务、未知回执、投递与恢复策略。未绑定adapter时明确未接入，禁用真实调用；不伪造接口成功。
3. 新增integration/report.ts：报告聚合与运行观测校验、前后员工authority围栏，显式执行转耐久coordinator。客户C2/C3不会直接套员工token；需单独隔离验收定义，缺失则未检查。
4. 开发站两个路由已消费Framework页面，不再空白占位；导航拆出运行与接入分组。尚未装配真实产品adapter，因此没有真实数据/验证回执。不是交付完成。

## 后续实施批次

A. 固定vxtpl配置presence/session/vault薄适配及既有Probe DTO到新receipt映射，保留指定验收范围、UTC日预算、同requestId及未知恢复，补通用report HTTP/browser adapter。
B. vxtpl源码消费候选绑定：独立依赖适配点，不跨仓相对import，不复制Framework实现。当前无正式Framework包，需沿现有候选集成/packed消费者机制准备可审阅变更，暂不执行安装构建。不得把候选/file包当正式依赖升级或部署。
C. 逐组切换调用点后才删除原协议代码；保留产品专属样本和业务策略。验证暂缓时不以“未验新接口”整体替换已运行安全链。
D. 用户恢复统一验证后执行源/packed/真实产品/平台验收；保留迁移前后同一场景、双平面/环境、失败及撤销/并发证据。此后才可宣称vxtpl采用Framework完成。

## 平台侧待明确需求（仅列单，不擅改）

- P01 员工运营执行context/grant/token：需要权威版本、JSON schema和执行票据生命周期；当前平台检出未找到Karda已使用的完整context实现。需说明成本主体、environment、task/call、撤销、readiness/quotas分页完整性，提供同版本例子和错误码。
- P02 验收作用域：确认产品运维员工能否获取隔离客户验收范围；不得让员工token携带伪造workspace。平台负责授权，产品只消费已授予能力。
- P03 探针回执对账：C3/Atlas/Runos按原请求键查询实际结果的接口及保留窗口；没有权威结果查询时unknown保持，不允许Framework自动重跑付费写命令。
- P04 撤销/共享失效：明确事件契约、游标/版本/补拉机制和TTL保证；不能把当前短缓存说成实时强一致。
- P05 统一错误合同：员工执行和Runos的版本化错误/重试分类及批次兼容，类似Atlas c1内容合同；未知结果与可安全重试要区分。

上述需求不是要求平台新建本已存在的接口；先核对权威文档与在用实现，再按真实缺口提交。Framework不复制平台注册权力，不持密钥，不管理租户/售卖/席位。

本次未运行任何测试、类型检查、构建、浏览器、CI或真实请求；未发布/部署。四主批次AF03/AF06/PF08/PF09不减计数。
