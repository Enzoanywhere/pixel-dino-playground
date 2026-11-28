#!/bin/zsh
# 兜底清理：删除工程内 .tmp/ 下残留的测试 Chrome 进程和临时文件。
# 正常流程下 test-browser.sh 已自动清理；本脚本用于异常中断后的回收。

set -u

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP_ROOT="$ROOT/.tmp"

if [ -d "$TMP_ROOT" ]; then
  echo "[clean] 清理前 .tmp：$(du -sh "$TMP_ROOT" | cut -f1)"
else
  echo "[clean] .tmp 不存在，无需清理"
fi

# 只杀使用本工程 .tmp 下 profile 的进程，不碰日常 Chrome
pkill -f -- "user-data-dir=$TMP_ROOT" 2>/dev/null || true
sleep 0.4
pkill -9 -f -- "user-data-dir=$TMP_ROOT" 2>/dev/null || true
rm -rf "$TMP_ROOT"

if [ -d "$TMP_ROOT" ]; then
  echo "[clean] 残留未删干净，请手动检查：$TMP_ROOT" >&2
  exit 1
fi
echo "[clean] 完成：测试进程与 .tmp 已清空"
