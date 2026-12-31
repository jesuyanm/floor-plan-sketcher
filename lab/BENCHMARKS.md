# Rendering benchmarks: what still holds

Laptop: RTX 4060 Laptop (8 GB) and Intel UHD integrated graphics, NVIDIA driver 572.83.

## Invalidated by the processor fallback

Blender 5.3.1 on this driver renders on the **processor** while reporting the RTX 4060. Checked with
`node lab/gpu_check.js` on 2026-12-31: 4.5.18 kept the card busy (peak 92%, 17.5 s), 5.3.1 did not (peak 3%, 169 s).

| Measurement | Where | Status |
|---|---|---|
| Phase 1 Cycles kitchen, 258 samples in 10 min | `audit/phase1/REPORT.md` | Invalid as a graphics card figure |
| Phase 1 Cycles outside, 439 samples in 10 min | same | Invalid |
| Phase 1 Cycles import and setup, 4 to 5 s | same | Processor run |
| Phase 1 "Cycles ran five times longer" comparison | same | Invalid: it was also on a slower chip |
| Any Cycles timing made before the switch to 4.5 | `lab/out/*-cycles.json` from Phase 1 | Invalid |

The browser renderer figures were not affected: each records the chip the browser actually gave it.

## After a driver update

1. `node lab/export.js <plan> 0 <cameras>`
2. `node lab/gpu_check.js dining` must say USES THE CARD for the Blender being timed.
3. Repeat the Cycles rows below.

## Current figures (2026-12-31)

Scene: Floorplan A ground floor, about 579,000 triangles. "Time" runs from opening the page or starting Blender
to the finished picture.

| Renderer | Chip | Size | Samples | Dining | Kitchen |
|---|---|---|---|---|---|
| Cycles 4.5.18 | RTX 4060 | 1920 x 1080 | 384, denoised | 104 s | 97 s |
| Browser (WebGPU) | RTX 4060 | 1920 x 1080 | 96, denoised | 51 s | 44 s |
| Browser (WebGPU) | Intel UHD | 1280 x 720 | 48, denoised | 129 s | not repeated |

Browser renderer, same runs: first picture after 4 to 10 s; about 0.9 GB of graphics memory on the 4060;
430 to 710 MB of page memory. No crashes or lost graphics context. The denoiser is Open Image Denoise through
`oidn-webgpu` 0.6 (MIT), weights Apache 2.0 from RenderKit/oidn-weights, kept in `lab/weights/`:
`rt_hdr_calb_cnrm_large` on both.

    node lab/bench.js --engines webgpu --views dining --samples 96
    node lab/bench.js --engines webgpu --views dining --gpu intel --samples 48 --width 1280

## Noise remover and glass, measured (dining, 1280 x 720, 96 samples, RTX 4060)

"Error" is the average difference per colour, of 255, from a 1000-sample denoised picture.

| Setting | Error |
|---|---|
| Not denoised | 40.1 |
| `rt_hdr_alb_nrm`, panes drawn as bending glass | 8.9 |
| `rt_hdr_calb_cnrm_large`, panes drawn as bending glass | 8.4 |
| `rt_hdr_calb_cnrm_large`, flat panes drawn as a see-through sheet, curved glass kept | 4.5 |

The large "clean auxiliary" network keeps the most wood grain and fabric weave of those tried, at the same total time.
All of them still soften fine texture. Flat panes drawn as bending glass blocked every straight path to the sky, so
daylight was only found by chance: the picture stayed speckled even at 1,500 samples and lost about 3% of its light.
The exposure was then lowered (`settings.json`, browser) to keep the approved look; check with `lab/colour_check.py`.

## Not yet measured

iPad Safari; a computer with less than 8 GB of memory; phones; browsers other than Chrome and Chromium.
## In the app ("Render photo", plain files, no studio program), 2026-12-31

Ground floor of Floorplan A from eye height, midday, 1280 x 800 window, Chromium, cold start.

| Quality | Chip | Picture | Samples | Time | Page held up, longest |
|---|---|---|---|---|---|
| Draft | RTX 4060 | 1280 x 608 | 32 | 9 s | 1.9 s |
| Photo | RTX 4060 | 1920 x 912 | 128 | 47 to 49 s | 1.9 to 3.1 s |
| Photo | Intel UHD | 1280 x 608 | 43 | 95 s | 1.8 s |
| Photo, tall window (820 x 1180) | RTX 4060 | 1781 x 1920 | 121 | 81 s | 1.8 s |
| Best | RTX 4060 | 2560 x 1216 | 640 | 374 s | 2.3 s |

The width is chosen from the real picture: the widest is tried first and dropped if a few seconds show it cannot
get enough samples in the time.

## The app's own "Render photo" button (2026-12-31)

Living room of Floorplan A, ground floor, daytime, same laptop, plain files served locally.
`node lab/photo_check.js <plan> --stand 12.2,11.6,0.65 --gpu nvidia|intel --quality draft|photo --again 1`
The chip was read from the browser in each run. Cold is the first picture after opening the page, warm the second.
Download time over a real connection is not included.

| Chip | Quality | Picture | Samples | Cold | Warm | Target |
|---|---|---|---|---|---|---|
| RTX 4060 Laptop | Draft | 1280 x 608 | 32 | 11 s | 9 s | 5-20 s |
| RTX 4060 Laptop | Photo | 1920 x 912 | 128 | 45 s | 44 s | 30-90 s |
| Intel UHD (gen-12) | Draft | 960 x 456 | 12 | 23 s | - | 5-20 s (3 s over) |
| Intel UHD (gen-12) | Photo | 1280 x 608 | 48 | 96 s | 95 s | 1-3 min |

The page stops answering for about 1.3 s while the scene is built. Not measured: iPad, low-memory computers.
