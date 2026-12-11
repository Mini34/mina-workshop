# Portfolio analytics

Each page loads `assets/js/analytics.js`. With an active collector, it sends a short event name and an optional allowlisted category. Requests omit credentials and referrers. The collector stores only a UTC day, event name, category and count. The site sets no analytics cookies and sends no visitor ID, full URL, query string or form data. Do Not Track and Global Privacy Control turn collection off.

## Local preview

Run `python tools/preview.py` and open [the private preview report](http://127.0.0.1:8491/analytics). Choose seven or thirty days and reload to see new counts. Preview tests and repeat visits count toward these totals. A résumé click indicates a download request. It cannot confirm that the visitor saved the file.

The loopback preview serves the report and accepts events at `/collect`. Use `--port 8500` for another port and `--db PATH` for an isolated test database. The default file is `~/.mina-workshop/analytics.sqlite3`. The report and database are excluded from the public build.

## Hosting

GitHub Pages serves the static files. To activate public analytics, run the included collector with persistent storage on a private host. For example, this command accepts events from the portfolio’s canonical origin.

```sh
python tools/analytics.py --serve --host 127.0.0.1 --port 8492 --origin https://minasoliman.ca --db /private/path/analytics.sqlite3
```

Point a rate-limited HTTPS reverse proxy at the loopback service. Expose only POST and OPTIONS at `/collect`. Disable request logging there. Set the repository variable `PORTFOLIO_ANALYTICS_ENDPOINT` to the complete public HTTPS collection URL ending in `/collect`. The Pages workflow injects the URL into the five public pages during deployment. Without that setting, the public build sends no analytics.

Run `python tools/analytics.py --report --db /private/path/analytics.sqlite3` on the collector host to read aggregate JSON. Optional `--since` and `--until` arguments use YYYY-MM-DD. For a visual report, pass a private copy of the aggregate database to the local preview with `--db`.

## Events

Cover views and 25%, 50%, 75% and 100% scroll milestones are tracked per page load. Other events count page views, exhibit visits, opened project notes and case studies, résumé requests and outbound contact clicks. The room dispatches `portfolio:route` after switching between stations with `history.replaceState`.
