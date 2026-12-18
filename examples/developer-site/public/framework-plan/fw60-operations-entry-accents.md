# HR23 · 运营公共页局部橙色

2026-12-15，本地实现与验证。

运营独立入口采用克制的三处橙色：header ADMIN复用StatusBadge warning；主内容框细橙边及局部浅暖光；PRODUCT OPERATIONS使用warning-text和600字重。卡片内部无标签，页面大背景、品牌logo、按钮、装饰图形及账号摘要不变。

样式下沉DS entry-surfaces.css，经globals.css自动引入并随src/styles打包；FW只选vx-entry-frame/vx-entry-eyebrow与data-tone。用户页仍brand配方，未覆盖primary或新增个人偏好。深浅色沿现有warning/card语义色适配。

FW类型/check/336源码通过；七候选tarball实读确认新CSS和公共入口引入。浏览器核对运营入口/recover/checking及用户对照，浅色框416×560、运营引导600/用户400，两端按钮蓝色、整页底色一致；深色局部暖光，实际390卡279无文档横溢，控制台0错误。首次跨多标签viewport请求390实际1280，未记作窄屏成功，后单标签实测纠正。DS lint仍既存5错误，本次文件无新增报错；CSS-only未重复全套DS/React矩阵或组件编译。

| 批次 | 状态 | 剩余 |
| --- | --- | --- |
| S0 | 提案已交付 | 0 |
| EG01 | 本地完成 | 0 |
| S1 | 本地完成 | 0 |
| S2 | 本地完成，DS旧失败保留 | 0 |
| S3 | 本地完成 | 0 |
| S4 | 本地完成 | 0 |
| S5 | 本地完成 | 0 |
| S6 | 本地工程完成，整体未验收 | 4 |
| AF03 / AF06 / PF08 / PF09 | 原四项开放，与S6交叉 | 4，不相加 |

HR23本批剩0；体系仍1阶段4验收：真实平台/双产品验收、vxtpl实际采用、用户视觉确认、人工review与受保护发布。DS旧31及另2结构断言保留。FW775b0d7/DS6e234b0基线上的未提交来源hash见JSON。无新CI、生产全矩阵、平台写入、发布或实际产品采用。下一步本地查看效果，不自行扩大运营业务页范围。

[运营入口](/operations/frame/landing) · [运营门禁](/operations/frame/gate?state=recover) · [精确证据](fw60-operations-entry-accents.json)
