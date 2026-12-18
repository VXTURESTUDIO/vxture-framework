# Framework 本地源码展示

2026-12-09：用户要求修正混合预览技术路线。

统一开发入口为仓库根目录 `pnpm dev:showcase`，直接运行 `examples/developer-site` 的 Next.js App Router 应用。React/TypeScript/DS/Framework保持产品应用分层；开发时由 `scripts/showcase/source-config.mjs` 解析公共包入口到工作区源码，含相对 `.js` 到 `.ts/.tsx` 解析。React统一使用消费应用的运行时。

DS默认源目录为相邻 `vxture-design-controls`，可由 `FRAMEWORK_DS_SOURCE_ROOT` 指定。此选项仅为本地开发源码来源，不是产品身份或凭证。CSS使用当前DS源码样式及源文件扫描，Framework和AI亦扫描源码。正式包exports与依赖版本不因展示站改变。

不再运行“向隔离consumer/node_modules追加转译文件”的方式来展示当前开发。原隔离消费者及prepare/packed证据保留用于后续打包验收；其旧更新脚本不是日常开发入口，不能混用。源码展示不替代精确发布包消费验证。

内部展示包只提供场景、样本和浮动导航，非开发环境为空实现；不发布、不部署。架构HTML同步到源码站public，源文档仍为唯一编辑入口。

本轮只更改开发接线及重启，不运行测试、类型检查、浏览器、平台接口或CI。首次源码编译耗时与运行错误以开发服务日志为准，不借隔离产物此前200证明源码模式可用。


## 2026-12-10 开发服务内存退出恢复

用户报告刷新失败。原4117开发服务日志明确V8 heap out of memory（1536MB上限）后退出，非已定位组件异常。读取当时系统可用内存约9GB，启动默认堆上限改3072MB，启用Next webpackMemoryOptimizations并限制闲置页面保留。首次重启EACCES：4117被verge-mihomo出站连接临时占用，未终止代理/修改网络；连接自然释放后重启成功，日志Ready 6.2s。该记录仅证明进程启动，不代表页面编译/视觉验收；未跑测试或浏览器。
