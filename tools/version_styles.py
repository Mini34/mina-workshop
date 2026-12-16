"""Prepare the static portfolio for both Pages deployments."""
from hashlib import sha256
from pathlib import Path
import re
import sys


COLLECTOR = 'https://amugjqxovsskufqtztml.supabase.co/functions/v1/workshop/'
POLICY = ("default-src 'none'; base-uri 'none'; object-src 'none'; "
          "form-action 'self'; frame-src 'none'; script-src 'self'; "
          "style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; "
          "connect-src 'self' blob: " + COLLECTOR + " " + COLLECTOR.replace("/workshop/", "/selections/"))


def version_styles(site):
    # Keep the original files available to previously opened pages.
    versions = {css.relative_to(site).as_posix(): sha256(css.read_bytes()).hexdigest()[:12]
                for css in (site / 'assets/css').glob('*.css')}
    ref = re.compile(r'href="(assets/css/[\w.-]+\.css)(?:\?v=[a-f0-9]+)?"')

    def replace(match):
        path = match[1]
        return f'href="{path}?v={versions[path]}"'

    for page in site.glob('*.html'):
        html = page.read_text(encoding='utf-8')
        updated = ref.sub(replace, html)
        if html != updated:
            page.write_text(updated, encoding='utf-8')


def prepare_pages(site):
    """Keep every entry point and its imports on the same JS release."""
    version_styles(site)
    local = re.compile(r"""(['"])(\./[\w.-]+\.js)(?:\?v=[a-f0-9]+)?\1""")
    entry = re.compile(r'src="(assets/js/[\w.-]+\.js)(?:\?v=[a-f0-9]+)?"')
    # Keep the public catalogue and its renderer together across cache refreshes.
    catalogue = site / 'assets/data/work.json'
    data_ref = re.compile(r"""(['"])(assets/data/work\.json)(?:\?v=[a-f0-9]+)?\1""")
    data_hash = sha256(catalogue.read_bytes()).hexdigest()[:12] if catalogue.is_file() else None
    digest = sha256()
    scripts = {}
    for path in sorted((site / 'assets/js').glob('*.js')):
        source = local.sub(r'\1\2\1', path.read_text(encoding='utf-8'))
        if data_hash:
            source = data_ref.sub(rf'\1\2?v={data_hash}\1', source)
        digest.update(path.name.encode() + b'\0' + source.encode() + b'\0')
        scripts[path] = source
    release = digest.hexdigest()[:12]
    for path, source in scripts.items():
        updated = local.sub(rf'\1\2?v={release}\1', source)
        path.write_text(updated, encoding='utf-8')

    for path in site.glob('*.html'):
        html = path.read_text(encoding='utf-8')
        if not entry.search(html) and path.name != '404.html':
            continue  # Leave the archived fieldbook as it was.
        html = entry.sub(rf'src="\1?v={release}"', html)
        if 'http-equiv="Content-Security-Policy"' not in html:
            policy = POLICY
            if path.name == '404.html':
                policy = ("default-src 'none'; base-uri 'none'; form-action 'none'; "
                          "style-src https://minasoliman.ca; font-src https://minasoliman.ca")
            meta = f'<meta http-equiv="Content-Security-Policy" content="{policy}">'
            charset = '<meta charset="utf-8">'
            if charset not in html or ('<script' in html and html.index(charset) > html.index('<script')):
                raise ValueError(f'Check security policy placement in {path.name}')
            html = html.replace(charset, charset + '\n  ' + meta, 1)
        path.write_text(html, encoding='utf-8')


if __name__ == '__main__':
    directory = Path(sys.argv[1])
    prepare_pages(directory)
    if 'href="assets/css/cover.css?v=' not in (directory / 'index.html').read_text(encoding='utf-8'):
        raise SystemExit('The published homepage is missing its versioned cover stylesheet.')
