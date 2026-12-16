# Selected engineering work

Recruiters should be able to identify one relevant result before opening a demonstration. Engineers should be able to inspect the assumptions, try a changed input and reach the exact repository. Use the portfolio's Manrope, Newsreader italic and DM Mono, a warm paper background, cobalt ink, project photography or a labelled workshop illustration, and a contrasting instrument panel for the model. Keep the technical narrative readable without 3D.

Run `python tools/preview.py` and open `/work.html?topic=calibration` or `/work.html?topic=backup-power`. These topic examples include the interactive study without making a remote request. Use the slider with the keyboard or a pointer, inspect both endpoints and reset. Check the selected project, source and 3D links. Run `node --test tools/selection*.test.mjs tools/study-models.test.mjs`. The link without a query and the HTML without scripts both offer usable work samples.

The catalogue in `assets/data/work.json` maps 15 engineering subjects to nine project records and eight independent models. The figures describe the named project. The optional simplified exercises use synthetic data and are separate from those results. Keep existing topic and project identifiers stable for issued links.

## Delivery and privacy

The Jobs coordinator selects three projects and publishes an immutable encrypted packet to the separate `selections` function. See `tools/collector/selections.sql` and `selections.ts`. Only its public verification key ships in the source tree. The Windows user holds the signing key. Requests to publish and read reports carry a timestamped signature. The public site requests one encrypted packet by its SHA-256 reference and decrypts it locally. Anyone who has the complete link can read that selection. Treat it as shareable. The site publishes no list of employers. Keep private role notes, application files and requisition IDs out of the packet.

If the service is unavailable, the topic in the URL still selects the lead project. A query-free or script-free visit offers a general sample. The signature key and the versioned encryption scheme must remain stable. A reviewer can use `#preview` to prevent counting a quality check. The service stores only daily totals per selection and event. It has no relationship to the visitor book. Views, source visits, contact links, project visits, 3D launches, résumé requests and model adjustments count at most once per action type per page load. Counts are approximate. They can include repeated visits or scanners. Respect Do Not Track, Global Privacy Control and the per-page opt-out.

Before changing a repository revision in the catalogue, run the tests on that exact version, check all case-study claims and the link back to the site, then update its commit, section and test count. Active links use those reviewed GitHub revisions. The GitHub profile and full project index still offer the latest development versions.
