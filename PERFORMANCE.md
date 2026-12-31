# Performance standard

A permanent requirement for the whole app, not only the renderer: it stays quick on ordinary laptops with integrated
graphics, on MacBook Air class machines and on iPads, as features, materials and 3D pieces are added. A change that
makes something markedly slower is not accepted without an explanation, even when every functional test passes.

## Budgets

| What | Budget | Large furnished house today |
|---|---|---|
| App start, local files | under 2 s | about 1.3 to 1.5 s |
| Downloaded at start | under 4 MB | 3.5 MB |
| Pan, zoom, drag on the plan | 30 frames a second or better | see note below |
| One edit to the screen | under 100 ms | not yet measured |
| Check the house (calculation) | under 500 ms | about 20 ms |
| Design the house (calculation) | under 3 s in all, no freeze over 500 ms on desktop | 0.6 s; longest freeze 0.6 s desktop, 0.35 s iPad-size |
| 3D view open | under 3 s | 1.6 to 2.1 s |
| Page memory without 3D / with 3D | under 150 MB / under 700 MB | 34 MB / 183 MB |

Note: browser figures come from headless engines with software graphics, so frame rates there say little. The
rendering benchmarks on real chips are in `lab/BENCHMARKS.md` on the rendering branch.

## Engineering rules

- Recalculate only what changed. Keep surveys and estimates keyed by the floor's element list, which is replaced, not
  edited, when something changes.
- Anything that can take more than about 100 ms runs a piece at a time, can be abandoned, and never blocks drawing.
  Move it to a Web Worker when slicing is not enough (the app must still work opened from a file, so keep a fallback).
- Work out once what is asked often: a piece's kind, its height, what a fitting puts on each point.
- Load models and textures when first needed, never the whole library at start. Catalogues use small thumbnails and
  draw only what is on screen. Set a memory limit on every cache and release what is unused.
- Lower detail for editing and live 3D must keep true size, position, turn and material. Photo rendering must not drop
  geometry that casts shadows, shows in reflections or bounces light.
- Saving and sync stay off the main path, keep work safe when storage is full or the network drops, and never require
  a connection for ordinary design.

## Measuring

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
- Edit latency, floor switching, library browsing, long sessions and repeated renders.

## Known bottlenecks and next steps

1. The app loads about 90 separate scripts at start. Bundling, or loading the assistant and 3D only when first opened,
   would cut start time on slow connections.
2. The assistant works out everything again after any edit while its panel is open. Unchanged floors should be reused.
3. "Compare three levels" still runs in one piece (about 1.4 s on the large house).
4. Measure one edit end to end (input to screen) and add it to the browser benchmark.
