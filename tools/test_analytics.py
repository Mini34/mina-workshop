import sqlite3
import sys
import tempfile
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from threading import Thread
import unittest
from contextlib import closing
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from analytics import accept_event, make_handler, report
from configure_analytics import configure
from dashboard import dashboard


class AnalyticsTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.db = Path(self.temp.name) / 'metrics.sqlite3'

    def tearDown(self):
        self.temp.cleanup()

    def test_persists_only_bounded_aggregate_counts(self):
        event = {'event': 'pageview', 'value': 'home'}
        self.assertTrue(accept_event(event, self.db, '2026-12-11'))
        self.assertTrue(accept_event(event, self.db, '2026-12-11'))
        self.assertEqual(report(self.db), [{'day': '2026-12-11', 'event': 'pageview', 'value': 'home', 'count': 2}])
        with closing(sqlite3.connect(self.db)) as db:
            columns = {row[1] for row in db.execute('PRAGMA table_info(aggregates)')}
        self.assertEqual(columns, {'day', 'event', 'value', 'count'})

    def test_rejects_unbounded_or_extra_fields(self):
        bad = [
            {'event': 'pageview', 'value': 'https://site.test/?secret=x'},
            {'event': 'pageview', 'value': 'home', 'url': '/?secret=x'},
            {'event': 'unknown', 'value': ''},
            {'event': 'resume_download', 'value': 'resume.pdf'},
        ]
        for item in bad:
            self.assertFalse(accept_event(item, self.db, '2026-12-11'))
        self.assertEqual(report(self.db), [])

    def test_private_dashboard(self):
        self.assertIn(b'No activity in this period', dashboard(self.db))
        accept_event({'event': 'bench_visit', 'value':'utwind'}, self.db)
        self.assertIn(b'UT Wind', dashboard(self.db, 30))
        self.assertTrue(accept_event({'event':'pageview', 'value':'research'}, self.db))
        self.assertIn(b'Research</span><meter min="0" max="1" value="1">', dashboard(self.db))

    def test_configure_collector(self):
        folder = Path(self.temp.name)
        source = '<head><script src="assets/js/analytics.js"></script></head>'
        page = folder / 'index.html'
        page.write_text(source, encoding='utf-8')
        self.assertEqual(configure(folder, ''), 0)
        self.assertEqual(page.read_text(encoding='utf-8'), source)
        with self.assertRaises(ValueError):
            configure(folder, 'http://example.org/collect')
        self.assertEqual(configure(folder, 'https://example.org/collect'), 1)
        self.assertIn('portfolio-analytics-endpoint', page.read_text(encoding='utf-8'))

    def test_date_filters(self):
        accept_event({'event': 'contact_click', 'value': ''}, self.db, '2026-12-10')
        accept_event({'event': 'contact_click', 'value': ''}, self.db, '2026-12-11')
        self.assertEqual(len(report(self.db, since='2026-12-11')), 1)

    def test_http_collector_checks_origin_and_payload(self):
        origin = 'http://portfolio.test'
        server = ThreadingHTTPServer(('127.0.0.1', 0), make_handler(self.db, origin))
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            connection = HTTPConnection('127.0.0.1', server.server_port)
            connection.request('POST', '/collect', '{"event":"pageview","value":"home"}', {
                'Origin': origin, 'Content-Type': 'application/json',
            })
            self.assertEqual(connection.getresponse().status, 204)
            connection.request('POST', '/collect', '{"event":"pageview","value":"home"}', {
                'Origin': 'http://attacker.test', 'Content-Type': 'application/json',
            })
            self.assertEqual(connection.getresponse().status, 403)
            connection.close()
            self.assertEqual(report(self.db)[0]['count'], 1)
        finally:
            server.shutdown()
            server.server_close()
            worker.join()


if __name__ == '__main__':
    unittest.main()
