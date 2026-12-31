# Rendering performance

The standard, budgets and rules are in [../PERFORMANCE.md](../PERFORMANCE.md). This file holds only what the
rendering work has measured. Measure before and after: `node lab/perf.js --check 1` (RTX), `--gpu intel`, and
`--gpu intel --cpu 4`; `--save 1` keeps a run in `perf-history.json`.

## Measured

Laptop: Intel Core with RTX 4060 Laptop and Intel UHD, Chrome/Chromium, 1280 x 800. Generated houses, not real
plans: small (1 floor, 27 objects), starter (3 floors, 174), large (4 floors, 464). Full figures in
`perf-history.json`.

| Large house | RTX 4060 | Intel UHD | Intel UHD, processor slowed 4x |
|---|---|---|---|
| Open the app | 2.0 s | 0.5 s | 2.3 s |
| One edit | 53 ms before the fix below | 33 ms before | 111 ms (177 before) |
| Drag / turn | 145 / 143 fps | 143 / 143 fps | 143 / 143 fps |
| Library | 0.2 s | 0.2 s | 0.6 s |
| 3D view | 0.9 s | 0.8 s | 3.1 s |
| Script memory | 30 MB | 36 MB | 36 MB |

The frame rates are capped by the screen and measure script time, not graphics load; heavier 3D scenes need their
own measurement. Not yet measured: any real weaker computer, any iPad, AMD graphics, Apple silicon, 8 GB, a
session of hours.

## Done

- The selection panel scanned all 2,231 library items with many patterns on every edit to list "other styles".
  Each item's kind is now kept: script time per edit fell from 19 ms to 8 ms on the large house.

## Timings wander

2026-12-31: the same build opened 3D in 0.6 s in the morning and 1.0 to 1.4 s later the same day. Compare two
versions by running them alternately, not against an older saved figure alone. Checked this way, merging `main`
(4cf2be6) changed nothing measurable.
