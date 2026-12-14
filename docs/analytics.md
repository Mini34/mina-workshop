# Portfolio analytics

Each page loads `assets/js/analytics.js`. With an active collector, it sends a short event name and an optional allowlisted category. Requests omit credentials and referrers. The analytics collector stores only a UTC day, event name, category and count. Analytics sets no cookies and sends no visitor ID, full URL, query string or form data. Do Not Track and Global Privacy Control turn collection off.

## Private visitor book

Sign in to Supabase, select **Mina Portfolio** and open Table Editor. Only administrators can view [visitor_book](https://supabase.com/dashboard/project/amugjqxovsskufqtztml/editor/17658). Sort `signed_at` descending for the latest signatures. A signature contains a self-reported first name, a signing timestamp and a random entry ID for retry handling. It has no email, interest, analytics reference or persistent visitor identifier. Clear on the site removes the local pass only. The local pass stores the first name and signed state in the browser. A separate flag remembers the invitation. None of these fields are sent with metrics. To remove a signature, delete the corresponding row in the editor.

Research has its own pageview category from this release onward. Previous visits grouped under Other remain there.

The [portfolio_counts](https://supabase.com/dashboard/project/amugjqxovsskufqtztml/editor/17668) table contains separate daily totals. Public visitors have no read access to either table. These are raw event counts, including repeated visits. Hosting providers may keep ordinary request logs.

The signed-in owner can manage the deployed `workshop` edge function in the Supabase dashboard. Its two POST routes are `/sign` and `/collect`. Its source and initial SQL are in `tools/collector/`, excluded from the public site. The function verifies the project’s publishable key and site origin and uses the server secret internally. Only a publishable key belongs in `assets/js/collector.js`. Only the dedicated domain can submit signatures. The legacy GitHub Pages origin can submit aggregate events. Both routes enforce 512 bytes and reject unknown fields. Signing is limited to 20 entries per minute across the site. A single private counter caps aggregate writes at 600 events per UTC minute across all workers. Excess writes return HTTP 429. The shared limit can undercount bursts. Neither counter depends on identifying visitors. Website deployments do not change the function or database.

## Local preview

Run `python tools/preview.py` and open [the private preview report](http://127.0.0.1:8491/analytics). Choose seven or thirty days and reload to see new counts. Preview tests and repeat visits count toward these totals. A résumé click indicates a download request. It cannot confirm that the visitor saved the file.

The loopback preview serves the report and accepts events at `/collect`. Use `--port 8500` for another port and `--db PATH` for an isolated test database. The default file is `~/.mina-workshop/analytics.sqlite3`. The report and database are excluded from the public build.

## Alternative aggregate hosting

GitHub Pages serves the static files. The canonical website uses the Supabase function by default. To override aggregate reporting only, run the included collector with persistent storage on a private host. For example, this command accepts events from the portfolio’s canonical origin.

```sh
python tools/analytics.py --serve --host 127.0.0.1 --port 8492 --origin https://minasoliman.ca --db /private/path/analytics.sqlite3
```

Point a rate-limited HTTPS reverse proxy at the loopback service. Expose only POST and OPTIONS at `/collect`. Disable request logging there. Set the repository variable `PORTFOLIO_ANALYTICS_ENDPOINT` to the complete public HTTPS collection URL ending in `/collect`. The Pages workflow adds the endpoint to the content security policy and configures all eight canonical pages. By default, the dedicated site and the six portfolio content pages on the legacy origin use the Supabase collector. The legacy homepage and workshop forward to the dedicated domain, preserving the query and anchor.

Run `python tools/analytics.py --report --db /private/path/analytics.sqlite3` on the collector host to read aggregate JSON. Optional `--since` and `--until` arguments use YYYY-MM-DD. For a visual report, pass a private copy of the aggregate database to the local preview with `--db`.

## Events

Cover views and 25%, 50%, 75% and 100% scroll milestones are tracked per page load. Other events count page views, exhibit visits, opened project notes and case studies, résumé requests and outbound contact clicks. The room dispatches `portfolio:route` after switching between stations with `history.replaceState`.
