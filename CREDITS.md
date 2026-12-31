# Credits and licences

## 3D models in the library ("Sweet Home 3D models")

The models in `models/scopia/` were made by **Scopia Visual Interfaces Systems, s.l.** (https://www.scopia.es), with
Space Mushrooms (https://www.spacemushrooms.it), and are shared on https://www.sweethome3d.com/freeModels.jsp
under the **Creative Commons Attribution** licence (version 3.0 Unported; some files also carry the older 2.5 Spain text).
That licence lets anyone copy, change, redistribute and use the models commercially, as long as the author is credited:

> 3D models by Scopia Visual Interfaces Systems, s.l. (https://www.scopia.es), licensed CC BY
> (https://creativecommons.org/licenses/by/3.0/).

Each model's own `LICENSE.TXT` inside the downloaded zip was read before it was added; every one named CC BY and none
carried a NonCommercial, NoDerivatives or ShareAlike term. What was changed: the image textures were replaced by the
average colour of each texture, models were set on the floor and centred, sized to real-world dimensions where the original
was not, and packed into a compact binary (`tools/pack_scopia.py`). A picture of each model from above was drawn for the library.

Not used on purpose: the "Contributions" libraries (Free Art License, which asks that changed copies share the same
licence), Archibit models (NonCommercial) and anything on Trimble 3D Warehouse (cannot be redistributed).

| Model | Source file | Licence |
| --- | --- | --- |
| Fireplace (detailed) | fireplace1.zip | CC BY 3.0 |
| Sofa, three seats | beige_sofa.zip | CC BY 3.0 |
| Leather sofa | leather_sofa.zip | CC BY 3.0 |
| Modern armchair | modern_armchair.zip | CC BY 3.0 |
| Armchair | armchair.zip | CC BY 3.0 |
| Office chair, detailed | office_chair.zip | CC BY 3.0 |
| Bar chair | bar_chair.zip | CC BY 3.0 |
| Coffee table, detailed | coffee_table.zip | CC BY 3.0 |
| Round table, detailed | round-table.zip | CC BY 3.0 |
| Teak desk | wooden_office_teak_table.zip | CC BY 3.0 |
| Dressing table, detailed | dressing-table.zip | CC BY 3.0 |
| Baby crib, detailed | crib.zip | CC BY 2.5 / 3.0 |
| Iron bed | iron_bed.zip | CC BY 3.0 |
| Futon | futon.zip | CC BY 3.0 |
| Dishwasher, detailed | dishwasher.zip | CC BY 3.0 |
| Washing machine, detailed | clothes_washing_machine.zip | CC BY 3.0 |
| Chest freezer | chest-freezer.zip | CC BY 3.0 |
| Double vanity, detailed | double_vanity.zip | CC BY 2.5 / 3.0 |
| Corner bathtub, detailed | corner_bathtub.zip | CC BY 2.5 / 3.0 |
| Freestanding island bath | islandBath.zip | CC BY 3.0 |
| Jacuzzi, detailed | jacuzzi.zip | CC BY 3.0 |
| Table lamp | table_lamp.zip | CC BY 2.5 / 3.0 |
| Television, detailed | tv.zip | CC BY 3.0 |
| Wall flat TV | wall-flat-tv.zip | CC BY 3.0 |
| Aquarium, detailed | aquarium.zip | CC BY 3.0 |
| Bonsai tree | bonsai-tree.zip | CC BY 3.0 |
| Hammock | hammock.zip | CC BY 3.0 |
| Rattan sofa | rattanSofa.zip | CC BY 3.0 |
| Beach chair | beach_chair.zip | CC BY 2.5 / 3.0 |
| Bicycle | bicycle.zip | CC BY 3.0 |
| Step ladder | step-ladder-metal.zip | CC BY 3.0 |
| Baby high chair | baby_high_chair.zip | CC BY 3.0 |
| Indoor exercise bike | indoor-bike.zip | CC BY 3.0 |

## Poly Haven models (public domain)

The models in `models/real/` come from **Poly Haven** (https://polyhaven.com), released under CC0 (public domain,
https://polyhaven.com/license). They were thinned to a few thousand triangles and coloured from their textures by
`tools/pack_real.py`. Each stands in for the matching built-in shape; `js/realmap.js` says which. The authors
credited on Poly Haven include Kirill Sannikov and others; no credit is required, and the list of models is in
`tools/real_models.json`.

The kitchen, bathroom, bed and sofa models named `q_*` in `models/real/` are from **Quaternius' Ultimate House Interior Pack**
(https://quaternius.com), also CC0 (https://creativecommons.org/publicdomain/zero/1.0/), fetched through poly.pizza by
`tools/pack_quaternius.py` and rescaled to real-world sizes.

The `p_*` models in `models/real/` are CC0 1.0 models from poly.pizza, fetched by `tools/pack_quaternius.py`: the base
cabinet ("Kitchen Cabinet") by Kay Lousberg and the cooker ("Stove") by CreativeTrio.

## Photographs of outdoor materials (textures/)

All CC0 (public domain dedication), resized to 512 px.

- Poly Haven (polyhaven.com): asphalt_02, asphalt_04, brown_mud_dry, gravel_floor_02, snow_02, bark_brown_02
- ambientCG (ambientcg.com): Grass001, WoodSiding009, Bricks075A, Planks012, LeafSet014, LeafSet019

textures/shingles.webp is drawn for this project.

## Photo renderer (vendor/photo/)

The "Render photo" button runs these in the browser, bundled by `tools/build_photo.js`. Their licences are in
`vendor/photo/LICENSES.txt`.

- [three.js](https://github.com/mrdoob/three.js), [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer),
  [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) and [oidn-webgpu](https://github.com/pissang/oidn-webgpu): MIT.
- Denoiser weights from [Intel Open Image Denoise](https://github.com/RenderKit/oidn-weights): Apache 2.0
  (`vendor/photo/weights-LICENSE.txt`).

## Material library photographs (assets/pbr/)

Veneers, plywood, fabrics, leathers and floors (parquet, plank, laminate, tile, slate) from [Poly Haven](https://polyhaven.com), CC0 (public domain,
https://polyhaven.com/license), fetched by `tools/get_library_assets.py`; `assets/pbr/sets.json` names each one.

Granite-effect, marble-effect, onyx-effect, travertine-effect and terrazzo worktop surfaces from
[ambientCG](https://ambientcg.com), CC0. They are computer-made, not photographs of a particular stone, and the
size one copy covers is our estimate.
