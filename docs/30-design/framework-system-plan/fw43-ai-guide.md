# AI 组合与连续性接入

S5 本地工程入口：[交付与证据](../30-design/framework-system-plan/fw43-ai-composition-and-continuity.html) · [全部批次](../30-design/framework-system-plan/fw38-system-batch-register.html)。本批完成库和内部开发样本的组合，不表示真实模型、平台授权或产品采用已经验收。

## 包责任

| 层 | 本批职责 | 宿主提供 |
| --- | --- | --- |
| DS | Button、Drawer、Dialog、Field、PanelCard、StatusBadge、AgentAvatar 等公开视觉组件 | 文案、受控值与回调 |
| App FW | AuxiliaryHost 四种呈现、空间预算、常驻检查器优先、稳定内容 portal | 页面配方、请求形态、窄/宽意图 |
| AI FW | AiPanel、AiTaskReference、纯会话控制器、草稿/原请求日记协调、历史与恢复 | 已验证 scope、存储、传输 adapter、业务讨论对象 |
| AI server | 运行与命令 CAS、历史读取、确认、取消和原请求恢复 | 身份、授权、持久存储、模型与工具执行端口 |
| 产品 | 页面级策略、双包组合、真实上下文和业务建议采纳 | 对象读取/版本检查、业务草稿、保存与发布流程 |

App 与 AI 不互相导入。开发宿主组合两个独立包；不能让 AI 控制器窥探 App Provider、cookie 或平台缓存。FW 不持有具体产品凭据，也不提供跨产品共享授权。

## 意图与形态

`aiPageProfile` 从 AI 纯契约入口导出。conversation、assist、coauthor、execution 表达工作意图；dock、drawer、page、embedded 表达呈现，两者分别定义。策略不自动发送、恢复执行或取消任务。

| 页面 | 默认形态 | 关键规则 |
| --- | --- | --- |
| 首页、集合、普通详情、监测 | 按需 dock | 保留筛选、对象和草稿；首页不常驻空面板 |
| 普通表单、产品/空间配置 | drawer | 只给建议，不直接发布配置 |
| 长内容共创编辑 | embedded | 与业务区并列；Header 聚焦同一实例 |
| 独立对话 | page | 使用当前平面 Header；返回原页面与查询参数 |
| 执行/验证且有常驻检查器 | 主区域内 page | 保留右侧进展；不新开覆盖检查器的视口抽屉 |
| 行内任务引用 | AiTaskReference | 显示运行状态并打开已有任务；不是另一套聊天或执行器 |

`AuxiliaryHost` 接收内容、形态和宽度，内容本身保持一个稳定挂载节点。容器改变不创建控制器、不发送、不取消；同一视图内输入 DOM 和滚动状态保留。跨路由恢复会话与草稿依靠 scope 会话和日记，不保证重新加载后复原浏览器文本选择或像素级滚动位置。

宽度取 DS 的 panel-sm/panel-lg、主区最小宽取 page-sm。`shellAuxiliaryLayout` 先判断宽面板是否放得下，再尝试窄面板，最后采用抽屉或主区域整页。`preserveInspector` 明确保留常驻检查器；默认通用宿主的旧抽屉回退行为保留兼容，由产品选择保护策略。空间不足的 embedded 转为主区域视图，不挤压编辑区。

## 单一会话协调

`@vxturestudio/ai-framework/controller` 导出 `createAiSession`。该纯入口无 React、DS、App 或 server 运行依赖。

输入为固定 `AiScope`、`AiSessionAdapter`、`AiSessionJournal` 和 `AiDiscussion`。scope 来自产品服务端已验证身份；productId/deploymentId 是宿主提供的不透明绑定值，库不写死具体产品。plane、key、generation 共同隔离上下文，不能通过隐藏面板代替授权检查。

`AiDiscussion` 是当前讨论对象的键、标题和版本，不是权限凭证。页面切换不把新对象静默替换进已有会话或运行。新会话可采用新的讨论对象；现有会话继续展示原范围。后台仍须验证真实资源关系。

adapter 提供 submit、cancel、confirm、原提交/取消/确认恢复、snapshot 和 history。库不硬编码端点，不自动选择模型或执行工具。历史项包括 Conversation、最近 runId 和产品讨论对象。服务端新增有界 `history(actor)`，逐项重新授权后返回；`createAiHttpHandler` 的固定 GET history 操作采用相同身份验证。

