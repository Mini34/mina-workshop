# Mina Soliman’s engineering workshop

The front page introduces Mina through three interactive studies of form and motion. Visitors can drag each object and scroll through it into the Toronto workshop. Recruiters can jump straight to project notes or the résumé. Each of the nine stations opens a demonstration.

- **Signal** uses layered cobalt plates and a moving halftone field inspired by [Horizon](https://horizon.peachworlds.com/).
- **Flux** pairs a rotating copper coil with a field of ceramic tiles inspired by [Sodium](https://joyful-84thiv6s.peachworlds.com/).
- **Bloom** uses soft blue forms and mixed serif and sans typography inspired by [Nova](https://nova.peachworlds.com/).

The Three.js geometry and shaders are in `assets/js/cover-scenes.js`. The camera, motion preferences and scene switching are in `assets/js/cover.js`. A vector illustration of Signal stands in for the canvas when WebGL is unavailable.

[Leo Xu](https://leobuilds.ca/) and [Krishneet Singh](https://www.krishneet.com/) informed the workshop camera close-ups and hover outlines. The oak and steel room, exhibits, project photos and copy come from Mina’s portfolio and studio.

## Local preview

Run `python tools/preview.py` from the repository and open [the workshop](http://127.0.0.1:8491/). No package installation or bundler is required. The public files are the two HTML files, `assets/`, robots.txt, sitemap.xml and .nojekyll. The Pages workflow publishes from main.

Open [Signal](http://127.0.0.1:8491/#home), [Flux](http://127.0.0.1:8491/?cover=flux#home) or [Bloom](http://127.0.0.1:8491/?cover=bloom#home) directly. The arrows cycle through all three.

## Quick verification

Run `python tools/check_site.py` and `node --test tools/*.test.mjs` with Python 3.10+ and Node 24.

Drag the cover sculpture, cycle through the three scenes and pause motion. Resume and scroll to see the forms separate. Enter the [workbench](http://127.0.0.1:8491/#workshop). Hover over the robot, select it and drag to orbit. Back to benches restores the room. Toggle Night with the desk lamp or the button.

1. Start the tour at Aries. Open the five-photo gallery and close it to return to the robot. Step to SafeSpool and scrub Feed position.
2. Choose Power quality, Sag, Reference and 1 cycle. The 96 V RMS trace should remain below the 120 V reference. Repeat at phone width.
3. At UT Wind choose 20 V and K2 load check. Switch to 68 V at the same timestamp. The load should change from connected to isolated. These are archived LTspice runs.
4. Open the résumé to check the PDF download and page preview. Test the window view and return to the benches.
5. With the main GLB unavailable, use the stills and exhibit controls. Restore the model and choose Retry live 3D.

## Editing

- The landing page and selected work are in `index.html`. The nine stops and navigation are in `assets/js/quality-workshop.js` and the room renderer is in `quality-scene.js`. The original Blender authoring files stay in the separate studio.
- The workshop models and earlier Kinetic Study GLB are under `assets/models/`. Portrait and landscape fallbacks are under `assets/img/`. Three.js and fonts are served locally.
- Use `#bench-utwind` to open an exhibit or `#project-aries` to open a case study. The original project dialogs and role-specific suggestions use `assets/js/workshop.js` and `projects.js`. For example, `?focus=power#projects` shows the power recommendations.
- Update the PDF in `assets/documents/` and the matching image `assets/img/workshop-resume-preview.png` together. The same image appears on the wall and in the preview.
