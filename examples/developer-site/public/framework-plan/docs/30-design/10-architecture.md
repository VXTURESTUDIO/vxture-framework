# App 架构与隔离

当前包名与 DS/App/AI/产品四层职责以 [90-app-ai-boundaries.md](90-app-ai-boundaries.md) 为准；下文旧 product-framework 命名保留为 PF01 架构历史。两包更名为 app-framework/app-framework-server，AI 两包独立规划且不与 App 互相依赖。server 可引用本领域 contracts/resources/mutations 的纯运行时代码，不能引用 React/DS。旧“仅 type-only”描述不适用于后续已实现的纯解析器。

```text
design-system (visual primitives)
       |
product-framework (contracts / React / same-origin client)
       | product BFF requests
product BFF (host routes + product configuration + business)
       |
product-framework-server (server-only runtime + protocol ports)
       | product-specific credentials and grants
Vxture platform
```

两个包的源码同仓，分别发布。首轮保持同一框架契约版本；DS独立SemVer，不要求与框架同号。包名@vxturestudio/product-framework和@vxturestudio/product-framework-server。PF01在private=true、版本0.0.0下增加真实本地边界导出；未发布，不代表平台接入SDK已完成。纯契约根入口和/contracts均不引入React；/react是唯一React依赖入口，React为optional peer。server仅type-only引用契约并按条件导出阻止浏览器实现导入。

规划入口：framework/contracts纯DTO/配置/错误模型；framework/react与client按需；server不依赖React/DS。contracts不能反向依赖React或server；如果实际发布验证表明共享类型需要独立纯契约包，在PF00补充提案，不能让server导入前端根入口而引入React运行时。

PF01需以实际打包安装证明React客户端入口保留use client，纯契约可在Node/RSC求值，server仅Node条件可达，浏览器导入server失败。Next处理器初期留产品；中间态不强行抽通用Next路由包。

## 产品独立授权

1. 每产品部署创建独立runtime，可信配置含productCode、issuer、clientId、stage、appOrigin和凭证访问端口；品牌名不用于授权。
2. subject/org/workspace来自当前产品已验证会话；浏览器不能通过参数选择产品凭证、借用另一产品client或指定权限主体。
3. 保留平台票据aud/act/mode/scope/sub/org/workspace及响应product/subject核对。统一包没有万能grant，不扩scope、不假定平台接口存在。
4. 用户操作OBO、后台service和provisioning-read独立。失败不换产品凭证、不退service。
5. 产品准入、席位、订阅、功能权限、员工运营realm独立。前端显示不授予API权限。

## 状态隔离

| 状态 | 隔离维度 |
| --- | --- |
| RP/refresh锁/撤销/事件 | issuer/部署/client实例命名空间及会话ID，host-only cookie |
| OBO token | runtime、配置/credential版本、audience/scope/mode、验证后的subject token指纹 |
| service token | runtime/audience/scope/mode、合法org/workspace上下文 |
| C2订阅 | 环境/client/product/workspace；沿现有45秒及失效写入围栏，不错误缓存个人席位 |
| 用户资料/授权 | 当前产品、subject/org/workspace及相关权限上下文 |
| 草稿和异步请求 | 当前产品scope/generation，切换取消并丢弃晚到响应，不自动重发写操作 |

密钥由产品环境/密钥服务持有，server运行时受控使用；不写日志、不进tarball和浏览器。展示fallback不参与授权。数据库/Redis通过端口适配，无进程级共享多产品凭证单例。


## 双平面补充

客户customer与产品员工workforce是独立接入平面，不是同一会话上的角色切换。详见[双平面安全边界](30-two-plane-security.md)。共用视觉，不共用凭证、权限与缓存；工作人员契约已定向对照 Karda 与现行飞书文档；完整 wire schema 与真实环境仍待核验，不急于实现。详见40-pf00-decisions.md。
