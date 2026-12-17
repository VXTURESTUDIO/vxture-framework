# 客户与工作人员双平面边界

日期：2026-11-30。状态：PF00部分核对，未实现。依据平台product_260第10节。当前vxtpl客户真实接入与工作人员展示原型分开登记，不能把原型当workforce接入验收。

| 项目 | customer客户平面 | workforce工作人员平面 |
| --- | --- | --- |
| 使用者 | 客户成员与租户管理员 | 经授权的产品运营/运维工作人员 |
| 身份 | 本产品customer注册与已验证会话 | 独立workforce client与员工会话；Karda使用opr_主体，部署与注册仍待验证 |
| 范围 | 当前已验证组织/工作空间及产品权限 | 明确授予的产品/资源/租户范围，不默认全租户 |
| 准入 | 账号、组织/空间、订阅、席位和产品功能 | 员工有效性、产品操作权限、资源范围及必要操作级验证 |
| 门禁 | 18预设中适用集合 | 员工登录、拒绝、不可用等，不套客户订阅/席位 |
| 外壳 | 客户工作目录、组织空间 | 完整G1-G9、产品/环境/授权范围、运营/运维目录 |

两个安全平面不是同一session上的role开关。共用DS和框架组合，不共享权限结果。plane由服务端已配置入口/runtime固定，不能由浏览器参数切换凭证。产品、环境、issuer/client、plane按真实语义进入会话/事件/token/缓存/请求合并隔离维度；同站需独立cookie名，cookie path不是授权边界。SSO及全局注销仍遵循平台现行撤销契约。

客户owner不升级工作人员；工作人员无默认客户数据读取权。跨租户访问显式验证scope并审计真实operator、product、目标租户/资源、操作与结果；缺scope拒绝，不能以null workspace表达无限范围。客户tool票据与工作人员RP/ProductDelegation/执行/库存凭证不可互换（工作人员产品接入不自动等于L1 mgmt模式），失败不裸请求、不换其他产品凭证、不回退service。

高危操作的step-up执行位、证明、权限目录与审计以适用的现行契约为准，不用会话曾MFA代替操作级验证。product_250主要适用L1；product_251是归档指针，不能机械复制为L2/L3产品工作人员规范。客户数据、运营数据、缓存、草稿和持久化配置均按plane隔离；展示fallback不授权。

## 工作人员参考来源（owner提供，已定向读取）

Owner于2026-11-30指出已有工作人员接入案例在karda，当前先知悉、不急于实现：

- https://vxturestudio.feishu.cn/wiki/BLiew6NUnix96zkmJrTcmUJ3nab
- https://vxturestudio.feishu.cn/wiki/DQJ7wEy5WiZ6HSk1pmFcc9eKnQc
- https://vxturestudio.feishu.cn/wiki/PdH7wiLT7iKaehkwVqqcm5oanLd

已定向阅读三份文档与其链接的现行运营 API 参考，并对照 Karda 配置、session、access/members、execution/inventory 源码。来源快照、阅读范围及未决问题见21-interface-ledger.json；结论见40-pf00-decisions.md。完整schema、callback/退出链路、独立产品注册与部署验证尚未完成。不得把本地工作树或历史文档当生产证据，不复制产品特有权限。

## 实施前必须核实

正式注册/client/issuer/realm与回调；员工权限目录、资源范围和撤销；工作人员BFF的票据aud/scope/actor；step-up执行与绑定；跨租户接口及审计；同域/分域cookie和退出传播。未知字段保持待核实，不虚构端点。

## 安全负向验收

双产品×双平面×双环境：客户票据打员工API、员工票据打客户API、客户owner访问运营、无grant员工、撤销/越scope、跨产品/环境混用、错aud/client/realm/mode/scope/actor、step-up过期/错动作、CSRF/恶意returnTo、晚到响应、日志/序列化/打包泄密。断言以已核实字段为准；移除关键隔离校验必须触发测试失败。fixture不冒充真实workforce验收。
