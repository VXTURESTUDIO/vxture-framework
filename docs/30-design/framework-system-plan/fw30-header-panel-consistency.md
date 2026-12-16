# HC01 · 产品 Header 面板一致性

日期：2026-12-13。用户指出首页「当前范围」仅剩一段身份摘要，与其他产品页的完整资源面板不同。本批修复产品宿主装配，并补充 Framework 公共装配入口。具体代码尚未提交，无本批 SHA / CI；本地验证独立于原 D 阶段和 HR01 历史证据。

## 根因与修复

首页及 `/frame/*` 使用 `frame.tsx` 的精简 scope/account/catalog，旧 `/shell`、`/resources`、`/writes` 使用 `showcase.tsx` 中的另一套完整配置。二者虽然都调用 ProductShell，但产品配置逐页复制，资源、租户切换、账号徽章和个人中心入口发生丢失与漂移。问题来自宿主装配，DS 面板组件本身没有缺失；本批不新写面板布局、不增加 DS 视觉覆盖。

| 归属 | 当前机制 |
| --- | --- |
| Framework `/shell/react` | `ProductShellConfigurationProvider` 持有产品会话级配置；`ProductShellPage` 只接受 activePath、mode、sidebar、region、regionCompact、onAction 和 children。scope、account、catalog、launcherGroups 等由共享配置提供，页面不能用同名 props 覆盖 |
| 产品宿主 | 内部 `ShowcaseProductShell` 为产品 Header 配置唯一来源：首页、业务页、运营页、旧展示页及资料页均消费同一宿主。产品只为客户平面与员工运营平面提供各自合法的数据和动作，不跨认证域拼接 |
| DS | 继续使用 ShellResourceMenu、ShellScopePanel、ShellPanelSlots、ShellUserMenu、ShellLauncher、ShellLocaleSwitcher、ShellSearchBox 原有组件，尺寸、位置、图标、字体和交互无私有替代 |
| 状态 | `ShowcaseShellStateProvider` 在内部展示根布局持有工作空间选择；刷新时从本地样本存储恢复；各路由用同一 workspaceKey 与 snapshot。两套展示偏好统一为 `frame:display` 命名空间 |
| 认证 | ProductShell 按已验证 snapshot 的 authenticated 状态挂载范围/账号面板；匿名、加载或不可用时移除这些私人面板并给出登录入口，防止宿主暂存旧展示资料仍被渲染。公共入口/门禁继续使用公共页配方 |

已登录客户面板恢复完整组织标识、AI 点数和存储额度/用量说明、应用中心、租户信息、二级租户/工作区切换；账号面板恢复姓名、手机号、认证标识、当前范围、徽章、个人中心、统一偏好和账号动作。运营平面共享对应员工配置，包含权限管理/平台接入；不加入客户租户管理能力。

### 产品采用方式

在产品宿主建立一次配置边界，身份、数据、链接与回调由可信产品会话派生。路由页面仅消费该边界：

```tsx
<ProductShellConfigurationProvider configuration={productSessionShell}>
  <ProductShellPage activePath={route} mode={standardMode} onAction={handleAction}>
    {pageContent}
  </ProductShellPage>
</ProductShellConfigurationProvider>
```

低层 ProductShell 继续保留给宿主整合与兼容，不要求每个页面自行传一次 scope/account。页面变化只改变正文、侧栏、当前路由标记；编辑模式样例仍可显式测试已批准的 Header 模式，面板数据不跟模式另配一套。展示的资源数量、联系方式和徽章全部为本地样本，不代表平台接口、产品认证或真实授权。

## 实际验证与范围

| 检查 | 本批证据 |
| --- | --- |
| FW 四包严格构建 | 通过；`output/base-convergence/stage.json`，本轮候选基于源码构建 |
| pnpm check / pnpm test | 仓库检查与284项源码测试通过；`output/home-restoration/header-source-tests.txt` |
| React | 33项通过，新增两项验证路由/侧栏变化仍保留同一面板，以及已打开账号面板在退出后卸载；`header-react-tests.txt` |
| 内部展示源码类型 | 通过；`header-consistency-types-final.txt`。沿用已记录的独立检查设置，跳过 Next 自带第三方声明，四包 strict 设置没有修改 |
| 实际 tarball | 七包消费 smoke 通过，并核验新公开导出 ProductShellConfigurationProvider / ProductShellPage；`packed-consumer.json`。外部依赖链接、宿主 React 统一，不能冒称全新 registry 安装 |
| 用户路由实测 | 首页、全部工作、空间设置、旧人员写操作页：范围、账号、Launcher、语言、搜索五种面板的文案、宽高、顶端位置、字号、图形数量一致；`header-browser-customer.json` |
| 运营路由实测 | 运营概览、平台接入、旧资源页使用同一员工配置；比较范围/账号/Launcher/语言/搜索。徽章图片加载完成后采集，避免把图片占位动画当结构差异；`header-browser-operations-final.json` |
| 状态与交互 | 实测首页二级切换到个人工作区后，进入业务页及旧人员页保持相同选择；运营退出进入匿名公共页后无范围和账号菜单；截图与日志在 output/playwright/header-* 与 output/home-restoration/header-* |

首轮失败均保留：独立类型检查未加载 Next 图片声明导致 SVG 模块无法解析，加入现有 next-env 声明后通过；扩大到旧展示页后发现其独立 GatePage 缺 copyright/legalLinks，已补齐；浏览器首轮语言按钮同时匹配工具栏与未退出动画的账号偏好按钮，改为限定 Header 并等弹层退出；运营徽章首次采样尚未载入，改为图片就绪后比较。开发热更新间存在组件 ID hydration 日志，最终稳定完整导航控制台0错误，具体见 header-console-final.txt，不用旧日志冒称新错误已验。最初预览连接拒绝后恢复请求正常，额外启动尝试遇 EADDRINUSE 后退出，保留正在运行的 4117 服务。

## 交付状态

HC01 实现与本地验证完成，待用户视觉确认。Framework 工作树基线 HEAD `775b0d789e5313c6110df37f649527416a4fef20` 上继续保留原有授权变更；本批无新提交 SHA、无新增 CI，不借旧 CI 为当前源码背书。DS 本批没有源码视觉改动。

正式产品采用、审阅与发布仍分别记账，AF03 / AF06 / PF08 / PF09 仍4个主批次。本次不修改生产 vxtpl/yucer，不持有平台密钥，也不将本地样本页当真实登录验收。
