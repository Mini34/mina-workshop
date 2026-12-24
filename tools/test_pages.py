from html.parser import HTMLParser
from pathlib import Path
import re
import struct
import unittest


ROOT = Path(__file__).resolve().parent.parent
VOID = {'area', 'br', 'col', 'hr', 'img', 'input', 'link', 'meta', 'source', 'wbr'}


class Outline(HTMLParser):
    """Collect heading levels, and the visible text beside each spoken label."""
    def __init__(self, markup):
        super().__init__()
        self.stack = []
        self.headings = []
        self.labels = []
        self.links = {}
        self.feed(markup)

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if re.fullmatch('h[1-6]', tag) and not any(item['tag'] == 'dialog' for item in self.stack):
            self.headings.append(int(tag[1]))
        if tag not in VOID:
            hidden = attrs.get('aria-hidden') == 'true' or any(item['hidden'] for item in self.stack)
            self.stack.append({'tag': tag, 'attrs': attrs, 'hidden': hidden, 'text': ''})

    def handle_data(self, data):
        if self.stack and not self.stack[-1]['hidden']:
            for item in self.stack:
                item['text'] += ' ' + data

    def handle_endtag(self, tag):
        while self.stack:
            item = self.stack.pop()
            if item['tag'] == tag:
                break
        else:
            return
        text = ' '.join(item['text'].split())
        if tag == 'a' and 'href' in item['attrs']:
            self.links[item['attrs']['href']] = text
        if tag in ('a', 'button') and text and 'aria-label' in item['attrs']:
            self.labels.append((text, item['attrs']['aria-label']))


def words(value):
    return re.findall(r'[\w.]+', value.lower().replace('×', '').replace('&', 'and'))


def jpeg_size(path):
    data = path.read_bytes()
    assert data[:2] == b'\xff\xd8', path
    at = 2
    while True:
        marker, length = struct.unpack('>xBH', data[at:at + 4])
        if marker in (0xC0, 0xC1, 0xC2):
            height, width = struct.unpack('>HH', data[at + 5:at + 9])
            return width, height
        at += 2 + length


pages = {path.name: path.read_text(encoding='utf-8') for path in ROOT.glob('*.html')}


PUBLIC = ('index.html', 'workbench.html', 'projects.html', 'research.html', 'about.html', 'contact.html',
          'pico.html', 'ut-wind.html')


def luminance(colour):
    parts = [int(colour[at:at + 2], 16) / 255 for at in (1, 3, 5)]
    red, green, blue = [part / 12.92 if part <= .04045 else ((part + .055) / 1.055) ** 2.4 for part in parts]
    return .2126 * red + .7152 * green + .0722 * blue


def contrast(first, second):
    light, dark = sorted((luminance(first), luminance(second)), reverse=True)
    return (light + .05) / (dark + .05)


class HouseStyle(unittest.TestCase):
    def test_every_palette_is_readable(self):
        css = (ROOT / 'assets/css/portfolio.css').read_text(encoding='utf-8')
        blocks = re.findall(r'\{([^}]*--sheet:[^}]*)\}', css)
        self.assertEqual(len(blocks), 3)
        for block in blocks:
            palette = dict(re.findall(r'--([\w-]+):\s*(#[0-9a-f]{6})', block))
            with self.subTest(sheet=palette['sheet']):
                for surface in ('sheet', 'inset'):
                    for text in ('type', 'secondary', 'accent-type'):
                        self.assertGreaterEqual(contrast(palette[text], palette[surface]), 4.5, (text, surface))
                    for line in ('trace', 'event-1', 'event-2'):
                        self.assertGreaterEqual(contrast(palette[line], palette[surface]), 3, (line, surface))
                self.assertGreaterEqual(contrast(palette['plot-trace'], palette['plot']), 3)

    def test_headings_use_one_style(self):
        for name in PUBLIC:
            for heading in re.findall(r'<h[1-3][^>]*>(.*?)</h[1-3]>', pages[name], re.S):
                with self.subTest(page=name, heading=heading):
                    self.assertNotRegex(heading, r'<(em|i|b|strong)\b')

    def test_arrow_marks_only_links_that_leave_the_site(self):
        for name in PUBLIC:
            for target, body in re.findall(r'<a\b[^>]*href="([^"]*)"[^>]*>(.*?)</a>', pages[name], re.S):
                if '↗' in body:
                    with self.subTest(page=name, link=target):
                        self.assertRegex(target, r'^https?://')


