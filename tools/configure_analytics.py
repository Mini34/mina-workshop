"""Add the deployment collector only to the public copy of the site."""
from html import escape
import os
from pathlib import Path
from urllib.parse import urlsplit


def configure(directory, endpoint):
    if not endpoint:
        return 0
    url = urlsplit(endpoint)
    if (url.scheme != 'https' or not url.hostname or url.username or url.password
            or url.query or url.fragment or url.path != '/collect'
            or any(c.isspace() for c in endpoint)):
        raise ValueError('Expected a public HTTPS URL ending in /collect')
    tag = f'  <meta name="portfolio-analytics-endpoint" content="{escape(endpoint)}">'
    count = 0
    for file in directory.glob('*.html'):
        page = file.read_text(encoding='utf-8')
        if 'src="assets/js/analytics.js"' in page:
            file.write_text(page.replace('</head>', tag + '\n</head>'), encoding='utf-8')
            count += 1
    return count


if __name__ == '__main__':
    endpoint = os.environ.get('PORTFOLIO_ANALYTICS_ENDPOINT', '').strip()
    if endpoint and configure(Path('_site'), endpoint) != 7:
        raise SystemExit('Expected all seven portfolio pages in _site.')
    print('Aggregate collector configured.' if endpoint else 'No production analytics endpoint configured.')
