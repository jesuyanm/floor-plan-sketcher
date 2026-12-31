# Renderer Version 1: completion checklist

State on 2026-12-31. **Done** means run and checked here; **partly** and **open** say what is missing. "Here" is one
laptop: RTX 4060 Laptop and Intel UHD, Chrome/Chromium on Windows 11. No iPad, Mac, AMD chip or 8 GB machine has
been used, so nothing is claimed for them.

| Requirement | State | Evidence / what is left |
|---|---|---|
| Browser only: no Blender, native program or paid service | Done | `lab/photo_check.js` on plain files, outside requests blocked |
| Material fidelity: chosen colours and materials reach the picture | Partly | ids travel with the geometry; wood grain kept under stain. Fine texture is softened by the denoiser; downloaded models carry flat colours only |
| Colour matches the approved renders | Done | `colour_check.py`, dining +2.6 and kitchen -0.5 levels, cast under 1: PASS |
| Realistic lighting | Partly | physical units, sun, sky, lamps, exposure measured. Dim rooms stay a little blotchy at night |
| Denoising that keeps detail | Partly | Open Image Denoise with colour and normal guides; fine grain still softens |
| Adaptive quality | Done here | Draft steps down to a smaller size on a slow chip |
| Responsiveness while rendering | Partly | the page pauses about 1.3 s while the scene is built; needs a worker |
| Cancel | Done | five cancels in a row, then a normal picture (`lab/stability.js`) |
| Memory | Partly | no script leak: 205 MB after clearing up, steady. Peak during a Draft about 800-900 MB (RTX), 350-440 MB (Intel). Graphics memory rose about 10 MB a picture over 16 pictures (whole-card reading); cause not found |
| Device loss and recovery | Done here | device destroyed mid-picture: classic renderer in 5-9 s, next photo normal. It used to hang for ever |
| Repeated rendering | Done for 16 | ten in a row plus five cancels, both chips (five on Intel) |
| Fallback without WebGPU | Done | `photo_check.js --nogpu 1` |
| Export (saving the picture) | Done | saved files are named; added light is named in the file |
| Larger furnished houses | Partly | 500,000-triangle plan and a 174-object generated house render; the 464-object house is measured for editing and 3D, not for photos |
| Browser configurations | Open | Chrome and Playwright Chromium only. Edge, Safari, Firefox untried |
| Compatibility and hardware minimum | Open | see below |

## Hardware: what can and cannot be said

Measured: an integrated Intel UHD makes a Draft (960 x 456) in about 20 s and a Photo (1280 x 608) in about 95 s.
Needed: a browser with WebGPU; without it the classic renderer is used.

Not established: a minimum or recommended memory size. The peak of about 0.9 GB of script memory for a Draft
suggests 8 GB can work, but that is an estimate, not a test. To settle it, run `lab/stability.js --quality photo`
on a real 8 GB machine and a 16 GB one, and Render photo on an iPad.

## To finish Version 1

1. Run on a real iPad and one 8 GB laptop (needs the devices).
2. Edge and Safari.
3. Build the scene off the main thread.
4. Trace the graphics memory rise over a long session (50+ pictures, per-process reading).
5. Photo and Best on the large generated house, with memory recorded.
