# Choosing render quality from the graphics chip

A proposal for Phase 2. Nothing here is in the app yet.

## Principle: measure, then name

Chip names are only a hint. Safari reports a generic "Apple GPU", privacy settings can hide the name, and two machines with the same chip differ with power mode and heat. The app should read what the browser offers, then time a short real render and choose from that.

## What the browser tells us

| Question | How to ask | Notes |
|---|---|---|
| Is WebGL2 available? | `canvas.getContext('webgl2')` | Needed by the current tracer. |
| Can it render to float buffers? | `gl.getExtension('EXT_color_buffer_float')` | Needed to add up samples. |
| Chip name (WebGL) | `WEBGL_debug_renderer_info`, `UNMASKED_RENDERER_WEBGL` | Hint only. |
| Largest texture | `gl.MAX_TEXTURE_SIZE` | Limits how big a scene the current tracer can hold. |
| Is WebGPU available? | `navigator.gpu` and `await navigator.gpu.requestAdapter()` | Needs https (or localhost). |
| Chip family (WebGPU) | `adapter.info.vendor`, `.architecture` | May be empty. |
| Software renderer? | `adapter.info.isFallbackAdapter`; names containing "SwiftShader" or "Basic Render" | Offer Design and Realistic only. |
| Room for a large scene | `adapter.limits.maxStorageBufferBindingSize`, `maxBufferSize` | Ask for these in `requestDevice`, or the defaults apply. |

## The timed probe

1. On the first photorealistic render, draw the real scene at 480 × 270 for about 3 seconds after the shaders are ready.
2. Work out pixel samples per second: width × height × samples ÷ seconds.
3. Estimate the time for each size and offer only what fits, saying how long it should take.
4. Store the result on the device with the chip name and app version. Probe again if either changes.
5. If the graphics context or device is lost, drop one tier, store that, and say so.

Sample rates only compare within one engine, so each engine needs its own thresholds.

## Tiers

| Tier | When | Offered by default |
|---|---|---|
| Basic | No float buffers, software renderer, or lost twice | Design and Realistic (live view). No in-app photo. |
| Standard | WebGL2 only, or a slow probe (typical integrated chip) | Current tracer, 1280 × 720, time limit 2 minutes |
| High | WebGPU works and the probe is fast | WebGPU path tracer, 1920 × 1080; current tracer if it fails |
| Ultra | Desktop with Blender installed | Export for Cycles, run by script |

The person can always pick a higher tier by hand, with the expected time shown.

## Laptops with two chips

On Windows the browser may run on the integrated chip even though a faster one is present. In testing on this laptop Chrome used the Intel chip until Windows was told otherwise, and WebGPU's `powerPreference` is ignored on Windows. The app cannot switch chips. When the name reads as integrated on Windows, show one line of help: Settings → System → Display → Graphics → the browser → High performance.

## Still to be tested

- What an iPad reports through WebGL and WebGPU, and whether a 1080p render stays within its memory.
- Probe thresholds on more machines than this one laptop.
