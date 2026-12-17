# CW03 · Framework页面留白全面走查

日期：2026-12-13。用户要求确认Framework页面是否全部完成CW02区域留白规范。本次从实际路由登记与检查项生成清单，替代此前仅13类页面的代表性抽查。结论限于本轮区域留白、宽度、边界与基本页面呈现，不等同于所有板块的业务功能已实现。

后续更新：本文当时开放的开发态水合警告已在HY01定位到根客户端Provider模块异步恢复时的ID树上下文，并以Provider外侧Suspense修正。当前本地开发验收与完整证据见[HY01根因记录](fw34-hydration-root-cause.md)；下文CW03开放状态保留为历史检查点，不代表HY01仍未实施。

## 结果及补漏

**当前登记的业务/展示页面均已完成区域留白收敛。** 全面走查发现并补齐两处遗漏：

| 遗漏 | 修复 |
| --- | --- |
| 运行状态页“最近观测”行额外`px-sm`，默认密度左右各缩进10px | 去掉行级左右padding，与页面标题及主要板块边界一致 |
| FormPageTemplate普通底部操作行额外`px-lg`，左右各缩进24px | 普通操作行不再加左右padding；独立sticky表面保留其组件内部padding，顶部间距及按钮间gap保留 |

未添加FW私有留白组件。继续由DS ShellContentRegion负责区域四周24px/窄屏16px，左侧导航使用其导航轨道配方，右侧56px标题及滚动body采用统一横向边界。DS Card等组件内部padding与独立结果阅读宽度属于组件语义，不当作页面外层留白移除。

## 覆盖清单

| 页面范围 | 实测数量及结果 |
| --- | --- |
| 用户端、运营端及布局样例 | 与frame-registry同源；覆盖工作台、业务空间、最近活动、空间设置及分组、运营11个导航页面、列表/详情/编辑、帮助/辅助入口 |
| 接入及验证 | 五个接入域、全部8个真实检查项对应的验证子页、默认入口；检查右侧进展面板与折叠后的布局 |
| 首页状态/工作记录 | empty/loading/anonymous/locked/unavailable，6条样本详情及不存在记录 |
| 历史参考 | 双端overview/shell/gates/resources/writes/integration/资料入口，加配置别名及独立组件页 |
| 上述业务/展示矩阵 | 共72个具体路由/状态×1868px与390px两视口=144组，最终几何检查均通过。内容根padding为0；区域四周间距正确；可用内容宽度遵守上限；导航组无重复左右padding；右侧区域与标题对齐；无主内容横向溢出或业务Footer |
| 公共入口/门禁 | 两端2个入口+31种门禁状态，桌面与窄屏共66组通过；公共内容1440px上限，Card416px/560px最小尺寸按可用空间收缩，Header/Footer保持公共配方 |
| 本地准入流程 | 两端access与callback共4个观察点通过；匿名到本端门禁，本地样本回调后进入本端overview。不是实际身份平台联调 |
| 其他参考页面 | 两个AI开发fixture的dock/page切换与两个HTML工具页，共4个页面通过基本呈现检查；其独立窗口及文档布局不套业务正文1440px配方，也未执行AI消息提交或任何真实写入 |

清单文件为`output/content-regions/walkthrough/manifest.json`。业务最终采用矩阵在`accepted-matrix.json`，含144组详细几何；公共66组在`public.json`；流程/参考在`flows-and-references-final.json`。静态根容器、页面配方与残余padding也已定向检查。报告按当前登记页面及明确状态统计，不将任意查询参数组合虚增为页面数。

已实际查看桌面编辑页和窄屏设置页截图，补充保存首页、运行状态、基础配置、工具验证面板：`output/playwright/fw-audit-0.png`至`fw-audit-5.png`，以及`fw-audit-settings-mobile.png`。窄屏设置页当前保持原有设置分栏，属于功能布局配方，不存在重复外层padding；是否改成另一种导航交互不属于本轮留白验收。

## 工程证据与未关闭问题

- `pnpm check`、284项源码测试、33项React测试、严格候选构建、内部展示类型检查通过。七个实际候选tarball公开导出/SSR消费通过；外部依赖采用链接提供，不冒称全新registry安装。日志在同目录`check.txt`、`source-tests.txt`、`react-tests.txt`、`showcase-types.txt`、`packed.txt`。
- 本轮只修改两个FW页面配方，DS候选沿用CW02的`output/content-regions/engineering/design-stage.json`。FW基线仍为`775b0d789e5313c6110df37f649527416a4fef20`上的未提交工作树；没有本轮提交或CI，不借历史结果作为本轮验收。
- 首轮批量期间4117开发预览发生进程重启，造成部分连接拒绝/导航中断，以及独立组件页在样式加载完成前被错误测量为无padding。这些失败原样保留。最终等待完整加载后重跑受影响的页面组，最终矩阵全部通过，不能将首轮失败称为通过。
- **开发态水合警告仍开放1项**：批量加载及独立重复刷新均观察到React/Base UI自动ID的SSR/客户端不一致。`console-recheck.json`、`console-with-boundary.json`保留复现；试加Suspense边界仍可复现，已撤回该无效改动，没有添加新警告屏蔽。该问题不改变本轮区域几何结果，但当前不能宣称所有页面运行问题清零。需单独定位开发态SSR/客户端ID一致性并验证，而不能仅用一次无警告刷新关闭。
- DS全库预览覆盖的5个既有缺口沿CW02跟进，本轮没有把它们混同为Framework页面留白遗漏。

本批区域留白待办0；新增运行问题1项单独开放，业务功能占位仍按原计划跟进。未提交、未发布，原AF03/AF06/PF08/PF09仍4个主批次，人审、真实平台及产品采用状态不变。
