# Rendering work: progress record

Branch `render-lab`. Nothing here is published. Measurements are in `BENCHMARKS.md`.

## Order of work (agreed 2026-12-31)

1. Browser renderer inside the app: no Blender or local program; automatic settings for each device; progress,
   cancel, fallback; classic renderer kept.
2. One material definition with stable identifiers, independent of names and colour codes. Then the material
   library (2A): wood, floors, stone, cabinets, walls, fabric, rugs, metal, glass, exterior and landscape, each
   with scale, provenance and licence, a searchable browser and previews. Grow to several hundred distinct presets.
3. Photographic realism: wood, fabric, joinery, curtains, plants, rugs, metals, stone, light.
4. Original native assets: a written standard first, then the pieces in Floorplan A. Remediation plan for the
   restricted models (approval needed before anything destructive).
5. Benchmarks on ordinary hardware and, when available, a real iPad.
6. More test scenes.

## Rules

- Keep the approved browser look: `audit/baseline/`, checked with `colour_check.py`.
- Never change the saved design to suit a picture; never invent objects that are not in it.
- No paid services, no Cloudflare, no publishing, no destructive repository work without approval.

## Done

- Shared render scene; physical light units; neutral textures that keep chosen colours.
- Browser renderer matches Cycles' light; denoiser; less noise from window panes.
- Glass, sheer curtain, frosted and mirrored panes exported; own clear-globe chandelier.
- Stained timber keeps its grain; one name for each wood colour.
- "Studio photo" (Blender, optional) from the app.
- **The browser renderer is the app's "Render photo"** (`js/photorender.js`, `tools/photo_engine.mjs` built into
  `vendor/photo/` by `node tools/build_photo.js`): Draft / Photo / Best / Classic, size, progress bar, cancel,
  background blur, and the classic renderer where there is no WebGPU or the new one fails. Checked end to end on
  plain files by `node lab/photo_check.js <plan> [--gpu intel] [--time night] [--cancel 1] [--nogpu 1]`.
- Clear glass no longer shadows the lamps and sky (it drew large round shadows on walls and curtain).

## Open

- Photo renderer not tried on an iPad or a low-memory computer. "Best" quality not yet timed in the app.
- The page pauses for about 2 s while the scene is built.
- Denoiser softens fine wood and fabric texture.
- Restricted 3D Warehouse models are still served by the public repository and live site.
