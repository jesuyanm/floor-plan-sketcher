# Performance standard

A permanent requirement for the whole app, not only the renderer: it stays quick on ordinary laptops with integrated
graphics, on MacBook Air class machines and on iPads, as features, materials and 3D pieces are added. A change that
makes something markedly slower is not accepted without an explanation, even when every functional test passes.

This is the one standard for the whole app, shared by the planning and Design Assistant work and the rendering
work. Rendering measurements are detailed in [lab/PERFORMANCE.md](lab/PERFORMANCE.md), which adds no rules of its own.

## Budgets

| What | Budget | Measured |
|---|---|---|
| App start, local files | under 2 s (limit 4 s) | 1.7 to 2.4 s, three furnished houses on a laptop (2027-01-02) |
| Scripts loaded at start | under 3 MB (a test holds this) | 2.5 MB |
| Pan, zoom, drag, turning the view | aim 60, at least 30 frames a second | see note below |
| One edit to the screen | aim 50 ms, limit 100 ms | 29 to 35 ms (Intel UHD) |
| One large edit (undo or redo) to the screen | under 150 ms | 50 ms desktop, 100 ms iPad-size |
| Floor switch | under 200 ms | 90 ms desktop, 160 ms iPad-size |
| Assistant: longest time the page does not answer | under 100 ms, checking, designing or accepting | 50 to 110 ms |
| Check the house (calculation) | under 500 ms | about 20 ms |
| Design the house (calculation, off the page) | under 3 s in all | 0.7 s |
| Opening the library | aim 0.3 s, limit 1 s | 0.2 to 0.4 s |
| 3D view open | aim 1 s, limit 3 s | 1 to 2.9 s |
| Page memory without 3D / with 3D | under 150 MB / under 700 MB | 36 MB / 223 MB |
| One own drawing | aim 15,000 triangles, limit 45,000, tested | |

The asset library's size must not decide start time or memory: models, textures, the denoiser and the photo
renderer are fetched when first used.

## Whole-app totals

Page memory alone misses the workers and the graphics process, so these are measured on all of them
(`node lab/session.js --minutes 10`, Windows only).

| What | Budget | Measured 2026-12-31, RTX 4060 laptop |
|---|---|---|
| All browser processes, private memory, long design session | under 1 GB, and not climbing | 400 to 600 MB over 9 min (starter), 550 to 730 MB over 4 min (large) |
| Graphics memory in the same session | under 1 GB | 400 to 520 MB; rises about 7 MB a photo |
| First download to open the app | under 4 MB | about 3.9 MB before server compression |
| Extra download for the first photo | under 16 MB, then kept by the browser | about 15 MB (engine, sky, noise remover), 8 MB for Draft, plus textures used |
| Battery and heat | nothing runs while nothing changes | not measured; no loop may keep drawing or computing when idle |
| Large projects | a four-storey furnished house stays within every budget here | 464 objects tested; thousands not yet |

Walking through in 3D is its own requirement, separate from photos: at least 30 frames a second (aim 60) on integrated
graphics, walls and furniture that stop the walker, stairs that carry between floors, and touch, mouse and keyboard
control. Not yet measured as a whole.

## Engineering rules

- Recalculate only what changed. Keep surveys and estimates keyed by the floor's element list, which is replaced, not
  edited, when something changes.
- Anything that can take more than about 100 ms runs a piece at a time, can be abandoned, and never blocks drawing.
  Move it to a Web Worker when slicing is not enough (the app must still work opened from a file, so keep a fallback).
- Work out once what is asked often: a piece's kind, its height, what a fitting puts on each point.
- Load models and textures when first needed, never the whole library at start. Catalogues use small thumbnails and
  draw only what is on screen. Set a memory limit on every cache and release what is unused.
- A new module loads with a later group unless the plan cannot be drawn or changed without it. Groups are in
  [js/loader.js](js/loader.js): the 3D engine follows straight after the first picture; the Design Assistant, photo
  renderer and material windows wait until asked for. A module must not hold, while loading, one that arrives later
  (`const X = root.X` at the top); a test checks this. Do not raise a budget to fit new code.
