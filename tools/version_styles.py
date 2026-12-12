"""Give local stylesheets a new URL only when their contents change."""
from hashlib import sha256
from pathlib import Path
import re
import sys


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


if __name__ == '__main__':
    directory = Path(sys.argv[1])
    version_styles(directory)
    if 'href="assets/css/cover.css?v=' not in (directory / 'index.html').read_text(encoding='utf-8'):
        raise SystemExit('The published homepage is missing its versioned cover stylesheet.')
