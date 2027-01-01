# Material library audit (2026-12-31)

Scope item M1 in `ROADMAP.md`. Numbers from `node lab/material_audit.js`.

## What there is

282 entries on 77 picture sets (40 MB in `assets/pbr`, all recorded as verified in `assets/manifest.json`).

| Category | Entries | Pictures | Without a picture |
|---|---|---|---|
| Paint | 48 | 0 | 48 |
| Stone | 71 | 33 | 0 |
| Veneer | 50 | 20 | 0 |
| Fabric | 31 | 6 | 0 |
| Flooring | 29 | 20 | 0 |
| Wood | 22 | 1 | 0 |
| Metal | 12 | 0 | 12 |
| Leather | 11 | 2 | 6 |
| Ceramic | 5 | 0 | 5 |
| Plaster | 3 | 1 | 0 |

No two entries are the same picture, colour and roughness.

## Problems, worst first

1. **Fixed 2026-12-31: live 3D and the classic renderer showed no library pictures.** They now wear the same
   pictures at the same size, direction and tint as the photo renderer and Cycles (`js/matpics.js`): surfaces chosen
   from the library, and laid boards and tiles; at most 16 different pictures a view, at 512 pixels (256 on small
   views). Still different: gloss and relief are simpler there, no normal maps, and surfaces nobody chose keep each
   renderer's own drawn look (fabric, joinery, plaster).
2. **Photographed floors carry their own pattern.** The 29 `floor.*` entries are pictures of laid floors, so pattern,
   board size and direction cannot be changed, and they repeat every 1.2 to 3.4 m. Floors set out board by board
   (`js/flooring.js`) avoid this. The photographed ones stay for saved designs; new floors should offer boards and
   tiles first.
3. **Variety is thinner than the count.** Oak "stains" are one veneer picture in eleven colours; 48 paints are 16
   colours in three sheens; "marble-effect" white and warm white share one picture, as do grey and black.
4. **No filters beyond category**, no stored thumbnails, no saved presets. Search, favourites and recents exist.
5. **Physical properties are fixed per entry.** Colour can be changed on a piece; roughness, scale and transparency
   cannot.
6. **Scales not yet checked by eye.** Sizes run from 0.27 m (wool, linen) to 3.4 m (herringbone parquet). The
   figures come from the sources; none has been checked against a ruler in a picture.
7. **Unused:** `assets/pbr/foliage` is used by the tracers under another name; `leather_red` is not offered. Nothing
   is deleted without the owner's agreement.

Names are honest where checked: stone pictures used for a look they are not are called "-effect", and other colours
of the oak picture are called "-stained oak". "Bamboo" and "Plywood" are veneers, not floorings.

## Missing families

| Family | Now | Best source |
|---|---|---|
| Hardwood, engineered, laminate, LVP floors | laid floors with 20 wood veneers; no named products | boards with the veneers; type sets thickness and sheen (done) |
| Porcelain and ceramic tile: subway, zellige, hexagon, scallop, penny, mosaic, large format, patterned | grid and brick only, floors only | original procedural shapes in `js/flooring.js` |
| Brick, block, stone masonry, mortar | none | procedural units + CC0 surface photographs |
| Checkerboard, diagonal | diagonal only as a direction | two-colour rule on the stacked grid |
| Carpet, cork, rubber, epoxy | one built-in carpet | CC0 photographs (carpet, cork), plain physical entries (rubber, epoxy) |
| Wallpaper, limewash, Venetian plaster, microcement | none | original procedural patterns |
| Panelling, wainscoting, fluted, acoustic, mouldings | geometry on some pieces only | wall geometry, like the floors |
| Quartz and laminate worktops | stone "-effect" only | procedural speckle and vein, named quartz-effect |
| Glass and plastics | glass by piece choice only | physical entries with transparency and roughness |
| Fabrics | 6 weaves | more CC0 weaves; velvet, boucle and linen exist |
| Roofing, siding, paving, decking, landscaping | built into the site, not choosable | bring the existing outdoor surfaces into the library, then add |

## Order

1. Wall and floor units (M2): tile shapes, checkerboard, brick; walls laid by the same code; joint width, colour,
   depth. Most of the gap, no new downloads, and correct in every renderer at once.
2. Pictures in live 3D and the classic renderer (problem 1), with a memory budget and a benchmark.
3. Properties and presets (M3), filters and thumbnails.
4. New families by photograph, each with its source recorded.

## Done since: wall tiles and brick (2026-12-31)

Ten wall facings (`Flooring.WALLS`): subway, square, upright, handmade glazed, large format, hexagon, penny round,
checkerboard, brick and painted brick, with tile and grout colour, piece sizes and a height to tile up to. Drawn as
real flat pieces, so every renderer shows the same. A very large wall of very small pieces is laid in bigger ones.
Still open: panelling beyond the existing wall trims, more than one zone on a wall, textures and relief on the pieces
(they are flat colour), grout depth, stone coursing and other masonry, tiles on countertops and showers' own panels.

## Done since: facing surfaces (2027-01-01)

Brick, mortar, glazed tile, handmade tile, porcelain or limestone and split stone each have their own grain, relief and
roughness, computed by `tools/make_facings.py` (512 px, the project's own work, no photograph). Each piece takes its
own cut of the picture. Two facings added: limestone blocks and coursed split stone. Live and classic show the grain;
the photo renderer and Cycles also the relief and shine. Still open: edges of pieces are square and thin (3 mm), so
stone does not stand out in depth; no photographed brick or stone; tile thickness at a wall's end is not trimmed.

## Done since: own materials (2027-01-01)

Any library material can be changed (colour or stain, finish, pattern size, quarter turn, relief), named, copied,
deleted and used again. Kept in the project (`materials`) and in this browser (`floorplan.mymaterials`). Editing one
recolours what used it in its old colour. Not yet: transparency, freely chosen grain angle, own imported pictures,
tile wall colours from own materials, and a floor laid by hand takes the colour chosen then, not a later edit.
The live view is noticeably darker than a photo in an enclosed panelled room.
