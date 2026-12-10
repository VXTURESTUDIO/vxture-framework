# 平台接入：FW剩余范围与上游接口需求

当前仓内执行以[PL-FINAL任务清单](fw15-platform-integration-final-batch.md)为准，本页保留缺口来源与上游边界。

本页是具体缺口记录，不是已批准的平台新契约。权威仍在平台仓库。当前源码实施、真实接线、工程验证和产品采用分开记账。

## 本轮已继续实现的FW工作

- Atlas工作台可选择单次响应、工具调用续接、推理上下文续接，均复用DS表单；双轮预算仍由可信宿主在首轮前原子授权。
- Atlas页面解析支持选取1–4张PNG/JPEG/WebP，每张不超过1MiB；仅本机组样本，明确确认后提交。前后端魔数、大小、Base64与页号检查，HTTP/客户端/服务/专用探针容量打通；其他探针维持默认64KiB输入。
- Runos解析operation inputSchema/outputSchema，使用与上游一致的Ajv8技术路线，编译失败/异步schema拒绝，输入不通过不invoke；固定resolved精确版本，核对call/version与输出后再报告结果。
- Runos目标包含规范化契约SHA256，目标opaque ID也包含它；同版本契约变更不能沿用原目标。授权目标规范有专用只读describe链路：catalog→service→安全HTTP→同源客户端→工作台，失败时禁止执行。
- Runos供应方不明确错误、结果回报无法确认保持unknown，禁止自动重跑。Skill仅分发校验通过时明确“业务尚未执行”，不冒充业务完成。
- coordinator公开canReconcile元数据，修复service误读未导出的reconcile函数导致恢复入口始终不可见的问题。

## FW仓内仍需继续处理

| 项目 | 边界及下一步 |
| --- | --- |
| 工具输入交互 | 已按真实Schema生成常见对象字段：字符串/数值/布尔/枚举/必填；数组和对象用JSON控件，复杂组合Schema或用户选择采用JSON模式，均经过同一Ajv权威校验。未运行交互验收 |
| 大文件和文档 | 已完成有界图片解析；PDF/Office分页转换、超过1MiB图片与长期文件存储不是当前Atlas parse原生上传协议，需结合产品受控文件存储/转换机制，FW不虚构平台files端点 |
| 恢复覆盖 | 已有持久原请求、只读recover与显式reconcile机制；真正权威结果查询受下列上游缺口约束，不能通过再次invoke/consume/chat获得未知结果 |
| 装配收口 | PG/目录/客户端/安全HTTP已有组合源码；产品session/vault/费用主体/账本是必须提供的授权绑定，不在FW保存具体产品身份或密钥 |
| 工程验收 | 仍未获恢复测试/类型/构建/浏览器/CI授权。源码审阅不能替代运行验收；本轮只进行了锁文件依赖安装且ignore-scripts |

## 上游需求（建议，未实现）

| 编号 | 已核查事实 | 所需能力与验收边界 |
| --- | --- | --- |
| UP01 Runos原请求查询 | service/src/audit/audit.controller.ts的GET audit/calls属于OperatorAuthGuard管理平面；运行时四工具没有只读原task/call查询工具 | 提供调用方原task/call查询，验证产品、workspace或成本主体、环境、原执行归因；返回执行/分发/失败/未知与结果回报状态。不能授予产品平台运营审计账号，不因查无授权重跑 |
| UP02 Atlas原请求查询 | 现有FW合同为models/routes/contract/chat/embed/parse/rerank；未发现产品可用的原task/request只读查询接口 | 查询原请求是否受理、最终状态、实际模型、费用归因和usage；多轮需区分turn requestId，同原task关联；不返回供应商秘密、原始reasoning或其他主体内容 |
| UP03 C3计量事实查询 | platform-usage.router.ts已有consume/report/reserve及gauge；验收report可同键回放，但未知执行不能靠再次付费动作恢复 | 提供按原workspace/product/幂等键的只读事实查询，明确accepted/refused/not-found/processing、事件及归因；not-found不等于可重放。新接口仍需平台契约设计，不由FW自行发明URL |
| UP04 文件/文档策略 | Atlas parse pages支持imageBase64与imageRef，imageRef由供应适配转为URL；不是通用PDF/Office上传服务 | 由产品文件服务提供受控归属、有效期和文档分页。若平台需要统一资产接口，应先定义租户隔离/URL权限/生命周期/扫描与大小限制，FW再实现客户端，不允许任意浏览器URL穿透 |

此处未修改平台或参考产品，没有发送对外需求。AF03/AF06/PF08/PF09四主批次、PL01–PL05五子批次均未退出。


最新源码补充：工具参数已有按规范表单/JSON两模式，不再只有Schema查看。两模式复用DS FieldGroup/Field/Input/NativeSelect/Textarea；不为JSON Schema另造手写布局。复杂Schema保留JSON输入并由服务端完整校验，不静默丢弃额外字段。


## 本次仓内收口增量与明确余项

- 原请求自动只读观察已接入工作台，六次上限、取消、终态单调合并，不再完全依赖人工点击查询。
- createBoundProvisioningReceiver与createRegisteredProvisioningRuntime已实现无需产品配置/密钥的共享配发内核；旧接收器变为同核deprecated桥，未删除旧公共API。
- createRegisteredCustomerDelivery已补，旧UsageOutbox可经最小namespace/report协议迁移；原delivery入口deprecated。仍需收口OIDC产品装配及旧消费者的迁移关系，参考产品未采用时不宣称兼容区已删除。
- 工程验证/真实宿主/上游只读查询依然独立未完，不以源审或新入口抵消这些要求。


## UP05 · 平台版本及路由兼容性

原锁定platform 7cd31f6含product-access及product-operations路由，而当前platform 0dbed1a未包含这两份路由；当前stable seq ACK响应比原锁定来源完整。需平台确认一个同时支持产品个人席位、员工运营和stable绑定ACK的权威合同/部署版本。FW保留严格协议，缺路由或字段不得伪装通过。来源与本轮逐端点结论见[fw19](fw19-identity-commercial-consumer.md)。未修改平台仓或发送需求，实际部署未探测。
