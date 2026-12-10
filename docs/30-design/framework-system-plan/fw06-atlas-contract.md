# FW06 · Atlas 合同绑定和错误机制（源码，未验证）

本模块参考Atlas供给方 `runtime/request-contract.ts`、`runtime/contract.ts`、`runtime/runtime.errors.ts`、`runtime/runtime.service.ts`，没有改动参考产品。

## 当前源实现

- `atlas-contract.ts`：AtlasRuntimeError只保留runtimeCode、retryable、requestId和retryAfterMs，不携带上游message/provider载荷。JSON错误体有64KiB上限，使用同一transport lease的超时与范围校验。5xx生成命令仍为unknown_outcome，retryable只是供给方分类，不自动重试或报告二次用量。
- `snapshotAtlasContract`：复制并冻结合同数据，复核c1内容SHA256前12位指纹（code-unit排序路径/字段，保留规则及errorCodes原顺序），拒绝未知scheme/不一致指纹。没有复制一份固定错误枚举表，错误词汇和retryable可由合同画像约束。
- `assertAtlasRequestContract`：执行always/oneOf/requiredWith存在规则。必须在宿主vault添加可信tenant/workspace/application归属之后校验，避免Framework接收浏览器自报身份。仅存在规则，不冒充完整业务schema。
- `createRegisteredHttpBinding(host,{atlasContract})`：可装配同一合同画像，在真正fetch前检查最终授权请求；缺少必填归属或不完整application归因时本地拒绝。默认兼容旧调用；没有传画像的宿主尚未启用动态合同校验。
- `createAtlasClient(transport,expectedContract)`：可装配同一画像，验证HTTP错误与SSE错误的code/retryable；显式contract()读取也核对c1指纹。不会在页面渲染时偷偷读取合同或执行模型请求。
- chat、A1/A2/A3在首次await之前快照业务输入。修复输入数组在网络等待期间被修改后，响应校验使用另一份候选/页数的问题；畸形null候选、空图像等失败为invalid_input。
- SSE新增明确terminal字段。权威源码定义 `UPSTREAM_FRAME_UNPARSEABLE` 是可恢复的单帧错误，继续读取后续usage/done；其他error终止。done后不接受额外事件；成功仍必须done+[DONE]。每个数据帧再次检查scope，避免同一网络chunk中yield暂停后范围变化还输出旧帧。
- Runos同步修正manifest版本列表、args、枚举输入/options的等待期间变更，未扩展协议或成本主体能力。

## 装配与待完成

同一host实例需向HTTP binding与Atlas client提供相同的可信合同快照。取得/更新画像应由明确的接入诊断或宿主启动策略触发，不由每个展示页面触发；当前没有接入产品自动更新/失效策略。合同变化时不悄悄放宽未知字段或错误分类。

解析、JSON/SSE、embed/parse/rerank、错误画像均只达到源码实现层。没有运行测试、类型检查、构建、浏览器、真实Atlas请求。未确认实际重定向/网络失败/半流/任务归因/成本主体及消费者兼容；完整请求schema超出供给方存在规则的部分继续由专用输入校验与上游最终验证共同保证。不得据此宣称Atlas全集通过。
