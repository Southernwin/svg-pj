# doc/README 增补（合入 doc/README.md 或并列交付）

## 扩展点清单（补齐"违约如何报错"等列）

| 扩展点 | 接口名 | 职责 | 内核调用位置（文件/函数） | 已有实现 | 禁用本阶段可选扩展时行为 | 违约时框架如何报错 |
|---|---|---|---|---|---|---|
| ShapeProvider | `extensionPoints.ts:ShapeProvider` | 一种图形创建/读回 | `builtinCommands.create`、`SvgIO.buildShape`（parse） | rect…polygon 内置 + `plugin-shape-box` | 仅剩内置 6 种，`create box` 报 `error: unknown shape type: box` | 类型冲突报 `unknown shape type`；读回未装插件降级为 `g` 并 warning；创建子树 id 冲突报 `id already exists` |
| Command | `extensionPoints.ts:Command` | 一条命令 | `Repl`/`commands.get(name).run` | 内置命令表 + `stats`、`dir` | 无 stats/dir，执行报 `error: unknown command: <name>` | 未知命令报 `error: unknown command: <name>` |
| TreeDecorator | `extensionPoints.ts:TreeDecorator` | 树行尾标签 | `builtinCommands.tree` 调 `TreeRenderer.render(..., decorators.all())` | `modified-star`、`(box)` | 无标签时 tree 基线逐字节不变 | `label` 返回 null 表示不加标签；渲染器不感知具体标签 |
| AttributeHandler | `extensionPoints.ts:AttributeHandler` | 属性在某图形的语义 | `builtinCommands.set` 调 `attributes.matching/handler.apply` | `box-attributes` | 无处理器时回落 Phase1 白名单，未定义属性报 `error: unknown attribute` | 同优先级多命中报 `ambiguous attribute handler`；apply 抛错回滚并 `error:<msg>`，不再回落 |

## dir 的目录访问接口与适配器角色

| 适配器角色 | 代码 | 职责 |
|---|---|---|
| Target/端口 | `DirectoryReader.readDir(path)` | dir 依赖的稳定抽象，与具体文件系统解耦 |
| Adapter | `FileSystemDirectoryReader` | 把被适配者 `node:fs.readdirSync` 转换为 `DirectoryReader` |
| Adaptee（被适配者） | `node:fs` | 真实文件系统 API |
| Client | `DirCommand.run` | 只通过 `DirectoryReader` 取目录项，可注入测试替身 |

符号链接等特殊项：以 `isDirectory()` 判定，非目录（含符号链接文件、符号链接目录在 Node 下按 `isDirectory()` 实际目标）统一记为 `[FILE]`，不遍历其目标。

## 两种装配与配置格式

- 方式 A 改代码：`assembly/codeAssembly.ts` 显式 import 并 `activate(ctx)` 全部示例插件，入口 `node dist/index.js --code`。
- 方式 B 改配置：仓库根 `plugins.config.json` 声明 `plugins[].module`，入口 `node dist/index.js --config plugins.config.json`；加载器只依赖 `{manifest, activate}` 约定，不硬编码任何插件导入/名称映射/分支。
- 配置项字段：`module`(必填，相对路径以配置文件目录为基准)、`enabled`(缺省 true，false 跳过)、`options`(透传给 activate 第二参)。
- 失败文案（固定）：`error: plugin not found: <module>` / `error: plugin has no default export: <module>` / `error: plugin manifest mismatch: <name> (declared: …, registered: …)` / `error: plugin failed to activate: <name> (<reason>)` / `error: duplicate registration: <category>/<name>` / `error: invalid plugin config`。均不中断启动。

## 过程节点与提交建议（普通 commit，收尾打 tag p2）

1. VSCode 实践：A.1 文件角标 + A.2 大纲 + A.3 说明（已在 vscode-extension/ 与本 doc）。
2. 框架可扩展：四扩展点就位、内核不按名枚举、Phase1 回归、`docs/metrics/generate.sh` 首次产出。
3. 命令插件完成：stats/dir + dir 测试替身/真实适配器测试。
4. box 接入：两种装配各演示一次（用 doc/transcript/cli-box.txt）。
5. 标签完成：modified-star 与 (box) 并存。
6. 收尾：README 架构对比 + tag p2。
