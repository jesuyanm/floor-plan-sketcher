# Terrain architecture

One model of the ground, read by everything that shows or walks on it. Heights are metres above or below the usual
ground level (0), at places in plan coordinates.

## What is stored (in the plan, never computed results)

| Data | Where | Meaning |
|---|---|---|
| `lot.grades`, `lot.datum` | site plan, lot coordinates | **The property's** spot levels, existing (`was`) and proposed (`to`), and the survey height of level 0. Moving the house never moves them |
| `grade` | plan | Heights at the four corners of the house, and points along its sides: the ground **against the house**, where set on the house. Unset, it is read from the property |
| `levelpoint` | ground floor piece | A spot height anywhere on the lot (`level`) |
| `terrace` | ground floor piece | A rectangle held flat at `level` |
| `retainwall` | ground floor piece | A break: the ground may stand at a different height on each side |
| door `stairwell`, window `well` | on the opening | Holes dug beside the house |

When the house is set elsewhere on the lot, height points, level areas and retaining walls are carried the other way
on the drawing, so they stay where they are on the land. A piece can be tied to the house instead (`tied: 'house'`).

Terrain pieces are ordinary library pieces on the drawing, so selecting, moving, undo, saving, sync, sharing and
merging need nothing new, and an older version of the app keeps them (it drops element types it does not know, but
keeps pieces of unknown style).

## The model (`js/terrain.js`)

`Terrain.make(floors, grade, usual, lot)` returns nothing unless the property has a level other than 0 or there is a
ground height point or a level area: other plans are drawn exactly as before.

The property's levels are joined by a smooth surface (a thin plate spline, never above or below the levels given).
What the house and its pieces change is solved on top of that surface, so both kinds of data stay separate. Otherwise it returns a height field on a square grid over the house and everything
placed, with `at(point)`, `lowest`, `highest` and the grid itself.

- Against the house the heights are those of `grade`. Points and level areas hold their own heights.
- The edge of the model lies at the usual level (0), where the surrounding streets and lots are drawn. Ground below
  it is shown by opening the flat surroundings over one rectangle; beyond what is placed, the ground returns to 0.
- Everywhere else each place settles to the average of its neighbours, which gives smooth slopes that never rise
  above or fall below what was given.
- A retaining wall stops that averaging across its line, which makes a step. Several walls make terraces.

## Who reads it

| Reader | State |
|---|---|
| Live 3D, photo renderer (same scene) | Yes: the lawn surface, yard pieces, ground surfaces, retaining wall feet |
| Walkthrough | Yes |
| Elevations and sections | Yes: the ground line, porches and balconies, and the foundation above ground |
| Site plan | Existing (dashed) and proposed contours, fall arrows, rough cut and fill |
| Floor plan | Level lines, when switched on under Ground levels (3D shows them too) |
| Porches and balconies (`porch.js`) | Built to their floor: posts reach the ground under each one, steps come down from the front, guards where the drop is over 600 mm. The door behind a porch gets no steps of its own |
| Window and door checks, wells, stairwells | Use `grade` against the house, which the model keeps |
| Driveway and path panel | Fall over the length, steepest part, whether it runs to the house (`Terrain.fall`) |
| Drainage | Site plan arrows follow the proposed ground; red where it falls toward the house |

## Phases

1. **Done:** the model, ground height points, level areas, steps at retaining walls, the readers above.
2. Draw contours and the level of each point on the floor plan; drainage arrows and low places; checks that a
   retaining wall is as high as the step it holds.
3. Driveways and ramps with a stated fall, meeting the garage floor; exterior stairs between two levels; porches and
   balconies (floors at their own level, standing on or above this ground). Porches and balconies are done; drives
   meeting the garage floor and free-standing stairs between two levels are still to come.
4. Neighbouring buildings, streets, sidewalks and alleys as editable pieces standing on the same ground.
5. Large sites: finer cells only where something is, and terrain built in the assistant's worker.

## Limits

- A planning picture from the heights given, not a survey, grading plan or drainage design.
- Cells are at least 0.35 m; very large lots use larger ones.
- Each project keeps its own property. Comparing house designs uses this project's property; there is no shared
  property file yet.
- Cut and fill leave out the house excavation, topsoil, slab bases and swell.
- Garages and other items drawn only on the site plan are not yet shown in 3D.
- The surroundings (street, neighbours, paths) are flat at the usual level: hidden where ground rises, and cleared
  from the rectangle where it falls.
