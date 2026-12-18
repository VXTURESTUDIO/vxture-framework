# AF01 首轮职责盘点

后续 AF01 已完成源码与 Figma 审计，正式结论见 [92-af01-ownership.md](92-af01-ownership.md)；本页保留首轮过程记录。尤其 ThemeProvider/偏好同步/固定工具配方不因“没有业务请求”而自动属于 DS。

读取依据：实际安装 `@vxture/design-system@17.0.0` 的 `dist/index.d.ts` 与本仓 `packages/framework/src/shell/react.tsx`。本表是公共 API 与消费者审查，尚未逐行审计 DS 实现、完成 Figma 对照或执行迁移，不能宣称 DS 拆分已完成。

| 当前能力 | 目标归属 | 本次看到的边界 | 后续处理 |
| --- | --- | --- | --- |
| ShellPanelContent/Header/Section/Row/MeterRow | DS | 接受展示数据/事件，无会话获取职责 | 保留一个视觉与交互来源 |
| ShellScopeButton/ScopePanel | DS 视觉 | 标题/主副信息/选项/资源插槽是通用模式 | App 提供当前 scope、组织简称/全称、切换和默认条目 |
| ShellUserPanel/UserMenu | DS 视觉 + App 配方 | DS 已分离平铺内容与头像弹层，支持 user/extras/settings/links/actions；并非必须整个搬出 DS | 保留身份布局/弹层键盘焦点；核对 portalReturn 的通用通知能力与平台导航语义，避免双实现 |
| ShellPreferencePanel | DS 受控界面 | locale/theme/density/fontSize/contentWidth 都是 props+callbacks | App 管偏好持久化隔离；产品声明语言目录。继续审查默认值/存储键是否带应用假设 |
| ShellHeaderTools | DS 单项视觉 / App 组合顺序 | API 固定主题/语言/全屏/帮助/消息/配置六项，帮助新开页和消息抽屉为预设行为 | 固定工具目录/顺序/目的地策略迁 App；DS 保留按钮组/菜单/抽屉，无需复制工具实现 |
| ShellBrand/ProductTitle/AgentButton/Avatar | DS 视觉 | 品牌/图像/语义文字均应受控 | App 定义 G2/G7/G9 的规格；产品提供品牌，AI 图标不承载 AI runtime |
| ShellSidebarFrame/SidebarNav | DS 导航模式 | 菜单数据/折叠/链接适配/active 回调 | App 负责双平面目录筛选、安全目的地与可用空间；产品提供业务路由 |
| ShellLegalFooter | DS 视觉 | copyright/links 为输入 | App/产品维护法律及支持目的地，无平台请求进入 DS |
| GateCard/Page/Recovery 与状态预设 | App | 组合 DS、400px 配方、18客户/13员工状态与安全路由 | 不将准入状态塞进 DS，也不为产品复制门禁 |
| Header G1–G9 与滚动底部提示 | App | 页面模式、搜索冲突、长组件、底部到达状态 | 通用基础交互可提 DS，应用规则保持 App |
| 消息/输入/运行/确认/产物 | AI（待契约） | vxtpl 实现含 scope/确认/业务上下文，不能整段移入 DS | 先 AF02；稳定纯视觉再判断是否需补 DS |

## 迁移顺序

1. 在 DS 源码与 Figma逐项确认上表，补齐默认值、网络、存储、全局事件、路由、SSR、无障碍检查，列出真实问题位置。
2. 仅对发现的应用语义设计 App 公共配方；先以现有 DS 公开 props/slots 实现，无必要不改组件名/DOM。
3. 确需移出的默认策略先在 App 提供替代入口及测试，再在 DS 标记兼容/废弃路径；精确版本更新消费者后删除旧策略，不能长期双维护。
4. DS 内部的排版/几何继续以 DS 验收，App 以组合/隔离验收，产品以授权/业务验收。视觉 owner 变更必须同步 design、HTML、Figma、代码。

本批不修改 DS 发布物、不降低版本锁定、不承诺已有组件绝对无业务。下一步先核对 ShellHeaderTools 固定策略及 UserPanel portalReturn，再确定最小拆分改动。
