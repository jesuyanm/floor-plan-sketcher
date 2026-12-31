# Standard for our own 3D pieces

What a piece drawn by us must satisfy before it replaces a downloaded model or is added to the library.
`tests/asset-standard.test.js` checks sections 1, 2 and 6 for every drawing that replaces a model.

## 1. Size and placement
- Metres. Drawn about the piece's centre, standing on the floor (lowest point within 4 cm of 0).
- Drawn from the placed width and depth, never by stretching a fixed shape, so resizing keeps leg, rail and
  cushion thicknesses believable.
- Outer size within 5 cm of the catalogue's width, depth and height.
- A piece replacing a model keeps that model's id in the plan, so position, size and turn are unchanged.

## 2. Triangle budget
- At most 45,000 a piece. Aim for under 8,000; only openwork (globes, bunk rails) should need more.
- Spend them where the outline is seen: cushions and pillows need about 24 steps over their height.
  Twelve showed as flat facets.

## 3. Material slots
- Every part a person might recolour is drawn inside a named area, so it gets its own key, colour and
  library material. Replacements take over the old model's `g0`, `g1`, `g2` colours.
- Say what a surface is (material name or library id). Do not rely on the colour being recognised.

## 4. Edges and surface
- No razor edges: bevel radius about 2 mm on wood and metal, 6 mm on upholstery (the material carries it).
- Textures are laid by the renderer at true size, with grain along each part's longest side. Pieces carry no
  texture coordinates of their own.
- Sewn seams and piping where a real one would be; a slight unevenness on soft things, no lumps.

## 5. Levels of detail
- None yet: one level serves the live view and the photo. Add a lighter one only if the live view slows.

## 6. Provenance
- Drawn by us from scratch, or from a source whose licence allows redistribution, recorded in
  `assets/manifest.json` and `CREDITS.md`. No traced or converted manufacturer, Pinterest or 3D Warehouse
  geometry or textures.
- Library materials follow the same rule; ids are permanent.

## 7. Catalogue entry
- Name that claims only what the piece shows, size, search words, a picture made by the app, and the plan symbol.

## Known departures (measured 2026-12-31)
| Drawing | Departure | Why it is left |
|---|---|---|
| `bunk`, `highsleeper`, `widebunk`, `towerbunk` | Height differs from the catalogue by -61 to +17 cm | Built to fixed heights; fitting them would change how placed beds look. Your choice. |
| `towerbunk` | 6 cm wider | The tower roof overhangs. |
| `curtain` | 13 cm wider | The folds flare past the track. |
| `branchglobes` | 7 to 11 cm narrower | Globe spread differs from the model it replaced. |
| `stove` | 6 cm deeper | Handle and knobs stand proud of the body. |
