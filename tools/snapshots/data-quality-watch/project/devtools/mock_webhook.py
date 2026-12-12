"""開発用：Slack の Incoming Webhook の受け口（http://localhost:4795/hooks/data-alerts）。届いた通知を表示する"""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class H(BaseHTTPRequestHandler):
    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        print("── #data-alerts に届いた通知 ──\n" + body["text"], flush=True)
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"ok")

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    print("Webhook の受け口（#data-alerts）：http://localhost:4795/hooks/data-alerts", flush=True)
    ThreadingHTTPServer(("127.0.0.1", 4795), H).serve_forever()
