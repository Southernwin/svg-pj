# 第一部分 A.3 分析与说明

## 1. VSCode 与插件各自的职责，注册与被调用过程

- VSCode 职责：进程与窗口宿主、生命周期管理、UI 渲染（Explorer 列表、Outline/自定义 TreeView、编辑器装饰层）、命令面板、文件监听与事件分发。它按"扩展点契约"反向调用插件提供的实现。
- 插件职责：在 `activate(context)` 里向 VSCode 注册自己的提供器/命令，并实现这些提供器接口（决定"显示什么、怎么定位"）。
- 注册过程：`activate` 中调用 `registerFileDecorationProvider`、`registerTreeDataProvider`、`registerCommand`、`createTextEditorDecorationType`，并把返回的 Disposable 推入 `context.subscriptions`。
- 调用过程（控制反转）：VSCode 在合适时机回调插件——切换/打开 Explorer 时调 `provideFileDecoration(uri)`（`.svg` 返回 `[]` 徽标，其余返回 undefined）；展开大纲树时调 `getTreeItem`/`getChildren`；点击节点触发注册的 `svgOutline.gotoLine` 命令；`onDidChangeActiveTextEditor`/`onDidChangeTextDocument` 事件回调里 `refresh` 重解析。deactivate 时清理。

## 2. 文件装饰 vs 经典 Decorator / Adapter：对应与差异

- 与 Decorator 的对应：`FileDecorationProvider` 给"文件"在不改对象本身的前提下附加界面信息（徽标/提示），效果上是"装饰"。
- 差异：经典 Decorator 是运行时对象包对象、可叠加、返回同类型；VSCode 的装饰是宿主按接口查询的"标注提供器"，不包装对象、不改变对象类型与文件名/内容，且由宿主决定何时查询（拉模型），而非客户端主动 `new Decorator(inner)`。所以是"装饰器意图、提供器机制"。
- 与 Adapter 的对应：扩展点（`FileDecorationProvider`、`TreeDataProvider`）是宿主定义的稳定目标接口；插件把自己的解析逻辑适配成该接口的实现——把"自定义 SVG 解析"适配为"VSCode 大纲/装饰协议"，正是 Adapter 的"把不兼容接口转成目标接口"。与 CLI 侧 `dir` 用 `DirectoryReader` 端口把 `fs` 适配为稳定接口的角色一致。

## 3. Phase 1 解析/模型/遍历代码复用评估

- 可复用：
  - 解析：VSCode 扩展内 `parseSvg` 与 Phase1 CLI 的 SVG 解析思路同源（标签栈 + 正则），可抽出共享"标签流解析"模块（注意 VSCode 环境无 Node fs 依赖约束较弱，模型层可共用）。
  - 模型：Phase1 的 `Shape/BaseShape/Group` 树模型可直接复用为大纲节点模型（大纲只需 name/id/children/line，是其子集）。
  - 遍历：Phase1 深度优先遍历（tree/stats 用）可复用于大纲的 `getChildren` 与层级展开。
- 难以直接复用/需适配的原因：
  - 大纲需要"源码行号定位"，Phase1 解析未保留 token→行号映射，需给解析器补充行列锚点。
  - VSCode TreeView 的异步/事件刷新契约与 CLI 一次性渲染不同，需把遍历包成增量 `getChildren`。
  - 宿主能力（编辑器装饰、文件装饰）在 CLI 无对应物，属新集成点而非复用。
- 结论：解析核心与模型、遍历可抽象为不依赖宿主的共享内核复用；面向宿主（行号、增量刷新、装饰协议）的部分通过适配器接入，不能照搬。
