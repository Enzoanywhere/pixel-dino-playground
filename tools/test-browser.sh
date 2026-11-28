#!/bin/zsh
# 测试专用无头 Chrome 启动器。
# 关键约定：临时文件只放工程内 .tmp/，后台下载全关，退出（含 Ctrl+C / 报错）自动清理进程和目录。
# 用法：tools/test-browser.sh [调试端口，默认 9223] [打开的地址，默认 about:blank]

set -u

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP_ROOT="$ROOT/.tmp"
PROFILE="$TMP_ROOT/chrome-test-profile"
PORT="${1:-9223}"
URL="${2:-about:blank}"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

if [ ! -x "$CHROME" ]; then
  echo "找不到 Chrome：$CHROME" >&2
  exit 1
fi

# 每次都从干净 profile 开始，并先清掉上次可能残留的同 profile 进程
pkill -f -- "user-data-dir=$PROFILE" 2>/dev/null || true
rm -rf "$PROFILE"
mkdir -p "$TMP_ROOT"

cleanup() {
  trap - EXIT INT TERM
  pkill -f -- "user-data-dir=$PROFILE" 2>/dev/null || true
  sleep 0.4
  pkill -9 -f -- "user-data-dir=$PROFILE" 2>/dev/null || true
  rm -rf "$PROFILE"
  local left
  left="$(du -sh "$TMP_ROOT" 2>/dev/null | cut -f1)"
  echo "[clean] 测试 Chrome 进程与 profile 已清理；.tmp 剩余：${left:-0}"
}
trap cleanup EXIT INT TERM

echo "[test-browser] profile：$PROFILE"
echo "[test-browser] 调试端口：$PORT  地址：$URL"
echo "[test-browser] 按 Ctrl+C 退出会自动清理，不会留下临时文件"

"$CHROME" \
  --headless=new \
  --no-sandbox \
  --remote-debugging-port="$PORT" \
  --user-data-dir="$PROFILE" \
  --no-first-run \
  --no-default-browser-check \
  --disable-background-networking \
  --disable-component-update \
  --disable-sync \
  --disable-default-apps \
  --disable-extensions \
  --disable-background-timer-throttling \
  --disable-renderer-backgrounding \
  --disable-client-side-phishing-detection \
  --disable-domain-reliability \
  --disable-features=OptimizationGuideModelDownloading,Translate,MediaRouter \
  "$URL" &

CHROME_PID=$!
wait "$CHROME_PID" || true
