# HR01 · 工作空间首页恢复

## 2026-12-13 · 浮动导航固定首页条目

按用户要求，产品首页现在固定在浮动导航顶部，位于端/分类/搜索控件之前，直达`/frame/overview`。目录生成器给既有首页条目标记pinned，导航复用该条目并从普通分组移除，因此用户端、运营端及所有筛选条件下均可见且只出现一次。点击后面板仍保持展开，首页无侧栏；导航继续为独立浮层，不占正文宽度。实际从运营页、门禁分类和无匹配搜索跳转通过，证据`output/content-regions/home-nav-browser.txt`与`output/playwright/home-navigator-pinned.png`。本次pnpm check与284项源码测试通过；生成脚本与实际导航文件一致，只有一个首页目录条目。面板开/关正文实测均1440px，记录home-nav-geometry.txt。本次内部导航修订本地待办0，未提交/无新增CI，不改变原4主批次或发布状态。

2026-12-11。用户要求将 vxtpl 原有首页和最近工作任务卡恢复为 Framework 通用能力，以 yucer 当前首页作为结构参考。HR01 源码与本地工程验证完成，待用户视觉确认；这批新增内容不引用 D 阶段旧 CI 作为验证，也不关闭原四个主批次。

## 2026-12-12 · 首页独立呈现修正

用户明确：首页是独立页面，不需要侧栏导航。`/frame/overview` 不向 ProductShell 传入 sidebar，侧栏及折叠按钮不挂载；保留全局 Header / Launcher、首页内容和任务续办链接。全部工作及其他功能页面仍按其自身页面结构呈现。通过既有受控插槽完成，不用 CSS 隐藏导航，也不另写一套页面外壳。此次为内部展示宿主装配调整，未改变 DS/FW 公共组件和产品线上页面。

## 2026-12-12 · 内容区参照 Ruyin Work（历史紧凑版，已由下方修正替代）

仅参考用户提供的 ruyin.work 内容区截图，不调整 Header。首页采用 DS ViewLayout 的 ambient 表面、HeroBanner compact 配方：紧凑问候与右对齐日期、Heading xl 默认 24px 标题、弱化的小幅几何插画、下方最近工作卡片。日期与时段问候在浏览器按 Asia/Shanghai 每分钟刷新，SSR 首帧使用稳定占位，避免时间导致 hydration 差异。产品仍传入自己的标题、说明、任务数据及行动链接。

保留最近工作与真实续办结构，产品首页不加入平台应用目录业务。独立首页不传 sidebar，因此导航和折叠按钮均不挂载；其他业务页继续按既有结构展示。共享视觉写入 DS 现有组件，Framework 继续只组合布局和产品数据。

本次复验：DS 隔离构建及5项组件检查、FW严格构建、284源测试、31 React、pnpm check、实际七包公开入口/SSR/样式检查均通过。内部展示源码类型检查通过（保留此前第三方 Next 声明跳过边界）；独立浏览器1868×893与390×844、浅色/深色、续办跳转通过，首页内容无导航，窄屏无文档横向溢出。热更新过程中一次组件ID hydration 提示已保留日志，最终完整导航控制台0错误。实际摘要 output/home-restoration/compact-verification.json；本次修正未提交，无新SHA/CI。

## 2026-12-12 · 恢复 vxtpl 的首页首屏比例（当前）

用户明确此前 Hero 过于紧凑，独立首页仍需大号字体、松散布局和清爽科技效果。重新实读 vxtpl 独立工作区 `edc96ba53d1c9e5fdd2ce347fde058f63e1f0c19` 的 `workspace-home.css` 与原套件 `source/styles/frames.css`：前者标题上限42px，原模板36–48px、18rem最小高度，右侧大幅背景图。

Framework WorkspaceHomePage 默认使用 DS HeroBanner feature 配方，标题为语义 Display default（默认48px/56px行高；跟随字号偏好），Hero 最小高320px，正文 Body large16px，内容间距24px，纵向留白48px。右侧原几何插画恢复最大480px，背景为柔和径向渐变与低对比点阵，均属DS已有组件配方；不在产品层叠加私有样式。日期仍在右上角，无侧栏结构和Header配方保持。窄屏Display xs默认30px，文案自然换行，背景插画进一步弱化。该当前方案替代上方24px/194px紧凑首屏，compact保留供其他紧凑场景显式使用。

