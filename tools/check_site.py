from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import re


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.references = []
        self.ids = set()

    def handle_starttag(self, tag, attributes):
        for name, value in attributes:
            if name in {'src', 'href'} and value:
                self.references.append(value)
            if name == 'id':
                assert value not in self.ids, f'Duplicate ID {value}'
                self.ids.add(value)


root = Path(__file__).resolve().parent.parent
page = Page()
page.feed((root / 'index.html').read_text(encoding='utf-8'))
for reference in page.references:
    url = urlsplit(reference)
    if url.scheme:
        continue
    if url.path:
        assert (root / url.path).is_file(), reference
    elif url.fragment:
        assert url.fragment in page.ids, reference

projects = (root / 'assets/js/projects.js').read_text(encoding='utf-8')
case_images = set(re.findall(r'src="(assets/img/[^"]+)"', projects))
assert len([name for name in case_images if '/aries/' in name]) == 5
for image in case_images:
    assert (root / image).is_file(), image

css = (root / 'assets/css/workshop.css').read_text(encoding='utf-8')
for font in re.findall(r'url\("([^"]+)"\)', css):
    assert (root / 'assets/css' / font).is_file(), font
print('Workshop HTML routes, project evidence images, and fonts verified.')
