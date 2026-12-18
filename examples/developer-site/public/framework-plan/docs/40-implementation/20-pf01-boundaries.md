# PF01 双包边界实现与验收

日期：2026-12-01。用户明确授权在PF00外部阻断仍存在时继续PF01。当前实现只用于本地与CI消费者，保持private、0.0.0、release planned和全部readiness=false。不实现PF02门禁、PF03/04认证、PF05 Header/面板，也不宣称真实平台已接通。

## 交付与依赖

| 入口 | 实现 | 依赖与限制 |
| --- | --- | --- |
| framework根及/contracts | version1展示DTO、严格allowlist parser、无原值错误 | 无React/Node/DS运行依赖；不解析平台完整wire模型，不授权 |
| framework/client | 每实例scope lease、递增generation、取消旧请求与dispose | 无网络、无轮询、无重放写操作；只处理展示竞态 |
| framework/react | use-client控制型Provider与hook | 只用React19 optional peer；无控件/CSS；无Provider调用失败 |
| framework-server | 固定product/client/issuer/plane/channel/generation、独立HMAC展示scope | Node24；拒绝secret配置/错plane/缺workspace；没有认证、换票、授权或共享单例 |

server对contracts为type-only依赖。真实隔离消费者证明只消费contracts/server不安装React；浏览器实现导入server通过条件exports拒绝。类型声明可在Next的bundler模式解析，类型可见不代表浏览器运行时可导入。只提供ESM，不宣称支持CommonJS。

运行时随机key与scope只在该实例内稳定，dispose清理；**不作为长期草稿键、跨进程缓存键、权限凭证**。未来持久scope/身份适配仍按PF03/04核定，不把这个fixture协调机制当真实认证框架。

## 真实产物验收

1. tsc项目引用构建JS与声明，严格模式、exactOptionalPropertyTypes/noUncheckedIndexedAccess。React输出保留use-client，不使用bundle抹掉边界。
2. pnpm pack生成两个私有tgz，检查只含dist/README/manifest，拒绝workspace协议、环境变量读取、秘密字段和前端Node依赖。
3. 两个隔离消费者从tgz安装，显式本地override阻止私有包被请求到其他registry；执行Node、react-server条件、SSR、类型成功/失败样本及无React安装验证。
4. esbuild真实browser构建frontend成功、server导入必须失败，并检查输入图无server文件。
5. Next15.5.29 App Router从已安装tarball导入React边界和Node runtime，真实生产build+本机HTTP200；浏览器chunks及HTML不能含server-only canary。随后加入非法use-client→server导入，真实Next build必须因该导入失败。
6. 证据绑定构建内容、tgz、检查脚本、源码/锁文件/清单输入；任一变化需重跑。普通测试通过不能替代packed/Next验证。

Next fixture是测试页面，不是产品UI，不做Figma/DS视觉验收。测试端口由操作系统临时分配，仅绑定loopback并在结束时关闭。Next15消费者需moduleResolution=bundler；Node消费者用NodeNext。没有skip类型检查或跳过browser负向样本。

## 命令与风险

```text
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
pnpm test
pnpm test:packed
pnpm test:browser-boundary
pnpm test:next-consumer
pnpm check:pf01:evidence
pnpm test:pf01:evidence-negative
pnpm audit --audit-level high
```

初次Next检查暴露旧默认moduleResolution=node不能解析子路径，fixture改为现代bundler并为server提供独立types导出；browser:null仍由真实构建负向验证。审计发现Next传递PostCSS高危，workspace和隔离消费者统一覆盖到8.5.26，复验后记录结果。

PF00人工review、私有保护及真实授权环境阻断保持。PF01以PF00分支为base提交叠加PR，既有main未合并；基础PR合并后应按审阅结果处理base，不force覆盖其他分支。产品鉴权/密钥/DB/平台路由未修改。

证据检查器还接受六项篡改反例：删除browser bundle、删除Next HTML、删除Next chunks、跳过负向构建、更改输入摘要、篡改bundle内容。每个反例都必须以预期原因失败，finally原字节恢复，最后再次验真。CI保存报告、私有tarball及已验证浏览器产物，不上传整个消费者node_modules。
