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
pages = {}
for name, section in [('index', 'home'), ('workbench','workshop'), ('projects','selected-work'),
                      ('research','research'), ('about','about'), ('contact','contact'), ('pico','main'), ('ut-wind','main')]:
    path = name + '.html'
    page = pages[path] = Page()
    markup = (root / path).read_text(encoding='utf-8')
    page.feed(markup)
    assert {section, 'main', 'resume-link', 'resume-dialog', 'page-links'} <= page.ids, path
    assert markup.count('<h1') == 1, path
    assert {'workbench.html', 'projects.html', 'research.html', 'about.html', 'contact.html',
            'assets/js/analytics.js','assets/js/site.js','assets/documents/mina-soliman-resume.pdf'} <= set(page.references)
    assert ('assets/js/cover.js' in page.references) == (name == 'index')
    assert ('assets/js/quality-workshop.js' in page.references) == (name == 'workbench')
    assert ('assets/js/portfolio.js' in page.references) == (name == 'projects')
    assert ('assets/js/contact.js' in page.references) == (name == 'contact')
work = pages['work.html'] = Page()
work.feed((root / 'work.html').read_text(encoding='utf-8'))
assert {'main', 'study', 'feature', 'related', 'certificate', 'try'} <= work.ids
assert {'assets/js/work.js', 'assets/css/work.css'} <= set(work.references)
private = pages['for.html'] = Page()
markup = (root / 'for.html').read_text(encoding='utf-8')
private.feed(markup)
assert {'main', 'fit', 'study', 'cv', 'resume-dialog', 'privacy', 'optout'} <= private.ids
assert {'assets/js/for.js', 'assets/css/for.css', 'assets/css/work.css'} <= set(private.references)
assert markup.count('<h1') == 1 and markup.count('data-resume') == 2
for name in ['work', 'for', 'projects', 'pico', 'ut-wind', 'research']:
    assert 'assets/css/trace-player.css' in pages[name + '.html'].references, name
for name in ['work', 'for', 'projects']:
    assert 'study' in pages[name + '.html'].ids
    assert 'assets/css/study-view.css' in pages[name + '.html'].references
papers = {url for url in pages['research.html'].references if url.startswith('assets/documents/research/')}
assert papers == {f'assets/documents/research/{name}.pdf'
                  for name in ('math','chemistry','physics','english-hl','tok-essay','tok-exhibition')}
for url in papers:
    assert (root / url).read_bytes().startswith(b'%PDF-'), url
assert 'https://doi.org/10.65161/rec6Ryx1TR7SBpnhb' in pages['research.html'].references
research = pages['research.html']
assert {'essays','english-hl','reading-split','tok-essay','optic-note','tok-exhibition','exhibit-cards'} <= research.ids
assert {'assets/js/essays.js','assets/css/essays.css','#english-hl','#tok-essay','#tok-exhibition'} <= set(research.references)
assert {f'research.html?lens={key}#tok-essay' for key in ('history', 'stone', 'scrolls')} <= set(research.references)
assert {url for url in research.references if url.startswith('assets/img/research/')} == {
    f'assets/img/research/{art}' for art in
    ('vigil.webp', 'jupiter.webp', 'ledger-seal.webp', 'rosetta.webp', 'scroll.webp', 'iwo-jima.jpeg', 'margarine.webp', 'trial.jpeg')
}
page = pages['projects.html']
js = root / 'assets/js'
projects = (js / 'projects.js').read_text(encoding='utf-8')
cases = set(re.findall(r'^  (\w+): \{', projects, re.MULTILINE))
studio = (js / 'quality-workshop.js').read_text(encoding='utf-8')
stops = re.findall(r"'(\w+)'", re.search(r'const stops = \[(.*?)\]', studio)[1])
assert len(set(stops)) == len(stops) == 9
assert {ref.split('#bench-')[1] for ref in page.references if ref.startswith('workbench.html#bench-')} == set(stops)
assert {'selected-work', 'work-pico', 'work-aries', 'project-index',
        'charge-time', 'charge-readout', 'aries-frame', 'aries-caption'} <= page.ids