journal 按完整 scope 保存 active conversation、分会话草稿、运行 projection、讨论对象和待确认原命令。宿主负责存储保密、容量、生命周期及退出清理。生产数据若不允许在浏览器持久化，可用内存端口或宿主加密/服务端草稿方案；FW 没有内置 localStorage。

刷新时，缓存的 projection 仅作恢复线索。协调器重新读取已授权的权威 snapshot，再展示任务；原请求有待确认状态时，查询该请求的回执。晚到响应经过 scope/session 代际围栏；销毁会话会中止仍在进行的客户端请求，但不取消服务端任务。

内部开发宿主在根 Provider 保留按范围分区的会话，页面路由和容器不各自创建重复实例。轮询权威 snapshot 只恢复状态；样本关闭视图或刷新不会重发命令。它演示生命周期，不代表本批调用了模型 token 流；原有有序事件与 SSE 机制仍保留，真实宿主可接入同一控制器。

## 命令、确认和取消

发送/取消/确认先同步锁定控制器，再将完整原命令写入 journal，成功后才调用 adapter。若本地日记不可用，停止派发。网络错误或超时保留同一 intent；查询权威原回执，不重新提交。

CAS 冲突可以发生在运行状态正变化时。恢复原回执可在有界读取周期内再次查询，不能把命令冲突变成自动重发。后端无提交的证明通过原有事务围栏/tombstone 形成，不能把“没查到”当作安全重试依据。

关闭视图、切换宽度、导航或断开连接不是取消。取消经历请求、受理和最终终态；收到受理后也不能直接显示已取消。模型输出完成不等于任务成功。确认必须包含具体 operation/version/intent/expiry，由后端重新验证；界面到期后禁用确认和拒绝。没有真实暂停接口，本批不虚构暂停/继续按钮。

运行中使用动态 AgentAvatar，完成、失败或取消使用静态；Header 维持动态常态，减少动画偏好交由 DS 控制。

## 共创与业务保存

内部工作编辑样本按以下链路接线：已有工作及版本 → 助手讨论范围 → 运行 → 产物引用 → 通过 adapter 取得已授权产物 → 对比 → 用户明确采纳 → 未保存业务草稿 → 原有业务保存。

采纳前核对 scope、工作键和版本。建议过期或属于另一对象时禁用采纳。助手完成、用户确认样本任务或打开产物都不会直接保存工作，也不会发布配置。`AiTaskReference` 打开原任务，保持 runId，不另发起一个行内运行。

真实业务写入仍采用产品的对象权限、版本 CAS、审计和事务；AI 文本和“确认”不能代替这些条件。生产工具、付费模型和外部副作用都由产品注入执行端口及幂等机制。

## 内部展示与范围

双端独立页面为 `/frame/assistant` 和 `/operations/frame/assistant`，并登记在各自目录/Launcher。Header 根据页面选择形态；首页“开始对话”直接打开当前产品助手。浮动开发导航继续只提供跨板块切换，不为每个 AI 容器或测试状态增加明细条目；旧 `/ai` 和 `/ai-server` 工程样例保留。

内部 BFF 只允许 development 和允许的 loopback 4117 Host/Origin，HttpOnly 样本 cookie 隔离浏览器。用户空间和 Workforce 的 scope、历史和草稿分别保存。样本只有固定本地输出，不调用真实模型、平台权限或业务工具。

样本存储为内存 CAS，进程重启后数据丢失，generation 改变，旧 journal 不会被作为新范围数据使用。生产持久性由产品存储负责；源码回归仍包含既有 SQLite 跨连接、重开、幂等与未知结果围栏测试。本批不宣称新增生产任务队列或跨进程分布式恢复。

## 验收与后续

本批的源码、React、浏览器、实际七 tarball 和纯入口边界证据见 fw43。首次失败、预期负向 HTTP 与既有 DS 回归债务分别保留；不借本地结果关闭真实平台、产品采用、人审或发布。

S6 保留最终页面/面板/AI组合矩阵、生产宿主与异常产物、真实平台双产品范围、vxtpl精确采用、用户视觉确认，以及人审发布前提。它是后续阶段，不能随 S5 本地工程通过自动关闭。
