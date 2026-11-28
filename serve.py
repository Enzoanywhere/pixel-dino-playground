#!/usr/bin/env python3
"""本地静态服务：摄像头权限要求安全上下文，localhost 满足要求。"""
import functools
import http.server
import mimetypes

PORT = 8765
ROOT = __import__("pathlib").Path(__file__).resolve().parent

mimetypes.add_type("application/wasm", ".wasm")
mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("application/octet-stream", ".task")


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


if __name__ == "__main__":
    handler = functools.partial(Handler, directory=str(ROOT))
    with http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler) as httpd:
        print(f"像素镜子小伙伴已启动: http://127.0.0.1:{PORT}", flush=True)
        httpd.serve_forever()
