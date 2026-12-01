# AF02 执行清单

用户批准 AF02，分支 codex/framework-af02-ai-contracts，叠加 AF01 PR13。只实施纯契约与状态机；不自动进入 AF03/04/05。

| 项目 | 交付 | 验收 |
| --- | --- | --- |
| 领域边界 | App/AI 独立；产品/BFF 适配与授权职责 | 95-af02-ai-contracts.md、现有边界门禁 |
| 双平面scope | product/deployment/plane/opaque key/generation，无workspace强制项 | 跨产品/部署/平面/代际与晚到事件反例 |
| 纯实体 | Conversation/Message/Artifact/Confirmation/Run/Draft严格解析 | 字段/版本/大小/冻结/假数据反例 |
| 运行/事件 | 单调seq/revision，近期去重，缺口阻断，对账恢复 | 全状态转换表+冲突/终态/游标反例 |
| 确认/取消 | 本地请求与服务端快照分离，expiry/intent/版本绑定 | 超时未知/过期/取消竞争/重复提交反例 |
| 发送/草稿 | 同scope草稿、stale阻断、未知结果不重发 | 收据绑定scope/version/intent |
| 包与独立消费 | private0.0.0 ai-framework仅contracts，无依赖 | offline tarball、无React、TS、真实Chromium |
| 防弱化 | 六源码变异、八证据篡改，加入CI | scripts/af02、25专项测试 |
| 最终收口 | 完整同SHA CI、下载artifact及报告/三tarball哈希核验 | 60-operations/93-af02-verification.md |

没有新视觉，因此不创建AI面板/Figma占位冒充交付；没有真实模型/工具/服务连接。server与UI留后续获批批次。
