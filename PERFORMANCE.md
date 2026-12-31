# Performance standard

A permanent requirement for the whole app, not only the renderer: it stays quick on ordinary laptops with integrated
graphics, on MacBook Air class machines and on iPads, as features, materials and 3D pieces are added. A change that
makes something markedly slower is not accepted without an explanation, even when every functional test passes.

This is the one standard for the whole app, shared by the planning and Design Assistant work and the rendering
work. Rendering measurements are detailed in [lab/PERFORMANCE.md](lab/PERFORMANCE.md), which adds no rules of its own.

## Budgets

| What | Aim | Limit |
|---|---|---|
| App start, files already on the machine | under 2 s | 4 s |
| Scripts loaded at start | 3.5 MB (today) | 3.9 MB, tested |
| Pan, zoom, drag, turning the view | 60 frames a second | 30 |
| One edit, until the screen has caught up | under 50 ms | 100 ms |
| Check the house (calculation) | under 500 ms (about 20 ms today) | |
| Design the house (calculation) | under 3 s in all | no freeze over 500 ms on desktop |
| Opening the library | under 0.3 s | 1 s |
| Opening the 3D view | under 1 s | 3 s |
| Page memory without 3D / with 3D | under 150 MB / 700 MB | |
| One own drawing | under 15,000 triangles | 45,000, tested |

The asset library's size must not decide start time or memory: models, textures, the denoiser and the photo
renderer are fetched when first used.

## Engineering rules

- Recalculate only what changed. Keep surveys and estimates keyed by the floor's element list, which is replaced, not
  edited, when something changes.
- Anything that can take more than about 100 ms runs a piece at a time, can be abandoned, and never blocks drawing.
  Move it to a Web Worker when slicing is not enough (the app must still work opened from a file, so keep a fallback).
- Work out once what is asked often: a piece's kind, its height, what a fitting puts on each point.
- Load models and textures when first needed, never the whole library at start. Catalogues use small thumbnails and
  draw only what is on screen. Set a memory limit on every cache and release what is unused.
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
    node tools/perf/bench.js --check    # fails when something is twice as slow as recorded
    node tools/perf/browser.js          # start, loading, freezes, memory, 3D (needs Playwright)
    PERF_ROOT=path/to/other/checkout node tools/perf/bench.js   # compare two versions

`tests/perf.test.js` runs with the other tests and holds the calculation budgets. Scenes are made up, in
`tools/perf/scenes.js`: a small apartment, a furnished starter home with a basement, and a furnished three-storey house.
Save new baselines (`--save`) only with a note below saying why they changed.

## History

| Date | Change | Large house: design, ms | Longest freeze, desktop / iPad-size, ms |
|---|---|---|---|
| 2026-12-31 | Release `stable-design-phases-1-10` | 1070 | 2200 / 1340 |
| 2026-12-31 | Aligned light rows and shadows, before tuning (never published) | 5060 | not measured |
| 2026-12-31 | Heights, kinds and light estimates worked out once; suggestions made a floor at a time | 570 | 610 / 350 |

## Not yet measured

- Any physical iPad, MacBook Air, AMD or 8 GB machine. Screen-size emulation is not hardware testing.
- Long sessions of hours. Edit latency, floor switching and library browsing are measured only on this laptop.

## Known bottlenecks and next steps

1. The app loads about 90 separate scripts at start. Bundling, or loading the assistant and 3D only when first opened,
   would cut start time on slow connections.
2. The assistant works out everything again after any edit while its panel is open. Unchanged floors should be reused.
3. "Compare three levels" still runs in one piece (about 1.4 s on the large house).
4. Opening 3D with the processor slowed takes 2 to 3 s: keep the shapes of unchanged pieces.
5. A change of one object rebuilds the whole 3D model: keep geometry per element.
6. The photo renderer's scene build pauses the page about 1.3 s: move it off the main thread.
