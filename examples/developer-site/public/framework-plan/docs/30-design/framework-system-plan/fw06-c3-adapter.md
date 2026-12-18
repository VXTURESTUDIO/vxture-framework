# FW06 · C3现有inbox与注册传输兼容（源码，未验证）

新增 `platform/provisioning-adapter.ts`，Framework实现wire格式转换、ACK调用顺序、context围栏，宿主只提供已注册read client及按可信inbox workspace匹配的service绑定。没有从浏览器选择product或凭据，不保存具体产品注册code/ID或secret。

## 使用关系

- `createRegisteredProvisioningAdapter(host)`的acknowledge可直接传入旧createProvisioningReceiver的client位置。先取得可信workspace服务绑定并matches，调用新CommercialClient的ACK，之后再复核matches/context；命令已发送后范围改变为unknown_outcome。
- adapter.list将新ProvisioningPage camel DTO投影为旧receiver所需snake wire目录，交给现有幂等inbox、生命周期序列围栏和reconcile逻辑；Framework复用协议，不要求产品重写分页HTTP。
- `createProvisioningMaintenance(receiver,adapter)`组合显式drain/reconcile worker入口。构造时不会访问平台，不启动定时器，不修改人工页面状态。
- 旧receiver依赖改为最小ProvisioningAcknowledgements/ProvisioningListing端口，兼容原delivery client；不再把新adapter强绑旧client整套返回类型。
- receiver处理和ACK前新增immutable tenant anchor核对；跨页同workspace重复拒绝，不能把不完整目录当全量删除。pending仍跳过，reconcile合成ID不当delivery UUID发送。
- Commercial gauge/ACK/usage输入在await前快照，响应回显不再对照网络等待期间已被调用方修改的输入；scan选项也固定。

## 未完成边界

旧receiver仍使用productCode/environment/namespace及HMAC secret回调，旧OIDC原始token生命周期也未迁出。本adapter只是协议兼容桥，不宣称完整无产品注册身份/secret的receiver重构。实际签名验证要下沉至宿主vault时，必须保留原始字节、时间窗口、轮转、多签名、inbox payload fingerprint等既有机制，不能以换接口删掉安全能力。

host.workspace必须根据可信inbox tenant anchor确认范围，matches回调不能盲返true。平台read transport有独立provisioning-read票据，不得自动用浏览器当前workspace替代；ACK必须stable/bound/current_seq等完整回显检查。跨workspace服务实例应独立，禁止共享可变单例切换身份。

同一inbox的业务effects仍需业务数据库事务内检查seq/tenant、幂等effectKey；外部调用进入业务outbox。框架client回调并不自动实现真实产品效果。需要宿主安装inbox/存储、worker调度、当前平台票据供应和事件端点；本轮未操作这些系统。

没有运行测试/类型/构建/浏览器/CI/DDL或真实平台请求，未修改参考产品或视觉。4主批次仍未关闭。
