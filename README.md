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
- js/canvas.js - timeline zoom and preview editing
- js/ux.js - messages, tooltips and single Export button
- js/overlay.js - overlay controls, cropping, background removal, tracks
- vendor/mediapipe/ - background removal (Apache-2.0)
- js/brush.js - live sliders, erase/restore brush, background remover
- js/anim.js - text animations and transitions
- js/extra.js - track controls, markers, effects, split screen, subtitles, export options
- js/more.js - audio tools, masks, fonts, scenes, shortcuts, projects
- js/create.js - freeze, reverse, speed ramp, shapes, GIFs, logo
- js/studio.js - keyframes, colour, masks, shaders, adjustment layers, templates, formats
- vendor/gifenc/ (MIT), vendor/lamejs/ (LGPL-3.0) - GIF and MP3 encoders
- js/smart.js - auto-reframe, silence removal, text editing, stock media
- assets/ - app icon (SVG, PNG, ICO)
- js/session.js - resume session, animation preview, touch-safe sliders
- js/compat.js, js/fixes.js - Safari fallback and limitation fixes
- js/final.js - lighter playback and AI voiceover
- js/simple.js, css/simple.css - simplified layout
- vendor/bootstrap/ - Bootstrap 5.3.3 (MIT licence)

## Run locally
Unzip, run `python -m http.server` in this folder and open http://localhost:8000 in Chrome or Edge.

## Publish on GitHub Pages
1. Upload the contents of this folder to the root of the ChangeVideo repository, keeping the sub-folders.
2. Settings > Pages > Deploy from a branch > main, / (root).
