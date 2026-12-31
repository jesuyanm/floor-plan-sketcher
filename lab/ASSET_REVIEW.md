# Asset review

Run 2026-12-31: `node lab/asset_review.js` pictured 2,231 rows (325 of them restricted downloads, listed without
pictures) with no page errors. Sheets, `assets.csv` and `summary.md` are written to `lab/out/review/` (not in git).
`--clean 1` also withholds pictures of anything drawn from a model without verified rights, for sharing.

## How each item is judged
The sheets show every item under the same neutral light with its size and triangle count. A machine flags: built
size differing from the plan size by over 10 cm, over 45,000 triangles, no 3D, a single flat surface, and
downloaded models. Realism, naming and thumbnail accuracy are judged by eye. See `ASSET_STANDARD.md`.

## Found and fixed
| Finding | Fix |
|---|---|
| Library pictures still showed downloaded models that our own drawings had replaced | 38 pictures remade; the plan shows our drawing too |
| Double, queen and king beds were narrower or shorter than their mattress sizes allow | New beds use 54x74, 60x79 and 77x80 in frames; saved beds keep their size |
| Oval dining table was rectangular | Elliptical top on two pedestals |
| Detailed chair was a box | Tapered legs, stretchers, curved back |
| U-shaped under-counter units had no doors | Drawers over doors on all three runs |
| Six showers were identical | Each takes the shape its plan symbol shows |
| Pedestal basins stood on a stick; slipper bath ended in a flat step | Shaped pedestal; swept end |

## Seen and not yet fixed
- Basic single, twin XL, double, queen and king beds are plainer than their variants.
- "Island light, long linen shade" reads as a solid box with a brass top.
- Flush ceiling lights look like flat discs when pictured from above.
- Sofa fabric shimmers (moiré) at thumbnail size.
- "White pedestal table" top is blown out to white; the square toilet of our own drawing looks odd.
- Size flags still to check one by one: curtains 61, dining sets 27 (mostly pulled-out chairs), backsplashes 22,
  electrical 16.

## Not yet inspected by eye
On the counter, decor and people. Their pictures are mostly downloads whose rights are prohibited or unrecorded.
