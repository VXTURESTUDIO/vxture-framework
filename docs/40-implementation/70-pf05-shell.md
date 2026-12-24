# PF05 双平面外壳

2026-12-01。叠加PF04 PR #7，新增可直接消费的`/shell`纯配置入口、`/shell/react`客户端组合及`/styles/shell.css`布局样式。双包保持private/0.0.0/planned，不修改vxtpl、Karda或其他产品工作树。

## 组件归属

DS17拥有Button/Icon/Input、ScopeButton、ShellPanelContent/Header/Section/Row、ShellUserMenu/PreferencePanel、SidebarFrame/Nav、LegalFooter的原生规格、字体、分隔和交互。框架只组织九组Header、目录、搜索协调、产品区域、页框架与底部指示器；不替产品授权，不创建第二套用户/租户/导航面板。

`ProductShell`需要放在DS ThemeProvider内。产品提供productCode、固定plane、严格展示SessionSnapshot、品牌/档位、scope资料、同plane目录、当前路由、跳转/按钮/账号回调、AI素材、正文和可选侧栏。框架不fetch真实用户、租户或运营资源；PF03/04的BFF提供展示数据，产品负责组装，不把server context整体送浏览器。

账号回调由产品转到本plane的切换账号或POST退出。客户AI只能指向客户目录，员工AI只允许operations目录；未配置仍保留G7的禁用入口，不跳客户对话。产品按钮是id/labelKey/functionKey配置，不是任意React内容，登录不能放入G8。目录中的跨plane、重复ID、不安全URL、门禁/认证目的地均拒绝；账号/法律外链单独允许HTTPS，拒绝脚本协议与带凭证URL。

## Header和页面

- G1 Launcher外32/内24，公开iconClassName指定DS图标刻度；面板使用DS原生ShellPanel语法，框架仅加浅渐变背景。
- G2 使用 DS 品牌组件和档位简写（FREE/STARTER/PRO/BIZ/ENT，未知显示破折号，员工显示 ADMIN）。DS 18.0.3 在应用和公共 Header 共用字号 `2xl` 与字重 `bold`，默认值为 24px／700。品牌链接无下划线。
- G3固定分隔；G4按钮公司简称与工作区有主副字体/颜色，面板全称；员工G4是产品/环境，不冒充租户。数据缺失保留结构与pending/unknown，不能自动隐藏。
- G5菜单两侧padding24、gap24、DS label token加粗。中宽/窄屏折为菜单图标，全部目的地仍可达。
- G6默认icon；点击后Header内展开DS Input，G5折图标。Escape回触发器，点菜单先关闭搜索；异步请求scope/generation隔离、清理取消，IME Enter不误提交。
- G7 AI GIF32、减少动画PNG32；G8固定按钮组gap4，可换功能但不可换组语义；G9 DS用户面板/avatar32与退出入口。组间16、普通组内8。
- 模式基于61号契约，standard/focused/editor/editor-search只是示例，允许产品新增合法模式。G4–G7显隐独立于数据。单个长组件只能替换显式隐藏的连续范围，支持collapse/horizontal-scroll/compact-variant；compact需要产品提供紧凑表示。原组件保持挂载，dirty状态产品持有，搜索隐藏后恢复。
- 窄屏Header仍维持目标尺寸和组间距，优先折菜单，剩余身份/操作可在Header单行横向滚动中访问；不会使整个页面横向溢出。侧栏原样组合DS标准导航，产品传路由数据和收放状态。
- 正文独立滚动，DS sidebar安全区默认80px（密度偏好仍遵循DS token）。Footer消费DS LegalFooter。箭头与已到页底标记固定浏览器底部；两侧是真正短线，短页面不渲染半空标记。

外壳自定义CSS仅负责上述布局和用户已确认的品牌/菜单角色；不覆盖面板、输入、按钮或侧栏内部。`check-design` 检查字体 token、DS 组合和六个负向源码样本。浏览器分别注入六种错误样式，覆盖 Launcher 外框和图标、组间距、标题下划线、品牌字号与字重。

## 偏好

DS useTheme管理主题/密度/字号，框架不重造控制或按密度擅自缩放图标。语言、内容宽度由框架持有，持久键包含productCode/plane，客户与员工不混用。语言标记/语言面板使用DS元数据；中文偏好标签由调用组合提供。localStorage不可用时当前标签页仍可使用，不保存身份或令牌。

`onPreferencesChange({locale,contentWidth})`向产品通知初始/恢复/用户更新偏好，产品据此翻译自己的目录、范围数据、正文与法律链接，不让框架硬编码产品词汇。回调不携带身份或授权。

## 验证

源测试134项（含7项Header模式/目录检查）通过。真正验收来自独立tarball消费者的Next生产构建和Chromium：24组（双平面×四模式×三个窗口）、27组字号/密度/窗口、长品牌/空资料、Launcher交互尺寸、搜索键盘/IME/菜单冲突、dirty区与紧凑编辑恢复、DS面板/侧栏排版对照、账号操作、80px安全区、短页面/固定底部标记、GIF/PNG、深色，以及5个错误样式注入。

报告绑定源码input/build、24小时时效和截图SHA256，另有6项证据篡改拒绝。CI保留全部PF03/04、Next/browser边界和186项DS门禁回归。源码import不是验收，不删断言、不跳浏览器，最终结果必须看PR最新精确head。HTML作为真实浏览器产物归档，不能单用离线稿冒充运行效果。

本机一次packed消费者安装达到240秒超时，未计通过；后续本机纯打包消费者成功，但本地完整shell专项以实际执行情况另记。远端干净环境已执行第一轮专项；新增守卫/交互后须完整重验，不拼接旧报告。

## Figma与范围

[PF05模式板](https://www.figma.com/design/2dlR42seWXdkTOrbqOJqNj?node-id=168-7289)包含客户/员工×四个桌面Header模式，保留原有DS组件实例。先从已有共享Header核对组件，再以运行HTML捕获作视觉参照，复用捕获AI素材并移除临时raw capture。快照见84号JSON。

Figma这次沉淀的是桌面模式结构参考；响应式、偏好、面板和异步交互的验收来自浏览器，不宣称Figma桌面板自身验证了这些运行时行为。现有共享母版与产品页面未被批量替换。产品正式安装/迁移属于PF08，真实平台身份和资源连接未由展示fixture证明。