class PageQuality(unittest.TestCase):
    def test_headings_do_not_skip_a_level(self):
        for name, markup in pages.items():
            with self.subTest(page=name):
                levels = Outline(markup).headings
                self.assertEqual(levels[0], 1)
                for before, after in zip(levels, levels[1:]):
                    self.assertLessEqual(after, before + 1, levels)

    def test_spoken_labels_include_the_visible_words(self):
        # Voice control users say what they can read on the link.
        for name, markup in pages.items():
            for text, label in Outline(markup).labels:
                with self.subTest(page=name, text=text):
                    self.assertIn(' '.join(words(text)), ' '.join(words(label)))

    def test_missing_page_leads_back_to_the_portfolio(self):
        markup = pages['404.html']
        page = Outline(markup)
        home = 'https://minasoliman.ca/'
        for path in ('', 'workbench.html', 'projects.html', 'research.html', 'about.html', 'contact.html'):
            self.assertIn(home + path, page.links)
        self.assertNotIn('has moved', markup)
        # The host serves this file at any depth, so relative addresses would break.
        for url in re.findall(r'(?:href|src)="([^"]+)"', markup):
            if url.startswith('#'):
                continue
            self.assertTrue(url.startswith(home), url)
            self.assertTrue((ROOT / (url.removeprefix(home) or 'index.html')).is_file(), url)

    def test_resume_has_a_readable_title(self):
        data = (ROOT / 'assets/documents/mina-soliman-resume.pdf').read_bytes()
        self.assertNotIn(b'about:blank', data)
        title = re.search(rb'/Title\s*(?:<([0-9A-Fa-f]+)>|\(([^)]*)\))', data)
        self.assertIsNotNone(title)
        text = bytes.fromhex(title[1].decode()).decode('utf-16') if title[1] else title[2].decode('latin-1')
        self.assertEqual(text, 'Mina Soliman Résumé')

    def test_cover_states_the_internship_goal(self):
        links = Outline(pages['index.html']).links
        self.assertIn('Summer 2027 internship', links['contact.html#contact'])

    def test_contact_gives_an_email_address(self):
        links = Outline(pages['contact.html']).links
        address, = [href.removeprefix('mailto:') for href in links if href.startswith('mailto:')]
        self.assertRegex(address, r'^[\w.]+@[\w.]+$')
        self.assertIn(address, links['mailto:' + address])

    def test_one_press_downloads_the_resume_and_opens_the_preview(self):
        saves = 'download="Mina Soliman Resume.pdf"'
        for name in PUBLIC:
            with self.subTest(page=name):
                button = re.search(r'<a [^>]*id="resume-link"[^>]*>', pages[name])[0]
                self.assertIn('aria-haspopup="dialog"', button)
                self.assertIn(saves, button)
                dialog = pages[name].split('<dialog class="resume-dialog"')[1].split('</dialog>')[0]
                self.assertEqual(dialog.count(saves), 1)
        frame = re.search(r'<a [^>]*id="resume-frame-action"[^>]*>', pages['workbench.html'])[0]
        self.assertIn(saves, frame)
        # The page-not-found screen has no preview, so its button only downloads.
        self.assertIn(saves, re.search(r'<a [^>]*id="resume-link"[^>]*>', pages['404.html'])[0])

    def test_synthetic_model_follows_the_project_index(self):
        markup = pages['projects.html']
        self.assertLess(markup.index('id="project-index"'), markup.index('id="study"'))

    def test_each_page_has_its_own_preview_image(self):
        seen = set()
        for name in PUBLIC:
            with self.subTest(page=name):
                meta = dict(re.findall(r'<meta (?:property|name)="((?:og:image|twitter:card)[\w:]*)" content="([^"]*)"', pages[name]))
                url = meta['og:image']
                self.assertTrue(url.startswith('https://minasoliman.ca/assets/img/') and url.endswith('.jpg'), url)
                self.assertNotIn(url, seen)
                seen.add(url)
                path = ROOT / url.removeprefix('https://minasoliman.ca/')
                self.assertEqual(jpeg_size(path), (1200, 630))
                self.assertLess(path.stat().st_size, 300_000)
                self.assertEqual((meta['og:image:type'], meta['og:image:width'], meta['og:image:height']),
                                 ('image/jpeg', '1200', '630'))
                self.assertTrue(meta['og:image:alt'])
                self.assertEqual(meta['twitter:card'], 'summary_large_image')

    def test_pico_page_opens_with_the_measured_grounding_result(self):
        opening = pages['pico.html'].split('</header>')[0]
        self.assertIn('86', opening)
        self.assertIn('0.2 mV', opening)


if __name__ == '__main__':
    unittest.main()
