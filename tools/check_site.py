from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import re


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.references = []
        self.ids = set()
        self.entries = []
        self.filters = set()
        self.current_entry = None

    def handle_starttag(self, tag, attributes):
        attrs = dict(attributes)
        if tag == 'article' and 'entry' in attrs.get('class', '').split():
            self.current_entry = {'area': attrs['data-area'], 'routes': [], 'images': []}
            self.entries.append(self.current_entry)
        if tag == 'button' and 'data-filter' in attrs:
            self.filters.add(attrs['data-filter'])
        if self.current_entry:
            if tag == 'a':
                self.current_entry['routes'].append(attrs['href'])
            if tag == 'img':
                assert attrs.get('alt'), 'Missing project image description'
                self.current_entry['images'].append(attrs['src'])
        for name, value in attributes:
            if name in {'src', 'srcset', 'href'} and value:
                self.references.append(value)
            if name == 'id':
                assert value not in self.ids, f'Duplicate ID {value}'
                self.ids.add(value)

    def handle_endtag(self, tag):
        if tag == 'article':
            self.current_entry = None


root = Path(__file__).resolve().parent.parent
page = Page()
page.feed((root / 'index.html').read_text(encoding='utf-8'))
js = root / 'assets/js'
projects = (js / 'projects.js').read_text(encoding='utf-8')
cases = set(re.findall(r'^  (\w+): \{', projects, re.MULTILINE))
studio = (js / 'quality-workshop.js').read_text(encoding='utf-8')
stops = re.findall(r"'(\w+)'", re.search(r'const stops = \[(.*?)\]', studio)[1])
assert len(set(stops)) == len(stops) == 9
assert {ref[7:] for ref in page.references if ref.startswith('#bench-')} == set(stops)
assert {'selected-work', 'work-pico', 'work-aries', 'project-index', 'about', 'contact',
        'charge-time', 'charge-readout', 'aries-frame', 'aries-caption'} <= page.ids
assert len(page.entries) == len(stops)
assert page.filters == {'all', 'power', 'hardware', 'software'}
assert {entry['area'] for entry in page.entries} == page.filters - {'all'}
listed = set()
for entry in page.entries:
    assert entry['images'], entry
    bench, = [ref[7:] for ref in entry['routes'] if ref.startswith('#bench-')]
    listed.add(bench)
    if bench in cases:
        assert '#project-' + bench in entry['routes'], bench
    else:
        assert bench + '-evidence' in page.ids, bench
assert listed == set(stops)
assert cases <= listed
routes = page.ids | {'project-' + key for key in cases} | {'bench-' + key for key in stops}
for script in js.glob('*.js'):
    contents = script.read_text(encoding='utf-8')
    for dependency in re.findall(r"(?:from |import\()'([^']+\.js)'", contents):
        assert (js / dependency).is_file(), dependency
    page.references.extend(re.findall(r"(?:href: |image: )'([^']+)'", contents))
    page.references.extend(re.findall(r"'(assets/models/[^']+\.glb)'", contents))
    for image in re.findall(r"new URL\('([^']+)'", contents):
        assert (js / image).is_file(), image

for reference in page.references:
    url = urlsplit(reference)
    if url.scheme:
        continue
    if url.path:
        assert (root / url.path).is_file(), reference
    elif url.fragment:
        assert url.fragment in routes, reference

for key in (set(stops) - {'utwind'}) | {'hero', 'safespool-takeup', 'safespool-guidance', 'can-anomaly'}:
    for suffix in ('', '-portrait'):
        path = root / f'assets/img/quality-workshop-{key}{suffix}.webp'
        assert path.is_file(), path

case_images = set(re.findall(r'src="(assets/img/[^"]+)"', projects))
assert len([name for name in case_images if '/aries/' in name]) == 5
for image in case_images:
    assert (root / image).is_file(), image

css = '\n'.join(file.read_text(encoding='utf-8') for file in (root / 'assets/css').glob('*.css'))
for font in re.findall(r'url\("([^"]+)"\)', css):
    assert (root / 'assets/css' / font).is_file(), font
for model in ('workshop', 'ut-wind-converter-wide', 'kinetic'):
    data = (root / f'assets/models/{model}.glb').read_bytes()
    assert data[:4] == b'glTF' and int.from_bytes(data[4:8], 'little') == 2, model
    assert int.from_bytes(data[8:12], 'little') == len(data), model
print('Verified portfolio filters, nine indexed exhibits, case routes, project notes, modules, images, fonts and GLB headers.')
