# AF05 AI 服务端机制

用户批准S1-S8整体实施。运行在产品BFF，不部署中心服务；不改平台端点，不迁移产品，不发布包。依赖既有AF02纯契约和AF04 UI。

## 可靠性模型

产品认证回调生成principal和scope，运行时按product/deployment/namespace/principal/plane/key/generation隔离CAS文档。提交、收据、queued运行、执行命令和内部审计记录在一次CAS持久化。相同intent相同内容回读，相同intent不同内容拒绝；对账查无命令时原子写入拒绝墓碑才返回not-committed，防止在途旧请求随后落单；确认/取消分别对账原intent。CAS争用返回409，不隐藏重试。

产品显式调用executeNext，原子claim后最多调用一次执行端口。claim无超时接管：进程退出、调用结果未知、权限撤销、持久化失败，都保留claimed/unknown围栏。产品必须查询外部原幂等键/事务收据；显式reconcileRun验证版本后终结命令，不重新执行。外部效果exactly-once不由CAS证明，仍依赖产品系统。对仍活动的worker，产品必须先隔离执行器再对账，框架围栏只能阻止其继续提交事件。

确认绑定操作/版本/intent/expiry，重新授权后CAS提交决定与执行命令；并发批准/拒绝只有一个成功。批准只是持久化决定，不自动授予工具执行权限；execute与每次emit再复核。取消先持久化accepted/cancelling，取消执行器根据业务效果回报终态；关闭流不取消。

## 存储和边界

AiStore为load+durable compareExchange。提供显式SQLite路径适配器，WAL+FULL同步，独立连接可竞争；存储目录权限/加密/备份由产品负责。没有默认共享DB或凭证。每scope最多64运行/256命令，保留128事件/运行，文档16MiB，达到上限拒绝而不删除幂等标记。产品需定义归档和去重保留期限，不能直接清空后重放历史intent。

事件复用AF02严格状态机，有序seq/revision/cursor；过期游标返回reset+快照，不伪造补齐。SSE按pull发送有界帧，周期重认证/授权，最多60秒，取消/abort清理timer；产品负责连接数/速率/HTTP超时和可靠worker调度。

Web handler接收固定operation由产品挂载，写请求严格Origin+产品CSRF，认证不读body scope，输入字节上限128KiB，错误不回显异常/密钥/提示词。模型SDK/凭证/工具业务/计费/持久化草稿/富文本都不下沉。

## 退出

实际文件SQLite、跨连接CAS/重启/并发、HTTP+事件流+撤权/断线/背压、幂等/未知不重试/过期确认/双产品双平面隔离、实际tarball纯消费者/strict类型/浏览器拒绝、AF04组合样本、源码变异和证据篡改、全部回归、精确head CI与下载产物核对。缺少任一项明确未通过，不以端口定义代替功能完成。

运行中取消须由产品另一次executeNext领取cancel命令，它可与原submit执行器并行到达产品abort端口；其他命令不越过claimed/unknown围栏。产品按runId取消上游工作，不能等待原模型完成后才处理取消。取消终态后旧事件不能改写状态，但已发生外部效果仍需产品事务核验。
