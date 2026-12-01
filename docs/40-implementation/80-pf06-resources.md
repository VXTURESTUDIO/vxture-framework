# PF06 资源只读

## 边界

框架提供资源 DTO、同源读取协调器、DS 只读面板和固定服务端读取方法。产品配置指标目录、文案、路由、凭证和员工权限策略。资源读数不授予权限，不改变 PF03 商业准入解析，不提供充值、扣费、配额修改或员工执行授权。

客户资源来自当前已验证工作空间的 C2：limits 显示上限，quota_pools 精确求和剩余量。每次读取前后均验证会话、OBO、产品、工作空间及实时席位。缺少指标是 unknown；0 是真实零值；limit=-1 是 unlimited。客户本地 gauge 缺少统一协议，返回 unsupported；客户历史接口未确认，因此不提供虚构路由。格式损坏的 C2 仍按原准入契约失败关闭，不能用展示 fallback 绕过授权。

工作人员使用独立客户端的 `/oidc/operations/context`、`/oidc/operations/usage/query`、`/oidc/operations/costs/query`。固定产品与环境来自服务端配置。每次读取前后均执行中央会话、实时产品关联、本地 permits 和强制 audit；关联 revision、角色、session ID 或 token 变化即丢弃结果。所需本地权限分别是 resources.read、usage.read、costs.read，resource=null 表示本产品范围；Owner 身份不自动放行。execution_available=false 不阻止已授权的历史读取。

来源为 85 号源码锁定，平台 7cd31f6；不是实际平台部署验证。

## 接入

```ts
const resourceMetrics = [
  { metric: "credits", label: "AI credits", unit: "credits", kind: "counter" },
  { metric: "members", label: "Members", unit: "people", kind: "limit" },
] as const;
// Supply resourceMetrics to the existing createCustomerApp/createWorkforceApp config.
// Credentials, Redis and staff policy remain product-owned ports.
```

产品可以将 `app.handleMounted(request)` 挂在同源 BFF，也可直接调用 `app.resources(request)` 和仅员工平面的 `app.history(request, kind, query)`。默认 GET 路由为客户 `/api/resources`，员工 `/api/operations/resources`、`/api/operations/usage`、`/api/operations/costs`。资源路由不接受查询参数；历史只接受时间、筛选、limit 和 cursor，拒绝身份选择器与重复参数。没有写路由。

前端 `/client` 的 createResourceClient 固定平面；从已验证会话快照取得 scopeKey 后 enter，再调用 resources/history。监听产品原有 session 变化，匿名时 clear、切换时 enter、卸载时 dispose。每实例请求合并、8 秒超时、429 退避、取消和 generation 屏障防止旧回复回填；协调器不替代服务端权限。资源 scopeKey 与原 session DTO 完全相同，未暴露 subject、org、workspace、token 或凭证。

`/resources/react` 的 ResourcePanel 由 ShellPanelSection/Row 组成；HistoryPanel 使用同一行组件、DS EmptyState 和默认 Button。组件不覆写 DS 字体、密度或内部间距。产品传入所有操作/状态文案、分页回调；不是新造租户/用户面板。ProductShell 的 scope.resources 可嵌入资源面板，仅在报告平面和 scopeKey 与当前已登录快照一致时显示，旧范围读数不会进入新范围面板。未传资源时原 scope.rows 保持可用。

## 数据语义

- 读数 loading/ready/unknown/unavailable/unsupported 分开；未知不填 0，不绘制假进度。
- 十进制字符串保留精度；客户平台原生数字安全范围内转换，池求和使用 BigInt 定点计算。超出安全范围失败，不伪造精度。
- observedAt 只用来源实际提供的观测时间；当前资源接口未提供时为 null。receivedAt 仅是本次响应接收时间，不冒充观测时间。
- 员工 context 必须是完整配额页，nextCursor 非 null 失败，不能把第一页当完整目录。
- 历史一次最多 100 条，nextCursor 明示后续页；不自动抓取无限历史。产品控制下一页和页栈，不能宣称本页就是全部历史。直接重复 cursor 的响应被拒绝。
- 用量记录核对产品/环境/任务/提供方/时间范围，投影最小标识和 measurements；metric 筛选选择包含该指标的记录，不删改记录中的其他 measurements。
- 费用按币种保留 confirmed、estimated、pendingCount；rawAmount、unit 可为 null，creditsMicro 单独展示。不跨币种求和、不从数量推断金额。
- 浏览器 DTO 为字段白名单；上游额外字段不透传。服务端错误不返回上游正文或 token。

## 验证

命令：pnpm check、pnpm test、pnpm audit --audit-level high、pnpm test:pf06:integration、pnpm test:packed、`node scripts/pf06/test-integration.mjs --packed`、pnpm test:resources。CI 同时重跑 PF03/PF04 的真实隔离 Redis、签名 mock authority 与既有 DS shell/gate 验收。

PF06 证据在 output/pf06：integration.json、packed-integration.json、browser.json、resources.html 和三尺寸截图。inputDigest/buildDigest 锁定源码与 tarball；检查器拒绝六类证据篡改。四项源码变异、三项运行时坏样式用于证明检查会真实失败，不能删除以换取绿灯。

浏览器验证双平面 × 三尺寸、27 组密度/字号/尺寸组合、实际 DS 行字体/行高/颜色/间距、状态、分页与注入反例。Figma 184:7523 是六类资源状态及费用读数的 DS 实例参考，86 号快照；不是完整响应式页面或线上权限证据。

真实平台授权和生产部署仍未验；vxtpl 正式迁移归 PF08。本批不修改产品工作树，不改变 private 0.0.0/planned，不合并或发布未经人工审批的包。
