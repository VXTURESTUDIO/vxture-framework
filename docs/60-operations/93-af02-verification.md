# AF02 实际验证与退出

范围：新AI包仅纯contracts，App/DS/UI/平台权限均未改。状态机和结构解析不等于生产授权或AI功能可用。

本地最终已执行：frozen离线workspace安装、pnpm check、TypeScript构建、206/206完整源测试（含25专项）；独立真实tarball离线安装、同25测试、无React/DS/App、类型正负消费者、7 Chromium场景、六源码变异与八证据篡改检查均通过。任何后续源码/测试/门禁变更都需要完整重跑，最终以精确head CI+artifact为准，不拼接旧报告。

初次使用pnpm exec node直接启动专项脚本缺少npm_execpath，按要求失败；改由正式pnpm test:ai-contracts运行，未放宽工具检查。该初次失败不作为包验收结果。

最终必须通过pnpm check、完整源测试、AF02实际packed/browser/变异及所有既有AF01/PF/Next/展示站回归。下载artifact核对所有报告input/build digest、AF02 bundle与新AI tarball、既有两App tarball，并核验head/本地/远端一致；最终写output/af02/final-verification.json、更新PR后再ready。

AI包未发布，不进入现有release候选；AI-server、transport、存储、生产幂等、工具/模型、UI/Figma、真实平台与vxtpl消费均not-run/not-implemented，不以mock或纯状态机声称通过。人工review与发布保护保持独立阻断，不自审合并发布。
