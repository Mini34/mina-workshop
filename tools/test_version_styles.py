from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from version_styles import version_styles, prepare_pages
from configure_analytics import configure


class StyleVersions(unittest.TestCase):
    def test_cover_change_refreshes_only_the_cover_link(self):
        with TemporaryDirectory() as directory:
            site = Path(directory)
            css = site / 'assets/css'
            css.mkdir(parents=True)
            cover = css / 'cover.css'
            cover.write_text('old')
            (css / 'site.css').write_text('shared')
            home = site / 'index.html'
            home.write_text('<link href="assets/css/cover.css"><link href="assets/css/site.css">')
            version_styles(site)
            before = home.read_text().split('><')
            self.assertIn('cover.css?v=', before[0])
            cover.write_text('new')
            version_styles(site)
            after = home.read_text().split('><')
            self.assertNotEqual(before[0], after[0])
            self.assertEqual(before[1], after[1])
            version_styles(site)
            self.assertEqual(home.read_text().split('><'), after)

    def test_public_catalogue_changes_invalidate_work_page(self):
        with TemporaryDirectory() as directory:
            site = Path(directory)
            data = site / 'assets/data/work.json'
            data.parent.mkdir(parents=True)
            data.write_text('{"revision":1}')
            script = site / 'assets/js/work.js'
            script.parent.mkdir()
            script.write_text("fetch('assets/data/work.json')")
            page = site / 'work.html'
            page.write_text('<meta charset="utf-8"><script src="assets/js/work.js"></script>')
            prepare_pages(site)
            before = (script.read_text(), page.read_text())
            self.assertRegex(before[0], r'work\.json\?v=[a-f0-9]{12}')
            prepare_pages(site)
            self.assertEqual((script.read_text(), page.read_text()), before)
            data.write_text('{"revision":2}')
            prepare_pages(site)
            self.assertNotEqual(script.read_text(), before[0])
            self.assertNotEqual(page.read_text(), before[1])

    def test_policy_and_same_release_for_dynamic_imports(self):
        with TemporaryDirectory() as directory:
            site = Path(directory)
            js = site / 'assets/js'
            js.mkdir(parents=True)
            home = site / 'index.html'
            home.write_text('<head><meta charset="utf-8"><script src="assets/js/analytics.js"></script></head>')
            main = js / 'analytics.js'
            main.write_text("import './pass.js'; import('./pass.js'); import '../vendor/three.js';")
            module = js / 'pass.js'
            module.write_text('export const a=1')
            prepare_pages(site)
            html = home.read_text()
            version = html.split('analytics.js?v=')[1].split('"')[0]
            self.assertEqual(main.read_text().count(f'pass.js?v={version}'), 2)
            self.assertIn("'../vendor/three.js'", main.read_text())
            self.assertLess(html.index('Content-Security-Policy'), html.index('<script'))
            self.assertIn("script-src 'self';", html)
            prepare_pages(site)
            self.assertEqual(home.read_text(), html)
            module.write_text('export const a=2')
            prepare_pages(site)
            self.assertNotIn(version, home.read_text())
            self.assertEqual(configure(site, 'https://collector.example/collect'), 1)
            self.assertIn("connect-src 'self' https://collector.example/collect ", home.read_text())
