# 初始保护核验

日期：2026-11-30。

| 项目 | 实测 |
| --- | --- |
| 仓库 | VXTURESTUDIO/vxture-framework，private，当前账号admin |
| 初始main | 空仓，仅README引导提交用于建立PR目标，后续实质更改走PR |
| GitHub组织套餐 | Free |
| Actions | enabled |
| package-release | Environment存在；保护创建HTTP422失败，当前protection_rules为空 |
| main保护 | API返回HTTP403，提示升级套餐才能为私有仓启用 |
| 正式发布 | 阻断，未执行 |

不存储token、secret或凭证。相关API状态不能靠本地工作流声明变成“已经保护”。套餐支持恢复后，按50-deployment/10-package-release.md设置并实测，再更新本记录。

本仓不清理其他仓/其他worktree的分支；只维护本轮feature分支与对应远端一致。main保持review前基线，待用户review后合并。
