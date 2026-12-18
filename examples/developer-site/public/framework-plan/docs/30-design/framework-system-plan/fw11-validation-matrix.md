# PL05 统一验收准备清单

2026-12-11当前：D01–D07仓内工程交付见[fw28最终报告](fw28-d-final-delivery.md)。284源测试、23 React、13隔离存储及7包消费通过；CI48602886623/9a856c6与下载产物已核验。最终文档head沿PR21复核。下文初始暂停/待执行为历史。
当前仅准备清单，不运行测试/类型检查/构建/浏览器/CI；用户明确恢复后才执行。源码实现、离线工程验证、实际产品验证、人工批准、发布分别记录。

执行顺序、具体任务与退出要求以[fw26 D阶段任务批次](fw26-d-validation-plan.md)为准；本页是场景覆盖矩阵。当前D01–D07均未运行。

| 链路 | 正向证据 | 必须拒绝/异常路径 |
| --- | --- | --- |
| 同源安全HTTP | 员工当前session、Origin、CSRF通过；GET不执行计费 | 外站Origin、缺CSRF、客户session、额外身份字段、超大JSON |
| 范围生命周期 | 明确enter/clear、目录目标、预算 | scope/generation变化、撤权、晚到响应、prepare后目标失效 |
| PG探针 | reserve→running→终态，刷新恢复最新回执 | 同requestId不同输入、CAS竞争、响应丢失、DB写入失败、进程退出 |
| C1/C2 | 客户session/撤销/换票、权益读取缓存 | 员工与客户混用、过期票、失效CAS、越产品/空间 |
| C3 | report/reserve/gauge及实际ACK闭环 | 同事实重报、额度不足、旧水位、旧seq、ACK丢失 |
| Atlas | JSON/SSE/model/data实际结果与计量关联 | 缺终止、错误流、未授权模型、归因错误、预算拒绝 |
| Runos | 解析合同、invoke、分发完整资源、结果回报 | 工具越权、参数不符、摘要不符、未知结果重跑 |
| Provider | 资产提供方可见集与检索前授权 | 普通产品启用、scope错误、撤销/到期、在途授权变化 |
| 包与产品 | 公开exports隔离、真实packed消费、vxtpl采用 | 跨仓相对import、浏览器导入server、缺host或缺版本 |

每次证据包含精确source SHA、命令、退出状态、CI/run/artifact、隔离范围和关联请求ID。当前没有本轮运行通过证据。四主批次仍开放。缺凭据只阻断实际平台验证，不应阻断其他离线机制继续实现；发布保护不足不由配置布尔值替代。


## 本轮新增待验（尚未执行）

- C1验收客户与员工身份隔离、换票audience/actor/workspace绑定及票据不出现在回执。
- ACK账本未提交/错误workspace/缺matchesWorkspace/授权期间换scope/ACK后seq或revision变化：均不得报告通过。
- Runos总量与分页目录完整性、重复项/游标循环及单次15秒预检超时。
- 八类表单有效/无效样本、作用域重置、DS确认、同周期重复提交拦截。
- 持久原请求恢复选择、404不重跑、服务端canReconcile控制、journal损坏/删除失败与已知回执保持。
- 页面进入自动预检只读；禁止自动ACK、计量写、付费模型或工具执行。


预算新增待验：相同requestId在新generation/bindingRevision/定义版本/策略/窗口不得复用旧grant；旧attempt缺authority_fingerprint拒绝复用；命中缓存后live策略变更在COMMIT前撤销；已有schema新增列与新建schema均需真实PG验证。仅列计划，未执行DDL或测试。


目录/装配待验：Atlas endpoint/taskProfile区分、active/modelType/behaviorVersion及显式模型回包一致；Runos精确版本、operation消失、allow非true、上限/超时；C3 metric用途策略；PG自动预检逐项授权、actor切换、预算摘要和新建/升级DDL（均未执行）。


18:27新增待验：两调用预算缺失/拒绝时零模型调用；echo工具名/参数/原toolCallId/最终回答一致；reasoning未提供时不得续接、原包不进回执；JSON/SSE第一/第二轮不完整、作用域/模型版本变化、超时不重试；HTTP session/CSRF非true拒绝，15秒超时与Origin检查期间sessionRevision变化拒绝。均未执行。


