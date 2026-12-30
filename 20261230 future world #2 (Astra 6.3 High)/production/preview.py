from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
import sys
html=Path(sys.argv[1]).read_bytes()
class View(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path!='/':
            self.send_error(404);return
        self.send_response(200);self.send_header('Content-type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(html)));self.end_headers()
        self.wfile.write(html)
server=ThreadingHTTPServer(('127.0.0.1',19245),View);server.timeout=55
for i in range(3):server.handle_request()

