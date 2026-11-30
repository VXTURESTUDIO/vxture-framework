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
