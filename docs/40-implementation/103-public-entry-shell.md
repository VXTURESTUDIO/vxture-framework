# 公共入口外壳：Header 与 Footer

## HR23：运营公共页的局部橙色配方

2026-12-15。运营入口/门禁/共享恢复卡选择DS `vx-entry-frame[data-tone="warning"]`，上方引导文字选择 `vx-entry-eyebrow[data-tone="warning"]`，public header ADMIN使用原StatusBadge warning。用户页仍brand。FW只声明class、tone和位置，色值、渐变、字重都定义在DS entry-surfaces.css，并经DS globals.css引入和src/styles打包。

只影响三处：ADMIN浅橙底/深橙字；主框细橙边/右上极浅暖光；PRODUCT OPERATIONS橙色且600字重。字号和字距沿原配方，卡内不加标签，页面背景、品牌logo、装饰图形、账号摘要和按钮仍原样。没有覆盖primary、全局background或个人偏好。范围不扩到运营业务外壳。

现场浅/深及用户对照通过：card416×560，运营字重600、用户400；两端页面背景相同且按钮均#1e51ff。深色User Panel切换后自动跟随，恢复原浅色。一次多标签viewport设定未作用于被测旧标签，实读1280，未记作窄屏成功；随后单标签390实读，card279、无文档横溢。控制台0错误。类型/check/336源码过；DS lint仍既有5错误，本次文件无新增报错。CSS-only未重复全DS矩阵/组件编译，候选七tarball核对CSS及公共入口渲染；精确证据见fw60-operations-entry-accents.json。未发布、真实平台验收或实际产品采用。

## HR22：卡片内部不放入口归属标签

2026-12-15按用户修正：所有用户/运营入口、门禁和恢复弹层统一GateCard，移除标题上方的“用户工作台”及“ADMIN · 产品运营”Badge。只保留运营公共header上的ADMIN标签；品牌、标题、favicon及准入双平面机制不变。删除重复标签不改变任何后台判定或权限。

宿主类型/check/336源码通过；浏览器核对用户checking无标签、运营recover及landing内部span标签数0、header ADMIN仍在。先只删除用户标签、随后按追补移除运营标签，当前以全部移除为准。无DS变更、平台写入、发布或产品采用。本批剩0；S0提案、EG01/S1–S5本地完成，S6仍1阶段4项验收；原AF03/AF06/PF08/PF09仍4交叉不相加。精确未提交来源和日志见fw59-gate-label-removal.json。

2026-12-13最新实现与验证：[EG01 产品入口与门禁双平面隔离](../30-design/framework-system-plan/fw37-entry-plane-isolation.html)。用户/运营端标签、favicon、标题、账号说明、固定plane准入与后台身份/权限复核已本地验证；下文早期未测试和旧几何描述保留为实施历史，以最新记录为准。

2026-12-09。用户指出门禁Header/Footer缺完整样式，要求参考ruyin.work与vxtpl并沉淀复用。

## 来源与职责

已阅读vxtpl的access/entry-shell.tsx、framework/product-chrome.tsx、product-framework.css：公共页和门禁共用Header、主题/语言/全屏工具、法务Footer。另只读获取ruyin.work返回的静态HTML，确认其work-header按品牌、公共导航、工具组划分；未运行浏览器检查，不声称像素对比。ruyin.work本次静态HTML未发现footer标签，页脚具体依据来自vxtpl，而不是猜测线上效果。

Framework新增PublicEntryShell（既有gates/react入口导出），由DS的ShellHeader、ShellBrand、ShellHeaderActions、ShellIconGroup、主题/语言/全屏控制及ShellLegalFooter组合。GatePage负责门禁主体，复用公共外壳。DS负责字体、颜色、控件默认尺寸和交互；Framework只定义公共页面分区、边界、留白与装配。

## 公共输入

productName/brandTag/logoSrc/brandHref由产品展示定义提供；locale/onLocaleChange控制公开页面语言；publicLinks为公共导航，不混入已登录租户/员工目录；copyright/legalLinks由产品绑定提供，Framework不生成另一份法务政策。全部目的地经过safeGateHref校验。

Header不显示用户菜单、租户切换或员工权限；登录后外壳仍为ProductShell。Footer使用DS法务组件，公共页与Header保持相同水平留白，版权和链接分别占位。对外链接允许受控HTTPS，本地预览无认证/权限副作用。

本地双端门禁示例补入品牌副名、首页、语言切换和服务条款/隐私/版权链接。此前legalLinks传空数组不是Footer完整能力已交付；已更正。门禁仍为状态样本，不会发起真实登录。

