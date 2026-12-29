# AI 面板装配

FW63 更新范围是 AI 框架的头部、单行上下文、输入区与宽窄/收起动画。

## 结构与责任

- DS `ShellPanelToolbar`：固定 56px 单行头部，使用默认 title 字族；接收身份图形、名称、状态/模式槽和真实操作槽。
- DS `ShellPanelContext`：一行上下文，长文本截断，尾部操作不收起、不换行。
- DS `InputGroup` / `InputGroupTextarea` / `InputGroupAddon` / `InputGroupButton`：一体化输入框、工具区和图标发送按钮；焦点环覆盖整个输入组。多行内容有高度上限和内部滚动。
- DS `ShellPanelDock`：448/672 两档面板宽度，200ms 语义尺寸过渡。关闭时立即 inert/aria-hidden，几何过渡至零；内容保持挂载。没有文字缩放或定时卸载。
- DS `Drawer bodyLayout="panel"`：面板自身管理留白和滚动，消除普通表单抽屉的外围内边距；移动端标题位于顶端，输入区贴底。普通抽屉默认配方保留。
- FW `AuxiliaryHost`：选择停靠、抽屉、嵌入或独立页面，负责空间预算、持久检查器优先和焦点返回。会话与草稿不归视觉容器持有。
- FW `AiPanel`：会话记录、上下文、消息、确认、取消、产物、未知结果恢复和输入行为。

## 装配槽位

`headerLeadingActions` 放宽度/独立视图等宿主控制；内置新建与历史随后，`headerActions` 放关闭/返回。`execution` 提供确认模式与技能目录，模式位于助手名称后，技能入口位于输入区工具行。`headerStatus` 仍可放宿主的其他状态；不凭展示推断授权策略。语音和附件须由有实际实现的宿主接入。

`contextLabel` 与 `contextActions` 只表达一行当前讨论范围；不追加任务目标、页面和焦点三组重复描述。`composerTools` 只传入产品已实现的能力。发送按钮是带名称的上箭头，Enter 发送、Shift+Enter 换行，中文输入法确认不会发送。

## 连续性与安全行为

切换宽窄和停靠/抽屉/嵌入/独立容器时保留同一输入实例；跨路由由既有会话 journal 保存草稿。返回业务页可重新打开助手继续草稿。关闭面板不会取消任务。未取得权威回执不清空输入；未知结果不允许重复派发；现有确认、授权范围隔离与显式取消继续生效。

所有尺寸/色彩/动效均使用 DS 语义 token。减少动态效果时停靠与抽屉均停止位移动画。宽度偏好属于面板局部展示，不增加全局四项个人偏好。

本地示例：`/frame/overview` 右上角 AI 助手；独立视图 `/frame/assistant`。使用本地样本 BFF，不代表真实平台或生产 AI 服务验收。

## FW66–67 · 一体化底色与超级模式

`ShellPanelContext` 使用与对话面板相同的 card 底色，下边线透明，保留原高度和单行结构。`ShellAgentButton` 的开启、关闭、悬停均无背景底色，aria-pressed 与开关逻辑继续有效，键盘焦点环保留。两处均在 DS 修正。

独立助手改为画布型协作工作台：左侧“协作空间”，右侧保留原 `AiPanel`。由 `AuxiliaryHost.pageWorkspace` 接收宿主提供的画布标题、内容、窄屏切换文案；外观使用 DS `WorkbenchLayout variant="canvas"`。桌面对话列支持448/672，画布使用剩余宽度；窄屏通过DS SegmentedControl在画布和对话之间切换，两边保持挂载并各自管理滚动。全高画布由外壳负责，移除focus配方的页面限宽留白。

AI `/react` 新增 `AiWorkspace`，与对话共用controller，投影当前任务、执行状态和成果引用。无任务时提供左上空态；有任务后显示进展与成果。宿主显式读取成果后通过 `artifactContent` 展示在画布，超级模式不再为此打开成果弹窗。产品可用自己的受信任React渲染器展示资料或表单；FW不推断成果格式、模型内容不作为HTML执行。

查看成果仍通过既有授权端口；异步返回核对当前scope/run及ready状态。切换会话或撤权后不继续展示旧成果。关闭超级模式返回业务页，不取消任务、不自动采用草稿或写业务对象。开发示例继续明确使用本地样本。

## FW68 · 确认模式、技能与画布尺寸

`AiExecutionControls` 包含受控 `value`、`disabledModes`、内置 `modeLocale`、宿主技能 `skills` 与 `onChange`。框架固定提供 `ask_always`（逐项确认）、`ask_high_risk`（风险确认）、`autonomous`（自主执行）的顺序、名称和规则。禁用项可见但不可选，服务端也须拒绝。旧 RC 的 `modes` 只兼容其可用性限制，忽略其文案和顺序。技能支持搜索、多选、清空，最多8项；不改写提示词、不自动发送。运行未结束或请求结果未确定时锁定设置，不能追改已提交任务。

