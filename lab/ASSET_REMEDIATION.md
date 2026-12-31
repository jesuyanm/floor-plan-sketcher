# Restricted and unrecorded models: what to do

Measured 2026-12-31 from `assets/manifest.json`. Nothing here has been carried out.

## Where things stand
| | Count |
|---|---|
| Model files with no right to pass on (`prohibited`, 3D Warehouse) | 210 entries |
| Model files with no recorded source (`unverified`) | 149 entries |
| Together: furniture / people | 325 / 34, about 228 MB |
| Restricted models Floorplan A still draws | none (the peace lily comes from our own plant code) |

These files are in the public repository and are served by the live site today. `tools/build_dist.js` already
leaves them out of a clean build and marks those library entries as missing; `render-lab` is not published.

## Steps, in order

1. **Publish a clean build** (needs your approval). The live site stops serving the files. In a plan that
   uses one, the piece keeps its place and size but no longer has its detailed model. Test that with a saved
   copy of each plan you care about first.
2. **Remove the files from the repository going forward** (needs your approval). They remain in older
   commits.
3. **Remove them from history** (needs your approval, and is irreversible for anyone holding a clone). Keep a
   private backup of the repository before doing it. GitHub may hold cached copies until asked to clear them.
4. **Fill the gaps**, most-used kinds first, with our own drawings (`lab/ASSET_STANDARD.md`) or CC0 models.
5. **People**: the 34 walk-through figures need replacing with our own or a CC0 set.

If you know where any `unverified` model came from and its terms allow sharing, tell me and it can be recorded
instead of removed. This is not legal advice.

## Replacing one model without breaking saved plans
A saved piece keeps its model name, position and size, so the replacement is made in the app, not in the plan.

1. Draw the piece in `js/redrawn.js` (`DRAW.<style>`) inside the box the old model occupied.
2. Map the library name to that style in `Redrawn.OWN`. Saved pieces then use our drawing, unless the person has
   recoloured a named part of the old model; those keep it until the file is removed.
3. Remake its pictures: `node tools/make_thumbs.js --only=<model id>`.
4. Rebuild the licence list: `node tools/make_manifest.js`, then run the tests.
5. Compare the old and new piece on a plan that uses it, from above and in 3D.
6. Only after that, ask for approval to remove the old file (steps 1 to 3 above).
