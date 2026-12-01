# AF03：受控入口与消费迁移

用户批准 AF03。Framework 分支 codex/framework-af03-ds-consumption 叠加 AF02；DS 分支 codex/ds-af03-controlled-shell，PR [163](https://github.com/vxture/vxture-design/pull/163)。本批必须区分“候选实现”“正式发布”“产品已消费”，不得用源码合并意图或本地联调替代发布与消费。

## 已有实际改动

DS 候选提供 ControlledThemeProvider、受控宽度无存储副作用、稳定导航ID/受控折叠/namespace重载、收起导航inert/aria-hidden、品牌truncate、actions稳定4px、controlled search/results/viewport feedback、无overlay语义的dock surface、可组合工具控件；保留兼容导出。当前版本仍17.0.0源码候选，下一步经review/merge后另走17.1发布准备，不能覆盖已发17.0.0。

Framework 当前新增两个纯入口：

- `@vxturestudio/app-framework/shell/preferences`：read/write/subscribe/dispose adapter，host明确注入storage/events、namespace、语言目录和defaults；无Cookie、域名推断、平台同步或ready副作用；存储失败保留会话状态、每adapter只一个订阅、dispose丢弃晚到事件。允许第三语言，数据不含身份或权限。
- `@vxturestudio/app-framework/shell/tools`：六工具标准顺序成为App命名preset，产品显式绑定functionKey，可更换顺序。只返回标识，不执行回调或授予权限，不改变已批准G8按钮组契约。

外壳当前继续消费已发布DS17，不使用候选接口，不修改原审计来源或伪造新的DS版本。AF01机器审计继续严格校验；没有为了允许迁移而跳过源码漂移检查。

## O01–O12 实施状态

| 项 | 候选/当前已实现 | 尚待完成，不能关闭 |
| --- | --- | --- |
| O01 | DS公开单项工具，旧配方deprecated；App工具preset模型 | 正式DS发布后组合接线、六工具实际对照，旧消费者清理 |
| O02 | DS受控模式无Cookie；App显式adapter | Framework root/vxtpl改用新入口，旧跨域同步按消费者逐项撤除 |
| O03 | DS受控模式不markAppReady；App adapter无ready | 产品root明确ready时机，所有旧provider消费者迁移 |
| O04 | 受控ContentWidthProvider不读写/订阅存储，测试覆盖 | 发布版本消费与App宽度策略接线 |
| O05 | stable IDs/controlled values/namespace reset，关闭组a11y修正 | 发布后App持久化接线与产品范围切换验收 |
| O06 | App既有显式links不变，DS空links已验证 | 旧DS默认法务目录保留兼容，待消费者全量盘点及major清理 |
| O07 | DS新增surface+显式宽档，无fixed/modal；旧mode保留 | App辅助区域宿主三呈现/焦点恢复与产品接线 |
| O08 | DS公共truncate/actions接口与27窗口/偏好检查 | Framework私有选择器移除及实际DS消费截图 |
| O09 | DS受控AI现有入口与新search/results/scroll visuals | Framework移除自制视觉并保留范围/请求协调；产品复验 |
| O10 | Figma固定Header/租户组合标为App配方，保留key | draft与后继文档及发布库索引最终核验，消费者入口迁移 |
| O11 | Figma用户模板原key，内部当前header/avatar/pref/row；旧件备份；32px回读 | 库publication、覆盖模式/变量的最终截图与消费验证 |
| O12 | preference adapter支持语言目录 | ProductShell语言目录及G7 callback/宿主集成尚未实施 |

12项均不能因“候选存在”标complete。待DS正式发布后进行AF03-B，按新版本重新审计、安装并跑真实packed/browser及vxtpl `check:design`/evidence；旧App源码四份哈希应随明确迁移审阅更新，历史AF01报告保留。AF03-C删除公共入口需消费者盘点和major评审，不在兼容候选中强行完成。

## 设计同步与验证

使用Figma原生DS组件创建 ShellSearchField3640:3107、ShellSearchResults3642:3111、ShellScrollFeedback3643:3129；固定组合标App责任。UserPanelTemplate3452:2255保留key，改用当前原生组件，历史Legacy备份3637:2161；header identity明确使用Avatar。偏好行回读32px，说明修正；源码候选仍未发布Figma库。DS docs/audit/af03-figma.json记录实际对象，不将设计截图代替运行交互。

本地DS457组件测试、type-check/lint、guardrails/packed-consumability、27真实Chromium viewport/density/font组合与scope/IME/bottom交互已通过；Framework当前210源测试（含4 adapter/preset）通过。后续源码变更需重验，最终以两PR精确head CI/产物为准。DS浏览器fixture用built exports/真实CSS，不宣称registry安装或产品消费。

## 实际阻断

设计仓发布规范 `docs/050-design-system-release.md` 明确发布前改动须合并main且main CI通过、另走版本准备/发布。当前DS PR163未人审/未合并/未发布；Framework不得提交本机file/link依赖或把未发布17.1写作可安装版本。不能代理人审、自动合并或覆盖已发布版本。继续完成独立源码候选及验证，正式消费迁移须等待该外部状态改变。

## 后续独立推进

用户授权遵守发布规范并继续其他工作；不再把A4阻断扩大到所有B阶段工作。隔离源码候选、待提升编辑清单与浏览器机制见[97-af03-isolated-candidate.md](97-af03-isolated-candidate.md)。原表的“发布后”仍指正式消费；候选结果不关闭O项。
