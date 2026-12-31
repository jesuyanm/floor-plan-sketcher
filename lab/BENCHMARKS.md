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
| Browser (WebGPU) | RTX 4060 | 1920 x 1080 | 96, denoised | 56 s | 47 s |
| Browser (WebGPU) | Intel UHD | 1280 x 720 | 48, denoised | 126 s | 115 s |

Browser renderer, same runs: first picture after 4 to 10 s; about 0.9 GB of graphics memory on the 4060;
430 to 710 MB of page memory. No crashes or lost graphics context. The denoiser is Open Image Denoise through
`oidn-webgpu` 0.6 (MIT), weights Apache 2.0 from RenderKit/oidn-weights, kept in `lab/weights/`:
`rt_hdr_alb_nrm` on the 4060, `rt_hdr_alb_nrm_small` on Intel.

    node lab/bench.js --engines webgpu --views dining --samples 96 --weights rt_hdr_alb_nrm
    node lab/bench.js --engines webgpu --views dining --gpu intel --samples 48 --width 1280

## Not yet measured

iPad Safari; a computer with less than 8 GB of memory; phones; browsers other than Chrome and Chromium.
The browser renderer still lives in `lab/`; it is not yet in the app.
