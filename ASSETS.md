# Asset standards: names, construction, customisation and versions

Applies to furniture, cabinetry, appliances, lighting, flooring, materials, windows, doors,
architectural parts, landscaping and any other asset of ours. The code is in [js/versions.js](js/versions.js).

## Names
- Name a thing for its design, form and construction, not for a colour or material that can be changed:
  "Geometric lattice partition", not "Carved lattice screen, oak"; "Shaker base cabinet".
- Use the trade's words. Keep construction material, wood species, stain, paint colour, surface finish and
  imitation material apart: "oak" is a species, "walnut stain" is a stain, "wood-look tile" is an imitation.
- A rename keeps the internal id, and the old name goes on working in search, handwriting, typed commands and
  saved plans.
- One family per design, with sizes and finishes as choices and useful presets that search still finds. Designs that
  really differ stay apart.

## Customisation
- Where it applies: size, construction, configuration, each component, material, colour, finish, texture, hardware
  and accessories, chosen independently.
- Sensible presets first; finer controls kept out of the way.

## Construction and installation
Draw a thing as it is made, held up and fitted, not only its outline:
- Lighting: ceiling plate, rod, chain or cord, sockets, wall backplate. A fitting never passes through the ceiling.
- Curtains: rod or track, brackets, rings, folds, hem.
- Cabinets: toe kick, fillers, end panels, hinges, handles, real panel thickness, gaps round doors and drawers.
- Upholstery: seams, cushions that sit on something, legs that join the frame.
- Plumbing: rim, drain, mounting collar, tap and hardware.
- Doors and windows: jambs, frame, threshold, handles, hinges, tracks.
- Appliances: door gaps, handles, controls, vents. Stairs: newels, baluster and handrail joints.

Model what is seen or used. No hidden screws or mechanisms. Slim and proportionate, with small bevels.

## Review checklist, before a family is called finished
Judged by looking at it, as well as by test:
1. Name, category, tags and search words are right.
2. Sizes are ones that can be bought or built; door, drawer and seat clearances are recorded.
3. Nothing floats, intersects or lacks a support, at the smallest, usual and largest size.
4. Materials can be chosen part by part and show correctly in plan, live 3D and rendered photo.
5. Thumbnail and plan symbol show the same object.
6. Drawn within the piece and plan limits in [PERFORMANCE.md](PERFORMANCE.md).
7. Original work: no maker's distinctive design, photograph, texture or model copied.

## Versions: changing how something looks without changing anyone's design

## The rules

**Before launch**
- An improved or native version reaches saved projects on its own.
- A substantial change to shape, footprint, function, contents or chosen configuration is only offered (`OFFERED`),
  with a comparison. The owner takes it or leaves it. A fix that only restores what was meant (a lamp no longer
  through the ceiling) reaches everyone.
- A choice the owner made (`el.look`, a colour, a material, a glass finish) is always kept.
- Where a newer version cannot carry a customisation (a part taken away), the old version stays.

**From launch** (set `LAUNCHED` and fill `AT_LAUNCH`)
- Newly placed objects use the newest version and note it.
- Objects already placed keep theirs until their owner updates them, one at a time, all of a kind, or the whole project.
- Fixes that do not change the design can still reach everyone.

## What is never done
- An older version is never a reason to keep handing out a file we may not share. It is replaced by an original
  with a safe move across. Git history is rewritten only with the owner's approval.
- Saved data is not rewritten to move a project to a new look. The look is chosen when the plan is drawn.
- Object ids, position, size, rotation and choices are not touched.
- Older versions are not deleted while a project can use them. One shared copy serves every piece.

## Adding a new look
1. Draw it inside the space the old one took, with the same part ids for colours.
2. In `js/redrawn.js`, list the model in `OWN`. A second drawing of ours makes the value a list, oldest first.
3. In `js/versions.js`, add it to `CHANGES`, raise `REVISION`, and add it to `OFFERED` if the shape or contents changed.
4. Add tests, remake its library pictures (`node tools/make_thumbs.js --only=...`) unless it is only offered,
   and run `node tools/make_manifest.js`.
5. Open a saved plan holding it: the notice appears, both looks draw, and Undo works.

## Recovery
- A copy of the project is kept (Options, Backups) before it is first opened with changed looks.
- Options, Furniture updates switches between looks at any time. The selection panel's **Look** does it for one piece.

## Not covered yet
- Floor, wall and material textures have no versions: a change to one reaches every project. Do not change the
  look of an existing texture until this is built; add a new one beside it.
- The before and after pictures are drawn live from the two versions; there is no written history per asset
  beyond the note in `CHANGES`.
