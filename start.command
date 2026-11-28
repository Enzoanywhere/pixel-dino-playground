#!/bin/zsh
cd "$(dirname "$0")" || exit 1
PYTHON="/Users/a123/.workbuddy/binaries/python/versions/3.13.12/bin/python3"
if [ ! -x "$PYTHON" ]; then
  PYTHON="$(command -v python3)"
fi
"$PYTHON" serve.py >/dev/null 2>&1 &
SERVER_PID=$!
sleep 1
open "http://127.0.0.1:8765"
echo "服务已启动，浏览器已打开。关闭此窗口或按 Ctrl+C 结束服务。"
trap 'kill "$SERVER_PID" 2>/dev/null; exit 0' INT TERM
wait "$SERVER_PID"
