# SVG 编辑器 Phase 2：插件实践与插件式重构

## 1. 重构前后的架构变化

| 维度 | Phase 1（重构前） | Phase 2（重构后） |
|------|------------------|------------------|
| 结构 | 单体内置所有图形/命令，Shape/Rect/Circle 散在 src/ 根 | 拆为 kernel/（内核）+ plugins/（扩展）+ assembly/（装配组合根） |
| 内核对外 | 直接 new 具体类 | 只通过四类注册表访问扩展，内核不认识任何具体插件 |
| 扩展方式 | 改内核代码 | 新增一个插件目录即可，内核零改动（开闭原则） |
| 依赖方向 | 命令与图形互相 import | 都只依赖 PluginContext 与扩展点接口，方向单一 |

重构后目录：

```
src/
  kernel/          内核：model / host / registry / cli
    model/         Shape(BaseShape) + Group
    host/          SVGDocument、PluginContext、undo(Command)、SvgIO
    registry/      extensionPoints(4 个扩展点) + Registry(4 个注册表)
    cli/           TreeRenderer、builtinCommands、builtinShapes、txnCommands、Repl
  assembly/        组合根：codeAssembly(--code) + PluginLoader(--config)
  plugins/         四个验证插件：shape-box / tree-star / cmd-stats / cmd-dir
```

## 2. 四个扩展点（extensionPoints）与对应注册表

| 扩展点 | 作用 | 内核入口 | 注册表 | 由哪个插件验证 |
|--------|------|----------|--------|----------------|
| ShapeProvider | 一种图形的创建/读回 | create、read | ShapeProviderRegistry | plugin-shape-box（box 容器图形） |
| Command | 一条可执行命令 | REPL 命令表 | CommandRegistry | plugin-cmd-stats、plugin-cmd-dir |
| TreeDecorator | 结构树行尾标签 | tree 渲染 | DecoratorRegistry | plugin-tree-star（*）、box（(box)） |
| AttributeHandler | 某属性在某图形上的语义 | set | AttributeRegistry | plugin-shape-box（box 的 fill/label） |

设计要点：每个扩展点一个注册表；内核只通过注册表拿到扩展，绝不去 import 具体插件类；因此新增图形/命令/标签/属性时，kernel/ 一行不用改，这正是开闭原则的落点。

## 3. 插件装配方式（两种方式并存）

- 方式 A：代码装配 `node dist/index.js --code`
  assembly/codeAssembly.ts 显式 import 并 activate 全部内置示例插件（编译期即确定，便于调试）。
- 方式 B：配置加载 `node dist/index.js --config plugins.config.json`
  assembly/PluginLoader.ts 读取 plugins.config.json，逐个 require 插件模块并调用其 activate(ctx)。加载器只依赖「模块导出 { manifest, activate }」这一约定，不引用任何具体插件；对加载失败的插件记录错误、不中断其余插件。

每个插件都带 manifest（contributes 声明贡献了哪些 shapes/commands/decorators/attributes），供加载器与文档核对。

## 4. 关键设计决策

- 命令模式 + 备忘录：所有改文档的操作封装为 undo.Command（execute/undo）压入 SVGDocument.undoStack。属性 set 走扩展点时，用 MementoSetCommand 把一次 set 包成一个快照对（before/after）的 undo 单元，保证「一次编辑一次撤销」。
- 属性处理器优先级：多个 AttributeHandler 命中同一 (shape,attr) 时按 priority 升序；同级视为歧义并报错，避免未定义行为。
- 适配器模式：plugin-cmd-dir 用 DirectoryReader 端口把命令与真实文件系统解耦，可用假实现独立测试。
- 保存点：SVGDocument.savedRoot + markSaved，modified-star 据此判断节点相对上次保存是否改动，逻辑封装在插件内、不侵入内核。
- 内置能力始终在：禁用任何可选插件也能启动（六种图形 + 全套内置命令），保证 Phase1 行为不回退。

## 5. 测试与验证

自动化测试：npm run build 后执行 npm run check（即 node tests/run.js），覆盖
(A) 内置能力基线、(B) 代码装配注册、(C) 配置加载器、(D) 功能兼容性（create/set/scale/move/group/undo/tree/save-read 往返）、(E) 开闭原则与模式（box 属性/装饰器、star、stats、dir）、(F) 注册表重复注册异常。

VSCode 扩展运行截图：见同级 vscode-extension/，在 VSCode 中 F5 运行「SVG 大纲/标记」后截图。

## 6. 与 AI 协作时的检查与修正（如实记录）

1. 缺件：AI 首次脚本只放了 20 个文件，index.ts/builtinCommands.ts 引用的 SvgIO / txnCommands / builtinShapes / Repl 四个模块没放进去，npm run build 报 6 个 Cannot find module。检查：对照报错清单逐个核对引用；修正：补齐四个模块。
2. 缺 build/test 脚本：package.json 只有占位 test。检查：npm run 列出仅有 test；修正：补 build:tsc、test、check。
3. TreeRenderer 路径错：builtinCommands.ts 里写 require('../tree/TreeRenderer')，实际文件在 cli/ 下，tree 命令会运行期崩。检查：与真实文件位置比对；修正：改为 ./TreeRenderer。
4. tsconfig 缺 outDir：未设 outDir，导致 npm test 找不到 dist/index.js。修正：加 outDir=dist 并 exclude 旧版 Circle.ts/Rect.ts。
5. 旧接口不兼容：根目录旧 Circle.ts/Rect.ts 缺 Shape 接口要求的 scale/set。检查：确认新架构已用 BaseShape+插件、无引用旧类；修正：编译排除而非删除，行为不受影响。
6. 加载器缺失：--config 分支引用了 PluginLoader 但文件不存在。修正：补 assembly/PluginLoader.ts 并新增配置加载测试。
7. AI 声称“已跑通”但无法查看本地仓库：凡 AI 无法真正执行到的结论，一律回到“对照源码逐行核对 + 自动化测试”来验收，而非采信口头保证。

> 上述修正已全部落到 npm run check 的自动化用例中，改一处即可回归验证。
