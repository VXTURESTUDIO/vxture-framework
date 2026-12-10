# 公共 API 与产品文件迁移表

日期：2026-12-09。状态：FW01设计交付；下列目标入口均为拟议，不是已导出的API，也不修改现有包名、依赖或发布状态。[契约输入](fw02-contract-input.md) · [运营任务](fw02-operations-task-spec.md)。

## 包边界与迁移顺序

继续使用App/AI前后端四包，不为每个协议域立即新增npm包。server按域组织内部模块和明确子入口；FW02依据依赖与生命周期固定最终exports。纯契约不加载React、DS、Node或网络；浏览器禁止导入server；App与AI互不反向依赖，由产品装配。

| 迁移项 | 现有来源与公开API | 目标与处置 | 留在宿主/产品 | 依赖及验收 |
| --- | --- | --- | --- | --- |
| M01 runtime范围 | runtime.ts：createFrameworkRuntime/RuntimeIdentity/DisplayScopeInput | 替换身份配置为可信opaque范围绑定；保留scope/generation/销毁语义 | 具体产品/客户端/部署注册和秘密 | FW02先定义；FW09拒跨产品/平面/环境混用与迟到结果 |
| M02 身份协议 | oidc.ts：createOidcClient/basicClientAuthorization/OidcClientConfig | 完整协议编排保留，认证头与原始令牌交由绑定适配；public issuer与网络端点分离 | 密钥服务、令牌保险库、可信端点登记 | 依赖M01；不能把Basic构造移成产品重复实现 |
| M03 会话存储 | customer.ts/RpStore/ServerSession/createRedisRpStore | 通用CAS/刷新/撤销协调保留；框架状态改安全句柄，原始令牌存储落在绑定层 | Redis/数据库实例与凭证 | 保留原会话条件轮换、不复活已撤销sid；评估旧TTL与现行身份事件要求 |
| M04 应用编排 | createCustomerApp/createWorkforceApp及config/ports | 双平面入口分拆为固定职责的编排；不再把人员平台写入自动挂入运营应用 | 路由挂载、产品业务权限适配 | 依赖M01–03与资格契约；旧调用点逐项迁移 |
| M05 产品资格 | workforce-authority.ts及Karda platform-contract/authority | 统一ProductDelegation客户端、当前资格、完整分页和版本围栏；对照平台固定版本及演进 | 已登记产品绑定、业务角色/资源 | 实时权威不可由镜像替代；页失败不当撤权 |
| M06 平台人员写入 | staff-writes.ts/WorkforceWritePorts及默认/writes | 从默认产品运营入口移出；历史API先隔离标记，不在FW01删除 | 平台资格发放及受约束管理入口 | 与产品业务角色管理区分；FW03清导航，兼容处置在FW02固定 |
| M07 C2 | parseCommercialEnvelope/缓存、产品准入读 | 完整单/批产品客户端与结果映射，展示/数据门控/本地权限分层 | 产品能力矩阵和功能实现 | scope与新枚举兼容，失效防迟到回填 |
| M08 C3 | customer-delivery/provisioning/delivery-stores及vxtpl provisioning/usage | 拆分report/reserve/gauge、真实投递/对账、顶层seq ACK、inbox/outbox与恢复 | 业务空间建拆、事实产生、存储适配 | 先修wire差异；不伪造delivery_id，不重复推理报账 |
| M09 Atlas | vxtpl chat/atlas-client、lib/s2s-token；Atlas供给契约 | 通用目录/授权路由、生成JSON/SSE、A1–A3适用模块、结果解析 | 消息/提示词、业务模式选路、内容后处理 | 完整请求回执与取消，reasoning独立，缺usage保持未知 |
| M10 Runos | vxtpl runos/client | discovery/profile、版本兼容、discover/resolve/invoke/report_outcome完整封装 | document-conversion能力ID/操作、技能本地执行器 | HTTP/MCP分层、major锁定、isError与HTTP状态分离 |
| M11 目录业务组合 | vxtpl chat/catalog、entitlement/capability | 只提取目录解析和通用可用状态；tier到产品功能映射不下沉协议层 | 技能目录、业务feature、最低档位规则 | 不把产品自定义features重新变为平台C2字段 |
| M12 provider入口 | tool协议及sharing可见集，当前Framework不完整 | 可选入站鉴权、grant结果解析/合成与入口执行约束 | 资源归属、召回过滤、派生边及业务执行 | 仅适用提供方启用，不给L3增加直接grant管理 |
| M13 配置 | Karda kb/configuration/contract/service/runtime及operations/settings | 注册/schema/合并解释/preview/apply/restore/版本/审计公共机制 | 配置业务键、生效消费者、PG适配 | preview绑定权限/schema/当前版本，恢复新修订；个人偏好独立 |
| M14 权限审计 | Karda operations/lib/access/roles/management | 平台资格上限+本地角色范围求交，授权命令、查询导出配方 | 具体业务动作、资源类型/关系、数据库 | owner语义必须核实，不能复制旧一律放行分支 |
| M15 接入中心 | vxtpl lib/status、platform-demo/types/verification、api/platform-check | 注册式读检查/显式探针、范围绑定、有状态回执、持久恢复与默认页面 | 业务自检项、探针预算/策略、运维调度 | 不公开默认暴露数据库拓扑；配置存在≠可达≠授权≠成功 |
| M16 页面 | App pages/react五模板、shell/gates/resources | 保留DS默认外壳；补设置页与运营配方；slot模板补适用的数据/命令生命周期 | 业务表单/表列/查询条件与内容 | 真正整页展示；清楚区分配方存在和功能完整 |
| M17 AI | createAiServer/createAiHttpHandler、AiRuntimeConfig/ports | 运行/事件/确认/取消机制保留；通过产品装配使用M09/M10，消除实例身份重复配置 | 业务工具执行、任务/模型策略 | App/AI无反向依赖；生成结束不等于任务成功 |
| M18 开发展示 | tools/dev-showcase，examples/developer-site | 内部private、本地真实路由、浮动导航与人工反馈 | 无正式产品依赖 | 禁发布/部署；不以源码叠加预览证明正式packed产物 |

## 旧API迁移规则

FW02逐入口发布旧→新映射、参数/结果变化和调用方修改，不采用无声兼容：涉及原始令牌、身份配置或平台资格写入的旧入口不得被“兼容层”偷偷重新暴露。允许必要的服务端过渡适配，但必须列适用消费者、删除条件和错误语义。现有产品正式依赖不在本轮替换。

当前server根入口同时导出运行时、OIDC、会话、投递和员工写端口；后续分域入口应避免一次根导入扩大依赖。子入口规划不等于可发布，需要后续真实打包验证。共享contracts先沿既有纯入口组织；若实际依赖证明需要独立包，再提出有依据的包变更，不预先复制类型形成双权威。

## FW02建议执行单元

1. 固定安全上下文、完整绑定与标准结果；覆盖M01–03，不迁移业务页面。
2. 固定C1/C2/C3与ProductDelegation客户端契约及域入口；对应M04–08，先消除已确认wire差异。
3. 固定Atlas/Runos/provider/诊断扩展；对应M09–12/M15，产品只注册业务参数。
4. 固定运营配置/权限/审计和AI装配；对应M13–14/M17，输出API迁移说明。

这四个单元是FW02内部任务，不新增主批次数。字段全集和上游未决处置仍属于FW01退出要求；此文不宣布其已经满足。工程验证须用户恢复后在FW09执行。

## 新补齐的Atlas流式字段

已读供给方runtime.types与controller：请求包含modelCode/endpointCode/taskProfile、messages、temperature/maxTokens/topP、thinking、timeoutMs、tools/toolChoice、stream及任务/业务归因字段；taskProfile为旧租户轴，不作为新产品推荐默认。身份归因只接受可信绑定，不信任浏览器自报tenant/application/user。

SSE使用`data: <json>`，事件text(delta)、reasoning(delta)、tool_call(toolCall)、done、error(code/message/retryable)，正常流尾有`[DONE]`。done含usage/finishReason/thinking/modelCode及完整reasoning信封；upstream为内部字段，出站应剥除。断流或只有文本不能判任务成功；error可能在HTTP200后出现，不能只看HTTP。reasoning展示片段不能代替下一轮所需完整信封，未知供应商键需保留并限制在受控服务端上下文。

当前vxtpl非流式客户端丢弃部分结构字段，且没有上述流式消费器。FW06需完整schema/边界解析，FW07复用，不把厂商推理内部信封直接放入公共展示DTO。
