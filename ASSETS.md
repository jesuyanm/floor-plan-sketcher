# Asset versions: changing how something looks without changing anyone's design

Applies to furniture, cabinetry, appliances, lighting, flooring, materials, windows, doors,
architectural parts, landscaping and any other asset of ours. The code is in [js/versions.js](js/versions.js).

## The rules

**Before launch**
- An improved or native version reaches saved projects on its own.
- A change to a piece's shape, footprint or contents is only offered (`OFFERED`). The owner takes it or leaves it.
- A choice the owner made (`el.look`, a colour, a material, a glass finish) is always kept.
- Where a newer version cannot carry a customisation (a part taken away), the old version stays.

**From launch** (set `LAUNCHED` and fill `AT_LAUNCH`)
- Newly placed objects use the newest version and note it.
- Objects already placed keep theirs until their owner updates them, one at a time, all of a kind, or the whole project.
- Fixes that do not change the design can still reach everyone.

## What is never done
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