本次已复验：DS UI 隔离构建（含DTS）、FW四包严格构建、284项源码测试、31项React测试、pnpm check、七包公开消费/SSR/CSS检查通过。独立浏览器1868×893实测48px标题、320px Hero、480px插画、24px内部间距和16px说明；390×844为30px标题且无横向溢出，大字号偏好60px标题无溢出，浅色/深色已看，最终完整导航控制台0错误。首次热更新间的组件ID hydration 提示保留日志，完整导航后未复现。报告为 `output/home-restoration/feature-verification.json`，截图为 `output/playwright/home-feature-*.png`；本次仍为未提交修正，无新增SHA/CI，原4主批次不变。

## 2026-12-12 · 固定首页导航与统一表面（当前补充）

浮动开发导航新增「独立页面 → 产品首页」，固定指向 `/frame/overview`。用户业务外壳条目改指 `/frame/work`；其 routePrefixes 排除首页，避免活动项与人工反馈混记。分类筛选增加独立页面，旧应用外壳筛选在首页初次载入时迁移到独立页面；正常手动切换不受影响。当前共有11个独立目录入口。目录仍只列板块，不铺开板块内部页面；打开状态在导航后保留。

Header选用用户提出的方案二：DS ShellHeader background配方改为 `bg-background` + `border-stroke-subtle` + `shadow-none`，Framework ProductShell公开消费该配方。Header与页面共享主题背景，底部细线形成分隔；card表面保留原有独立用途，不用Framework私有CSS覆盖DS。

首页取消 ViewLayout ambient叠层；Hero取消独立渐变伪元素。整页统一使用DS background底色，保留右侧几何插画和低对比点阵，48px标题、320px首屏与工作卡不变。无需新增背景token或手写新布局。

本次DS UI隔离构建、FW四包strict、pnpm check、284源测试、31 React、DS两组58项检查及七包公开导出/SSR/CSS通过。独立浏览器核对：首页与业务外壳浮动切换、活动目录和面板持续展开、浅色/深色与390px无横向溢出；Header与页面计算背景相同，Hero独立底色伪元素为none。源码与截图证据在 `output/home-restoration/surface-verification.json`、`output/playwright/home-surface-*.png`。未提交、无新增SHA/CI，待视觉确认；原4主批次不变。

## 交付与归属

| 层 | 实现 | 职责 |
| --- | --- | --- |
| DS design-ui | HeroBanner / WorkspaceIllustration | 左文案与行动区、右背景插画、柔和科技背景、唯一 h1、语义字号与窄屏适配；支持产品插画槽 |
| DS design-ui | WorkCard / StageProgress | 类别、状态、标题、参与者、分段进度、更新时间、进入与操作菜单；不持有任务执行权限 |
| DS design-system | workspace.css / 自动生成的公共导出 | 共享样式与主题、密度、字号偏好、减少动态效果；样式随正式包目录打包 |
| App Framework | WorkspaceHomePage / RecentWorkGrid | 组合首页与同样式工作列表；最多显示六个最近记录；保留 summary / children 扩展槽 |
| App Framework contracts | RecentWorkItem / RecentWorkCollection | 产品提供已授权的工作记录及链接；加载、匿名、无权、不可用、空记录明确区分 |
| App Framework client | headline rotation | 保留原版每日/分钟问候轮换、稳定本地序列、午夜切换、恢复校准与订阅清理；存储键由宿主注入 |
| 内部展示包 | /frame/overview → /frame/work → ?record= | 六条本地样本、全部工作搜索、详情返回、查看/复制菜单；开始对话连接既有 /ai 展示 |

页面使用 DS HeroBanner、WorkCard、StageProgress、Grid、SectionHeader、Button、ActionMenu、UserAvatar、AgentAvatar、Card 与 ViewHeader。Framework 不再另写首页卡片和进度条皮肤。业务页面不增加 footer。

正在工作的 AI 使用已有动态素材；完成与暂停使用静态素材，减少动态偏好优先。百分比来自宿主事实，不由阶段数量推算。时间按显式 timeZone 格式化（默认 UTC，内部展示 Asia/Shanghai），避免服务器与浏览器时区不同导致 hydration 偏差。

## 参考与恢复依据

