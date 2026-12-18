# 开发者统一展示站

> 新一轮统一视觉与交互入口：[Framework 展示系统](http://127.0.0.1:4117/framework-showcase.html)。该入口分类挂载既有组件并标明待实现模块；旧开发者站不是最终产品运营信息架构。任务状态见 [HTML 主台账](../30-design/framework-system-plan/index.html#tracking)。

2026-12-11 HR01：[用户工作台](http://127.0.0.1:4117/frame/overview)已替换为 WorkspaceHomePage，包含问候、背景插画与最近工作任务卡；[全部工作](http://127.0.0.1:4117/frame/work)支持搜索、详情与返回。六条数据仅供内部展示；产品不发布该内部包。窄屏按受控 sidebar collapsed 入口折叠导航。[来源、归属与验证](../30-design/framework-system-plan/fw29-workspace-home-restoration.md)。

本地入口：http://127.0.0.1:4117/。启动`pnpm dev:showcase`；生产构建`pnpm build:showcase`后`pnpm start:showcase`。服务仅监听127.0.0.1。源码位于examples/developer-site，不进入两个库的tarball，不另建容器或中心服务。

## 导览

| 页面 | 可操作效果 | 来源 |
| --- | --- | --- |
| /overview | 六模块入口与双平面切换 | DS Card/Button，ProductShell |
| /shell | 四种Header模式、连续长组件、草稿保留、Launcher/范围/用户面板 | 实际ProductShell与DS导航/面板 |
| /gates | 18客户/13员工状态，中英文、400px完整门禁页与阻断恢复层 | 实际GateCard/Page/Recovery |
| /resources | ready/unknown/loading/unavailable/unsupported、不限额、显式费用翻页 | 实际ResourcePanel/HistoryPanel与DS行 |
| /writes | grant/revoke/transfer，成功/403/412/结果未知、请求与事件 | 实际createStaffMutationClient，本地样本transport |
| /integration | DS/框架/产品边界、接口入口和真实接入义务 | DS表格与说明 |

员工页面可直接使用`/operations/overview`等对应路径。页面支持直达、刷新和浏览器后退。Header没有登录按钮；账号退出在展示站内打开门禁样本，不请求真实认证。所有门禁链接被产品配置覆盖为本展示站地址。窄屏使用DS导航折叠能力，不覆盖DS内部排版。

上方控制区切换双平面和Header模式。账号面板的DS偏好可以实际操作；文字和密度由DS控制。资源读数和费用是展示样本，不是平台观测；真实接口的source标签展示的是契约来源，站内始终标注“本地样本 · 非真实平台”。费用示例属于员工平面契约，不虚构客户通用历史API。

写操作全部在浏览器内模拟，不挂载真实写入路由、不使用凭证。协调器仍执行显式意图、版本/幂等键、双击busy与未知结果不自动重试。样本不执行生产Owner/MFA/权限审计；生产仍须通过server端口验证。场景变化重置展示状态，不能用样本事件证明生产事务成功。

## 可执行验收

`pnpm test:showcase`先构建框架，再运行Next生产构建和真实Chromium。覆盖12个双平面直达页面、四类写结果/不自动重试、Header草稿、真实DS面板、门禁状态数/完整页/恢复层、资源未知/费用分页，以及1440/853/390响应式。检查DS标题token、无Unicode转义误显示、无页面横向溢出和无外部请求，并注入坏字体尺寸验证检查器会拒绝。

检查结果为output/showcase/report.json及三尺寸截图，含inputDigest/buildDigest与截图SHA256。展示源码和检查脚本进入输入摘要，过期报告不能借用。既有PF02–PF07的packed、接口与设计验收继续独立执行；展示站使用本仓构建输出，不冒充独立tarball消费者或实际vxtpl产品迁移。

Figma仍使用前批门禁/外壳/资源组件参考。本次是面向开发者的文档与交互站，没有新增DS组件、产品业务页面或正式设计系统发布。


2026-12-13 HC01：所有真实产品展示页的 Header 改为内部 ShowcaseProductShell 共享宿主，产品级数据来自统一配置，页面仅传 mode、activePath、sidebar、region 和正文。首页、/frame 各业务/运营路由、旧 /shell /resources /writes 及资料页共享对应平面的一套面板。App Framework 新增 ProductShellConfigurationProvider / ProductShellPage，避免逐页组装 scope/account/launcher。匿名公共入口仍使用公共页配方；认证态变化移除旧身份面板。具体记录见 [HC01](../30-design/framework-system-plan/fw30-header-panel-consistency.md)。
