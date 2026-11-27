#!/usr/bin/env bash
# docs/metrics 生成脚本：从 git 历史对比 final 与 p2，按 内核/装配/插件 三类统计行数与圈复杂度增量。
# 依赖：git、标准 coreutils。数字全部脚本生成，禁止手填。
# 用法：在仓库根执行  bash docs/metrics/generate.sh  （输出覆盖写到 docs/metrics/）
set -euo pipefail
BASE="${1:-final}"; HEAD="${2:-p2}"
OUT="$(dirname "$0")"
REF() { git show "${1}:${2}" 2>/dev/null || true; }

# 分类：kernel / assembly / plugins（CLI 范围，排除 node_modules/dist 与 vscode-extension）
category() {
  case "$1" in
    src/kernel/*) echo kernel ;;
    src/assembly/*) echo assembly ;;
    src/plugins/*) echo plugins ;;
    *) echo other ;;
  esac
}

# 圈复杂度粗估：1 + 判定关键字计数(if/for/while/case/catch/&&/||/?:)
cyclomatic() {
  local src="$1"; local n
  n=$(printf '%s\n' "$src" | grep -oE '\b(if|for|while|case|catch)\b|&&|\|\||\?' | wc -l | tr -d ' ')
  echo $(( n + 1 ))
}

echo "# metrics (base=${BASE} head=${HEAD})"
echo
echo "## 1. 文件清单与职责（head 下 src/ 内 .ts，CLI 范围）"
git ls-tree -r --name-only "$HEAD" -- src | grep '\.ts$' | while read -r f; do
  printf '%s\t%s\t%s\n' "$(printf '%s' "$f" | sed 's#.*/##')" "$(category "$f")" "-"
done

echo
echo "## 2. 行数按三类拆分（head）"
for c in kernel assembly plugins; do
  lines=0
  while read -r f; do
    [ -n "$f" ] || continue
    l=$(REF "$HEAD" "$f" | wc -l | tr -d ' '); lines=$(( lines + l ))
  done < <(git ls-tree -r --name-only "$HEAD" -- src | grep '\.ts$' | while read -r f; do [ "$(category "$f")" = "$c" ] && echo "$f"; done)
  printf '%s\t%s\n' "$c" "$lines"
done

echo
echo "## 3. 圈复杂度增量（对比 ${BASE} -> ${HEAD}，仅 head 存在且 base 也统计的文件）"
git ls-tree -r --name-only "$HEAD" -- src | grep '\.ts$' | while read -r f; do
  h=$(cyclomatic "$(REF "$HEAD" "$f")")
  b=$(cyclomatic "$(REF "$BASE" "$f")")
  echo "${f}\tkernel_or_other=$(category "$f")\tbase=${b}\thead=${h}\tdelta=$(( h - b ))"
done
