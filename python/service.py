import json
import sys
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlparse


PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 5050


class SimpleHandler(BaseHTTPRequestHandler):
    def _send_json(self, payload, status=200):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)

        if parsed.path == "/health":
            self._send_json({"status": "ok", "service": "python-helper"})
            return

        if parsed.path == "/time":
            now = datetime.now(timezone.utc).astimezone()
            self._send_json(
                {
                    "now": now.isoformat(),
                    "display": now.strftime("%Y-%m-%d %H:%M:%S"),
                    "timezone": str(now.tzinfo),
                }
            )
            return

        if parsed.path == "/focus":
            query = parse_qs(parsed.query)
            pending = int(query.get("pending", ["0"])[0])
            completed = int(query.get("completed", ["0"])[0])
            now = datetime.now(timezone.utc).astimezone()
            hour = now.hour

            if pending == 0:
                suggestion = "任务已经清空，可以放心收尾或休息一下。"
            elif pending <= 3:
                suggestion = "任务不多，先把最重要的一条做完，今天会很轻松。"
            elif hour < 12:
                suggestion = "上午适合处理最难的任务，建议先专注完成一条高优先级事项。"
            else:
                suggestion = "下午适合推进收尾工作，先清掉一条容易完成的任务建立节奏。"

            self._send_json(
                {
                    "pending": pending,
                    "completed": completed,
                    "suggestion": suggestion,
                    "generatedAt": now.strftime("%Y-%m-%d %H:%M:%S"),
                }
            )
            return

        self._send_json({"message": "Not found"}, status=404)

    def log_message(self, format, *args):
        return


def run():
    server = HTTPServer(("127.0.0.1", PORT), SimpleHandler)
    print(f"Python helper service started on http://127.0.0.1:{PORT}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    run()
