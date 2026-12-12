from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from version_styles import version_styles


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
