# Roadmap

The permanent record of what is built, what is wrong or missing, and what may come next. Update it with each release.
Standing requirements: [PERFORMANCE.md](PERFORMANCE.md) applies to every item; unverified code requirements are always
labelled as such; drawings are planning drawings until a professional verifies them; saved projects stay readable.

Two sessions work on this app. To avoid overwriting each other, each edits only its own track here:
the planning and Design Assistant track (on `main`) is everything down to "Needs a decision"; the rendering and
asset track (on `render-lab`, not published) is the last section.

## Done

- Design Assistant: checks, verified building-code rules with article numbers, printed review.
- Layouts for outlets, lighting, switches, smoke and CO alarms, network and low voltage, accepted card by card.
- Each suggested piece labelled required, likely required (unverified), recommended or optional; essentials only.
- Lighting in straight balanced rows, irregular rooms by their arms, shade from tall pieces, priced alternative.
- Suggested pieces dragged into place before accepting; badly placed existing switches offered a better place.
- Plumbing and mechanical review; mechanical room equipment layout with working space, way out and possible routes.
- Drawing set: architectural, electrical, lighting, plumbing and mechanical, low voltage.
- Performance benchmarks, budgets and a regression test.
- Drawings: overall dimensions, door and window schedules, revision table.
- Code: where the house is (rules are guidance only outside Alberta) and a rules, sources and status view.

## Next, in order

1. Code: read the STANDATA bulletins (the listing site was failing on 2026-12-31), then the plumbing code once readable.
2. Drawings: room-by-room dimensions and fixture schedules.
3. Performance: reuse unchanged floors, load the assistant and 3D on first use, measure edit latency.
4. Lighting: line rows up with windows and counters; symmetry about islands and tables in open rooms.
5. Mechanical: compare arrangements side by side; routes between floors.
6. Drawings: elevations, then sections.

## Site planning and zoning (not started)

Aimed at narrow-lot development and a family of detached house designs 18 to 30 ft wide.

- Phase A, the lot: boundary, dimensions, north arrow, street side; save it with the project as its own layer.
- Phase B, placement: put a house on the lot, front, rear and side distances, lot coverage, easements, building height.
  Verified distance to the property line also unlocks the glazing limit already in the code rules.
- Phase C, the yard: detached garage and accessory buildings, driveway, walks, parking, window wells, landscaping.
- Phase D, ground and sun: existing and proposed grades, sun direction by location.
- Phase E, zoning: Edmonton rules entered only once read from the bylaw, with section numbers and the date.
- Phase F, comparison: several house designs on one lot, side by side.

## Later ideas

Material quantity takeoffs; construction cost estimates; development feasibility; preliminary framing and structural
coordination; reusable house plan templates; design variations; professional file import and export (DXF out, IFC);
accessibility assessment; energy assessment.

## Known issues and limits

- Light levels are estimates, not checked against measurements.
- Mechanical layouts use typical footprints; no capacities, sizing or venting design.
- Stair switch checks look only 3 m from the stair.
- Electrical spacing rules come from a guide, not the 2024 code. Plumbing code, STANDATA and zoning are not checked.
- No real iPad or low-end hardware has been measured.

## Needs a decision or action from the owner

- Electrical code verification needs access to the CSA code (a free account may give read access).
- The site module adds a new kind of drawing to saved projects: confirm before Phase A begins.

## Rendering and asset track (render-lab)

Detail and state: [lab/PROGRESS.md](lab/PROGRESS.md), [lab/RENDERER_V1.md](lab/RENDERER_V1.md). Owner's direction,
2026-12-31, in this order:

1. Keep the branches together: merge `main` into `render-lab` as it moves.
2. Finish the browser still-photo renderer: graphics memory growth, abandoned jobs, scene build off the main thread,
   hardware detection and limits, 50 renders in a row, large houses, colour regression. No new engine.
3. No photorealistic video yet; keep scene, camera, light and material data able to take camera paths and batches.
4. Replace every outside model, licensed ones too, with original ones; keep ids, sizes, placement and saved choices.
5. Parametric, modular furniture families with presets and saved custom assemblies.
6. Dimension and asset standards (nominal, actual, open, clearances); better import that keeps materials.
7. Parametric kitchen cabinetry.
8. Material library: distinct, honestly named surfaces.
9. Every other asset category, starting with what saved designs use.
10. Performance as above. 11. Regression scenes judged by eye as well as by test.

Original designs are informed by many real references and construction practice; no maker's distinctive design,
photograph, texture or geometry is copied. People's own imported models stay apart from the shipped library.
Publishing, deleting source assets and rewriting history each need the owner's approval.

### Later: photo to 3D furniture (not before 2, 5 and 8 are solid)

A person photographs their own furniture, fixture or object, once or from several sides, and gets a usable piece.
- Two routes to compare: recognise it as one of our parametric families and set that family's parts, sizes and
  materials; or reconstruct its shape from the pictures where no family fits.
- They can give true sizes, correct the shape, change materials and colours, simplify it and keep it in a personal
  library for other projects, apart from the shipped library. What is estimated is labelled as estimated.
- The same budgets apply: simplified meshes, compressed textures, levels of detail.
- Privacy and ownership stay with the person. No required paid service or costly cloud at this stage.
- First step when its turn comes: a written study of feasibility and cost for each route (on the device, free
  local tools, optional services), compared before one is chosen.
- Design now for it: a family's configuration and an imported mesh are both "an asset" with real dimensions,
  named material slots and a record of where it came from and which measures are estimates.
