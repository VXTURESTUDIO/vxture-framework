# FW01 身份、双平面与 Atlas 审阅

日期：2026-12-09。仅源码与契约审阅，未执行接口、测试或浏览器。承接[第一组字段审阅](fw01-wire-review.md)，详细进度见[HTML](index.html#tracking)。

## 身份协议与上下文

| 切面 | 核对结果 | 处置 |
| --- | --- | --- |
| discovery/JWKS | Framework 读取 metadata 并限制所有端点与公开 issuer 同源；JWKS 直接使用 metadata.jwks_uri。080-rp 明确允许且在容器部署要求可信 backchannel 网络地址与公开 issuer 分离 | FW02绑定分别表达公开签发者、浏览器授权端点和服务端可信网络端点；FW06迁移。不删除 URL 校验，也不开放任意地址。 |
| 登录/回调 | 已有 PKCE S256、state、nonce、浏览器绑定 cookie、服务端单次取握手与 returnTo 校验；浏览器只拿 opaque 会话 cookie | 保留机制，凭证/原始令牌迁到可信绑定和会话保险库；不能将登录流程重新分散到各产品。 |
| token 校验 | 已有 RS256/issuer/audience/exp、subject/sid/nonce一致性核对；customer仅拒绝显式非tenant realm，未形成完整客户 claim 解析器 | 对照平台实发 userType、usr_主体、account_status、roles[]、active_org/workspace 固定安全上下文；realm配置名与claim值不能混为一谈。具体必填条件须以现行签发代码确认，不自行补造。 |
| 准入链 | 当前 resolveAccess 检查组织/工作区、C2和产品席位，分开UI/data门控；代码未显式检查 account_status 或产品本地功能权限 | C2/席位不能替代账号安全状态和业务权限。FW02定义统一入口执行链与本地能力适配；workspace:owner基线只适用客户产品治理，绝不提升为工作人员。 |
| refresh/CAS | 已有刷新租约、原会话比较轮换、撤销标记与sid索引；ServerSession和Redis存储仍含原始access/id/refresh token | 保留并发机制，存取改为绑定层的安全句柄。刷新invalid_grant、暂不可用、明确撤销必须分开；不能把invalid_grant自动解释成全局退出。 |
| backchannel | 已有form/logout_token、events、禁nonce、iat/exp/jti/sid核对与服务端撤销；成功204被现行平台投递协议接受 | 可复用现有标准退出接收机制；不能据此宣称已覆盖身份变化事件和恢复协议。 |
| 中央会话状态 | 平台现存 POST /oidc/session/status：Basic认证，JSON仅sid/active；返回valid或valid+next_check_at。Framework workforce调用active=false，核对时限后仅返回boolean | FW02保留状态查询的检查期限和交互语义，区分被动检查与真实活动。未知/故障不转换为valid:false。customer是否接入及调度规则须随统一生命周期固定。 |
| 身份事件恢复 | identity/150文档已有logout-v1 snapshot/events、changes-v1及能力协商，且标明本地实现/未发布与试点范围 | 单列可选协议模块与登记条件；Framework当前标准backchannel和自有SSE不等于已消费平台变化流。不能要求新产品假定未部署能力已经可用。 |

> 后续更正：Karda案例已定位平台固定提交中的真实operations接口。下表“未定位”为本轮早期搜索记录，现由[Karda参考审阅](fw01-karda-operations-reference.md)覆盖，不再作为接口不存在或完全未定位的结论。

## 产品工作人员端

| 项目 | 已确认事实 | 后续要求 |
| --- | --- | --- |
| 双平面隔离 | Framework固定服务端plane，分离cookie、namespace与路由；workforce校验opr_主体、operator userType等 | 保留隔离，不允许query/header切换授权平面；范围、撤销和每操作审计继续存在。 |
| 产品关联接口 | Framework workforce-authority调用 /oidc/operations/access、/mutate，并有members/events/context等客户端 | 本轮在当前平台bff/services/packages和docs搜索未找到上述operations路径。只能记为“本地客户端存在，平台契约/实现未定位”，不能记完整联通，也不能推断远端一定不存在。 |
| 产品运营权限 | product_260要求员工有效性、产品操作权限、资源范围、安全条件；product_250主要适用L1管理 | FW02前需定位L2/L3适用的权威注册/关联/权限接口；缺规范先在平台权威层补齐，不在Framework自造端点。未决阻断workforce真实接入，不阻断纯契约设计和customer审计。 |
| 默认管理能力 | 现有员工grant/revoke/transfer演练为平台人员配发；不是产品内容、能力、配置管理 | FW03移出默认产品运营体验。保留历史实现证据，产品可执行已授予权限，不能管理平台发放。 |

## Atlas 完整能力边界

权威来源已定位到 `D:/MyWebSite/vxturestudio/vxture-atlas` 的 `docs/20-specs/10-http-surface.md`、`docs/30-design/200-s2s-provider-surface.md`；交叉阅读 `service/src/runtime/runtime.controller.ts`。vxtpl为消费实现参考，不替代供给方契约。

| 切面 | 现有消费实现 | 缺口与迁移 |
| --- | --- | --- |
| 模型目录 | /v1/models，支持scope=caller；校验modelCode/modelName/modelType/provider/protocol/capabilities/state/deprecatedAt | 迁移时补behaviorVersion等现行目录信息；用户选择器采用调用方授权范围，目录可见不替代调用时授权。 |
| 路由目录 | /v1/model-routes，只保留endpointCode/category/state | 补contextWindow/maxOutputTokens/thinkingModes/toolSupport/maxRequestBytes等容量与能力。null表示未知，不是无限；具体schema再按供给方类型完整提取。当前controller同时接受model-routes/endpoints，不能因文档旧段只列endpoints误报客户端404。 |
| 非流式生成 | /v1/chat传modelCode或endpointCode、messages、可信token派生tenantId、taskId/requestId；401重新换票一次；只解析基本文本/usage/latency/finishReason | 现有客户端只覆盖生成子集。补taskProfile、thinking、tools/toolChoice、timeoutMs及结构化结果/推理信息；运行时解析替代类型断言。无usage保持未知，不能虚构零费用。 |
| 流式生成 | Atlas支持stream:true SSE；vxtpl此客户端没有对应消费器 | FW06补帧解析、断开取消、错误/完成回执和未知结果；FW07复用，不能让每个产品再写一套。reasoning不合并到content。 |
| A1/A2/A3 | Atlas另提供embed/parse/rerank；vxtpl聊天客户端未覆盖 | 框架接口体系提供按角色启用的完整模块。L3业务不因此获得直接资产检索权；产品选择适用能力，不各自重写协议。 |
| 超时与重试 | vxtpl固定90秒本地中断，未发送Atlas的总预算timeoutMs；Atlas现行总预算为1000–600000ms | 区分上游明确DEADLINE_EXCEEDED与客户端断开后的结果未知；重试必须保留请求关联并考虑费用/副作用。调用方401重换票一次不能推广为任意失败重试。 |

## 新增用量接口遗漏

平台已有 `PUT /usage/gauge`，请求 `workspace_id/product/metric/value/observed_at`，响应相同上下文及 `applied`。value为非负绝对水位，允许0，范围不超过bigint；observed_at用于顺序判定。它不是consume增量，旧观测未应用不等于上报失败；不接delegated reporter票。Framework当前没有对应客户端，FW06应独立实现及定义最新观测恢复策略。

## FW01 剩余收口清单

1. 完整提取provisioning列表/游标/ACK、接入诊断与显式探针回执，补迁移到公共包与保留业务层的文件清单。
2. Atlas请求/响应/SSE与新身份事件按当前供给方schema列字段全集及适用条件；文档旧段与源码差异分别记录。
3. 对workforce未定位接口形成平台权威待办，明确可推进部分与阻断范围，不能以本地fixture代替。
4. 汇总全部发现为优先级、实施依赖和验收条目，形成FW02公开契约任务表；不以能力组计数冒称端点全集。

目前继续FW01；本轮没有批准或执行公开API迁移，没有工程验证结论。
