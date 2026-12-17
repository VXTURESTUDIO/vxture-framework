# 工作对象的集合、详情、编辑、执行与结果

S3 任务与最终证据：[HTML 跟踪](../30-design/framework-system-plan/fw41-work-object-workflow.html)。本篇描述通用机制及内部样本；正式业务数据和后端事务由产品提供。

## 一条对象链

内部展示采用同一个 WorkRecord，首页最近工作卡、集合、详情、编辑及执行回执都从同一份本地样本端点读取，删除过去“详情复用摘要卡”的分支。

| 页面 | 已登记路径 | 保留的上下文 |
| --- | --- | --- |
| 集合 | /frame/work | q、status、sort、page；DS DataTable、FilterBar 和 DataPagination |
| 详情 | /frame/work/detail?record=... | 原集合查询、对象编号、保存版本、草稿提示、上次执行入口 |
| 编辑 | /frame/work/edit?record=... | 同一对象、草稿所基于的版本、字段错误、冲突对比 |
| 执行 | /frame/work/execution?record=...&request=... | 本次请求、实际回执进度、常驻结论和恢复状态 |
| 结果 | /frame/work/result?record=...&request=... | 同一原请求的终态与输出；刷新不重新执行 |

后四页是 work 的非导航子页，侧栏/Launcher只保留板块入口。旧 /frame/work?record=... 仍能进入同一对象详情。开发浮动导航不按对象、流程步骤和子页重复增加条目。首页保持独立 home 外壳及原有大 Hero，仅最近工作数据与目的地采用统一对象链。

旧用户端 /frame/list、/frame/detail、/frame/edit 作为已声明别名进入同一链路，不再另展示三套占位内容；后两者未指定对象时仅在此开发兼容入口选用plan样本。普通详情路径缺少对象编号仍显示缺失状态。运营端旧布局示例保留原参考用途，不注册或读取用户业务对象。

`parseWorkflowQuery` 有界解析列表状态，`workflowHref` 仅生成指定板块下的五类路径，不接受任意 returnTo。它们不决定权限。详情返回与各步骤链接携带原搜索/筛选/排序/页码；列表内部滚动定位不作为此次已验证的返回契约。

## FW 与宿主的边界

纯入口 `@vxturestudio/app-framework/pages` 导出 `createRecordWorkflow`、契约、错误类型与路由机制；不导入 React、DS、Node、业务实体或平台凭据。

产品提供 `WorkflowModel<T,D,O>`：记录/草稿/结果解析、从记录生成草稿、字段校验。T只需满足 id 和单调 revision。产品名称、凭证、注册参数、实际业务字段不内置于框架。通用协调器只投影声明的回执信封，不将宿主额外字段原样透传。

产品提供 `WorkflowAdapter<T,D,O>`：list/read/save/execute/receipt，均接收固定的 plane、scopeKey、generation 和 AbortSignal。适配器把实际业务接口转成这些端口；这些名字不是新的平台接口、URL或授权能力。

产品提供 `WorkflowPersistence<D>`：请求日记及草稿读写。namespace必须包含平面、范围和generation，并按产品数据敏感性选择存储；FW不自建跨产品存储，不持有真实会话。内部样本采用本标签页sessionStorage保存虚构草稿及原请求标识，正式产品不能直接据此替代服务端幂等记录、访问控制或敏感数据存储规范。

UI复用已有 `ListPageTemplate/DetailPageTemplate/FormPageTemplate/ResultPageTemplate`，具体信息与操作消费DS的 ViewHeader、FilterBar、DataTable、TableTitleCell、DataPagination、Section、PanelCard、DetailList、Field、Dialog、StageProgress、WorkbenchLayout。未引入页面专属CSS、手写表格、手写面板壳或新的DS视觉组件。

## 保存、草稿与冲突

草稿保留原始 revision。字段不通过校验时不调用adapter；有未保存草稿时不执行业务任务。保存成功要取得相关联回执和新记录，才清除草稿并更新版本，不能仅凭HTTP成功或按钮点击宣称已保存。

CAS冲突不会覆盖草稿。用户先读取最新版本，对比名称、目标说明和行动清单，再显式选择保留草稿按新版本检查，或确认放弃草稿。前者只更新待提交的基线，仍须再次保存，不自动覆盖服务端数据。放弃操作有独立确认，取消确认保留修改。

读取序列与取消信号阻止旧查询或旧对象的晚到响应覆盖新视图；非法对象切换也必须取消旧读取。工作空间、平面或generation变化创建独立协调实例与存储命名空间，旧草稿不进入新范围。不可恢复的权限判断仍由宿主服务端完成；前端状态只控制展示。

## 执行与结果未知

发起前显示工作名称、保存版本与行动条数。每次提交使用一个requestId；请求日记必须先成功保存，才调用业务端口。busy阻止连续双击，同对象还有未确认请求时不生成替代请求。

running只代表受理或执行中。只有相关联的succeeded/failed/rejected终态回执可以关闭待确认状态。回执核对plane、scope、generation、对象、请求、操作种类、revision及必要结果；进度和终态不会倒退。业务执行成功要求完整输出，失败不会渲染成成功。终态记录可更新同一对象的最新状态。

历史执行结果展示其原请求对应的内容和版本，不能用对象当前的新内容替换。历史回执不会把较新的对象和编辑基线倒退到旧版本。

网络异常、超时、无回执或回执校验失败保留原请求，进入unknown。恢复只调用receipt读取，不重发save/execute、不生成新请求编号，也不将“查不到”解释为“未执行”。页面自动进行有上限的只读查询；上限后保留继续查询按钮。离开或刷新不等于取消任务。生产宿主若提供取消能力，应另走明确的取消命令，不能复用关闭页面。

重新创建协调器后先读取对象，再从同范围日记恢复pending请求；结果URL也可按原编号读取已终结回执。草稿和回执持久化失败均停止新提交，不静默降级成无幂等写入。产品后端仍须在事务中实现权限/对象范围检查、版本前置、相同requestId与payload的幂等关联，以及业务结果与回执的持久一致性。

## 内部样本的实际能力和限制

`/api/dev/work` 只在development及localhost/127.0.0.1:4117可用，生产返回404；写入检查实际Host/Origin和JSON载荷。HttpOnly样本Cookie区分浏览器实例，每个组织/个人样本工作区有独立记录与回执。它不提供平台、账号或员工运营权威。运营目录不注册用户工作对象页面。

服务端内存样本实际执行版本比较、幂等payload核对、保存和回执恢复；确定性执行按时序推进，输出来自本次已保存的行动清单。它不是生产队列或真实模型调用。样本随服务进程重启丢失；重新创建时使用新的generation，旧草稿和请求不混入重新生成的数据。生产持久性、真实业务权限、平台及产品采用继续在S6/AF06/PF08跟踪。

标题操作区提供“样本场景”：正常、空列表、拒绝、不可用、缺失、加载、一次版本冲突、回执丢失、执行失败。负向HTTP响应是有意的功能证据，与脚本/水合错误分开记录。用户页面默认不展示测试开关明细；仅内部开发样本提供此入口。