## 状态

当前源码直接被开发站消费，服务日志记录增量编译成功。未运行测试、类型检查、浏览器视觉检查、适配或平台接口。用户确认前不声明效果或发布验收通过。

## 用户标注后的完整结构纠正

用户提供聿策公共页五部分截图，指出此前实现严重偏离。已读取Yucer `origin/main`固定提交`67404d5c0eee29f20cb9926c26b6c8cc20345f8b`中的`public-page-frame.tsx`、`public-page.module.css`与`gate-ambience.tsx`。该固定源码优先于此前仅静态HTML的粗略参考。线上匿名读取遇重定向循环，未绕过认证、未操作用户会话。

按明确参考实现修正：Header透明、64px高，与Footer共用1536px上限/48px内留白容器；主内容1440px上限、内层1280px；顶部定位语、408px面板、底部两行说明依序独立。Footer不再使用满宽实底配方。背景复用顶部径向光和16层低透明度曲线的几何，颜色使用DS语义token。面板透明度/边界/间距按参考结构，默认账号摘要独立于已认证身份；可配置账号中心次操作。品牌支持平台标识/分隔/产品标识双段，产品自行传入名称与素材，Framework不写死聿策身份。

此纠正覆盖前文“ShellHeader/ShellLegalFooter直接组合即完成参考”的结论：公共入口需要特定页面配方，DS部件负责品牌/图标/按钮/字体/主题，不把登录后Header几何强加到公共页面。GatePage和公共落地页共用PublicEntryShell与PublicEntryBackground。

开发日志观察到用户端`/frame/gate`与运营资格门禁返回200，仅说明当前路由响应，不等于像素验收。仍未运行测试或浏览器检查。


## 2026-12-10 公共入口与门控统一

公共入口页面归属Framework gates模块，消费PublicEntryPage；GateEntryBoundary接收宿主已验证的AccessDecision，null显示检查中，允许才挂载应用内容，跨plane或无效状态关闭入口。公共入口、登录和拒绝页面共用同一GateCard与PublicEntryShell，无独立普通Card版入口。

