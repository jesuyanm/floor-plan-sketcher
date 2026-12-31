# Performance standard

Permanent requirement for the whole application, not only the renderer (2026-12-31): it stays quick and light on
ordinary laptops with integrated graphics (MacBook Air, IdeaPad, Zenbook; 8 and 16 GB) and compatible iPads as
features, materials and models are added. Passing tests do not excuse an unexplained slowdown.

## Budgets

| What | Aim | Limit |
|---|---|---|
| One edit, until the screen has caught up | under 50 ms | 100 ms |
| Dragging and turning the view | 60 frames a second | 30 |
| Opening the app (files already on the machine) | under 2 s | 4 s |
| Scripts loaded at start | 3.5 MB (today) | 3.9 MB, tested |
| Opening the library | under 0.3 s | 1 s |
| Opening the 3D view | under 1 s | 3 s |
| Script memory while editing | under 60 MB | 150 MB |
| One own drawing | under 15,000 triangles | 45,000, tested |

## Rules for every change

1. Measure before and after: `node lab/perf.js --check 1` (RTX), `--gpu intel`, and `--gpu intel --cpu 4`.
   Add `--save 1` to keep a run in `perf-history.json`.
2. Nothing new loads at start unless every user needs it at once. Models, textures, denoiser and photo renderer
   are fetched when first used.
3. Work done on every edit (the panel, the plan drawing, saving, room detection) does not grow with the size of the
   library, and grows with the house only where correctness needs it. Answers that do not change are kept.
4. Long work shows progress, can be cancelled and does not freeze the page: a worker, or small chunks.
5. New materials share textures and are loaded when chosen; new pictures in lists are lazy and small.
6. Caches have a size limit and let the oldest go.
7. Simpler shapes may stand in for distance or editing, never for size or placement, and never in a photograph
   where they would change shadows or reflections.
8. Device claims need the device. A slowed processor and a narrow window are not an iPad or a MacBook Air.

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

## Next, in order of what the figures show

1. Opening 3D with the processor slowed: 2 to 3 s. Profile the build; keep unchanged pieces' shapes.
2. A change of one object rebuilds the whole 3D model. Cache geometry per element.
3. Every edit copies the whole plan for undo and saves it at once. Harmless at 464 objects; measure at thousands
   before changing, and keep the save no less safe.
4. 3.5 MB of script is read at start (93 files). Load the drawing of rarely used categories when first needed.
5. The photo renderer's scene build pauses the page about 1.3 s: move it to a worker.
6. Test on a real 8 GB machine and an iPad when one is available.
