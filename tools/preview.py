"""Serve the public site and its loopback-only anonymous analytics collector."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sys
from urllib.parse import urlsplit, parse_qs
from io import BytesIO

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from analytics import DEFAULT_DB, accept_event, initialize
from dashboard import dashboard
from version_styles import POLICY

class Preview(SimpleHTTPRequestHandler):
    def end_headers(self):
        # Revalidate the page and its module graph on every preview visit.
        path = urlsplit(self.path).path
        if path == '/' or path.endswith(('.html', '.css', '.js')):
            self.send_header('Cache-Control', 'no-cache')
        if path == '/' or path.endswith('.html'):
            self.send_header('Content-Security-Policy', POLICY)
        super().end_headers()

    def send_head(self):
        url = urlsplit(self.path)
        if url.path == '/analytics':
            local_hosts = {f'{name}:{self.server.server_port}' for name in ('localhost','127.0.0.1')}
            if self.headers.get('Host') not in local_hosts:
                return self.send_error(403)
            days = 30 if parse_qs(url.query).get('days') == ['30'] else 7
            page = dashboard(self.server.analytics_db, days)
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(page)))
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Security-Policy', "frame-ancestors 'none'; default-src 'self'; style-src 'self' 'unsafe-inline'")
            self.end_headers()
            return BytesIO(page)
        if url.path.startswith('/draft/'):
            return self.send_draft(url.path.removeprefix('/draft/'))
        target = Path(self.translate_path(self.path)).resolve()
        public = {'index.html', '404.html', 'sitemap.xml', 'robots.txt', 'workbench.html', 'projects.html', 'research.html', 'about.html', 'contact.html','pico.html','ut-wind.html','work.html','for.html'}
        if target != ROOT and not target.is_relative_to(ROOT / 'assets'):
            if target.parent != ROOT or target.name not in public:
                return self.send_error(404)
        return super().send_head()

    def send_draft(self, name):
        # An unpublished employer page. Only this computer can request it.
        path = self.server.draft.get(name)
        local_hosts = {f'{host}:{self.server.server_port}' for host in ('localhost', '127.0.0.1')}
        if not path or self.headers.get('Host') not in local_hosts:
            return self.send_error(404)
        body = path.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json' if name == 'page.json' else 'application/octet-stream')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        return BytesIO(body)

    def list_directory(self, path):
        return self.send_error(404)

    def log_message(self, format, *args):
        pass  # Local preview must not retain visitor addresses or request URLs.

    def do_POST(self):
        origin = self.headers.get('Origin', '')
        try:
            parsed = urlsplit(origin)
            allowed_origin = (parsed.scheme == 'http' and parsed.hostname in {'127.0.0.1', 'localhost'}
                              and parsed.port == self.server.server_port and not parsed.path and not parsed.query and not parsed.fragment)
        except ValueError:
            allowed_origin = False
        if self.path not in ('/collect','/sign') or not allowed_origin:
            return self.send_error(403)
        if self.headers.get('Content-Type', '').split(';', 1)[0].strip().lower() != 'application/json':
            return self.send_error(415)
        try:
            length = int(self.headers.get('Content-Length', '0'))
        except ValueError:
            return self.send_error(400)
        if length < 1 or length > 512:
            return self.send_error(413)
        try:
            event = json.loads(self.rfile.read(length))
        except (json.JSONDecodeError, UnicodeDecodeError):
            return self.send_error(400)
        if self.path == '/sign':
            # A local preview exercises the flow without writing personal details anywhere.
            if not isinstance(event, dict) or set(event) != {'first_name', 'entry_id'}:
                return self.send_error(400)
            self.send_response(204)
            self.end_headers()
            return
        if not accept_event(event, self.server.analytics_db):
            return self.send_error(400)
        self.send_response(204)
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8491, help='loopback preview and collector port')
    parser.add_argument('--db', type=Path, default=DEFAULT_DB)
    parser.add_argument('--draft', type=Path, help='employer page to preview at /for.html?draft')
    parser.add_argument('--draft-resume', type=Path, help='PDF for that page')
    parser.add_argument('--draft-image', type=Path, help='WebP picture of that PDF')
    args = parser.parse_args()
    initialize(args.db)
    server = ThreadingHTTPServer(('127.0.0.1', args.port), partial(Preview, directory=str(ROOT)))
    server.analytics_db = args.db
    server.draft = {'page.json': args.draft, 'resume': args.draft_resume, 'preview': args.draft_image}
    server.serve_forever()
