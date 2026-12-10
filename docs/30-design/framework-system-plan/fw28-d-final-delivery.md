# D阶段最终交付 · Framework平台接入工程验收

日期：2026-12-11。D01–D07仓内工程交付完成，PL-FINAL按仓内范围收口。正式产品采用、真实平台联调及发布独立保留；AF03、AF06、PF08、PF09仍4个主批次。

已核验工程提交为Framework `9a856c6ea57eea9ffbf02df30679eb132e1a4948`，DS候选 `6d8a8284d5761bcf7a6f4b701a7cf64a207f0891`。[CI48602886623](https://github.com/VXTURESTUDIO/vxture-framework/actions/runs/48602886623)成功，artifact16431533187已下载，七个tarball SHA256、输入与执行结果已核对。最终文档及证据脚本收敛后仍由[PR21当前head检查](https://github.com/VXTURESTUDIO/vxture-framework/pull/21/checks)复核；本地最终run/head/artifact记录在 `output/pl-final/d/final/`，不可把旧head通过转写为新head证据。

## D01–D07结果

| 子批次 | 完成范围 | 实际验证 |
| --- | --- | --- |
| D01 工程 | 新增platform/integration/operations及页面参与严格构建；修复optional/null、端口捕获和OBO快照缺陷 | FW四包、DS三包、公开宿主严格类型、仓库检查；284源测试通过 |
| D02 契约安全 | 同源/CSRF/双认证域、费用授权、两轮预算、目标变化、Atlas流/工具/reasoning、Runos Schema/版本/digest、provider复核 | 越权零服务调用；分片UTF8与双终态、撤权终止、RPC不匹配/损坏包拒绝；unknown不重跑 |
| D03 持久恢复 | 真实隔离PG16/Redis7，旧预算列升级、并发/CAS、原回执、outbox/效果事务、租约、治理配置/角色/审计 | 13场景通过，配置和角色的状态/版本/回执/审计原子提交及强制回滚；崩溃running只转unknown；容器已清理 |
| D04 公开消费 | 三DS+四FW干净安装，独立客户/员工OIDC+PKCE、预检、签名事件到效果/失效/ACK、八执行项及原查询 | 7 tarball及5类边界检查通过；实际HTTP/PG/Redis；缺CSRF/错误Origin/跨域身份拒绝；provider撤权丢弃 |
| D05 页面 | 确认/取消/双击、六次观察/404、存储故障、多旧记录、终态优先、动态Schema与图片；桌面/窄屏停靠 | 23 React通过；浏览器确认POST、刷新恢复、已读清理、图片解析成功、1868→390→1868草稿不丢；截图已人工查看 |
| D06 证据 | 独立index冻结授权差异，构建/源码身份核对、七包摘要、结果与时效 | 精确提交CI成功、产物已下载；8个证据篡改反例拒绝；最终文档head沿PR21检查复核 |
| D07 交付 | 本报告、PFN唯一台账、API/迁移/宿主文档、HTML、源码摘要和四主批次分账 | 人工预览保留，参考产品及产品数据未改；不合并、不发布、不部署 |

## 检查项与证据映射

| check / 依赖 | 验证入口及判定 |
| --- | --- |
| c1.registration / c1.session / c1.exchange | 消费者OIDC签名、code/PKCE/cookie、预检；customer-app/customer-protocol回归覆盖过期、撤销、换票及竞争 |
| workforce.access / workforce.members | 独立员工认证、可信product_id归因与回显；customer访问运营路由拒绝，Owner不默认取得本地产品动作 |
| c2.entitlements | 独立customer验收范围及权益预检；Redis失效CAS、席位和范围隔离由协议核验 |
| c3.provisioning / c3.ack | 签名事件、PG效果、Redis inbox/缓存、ACK；效果与租户围栏先满足，不接收浏览器声明已开通 |
| c3.report | 登记事实、同键回放及eventId一致；outbox事务回滚/首回执CAS，未知只查询原键 |
| c3.reserve | 额度拒绝不消费、不执行业务；次数预算与成本授权分开 |
| c3.gauge | 时间/数值边界及旧水位不覆盖；消费者完成回执关联 |
| atlas.catalog / atlas.model / atlas.chat | 目录、模型/路由、JSON/SSE、工具两轮与opaque reasoning；完整流终态才通过，成本先授权 |
| atlas.data | embedding公开消费；浏览器PNG→本机样本→确认→解析→持久回执；PDF/Office/大文件按UP04限制 |
| runos.manifest / runos.execution | MCP协商/目录、resolve/精确版本invoke/outcome；输入/输出/async Schema、RPC及Skill摘要拒绝；分发不当业务完成 |
| provider.visibility | 提供方JWT与可见集；取数前授权、取数后撤权整份丢弃，普通产品不默认启用 |
| configuration / permissions / audit | 保持产品治理归属；PG配置/角色事务、审计drain、权限/配置revision围栏，不混入平台接入tab |

专项源测试：`tests/pl-final-{acceptance,diagnostics,executors,provider,streams}.test.mjs`。页面：`tests/react/acceptance-*.test.tsx`、`workbench-resize.test.tsx`。持久/公开消费者：`scripts/pl-final/`。旧源测试继续全量运行，不以新增数量代替旧回归。

## 修复与页面验证

DS统一拥有标题、控件、表单、面板和工作台配方。修复1280标题挤成逐字排布、390 dock挤成main=0、顶栏覆盖、tab左侧截断、FW嵌套手写操作容器，以及跨断点卸载表单丢草稿。窄屏复用DS单列布局，桌面右栏常驻，主区同一子树保持草稿。

图片验收request `b25f2162-fdd0-487d-b7d4-673b52918f8c`、PG receipt `0d856f24-61c3-4054-987f-69f736b109bd`，结果 `atlas_parse_completed`，已读后journal=0。404初次观测、取消、刷新恢复与授权变化保留证据；长会话围栏触发时维持unknown，只查询原请求。

报告与Runos规范描述总时限60秒，单次平台时限及实时复核保留。宿主示例把越权异常转换为受控HTTP响应；兼容桥捕获端口与OBO同步输入快照已修。产品提供注册事实、vault、存储及权限/成本策略，FW不持有具体产品密钥或身份。

## 失败与证据索引

首轮类型错误、端口/OBO回归、Redis权限、崩溃夹具字段错误均保留并复验。CI48583914731浅克隆缺AF01历史，48584656632子进程误用root dist，48587013009搜索关闭未等待；48600941744/48601594218为证据文本ANSI未规范化。成功结果未跳过对应检查。DS144秒DTS最终成功，不记为构建失败。

证据根 `output/pl-final/d/`：`final/input.json`与`evidence.json`记录构建/执行输入、哈希和时效；`final/ci-verified.json`记录下载复核；`consumer/packed.json`、`integration-result.json`、`boundaries.json`和各回执记录公开消费；`storage/result.json`、`cleanup.json`记录隔离资源。`output/playwright/fw-d-*`为已查看截图。源码摘要保留原A/B/C冻结，不覆盖历史。

候选临时tarball peer转换到DS17.1.0有明确记录，正式FW源码仍依赖DS17.0.0。这证明候选可消费，不代表正式DS升级或发布。[Framework draft PR21](https://github.com/VXTURESTUDIO/vxture-framework/pull/21)、[DS draft PR166](https://github.com/vxture/vxture-design/pull/166)保留人工审阅。

## 剩余范围和下一批

D仓内没有悬空的实现任务。独立事项为UP01–03原模型任务/工具任务/商业事实查询合同，UP04受控大文件策略，UP05平台路由与ACK的可部署组合。FW已实现缺接口时unsupported/unknown和禁止重跑，不能用虚构查询冒充正向验收。

真实产品绑定、客户/员工会话、成本主体与供应服务联调尚未执行。本批上游协议为模拟；PG/Redis、HTTP、OIDC签名及公开包是实际运行。未修改vxtpl/Karda、产品数据，未合并发布。

下一步建议回到AF06：用vxtpl验证宿主事实/权限/存储装配，逐路由替换旧接入实现，保留回滚与兼容迁移清单；随后PF08真实双平面验收。AF03正式DS消费和PF09发布仍分别受人工审阅及发布前提约束，主批次保持4。

关联：[宿主/兼容交付](fw25-c-source-delivery.md) · [D批准清单](fw26-d-validation-plan.md) · [过程](fw27-d-validation-progress.md) · [PFN任务表](fw15-platform-integration-final-batch.md) · [源码摘要](fw06-source-checkpoint.json) · [HTML](index.html#tracking)。
