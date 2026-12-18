#!/usr/bin/env python3
"""Local web server for Nutes Kartel.

    python3 serve.py            # http://localhost:8765
    python3 serve.py 8000       # another port

Like `python3 -m http.server`, but it tells the browser to re-check every file on each load
(Cache-Control: no-cache). The plain server lets browsers keep old copies of the JavaScript
files, so after a `git pull` the page can run a mix of old and new files and stop loading.
It also listens on your network, so other devices on the same Wi-Fi can open
http://<this computer's IP>:8765.
"""
import http.server
import os
import socket
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


def lan_ip():
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(('10.255.255.255', 1))   # no packet is sent; this just picks the outgoing interface
            return s.getsockname()[0]
    except OSError:
        return None


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    NoCacheHandler.extensions_map.update({'.js': 'text/javascript', '.mjs': 'text/javascript'})
    with http.server.ThreadingHTTPServer(('', port), NoCacheHandler) as httpd:
        ip = lan_ip()
        print(f'Nutes Kartel running at http://localhost:{port}' + (f'  (network: http://{ip}:{port})' if ip else ''))
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass
