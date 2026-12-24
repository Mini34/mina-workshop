# Selected engineering work

Recruiters should be able to identify one relevant result before opening a demonstration. Engineers should be able to inspect the assumptions, try a changed input and reach the exact repository. Use the portfolio's Manrope, Newsreader italic and DM Mono, a warm paper background, cobalt ink, project photography or a labelled workshop illustration, and a contrasting instrument panel for the model. Keep the technical narrative readable without 3D.

Run `python tools/preview.py` and open `/work.html?topic=calibration` or `/work.html?topic=backup-power`. These topic examples include the interactive study without making a remote request. Use Play, Pause and Resume, drag across the graph, or inspect both ends with Home and End. Adjust the model parameter independently, then reset. With reduced motion the curves are immediately visible and Play remains available. Check the selected project, source and 3D links. Run `node --test tools/selection*.test.mjs tools/study-models.test.mjs tools/trace-player.test.mjs`. The link without a query and the HTML without scripts both offer usable work samples.

The catalogue in `assets/data/work.json` maps 15 engineering subjects to nine project records and eight independent models. The figures describe the named project. The optional simplified exercises use synthetic data and are separate from those results. Keep existing topic and project identifiers stable for issued links.

The Projects page offers the same eight models at `projects.html#study`. Each topic carries its public model key when linking to Projects, even when several topics share an interest. Selecting a new interest clears that override. The time labels identify the end of each interval for battery and queue balances. The other graphs retain the sample timing of the model.

The consulting and technical sales selections show the original third-place UTEK certificate. Keep its entire border and signature in view at phone and desktop widths. The photograph has been straightened and corrected for uneven light. Only the corrected copy without camera metadata is published.

## Delivery and privacy

The Jobs coordinator selects three projects and publishes an immutable encrypted packet to the separate `selections` function. See `tools/collector/selections.sql` and `selections.ts`. Only its public verification key ships in the source tree. The Windows user holds the signing key. Requests to publish and read reports carry a timestamped signature. The public site requests one encrypted packet by its SHA-256 reference and decrypts it locally. Anyone who has the complete link can read that selection. Treat it as shareable. The site publishes no list of employers. Keep private role notes, application files and requisition IDs out of the packet.

If the service is unavailable, the topic in the URL still selects the lead project. A query-free or script-free visit offers a general sample. The signature key and the versioned encryption scheme must remain stable. A reviewer can use `#preview` to prevent counting a quality check. The service stores only daily totals per selection and event. It has no relationship to the visitor book. Views, source visits, contact links, project visits, 3D launches, résumé requests and model adjustments count at most once per action type per page load. Counts are approximate. They can include repeated visits or scanners. Respect Do Not Track, Global Privacy Control and the per-page opt-out.

Before changing a repository revision in the catalogue, run the tests on that exact version, check all case-study claims and the link back to the site, then update its commit, section and test count. Active links use those reviewed GitHub revisions. The GitHub profile and full project index still offer the latest development versions.

## Employer pages

`for.html` is the page made for one application. A link looks like `https://minasoliman.ca/for#<name>-<22-character key>`. Browsers do not send the part after `#` to the host, so neither GitHub Pages nor the page service receives the employer's name or the key. Links to `work.html` are separate and keep their own page.

- The packet has a fixed set of fields with limits, all in `assets/js/employer-page.js`. `tools/fixtures/employer-page.json` is a complete example for a made-up employer. Use that one in tests, and never add a real employer to this public repository.
- The page and the résumé sent with it are encrypted before they leave the owner's computer. The service in `tools/collector/selections.ts` adds the signed routes `replace`, `close` and `putfile`, and the public route `file`. The database change is `tools/collector/employer-pages.sql`, run once after `selections.sql`. Apply the database change first, then deploy the function.
- Preview a draft with `python tools/preview.py --draft page.json --draft-resume resume.pdf --draft-image resume.webp` and open `/for.html?draft`. Drafts are read only from this computer.
- `?preview` before the `#` stops a quality check from being counted.
- A missing or closed page, or a service that does not answer, shows the general page with the general résumé. A résumé that cannot be opened is offered as the general one and says so.
- In-page jumps are buttons, because a link to `#section` would remove the key from the address.
- Until the tab closes, the rest of the site carries on from the page. Projects and the workbench keep its three projects first, the workbench, Projects, About and Contact greet the employer by name (`Hey <employer>.`, also in chalk on the workshop's blackboard), and each duty quoted on the page appears again beside the project that answers it. The tab stores the employer name, project names, quoted duties, interest and link back. None of it is sent anywhere.
- Every page's navigation gains a "Your page" button. The browser remembers that one link and the employer name for 90 days, so the button is there on a later visit too, and `/for` without a key offers it. The page's footer says so and has a "Forget it" button. `?preview` and `?draft` are not remembered. Visitors without an employer link see none of this.
- Correct a page with `replace` and take it down with `close`. Both need the owner's signature. The commands live with the private applications workflow.
