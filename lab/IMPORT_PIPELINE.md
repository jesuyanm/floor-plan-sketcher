# Model import pipeline: audit (2026-12-31)

Two paths bring models in: the packs shipped with the app (`tools/pack_*.py` to `models/*/*.bin`) and files a person
imports (`js/models.js`).

## What a model is today
Triangle corners and one colour per triangle. **No texture coordinates, textures, normals, material names,
roughness or metalness** are kept by either path.

| Legacy behaviour | Still in effect? | Where | Affects |
|---|---|---|---|
| Textures flattened to one colour per triangle | Yes | `tools/pack_*.py`; `parseDae`, `parseGltf` | Every model |
| Neutral recolouring (strong colours to greige, woods to oak) | Yes, shipped packs only | `neutral()` in `js/models.js`, applied in `unpack` and to thumbnails; names in `KEEPS` are spared | Scopia, CC0 and furniture packs; **not** your imports |
| Material guessed from colour (dark = gloss, grey = metal) | Yes | `shapeOf` in `js/mesh3d.js`, unless the model carries `mats` | Every model not drawn by us |
| Pieces found by grouping colours (up to six) | Yes | `groups()` in `js/models.js` | Recolouring and library materials on models |
| Normals rebuilt (smoothed under about 40 degrees) | Yes | `shapeOf` | Every model |

Pieces we draw ourselves (`js/redrawn.js`, `js/kids.js` and the rest) use none of this: each part has a named material.

## Fixed in this pass
- glTF/GLB material colours were read as screen colours though the format stores linear light: imports came in too dark.
- glTF/GLB textures were ignored (a textured model arrived flat grey). Each triangle now takes its picture's colour.
  Models already saved on a device are unchanged.

## What keeping textures, UVs and materials would take
A second model format (corners with UVs and normals, a material table, texture files or an atlas), a UV channel
through `mesh3d.js` (today 10 numbers a corner, textures projected by position), and the same in the live view,
both renderers and on-device storage, with old models left as they are. This is a few days' work and touches every
renderer, so it belongs after Renderer Version 1 is closed. Shipped packs would also need repacking from their
source downloads, which is only worth doing for those we may redistribute.

## Choice for you
The neutral recolouring is deliberate (it was added to make downloads suit a warm neutral home). Turning it off would
show the models' true colours, and change how already placed ones look.