`SubmitCommand.options` 为可选的 `AiExecutionOptions`。旧命令无该字段时保持原协议；新命令经严格解析、冻结后进入意图回执与恢复日志。`controller.beginSubmission(intent, options)` 锁定同一份设置，重试/对账不读取新的界面选择。不同设置复用同一意图会冲突。

服务端 `AiRuntimePorts.authorizeOptions(actor, command)` 必须明确许可带设置的请求；缺少回调或返回false即拒绝。执行前再次核验原始提交，`Execution.submission` 提供不可变的原请求给宿主执行器，包括后续确认与取消。取消仍受常规授权保护，但不因模式或技能被撤回而禁止用户取消。`needsAiConfirmation(mode, trustedRisk, mandatory)` 只是政策判定工具：风险分级、强制确认与执行权限由可信宿主决定，自主模式不增加权限。

开发样本提供行动拆解、资料总结、交付核对三种确定性本地输出；三模式均贯通本地BFF。`[review]` 仅为样本的高风险测试标记，不能用于真实产品风险分类。配置按当前验证范围保存在sessionStorage；不进入全局四项显示偏好。样本进程重启会失去内存会话，刷新重新引导，不把开发样本当生产持久化服务。

普通消息和用户主动附带的文件直接发送。问答、总结、分析、草稿及其他仅返回给用户的内容沿用正常对话交互，无需对消息或输出做业务风险分级。三种模式只在 AI 提出具体业务操作后参与确认。

1. AI 根据用户意图和上下文，从宿主提供的能力中识别并提出操作、对象和参数。操作或对象不明确时先在对话中澄清。
2. 产品定义操作目录、常规低风险与高风险规则，以及强制确认条件。哪些业务操作可执行，以及字段、对象状态和影响范围如何影响风险，由产品决定。
3. 服务端验证提议及权限，按产品规则得到可信风险后才调用 `needsAiConfirmation`。已识别但风险未定时按高风险处理，未注册或无权限的操作拒绝执行。需要确认时展示实际操作、对象和影响，执行前再次校验权限。

本地样本的 `[apply]` 与 `[review]` 分别模拟低风险和高风险业务操作。

画布使用DS `ShellPanelToolbar variant="workspace"`，固定56px；标题与正文共用桌面24px、移动16px内距，浅虚线分隔。页面全宽填满48px全局header以下区域。1868×893视口下，448px对话区对应1420px画布；672px对话区对应1196px画布。空态使用DS Empty的内容宽度，实测348px，不铺满画布或伪造一张大卡。两列分别滚动；窄屏切换画布/对话，保留同一输入与会话。

## FW69 · 同一header底色与紧凑空态

首页home与独立协作focus外壳使用同一个DS ambient背板、透明ShellHeader和stroke-subtle下边线。此前助手使用background实色灰底，分隔线颜色其实已一致；现在修正配方选择，不通过页面CSS覆盖header。普通业务页面继续使用其既有外壳配方。

workspace标题栏的浅虚线由DS在内容边距内绘制，两端各留24px，窄屏16px；不再使用横跨两端的border。线条不接收指针事件，不影响标题栏操作或滚动。

空态复用DS `EmptyState variant="inline"`：图标与标题/说明并排，内容宽度、无外框、默认title及小号说明，标题与说明间距采用XS。中文标题“等待协作任务”，说明“从右侧开始对话，在这里查看进展与成果。”；FW只传入图标与文案，尺寸和排版归DS配方。此配方适用于内容区内的简短引导，默认EmptyState居中配方保持兼容。

## FW70 · 窄屏常驻进展与产品候选绑定

外壳通过 `ShellRegionContext.inspectorDocked` 明确进展是独立停靠还是已回流到主区。桌面常驻检查器继续优先占用侧栏，AI使用主区page呈现。窄屏进展回流主区时，`AuxiliaryHost preserveInspector` 采用DS Stack与SegmentedControl提供“业务与进展 / 小影助手”切换；`primaryLabel`、`viewLabel`由宿主本地化。主区与对话都保持挂载，不因切换重建表单、controller或输入实例。业务区可以滚动查看原进展；隐藏对话通过hidden/inert退出交互和可访问性树。普通无检查器页面及独立画布配方保持原呈现政策。

