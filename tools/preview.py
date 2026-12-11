"""Serve only the public site locally, without exposing repository metadata."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

class Preview(SimpleHTTPRequestHandler):
    def send_head(self):
        target = Path(self.translate_path(self.path)).resolve()
        public = {'index.html', '404.html', 'sitemap.xml', 'robots.txt'}
        if target != ROOT and not target.is_relative_to(ROOT / 'assets'):
            if target.parent != ROOT or target.name not in public:
                return self.send_error(404)
        return super().send_head()

    def list_directory(self, path):
        return self.send_error(404)

    def log_message(self, format, *args):
        if args and '404' in args:
            super().log_message(format, *args)

if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', 8491), partial(Preview, directory=str(ROOT))).serve_forever()
