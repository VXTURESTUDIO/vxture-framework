# PF02 验证与阻断记录

日期：2026-12-01。用户授权连续实施PF02–PF09直到阻断；当前停止推进后续批次的原因是PF02干净CI的DS读取失败，非工作量或缺少重复开工确认。

## 已验证

- 框架构建、仓库检查、86项既有与新增测试通过；包含18客户状态、13员工状态、两语言、跨平面拒绝、成员无计费动作、安全URL与身份槽位。
- DS消费源检查及4项负向源码检查通过；tarball消费者保持Node/RSC条件/SSR/类型通过，浏览器server导入拒绝有效；PF01真实Next正反构建与6项证据篡改回归已通过一次，最新PF02脚本变更后必须以新报告复验，不能沿用旧证据。
- 依赖audit没有已知漏洞。
- Figma既有产品文件2dlR42seWXdkTOrbqOJqNj，Frame/Gate/Entry19:487：按钮79:672替换当前DS发布xl实例，实测318×48px；原卡外宽400、内宽318保留，同组内容适配内宽。19:404截图已查看，未出现按钮超宽/截断。DS源按钮1111:32高48px。未生成全部状态集，不宣称Figma整批验收通过。

## 实际失败与处理

1. Next打包DS17时新解析react-resizable-panels4.27.0导入Activity，而Next15.5.29内置React canary无该导出。fixture按vxtpl锁定4.12.3后生产编译通过，依赖audit仍通过。
2. gate fixture缺少现代TypeScript模块解析，类型检查不能解析DS子路径。现与PF01一致明确bundler、strict及完整类型检查，未跳过类型错误；重跑结果以output/pf01/gates.json为准。
3. [PR #3](https://github.com/VXTURESTUDIO/vxture-framework/pull/3)首次[CI运行](https://github.com/VXTURESTUDIO/vxture-framework/actions/runs/46490067728)在Frozen workspace dependencies失败：DS design-tokens6.0.0下载401，NODE_AUTH_TOKEN为空。仓库与组织可用secret列表为空；缺少DS_PACKAGES_READ_TOKEN。保持CI失败，未skip、未复制DS源码替代正式包。

本地既有DS读取配置可以安装17.0.0，但读取权限检查返回gist/read:org/read:packages/repo/workflow，不是仅包读取凭证。未将该凭证转存GitHub、扩大共享范围或写入本仓。解除阻断需要为本仓配置仅有已授权DS包读取能力的DS_PACKAGES_READ_TOKEN（不要在聊天发送），或由包维护方提供等价正式跨组织访问方式。

## 当前未验与后续

PF02真实浏览器186组合、偏好27组合、恢复层/草稿/焦点和运行时负向检查仍以实际执行报告决定，未通过前保持未验；Figma完整预设集未完成。PR保持draft，框架无正式发布，vxtpl尚未迁移、原代码未删除。

PF03–PF09未开始：PF02退出条件尚未成立；原PF00真实平台注册/授权环境、员工契约完整性、独立人工review与私有发布保护亦未解除。不把这些工作改成fixture通过后声称真实接入已完成。

## 本轮最终复验

代码a2cb6f6：86项回归、构建/类型、DS源契约及4项负向检查通过；最新tarball Node/RSC条件/SSR/类型、esbuild边界、真实Next正反构建及6项证据篡改检查全部通过。audit无已知漏洞。本地与origin/codex/framework-pf02-gates一致。

门禁专项不能算通过。实际执行中发现并处理：DS transition-all导致偏好切换瞬态14/16px不同步，改为等待有限动画完成后严格比较；原生dialog在Tab边界未满足控件内循环，补齐首尾Tab/Shift+Tab循环；公开Header超长品牌在768px溢出，通过ShellBrand原生className/labelClassName提供min-w-0/truncate。没有删除断言、提高容差或改字号预期。

焦点修复后的上一轮实际完成124个状态/窗口/语言组合、18个偏好组合、6个运行时坏样式反例，1579px恢复重试/草稿/焦点通过；随后768px长文场景因品牌溢出失败。品牌修复后的最后一轮在独立消费者安装阶段达到既有240秒上限，ETIMEDOUT，尚未再次跑到浏览器；output/pf01/gates.json已保存passed=false、phase=install及输入/构建摘要。未增加超时容差，不能把前一轮部分覆盖拼成全量通过。下次解除环境阻断后必须从新tarball完整重跑186状态/27偏好/三窗口恢复与9个运行时反例。

最新代码远端[CI46497149535](https://github.com/VXTURESTUDIO/vxture-framework/actions/runs/46497149535)仍在frozen install以DS401失败，NODE_AUTH_TOKEN为空。PR #3维持draft。PF02是部分工程交付、验收阻断；Figma只修现有卡片按钮及内宽，完整预设集未做。没有修改vxtpl主工作树，没有迁移/删除产品代码，没有合并/发布。

## DS授权配置后的收口复验（覆盖上文历史阻断状态）

Owner已配置DS_PACKAGES_READ_TOKEN。实际远端重新安装DS17成功，原401阻断解除；没有读取或转存secret值。随后发现ubuntu-latest已升级26.04，与固定Playwright1.58.2不兼容；CI固定为其支持的ubuntu-24.04。门禁专项首次真实完整运行再次证实超长品牌溢出：ShellBrand默认flex-shrink:0，仅truncate无效。已通过原生className与labelClassName显式允许容器和字标收缩，不改DS字体或几何，未减少长文断言。

代码3f438c8的[CI46556132531](https://github.com/VXTURESTUDIO/vxture-framework/actions/runs/46556132531)全部成功：86项回归、严格构建、依赖audit、独立tarball/SSR/RSC/类型、真实Next正反构建、esbuild边界、证据时效/6项篡改反例，以及门禁完整186状态组合、27偏好组合、三窗口恢复/草稿/焦点与9个运行时负向样本。Chromium145.0.7632.6。报告与三张截图已从私有Actions artifact下载并检查，门禁报告passed=true。CI独立产物已归档，历史失败报告不抹去，也不拼接为通过。

Figma本批新增共享Framework/Gate/Card148:1607和31个状态实例（18客户/13员工），[状态板151:6836](https://www.figma.com/design/2dlR42seWXdkTOrbqOJqNj?node-id=151-6836)。保持嵌套DS按钮及原插图关系；标题绑定既有原子24px，欢迎/提示/范围分别使用label-small/body-small的12px，姓名14px，DS按钮48px。回读31实例全部通过400px/24px/48px及字体族检查，见30-design/80-pf02-figma-snapshot.json。已查看客户恢复、员工权限拒绝和完整状态板截图。此次Figma范围为中文桌面卡片；英文、三窗口、偏好及交互以真实消费者专项验收，不宣称新增全套Figma页面或像素完全一致。

PF02工程验收已通过，PR #3可进入人工review。仍无正式发布/合并，vxtpl未迁移。进入PF03前核查记录见50-pf03-readiness.md：DS读取问题已解除，真实客户/员工注册授权、完整平台wire/部署版本及发布保护是不同的后续阻断，不将本批UI通过误作认证实现通过。
