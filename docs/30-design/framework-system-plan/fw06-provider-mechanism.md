# FW06 · Provider共享资源读取机制（源码，未验证）

## 权威依据

- 平台 `bff/platform-api/src/routers/platform-sharing.router.ts`：仅资产提供方L2读取grant-hit可见集；L3经提供方入口，不直接访问平台；own/public在提供方装配。
- 平台 `services/platform/sharing/src/visible-set.ts`：dataset仅read；knowledge_base的apply包含retrieve；skill仅use。平台合并选择最强scope、最早失效，消费者不得用较晚时间覆盖平台合并事实。
- 平台 `bff/auth-bff/src/oidc/token-exchange.service.ts`：精确单scope tool:audience；org_id/tenant_id可能为null，workspace必需；OBO主体来自已验证sub，不规定必须是裸UUID；300秒票据。Atlas供应验证作为实现参考，平台发行源码为权威。

## 实际源码

`provider-auth.ts`：RS256、精确issuer/aud/tool scope、act/mode、iat/exp/jti和live policy；修正过去把多scope当成员测试及拒绝nullable org的错误。OBO主体改为有界非空字符串，不强行裸UUID。客户workspace必须UUID；cost-subject画像单独校验并保留开关，读取器不把它伪装成客户workspace。live等待结束后再次检查过期。没有缓存/持久化原始Bearer。

`provider.ts`：校验资源类型对应scope；apply可满足retrieve，其余不跨类型放宽。拒绝平台响应重复同一资源，防止对重复行选择较晚失效。own/public输入有界快照并校验。提供invalidate()将所有已发快照失效，发生于请求期间时拒绝迟到集合；已经返回的permits也立即false。没有新增长期可见集缓存或静默旧权限兜底。

`provider-reader.ts`：具体只读访问组合，先验签并匹配可信opaque上下文，再检查全部资源scope，才运行读取；返回前再次检查过期/撤销、可见集和范围。范围/权限变化时整个结果拒绝，不在生成结果中事后裁剪。最多100个显式目标，整体deadline及token过期共同限制等待，即使宿主忽略AbortSignal也不会无限挂起。

## 必须保留的限制

- reader的work只允许非付费、只读数据读取；不得放模型生成/写工具。检索库必须在实际搜索阶段按可见资源约束，不能先跨权限搜索/生成再筛返回值。Framework不能自动检查业务数据库实现是否遵守此规则。
- 宿主负责把已验证caller/token tenancy绑定到对应transport/visibility实例；不可从浏览器body创建另一个workspace绑定。
- 本轮没有新增业务特定Provider工具协议路由、写命令幂等/审计或SSE输出能力；读取器不等于全套Provider执行器完成。
- invalidate入口已有源码，平台撤销/共享变更事件订阅和多进程失效传播仍未接线。平台可见集本身存在TTL/物化窗口，重复resolve不等于立即跨系统强一致撤销。实时策略的auth.current由宿主实现，未验。
- 实际业务数据仓库、平台claim兼容、过期/撤销并发和授权原子性没有运行验证。本轮无测试、类型检查、构建、浏览器或平台探针，无视觉改动。
