# ChangeVideo

Browser video editor. No build step and no server code.

- index.html - page layout
- css/style.css - editor theme
- js/app.js - editing, overlays, audio and export
- js/features.js - auto-save, transitions, titles, trim, zoom, green screen
- js/pro.js - keyframes, curves, LUTs, waveforms, voiceover, auto-captions
- js/tour.js - first-visit guide
- js/fast.js - AI noise removal and fast export
- vendor/mediabunny/ (MPL-2.0), vendor/rnnoise/ - export and noise removal libraries
- css/layout.css, js/layout.js - tool bar layout for phone, tablet and desktop
- js/music.js - free music search (Openverse)
- js/perf.js - touch reordering and lighter preview
- vendor/bootstrap/ - Bootstrap 5.3.3 (MIT licence)

## Run locally
Unzip, run `python -m http.server` in this folder and open http://localhost:8000 in Chrome or Edge.

## Publish on GitHub Pages
1. Upload the contents of this folder to the root of the ChangeVideo repository, keeping the sub-folders.
2. Settings > Pages > Deploy from a branch > main, / (root).
