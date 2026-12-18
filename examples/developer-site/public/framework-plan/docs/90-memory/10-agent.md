2026-12-06用户授权全量Base UI破坏性迁移及Framework职责迁出，当前codex/ds-framework-convergence。38号计划，DS PR165，五页面+HeaderTools+AppPreferencesProvider/bootstrap+AppSidebarNav已迁App，正式Header应用公开DS search/AI/scroll/width并移除重复CSS。DS候选通过隔离stage/真实七tarball，不改正式DS17依赖；运行构建须DS_CANDIDATE_ROOT。pnpm check、候选pnpm test258、React14、Next生产及390px浏览器通过；首轮fixture React/CJS/扫描根失败保留，不借旧AF01 pin。待最终CI/PR验证；AF03/AF06/PF08/PF09仍4主批次，人审发布门禁不变。

> 本轮 Framework 系统规划与详细实施跟踪：[HTML 主入口](../30-design/framework-system-plan/index.html#overview) · [批次与进度](../30-design/framework-system-plan/index.html#tracking) · [决策记录](../30-design/framework-system-plan/index.html#records)。原 AF/PF 历史证据与主批次计数继续保留；本轮未执行统一检查。

当前最终：DS整仓安全续修c37507b/FW10d93dd，CI47669523780/47669646306全过、两仓audit零，七tarball hash已验。BM06仅本机预览恢复阻断1项：非分页池25.7GB/可用不足0.1GB，3060已停，不能用本机旧Next15.5.23冒称补丁预览；Windows重启后frozen ignore-scripts安装新锁，再用DS output/base-ui-migration/preview-47669523780产物恢复127.0.0.1:3060及HTTP/浏览器。pending JSON已存。最终文档head需CI复验，PR draft不ready；主AF03/AF06/PF08/PF09仍4，禁止自审合并发布。下文BM剩0为扩大安全复核前历史。

2026-12-06 BM01-06工程验收完成（38计划）；DS3251554/Framework6d3495d，CI47667850834/47667935487全过，报告截图/七tarball SHA256已核验，Vitest4.1.12/audit零。3060用同SHA CI生产产物已恢复；内核池超25GB，本机最终编译停止/无最终本机浏览器，不伪称通过。最终文档head仍需CI。剩余BM0，主AF03/AF06/PF08/PF09仍4，三仓PR待人审发布，不改正式DS17依赖/独立授权。下文为历史。

# Agent工作入口

AF06用户批准实施。分支codex/framework-af06-vxtpl叠加AF05 e3de069；产品源树203dirty保持，remote main449e171/源200279a4已快照output/af06。独立工作区C:/Users/Stone Smoker/.codex/worktrees/vxtpl-af06-integration/vx-agent-vxtpl，codex/vxtpl-af06-integration从origin/main。框架examples/vxtpl-integration有产品CAS/双平面/App-AI绑定候选，真实PG5组与注入绑定6组通过；不是完整迁移。实际保护403/环境空/PR18无review阻断正式发包，禁止本机包代正式依赖，AF03暂缓。37任务表明确M01-M10剩余，计数仍4；继续核验候选CI/产品设计基线并如实部分交付，不宣称完成。


AF05实现c1530d2/CI46710297904两job成功，PR18。下载产物15523841802/15522171245核验15报告24截图、4框架tarball与Git/build摘要，256源测试/36packed/5变异9篡改/字体反例/三呈现三窗口和Next生产22场景通过。本次最终文档head仍必须完整CI+下载再ready；不可借旧head。计划工程收口剩4批AF03/AF06/PF08/PF09，AF03发布暂缓，不自动AF06。4119为本地HTTP/SQLite样本，未接平台/模型/产品。


2026-12-02用户批准AF05整体实施。分支codex/framework-af05-ai-server叠加AF04最终28cbd2b。新Node-only包CAS/SQLite/原子命令/claim围栏/有界事件/确认取消/对账墓碑/HTTP+SSE，36专项源测试已通过；实际tarball/变异/浏览器与最终CI必须完整复验。文档40-implementation/92、70-workplan/36、60-operations/96。4119计划为HTTP+SQLite样本，Next新增/ai-server。AF03发布暂缓，不自动AF06，不改产品。AF04最终28cbd2b/CI46691290294及下载产物已核验，PR17 ready待人审；下文早期待验是历史。


AF04实现8ae3d14/CI46688699231两job全过，PR17；产物ID15508734875/15509862522下载核验14报告/21截图/tarball与精确Git输入。220源测试、8控制器、11交互组81组合、3源码变异7篡改通过。首次CI缺AI TS paths失败已补，并新增/ai生产用例；本地Next build240秒超时未当通过。最后文档head仍需同SHA CI及产物，不借实现旧head。工程退出后剩5批AF03/AF05/AF06/PF08/PF09，AF03发布暂缓，不自动AF05。


用户要求AF03的DS发布暂缓、批准AF04参照yucer，产品仓库可拉取只读。分支codex/framework-af04-ai-ui叠加PR16 aa24ac0；98设计/99来源/35执行清单。yucer旧检出80f5114，最新main67404d5c，已fetch不checkout，13关键文件Git blob/SHA核对，线上只读看侧栏/整页/历史后恢复；不把旧CopilotChat问题冒充线上缺陷。AI新增纯controller与DS17 React内容/App独立auxiliary宿主，220源测试/check已过；packed浏览器曾404/安装timeout/TAP格式/动画测量/坏样式min-height问题，均未当通过，仍需最终完整复验。Figma原生3状态189:7622/192:7688/192:7707，临时捕获194:2已删除，仅保留原生实例。4118为本批source样本非产品/packed，进程保持。必须完成packed/strict/browser/变异/证据、最终同SHA CI+下载核验再ready，不自动AF05，不发布DS。

用户要求每次完成汇报完成进展和剩余任务。最新总表70-workplan/34-progress-and-reporting.md，CLAUDE已列六项强制字段：状态/完成项/验证/本批剩余/后续数量/阻断与下一步。当前后续执行6批：AF03进行中，AF04/05/06、PF08/09未完成；不省略早期人审/live未闭项，不将AF06实现和PF08验收混为重复批次。PR16候选代码9ccc7ba/CI46667144506 attempt2两job全过，13回归报告/三tarball/候选58用例与6截图已核验，final在output/af03-candidate/final-verification.json；首次apt镜像超时失败保留。下文“最终CI待验”已由此记录补足，后续文档提交需分别说明验证范围，不能冒借旧head。

用户授权遵守DS发布规范继续AF03其他工作。续批codex/framework-af03-candidate叠加PR15，97设计文档；scripts/af03精确编辑清单只在临时目录stage，正式runtime/DS依赖/历史审计保持不变。候选O08品牌/G8、O09搜索/AI/scroll、O12回调部分；发现compact误用sidebar safe token=56，页面改用DS基础间距80。211源测试/check首轮通过，候选strict类型、54组合+4组交互(58报告用例)/六篡改本地通过，6截图摘要及JS/CSS已验，1440/390已看；窄屏保留原顶栏横向滚动未重排。最终同SHA CI待验，必须继续核验并下载产物。首批PR15 dae2893 CI46659594784和DS163 3e39775 CI46660271480最终产物已核验，旧待验文字为历史。DS仍待人审发布，不能自审合并；vxtpl主树大量dirty，只读不覆盖。

用户批准AF03。Framework分支codex/framework-af03-ds-consumption叠加AF02，新增/shell/preferences adapter与/shell/tools preset两纯入口、4测试，210源测试/check通过；外壳/DS依赖/历史AF01来源未改。DS候选在D:/MyWebSite/vxture/vxture-design-controls分支codex/ds-af03-controlled-shell，PR163，head8799d6d；ControlledThemeProvider、controlled width/nav stable IDs、namespace/a11y、brand truncate/action4px、search/results/viewport、dock surface与单项工具公开。457测试/27Chromium/guardrails本地通过，完整CI/artifact待验。Figma原生模板/归属/新三件已改，未发布库。入口96-af03-controlled-migration.md、33-af03-controlled-shell.md、94-af03-verification.md。实际阻断DS发布规范main先review/merge/CI及版本发布，不能自审合并发包或写未发布registry/file路径。AF03整体未完成，B产品接线/C兼容清理待办；不把12差异标complete。当前必须完成两PR最终head CI与产物核验后如实汇报阻断。

用户批准AF02，分支codex/framework-af02-ai-contracts叠加AF01。新增packages/ai-framework private0.0.0仅/contracts，纯解析/状态机，无React/DS/App/Node/transport/工具。入口30-design/95-af02-ai-contracts.md、70-workplan/32-af02-ai-contracts.md、60-operations/93-af02-verification.md。scope双平面opaque+generation，事件seq/revision/16窗口/恢复屏障，model完成不代表成功；取消与确认本地请求独立于服务端快照，未知须原intent对账不重试，草稿scope隔离。25专项、离线tarball/TS/7Chromium/六变异八篡改有本地首轮结果，后续改动需全量重跑。完整同SHA CI与artifact核验并写output/af02/final-verification.json后才ready；AI server/UI/真实平台/vxtpl未实现不宣称通过，不自动下一批。release仍只App候选，AI完全private不发包。

用户明确批准 AF01，当前分支 codex/framework-af01-ownership 叠加AF00。入口30-design/92-af01-ownership.md、93机器台账、94 Figma快照、70-workplan/31-af01-ownership.md、60-operations/92-af01-verification.md。17来源（DS17/UI14/tokens6与App）、18模式唯一owner、12差异和AF03兼容次序已写；11个DS文件与干净DS提交29254ef一致。两Figma文件已实读，Legacy/旧md24说明有实例证据。pnpm check和181源测试通过，13专项含反例；最终PR同SHA CI及artifact须核验并写output/af01/final-verification.json，不借AF00绿灯。本批不改DS/runtime/CSS/Figma组件、不发布、不自动AF02；12迁移项仍planned，严禁称已修复。O02-05状态/ready/存储、O08-09穿透/重复视觉尤其需AF03落实。

AF00 本地 check 与168源测试通过，展示站20场景/三窗口/六反例通过且截图已看；4117已重启生产预览。packed第二消费者安装240秒超时，完整打包未验，必须记录失败并依最终同SHA CI，不借旧证据。验证入口60-operations/91-app-ai-verification.md；AF01仅完成DS17公共API首轮盘点，DS源码/Figma未审。

当前入口 30-design/90-app-ai-boundaries.md、70-workplan/30-app-ai-batches.md。用户同意独立 AI 领域框架与 app-framework 命名并授权推进。分支 codex/framework-app-ai-boundaries 叠加展示站；平台规范提案在独立 framework-app-ai-authority 工作区。两包实际更名，保留目录/ProductShell/CSS；AI 两包规划未创建。framework-boundaries.json + AST 检查和负向测试禁止跨域反向依赖/server 视觉依赖/相对逃逸。历史 pin/审计不改写；当前更名后的最终完整验证未完成，不能借旧 CI。

当前展示站入口40-implementation/91-developer-showcase.md，源码examples/developer-site，分支codex/framework-developer-showcase，叠加PF07的PR11。用户明确要求面向开发者的统一可交互展示，不能再交单一资源夹具。4117为统一入口，customer/operations各六页；复用ProductShell/DS导航面板/门禁/资源和真实前端写协调器，本地sample transport不连接平台。pnpm dev:showcase/build:showcase/start:showcase/test:showcase；root依赖+built dist别名，非packed验收替代。生产构建、20浏览器场景（12直达/面板/草稿/门禁/分页/写结果/三尺寸）、坏标题样式反例和五证据篡改已本地通过，164源测试通过；最终PR同SHA CI及artifact待核验。站点不进库tarball、无新DS组件/Figma页面、不改产品。截图output/showcase，4117生产进程保留方便用户预览；旧4116仅PF06资源页。

PF07最终ef4574c32c93b14ccf4801965525ed3ec687d074的CI46624385375全部成功，PR10 ready待人审；output/pf07/final-verification.json及ci-46624385375已核对两tarball、截图与source/packed/browser摘要，36源/packed集成、10packed Chromium、六源码八证据反例和全部既有回归通过。本地packed install超时保留失败，真实平台/step-up/ACK原子版本仍未验，下文待验是过程记录。

PF07最终评审入口PR10；60-operations/90-pf07-verification.md定义精确head退出。164源测试、36source集成与10source Chromium通过；local test:packed第二消费者install240秒超时记录失败。最终head CI必须通过所有既有回归及PF07 packed集成/浏览器/六源码八证据反例，下载artifact核对摘要/截图/两tarball，写output/pf07/final-verification.json并更新PR说明后才ready。以PR最终head检查及该运行记录判定最终工程结果，下面“待验”是过程记录，不能借旧绿灯。

PF07当前入口40-implementation/90-pf07-writes-events.md，来源87号pin，分支codex/framework-pf07-mutations叠加PF06。客户service票验签/限定scope、配发原字节HMAC/Redis inbox/seq/tenant/租约/恢复/ACK、有界对账、计量report outbox及收据后失效确认；员工grant/revoke/transfer+events、产品policy/Owner/step-up/audit前置和提交收据、CSRF/412/428/unknown与无自动重试客户端已实现。164源测试、36真实隔离Redis+签名mock接口集成及10功能Chromium首轮通过，六源码变异通过；最终packed/browser/八证据反例及完整CI待验。没有新视觉组件/Figma变更，纯协议fixture不是产品界面。写接口无环境scope，beta产品正式写失败关闭。ACK detail.seq平台不原子约束、生产step-up和产品业务事务/持久性/真实授权未验，不能宣称解决。无task grants/paid dispatch/gauge/governance。private0.0.0/planned不变，未改vxtpl/Karda。

PF06最终9987df26fd4a93f3794a326b9035e68d4a7f6f2b / CI46604155118全部成功，PR9 ready待人审；output/pf06/final-verification.json及ci-46604155118已核对三截图/两tarball和摘要。下述旧记录中的“最终待验”已由这次精确head结果补足；第三次local offline browser标准命令仍install240秒超时，未作本地通过。独立CI tarball生产预览4116成功，仅样本展示。

PF06入口40-implementation/80-pf06-resources.md及60-operations/80-pf06-verification.md，分支codex/framework-pf06-resources叠加PF05，PR #9。/resources纯契约、DS行/历史面板、同源协调器与固定只读路由已实现；员工context和usage/costs来源85号pin、Figma184:7523/86号快照。e2a6edd的CI46602484942全部成功：147源测试、16组源/packed资源集成、双平面三窗口/27偏好、四源码/三运行时/六证据反例及全部PF03/PF04/PF05/gates回归。artifact已下载到output/pf06/ci-46602484942并核对三截图与两tarball哈希、报告摘要，360/1440已人工看图。本地两次browser install240秒超时保留失败，手动offline安装后成功不冒充完整本地浏览器验收。最终文档提交仍需最终head CI，不借旧绿灯。客户gauge unsupported/历史未确认不虚构；员工resources.read/usage.read/costs.read产品policy+audit前后复核。真实平台授权/部署not-run，迁移PF08，private0.0.0/planned、人审与发布保护不变。

PF05当前入口40-implementation/70-pf05-shell.md，分支codex/framework-pf05-shell，PR8叠加PF04。新增/shell配置、/shell/react ProductShell及布局CSS，DS17面板/导航/偏好/Footer原生组合，G1–G9/32-24/18px/16-8-4/长区域/搜索scope隔离/双平面目录已实现。134源测试；首轮CI46592505700专项24模式27偏好5注入通过，追加六源码/六证据负向、IME/focus/compact/collapse/80px/短页/偏好隔离后须重验最终head，不借旧绿灯。Figma板168:7289八桌面模式，84号快照，HTML临时capture173:2已删，AI图像已转移；Figma不覆盖响应式/运行交互。local packed安装超时记录保留，后一次成功。产品工作树未迁移，release不变。

PF04最新入口40-implementation/60-pf04-workforce.md，来源83-pf04-source-pin.json。codex/framework-pf04-workforce叠加PF03-complete。独立createWorkforceApp/SessionClient、opr/operator严格claims、中央session/status实时检查、operations/access关联、产品policy permits+audit强制、requirePermission资源授权及revision前后核对、Owner完整members已实现。127本地回归，15集成与6浏览器（以最终精确head重验）；CI增加packed版本/证据6反例及Next员工HTTP，并必须重跑全部PF03。业务权限不复制Karda，owner/member不自动业务放行，写操作step-up/幂等PF07另做。live未验、产品迁移PF08、private/planned不变；主vxtpl/Karda未改。

PF03最新实现入口为40-implementation/50-pf03-rp.md，分支codex/framework-pf03-complete叠加PF03-runtime。客户Web Request/Response处理器、Discovery/JWKS/RS256/PKCE、Redis会话/租约/撤销/jti屏障、OBO+C2/席位、同源协调和草稿已实现。122本地测试、16组真实HTTP mock-IdP+Redis集成、10项Chromium功能通过（以最终head再验为准）；CI须重跑tarball版本+Next并校验证据/6反例。仍未真实平台授权/部署验收，vxtpl主工作树未安装未发布0.0.0，正式迁移PF08；不把fixture冒充产品迁移。release继续planned/private，原源码审计失败快照保持历史。缺真实环境只阻断E，不阻断离线功能和测试。

PF03继续实现入口：40-implementation/40-pf03-protocols.md。codex/framework-pf03-runtime叠加PR4，server新增CustomerProtocolRuntime、严格CommercialEnvelope、受控错误、Redis C2 Lua。110测试本地通过，真实隔离Redis7.4.11五场景通过，CI增加强制Redis测试。四缺口已在新库机制层覆盖，不改旧源码审计结果；vxtpl未迁移，JWT/JWKS/PKCE/SessionPort真实原子性和同源协调仍待C/D，真实平台E未验。不得把机制端口当认证中间件，产品必须验证JWT和票据/保有凭证，release仍planned/private。

最新PF03核查入口：60-operations/60-pf03-source-audit.md和61号JSON。25来源锁定平台7cd31f6（不是另一个旧平台工作树），产品82回归通过；7探针确认refresh runtime、S2S配置缓存、上游正文脱敏、C2缓存schema共4项抽取缺口；配额unknown另归PF06。探针真实执行产品TS但仅mock依赖；无真实平台授权、真实Redis、部署验收。CI只检归档证据及8项篡改拒绝。50号原先把缺环境作为整体停工理由过宽：A-D离线契约/工程可继续，E真实验收才依赖专用环境。保护和人审继续阻断合并发布，不能改readiness。当前分支codex/framework-pf03-audit叠加PF02，未改产品源码和发布状态。

先读根CLAUDE和docs地图。用户授权建立私有框架仓和发布review审批，未授权跳过human approval或公开仓。

当前仓库VXTURESTUDIO/vxture-framework，实际scope是@vxturestudio；design仍在vxture组织。框架是两个嵌入产品的库，不创建中心BFF/容器，不持有跨产品共享凭证。

release:prepare应该拒绝planned状态。不要为让bootstrap“绿”而把readiness全改true、取消private、伪造build或验收脚本。当前check/test只证明仓库治理骨架与防误发布机制。

下一步：首批PR人工review；组织套餐支持恢复后启用真实main/Environment保护，核验reviewer和触发人关系；PF00逐接口完整账本/支持矩阵确认后再PF01。发布保护缺失与未实现均必须保持阻断，不代审批。

PF00首轮能力台账、来源哈希、包入口决策、兼容候选与威胁矩阵已补；三份Karda文档及链接API已定向读取，非全文完整审计。所有接口live=not-run、readiness=blocked-for-extraction。完整schema/回调退出/平台发布版本与保护仍阻断；不自动开始PF01。

本轮Header用户修订优先于旧固定九组表述：常态九组，G4–G7可显隐/一个连续长组件区，G8固定按钮组，组内按钮及其功能可配置，搜索图标展开时导航收为图标，关闭恢复配置/焦点/dirty状态。仅设计契约，尚无UI实现。源码快照31份；70号审计发现Karda握手浏览器绑定不同于vxtpl，不能整套复制。PF00保留A01–A06开放项，未完成收口。

2026-12-01当前执行入口：70-workplan/20-pf00-closeout.md。G8不是任意动作槽，是固定按钮组，buttons定义id/labelKey/functionKey。T04完整wire、T07真实保护/独立review、T08真实环境证据仍开放；38份来源已核对。release预检现增加精确commit对应PR最终head人工批准检查和Environment防自审，仍未线上实测权限，失败关闭。

用户要求验证执行到底，不能只列待办。2026-12-01实际结果见60-operations/20-pf00-verification.md：既有测试59+71+11+15=156通过；额外missing-exp本地JWT反例失败（当前vxtpl verifyToken接受无exp）。5个本地拒绝HTTP分支通过。127地址服务可达，local session匿名/login503/access dev-open，production session两次socket失败，Discovery200。平台/产品注册及启用配置不足无法正向联调；release.yml在main404、GitHub保护403/空规则/review空，不能执行真实审批发布。pnpm verify:pf00复验并exit1报告阻断；不是发布SDK。

PF00最终收尾更新：missing-exp已修在vxtpl PR114/f0a80c1，源工作树只镜像两auth文件；独立工作树D:/MyWebSite/vxtureagents/vxtpl-pf00-jwt-expiry，离线frozen安装成功、定向21通过且远端所有checks通过。最新vxtpl85+Karda15+framework65=165选定回归通过。W05原“cost-context冲突”是错误审计（忽略M2优先级），已撤回；平台615ef150 router和当前M2都是context，22号pin+6负向检查锁定源；不改平台/Karda端点。最终工程checksPassed=true但整体not-accepted，只有实际身份环境/生产版本及GitHub保护/独立review外部阻断；不能冒充正式PF00通过，不能自审/合并发布。最新事实23号快照，21号是历史首次失败。

用户已明确授权继续PF01。当前分支codex/framework-pf01-boundaries从origin/main建立并快进纳入PF00；叠加PR以PF00分支为base，不合并未审基础。只做纯DTO、受控React状态、展示scope和Node-only边界，保持private0.0.0/planned。必须完成packed/browser/Next正反例及证据时效，初次TS解析与PostCSS审计问题已修待最终复验。

PF01本地最终复验已通过：81项、独立tarball/无React消费者/SSR/类型、esbuild和真实Next15生产构建+HTTP200，以及三种server客户端导入拒绝；证据检查和6项篡改拒绝通过，audit无已知漏洞，release:prepare按planned拒绝。见60-operations/30-pf01-verification.md。下一步只提交叠加PR并核验精确head远端CI，不自动PF02，不把PF00外部阻断改成通过。

PF01已提交PR #2，base为PF00分支，代码提交a86d5a3。实际远端CI已启动；后续以PR最新head结果复核，不用旧head绿灯替代。保持当前工作树与origin/codex/framework-pf01-boundaries一致、人工review待办，不自审/合并/发布。

PF01最终290d59c远端CI46482765414全部成功，证据artifact已归档。owner随后明确授权PF02–PF09连续执行到实际阻断。当前PF02分支codex/framework-pf02-gates从origin/main建立并快进PF01，draft PR #3 base为PF01。已实现受控GateCard/Page/Recovery、18客户+13员工状态与DS17真实消费，86测试通过。CI46490067728因DS_PACKAGES_READ_TOKEN缺失下载401，禁止复制本地带repo/workflow权限的凭证到GitHub；需专用读取配置。Next15新依赖Activity兼容问题按vxtpl pin4.12.3修复，gate fixture bundler解析已补待最终浏览器复验。Figma只原位修79:672到318×48及内宽，未完成全状态集。详见60-operations/40-pf02-verification.md。PF03–09没有开始，不绕过PF02退出或原PF00外部阻断。

PF02本轮最终a2cb6f6：86项/源契约4反例/packed/真实Next正反/边界/6证据篡改均通过。门禁浏览器上一轮124状态、18偏好、6运行时反例及桌面恢复通过后，768长品牌失败；已原生min-w-0/truncate修复。此前焦点边界已显式循环并由桌面复验通过，DS transition-all改等待动画结束严格比较。最后全量复验独立消费者install240秒超时，gates.json passed=false phase=install，不能当通过或拼接旧报告；Figma完整状态集也未验。CI46497149535继续DS401。两层真实阻断：专用DS CI读凭证、原PF00真实授权及保护；停在PF02部分交付，不自动PF03。详情40-pf02-verification.md。主vxtpl未修改，未合并发布。

Owner配置DS_PACKAGES_READ_TOKEN后，401已真实解除。固定CI ubuntu-24.04解决Playwright1.58.2不支持26.04；3f438c8修ShellBrand父/子flex-shrink使超长品牌真正可截断。CI46556132531全部成功，门禁186状态/27偏好/3窗口恢复/9坏样式反例及既有所有checks通过，私有artifact已下载截图已看。Figma共享卡148:1607、状态板151:6836，共31客户/员工实例，原子标题24、label-small/body-small12、姓名14、DS按钮48回读通过，快照80-pf02-figma-snapshot.json。Figma只中文桌面卡片，英文/响应式/偏好交互归浏览器专项。PF02工程验收可人审，未合并发布。已继续PF03开工核查：客户/员工本地配置均缺、local access仍dev-open、session/login超时、wire/部署未核验；Environment空规则/绕过、保护403、PR1/2无review。见50-pf03-readiness.md；DS不再是阻断，真实接入/发布前提仍阻断，不抽未确认认证链，不改vxtpl。
