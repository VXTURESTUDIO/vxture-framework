# PF07 验证与退出记录

评审入口：PR #10，base为codex/framework-pf06-resources。实现范围见40-implementation/90-pf07-writes-events.md。最终提交及其CI必须从PR最终head核对；中间被新提交取消的run不是验收成功，也不能用旧绿灯覆盖新变更。

## 本地已验证

- pnpm check、pnpm test：164项源测试通过，无跳过。
- pnpm audit --audit-level high：无已知漏洞。
- PF07 source集成36组通过：真实隔离Redis7.4.11、真实HTTP签名mock身份服务和平台接口。覆盖原始签名/轮换/范围/请求上限、指纹与tenant冲突、大序号、持久化恢复、并发owner租约、ACK/计量丢收据、缓存失效、服务票范围、员工step-up/policy/审计、CSRF、412/428、事件、移交失权、损坏成功响应与撤销时的提交阻断。
- 功能Chromium10组通过：真实PKCE登录、HttpOnly cookie、最小收据、显式事件读取、step-up拒绝、旧版本拒绝、双击一次、丢响应不自动重试、范围重置不发送、自我移交后失权。
- 六项源码安全变异已实际拒绝。
- 修改共用夹具后，本地PF03原16组和PF04原15组集成回归通过；最终CI必须继续重跑其全部source/packed/browser以及PF06资源、PF05外壳、门禁、Next和包边界。

本地test:packed在第二个独立React消费者install阶段240秒超时，未完成标准打包验收，记录为失败。原始输出保留，不将手动安装或旧packed报告当作通过。本地source浏览器也不冒充packed浏览器。独立packed正反消费者、PF07 packed集成和证据八反例必须由最终head的干净CI完整通过。

## 必需最终验收

CI中的PF07 source/packed集成报告各36组；packed功能浏览器报告10组。check-evidence要求passed=true、packed=true、相同inputDigest/buildDigest、24小时内证据、截图SHA256，八项篡改均拒绝。检查器不会因为本地缺浏览器、超时或过期报告而跳过。

最终结果在PR #10的同SHA quality-gate和其私有artifact。归档路径为output/pf07/ci-<runId>；下载后必须核对packed.json与PF07报告的两项摘要、浏览器截图哈希、两份tarball哈希，再将精确head/run核对结果写入output/pf07/final-verification.json，并更新PR说明。只有完成这些步骤，才可把PR从draft转为ready。最终退出结论以该记录与PR检查为准，不以本文件的存在代替执行。

## 实际边界

离线平台夹具验证调用方协议，不代表平台生产数据库已迁移或真实员工已授权。员工平台事务仍由权威ProductOperationsService执行，本仓不复制人员业务。产品端口的生产step-up、数据库事务、durable audit、Redis持久化/no-eviction、后台调度与内网任务鉴权均需PF08实际产品接入核验。

平台ACK的detail.seq目前没有原子版本前置，发送中撤销竞态仍存在；仅发送前检查不能宣称解决。无环境字段的产品正式写仅stable支持，beta失败关闭。付费dispatch/task grant/gauge/governance无实现，不以其未出现宣称完整付费业务通过。

本批没有新增视觉组件或页面；浏览器功能夹具不是DS视觉交付。既有设计回归全量保留，未改vxtpl/Karda产品工作树，未做线上写入、合并或发布。包继续private0.0.0/planned，人工review与发布保护未豁免。
