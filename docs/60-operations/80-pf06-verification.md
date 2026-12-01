# PF06 实际验证记录

实现入口：40-implementation/80-pf06-resources.md。PR #9，base 为 codex/framework-pf05-shell，未合并、未发布。

## 已验证

代码提交 e2a6edddb87da8824a82047332ac671284a8c5a3，CI run 46602484942 的 quality-gate 全部成功。后续仅补充退出记录时，仍必须等待 PR 最终 head 的完整 CI；不能以此旧提交绿灯覆盖后续变更。

- 147 项源测试、pnpm check、安全审计通过。
- PF06 源代码及独立 tarball 各 16 组签名 mock authority + 真实隔离 Redis 7.4.11 场景通过。包括客户 OBO/实时席位、员工中央关联/产品 policy/审计、scope/环境核对、精确读数、unknown、分页及请求中途权限撤销。
- 双平面 × 1440/768/360 六组浏览器场景、27 组密度/文字/尺寸组合通过；实际字体、行高、颜色、留白、读数、单位与直接 DS 参考行一致。验证六类资源状态、分页、空状态、无假进度及无横向溢出。
- 四项源码变异、三项坏样式注入、六项证据篡改均被拒绝，未删反例或放宽断言。
- PF03、PF04 全部源/packed/浏览器/证据回归，PF05 外壳专项、门禁专项、Next App Router 正反消费者、Node/RSC/SSR/types/browser 边界与包内容扫描全部通过。

私有 artifact 已下载到 output/pf06/ci-46602484942。packed.json 与两份 PF06 报告的 inputDigest、buildDigest 一致；三截图和两 tarball 的 SHA256 已重算一致。浏览器 Chromium 145.0.7632.6；360、1440 截图已实际查看。独立面板 fixture 不是完整产品页面，不以其替代 vxtpl 迁移验收。

inputDigest：523e5e71a9a7380e495de1e162b7b65a4bab472fdbbfa8c5c72a03598548ffb5。

buildDigest：71244609aa7e34348654c5cce64c5ec3188a2621069123d0c18c7f5fb9d17d26。

Figma 2dlR42seWXdkTOrbqOJqNj / 184:7523 为 DS 行实例读数参考。Inter 字体、18px 强读数、14px label、12px 副文/单位已回读；布局间距/背景绑定现有 DS 变量。它不是完整页面或响应式交互证明，详见86号快照。

## 本地失败与限制

本地两次 pnpm test:resources 在独立消费者 install 步骤达到 240 秒超时，均未进入浏览器，保留 passed=false，不能当作本地浏览器通过。随后在失败消费者手动 offline 安装 1分30秒成功，仅用于确认依赖缓存可用，不作为原测试成功。完整浏览器通过证据来自上述 CI 干净打包消费者。

客户资源读数依赖现有严格商业准入，格式损坏的 C2 仍拒绝；不存在的指标返回 unknown。客户 gauge 缺统一读取协议返回 unsupported，客户历史 API 未确认不虚构。工作人员分页只返回当前页，不伪装完整历史；费用币种/数量/金额独立。

未验证真实平台授权、生产部署或实际产品接入；现有 PF00 套餐保护/独立人工审批限制未解除。正式产品迁移归 PF08，发布归 PF09。本批不修改 vxtpl/Karda 产品工作树，不修改 private0.0.0/planned，不代审批、合并或发布。
