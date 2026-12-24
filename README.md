# Mina Soliman’s engineering workshop

The front page introduces Mina through three interactive studies of form and motion. Visitors can drag each object, scroll at their own pace or play a six-second introduction. The camera moves through two short project chapters to a full-frame invitation to the Toronto workshop. Recruiters can jump straight to project notes or the résumé. Each of the nine stations opens a demonstration.

- **Pico 2 W** separates cobalt circuit boards and turns the OLED toward the viewer at the 1.076 s sample. The first version was inspired by [Horizon](https://horizon.peachworlds.com/).
- **SafeSpool** winds an orange cable across a receiving reel above ceramic tiles inspired by [Sodium](https://joyful-84thiv6s.peachworlds.com/).
- **Rotor** uses a silver impeller with swept blades, a red hub and an exploded view. The pale palette was inspired by [Nova](https://nova.peachworlds.com/).

Scroll gently, flick, then stop while a project title is on screen. The turbine spins up and coasts, SafeSpool winds or rewinds with the scroll direction, and a pulse travels along the Pico trace. The 1.076 s sample stays fixed during the readout. The scroll response in `assets/js/cover-motion.js` runs independently of the camera.

The three studies introduce the Pico 2 W, SafeSpool and UT Wind in turn. The figures describe Mina’s projects. The objects are original illustrations. The Three.js geometry and shaders are in `assets/js/cover-scenes.js`. The timing and copy are in `assets/js/cover-story.js`. The camera, motion preferences and scene switching are in `assets/js/cover.js`. If WebGL is unavailable, the corresponding 1200 px still replaces the live model. Add `still=1` to the query to check this view.

[Leo Xu](https://leobuilds.ca/) and [Krishneet Singh](https://www.krishneet.com/) informed the workshop camera close-ups and hover outlines. The oak and steel room, exhibits, project photos and copy come from Mina’s portfolio and studio.

## Portfolio

[Selected work](http://127.0.0.1:8491/projects.html) features the Pico instrument, the UT Wind converter study and Aries. Expand the first three index entries for field photos. The [UTWind competition archive](https://www.utwind.com/en/competition) supplied both turbine photos. They show the team’s 2025 and 2026 builds. Mina’s converter study uses archived LTspice traces. The charge plot uses the ideal response 1 - exp(-t/tau) with tau = 1.076 s from the documented range. It illustrates the response without presenting the samples as recorded data. The measured traces on the Pico page are a cropped, straightened photograph of the instrument’s dashboard (`assets/img/pico-rc-dashboard.webp`), from the instrument’s repository. Choosing an interest shows its three recommended projects.

Reviewers can filter the [project index](http://127.0.0.1:8491/projects.html#project-index), read six case studies and three shorter notes, open any station, or go directly to [experience](http://127.0.0.1:8491/about.html) and [contact](http://127.0.0.1:8491/contact.html). Titles and prose use [National Park](https://github.com/benhoepner/National-Park), drawn from routed park signs and close to the lettering on machine panels. DM Mono is for measurements. Newsreader appears only inside the printed essay illustrations. Each palette comes from a material in the projects: solder-mask blue with silkscreen white and pad gold, floor tile with machine green and reel orange, and wind-tunnel blue with blade-tip red. The palette continues into the charts and case studies. The line on Contact is the converter’s 20 V startup trace. Edit the palettes in `assets/css/portfolio.css` and the interactions in `assets/js/portfolio.js`.

## Research and writing

[Research](http://127.0.0.1:8491/research.html) pairs four interactive studies with two illustrated essays and a three-object exhibition. Readers can jump to a study using the small plots below the heading. The charts use the cover palette and custom vector illustrations. On phones the plot comes immediately after the title. The journal hosts the published essay. The six other PDFs are public copies, kept separate from source documents. Preserve the originals when replacing a PDF and inspect both the visible text and hyperlink destinations.

The capacitor selector uses the 21 means in Table 3 and reconstructs the voltage curves using exp(−t/τ). The ideal curve uses 67.2 kΩ and nominal capacitance. Check the initial 2.2 µF case at 175.8 ms measured and 147.8 ms ideal. Use Home and End on the slider to check both extremes, then open a paper from the list. Run `node --test tools/research.test.mjs` to check all four models and their plotting ranges.

In the other studies, drag over a graph or use the slider and arrow keys. Switch measures and check that the selection stays put. The Pig recurrence matches Table 2 of the mathematics IA, including a 62.45% chance of busting at 20. The discussion on printed page 16 gives a different value. Open circles use the separate simulation columns. Chemistry uses the eight temperatures and uncertainties in Tables 4–5. Physics uses Table 3 and the fit in Figure 3, converting grams to kilograms. Keep the 14.67 g observation separate from the fit. The PDFs remain available without scripts.

[Essays and exhibition](http://127.0.0.1:8491/research.html#essays) invites readers to test competing interpretations before opening the papers. Keep the paper links and printed illustrations legible at phone width. The English still life, night sky and archive scenes are original illustrations. The three objects in the last section come directly from the exhibition PDF and retain their credits.

- Drag the English divider, use Home and End, or choose either reading. The cup stays in place. The quotation comes from the passage cited on page 2 of the essay. The red question is a reading of it.
- Drag the lens, move it with the arrow keys, or use Next detail. Next night follows the same moon in a second illustrative arrangement. The two skies are schematic, with no historical dates or measured distances.
- [History](http://127.0.0.1:8491/research.html?lens=history#tok-essay) explores the sources discussed on pages 4–6 of the TOK essay. The engravings and script are schematic. Each print pairs five details with a second reading. Trace the ledger entries across the gap, link the scripts on the [Rosetta Stone](http://127.0.0.1:8491/research.html?lens=stone#tok-essay) and fit the [scroll fragments](http://127.0.0.1:8491/research.html?lens=scrolls#tok-essay). Make sure the hole remains after joining.
- Select a number or drag the brass lens. After clicking the image, scroll over it or use Page Up and Page Down. Scrolling past either end should return to the page. Switch sources and check that the last detail and comparison return. Repeat at phone width and with motion off. Run `node --test tools/research.test.mjs` for the wheel, captions and target positions.
- Choose each exhibition object, turn it over, then enlarge it. Change objects in the viewer, close with Escape and check that the selected object follows. Run the research tests above for the reading states and every lens target.

## A visitor’s route through the workshop

The first completed animated cover offers a skippable greeting after 650 ms at the bottom. Scrolling back cancels it. Direct workshop links, tailored routes and static covers stay uninterrupted. The final frame and the workshop toolbar both have a manual pass button. Choosing an interest prioritizes three benches in the lighting, marker placement, tour and Projects links. A direct exhibit link still opens that exhibit. The two standalone studies are [Pico](https://minasoliman.ca/pico.html) and [UT Wind](https://minasoliman.ca/ut-wind.html). The Pico curve is an ideal model. The converter controls reuse archived LTspice samples and open the selected case in 3D.

To prepare an internship application link, run `node tools/application-link.mjs path/to/posting.txt` locally. Preview the suggested link or use `node tools/application-link.mjs --topic converter-startup` to select a specific topic. Use `--help` for the available topics. The URL contains only the subject and a curated demonstration. Similar postings can use the same link.

Choose **Save on device** to keep the 3D pass in this browser. **Sign Mina’s visitor book** also sends the first name with a one-time entry ID. Clear removes the local pass. The invitation stays dismissed even after Clear or Skip. A browser that blocks persistent storage falls back to this tab or page. The legacy homepage and workbench route to the dedicated domain so the same pass works from both links. See [the owner guide](docs/analytics.md) for access to signed entries and aggregate counts.

## Local preview

Run `python tools/preview.py` from the repository and open [the cover](http://127.0.0.1:8491/). No package installation or bundler is required. The public files are the eight main pages, the unlisted work.html and for.html, 404.html, `assets/`, robots.txt, sitemap.xml and .nojekyll. The Pages workflow publishes from main.

Open [Signal](http://127.0.0.1:8491/#home), [Flux](http://127.0.0.1:8491/?cover=flux#home) or [Rotor](http://127.0.0.1:8491/?cover=bloom#home) directly. The arrows cycle through all three.

[Workbench](http://127.0.0.1:8491/workbench.html), [Projects](http://127.0.0.1:8491/projects.html), [About](http://127.0.0.1:8491/about.html) and [Contact](http://127.0.0.1:8491/contact.html) can each be opened directly. The palette and motion setting travel between pages. The local preview includes [a private analytics dashboard](http://127.0.0.1:8491/analytics). See [analytics setup](docs/analytics.md) for the event list and optional public collector.

## Graphs and project evidence

Visitors arrive from a résumé, a project link or the cover tour. Put a legible result beside the project, then let the reader inspect the values. Use the existing cover palette, thin grid lines, distinct line patterns and a single cursor. A short reveal draws attention to the graph on entry. Playback begins on request, pauses out of view and leaves all readings available with reduced motion.

- On [Projects](http://127.0.0.1:8491/projects.html#study), play the model, pause and drag across the graph. Use the time slider with the arrow keys, Home and End, then change the other slider. The selected sample should stay fixed. Choose a different model, reload the link and check the selection. See [the application view](docs/work.md) for the same controls on a tailored page.
- Compare the [Pico model](http://127.0.0.1:8491/pico.html#charge) with the [20 V simulation](http://127.0.0.1:8491/ut-wind.html?wind=low#startup). The Pico reference returns to 1.076 s and 63.2%. The 20 V run closes K2 at the 9.27 ms reading. The 68 V run finishes with K2 open. The two preview curves use 61 samples each, tested against the archive.
- Open the [UTEK entry](http://127.0.0.1:8491/projects.html#utek-evidence), enlarge the certificate and check zoom, fit and Escape. At the [UTEK station](http://127.0.0.1:8491/workbench.html#bench-utek), select a supply option and compare criteria. Click each paper and its wooden border. Each should open its own full-size certificate and leave the comparison selected.
- The [certificate wall](http://127.0.0.1:8491/workbench.html#certificates) and [CPR close-up](http://127.0.0.1:8491/workbench.html#bench-cpr) share the same two images, including when the 3D room is unavailable. Check the narrow and desktop layouts, keyboard navigation, and clicks from the room overview. Only use the public CPR card with the number and QR code omitted. Keep the original PDF private.
- Run `node --test tools/trace-player.test.mjs tools/research.test.mjs` to check the controls, project data, subject links and image file.

## Aries practice shot

[Aries](http://127.0.0.1:8491/workbench.html#bench-aries) opens the inspection view. **Play practice shot** follows a perforated purple ball from the feed stand over both intake rollers to a suspended practice net. The basket and scoring motion are illustrative. The competition photos document the real intake.

The 6.6-second player in `assets/js/aries-replay.js` supports pause, replay and scrubbing. `aries-play.js` uses the roller axes in the workshop GLB, a parabolic flight and a damped catch. `aries-court.js` shares the workshop renderer and robot geometry, preserving the inspection camera. A side elevation uses the same motion if live 3D is unavailable.

## Power the City

The [window](http://127.0.0.1:8491/workbench.html#window) rewards visitors who linger in the workshop. Follow the CN Tower beacon to run the 18:00 microgrid scenario. Seven groups of lights stand in for the sample’s 7 kW load. They are illustrative, as are the university marker and the seasonal daylight curve. The workshop and window share Toronto daylight by default. An explicit Day or Night choice is saved in local storage and synchronised across tabs. The 18:00 exercise temporarily sets the scene to night without changing that choice.

The animation reprojects the photo landmarks when the camera moves, then draws the lights on a separate canvas clipped to the glass. With reduced motion, the beacon stays on and the power changes are immediate. The handwritten note uses a local copy of Caveat 600 from @fontsource/caveat 5.3.1 under the SIL Open Font License.

To check the interaction, click the beacon, choose **Use battery** and check that five segments light. **Reconnect grid** lights all seven. **See dispatch** should open interval 5 of 8 with 6 kW from the grid and 1 kW from the battery. Return to the window and open the note to try the 68 V converter case.

## Page motion

The eight pages opt into same-origin view transitions before the blocking scripts. The skyline and the next page crossfade over half a second while the navigation stays in place. A shorter entrance plays when a transition is unavailable. Motion preferences apply to both paths.

## Quick verification

Run `python tools/check_site.py`, `python -m unittest discover -s tools` and `node --test tools/*.test.mjs` with Python 3.10+ and Node 24.

Drag the cover sculpture, cycle through the three scenes and pause motion. Resume and scroll to see the forms separate. Enter the [workbench](http://127.0.0.1:8491/workbench.html). Hover over the robot, select it and drag to orbit. Back to benches restores the room. Toggle Night at the window and check that the skyline changes between daylight and dusk, visit Aries and SafeSpool, then open the workbench in another tab. Check that both tabs follow the same choice. Open U of T and choose My story to see the transition to About. Repeat with motion turned off.

1. On the blue cover, scroll to 1.076 s and select Try it in 3D. Check that the charge trace opens at 1.076 s and 3.16 V. On the orange cover, check that the guide traverses the reel and the same link selects Take-up.
2. Start the tour at Aries. Play the practice shot and pause on the intake. Scrub through the rim at 4.86 s and watch the net settle. Replay, then close and confirm the original view returns. Open the five-photo gallery and close it to return to the robot. Step to SafeSpool and scrub Feed position.
3. Choose Power quality, Sag, Reference and 1 cycle. The 96 V RMS trace should remain below the 120 V reference. Repeat at phone width.
4. At UT Wind choose 20 V and K2 load check. Switch to 68 V at the same timestamp. The load should change from connected to isolated. These are archived LTspice runs.
5. Click Résumé in the top navigation and check for one PDF download and a centred preview on the same page. The page-not-found screen has no preview, so its button only downloads. Only clicking the frame inside the workshop should move the camera. Test the window view and return to the benches.
6. With the main GLB unavailable, use the stills and exhibit controls. Restore the model and choose Retry live 3D.
7. In Selected work, select Charge curve and move the time slider from 0 to 5.380 seconds. Check 63.2% at 1.076 seconds and 99.3% at the end. Switch to Prototype, then advance the Aries gallery.
8. Expand Pico, Aries and UT Wind in the project index. Enlarge a photo, zoom in and pan to read the component labels. Fit the photo, use the arrow keys to compare the paired images and press Escape to return to the same entry. Check the Power, Hardware and Software counts of 4, 4 and 2. While Software is active, follow #utwind-evidence and verify that it reveals the converter note. Open its 3D station, then return to the note.
9. Check the alternate palettes with `?cover=flux#about` and `?cover=bloom#contact` at desktop and phone widths.

10. In a fresh preview on a new port, stop halfway and confirm the pass stays hidden. Reach the bottom, choose recruiting and power. Confirm the first bench opens at the 20 V load check. Open the converter study, choose 68 V and follow the bench link. K2 should stay open. Change interests and verify the tour. Test Skip on a new preview origin, then finish the cover again in a second tab. Expect no interruption.
11. Save a local pass with a sample name and close the tab. Revisit the cover in another tab. Check for **My pass** at the end, reopen from the workbench, tilt with the arrow keys and clear the pass. In the loopback preview the separate signature action returns a simulated receipt and saves nothing.

## Editing

- The cover is in `index.html`. Workbench, Projects, About and Contact each have their own HTML file. Legacy home page anchors route to the matching document in `assets/js/site.js`. The Rotor link retains the old `cover=bloom` parameter. The nine stops and navigation are in `assets/js/quality-workshop.js` and the room renderer is in `quality-scene.js`. The original Blender authoring files stay in the separate studio.
- The room is one model, `assets/models/workshop-studio.glb`, with meshopt compression. The decoder in `assets/vendor/meshopt_decoder.js` is plain JavaScript, because the content security policy blocks WebAssembly.
- Window light, lamp light and bounced light are computed in Blender and stored in `assets/img/workshop-light/<room|furniture|exhibits>-<day|night>.webp`. `assets/js/workshop-lightmap.js` applies them and captures the room’s own reflections. The night set loads when a visitor first asks for it. The model and all six images come from one build and must be replaced together. A moved wall, bench or lamp needs a new bake.
- The earlier Kinetic Study GLB is also under `assets/models/`. Portrait and landscape fallbacks are under `assets/img/`. Three.js and fonts are served locally.
- Use `#bench-utwind` to open an exhibit or `#project-aries` to open a case study. Legacy project dialogs use `assets/js/workshop.js` and `projects.js`. Interest choices and application topics are in `assets/js/visitor-profiles.js`. For example, `?focus=power#projects` shows the power recommendations. Issued résumés and cover letters link to the home page with an interest and a project, such as `/?focus=power#project-microgrid`. Those open the cover (`assets/js/site.js`, checked in `tools/site.test.mjs`).
- Update the PDF in `assets/documents/` and the matching image `assets/img/workshop-resume-preview.png` together. The same image appears on the wall and in the preview. Set the PDF title to “Mina Soliman Résumé”, because browsers show it in the tab.
- Each public page has its own 1200 × 630 link preview, `assets/img/social-<page>.jpg`. Replace the image and its `og:image:alt` text together when a page’s title or main result changes.
- The internship term appears on the cover (`index.html`), in the Contact heading and in both link previews. Update them together when the goal changes.
- Write headings and labels in sentence case, in one colour and weight. Keep ↗ for links that leave the site and ↓ for downloads and jumps down the page. Number things only when the order matters. `tools/test_pages.py` checks these and the contrast of each palette.
- `python -m unittest tools.test_pages` checks headings, spoken labels, the résumé title, the link previews and the page-not-found links.
