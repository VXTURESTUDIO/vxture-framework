# HR07–HR08 · 首页业务双栏、推荐与安全区

2026-12-15，本地修正完成。首页下部采用同一三列网格：左业务区跨两列、右业务区占一列，与上方三张工作卡对齐。1579视口内容1440，左949.328、右458.656、间距32。标题移至Card外，工作进展/值得关注/相关智能体均使用DS SectionHeader h2/text-heading-default，与最近工作一致。

业务内容由产品传入WorkspaceBusinessPanels的两个插槽，示例为同源工作状态与关注项；空态0、未知“—”，不造销售目标。推荐列表由WorkspaceRecommendedAgents接收产品已接入智能体，目前只有小影，点击打开现有AI面板，不自动dispatch。快捷菜单仍为可选积木，默认首页不堆叠两个菜单。

DS原ShellPageContainer已有pb-6xl，默认80px；前轮48px取错刻度，现唯一ContentWidthContainer→ShellContentRegion safeBottom恢复6xl与设备安全区最大值。无页面重复padding或footer。最终桌面与390窄屏实测80，窄屏无正文横向溢出。

现场捕获AsyncMetadataOutlet的network error，刷新恢复，未捕获原请求中断，不把疑似重编译原因称为完全复现。内部展示站改为阻塞式metadata，标题/favicon随首HTML，双端差异保持。最终布局调整曾漏CardContent导入，React/类型/现场捕获并补齐，失败日志保留；最终重新检查通过。

336源码、46React、DS宽度5、DS两包及FW严格候选七包、宿主源码类型通过。现场浏览器记录包含最终桌面/390几何与无错误，较早768/详情/AI/空态/锁定/组合/运营metadata结果分别注明范围。未伪称完整生产或当前全部交互矩阵。无新CI、平台写入、发布、产品采用；DS既有31失败保留。

[首页](/frame/overview) · [组合预览](/components#home-blocks) · [精确来源与结果](fw50-home-business-panels.json) · [全部批次](fw38-system-batch-register.html)

S0提案已交付；EG01、S1、S2、S3、S4、S5本地完成；S6仍1阶段4项验收。AF03/AF06/PF08/PF09原4项开放，与S6重叠不相加。基线775b0d7未提交输入由hash绑定。HR06历史48及HR07早期平分版本不再作为当前设计。
