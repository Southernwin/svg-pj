# 架构决策记录（ADR）

## ADR-1 属性扩展点契约（AttributeHandler）

- 背景：box 的 `fill`/`label` 需按内部结构改写子部件，且不能把 `label` 塞进内核属性白名单。
- 决策：
  - 访问图形：处理器通过 `PluginContext` 的公开接口 `ctx.doc.root.find(id)` 取得目标图形、用 `instanceof Group && kind==='box'` 判断类型，再操作其公开子部件；图形字段仍封装在 BaseShape/Group 内。
  - 多处理器命中：`handles()` 全量收集 → 按 `priority` 升序取最优；同优先级视为歧义，报 `error: ambiguous attribute handler ...` 并拒绝执行（不覆盖）。
  - 一次 set = 一个 undo 单元：内核用 `snapshot/restore` 取命令前后快照，包成 `MementoSetCommand`（before/after），一次 `undo` 整体恢复、一次 `redo` 整体重做。
  - 失败回滚：`apply` 抛错时内核 `restore(before)`，文档与 undo/redo 历史都保持在命令执行前状态，且不再回落到默认白名单处理。
- 备选：让图形色方法自己处理属性（被否，无法独立注册与组合、且会侵入内核分支）。

## ADR-2 box 读回降级与不变量

- 读回降级：带 `data-kind="box"` 的分组，装了 box 插件时经 `fromParsed` 还原；未装该插件时内核无法识别该 kind，降级为普通 `g` 并输出 warning，绝不生成"半成品 box"。
- 缺子部件/类型错误：`fromParsed` 抛错即"该插件在场但读回失败"，按"警告并降级为普通分组"处理（ADR 选定：降级优于整体拒绝，保证已装插件下其他节点仍可加载），原未装插件路径同样降级。
- 全局 id 唯一性优先于降级：重复 id 不能靠降级消除，必须拒绝（创建期整棵子树预检；读回期重复 id 仍按内核唯一性处理）。
- 不变量：box 的必需子件（直接父为 box 容器）不得被 `delete`/`addto` 删除或移出（命令层拒绝 `cannot delete/move box part`）；`ungroup` 对 kind!=='g' 的容器一律拒绝，box 不可被拆散。
- 备选：整体拒绝整个文档读入（被否，破坏其他节点可用性）；不保护子件（被否，会产生残缺 box）。

## ADR-3 dirty 语义（modified-star）与祖先传播

- dirty 判定：按"节点 `toSVG()` 与上次保存点不一致"，即 `undo` 回到保存点后 `*` 自动消失（而非"发生过编辑命令就不消失"）。
- 新建节点：保存点不存在该 id → 立即标 `*`（新建即视为相对保存点的改动）。
- 祖先传播：子图形修改时**不**向祖先容器行传播 `*`（只标实际变化的行），保持标签语义局部、可预测；多个容器自身被改才各自标 `*`。
- 同行多标签拼接顺序：按注册表注册顺序追加（box 类型标签 `(box)` 在前、`modified-star` 的 `*` 在后的相对顺序由注册顺序决定，两个标签互不感知）。
- 状态封装：dirty 判定所需的保存点引用封装在 `ModifiedStarDecorator` 实例字段（持有 doc 引用读 savedRoot），不使用模块级变量。
- 备选：编辑即标、undo 不消失（被否，与"内容与保存点一致"直觉不符）；祖先向上传染（被否，标签噪声大）。

## ADR-4 配置清单校验时机（加载器）

- 校验时机：插件 `activate` 成功之后、提交到真实注册表之前，比较 `manifest.contributes` 与本次暂存注册的四类名称集合；不一致即 `error: plugin manifest mismatch`，撤销该插件全部暂存注册、继续后续插件。
- 暂存/提交模型：activate 期间四类注册表被替换为暂存代理，校验/激活任一失败丢弃暂存即天然回滚；重复名在提交阶段检测 `error: duplicate registration: <category>/<name>`。
- 选项与开关：`enabled:false` 在解析阶段完全跳过；`options` 作为 activate 第二实参透传。
- 顶层容错：配置缺失/语法错/结构非数组 → `error: invalid plugin config` 并以默认内置能力启动；模块解析失败与 activate 抛错分别归入 `plugin not found` 与 `plugin failed to activate`，不混淆。
- 备选：边 activate 边直接注册（被否，失败无法干净回滚）。
