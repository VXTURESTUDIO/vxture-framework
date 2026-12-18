# FW01 接口字段与迁移差异审阅

日期：2026-12-09。状态：定向源码/契约审阅；不代表全部接口覆盖或运行验收。主入口：[HTML 台账](index.html#tracking)。具体产品仓仅阅读，没有修改。

## 已核对的接口切面

| 切面 | 请求、响应与约束 | 当前实现及迁移处置 |
| --- | --- | --- |
| C2 entitlement | GET `/platform/entitlements`，workspace_id + product，或 products 批量；status/tier/bundled/limits/quota_pools 及订阅时间字段；UI 为 tier 非空，数据面为 tier 非空或 bundled | Framework 已有单产品解析器；批量、未知状态的降级、字段演进和实际 gate 映射仍需逐项核对。不能将 capabilities/features 恢复为平台授权源。 |
| 平台转化导航 | console `/subscribe`；必带 product/intent，选带 target_tier/metric；不带 workspace_id；显式点击 | vxtpl `entitlement/deeplink.ts` 仍为 website `/pricing?product=`。FW06 提供通用导航构造；产品不增加销售管理。 |
| 工具发现 | GET `/.well-known/vxture-tools`，S2S；service/transport/protocol_version/tools；HTTP 每工具 endpoint.method/path；MCP 为 transport.path/mcp_versions | vxtpl probe 只返回 kind/path/工具名，不保留 protocol_version/mcp_versions；调用固定 `/v1/mcp` 与 `2025-06-18`。抽取前补传输画像解析、兼容选择和受信 base 下的相对路径限制。 |
| 工具版本 | 工具描述符 name/title/description/input_schema/output_schema?/version/deprecated/metering?/authz?；引用锁 major，弃用至少一发布周期 | vxtpl resolve/invoke 默认 `stable`；业务文档转换在 resolve 后把具体 contract.version 传给 invoke。不得把 stable 默认直接当成通用版本锁定策略。 |
| Runos tools/call | JSON-RPC 2.0，id/method，params.name/arguments/_meta.vxture；task_id 必带；OBO 有用户委托；session_id/agent_version 可选 | vxtpl 正确将 _meta 放在 params 下；协议客户端应保留。HTTP 200 下 result.isError 仍为能力失败，不能按 HTTP 勾成功。现有类型断言需转为运行时边界解析。 |
| Runos 四工具 | discover(query/limit/category?/tags?)；resolve(capability_id/version)；invoke(capability_id/operation/arguments/version)；report_outcome(task_id/outcome/capabilities_used?/note?) | 通用包装抽入 FW06；markitdown 文档转换能力 ID、操作与结果接受规则留产品。发现为空是有效结果；回执失败与执行失败分开。 |
| 任务关联 | product_210 §4.4：稳定 task_id，provider 原样落库；不能用各自 request_id 替代跨产品任务 ID | vxtpl Atlas 请求已有 taskId；Runos 已有 _meta.vxture.task_id。保留映射差异，框架内部统一任务上下文；不机械要求 Atlas body 改成 MCP 元数据。 |
| 提供方入站 | RS256/kid/JWKS/精确 iss/aud/exp/act.sub，身份以 token 为准，工具票不能接管理票或内部万能口令 | Framework 现有出站 OBO 校验不是完整 provider 中间件。FW06 按工具提供方启用；audience、scope、mode 和上下文须分别校验，不能只验签。 |
| 共享可见集 | GET `/platform/sharing/visible-set?workspace_id=&product=`；回 workspace_id/product/resources/refreshed_at；资源含 resource_type/resource_product/resource_workspace_id/resource_ref/scope/expires_at | 平台只返回 grant 命中部分，包括 org_all；最终自有∪grant∪P级权益由提供方合成。S2S 作用域以票据工作区为准、产品须匹配调用方；delegated reporter 被拒。Framework 尚无完整客户端。 |
| grant 联合求值 | 自有资产按归属键；其他 org 内资源需有效 grant 且调用工作区持有执行点产品 entitlement；多 grant scope 就高；P级跨租户供给不走 grant | FW06 提供统一解析/编排与入口执行约束；业务资源归属、检索过滤与派生边由产品数据适配器实现。不能把 grant 直接当跨租户权限。 |
| grant 失效 | 平台复用 webhook 投递 grant.invalidated；同步清物化，产品按 ingestion 派生边 re-scope；expires_at 不能只等推送 | Framework 已识别事件、进入 inbox/apply/invalidate，但仅通用回调，不等于已完成资源级解析与派生撤销。保留现有机制，补完整产品适配约束。 |
| consume report | workspace_id/product/metric/amount/idempotency_key/intent/end_user_id?；响应 gated/consumed/remaining_total/per_pool_breakdown/replayed?/event_id?；幂等范围 workspace×product | Framework 当前仅 report，UsageReceipt 丢弃覆盖额和池明细，并要求 event_id。需按具体有无入账事件定义 receipt 分支；缺 event_id 不能一概伪造成功，也不能把所有无事件结果都永久卡在重投。 |
| consume reserve | intent=reserve；成本指标硬拒为409、consumed=0、无event_id；非成本指标按 report 行为 | Framework 当前无 reserve API，不能声称已完整覆盖 consume。FW06 拆分事前许可与事后事实，不把 reserve 写入 report outbox。 |
| provisioning ACK | POST `/provisioning/ack`；顶层 seq 对应稳定客户端绑定，返回 seq/current_seq/binding/release_channel 及 acked_at/replayed；冲突返回 current_seq/retryable=false | 已确认平台 parseAckBody 只读取顶层 seq，detail 作为普通对象保留，不读取 detail.seq。Framework 当前放入 detail 且仅核对基础响应，不能证明版本绑定；FW06 必须发送顶层 seq 并验证绑定回执、保留冲突语义。 |

## 源码依据与优先级

平台依据：`product_200_integration` §3–4、`product_210_tool-protocol` §3–5、`product_110_sharing-isolation` §8.3–8.6、`data_sharing_100_architecture` §2–4；以及 platform-api 的 platform-sharing.router / sharing-view / usage-view / platform-provisioning.router，sharing 的类型与 service。

产品依据：vxtpl 的 runos/client、runos/document-conversion、chat/atlas-client、entitlement/deeplink。Framework 依据：customer、customer-delivery、provisioning、commercial-cache。证据路径与内容摘要见 [源码快照](fw01-wire-sources.json)。摘要只定位本次阅读版本，不是执行结果。

优先顺序：P0 身份与上下文隔离、提供方入口求值；P1 传输画像、版本与回执、ACK绑定及用量分支；P2 默认导航和诊断呈现。平台现存旧凭据过渡不作为新产品的通用默认；也不能擅自移除旧系统兼容而破坏现有接入。

## 仍未完成

OIDC/退出与双平面管理契约的逐字段闭包、provisioning 查询/ACK完整现行解析、gauge 存量接口、Atlas目录与流式回执、接入探针全部结果模型，以及其余权威引用适用性。上述事项完成后才能判断 FW01 是否可退出；不以本表14个切面冒称全部接口已覆盖。