宿主保有认证跳转、回调、重新检查及本端落地路由，框架组件不持有密钥、产品ID或认证票据。内部开发包用隔离本地fixture串联场景，不能作为正式登录或准入证据。具体路径与未闭项见[FW03](../30-design/framework-system-plan/fw03-overall-frame.md#2026-12-10--公共入口纳入门控系统)。本轮无测试与浏览器验证。


## 2026-12-10 门禁标准高度与分割线间距

用户要求所有门禁标准高度一致，三按钮不能撑高。源样式原为min-block-size:480px，core又有144px顶部padding，三按钮时按内容继续增长；hint的顶部margin被更高优先级的公共页p margin:0覆盖。

统一改为固定480px内容区、heading/core/hint三行grid，行间留白24px；删除core强制顶部padding及窄屏440px内容区覆盖。面板宽度408px、外层40px留白及已有按钮规格保持。提示区预留三行辅助文案空间，分割线下仍保留20px（5个基础spacing）留白，按钮到分割线由grid的24px行间距保证，不再依赖段落margin。单/双/三按钮均在同一内容框中底部排列；长文或大字号超出可用空间时仅中部区域允许滚动，不继续撑高整个卡片。恢复层也复用内容局部段落/标题margin归零，不依赖外层page选择器。

适用于PublicEntryPage、GatePage、GateCard与GateRecovery，两端及全部门禁状态使用同一源规则。仅检查源定义并修改，未运行测试、类型检查、浏览器或构建；视觉及大字号边界待统一验收。


### 高度语义更正（用户澄清）

此前固定480px及中部滚动方案撤销。480px是内容区最小高度，不是上限；408px为标准宽度（保持视口约束）。操作区统一预留三个默认现有xl按钮及两段间距的最小空间，单/双/三按钮底部对齐，不随数量改变预留高度。保留24px区域间距与提示区最小空间，内容超出时整卡自然增高，不增加内部滚动或裁切。标准实际高度由这些共同最小约束决定，不能声称外框总高就是480px。未测试，待视觉确认。


### 2026-12-10 用户授权的单次门禁走查

本次用户明确要求走查，范围限当前门禁视觉，不恢复全套测试。通过in-app browser在现有1280px宽视口实际访问：用户landing（双按钮）、用户recover（三按钮）、运营signin（单按钮）、用户checking、运营permission-required。实际截图查看前三项，并从DOM读取五项几何。

五个场景均测得卡片408×562px、内容区480px；已测最后按钮/操作区底部至提示分割线24px；checking与permission-required内容scrollHeight未超clientHeight。三按钮恢复页的三个按钮均48px，按钮底部依次452/512/572px，提示线y596px；与单按钮/双按钮页面的末按钮底部位置一致。当前页控制台error日志为空。此记录对应当前未提交工作树，不是CI或已发布版本验收。

未检查全部31状态、其他字体偏好、窄屏、恢复层及真实认证；不据此宣布全量视觉/功能完成。本次未发现本轮宽高和分割线要求的新增异常，未为走查另改样式。


### 2026-12-10 面板外框规格与底部留白收敛

用户指出408×562规格零散、底部预留过多。统一将标准外框设为416px宽、560px最小高度（border-box包含边框和padding），替代“内容480+上下80+边框2”的间接总高；四周padding32px。内容区由外框网格自然拉伸，不写死高度，内容超出时整卡增长。宽度继续保留已有视口约束，恢复层同步416px上限。

底部提示取消三行最小高度，按实际文案占高；分割线下留白收敛16px，末按钮到线仍24px。减少底部虚空并使操作区整体下沉，三按钮预留空间保持。既有窄屏padding规则未额外适配。此前408×562走查只代表旧样式，不能视为新规格验证；本次未再次运行浏览器或测试，待用户看效果。


2026-12-10 分割线续修：全部共用GateCard底部提示区改为1px浅色虚线，使用DS border语义色40%混合透明，替代品牌实线；保持现有上下间距，覆盖公共入口、双端门禁及恢复层。本次未测试或浏览器复查。

用户反馈40%透明度后线不可见，已改为1px dashed var(--border)，直接使用DS浅边框语义色，不再叠加透明度；未测试或浏览器复查。


### 2026-12-10 账号摘要与按钮整体靠下

用户指出账号摘要应靠近按钮、最大程度让出背景图。取消操作区三按钮最小高度预留；该预留在单/双按钮时把空白放在账号摘要和实际按钮之间，导致摘要遮住背景图。账号摘要与实际按钮列表作为core整体底部对齐，间距统一24px，剩余弹性空间全部留在摘要上方。三按钮时自然向上扩展该组，但整卡仍保持416px标准宽/560px最小高，必要时整卡增长。覆盖此前“三按钮预留”设计；按钮到提示线24px、线下16px以及当前虚线色保持。公共入口、用户/运营全部门禁和恢复层共享。未测试或浏览器复查。


### 2026-12-10 用户批准的紧凑身份摘要

DS新增UserIdentityCompact / TenantIdentityCompact公开入口，32px满铺头像/Logo，系统icon模式为32px容器内16px图标；复用IdentityCopy，Title default16px名称和Body small12px说明。独立48px摘要保持，DS预览同步加入紧凑示例。该配方由用户明确批准，不是Framework自行缩小48px组件。

GateCard全局引用UserIdentityCompact，移除手写AvatarFallback姓名缩写、独立label字号和scope排版。未登录显示DS用户icon和账号服务说明，运营端默认员工账号文案；已登录仅使用通过gateIdentity验证的SessionSnapshot姓名/组织/工作空间，头像由独立展示参数identityAvatarSrc传入，identityOnline可选，不改会话解析/安全契约，不凭展示参数建立身份。无上传图使用DS默认用户头像。身份组仍靠近按钮、整体底部对齐，外侧轻底容器保留。

本次未运行测试、类型检查、浏览器或构建；本地Framework源消费DS新入口，正式包尚未发布或迁移其他产品。


2026-12-10 用户指出摘要只放大而仍非指定默认头像：未登录GateCard仍显式markMode=icon，故渲染系统user图标。现移除该覆盖，未登录账号说明也使用UserIdentityCompact默认image模式，缺图走DS AvatarSilhouette（由design-ui/assets/identity/user/default.svg生成，同源几何与在线/离线配色），不虚构姓名或组织。覆盖此前未登录系统icon设计；两端及所有GateCard统一，未测试。


2026-12-10 用户批准账号中心弱化：从主要操作组移除常驻outline按钮，改为底部分割线下、状态说明之后的DS默认尺寸link Button，常态辅助色、hover使用DS链接态。仅customer公共入口/signin/inactive显示，recovery恢复层及其余检查、网络、恢复、权限/订阅状态隐藏；workforce不显示客户账号中心。宿主只提供地址与文案，Framework统一决定显示状态。未测试或浏览器复查。
