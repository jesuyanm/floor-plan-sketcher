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
| Adaptive quality | Done here | Auto (the default) keeps the Photo bar of 32 passes and takes the largest size that reaches it: on the owner's plan 2560 x 947 in 63 s on the RTX 4060, 1280 x 473 in 96 s on Intel UHD. Tablets, phones and little memory are held to smaller sizes (estimates) |
| Rendering information | Done | panel under the picture: renderer, graphics processor, quality reached, size, time, progress, fallback (`js/renderinfo.js`) |
| Responsiveness while rendering | Done here | the scene is made in the worker; longest page pause on Render 17 ms (was 993 ms) |
| Cancel | Done | the photo runs in a worker (`js/photo-worker.js`) that is shut down on cancel; five cancels leave no worker running |
| Memory | Partly | page script memory 68 MB after a picture, steady. Graphics memory, Draft photos of the starter house (2026-12-31): flat on the RTX 4060 (333 to 373 MB over 50). On Intel UHD it rises about 23 MB a picture without levelling off (350 to 1,754 MB over 70) and does not come back when idle. Same rise with the picture 320 pixels wide, with the noise remover not attached and with shader disk caches off; the same Chromium build is flat on the RTX. So it looks like the Intel driver or browser keeping each renderer's compiled programs (inferred, not proven). Tried keeping the renderer for the next picture: still rose about 17 MB a picture, so not adopted. Also tried with 45 pictures (to 1,175 MB): idling, reloading, leaving the page and closing the tab did not give it back (1,102 MB after). Quitting the browser ends the process that holds it. Known limitation, cause not established. Not yet tried: a cap on photos per browser session on Intel graphics with a fall back to the classic renderer (needs its own memory test first) Classic renderer, 30 pictures on the same Intel chip and browser (2027-01-01): flat, about 420 MB and later 225 MB. So on Intel only, after about 1 GB worth of detailed photos (43 on a computer with 8 GB or more, 21 with 4 GB), the classic renderer is used, said so on screen, with a button to use the photo renderer anyway (`PhotoRender.allowance`). The count ends when the browser is quit. A browser set to restore its last session may keep it: the button covers that. |
| Device loss and recovery | Done here | device destroyed mid-picture: classic renderer in 5-9 s, next photo normal. It used to hang for ever |
| Repeated rendering | Done on RTX | 50 in a row plus cancels, device loss and recovery, no page errors (`lab/stability.js --times 50`). Intel: five only, before the worker |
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
3. Intel graphics memory rise: retest after browser and driver updates. Classic on a weak chip takes several minutes to clear fully, so the limit is a fallback, not a fix.
4. Photo and Best on the large generated house, with memory recorded.

Where a worker cannot use WebGPU the page takes the picture itself, as before (checked by blocking the worker).
Intel UHD through the worker: five Drafts of 20 s, cancels, device loss and recovery, all passed. Not yet
checked: Safari, Edge.

## Midday baseline and the chandelier (2027-01-01)

The baseline pictures show our clear-globe chandelier. It is held back (`Redrawn.WAITING`) until the owner says, so
saved furniture keeps its look; the downloaded one has white globes and the check then reads LOOK (dining -3.9,
kitchen -7.0). With only that drawing in place: dining +2.5 PASS, kitchen -0.6 PASS. The renderer itself is unchanged.
