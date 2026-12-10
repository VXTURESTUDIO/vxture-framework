# FW06 · C2批量读取与缓存围栏（源码，未验证）

权威依据为平台platform-entitlements.router、entitlement-view.parseEntitlementQuery、s2s-scope。相同GET路径通过product返回单对象，通过products返回entitlements map；最大20个产品，正常产品Bearer只能读自己。代上报路径仅由平台明确允许的提供方及票据使用，不是普通产品可以自选的模式。

## 实际实现

- transport新增独立operation `commercial.entitlements-batch`，路径仍为现有/platform/entitlements；必须在实例allowedOperations明确启用，不能把单读权限自动扩大。
- `createBatchEntitlementClient`通过可信宿主selection取得瞬时workspace/products/mode，read没有浏览器产品选择参数。不在Framework配置或单例保存具体注册身份。own模式最多一个产品；delegated-reporter标识仅供宿主协议装配，不是授权票据或万能权限。
- Framework完成products query编码、20项界限/格式/重复校验、响应workspace/完整key集合核对、逐商业信封解析和返回前selection/context复核。漏项/多项/错误workspace拒绝，不把未知产品空商业事实解释成真实可用能力。
- registered HTTP adapter检查最终batch query只能含workspace_id/products，各一次，并保持原有查询值，不能由authorize改写成另一批范围。
- 具体Bearer/delegatedReporter票据签发和vault授权仍由宿主可信适配完成；框架不签发/保存票据，不能因为声明mode而取得平台权限。新宿主authorize必须识别新增operation；不能借旧共享内部口令放宽。
- 批量读取尚未新增Redis缓存，不复用单产品key。现有单读45秒缓存补deleteIfCurrent：失败只清理自己的loading marker，避免阻塞到45秒，也不能删掉并发写入的新值。
- cached read整体等待上限15秒，覆盖Redis/绑定读取与网络；取消命中缓存也不能返回旧结果。成功返回前复核scope；清理旧marker最多额外2秒，清理失败不掩盖原错误。宿主Redis查询仍应配置网络timeout，框架的Promise deadline不代表底层操作被物理取消。

## 待完成与未验

正常产品需要的own单/批路径已有源码；真正delegated reporter的注册资格、subject attribution和票据供应仍依赖平台授权与宿主vault，未拿真实身份验证。本轮没有增加任何具体产品code/ID或密钥配置，也没有改参考仓或页面。

批量缓存、产品能力矩阵版本映射和实际C2失效消费尚未收口。平台合同采用短TTL自然过期，本轮没有虚构即时推送保证。C3报告失效需对应opaque范围实例，与batch key不可混用。所有源码未做类型/测试/构建/浏览器/CI/平台调用，不声明完整接口接入或验收通过。
