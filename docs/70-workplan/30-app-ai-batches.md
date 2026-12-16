# App / AI 边界推进批次

> 本轮 Framework 系统规划与详细实施跟踪：[HTML 主入口](../30-design/framework-system-plan/index.html#overview) · [批次与进度](../30-design/framework-system-plan/index.html#tracking) · [决策记录](../30-design/framework-system-plan/index.html#records)。原 AF/PF 历史证据与主批次计数继续保留；本轮未执行统一检查。

最新跨计划进度与强制交付汇报见[34-progress-and-reporting.md](34-progress-and-reporting.md)：当前AF04/AF05工程验证通过；AF主线剩AF03/AF06，加原PF08/PF09，共4个未收口执行批次。下表和专项保留阶段记录；工程验证、人审、发布、产品消费分别判定。

用户已同意独立 AI 领域框架与 app-framework 命名，并明确批准 AF01。当前 AF01 审计与迁移契约；每批形成独立 review 和验证结果，不替代既有 PF 验收及发布阻断。

| 批次 | 交付与范围 | 退出依据 | 状态 |
| --- | --- | --- | --- |
| AF00 | 平台职责修订、四包目标、两包更名、边界门禁、展示站身份 | 源测试、packed、Next/browser、展示站、同 SHA CI 和人工 review | PR12 工程验证通过，人工 review 待办 |
| AF01 | DS/App 现有面板/导航/偏好/Header/Footer 逐项归属清单；API/兼容方案 | 每项唯一 owner/公开扩展点/迁移依赖，无复制或 CSS 内部覆盖 | 18 模式/12 差异、源码/Figma 回读、机器门禁已完成；以最终同 SHA CI/产物核验退出 |
| AF02 | AI 纯契约、双平面 scope、状态机、事件、确认/取消/恢复 | schema/状态转换/威胁正反例，产品适配协议 review | 已获批准；contracts-only实现与25专项/实际packed/browser/变异，最终同SHA验证后退出 |
| AF03 | 经 AF01/02 确认的 DS 通用视觉缺口，Figma/HTML/代码 | DS 组件全状态、键盘/偏好/响应式，不带平台/AI 业务 | 候选已验证，用户要求DS发布暂缓；整体未收口 |
| AF04 | AI 受控 UI、显式 sample、停靠/抽屉/整页一致内容 | scope/草稿/焦点/关闭恢复/流状态浏览器正反例 | PR17/28cbd2b/CI46691290294工程与下载产物已核验，待人工review |
| AF05 | AI server 运行/订阅/取消/恢复端口及产品安全适配 | packed/no-React/browser拒绝；真实隔离、幂等、未知结果无重试 | PR18/c1530d2/CI46710297904与下载产物核验通过，待人工review；见36清单 |
| AF06 | vxtpl 真实组合、删除重复实现、设计同步、开发文档 | 产品场景/本地与远端同 SHA；真实平台未验项明确登记 | 待开始 |

每批仅发布受影响包，产品精确升级；AI 单独更新不得触发 App 版本变更。四包发布仍等待真实保护/人工 review，不创建额外集中服务。工作人员仅复用经确认协议，Karda 案例不当作通用权限模型。

AF00 实际验证以本分支的命令输出及 PR 最终 SHA 为准，历史 PF07/展示站绿灯不能证明更名后通过。目录名与 ProductShell 公共符号暂留是刻意缩小迁移范围，记录在 90-app-ai-boundaries.md。
