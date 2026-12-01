# AF05 验证与退出记录

本批使用Node24内置SQLite（API仍标实验性，运行时与类型均固定Node24范围），提供CAS端口；产品可替换为自己的持久化实现。数据库目录/权限/加密/备份与可靠worker调度由产品承担。HTTP路由是产品BFF挂载机制，不新增平台接口。

## 必须验证

源码与实际tarball分别运行36组专项：真实文件SQLite、独立连接CAS、关闭重开、真实worker子进程退出、双产品/身份/双平面/代际隔离、重复内容与冲突、权限/审计前后围栏、具体运行的权限、未知结果不重发、原intent对账墓碑、确认过期/并发、排队取消、事件保留缺口/快照恢复、HTTP Origin/CSRF/字节上限/脱敏、真实HTTP SSE、首次/周期重验和无消费者到期清理。

实际tarball纯消费者不安装React/DS，strict skipLibCheck=false，浏览器导入server与sqlite均拒绝。5源码变异分别移除scope/内容/权限/claim/expiry约束，必须被专项拒绝；浏览器再验证错误标题字号探针。9证据篡改不得通过。

AF04+AF05组合样本通过实际本地HTTP、事件流和SQLite走提交收据、人工确认、取消终态、断线快照恢复、未知结果不重放、三呈现三宽度保留产品草稿。字体实载与DS label token、default按钮32px实测。样本使用受控本地执行器，无平台身份/密钥/模型费用/业务效果，不替代产品迁移。

## 已知过程失败

初次纯消费者用require.resolve检查React，受仓库祖先node_modules影响而误判；改为检查独立消费者实际安装目录，不删除依赖绕过。第一轮claim变异造成夹具无限等待，改为有界等待并断言执行器确实进入；坏实现必须因行为失败，不能因语法/模块缺失失败。窄屏dock有意隐藏保留主页面，初次断言直接寻找可见主输入框超时；改为关闭辅助区后验证草稿并重开，不force click。SQLite关闭后清理重复close失败，适配器关闭现幂等。测试期间输入变化产生的报告均过期，不作为最终验收。

## 设计与正式退出

本批复用AF04三个原生DS Figma状态与既有组件，不新增视觉模式、DS组件或Figma库发布。代码检查发现AF04把DS label角色写成不存在的text-label-medium，改为正式text-label，通用辅助区同步；浏览器按实际token验证，不自定义字号。

最终必须在PR精确head完整跑全部既有回归和本批，下载对应artifact核验Git输入摘要、build摘要、tarball、报告和截图，归档output/af05/final-verification.json后才转ready。没有该记录则S8未关闭。首次失败/重跑保留，不自审、合并或发布。

## 不能推定的保证

幂等收据表示进入持久化协调，不表示外部效果成功或exactly-once。worker crash不自动接管；对账前须由产品隔离仍活跃的执行器并取得外部事务证据。框架能拒绝旧worker事件，不能撤销已发出的外部调用。授权回调与外部事务之间的原子性仍由产品实现。真实平台、产品策略/凭证、模型/工具、跨地域存储与生产负载尚未验；归AF06/PF08及产品适配，不冒称已验。

样本在已知终态/unknown后关闭事件连接，避免流的正常到期被误呈现为任务断连；手动重连不重发命令。36packed测试与字体/布局端到端通过后，最终实现提交仍需独立CI。

首轮远端46706172235的AF03候选出现焦点断言失败：实现使用requestAnimationFrame返回焦点，测试在按钮可见后立即读取activeElement，与下一帧竞争。保留原焦点断言并增加实际焦点状态等待，无force focus/弱化条件；后续head须完整重验。

CI46707591848在Next生产样本等待确认超时。实际Next本地HTTP复现submit403：Next把request.url归一成localhost，与浏览器127.0.0.1 Origin不一致。仅本地样本按严格白名单loopback Host确定origin，库的Origin/CSRF规则不放宽；复验HTTP200并继续完整生产CI。

实现c1530d2/CI46710297904两job全过，质量产物15523841802/候选15522171245下载核验15报告24截图、实际tarball哈希、精确Git输入与build摘要；本地256源/36packed及端到端通过。Next本地dev22场景通过，正式生产22场景在上述CI通过。output/af05/final-verification.json记录；后续纯文档head仍须独立同SHA CI和产物。不把SQLite实验API或样本视作生产平台授权/负载验收。

最终文档head首轮CI46712891196在AF04 page模式断言失败：setMode通过React调度，脚本未等渲染提交即检查hidden/inert。增加data-presentation已为page的状态等待，保留hidden且inert原断言。失败记录保留，最新head完整复验。