- vxtpl 独立工作区 `codex/vxtpl-af06-integration`：`portals/app/app/(product)/home/page.tsx`、`framework/recent-work-card.tsx`、`recent-work.ts`、`headline-rotation.ts`、`workspace-home.css`。产品原始来源与 AF06 保持；本批不编辑该产品工作区。
- 原通用模板 `D:/MyWebSite/Vxtpl-通用产品页面套件-v2.3.0-rc`：`source/browser/home.js`、`source/styles/frames.css`、`work-cards.css`、`work-stages.css`、`assets/art/entry-motif.svg`。恢复背景层几何插画、参与者、分段进度及续办/更多操作。
- yucer `origin/main e5ecaed455e260df838b367183aa0924cae3cb88`：`home-overview.tsx` / `.module.css`。参考左侧标题、右侧插画、辅助说明与渐变装饰结构；产品机器人、销售指标和业务数据不写为 Framework 固定默认值。
- 本批基于 FW 原工作树 HEAD `775b0d7` 与 DS 原工作树 HEAD `6e234b0` 上的既有授权改动继续实施。新增改动尚未提交，没有本批 SHA / CI / registry 发布。既有 D 候选与最终证据保持独立。

## 实际验证

| 项目 | 结果与证据 |
| --- | --- |
| DS 隔离构建 | tokens → ui → system 通过；`output/home-restoration/engineering/design-stage.json` |
| FW 严格构建 | 四包候选通过；`output/base-convergence/stage.json`，由本轮 pnpm test 重新生成 |
| 仓库检查 | pnpm check 通过 |
| 源码回归 | pnpm test：284 项通过；`output/home-restoration/source-tests.txt` |
| React 回归 | 31 项通过，其中首页新增 8 项；`react-tests-final.txt` |
| 内部展示源码类型 | 页面源码检查通过；`showcase-source-types.txt`。独立 tsc 全依赖检查发现 Next 15 自带声明中的 8 个错误（VAR_MODULE_GLOBAL_ERROR、webpack、RSC 等）；原始结果保留 `showcase-types.txt`。补充源码检查跳过第三方声明，不改仓库 strict 配置，也不替代四包严格构建 |
| DS 展示组件 | 新增 5 项通过；首页语义、装饰隐藏、进度边界与只读卡片 |
| 实际 tarball | 七包已打包；公开导出、SSR、暂停 AI、进度、原生链接和 workspace.css 通过；`packed-consumer.json`。外部依赖使用链接并在 smoke bundle 中统一宿主 React，不冒称全新安装 |
| 浏览器 | 独立浏览器上下文访问 4117；桌面 1868×893、窄屏 390×844、深色、字号偏好、首页→记录→全部工作返回、菜单展开与空态走查；Hero 36→48px、卡片标题 16→18px；工作 AI 动态、完成/暂停静态。截图在 output/playwright/home-restored-*.png |

初次失败保留：FW strict 发现可选头像 src 传 undefined，已归一为 null；构建依赖并发导致暂时缺失 DTS，已按 DS 完成后 FW 构建的顺序复验；菜单测试首轮未等待浮层出现，修为等待真实 menuitem；最初 packed smoke 的链接依赖产生双 React / ESM require 问题，改为统一宿主 React 并显式提供 Node require 后通过。首次浏览器发现 anchor 使用 Button 未声明 nativeButton=false，已修复，刷新后未再出现该错误。窄屏展示宿主已按屏宽折叠侧栏，不改产品外壳的受控导航契约。

## 验收入口与剩余

- [工作台](http://127.0.0.1:4117/frame/overview)
- [全部工作](http://127.0.0.1:4117/frame/work)
- [工作详情](http://127.0.0.1:4117/frame/work?record=plan)
- [空记录](http://127.0.0.1:4117/frame/overview?workState=empty)、[无权](http://127.0.0.1:4117/frame/overview?workState=locked)、[不可用](http://127.0.0.1:4117/frame/overview?workState=unavailable)

HR01 本仓实施与本地验证无待实施项。用户视觉确认、正式候选提交/CI、人审和 DS 发布后由 vxtpl 改为消费公共首页，仍分开记账。产品负责查询真实工作数据、范围/权限校验、真实任务执行与链接；本地样本不代表产品迁移或任务能力已经接通。

原剩余执行主批次仍为 4 个：AF03、AF06、PF08、PF09。下一步先由用户查看本地首页视觉，再在已授权产品迁移链路中接入真实 vxtpl 数据，不覆盖生产首页或发布未审包。
