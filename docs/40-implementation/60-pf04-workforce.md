# PF04 工作人员接入与验收

日期2026-12-01。独立分支叠加PF03 PR #6；用户要求完成工作人员功能和测试。通用包实现接入机制，Karda只作只读案例，不迁移其产品角色与业务数据。

## 权威与边界

平台`framework-pf00-authority`工作树7cd31f6的ProductOperationsRouter及session-status，Karda当前身份/会话/关联适配已定向核对。9份源码HEAD和归一化哈希锁定在[来源快照](../30-design/83-pf04-source-pin.json)，源码审阅不代表平台已部署或真实授权验收。

确认的三条契约均POST、JSON、Basic机密client、no-store：

- `/oidc/session/status`仅`sid,active:false`，验证中央员工会话，不延长活跃时间；存储故障不得转成valid=false。
- `/oidc/operations/access`仅`subject_token`，产品/environment由平台client绑定决定；核对product_id/subject/authorized/role/revision/owner_missing，不缓存授权。
- `/oidc/operations/members`仅subject_token和受限limit/cursor；当前Owner专用，同revision完整分页后才提供快照。

未开放platform管理写操作，不暴露task grant、配置恢复或治理接口。操作级step-up、幂等、事务及最终commit审计在PF07；本轮不声称登录MFA可代替它们。

## 公共入口与职责

server新增`createWorkforceApp(config, ports)`、`WorkforceError`、严格关联解析器及纯类型。前端`/client`新增`createWorkforceSessionClient`。沿用PF02工作人员门禁预设，未新增自造门禁或视觉覆盖。

config固定plane=workforce、独立clientId及产品UUID，另外配置productCode、issuer、channel、generation、deploymentId、appOrigin、已注册callback/logout。不得传客户client或跨产品凭证；产品必须独立注册与授权。默认cookie为`__Host-vx_<product>_workforce`（HTTPS）；本地HTTP只允许loopback。自定义cookie时客户/员工名称必须不同，不能靠端口隔离cookie。Redis命名空间含plane/client/product/issuer/channel/generation/deployment。

ports包含产品自己的Redis eval连接、机密client authorization闭包及强制policy：

- `permits(association, action, resource)`：产品定义权限目录与资源范围，不复制Karda角色。框架不把JWT roles、customer owner或中央owner/member当万能权限；policy缺失即拒绝构造。
- `audit(event)`：接收plane/productId/subject/action/resource/result/revision的最小事件，不含token/cookie/sid/上游正文。审计失败不放行；权限检查记录allowed/denied，Owner成功读取完整名册记录members.read。

产品挂载`handleMounted(request)`到`/operations/auth/{login,callback,session,logout,backchannel-logout,events}`和`/api/operations/access`。Next使用Node及force-dynamic，内部URL按配置公开origin规范化，Origin/Fetch Metadata仍保留。该实例不服务客户路由。

`serverContext`只核验工作人员身份及中央会话，不授予产品业务权限。每次`requirePermission(request, action, resource)`重新核验中央会话、实时产品关联、产品policy，再核对关联revision/role并写审计；拒绝返回null，故障返回受控错误。非GET/HEAD还检查同源。客户式`requireAccess(ui/data)`在workforce实例直接拒绝，避免绕过细粒度权限。产品在业务任务每一步/最终commit重新授权，不能拿一次检查永久授权，也不能向浏览器整体序列化context。

`members(request)`仅提供只读完整中央目录：Owner检查、最多100页/每页100、subject唯一、cursor防循环、相同revision、前后Owner关联复核、必须含当前有效Owner；409或变化拒绝整个结果，不返回半份目录给产品做删除同步。

## 机制与隔离

复用PF03严格RP握手、JWT验签、原子Redis会话/刷新/撤销机制，按固定plane参数组合，不通过客户会话切换role。workforce access JWT必须是opr UUID、userType=operator、realm若有只能workforce、单client audience、openid、sid/jti/roles/有效exp，并拒绝所有tenant/org/workspace/act/mode字段，即使字段为null也拒绝。实际平台参考允许realm省略，不擅自把它改成必填。

员工会话每次读取都检查中央状态；false撤销本地同sid并设置迟到回调屏障。轮询SSE也检查中央状态，捕获未收到back-channel的撤销；故障关闭流但不宣告已退出，浏览器重连后重验。当前采用每秒检查和每实例256流上限，未完成吞吐压测，产品需按部署负载评估。

工作人员展示DTO为独立workforce分支，没有workspace字段。客户端只能接受workforce快照及sign-in/staff-unassigned拒绝原因；拒绝客户订阅/席位门禁。并发合并、限流恢复、晚到回复丢弃、scope草稿和撤销清理独立持有。人员显示数据失败继续fallback，不拿显示名或fallback授权。

## 可执行验证

- `pnpm test`：127项回归，其中工作人员配置/plane/关联schema/前端隔离及9份来源检查；原PF03全部保留。
- `pnpm test:pf04:integration`：14组签名HTTP模拟IdP/中央授权与真实Redis7.4.11场景；包含客户owner误用、双产品隔离、错误/混合realm和字段、关联撤销、资源越界、审计故障、跨站POST、检查中revision变化、Owner分页/冲突/重复/循环、schema与故障脱敏、并发刷新、中央撤销及迟到复活屏障、back-channel、本地退出。
- `pnpm test:pf04:browser`：6组Chromium场景，客户员工同时登录、HttpOnly/无令牌持久化、实时关联拒绝、员工双标签页中央撤销不影响客户、员工草稿清理、退出不影响另一产品员工。
- CI用独立tarball重跑工作人员集成和浏览器；证据绑定源码、input/build和24小时有效期，6项篡改拒绝检查；Next真实生产构建及员工匿名HTTP，服务器浏览器导入拒绝，全部PF03及DS门禁回归仍强制。

测试fixture仅验证协议机制，不冒充真实平台授权或产品页面视觉验收。真实独立workforce产品注册、员工关联、grant/revocation与已部署平台版本尚不可验证，保持live=not-run。产品工作人员正式安装和迁移属PF08，未改vxtpl/Karda主工作树；未合并、未发布，release仍planned/private。
