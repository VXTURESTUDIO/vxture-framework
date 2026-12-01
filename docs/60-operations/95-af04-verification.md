# AF04 验证与交付记录

本批实现 AI 领域受控内容和 App 通用辅助宿主，使用正式 DS17/UI14/tokens6，不依赖尚未发布的 AF03 DS 候选。设计与来源见 30-design/98、99，执行清单见 70-workplan/35。

## 验证边界

- 源码：仓库检查、220 项测试；包括纯契约/控制器与 React、DS、App 的反向依赖拒绝。
- 独立实际 tarball：严格 TypeScript（skipLibCheck=false）、8 组控制器测试、3 组源码变异。
- Chromium：三呈现保持草稿与主页面、DS 两档宽度、IME/换行/同步提交锁、未知结果不重发、双平面清空与重验、历史搜索、不可信文本、确认过期、取消不等于完成、焦点与滚动行为；另测 3 窗口 × 3 呈现 × 3 密度 × 3 字号。
- 字体由正式 DS fonts.css 加载；隔离夹具内嵌实际字体字节，禁止把返回 HTML 的字体请求当作已应用字体。
- 坏按钮高度注入必须被拒绝，7 组证据篡改必须被拒绝。最终以精确 head 的 CI 和下载产物为准，运行前的文档不是通过证据。

## 保留失败

本地曾出现私有包 registry404、独立安装240秒超时、import-only入口被 require.resolve 查询、TAP格式、Dialog 动画中间值、按钮 min-height/transition 导致坏样式探针未生效、修改输入导致证据过期。均未作为通过。修正安装来源/断言时机/探针后须完整复验，不拼接旧报告。

## 设计和预览范围

Figma 三个原生 DS 状态为 review、empty、unknown，快照 99-af04-figma.json。并非所有运行状态、响应式和偏好都已有 Figma 稿；相应运行行为由浏览器专项验证。4118 是源码开发者样本，不是产品接入或实际 packed 消费者；正式打包验收另外执行。开发者站新增 /ai 页面，最终生产构建由 CI 核验。

## 尚未交付

模型/工具/上传/语音/持久化/真实授权与业务事务未实现；本批仅提供安全的受控端口和组合。yucer 仅 fetch/read，vxtpl 未迁移。AF05 server、AF06 产品迁移、PF08 全面验收、PF09 发布仍待执行；AF03 发布继续暂缓。所有包保持 private0.0.0、release planned，不自审、合并或发布。

最终同 SHA CI、产物摘要、截图与 tarball 核验归档到 output/af04/final-verification.json；该文件不存在或不通过时不能关闭 U6。

首个完整CI46686426562中AF04专项通过，但开发者站Next类型检查失败：只配置webpack alias，遗漏AI包的TS paths。此次是本批集成遗漏；补齐paths和指纹范围，新增/ai生产浏览器场景，不能以UI专项通过替代全CI。

本地展示站生产build另一次240秒超时，未当本地通过。远端8ae3d14/CI46688699231两个job成功；14报告、21截图、AI/App/server与正式DS重打包产物摘要和精确Git输入已核对，产物ID15508734875/15509862522。/ai生产类型与确认样本由展示站第21用例验证。归档output/af04/final-verification.json。最终文档提交仍需精确head CI，未人审、合并或发布。
