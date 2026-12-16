# DS Base UI 与 App 配方收敛

> 本轮 Framework 系统规划与详细实施跟踪：[HTML 主入口](../30-design/framework-system-plan/index.html#overview) · [批次与进度](../30-design/framework-system-plan/index.html#tracking) · [决策记录](../30-design/framework-system-plan/index.html#records)。原 AF/PF 历史证据与主批次计数继续保留；本轮未执行统一检查。

日期：2026-12-06。用户授权全局迁移，不再逐子批次请求实施许可；发布与review门禁保留。

平台提案：framework-app-ai-authority/docs/30-design/product_260_product-framework.md 的2026-12-06补充。DS计划：vxture-design-controls/docs/085-base-ui-framework-migration.md。本分支codex/ds-framework-convergence叠加AF06实现；未改历史AF01来源pin，未接真实平台。

唯一owner：通用面板/行/选择视觉/身份/布局仍在DS。List/Detail/Form/Dashboard/Result页面配方从DS迁至App的/pages/react，只从公开DS入口组合；不能以整件复制ShellPanel当作迁移。固定账号/租户资源与导航配方在App，数据/鉴权/凭证由产品与BFF负责，双平面独立。

当前：已建立5个页面配方与/pages/react导出；本地Framework四包build通过，2项SSR测试覆盖五配方的顺序和可选槽。测试仍消费已安装DS17，不代表Base候选跨包验收；待DS候选完成后用实际打包候选在隔离消费者验证，禁止改正式依赖为file路径或冒称已发布新DS。

剩余：DS移出模板、Framework开发站增加展示、完整页面行为与视觉覆盖、Shell固定配方迁移、App/AI消费Base API、check/test/packed/浏览器与同SHA CI、人审和发布。按DS BM01–BM06六个子批次执行，当前6个均未正式收口；既有AF03/AF06/PF08/PF09四主批次不因此减少。

## 当前实现与验收（2026-12-06）

BM01–05主体实现已落入两仓工作树：Base UI、官方组合API、页面/工具/偏好/侧栏归属迁移，以及正式App/AI render消费。App正式Header已纳入AF03公开搜索/AI/滚动/品牌/G8接口，删除重复CSS；可配置语言目录、内容宽度统一DS。没有跨产品凭证或客户/员工授权合并。

DS本地UI709测试、策略迁移后DS363测试、type/lint/guardrails、生产Next均通过。Framework pnpm check与候选pnpm test258测试通过；React工具/偏好/侧栏13项已通过，新增ProductShell通用接线测试继续核验。七个真实tarball置于output/base-convergence，manifest仍正式DS17，候选通过隔离路径解析；这是未发布major的测试机制，不是产品file依赖。

AF01/AF03是历史来源证据，源码来源固定到994137e；原JSON pin不改。新增当前候选脚本负责本次构建/实际tarball/测试。此前来源守卫错误地要求后续产品源永远等于AF01字节，现改为核对对应历史Git对象，未删除负例。当前源码仍须候选构建与新测试验证，不能借历史通过。

首次跨仓React测试因两份React失败，候选夹具改为仅external React的构建后通过。首次Next tarball消费者图标编译工作集2.6GB、耗时异常，人工停止记失败；增加按需图标优化与240秒超时后重验。没有把被停止构建记为通过。

本轮尚未工程收口：最新Next打包消费者、浏览器三档/交互、最终SHA CI/PR仍需完成；不发布、不自审、不合并。既有AF03/AF06/PF08/PF09四主批次与平台真实环境/保护未闭项不因BM实现减少。


本地最终补充：Framework候选pnpm test258项与React14项均通过；实际七tarball的Next生产构建最终通过，浏览器桌面/390px下五配方可见、输入可编辑、无页面异常（仅favicon404）。Next首次两次图标/扫描根膨胀已停止，随后修正source(none)、显式扫描根、React peer解析与CJS预打包桥后通过。该预打包只在隔离验收夹具，不进入产品/库源码。DS主仓同时纳入origin/main握手图标17.1发布，原正式FW依赖仍DS17，不篡改历史审计版本。


## 同提交CI续验

31d6d04的候选CI 47664835581已通过，包含完整源测试、React测试、七tarball与Next生产消费。DS b1f052a的CI 47664683347的quality-gate和preview-build通过，Sonar仍有阻断；DS已续修为7acfbe43f80289af0113a5d9d90bff22a5ef2796，本分支同步精确pin并重新执行候选CI。未将上一次绿灯当本次最终head通过。

DS本机内核非分页池约24GB，仅保留串行专项，指标卡15回归/类型/lint已通过，资源不足下停止的全量测试不计通过。本批最终工程状态以新同SHA CI及下载产物核验为准；既有四主批次及人审发布仍开放。


## BM01-06 工程验收完成

当前运行候选DS32515543713e5fe357833ce0ec97b332d36881f9 / Framework6d3495d。DS CI47667850834全过（含Sonar、UI711、DS363、13守卫变异、controls18/foundations36+2反例/Shell27/组合54）；Framework CI47667935487全过（258源测试、14 React、四包类型、七tarball和Next生产）。已下载两仓报告及截图，并逐一核对七tarball SHA256，见output/base-convergence/ci-47667935487/download-verification.json。Vitest4.1.12补丁修复测试工具链两中危，当前pnpm audit零已知漏洞。

DS preview运行同提交CI生产产物，仍在3060，/type、/atom、/pattern、/controls和首页HTTP200。因本机非分页内核池超25GB，本机最终Next编译停止不计通过，最终多窗口/54组合浏览器证据使用同SHA CI；未额外启动本机浏览器。早期真实tarball消费者桌面/390px浏览器已验证，最终本批无产品实时接入或发布验证。

本轮BM剩余工程执行0批，转独立人审；最终纯文档提交仍需同head CI核验。PR20对应DS PR165与平台归属PR771，三者均不自动合并发布。现有AF03/AF06/PF08/PF09仍4主批次，产品迁移/真实授权/发布保护/Figma同步等原有未闭项继续开放；正式DS依赖仍17.0.0，待review和major发布后另行更新并跑完整产品套件。前文尚待验收的描述为实施阶段历史，以本节证据为准。


### 整仓安全续修补充

前述Framework audit零不等于DS整仓audit零。DS扩大审计发现旧preview/工具依赖58公告，包含Windows Next RCE，已停3060；BM06重新开放安全续修，DS固定Next15.5.29等修补依赖，临时只读CI生成锁后移除临时任务，恢复正常frozen/完整audit门禁。c37507b本地锁检查及整仓audit已零，仍待最终全量CI；本Framework pin同步该SHA并重跑候选验证。不得借旧退出文字声称安全续修与预览已经验收。


### 当前最终状态（覆盖前述退出结论）

安全续修DS c37507b / Framework10d93dd；CI47669523780（含audit low、全量质量、生产预览浏览器、Sonar）与CI47669646306候选均通过，报告及七tarball SHA256已下载核验。DS整仓与Framework audit均零已知漏洞，不再借Framework零概括DS。

BM01–05通过；BM06仅剩本机预览恢复1项阻断，远端工程/54组合/安全检查已通过。Windows非分页池约25.7GB，可用内存不足0.1GB时已停3060；本机依赖Next尚15.5.23，须重启释放内核内存后按冻结补丁锁安装，再使用已下载的Next15.5.29 CI产物恢复127.0.0.1:3060并复验。不得将旧服务或先前HTTP200当作最终安全预览，不启动额外本地浏览器。详见DS085与preview-runtime-pending.json。

剩余本轮1子批次；AF03/AF06/PF08/PF09仍4主批次。PR20/DS165保留draft并标记实际阻断，等待独立人工review和正式major发布，不自审/合并/发布。最终文档headCI仍需核验；此处不把实现完成等同本机验收完成。


## 当前状态入口（2026-12-08）

前述非分页池/预览阻断为历史，已通过重启后的同CI静态产物3060恢复与资源检查关闭。最新已验收DR01/SR01为DS b8606ac CI48032021438与Framework a3714c2 CI48032113538，七tarball摘要已验。RC01定稿审计现行清单位于DS088，最新候选0113770正在新增WCAG/完整回归；不借旧CI替新代码，不改变四主批次与人工发布门禁。FilterPanel没有Framework源码消费，删除后草稿筛选由产品需要时基于Drawer组合，不新增无需求封装。最终同SHA证据由PR20/165的RC01记录绑定。

## FC01 Framework展示站与DS配方一致性（2026-12-09）

用户要求启动Framework检查全部功能，随后指出Header与弹层不是DS默认配方。发现旧展示脚本绑定DS17与已删除agent素材；ProductShell自行组装Launcher、范围面板，并重写Header背景/高度、品牌字号和导航字号。原base-convergence CI仅检查/components生产消费者，未覆盖完整展示站。

修正：候选展示按真实七tarball建立独立目录，明确DS源码/类型/样式与runtime依赖来源，每次候选包用独立Next缓存；正式registry依赖不变。素材统一agentAvatarSrc。ProductShell消费ShellHeader、ShellHeaderActions、ShellHeaderDivider、ShellLauncher、ShellResourceMenu和默认Button导航，移除视觉与尺寸覆盖。scope允许宿主logoSrc，资源unknown等状态仍由Framework ResourcePanel控制，不伪造百分比。DS仅修resources为空时不输出空资源段，候选pin 82ef943。展示站接AppPreferencesProvider，展示英中语言、持久化主题/密度/字号；AI入口连本地样本。

验收包括pnpm check、264源测试、16React用例、完整展示站22组原功能验收；新增Header四视口48px与无重叠、租户320px/16px/14px/48px、标准Launcher、搜索跳转、偏好刷新、18+13全部门禁、五页面模板、AI入口及移动导航。保留CSS包导出路径错误、旧Next缓存混包、旧dialog选择器、测试等待/语义选择器等首轮失败；最终以同SHA CI与本地报告为准。完整候选展示站生产构建与浏览器检查已加入base-convergence job，不再把/components构建当全站验收。无新尺寸例外；未连接真实平台/模型/产品凭证，未发包或升级正式registry。

本子批次正在验收；AF03/AF06/PF08/PF09仍共4主批次。人审/正式发布/产品采用、真实平台与Figma等既有义务未关闭。

## PC01 正式应用面板文案（2026-12-09）

用户指出租户和用户弹层仍有接入说明与平台诊断。ResourcePanel不再隐式将source/observedAt拼入描述，新增宿主descriptions/icons映射，协议字段留在DTO、不自动泄露到用户文案；默认不显示说明，显式提供工作区共享额度/共享存储/成员配额等业务描述。未知态与不限额保持原受控数值语义。ProductShell账户链接透传DS icon。展示站两个面板提供业务资源描述、租户信息/个人中心入口、手机号、认证状态和当前组织；新会话默认中文，保存偏好继续优先。对应资料路由展示本地资料样本，不接真实认证/平台接口。移除重复工作空间信息行与账号接入说明。

测试增加资源描述不输出协议来源反例，浏览器面板断言不包含platform/accounts/观测诊断或接入说明，并核对用户手机号/认证信息。最终同SHA CI/资料路由与本地预览待验，未新增尺寸例外，未正式发布。AF03/AF06/PF08/PF09四主批次保持开放。

## PA01 按DS完整默认面板组装（2026-12-09）

用户指出PC01只改文案未遵循完整设计。对照DS产品版：资源区两条ShellPanelMeterRow，操作组应用中心/租户信息/切换租户；用户面板包含账户徽章图组和同一ShellScopePanel二级切换。Framework直接传入DS ShellResourcePanelProps槽，不再清空resources后用普通信息行替代；kind使用Badge，尺寸间距继承DS。用户extras使用ShellPanelSlots，两处切换共享同一数据与状态。额度与进度是明确本地样本，非真实平台数据。浏览器核对两条进度、三个操作、五张徽章及两处切换入口。此前PC01完成不等于DS完整结构落实，此项替代其结构结论。无尺寸例外、无发布，AF03/AF06/PF08/PF09仍4。


## BA01 徽章整行（2026-12-09）

同步 DS 5474806：账户徽章移除前导 icon 与占位，完整一行按共用条目左右留白分布。Framework 直接消费修正后的默认组件，删除 leadIcon 参数；无额外样式或尺寸覆盖。沿用未发布候选验证，AF03/AF06/PF08/PF09 四主批次不变。


## HR01 Header 视觉修正（等待用户确认）

按用户要求进入连续效果修正：不运行测试、浏览器验收、适配或 CI，确认后统一检查。本批下沉 DS：Launcher 图形24px、品牌图形32px满铺、品牌子说明去贴片、用户入口32px且头像满铺、共享工具 hover 使用品牌浅色。范围菜单触发器为系统图标，弹层主体仍显示租户 logo；Framework 展示文案改为模板脚手架。4117 使用明确标记的本地源码叠加预览，不冒充此前七包 CI 产物。无工程验收结论；四个主批次不变。