本轮新增待验（未执行）：Atlas专项表单/双调用预算；Runos输入/输出Schema错误、编译错误/async拒绝、同版本契约变化/describe越权、供应方错误unknown、回报未确认unknown；文件扩展名伪装/签名/体积/数量/Base64/重复页号、范围切换期间文件读取丢弃、专用8MiB输入及其他默认64KiB；canReconcile正确元数据与入口可达。


工具动态表单新增待验：真实schema属性/枚举类型/布尔/数值/必填，复杂组合和JSON模式不丢字段；目标变更参数重置；Schema异步Promise不会绕过校验；结果报告失败保持unknown。


审计续修待验：request取消、store/access不响应时15/60秒界限、授权resourceKeys或stamp切换不释放数据、重复ID/非法cursor/空页nextCursor拒绝、CSV前导空白公式中和、非字符串时间和非true授权拒绝。均未运行。


新增待验：恢复轮询次数/取消/只读、终态不倒退、回执读取期间撤权；bound配发宿主改写payload拒绝/签名字节隔离/执行及ACK前绑定复核、tenant/seq/效果幂等/旧桥同核兼容、列表物化只能添加归因。未执行。


旧outbox迁移待验：registered usage的stable/customer/归属、授权等待期间scope切换、end-user归因、原幂等键与失效后confirm、dispose期间在途写未知；最小report协议兼容旧store。均未执行。


provider认证待验：JWKS/宿主不响应的15秒界限、request取消、verification字段或revision中途变化、布尔truthy拒绝、过期票不释放数据、正常key resolver包装不因函数引用变化误拒绝。仅列计划未执行。


PL-FINAL/PFN06新增待验：enter前拒绝adapter、用户分区日志隔离、same-user刷新恢复、换用户/范围后旧adapter拒绝、在途CSRF/fetch取消/晚到响应、清日志失败仍失效、logout只清当前分区、dispose及缺storage。未执行。
# C阶段冻结后的D交接补充 · 2026-12-10

本节为待执行场景，不是本次运行结果。基线：[fw25交付与链路](fw25-c-source-delivery.md)、[逐文件SHA256](fw06-source-checkpoint.json)。用户恢复统一验证前，所有以下场景均为未运行。

| 范围 | 必须验证的场景及判定 |
| --- | --- |
| 会话与scope | 同principal/scope/generation重复enter不取消；不同用户同scope、generation变更使旧adapter成功与异常均stale；卸载/切项取消等待，不宣称服务端回滚 |
| 防重与确认 | 同tick双击仅一个requestId；提交前已取消/未确认不写journal；确认后target/sample/context/Schema变化要求重确认；本地非法输入无幽灵请求；CSRF等待时取消且transport尚未调用为not_dispatched，只清该原意图，已派发失败保持unknown |
| journal | report/verification分流、跨用户隔离；存储读/写/校验/删除失败阻止新执行；journal写失败结论为尚未派发；多个旧记录可单独查看和确认 |
| 原请求恢复 | 每原请求最多六次自动只读查询，running/unknown切换不重置；report显式刷新可新开有限观察，verification手动原请求查询；404/超时不删除元数据或授予重跑权限 |
| 终态与结论 | 同请求终态不被迟到unknown/running回退；更新只读快照不掩盖原意图；旧记录观察与最新结论分离；receipt_pending不显示通过，Skill分发不显示业务执行完成 |
| 服务端分流 | POST report拒绝八项write/billable执行；POST verification校验完整输入/scope/确认；服务端取消前后无重复派发、旧revision只恢复不重跑 |
| 消费者治理 | governance启用时迁移SQL包含配置/角色/审计，未启用不自动创建；auditDrain仅scheduler可用、原分区范围、有界并发和close等待；启动不执行DDL/bootstrap |
| A/B跨域 | paid permitExecution缺失/拒绝不计费；两次调用授权首次前完整；Atlas合同、Runos精确版本/Schema/摘要、provider再次认证、C2失效与C3租约/业务事务均取最终同基线证据 |
| 交付边界 | source/packed consumer、离线模拟/真实平台注册/真实成本、实际产品采用和发布分别留证；UP01–05不以虚构查询接口补足 |

PFN09/10仍未关闭，AF03/AF06/PF08/PF09仍4主批次。继续保留以下既有矩阵，不以本节覆盖历史失败或未验项。

