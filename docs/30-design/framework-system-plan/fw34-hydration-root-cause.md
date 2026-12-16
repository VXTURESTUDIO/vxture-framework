# HY01 · 开发预览水合警告根因

日期：2026-12-13。承接CW03开放的React自动ID水合警告。此前只确认Header弹出菜单存在自动ID不一致，本次已通过服务端响应、浏览器React属性、渲染树路径以及独立最小页面定位故障机制，并修正内部预览根布局。以下为本地实测，未引用其他SHA或生产环境作为证明。

## 根因

**本地Next 15.5.29开发渲染链路中，根布局客户端Provider的模块加载触发水合暂停、恢复时，后代的React ID树路径偶发少计一个父级分支。内部预览没有在该Provider外建立挂起边界，使这种恢复路径直接影响页面。**

`ShowcaseShellStateProvider`作为客户端组件包裹整个路由，同时与`DevShowcase`并列于body。该模块又引入产品外壳/DS等依赖，客户端模块的加载时间足以使水合在此暂停。在失败路径中，React继续后代水合时没有保留此body子节点对应的完整树位置；服务端HTML和客户端`useId()`使用不同父路径，整个Provider下面的自动ID一起偏移。这里定位的是当前版本与该异步边界组合下的可复现机制，不声称已确认某个上游issue、修复版本或生产环境缺陷。

这是确定性的树位置差异，不能用“随机ID冲突”解释。也不是CSS、1440px宽度、用户资料、时间问候、浏览器插件或平台接口造成的。Base UI调用React `useId()`后只是最先在Header上暴露差异。

## 证据与排除过程

| 实验 | 结果与含义 |
| --- | --- |
| 同URL重复8次并同时取HTML和浏览器React预期属性 | 服务端ID保持一致；其中3次失败，Header及直接使用React.useId的标题/其他节点一起偏移。示例Launcher HTML=`base-ui-_R_7imatpesndlb_`，客户端预期=`base-ui-_R_1slinebn5rlb_`。浏览器DOM保留旧ID，React属性已变，证明确有不一致 |
| 比对成功与失败的Fiber祖先 | 渲染后祖先类型、兄弟位置及子节点数量相同，排除正常路由或会话分支改变；分叉发生在渲染恢复时的ID上下文 |
| 只在诊断浏览器替换React开发脚本，记录pushTreeId/mountId | body子节点进入时context=1707；成功恢复后下游使用5803，失败恢复后下游仍从1707继续。随后Header、正文及其他ID全部沿偏移后的路径生成。没有修改node_modules、正式React包或产品文件 |
| 精简主题/偏好/语言/外壳变体，各8次 | 都可以出现，英文也复现；不是语言恢复或租户面板数据造成 |
| 裸诊断页，只保留React.useId节点 | 12次中2次复现；不需挂载DS组件、Header或业务代码 |
| 独立Next最小宿主 | 不引入Framework或DS，仅root client Provider、空兄弟节点、三个useId节点；正常加载时未出现。人为延迟Provider所在layout脚本500ms后，在关闭Next Segment Explorer的实例10次中2次出现同类ID路径差异；由此排除DS/Framework组件实现及该调试器开关作为根因 |
| 独立宿主增加Provider外侧Suspense | 同样500ms延迟、两个调试器配置各10次，全部0偏移 |

独立宿主和测试只在`output/hydration-analysis/isolated-host`，临时端口4123/4124已停止。任务中临时加入的应用诊断路由已删除。原始日志/最小代码/对照结果保留在`output/hydration-analysis/`和`output/playwright/hydration-*`。

## 修复

`examples/developer-site/app/layout.tsx`在`ShowcaseShellStateProvider`**外侧**加入React Suspense，包住Provider和路由正文。服务器HTML仍保留正常SSR内容，未禁用SSR、未改成只在客户端渲染、未硬编码组件ID，也未新增水合警告抑制。

```tsx
<body>
  <Suspense fallback={null}>
    <ShowcaseShellStateProvider>{children}</ShowcaseShellStateProvider>
  </Suspense>
  <DevShowcase />
</body>
```

之前CW03试过的边界位于Provider内侧，无法接住Provider模块自身的暂停；该方案失败的事实继续保留，不与本次外侧边界混淆。本次归属是内部Next展示宿主的根布局，不向DS菜单或Framework公共组件添加局部补丁。

## 实际验收与限制

- 原页面连续8次刷新：0警告、0实际ID/React预期ID偏移。
- 首页、助手占位、运营运行状态、工具验证、独立组件页，各2次，共10次：0控制台错误。
- 最终人为延迟layout脚本500ms：首页、运营接入、历史写操作页各6次，共18次：0警告、0ID偏移；内容均1440px。证据`output/hydration-analysis/final.json`。
- Launcher、范围、账号面板分别打开/关闭：aria-expanded正确，aria-controls等于实际dialog ID，未出现关联错误；同一final.json。
- `pnpm check`、严格候选构建和284项源码测试、包含根布局的内部展示类型检查通过；`check.txt`、`source-tests.txt`、`types-final.txt`。首次补充类型检查因测试配置缺内部包alias失败，补齐该独立检查配置后通过，原失败日志保留；未修改产品发布依赖或正式类型规则。

本次修复的实际范围是当前本地开发预览。没有完成当前改动的生产构建/生产浏览器验收，也没有新增CI；不能把本地0警告推广为所有Next/React版本或生产环境已验证。FW仍基于`775b0d789e5313c6110df37f649527416a4fef20`上的未提交工作树。DS没有本次修复改动。内部预览HY01待办0；生产、正式包采用和发布仍按原有验收流程进行。

原AF03、AF06、PF08、PF09仍4个主批次，未因本地预览问题关闭而减计。
