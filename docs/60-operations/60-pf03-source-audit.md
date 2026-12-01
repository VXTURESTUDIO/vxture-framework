# PF03 客户接入源码核查

日期：2026-12-01。范围为参考源码、模拟依赖和既有回归；不是通用认证实现交付，也不是线上安全测试。机器快照见[61号证据](61-pf03-source-audit.json)。

## 已执行

- 锁定25个输入文件的Git HEAD、工作树原始SHA256及LF归一化SHA256。产品工作树包含未提交改动，HEAD不能单独代表此次审阅版本。
- 平台使用`framework-pf00-authority`工作树，HEAD为`7cd31f61fe69cf7d633cd1617fbe9c89eb3ae7f6`。另一个平台工作树较旧且有未提交修改，不能以其缺少router判定平台没有接口。
- 产品认证、会话、准入、商业模型、草稿与S2S定向回归82项通过，0失败、0跳过。
- 在实际产品TypeScript模块上运行7项离线探针；依赖和fetch使用固定fixture，不访问真实IdP、不使用真实凭证。
- 证据一致性检查及8项篡改拒绝检查进入仓库测试。CI检查已归档证据，不声称在CI重新运行了缺少兄弟仓库的源探针。

## 不能原样抽取的四项

| 项目 | 实际复现 | 框架修正要求 |
| --- | --- | --- |
| 刷新并发隔离 | 相同client/session、不同issuer与存储实例，第二实例共享第一实例刷新结果 | runtime实例持有inflight，存储键包含部署/issuer/client命名空间，不能共享模块单例 |
| S2S缓存隔离 | 改变issuer/client配置后，相同subject fixture命中旧client票据 | runtime和配置/凭证代际隔离；缓存按audience、scope、mode、可信subject指纹划分 |
| 错误正文泄漏 | 模拟上游任意正文进入异常message | 映射受控code/status/retryable，禁止上游正文、票据和凭证进入对外错误及日志 |
| C2缓存schema | 相同workspace/product但缺少必填字段的缓存被返回 | 对缓存与网络统一解析完整schema；损坏缓存失效重载，不能只比scope |

前两项是单产品代码推广到多runtime时的边界缺口，不是已证明线上跨产品攻击。C2缓存由服务端控制，当前结论不是公众可以任意写缓存。

## 保留的语义与接口边界

| 链路 | 当前源码依据与要求 | 尚未证明 |
| --- | --- | --- |
| RP登录/回调 | PKCE S256、state/nonce、浏览器绑定和原子消费；JWT RS256/issuer/audience/exp、subject一致；opaque HttpOnly cookie，token仅服务端 | 实际注册、Cookie跨部署策略、IdP及JWKS轮换 |
| 刷新/撤销 | Redis租约、旧refresh CAS、撤销写入屏障；临时失败不视作用户退出；backchannel校验事件/时间/aud/jti/sid | 真实Redis脚本原子性、跨进程刷新与撤销竞态 |
| C2 GET `/platform/entitlements` | workspace/product绑定，45秒商业缓存及失效写入围栏；允许产品/空间共享商业视图，不能把个人席位缓存进去 | 平台已部署版本、完整错误/限流矩阵 |
| 席位 GET `/platform/product-access` | 仅当前产品用户OBO；身份上下文来自票据，无query选择器；核对product/org/workspace/sub/allowed；no-store | 实际授权/撤销与租户切换联调 |
| 名册 GET `/platform/product-roster` | 平台router仅cursor/limit，分页绑定org/workspace/product/version；产品现行调用limit=10并返回摘要 | guard全链审计和真实权限；不能把router的service支持当成产品应自动降级service |
| 同源协调 | 产品承接路由；SSE和准入pending不能复制模块全局单例；切换scope取消旧请求/丢弃晚到结果，草稿不自动重放 | 双窗口事件、网络恢复、真实切换及浏览器验收 |

C2失效期间旧回复被丢弃、重新读取的模拟探针通过；未运行真实Redis。另一个正向探针确认bundled且无tier时UI=false、data=true；这只验证商业两轴，实时assigned席位仍是额外服务端条件，并未被此探针证明。

第7项发现配额缺失数值落成0，属于PF06 ResourceSnapshot的unknown适配议题。不能为修资源显示而静默改变商业门禁含义，也不将其混列为PF03阻断。

平台固定工作树没有依赖安装，本次没有运行平台router测试。接口来源是源码证据，不代表已发布版本。真实授权环境、双平面线上联调、生产一致性均未验证。

## 可执行的后续小批次

1. PF03-A：将上述wire、错误和缓存规则固化为端口及严格解析器；不创建新平台接口。
2. PF03-B：独立runtime、S2S缓存、脱敏错误、C2缓存校验，以四个复现作为修正前后反例。
3. PF03-C：受控模拟IdP与真实临时Redis验证PKCE、刷新并发、撤销、存储失败；再抽RP机制，路由和配置留产品。
4. PF03-D：实例化同源协调器，验证scope切换、SSE、草稿和晚到响应，再接vxtpl适配。
5. PF03-E：专用已注册产品环境完成正向和拒绝链路，核验平台部署版本，补浏览器与消费者证据后才能宣布纵切验收。

缺少真实配置阻断E及真实验收，不阻断A-D的离线工程。独立人工review与GitHub保护阻断合并/发布，不能当作停止源码核查的理由。

本地重跑：`node scripts/verify-pf03-audit.mjs <product-root> <platform-root>`，依赖产品现有tsx和测试依赖；默认路径是本次工作树。生成`output/pf03/report.json`与回归日志，当前返回1是明确“不可直接抽取”，不是82项回归失败。修复后须重新审阅证据与检查契约，不能改旗标冒充实现验收。
