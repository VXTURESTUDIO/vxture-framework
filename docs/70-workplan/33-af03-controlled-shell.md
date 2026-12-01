# AF03 执行清单

| 阶段 | 任务 | 当前事实 |
| --- | --- | --- |
| A1 | DS受控模式/宽度/导航/公开几何/视觉件 | 候选PR163，457组件测试+27浏览器组合本地通过，完整CI待核验 |
| A2 | App偏好adapter/工具preset | 实现2纯入口、4测试；完整210测试通过，PR同SHA待核验 |
| A3 | Figma原生映射/归属/Legacy替换 | 已改、保留key和备份；未发布库，部分后继索引待核验 |
| A4 | DS发布准备 | 阻断：PR163待人工review/merge，随后main验证与版本发布审批 |
| B1 | Framework升级精确DS版本，root/导航/搜索/品牌/AI/scroll迁移 | 等待A4，不使用file/link生产依赖 |
| B2 | vxtpl真实消费/HTML/Figma及check:design | 等待B1；未改产品工作树 |
| C1 | 全消费者兼容清理/旧导出删除 | 待后续独立major与消费者review，不混入候选 |

AF03整体未完成；不能将A阶段候选或测试通过等同于B/C。详见30-design/96-af03-controlled-migration.md及60-operations/94-af03-verification.md。
