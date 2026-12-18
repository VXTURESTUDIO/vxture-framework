# 产品运营工作台装配

2026-12-15，FW62 / R01–R06。页面与平台接入验收是不同职责；产品声明业务数据与授权，FW 提供公共机制和页面，DS 负责布局、卡面、标题、图标及交互基元。

## 公共入口

从 `@vxturestudio/app-framework/pages/react` 按需选择：

| 页面 | 端口与组合 |
| --- | --- |
| `OperationsOverviewPage` | `OperationsOverviewAdapter`；可单独组合 Metrics / Attention / Changes 三个积木 |
| `ProductCapabilitiesPage` | `ProductCapabilitiesAdapter`；产品声明通过 `defineProductCapabilities` 校验，按配置生效值投影 |
| `ProductContentWorkspace<T>` | 产品自定 payload、editor、preview；提供 `ProductContentAdapter<T>` 与按可信 scope 隔离的 `ProductContentJournal<T>` |
| `ProductAuditWorkspace` | 接已有审计 query/export，使用固定查询范围与游标；导出独立授权 |
| `ProductRuntimePage` | `ProductRuntimeAdapter`，独立探针与观测时间；使用 `parseProductRuntimeSnapshot` 校验 |
| `ProductActivityPage` | 当前空间的可访问工作更新，关联工作详情/执行/结果，不冒充完整审计 |
| `ProductHelpPage` | 产品传入双端主题、文章及功能链接；不内置产品业务 |

`OperationsWorkspacePage` 只保留兼容装配与可选 `workspaces` 插槽，不能继续作为空表单和占位流程容器。无端口时显示未装配，不产生伪造统计和不可用写按钮。

概览中 source 必须区分 ready / not_configured / denied / unavailable。ready 必须提供 observedAt；超过五分钟或明显来自未来的观测不再用于当前统计。未知使用横杠，实际零值仍显示 0。快照绑定 scopeKey / generation，宿主适配器核对可信 bootstrap，切换适配器时清空前一范围并取消晚到读取。

## 能力定义与运行开关

`configurationKeys` 声明能力关联的业务配置；`enabledBy` 只能引用已登记 boolean 配置。定义包含本地入口、权限动作、版本和服务依赖，不把平台核验项目当能力。

代码定义不提供任意在线编辑。目录的“配置能力”进入同一配置编辑器，可通过 `focusKeys` 显示该能力相关字段。先预览差异、再发布；目录和概览读取同一生效版本。执行服务仍逐次判断业务开关与权限，页面启用不授予权限。停用后拒绝新执行，原请求查询、幂等回执与历史不受阻断。

## 内容生命周期

`@vxturestudio/app-framework-server/operations` 导出 `createProductContentService`。

- 产品提供解析函数、授权服务和事务存储。每次解析、读取/写入均绑定独立 workforce context，不使用浏览器参数授予身份。
- save 只生成 draft，保留 `published` 快照；publish 显式发布已保存的 draft；archive 撤下 published；restore 只从历史生成新 draft，后续仍须发布。
- 预期版本 CAS、请求 ID 与内容指纹共同校验；相同请求不同内容拒绝，重复相同请求返回原回执。
- `commit` 必须原子保存版本、回执与审计；授权在事务内再次核对。宿主实现必须将最终权限围栏与提交整合到其事务边界。
- journal 写入成功才发请求。断网或无法确定结果时保留原命令，有限次数自动只读查询原回执，禁止自动重发写入；仍可显式查询。
- 编辑新草稿不会修改线上快照。发布确认中展示实际预览；历史恢复不直接上线。

本地示例使用按样本会话隔离的内存事务，验证回滚与幂等机制，不是产品持久化实现。生产宿主需提供数据库实现、产品内容权限策略、发布范围和生命周期清理；框架未虚构平台 CMS 接口。

## 运行与审计

运行页面只展示独立采集的探针。读取配置不代表数据库与缓存健康；读取模型目录不代表模型、工具调用健康；没有事件源不显示“暂无异常”。开发样本仅将实际读取过的本地配置存储标为正常，其他五类依赖均未知。

审计页面复用 `createAuditService` 的有界查询和 CSV 导出（90天查询范围、最多5000行导出、资源过滤在分页前、授权前后复核、CSV公式注入防护）。查询提交后冻结口径，翻页和导出不使用尚未提交的筛选值。配置/角色/内容写入与审计来自同一事务事实。

## 布局和偏好

复用 DS ViewLayout / ViewHeader / Section / MetricGrid / PanelCard / DataTable / FilterBar / Dialog 等；Card 默认品牌配方由 DS 管理。PanelCard 支持语义标题 level，字号与图标仍统一 default/md，不因 h2/h3 改变视觉大小；正文 gap 也由 DS 提供。

外壳左右留白只有一个 owner，默认净内容1440、外框1536，窄屏使用48px图标导航及16px左右留白，390px正文净310。小屏收起不播放宽度过渡；开发宿主在 layout effect 中同步媒体尺寸。页面无业务 footer。

首屏偏好脚本和 React 共用 DS `CONTENT_WIDTH_LIMITS`。`createPreferenceBootstrap` 在首次绘制前设置 `--vx-content-width-boot`；AppPreferencesProvider 只在水合前启用 DS bootstrap 宽度，嵌套 ProductShell 透传该标志，水合后由个人偏好统一控制。普通 DS Provider 默认不读存储、不启用此桥接。

开发预览的图标注册改用198个显式 SSR 子模块，避免导入整个上游图标入口；Webpack 文件缓存不长期保留所有编译图。它们降低内存压力，不构成长期稳定性 SLA。DS 守卫变异自测会临时修改真实源码，必须与预览验收串行。
