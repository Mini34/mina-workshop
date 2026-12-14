"""Small local collector and aggregate report for anonymous portfolio events."""
import argparse
from datetime import datetime, timezone
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import sqlite3

DEFAULT_DB = Path.home() / '.mina-workshop' / 'analytics.sqlite3'
EVENTS = {
    'pageview': {'home', 'workbench', 'projects', 'research', 'about', 'contact', 'pico', 'ut-wind', 'other'},
    'resume_download': {''}, 'contact_click': {''},
    'entry_open': {'entry-pico', 'entry-aries', 'utwind-study', 'utek', 'safespool', 'power-quality', 'work-microgrid', 'work-can', 'work-trailhead'},
    'project_dialog_open': {'aries', 'pico', 'microgrid', 'quality', 'can', 'trailhead', 'other'},
    'bench_visit': {'pico', 'aries', 'utwind', 'utek', 'safespool', 'quality', 'microgrid', 'can', 'trailhead'},
    'cover_scene': {'stack', 'flux', 'bloom'}, 'scroll_milestone': {'25', '50', '75', '100'},
}


def initialize(db_path):
    Path(db_path).parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(db_path)) as db:
        db.execute('''CREATE TABLE IF NOT EXISTS aggregates (
            day TEXT NOT NULL, event TEXT NOT NULL, value TEXT NOT NULL, count INTEGER NOT NULL,
            PRIMARY KEY(day, event, value))''')
        db.commit()


def accept_event(body, db_path, day=None):
    if not isinstance(body, dict) or set(body) != {'event', 'value'}:
        return False
    event, value = body['event'], body['value']
    if not isinstance(event, str) or not isinstance(value, str) or value not in EVENTS.get(event, set()):
        return False
    day = day or datetime.now(timezone.utc).date().isoformat()
    initialize(db_path)
    with closing(sqlite3.connect(db_path)) as db:
        db.execute('''INSERT INTO aggregates(day,event,value,count) VALUES(?,?,?,1)
            ON CONFLICT(day,event,value) DO UPDATE SET count=count+1''', (day, event, value))
        db.commit()
    return True


def report(db_path, since=None, until=None):
    if not Path(db_path).exists():
        return []
    query = 'SELECT day,event,value,count FROM aggregates'
    filters, params = [], []
    if since:
        filters.append('day >= ?'); params.append(since)
    if until:
        filters.append('day <= ?'); params.append(until)
    if filters:
        query += ' WHERE ' + ' AND '.join(filters)
    query += ' ORDER BY day,event,value'
    with closing(sqlite3.connect(db_path)) as db:
        return [{'day': day, 'event': event, 'value': value or None, 'count': count}
                for day, event, value, count in db.execute(query, params)]


def make_handler(db_path, allowed_origin):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_args):
            pass  # Never log client addresses, request paths, or request contents.

        def send_json(self, status, body=None):
            payload = b'' if body is None else json.dumps(body).encode()
            self.send_response(status)
            self.send_header('Access-Control-Allow-Origin', allowed_origin)
            self.send_header('Vary', 'Origin')
            self.send_header('Cache-Control', 'no-store')
            if body is not None:
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.send_header('Content-Length', str(len(payload)))
            self.end_headers()
            if payload:
                self.wfile.write(payload)

        def do_OPTIONS(self):
            if self.path != '/collect' or self.headers.get('Origin') != allowed_origin:
                return self.send_json(403)
            self.send_response(204)
            self.send_header('Access-Control-Allow-Origin', allowed_origin)
            self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.send_header('Access-Control-Max-Age', '600')
            self.end_headers()

        def do_POST(self):
            if self.path != '/collect' or self.headers.get('Origin') != allowed_origin:
                return self.send_json(403)
            if self.headers.get('Content-Type', '').split(';', 1)[0].strip().lower() != 'application/json':
                return self.send_json(415)
            try:
                length = int(self.headers.get('Content-Length', '0'))
            except ValueError:
                return self.send_json(400)
            if length < 1 or length > 512:
                return self.send_json(413)
            try:
                body = json.loads(self.rfile.read(length))
            except (json.JSONDecodeError, UnicodeDecodeError):
                return self.send_json(400)
            if not accept_event(body, db_path):
                return self.send_json(400)
            self.send_json(204)

    return Handler


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--db', type=Path, default=DEFAULT_DB)
    parser.add_argument('--report', action='store_true', help='print aggregate rows as JSON and exit')
    parser.add_argument('--since', help='include dates on or after YYYY-MM-DD')
    parser.add_argument('--until', help='include dates on or before YYYY-MM-DD')
    parser.add_argument('--serve', action='store_true', help='run the private collector')
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=8492)
    parser.add_argument('--origin', default='http://127.0.0.1:8491', help='exact allowed browser origin')
    args = parser.parse_args()
    if args.report or not args.serve:
        print(json.dumps(report(args.db, args.since, args.until), indent=2))
    else:
        initialize(args.db)
        ThreadingHTTPServer((args.host, args.port), make_handler(args.db, args.origin)).serve_forever()


if __name__ == '__main__':
    main()
