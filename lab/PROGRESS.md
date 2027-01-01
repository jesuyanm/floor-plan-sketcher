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

Alongside all of it, always: **performance** (`PERFORMANCE.md`). Measured before and after every feature and
library addition with `node lab/perf.js --check 1`.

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
- **Material library** (`js/matlib.js`, 282 entries: 48 on Poly Haven photographs at their true size, 60 stone worktop finishes on ambientCG computer-made surfaces (sizes estimated); browser `js/matpick.js`): a part saves
  `{lib: id}` beside its colour and kind; the id travels in the geometry's alpha (above 128) to every renderer,
  so nothing is guessed from colour. Ids are permanent (`tests/matlib-ids.txt`). Checked by `lab/pick_check.js`.
  `node lab/materials_scene.js` renders a sample. Floors: 29 entries from 20 photographs, chosen
  per room under Floor and trim. Cabinets take any entry
  too (Cabinet moulding section). Still to do: worktop stones, wall paint, plank direction per room,
  apply to every matching part, compare side by side.
- Own drawings replace the restricted models in Floorplan A: counter stool, barrel chair, clothes rail (the
  peace lily was already ours). The saved chair colour carries over. `lab/piece_shots.js` pictures them.
- Every named room is pictured by `node lab/rooms.js <plan.json>`. Views no lamp or window reaches (closet,
  mudroom corner, bathroom) came out black or white; they now get a soft fill light and the app says so.
  Zero light no longer balances every lamp to nothing.
- Asset standard written (`lab/ASSET_STANDARD.md`) and tested on all 19 own drawings; departures listed there
  (bunk bed heights are the one that matters). Pillows are smoother.
- Clear glass no longer shadows the lamps and sky (it drew large round shadows on walls and curtain).

- **Asset review** of every library item (`node lab/asset_review.js`). Fixed from it: library pictures of replaced
  models, Double/Queen/King frame sizes, oval table, plain chair, U-shaped counter, the six shower shapes, pedestal
  basins, slipper bath.
- Bunk beds stand at their typed height; soft light in unlit views is optional and named; open ceilings are reported.
- Imported glTF keeps its colours and takes them from its textures (`IMPORT_PIPELINE.md`).
- Walls and ceilings take any library material, or a plain wall colour.
- Performance standard and benchmark; the selection panel's library scan is fixed.

## Open

- Photo renderer not tried on an iPad or a low-memory computer. "Best" takes 6 min 14 s on the RTX 4060 (2560 x 1216).
- The page pauses for about 2 s while the scene is built.
- Denoiser softens fine wood and fabric texture.
- Restricted 3D Warehouse models are still served by the public repository and live site (other pieces still use them).
- A level shown alone has nothing under its stairwell, so daylight reaches up it and a wall seen down there
  can look bluish beside the warm lamps. Showing the floors below as well would settle it.
- Floorplan A design (not changed): the Ensuite has no ceiling set, so photos show sky above it.

## 2026-12-31, owner's ordered programme (see the last section of `ROADMAP.md`)

- Step 1 done: `main` merged twice (through 78ffa37). Saved plan check: `node lab/compat_check.js <plan>`; the one
  difference it reports on Floorplan A, a wall-hung vacuum pressed 1.8 cm to its wall, is the app's own load rule.
- Step 2 mostly done: photo in a worker (`js/photo-worker.js`), shut down after each picture; 50 renders on RTX,
  five on Intel, three of the large generated house; colour checks pass. New scripts that need a page must be listed
  in `js/thinker.js` PAGE_ONLY.
- Since: scene made in the worker (page pause 993 ms to 17 ms); size limits from the device; whole-app memory measured;
  Auto quality (default) and a rendering information panel.
- Step 2 open: graphics memory rises about 23 MB a photo on Intel graphics only (RTX flat; see RENDERER_V1.md); Photo and Best not measured on the large house; no iPad, Mac or
  8 GB test.
- Owner: ordinary Wood boards are straight planks. Floors are now real boards and tiles (`js/flooring.js`), the same in
  the plan, live 3D, classic, photo and Cycles geometry; "Set out this floor your way" dialog; colour checks pass
  (dining +2.6, kitchen -0.5). A laid floor is kept between 3D rebuilds. Photographed `floor.*` entries unchanged.
- Picture shape and longest side are chosen apart from the window.
- Materials and environments scope recorded (ROADMAP M1-M6); audit in `lab/MATERIAL_AUDIT.md`. Next: M2 (tile
  shapes, walls in units), then library pictures in live 3D and classic.
- The owner's 297 s picture was the live site's classic renderer (210 to 215 s reproduced on Intel UHD, 38 s on the
  RTX 4060). The photo renderer is not published.
- The other session owns `js/sun.js` (to be consumed by the renderers when built) and roofs (`js/roof.js`).
- Before parametric families: send it the asset fields (dimensions, material slots, assembly class, quantity basis,
  search words) so there is one registry.
- Library pictures now show in live 3D and classic (`js/matpics.js`). Environment audit: `lab/ENVIRONMENT_AUDIT.md`.
  Next: M2 (tile shapes, walls in units), material properties and custom materials.
