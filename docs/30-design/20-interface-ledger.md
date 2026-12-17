# 接口账本起点

来源：D:/MyWebSite/vxtureagents/vx-agent-vxtpl/portals/app/app。以下仅登记已存在入口，具体输入/输出schema、授权条件和版本仍须PF00逐条核对，不能作为已验收API承诺。

| 能力 | vxtpl来源 | 留产品/宿主 | 抽取前核对 |
| --- | --- | --- | --- |
| RP登录与回调 | auth/login、callback、logout、backchannel-logout；auth/lib | OIDC配置、可信origin与回调、Next cookies/redirect | PKCE/state/nonce、单次绑定、refresh并发与撤销、returnTo |
| 会话展示与事件 | auth/session、auth/events、session-events-client | 同源路由及认证cookie | 最小资料、单订阅、失效事件、不可用与未登录区分 |
| 产品准入 | api/access、entitlement/product-authority/workspace-authority | 独立产品code、业务API校验 | OBO和product-access响应subject/product/org/workspace |
| C2权益 | entitlement/platform-client/platform-resolver | 产品能力/资源键与业务规则 | envelope校验、45秒、缓存维度、事件失效与写入围栏 |
| S2S | lib/s2s-token | issuer/client/secret与平台授权 | aud/scope/mode/act、实例缓存、credential轮换和错票拒绝 |
| 配发和计量 | provisioning、usage | 产品secret、DB/DDL、计量生成时机和任务授权 | 原文签名、幂等/序列、事务、收据和重试 |
| Atlas/Runos | chat/atlas-client、runos/client | prompt、任务编排、资源授权与输入 | 已有SDK优先、OBO、outcome、不得重复计量 |

每行进入实施前必须补：权威契约位置、endpoint/method、可信身份来源、aud/scope/mode、请求和响应字段、权限与数据范围、缓存TTL/失效、错误/限流/重试、幂等、测试及真实平台验证状态。未知项标待核实，不能填假数据。

## PF00 第一轮核对

机器台账见 [21-interface-ledger.json](21-interface-ledger.json)，包含客户10组与工作人员6组能力及来源字节哈希。是部分能力盘点，不是完整逐端点schema。身份/范围/缓存/错误/资料来源和待核实项均显式记录。决策、兼容范围与阻断见 [40-pf00-decisions.md](40-pf00-decisions.md)。

`pnpm check:contracts`检查完整性与来源引用，不能证明字段语义或源码符合契约。核对当前工作树来源：

```powershell
pnpm check:contracts --sources D:/MyWebSite/vxtureagents/vx-agent-vxtpl D:/MyWebSite/vxturestudio/vxture-karda
```

此命令只读被列出的源码字节，任何变化都会失败；复查变化后更新快照，不能只为通过检查刷新hash。CI不持有兄弟私有仓，故只检查manifest完整性，不伪称源码新鲜度或生产版本已验证。