# A project without a bench in the workshop is listed with photographs only.
without_bench = {'making': ['assets/img/coaster-front.webp', 'assets/img/coaster-cup.webp', 'assets/img/ring-model.webp']}
assert len(page.entries) == len(stops) + len(without_bench)
assert f'{len(page.entries)} projects</p>' in (root / 'projects.html').read_text(encoding='utf-8')
assert page.filters == {'all', 'power', 'hardware', 'software'}
assert {entry['area'] for entry in page.entries} == page.filters - {'all'}
project_photos = {
    'utek': ['assets/img/utek-consulting-2026.webp'],
    'pico': ['assets/img/pico-2w-physical-annotated.webp'],
    'aries': ['assets/img/aries/chassis.jpg', 'assets/img/aries/aries-front.jpg'],
    'utwind': ['assets/img/utwind-2025.webp', 'assets/img/utwind-2026.webp'],
}
listed = set()
for entry in page.entries:
    assert entry['images'], entry
    if entry['images'] in without_bench.values():
        assert not any('#bench-' in ref for ref in entry['routes']), entry
        continue
    bench, = [ref.split('#bench-')[1] for ref in entry['routes'] if ref.startswith('workbench.html#bench-')]
    listed.add(bench)
    if bench in project_photos:
        assert entry['images'] == project_photos[bench], (bench, entry['images'])
    if bench in ('pico', 'utwind'):
        assert ('pico.html' if bench == 'pico' else 'ut-wind.html') in entry['routes'], bench
    elif bench in cases:
        assert '#project-' + bench in entry['routes'], bench
    else:
        assert bench + '-evidence' in page.ids, bench
assert listed == set(stops)
for bench, path in [('pico', 'pico.html'), ('utwind', 'ut-wind.html')]:
    assert set(project_photos[bench]) <= set(pages[path].references), path
assert cases <= listed
routes = {path: doc.ids.copy() for path,doc in pages.items()}
routes['projects.html'].update('project-' + key for key in cases)
routes['workbench.html'].update('bench-' + key for key in stops)
story = (js / 'cover-story.js').read_text(encoding='utf-8')
story_links = re.findall(r"key:'([a-z]+)', note:'([a-z-]+)'", story)
assert len(story_links) == 3
for key,note in story_links:
    assert key in stops and note in routes['projects.html'], key
for script in js.glob('*.js'):
    contents = script.read_text(encoding='utf-8')
    for dependency in re.findall(r"(?:from |import |import\()'([^']+\.js)'", contents):
        assert (js / dependency).is_file(), dependency
    page.references.extend(re.findall(r"(?:href: |image: )'([^']+)'", contents))
    page.references.extend(re.findall(r"'(assets/models/[^']+\.glb)'", contents))
    for image in re.findall(r"new URL\('([^']+)',\s*import.meta.url", contents):
        assert (js / image).is_file(), image

for source,doc in pages.items():
    for reference in doc.references:
        url = urlsplit(reference)
        if url.scheme:
            continue
        target = 'index.html' if url.path == './' else url.path or source
        assert (root / target).is_file(), reference
        if url.fragment:
            assert url.fragment in routes[target], (source, reference)

for key in set(stops) | {'hero', 'safespool-takeup', 'safespool-guidance', 'can-anomaly'}:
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
for model in ('workshop-studio', 'kinetic'):
    data = (root / f'assets/models/{model}.glb').read_bytes()
    assert data[:4] == b'glTF' and int.from_bytes(data[4:8], 'little') == 2, model
    assert int.from_bytes(data[8:12], 'little') == len(data), model
print('Verified ten pages, seven research works, portfolio filters, nine indexed exhibits, case routes, project notes, modules, images, fonts and GLB headers.')