- Device claims need the device. A slowed processor or a narrow window is not an iPad or a MacBook Air.
- Lower detail for editing and live 3D must keep true size, position, turn and material. Photo rendering must not drop
  geometry that casts shadows, shows in reflections or bounces light.
- Work done on every edit (panel, plan drawing, saving, room detection) does not grow with the size of the library.
- New materials share textures and load when chosen; pictures in lists are lazy and small.
- Saving and sync stay off the main path, keep work safe when storage is full or the network drops, and never require
  a connection for ordinary design.

## Measuring

    node lab/perf.js --check 1          # start, edit, drag, library, 3D on real graphics chips; --gpu intel, --cpu 4
    node tools/perf/bench.js            # calculation times
    node tools/perf/bench.js --check    # flags 15% slower, fails 35% slower
    node tools/perf/browser.js          # start, loading, freezes, edits, floor switching, memory, 3D (needs Playwright)
    PERF_ROOT=path/to/other/checkout node tools/perf/bench.js   # compare two versions

The check times a fixed piece of work alongside, so a machine that is busy or throttled is allowed for. It takes the
best of several runs, and ignores a few milliseconds either way. A flagged figure is looked into before release, not
waved through; `PERF_ROOT` on the published version tells a slow machine from slow code.

`tests/perf.test.js` runs with the other tests and holds the calculation budgets. Scenes are made up, in
`tools/perf/scenes.js`: a small apartment, a furnished starter home with a basement, and a furnished three-storey house.
Save new baselines (`--save`) only with a note below saying why they changed.

## History

| Date | Change | Large house: design, ms | Longest freeze, desktop / iPad-size, ms |
|---|---|---|---|
| 2026-12-31 | Release `stable-design-phases-1-10` | 1070 | 2200 / 1340 |
| 2026-12-31 | Aligned light rows and shadows, before tuning (never published) | 5060 | not measured |
| 2026-12-31 | Heights, kinds and light estimates worked out once; suggestions made a floor at a time | 570 | 610 / 350 |
| 2026-12-31 | Checking, designing, comparing and accepting moved to a background worker | 0.7 s on this machine at this time, the same as the release before | 47 / 61 |

## Not yet measured

- Any physical iPad, MacBook Air, AMD or 8 GB machine. Screen-size emulation is not hardware testing.
- Long sessions of hours. Small edits, library browsing and repeated renders are measured only on this laptop.

## Known bottlenecks and next steps

1. The app loads about 90 separate scripts at start. Bundling, or loading 3D only when first opened, would cut start
   time on slow connections.
2. The assistant works out everything again after any edit while its panel is open. It no longer blocks the page, but
   unchanged floors should be reused to save time and battery.
3. Redrawing a large plan takes 100 to 200 ms in software graphics. Measure on real hardware, then keep a picture of
   what has not changed.
4. The worker holds a second copy of the app's scripts in memory; check this on an 8 GB machine and an iPad.

3D: furniture already drawn is kept (`Mesh3D.pieces`, capped at about 56 MB) so an edit only draws what changed. Anything
new that `build()` hands to a piece's drawing must be part of its key. `tests/mesh-pieces.test.js` checks that a scene
from kept pieces is identical to a fresh one.
Floors other than the one being worked on are kept as last built (`Mesh3D.stack`), so an edit redraws one floor's walls,
floors and openings, not the whole house (a three-level house here: 161 ms to 69 ms, about 36 MB kept; a single-floor
house keeps nothing). Anything that changes how `build()` draws from outside its arguments must call `forgetFloors()`.
The floor being worked on and the upload to the graphics chip are still redone whole.

## Seen in real use

The owner's own reports, on their laptop with the published photo renderer. Observations, not controlled runs.

| Date | What | Time |
|---|---|---|
| 2027-01-01 | Photo renders of Floorplan A | 53 to 90 s each; colour and lighting judged good, keep this balance |
