# docs/metrics

本目录内容由 `generate.sh` 从 git 历史自动生成，不接受手填。CLI 范围计算，VSCode 扩展单独列出不混入 CLI 增量；依赖包与构建产物（node_modules、dist）已排除。

执行：在仓库根运行 `bash docs/metrics/generate.sh [base] [head]`，默认 `base=final`、`head=p2`。

输出三部分：
1. 文件清单与职责（head 下 `src/**/*.ts`，标注 kernel/assembly/plugins 三类）。
2. 行数按「内核 / 装配处 / 插件」三类拆分。
3. 圈复杂度增量（对比 `final` 与 `p2`，逐文件 base/head/delta；圈复杂度用判定关键字粗估：1 + if/for/while/case/catch/&&/||/?）。

> 说明：圈复杂度为脚本静态粗估，口径在脚本内固定、可复现；若课程要求专用工具，把 `cyclomatic()` 换成该工具调用即可，其余流程不变。