DS `ShellPanelToolbar overflowLabel` 用实际内容尺寸判定次要操作是否容纳得下，窄列则放进Popover；名称与titleAside中的关键策略继续直显。`AiPanelLabels.moreActions` 可选本地化“更多操作”。原历史弹层可以从更多操作中打开；宽度、新建与关闭继续调用原回调。恢复足够空间后还原操作行。该机制不新增AI模式或权限，也不复制输入框。

vxtpl候选适配器新增 `authorizeOptions(request, actor, originalSubmission)`，转接AI server设置核验前再次取得当前已验证身份和范围。缺少该回调时旧请求仍可用、带设置请求拒绝；执行前撤权不派发，取消不受设置目录撤回单独阻断。真实技能目录、策略和模型/工具执行器仍由产品提供。两份候选源码保持一致：FW examples与产品scripts/framework-candidate；均未挂载到产品路由。

FW70 历史候选复验需要原报告对应的 Vxtpl 候选快照。报告的 HEAD 只是工作树基线，完整输入以当时的文件摘要为准。当前产品候选验收使用 [包发布流程](../50-deployment/10-package-release.md) 中的 RC 工作流。

FW70 历史复验顺序：先在指定DS候选下执行 `pnpm check`、`pnpm test`、`pnpm test:react`，再运行 `node scripts/s6/current-candidate.mjs`、显式设置 `VXTPL_CANDIDATE_ROOT` 后运行 `node scripts/s6/current-vxtpl.mjs`、最后运行 `node scripts/s6/current-packed-ui.mjs`。浏览器通过Playwright CLI执行 `scripts/s6/current-ai.js`。默认产物目录output/fw70，可用FW_CURRENT_OUTPUT另开目录。首个脚本核对当前运行源码与已构建stage摘要，拒绝旧stage；七包及消费运行时清洁安装，不使用源码别名或工作区链接。

FW源码仍声明DS17.0.0，而当前DS候选17.1.0。仅在隔离候选manifest中调整两个peer版本，原值/新值与tarball摘要均记录；不修改正式依赖、不使用该转换作为发布就绪证明。正式采用仍需版本策略、人审、真实平台和产品验收。

## FW71 · 文件输入、语音示意与标签依据

WORKSPACE/ADMIN是当前会话plane的只读展示，实际范围来自本端BFF bootstrap，客户与员工使用独立scope和端点；标签本身不参与授权。本地样本标识对应development-only BFF：只接受允许的loopback Host/Origin，样本cookie按身份/空间/端分区，production下返回404，未调用生产模型或工具。两类标签均有当前范围/数据来源代码支撑，但不是可切换权限的按钮。悬停说明明确这两个含义。

上传使用DS FileTrigger和ShellPanelRow。`AiPanel.attachments`由产品注入上传、移除端口、类型/大小上限及本地化文案。附件引用进入Draft及SubmitCommand，字段仅id/name/mediaType/bytes；无原文、文件系统路径、存储URL或凭证。未上传完成时禁止发送；支持仅附文件提交、移除、失败提示、切页和刷新恢复。会话journal在派发前保存原引用，未知结果查询同一请求，不自动重传；提交成功回执到达后清空附件草稿。消息历史保留文件元数据，文件仅引用且仍需后端授权读取。

server在提交及实际执行前要求authorizeAttachments明确许可，宿主核对当前归属、元数据与文件可用性。缺失时拒绝带附件请求。产品候选转接该接口并重新验证身份/范围；取消仍走普通权限，不因附件撤回单独禁止。生产上传、解析、内容审查、存储与生命周期归产品，框架不虚构平台上传接口。

本地展示BFF提供实际multipart上传和移除：TXT/Markdown/CSV/JSON，UTF-8文本，最多4个、单个256KB；接收流有大小上限，批次校验后一次存入内存。拒绝不支持的类型、无效JSON/二进制、篡改元数据、其他空间/其他端文件引用。已绑定提交的文件不能通过暂存移除入口删除；样本执行读取实际文本，在结果中回显最多每文件4000字符。该回显只证明文件内容被读取，不代表模型分析、PDF/图片解析或持久化。进程重启后样本文件丢失，生产需接入自己的存储。

DS `InputGroup appearance="composer"`把底部操作行留白改为上下对称；`InputGroupTextarea`通过Textarea plain外观移除内层shadow-raised并去内圆角，整个输入区只保留一层框。隐藏文件input失效时不再把整个输入组误设为pointer-events:none；仅真正的InputGroupInput disabled才影响输入框状态。上传、技能、语音示意、发送共用同一行中心对齐。

`voicePlaceholder`只显示麦克风图标、aria-disabled与“语音输入，规划中”说明，不访问getUserMedia，不录音、不转写、不请求权限。未来真实语音由宿主另接；本批按用户明确要求仅示意。
