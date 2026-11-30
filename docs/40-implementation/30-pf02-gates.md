# PF02 受控门禁框架

Owner于2026-12-01授权持续实施PF02–PF09，遇到实际阻断时报告。该授权替代逐批再次确认；不解除独立人工review、真实授权联调和发布保护。

## 职责与来源

本批仅抽取展示，不调用平台、不推导权限、不存储凭证。来源为vxtpl access/entry-card、entry-copy、entry-policy、gate.css、recovery-dialog，以及其60号400px规范与现有Figma Frame/Gate/Entry。来源中的手写按钮替换为实际发布DS17 Button xl；品牌、法律Footer、头像与语言控件也消费DS。框架只持有具名前缀布局、400px配方及既有SVG插图，保留原标题DS字号token、字体族、24px信息间距与48px动作，不把整套业务页面搬入DS。

| 入口/组件 | 责任 |
| --- | --- |
| /gates | 18客户状态、独立工作人员状态子集、schemaVersion1展示模型、默认宿主路由与安全URL解析；纯契约，无React/DS |
| /gates/react GateCard | 唯一卡片，产品传品牌名、语言、已核验展示快照、文案、动作标签、路由、重试回调 |
| GatePage | 公开Header、可选产品定位/说明、卡片、法律Footer；不混入登录后G1–G9 |
| GateRecovery | 同一卡片与原生modal dialog，保留已挂载业务/草稿；不允许Escape或背景关闭绕过门禁；外链在新标签打开 |
| /styles/gates.css | 框架布局与DS token配方；不得给DS按钮另写高度、padding或字体 |

工作人员没有工作空间/订阅/席位状态，signin与changed使用员工文案。展示数据必须同plane，只有已认证的合法展示快照进入身份槽位；展示快照本身不构成服务端授权。客户成员状态只给重试，不给开通/计费入口。未覆盖开通/工作空间路由时回宿主/gate再核验，不发明平台API。工作人员默认宿主路由/operations/auth/login仅为可覆盖约定，产品必须挂载其真正路由和授权；本批不实现它。

宽度400px含边框；桌面padding40px、内容min-height480px；窄屏padding32px 24px、内容min-height440px。恢复层受视口与设备底部安全区限制，长内容可滚动。按钮xl固定48px，字体/留白由DS偏好决定；标题保留既有DS原子24px字号与display-xs族，不新造字体token。

## 验证机制

```text
pnpm check
pnpm test
pnpm test:packed
pnpm test:gates
pnpm check:gates:evidence
pnpm test:browser-boundary
pnpm test:next-consumer
pnpm check:pf01:evidence
pnpm test:pf01:evidence-negative
```

gate设计检查用TypeScript AST/PostCSS限制实际DS Button组合与字体token，并要求四项坏源码被拒绝。真实tarball消费者用发布DS17与Next15生产构建后启动本机服务，Playwright Chromium检查18客户+13员工状态×两语言×三窗口（186组合），三密度×三字号×三窗口（27组合）、深色、长文、键盘/焦点隔离、重试与草稿保留；注入408px卡宽、24px按钮和9px字体，各窗口必须失败。证据与源码/检查器/锁文件/构建及截图哈希绑定；以实际报告为准，不把尚未执行的项目写成通过。

本地测试读取已存在的DS包访问配置，仅在进程环境指向该用户配置；不复制token到本仓。干净CI使用独立DS_PACKAGES_READ_TOKEN secret，要求仅有已授权DS私有包读取权限。缺少凭证时保持失败，不复制另一个产品的凭证、放宽包权限或跳过设计检查。

## 实际发现与兼容约束

1. 现有门禁原先手写按钮；框架改为DS Button，不将原CSS按钮配方复制造成第二套。
2. 现有Figma xl旧实例实测32px；已原位切换到当前DS xl，保留实例ID79:672，实测48px。
3. 新解析react-resizable-panels4.27.0调用Activity；React19.2.7有该导出，但Next15.5.29内置React19.2 canary没有。真实消费者失败后，Next15测试宿主按vxtpl锁定4.12.3；这是消费者兼容约束，不能宣布任意React19/Next15组合都兼容。
4. 框架仓未配置DS读取CI secret。通过GitHub实际检查记录该阻断；本地有包缓存/访问权限不能代替干净CI证据。

PF02尚未验收收口时不开始依赖它的认证抽取。PF03/04真实环境、PF08双平面联调、PF09人工评审/私有保护仍按原阻断保留。不能把展示fixture变为认证实现，不能提前删除vxtpl原门禁或改变线上准入。
