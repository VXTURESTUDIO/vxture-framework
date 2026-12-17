# AF04：以 yucer 为参考的 AI 框架设计

用户已批准 AF04，明确 AF03 的 DS 发布暂缓。本批使用已发布 DS17；不发布 DS、不把候选源码作为正式依赖，也不修改 yucer 或 vxtpl 产品工作树。

## 参考核对

本地 yucer 检出 `80f5114` 落后线上，不能用旧 `CopilotChat`/`AgentPanel` 推断当前面板。已只读获取远端main `67404d5c0eee29f20cb9926c26b6c8cc20345f8b` 的13个关键文件，经Git blob SHA1及SHA256核对。来源目录为output/af04/yucer-snapshot，正式机器索引见99-af04-yucer-sources.json。未提交原产品内容或用户历史。

浏览器实际读取线上首页右侧小聿面板、更多菜单、整页协作空间与全部任务弹层；未发送消息、调用模型、上传材料、修改确认模式或业务数据，最后恢复首页与收起状态。观察仅证明所见视图，不是线上安全或接口验收。

## 借鉴与修正

| 来源 | 判断 | AI框架处理 |
| --- | --- | --- |
| XiaoyuConversation/XiaoyuSurface | 同一对话内容在侧栏和整页使用，历史/焦点/输入工具有稳定位置 | 保留单一内容组件；展示方式交给App通用宿主 |
| collaboration-frame | 对话与协作成果并列，移动端切换；业务页保持挂载 | App持有可用空间与主内容；产品决定成果板，不把销售工作台塞进AI包 |
| XiaoyuConversationSessions | 模块会话、显式任务链接、前台导航保护与授权重验已存在 | 保留同scope/代际隔离思想；框架不绑定模块名、路由、workspace字段和浏览器存储 |
| 线上全部任务＋ConversationHistory | 长原始goal直接作标题；历史可阅读性和查找不足（已观察） | 使用独立Conversation.title、搜索、两行截断和产品受控分页；不硬编码取前1000字作正式标题 |
| XiaoyuInputTools.work/catalog | 材料上传/技能请求持有旧client及闭包，无请求取消或代际核对；搜索晚到可覆盖新结果（源码风险，未在线触发写入） | 仅提供composerTools扩展槽；异步材料/语音/技能须由产品适配器绑定scope/conversation/请求代次，切换丢弃晚到响应 |
| provider.visibleState | 授权重验隐藏旧bundle/input是主动隔离，不是丢草稿的已证实bug | 框架明确access状态；撤权/换身份清空可见内容，历史恢复需要产品授权 |
| continueAfterFailure | yucer按自己服务端幂等记录显式重放同一request，不等于通用安全保证 | 沿AF02：未知结果阻断写；只请求对账，框架不自动重发或选择新intent |
| 确认模式/会前准备/私有记忆/销售知识/业务表单 | 产品策略和业务能力，不能因面板成熟而下沉DS | 产品注入工具、渲染与回调；框架展示确认而不授予权限或执行工具 |
| 旧CopilotChat/AssistantSection | 本地旧实现有void promise/transition等待审问题，但不是当前主路径 | 不列为当前线上缺陷、不抽取旧实现；新控制器使用同步状态锁和明确收据 |

## 边界

| 层 | 持有 |
| --- | --- |
| DS | Button/Input/Textarea/Popover/Dialog/Card/状态徽标/身份图形；token、焦点和控件状态 |
| App | AuxiliaryHost通用区域、dock/drawer/page呈现、主内容保持、关闭与焦点恢复；不import AI |
| AI frontend | Conversation/Run/Draft投影、受控历史、消息与运行反馈、确认/产物、输入与显式命令；不import App |
| AI server（AF05） | 运行/事件/取消/恢复通用机制；无React/DS；本批不实现服务端 |
| 产品 | 身份与授权后的scope、路由/上下文标签、策略、模型/工具/材料端口、存储、业务事务及对账 |

四包独立更新，双平面scope不互通；产品持有独立凭证，不把授权藏在UI props里。示例显式标Sample，不连接线上平台。DS发布暂缓不阻止本批使用现有正式组件。

## 一个内容内核

1. 顶栏：姓名/状态，默认32px动作，新对话/历史；呈现切换与关闭由App宿主注入。
2. 讨论焦点：产品提供已翻译的范围说明与显式选择；焦点不代替授权scope。
3. 消息区：安全纯文本默认渲染；产品可用可信React renderer呈现Markdown/引用。禁止模型HTML、动态脚本或把模型URL作产物下载授权。
4. 运行与确认：模型完成不等于运行成功；未知、断连、取消请求/受理/终态分别显示；确认绑定版本、原intent和expiry。
5. 产物：标题、状态、opaque reference；点击通知产品，产品重验后解析，不在浏览器携带临时秘密。
6. 输入：DS Textarea＋同default尺寸按钮；Enter发送、Shift+Enter换行、IME不发送。草稿在明确committed收据前保留；异步dispatch resolve不算成功。
7. 工具：附件/语音/技能均为产品扩展。无适配器则不虚构可用按钮，也不因打开面板自动上传、创建任务或花费额度。

## 控制器与宿主

AI纯/controller提供可订阅内存状态与显式命令租约；相同scope下模式切换复用同一实例。提交同步锁、请求代次和scope校验阻止双击及晚到写回；历史请求独立序号防止乱序覆盖。产品必须先提交/对账收据再安装run，不能用dispatch完成清空草稿。脏草稿切任务先阻断并提示，由产品显式保存或丢弃；不静默带到新任务。

关闭面板只改变布局，不取消任务。drawer使用DS Dialog的模态/键盘/焦点，不自造遮罩或trap；dock/page不赋予模态语义。主页面保持挂载，page模式仅隐藏并inert；跨呈现允许视图重挂载但控制器和草稿不重建，滚动跟随在当前视图内按用户意图处理。

AF03 O07辅助宿主在本批补充通用入口，不修改已锁定外壳审计来源、不关闭整个AF03。窄屏dock占可用区域，主内容隐藏保留；drawer使用现有DS Dialog标准几何，本批不借未发布Dock surface实现侧滑视觉。

## 退出依据与限制

本批必须完成：源码/实际tarball控制器正反例、纯入口不拉React/DS、UI严格类型、真实Chromium三呈现/三窗口/三密度/三字号、主内容与草稿恢复/IME/双击/未知/过期确认/撤权/不可信文本、坏样式注入和证据篡改；现有AF02纯契约与全PF回归不能删除。Figma使用原生DS实例与变量，HTML样本与实际源码一致。

本批不承诺模型接入、工具执行、语音/上传产品适配、丰富Markdown内置、跨会话持久化或正式包发布。这些能力分别由AF05/AF06和产品安全策略提供；不能将扩展槽称为已实现其后端功能。
