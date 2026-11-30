# Agent工作入口

先读根CLAUDE和docs地图。用户授权建立私有框架仓和发布review审批，未授权跳过human approval或公开仓。

当前仓库VXTURESTUDIO/vxture-framework，实际scope是@vxturestudio；design仍在vxture组织。框架是两个嵌入产品的库，不创建中心BFF/容器，不持有跨产品共享凭证。

release:prepare应该拒绝planned状态。不要为让bootstrap“绿”而把readiness全改true、取消private、伪造build或验收脚本。当前check/test只证明仓库治理骨架与防误发布机制。

下一步：首批PR人工review；组织套餐支持恢复后启用真实main/Environment保护，核验reviewer和触发人关系；PF00逐接口完整账本/支持矩阵确认后再PF01。发布保护缺失与未实现均必须保持阻断，不代审批。
