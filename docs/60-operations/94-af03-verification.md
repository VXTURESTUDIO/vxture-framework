# AF03 验证与阻断

Framework当前仅增加偏好adapter和工具preset纯入口，不接新DS、不改运行外壳及产品。pnpm check通过、210源测试通过。两入口加入实际packed消费者，必须在当前精确head完整CI运行，不能借AF02旧报告。保留所有PF/AF01/AF02/Next/浏览器负向检查。

DS候选PR163，本地457 system测试/新增8行为、type-check/lint/完整guardrails、27浏览器组合和scope/IME/viewport交互与坏gap注入通过。初次窄屏遮挡、品牌截断及关闭组可聚焦问题已修正后复验；不使用forced click。后续改动须重验。最终需核验DS两job精确head与下载controlled-shell产物、source摘要及截图；本地结果不代替远端。

Figma已实际更新并回读，未发布库；旧模板备份、组件key与原生引用保留。局部截图不是全库token/响应式验收。

实际阻断：DS发布规范要求已review合并的main及版本准备/审批，PR163尚未人审/合并发布。候选未正式发布前，Framework/vxtpl生产依赖升级无法完成；不写未发布版本、不用本机路径代替registry、不合并/自审/发布。AF03整体未验收，O01–O12状态逐项在96文档保留，不标已修复。

## 首批最终核验与续批

Framework PR15最终dae2893/CI46659594784全部成功，210源测试及既有packed/Next/browser/AF01/AF02回归，13报告摘要和三tarball已核对。DS PR163最终3e39775/CI46660271480全部成功，457 system+691 UI、13守卫变异、27浏览器组合及3截图摘要已核对。最终记录各仓output/af03/final-verification.json。PR仍未人审合并发布。

续批入口30-design/97-af03-isolated-candidate.md；候选与正式依赖分离，必须另验本轮精确head CI及产物。新增1项迁移漂移反例测试，211源测试和check首轮通过。候选夹具声明路径/主题setter类型的首轮失败已修；浏览器发现compact页面安全区56px误用，改为DS基础间距80px，待本轮完整复验。不拼接失败运行与旧报告。

候选复验过程保留：首轮把所有密度短线固定断言24px失败，实际DS `space-lg` 为compact/default/comfortable不同值；改为测量DS token并核对两个真实短线，未改DS值。随后54组合+3交互首轮通过及六篡改拒绝；追加四模式/两窗口与真实DS gif/png后再次完整重跑，以最终报告为准。

续批本地最终：211源测试/check通过；strict类型(skipLibCheck=false)、54布局偏好组合+4组交互通过，六证据篡改拒绝；customer1440/workforce390截图已看。output/af03-candidate/report.json记录58用例/6截图及JS/CSS/输入摘要。窄屏保留原顶栏横向滚动，未做移动端顶栏重排，不将document无溢出当作九组同时可见。完整精确head CI/产物仍须核验。
