# PF00 威胁与负向验收矩阵

日期：2026-11-30。以下是后续实现必须满足的测试设计，不是已经通过的测试报告。当前可执行检查仅是台账完整性、源码字节新鲜度及发布策略负向控制。

| 风险/攻击输入 | 预期拒绝与证据 | 批次 |
| --- | --- | --- |
| 产品A会话/票据放入B，或同issuer不同client | 验签、aud/client/product双向核对失败；不发送B权限请求，不借A重试 | PF03/04 |
| 客户owner访问员工入口，或员工票据访问客户API | 独立cookie/client/runtime，错误plane失败；UI隐藏不能替代API检查 | PF03/04 |
| 错aud/act/mode/scope/sub/org/workspace，响应scope不匹配 | 每字段反例失败；删除一个校验或缓存维度必须出现失败 | PF03/04 |
| 员工撤销、入口停用、owner缺失、平台503 | 每受保护动作实时核验；拒绝或不可用，绝不沿用旧allow | PF04 |
| owner读取内容/执行但产品未授业务权限 | 人员管理角色不授其他业务权；验证最终API拒绝并留最小审计 | PF04 |
| 名单翻页变更、重复subject、409、cursor循环、超预算 | 有界重读/失败；部分页不能被视作完整名单或批量删除依据 | PF04/06 |
| 并发refresh/注销后callback/切空间晚到响应 | 每会话锁和撤销围栏；旧scope结果丢弃，写操作不自动重发 | PF03/04 |
| 多runtime、环境切换、配置轮换、请求合并 | 产品×平面×环境全组合相互隔离；测试去掉键维度会失败 | PF01/03/04 |
| CSRF、跨Origin、恶意returnTo、重复state/nonce | 原浏览器绑定与可信origin/跳转白名单保持，拒绝重放 | PF03/04/07 |
| scope越租户、null workspace冒充全租户 | 明确资源授权；operator/product/target/action/result审计，不默认全局 | PF04/07 |
| 重复配发/计量、原文篡改、乱序/事务中断、收据丢失 | 原文签名、幂等/序列/事务/收据与缓存围栏保留，未确认不markFlushed | PF07 |
| 付费执行超时，结果未知 | unknown-outcome，不能自动创建新付费调用或改service身份重试 | PF07 |
| 库存profile缺失、stale、metric缺失、同时间不同值 | 未知不转0；逐metric准入；精确十进制；冲突/不就绪不能允许新调用 | PF06/07 |
| 秘密进入日志、错误、RSC props、示例或tarball | 静态扫描+构建/packed消费者+运行错误注入均无秘密或Node server依赖泄漏 | PF01/08 |
| 门禁/导航只import DS，实际尺寸/交互被覆盖 | 运行设计与浏览器证据门禁；三密度三字号/窗口/键盘；过期证据失败 | PF02/05/08 |
| 假readiness、缺review/保护、管理员绕过、错误SHA/hash | release fail closed；人工审批只由人类操作；发布同一已验产物 | 已有策略测试，真实平台保护未启用 |

每个 runtime 测试须登记输入、预期、实际、对应 sourceSHA 和运行方式。fixture 与真实验收分列，不能把 fixture user 或本地 development open 当成平台许可。真实环境缺失不允许为了出绿勾移除负向项。

PF01 最小建议范围：两个包构建/纯契约入口、server-only边界、类型和公开DTO schema、真实tarball消费者；先用无网络双产品/双平面/双环境fixture验证隔离。门禁UI与真实认证分别留后续批次，开工前确认范围。
