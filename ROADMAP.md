# Roadmap

The permanent record of what is built, what is wrong or missing, and what may come next. Update it with each release.
Standing requirements: [PRODUCT.md](PRODUCT.md) (AI optional, ease of use, long-term capabilities) and
[PERFORMANCE.md](PERFORMANCE.md) apply to every item; unverified code requirements are always
labelled as such; drawings are planning drawings until a professional verifies them; saved projects stay readable.

Two sessions work on this app. To avoid overwriting each other, each edits only its own track here:
the planning and Design Assistant track (on `main`) is everything down to "Needs a decision"; the rendering and
asset track (on `render-lab`, published to `main` as its milestones are ready) is the last section.

## Visual review

PDF reports for the owner are kept locally in `review/` in the main folder, never published: `Visual review.pdf` (master),
`milestones/` (dated) and `Asset catalogue.pdf`. Rebuild with `node tools/review/capture.js "Milestone"` (status, site
and interface pictures) or `node tools/review/build.js "Milestone"` (report only).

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
- Project properties: gas and other fuel appliances, attached garage, suite and climate zone, each may be unknown.
  Each rule says whether its check measures the requirement, covers only part, or is a reminder.
- The assistant works in the background; performance checks flag a 15% slowdown.
- Site plan: any shape of lot, street sides, north and latitude; the house placed from the floors themselves; detached
  garages, drives, yard items, easements, grades and window wells; setbacks, coverage and height compared with the
  owner's own figures; sun and shadow; comparison of designs kept as separate projects; printed sheet.
- Drawings from the model: four exterior elevations, two building sections and interior wall elevations with floor
  levels, ceiling heights, openings and dimensions, as optional sheets. Conceptual.
- Roofs: hip, gable or flat over square-cornered storeys, with slope and eaves; lower wings fall away from the house.
  Shown in 3D (all floors, not from above), elevations, sections and the height check. Planning shape only.
- External AI is off until switched on, asks before the first send, and is separate from the on-device features.
  Server-decided owner, tester and public levels are still to do (PRODUCT.md, "Who gets what").

## Owner's requirements of 2026-12-31 (private development)

Done:
- Invite-only accounts with an owner and testers, checked by the server; no public sign-up; the shared space closed;
  the shared AI for members only. Projects are private and synchronise between a person's devices.
- Sign-in lasts across reloads and restarts (30 days, renewed by use); last project, floor, position, zoom, tool,
  library, 3D view and camera come back.
- Projects: rename, describe, folders, search, sort, duplicate, alternative designs, archive, recently deleted (30
  days), thumbnails, version history (device and account), import and export. Private sharing with view or edit
  permission, checked by the server.

To do, in this order:
1. Continuation: panels and render settings; editing offline is kept and sent later, but a forced-quit has not been
   tried on a real iPad.
2. Projects: tags, richer house plan families.
3. Basements (first version built: four corner levels shared by elevations, sections, site wells and 3D, with
   disagreements listed). Still to do: levels at more points than the corners, including the site plan's spot levels;
   retaining walls and exterior stairwells as real objects; sloping street and neighbour ground;
   walking on slopes in 3D; a switch to hide below-ground parts of elevations.
4. Workspaces (built: full, side by side, stacked and floating 3D beside the plan, live updates, kept per device).
   Still to do: full-screen 2D with a hidden 3D kept warm, render size independent of the window, incremental
   rebuilding of only what changed, and real-iPad measurement of rebuild time on a large house.
5. Sign-in later: Google, more passkey convenience. Then roofs, daylight studies from the shared sun model (built into live 3D, the classic photo and site shadows), Edmonton zoning, drawings, freeform
   foundations, takeoff and estimating, as below.

Hosting (owner's decision, 2026-12-31): stays as it is (GitHub Pages and the existing free Worker). The app's files
are public; accounts and projects are protected by the server. Making the whole app invite-only stays a future option,
only after discussing it with the owner.

## Usability audit (ongoing, PRODUCT.md section 3)

Runs alongside everything below. Each round: walk a whole journey from an empty canvas on desktop, iPad and phone,
write down where it stuck or looked inconsistent, fix the worst first and check saved projects still open.

## Next, in order (planning track backlog, reconciled 2027-01-02)

Standing authority from the owner (2027-01-02): work down this list and publish each stable milestone without waiting
to be asked. Faults found in daily use go above new features. The rendering track keeps its own list below.

1. **Journey audit** (PRODUCT.md 3): empty canvas to export on desktop, iPad and phone; fix what stalls or misleads.
2. **Electrical, the owner's brief:** done 2027-01-02: easier reach; switch type and what it works chosen on the plan;
   awkward test plans; each finding says its article, edition and standing; a room with no wall for a switch is told what
   else can serve. Electrical code clauses stay unverified until the code text can be read.
3. **Terrain phase 3:** porches, balconies and outdoor steps between two levels are done. Still: driveways and ramps that
   meet the garage floor (needs a floor level per room). Then neighbours, streets, sidewalks and alleys as editable pieces.
4. **Roofs:** angled walls on dented outlines, material, per-wing choices (shed roofs, gable direction, colour and angled outlines without dents are done).
5. **Drawings:** done: room sizes and schedules, fixture legends and schedules, section cuts at markers, DXF out. Dimension chains to openings on outside walls (2027-01-02). Next: chains on set-back walls.
6. **Quantities and cost:** the materials list covers this floor or the whole house, with drywall, roofing, siding,
   eaves and foundation length. Still to do: measured versus allowance marking, owner-entered prices only.
7. **Code:** STANDATA bulletins and the plumbing code once readable; electrical code once the owner can give access.
8. **Lighting layout:** rows lined up with windows and counters; symmetry about islands and tables in open rooms.
9. **Mechanical:** arrangements side by side; routes between floors.
10. **Continuation and workspaces:** as listed above under the 2026-12-31 requirements.

Blocked, worked around: electrical code text (no access); real iPad, Pencil and low-end hardware (none here).

## Site planning and zoning (first version built)

Aimed at narrow-lot development and detached house designs 18 to 30 ft wide, but not limited to rectangular lots or
to any one city.

- Still to do: zoning figures entered only from a bylaw actually read, with section and date, as named rule sets per
  city; contour lines and drainage between spot levels; roof shape in the height and shadow; parking counts; fire
  separation between buildings; neighbouring buildings; a survey or DXF import for the boundary.

## Site and terrain (owner's requirements of 2027-01-01)

Built: heights at the four corners and extra points along each side; walkout levels; foundation shown above ground;
basement windows, window wells and outside stairwells; retaining wall and raised terrace; yard pieces and ground
surfaces laid on the slope in 3D; surfaces for grass, turf, gravel, concrete, asphalt, paving, mulch and soil; fences,
gates, hedges, trees, shrubs and beds; a note where one side of the house dips; walking on the sloped yard; the site
plan (any lot shape, setbacks, coverage, driveways, easements).

To do, roughly in this order:
1. Retaining walls: choice of material and cap, stepped runs. Materials from the shared asset library (rendering track).
2. Exterior stairs, ramps with a real rise, porches and balconies as pieces that follow the floor level.
3. (First phase built, see TERRAIN.md.) One terrain for the whole lot: points anywhere (not only along the house), flat terraces, driveways meeting the
   garage floor. This replaces the four-corner model underneath, keeping old plans reading the same. Design first.
4. Terrain in elevations, sections and the site plan from that same model, and photo rendering checked against it.
5. Drainage: fall arrows and low places over the lot. Always labelled a first look, never a drainage design.
6. Neighbouring buildings, streets, sidewalks and alleys that can be edited; large and irregular sites.

## Later, in phases (described in PRODUCT.md)

1. Ease of use: newcomer test, short typed or written commands, wider vocabulary and measurements.
2. Quantity takeoff from the model, then estimating with price books.
3. House templates and rule-based layout generation; comparison and feasibility; plan families.
4. Site data: address and map, survey import, terrain, jurisdiction rule sets.
5. One sun and environment model shared by the site plan and every renderer; then daylight studies.
6. Optional natural-language generation on top of the same validated operations.
7. Freeform geometry, starting with a comparison of geometry kernels (PRODUCT.md).

Also: preliminary framing and structural coordination, roof, foundation and wall assemblies, design variations,
professional import and export (DXF out, IFC), accessibility and energy assessment.

## Known issues and limits

- Light levels are estimates, not checked against measurements.
- Mechanical layouts use typical footprints; no capacities, sizing or venting design.
- Stair switch checks look only 3 m from the stair.
- Electrical spacing rules come from a guide, not the 2024 code. Plumbing code, STANDATA and zoning are not checked.
- No real iPad or low-end hardware has been measured.

## Needs a decision or action from the owner

- Electrical code verification needs access to the CSA code (a free account may give read access).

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
8. Material library: distinct, honestly named surfaces (scope below).
9. Every other asset category, starting with what saved designs use.
10. Performance as above. 11. Regression scenes judged by eye as well as by test.

Original designs are informed by many real references and construction practice; no maker's distinctive design,
photograph, texture or geometry is copied. People's own imported models stay apart from the shipped library.
Publishing, deleting source assets and rewriting history each need the owner's approval.

### Backlog for this track, in order (reconciled 2027-01-02)

Published to the live site as each piece is finished; the branch is no longer private. Split agreed with the Design
Assistant session: this track has the asset and material libraries, cabinetry and furniture families, shared sizes,
renderers and 3D pieces, stairs as objects, library browsing and the furniture parts of the editing panel.

1. Done: the first eye-level 3D view in an empty room looks across from a corner. The report of the phone sheet
   covering a new piece did not reproduce in Chromium; check it on a real phone.
2. Kitchen: corner cabinet toe and inside; glass fronts using the glass kinds; appliance garage opening kinds. Done:
   corner countertop edge, crown and ceiling fill (already there), every ready-made room checked for cabinets inside
   each other (test). Dropped: cooktop cut-outs, which the cooktop hides.
3. Wardrobes and walk-ins (corner unit and standard widths done): materials and corner sizes; then the same cabinets for mudroom, laundry and
   vanities.
4. Sizes and clearances for the other families (bookcases, fridges, wall units first: asked for by the assistant).
5. Done: glass colour, frosting and surface chosen separately, with the named kinds as presets.
6. Library browsing. Done: search by words and everyday names, recently used, 3D pictures by default. Left:
   favourites, larger preview, filters.
7. Original pieces in place of the downloaded ones whose licence was never confirmed (`furn-rm`). Done 2027-01-02:
   mirrors, counter and shelf pieces, small tables, towel rails, wall taps, computers; weaker bathroom models no
   longer offered. Left: dining chairs, lights, vanities and basins, some living pieces. Check `js/redrawn.js` and
   `js/plants.js` before counting: many downloads are already redrawn. No model file has been deleted.
8. Photo renderer: large houses and colour regression. Rechecked 2027-01-02 on the laptop's RTX: ten in a row with
   cancels and a lost device, graphics memory flat near 330 MB; Intel and iPad still unmeasured.

Waiting on the owner or on hardware: a real iPad test; floor plans B to G for their audit.

### Asset development, in priority order (owner's brief of 2027-01-01)

For houses about 18 to 30 ft wide (Floorplans A to G). Families with choices, not hundreds of near-copies. Standards
and the review checklist: [ASSETS.md](ASSETS.md). Every size gets door, drawer and use clearances, shared with the
Design Assistant (keyed by library name and style).

**The asset catalogue is the quality backlog** (owner's review, 2027-01-01). For each family: accurate geometry; real
outside size and usable inside size; closed and open size; mattress size apart from bed frame size; footprint apart
from the room needed to use it; realistic construction; only the options that make sense for that piece. Priority:
cabinetry, fitted wardrobes, modular sofas, extending dining tables, storage beds, window seats, architectural
built-ins, basement kitchenettes. Replace downloaded models with original ones, including plants, decor and people;
plants as families (leaf shape, size, growth, pot, finish). Keep saved projects and search names.

**Visual reports**: at a milestone, a short PDF of what changed, what improved and what still needs attention, with
representative configurations of each family, construction close-ups, real photo renders and furnished rooms. The
full catalogue is a reference, rebuilt only when much has changed.

Audit so far: 93 furniture pieces in Floorplan A, 8 still downloaded models (clothes rail, bar stool, barrel chair:
original versions offered; peace lily: none yet). About 460 of 1,590 furniture names include a colour or material.
Only 7 items have no 3D picture, all drawing marks. Floorplans B to G are not on this computer, so they are not
audited.

1. **Kitchen** (done 2027-01-01: door styles and fit, toe styles, end panels, fillers, appliance garage, pull-out and
   integrated-fridge tall units, peninsula, countertop material, edge and overhang, backsplash, inside fittings,
   standard widths, one listing per cabinet). Next: toe, ends and inserts on corner cabinets, countertop choices on
   the older drawn cabinets, glass fronts using the glass kinds, usable sizes and clearances, basement kitchenette.

   Asked for on 2027-01-02, before wardrobes: one countertop across adjoining cabinets (checked for every material and
   edge), automatic alignment, real corner joins, appliance and sink cut-outs, adjustable island overhangs, crown and
   ceiling fillers, under-cabinet lighting built into the cabinet, appliance garage opening kinds, and saving your own
   kitchen arrangements to use again. Then test compact, standard and large kitchens, narrow houses and a basement
   kitchenette, with better countertop grain, cabinet materials, joints and light, keeping Floorplan A's colours.
   Done on 2027-01-02: one countertop and backsplash across a run including the corner, sink holes in islands,
   under-cabinet light, saving your own arrangements (included in backups), inside sizes and clearances for cabinets,
   wardrobes, beds and sofas, and doors on closet units. Still to do: corner cabinet toe, edge and inside, cooktop
   cut-outs, appliance garage opening kinds, glass fronts using the glass kinds, more basement kitchenette sets (one is in), crown and
   ceiling fillers, and the compact, standard and large kitchen tests. Saved sets do not sync between devices yet.

2. **Wardrobes and walk-ins**: hanging, drawers, shelves, shoes, corners, doors, lighting.
3. **Mudroom and laundry**: lockers, bench, shoe and coat storage, hampers, folding, drying, ironing.
4. **Bathroom**: vanities, medicine cabinets, showers, niches, compact fixtures.
5. **Sofas and living**: modular seats, arms, chaise, corner, ottoman, legs, fabric; compact widths for narrow rooms.
6. **Dining**: extending and pedestal tables, benches, banquettes, stools.
7. **Bedroom**: storage and upholstered beds, narrow nightstands, dressers.
8. **Architecture**: lattice and fluted panels, wall panelling, mouldings, window seats, shelving, fireplaces.
9. **Basement suite, office, media, recreation.** 10. **Outdoor and garage.**

Library browsing, alongside: rotatable 3D preview, resizable window, filters (kind, style, size, function),
favourites and recent, saved custom assemblies, and families marked apart from single pieces and room sets.

### Materials and environments (owner's scope, added 2026-12-31)

For affordable and luxury homes, commercial and hospitality work. Quality and real variation count, not the number
of entries. It runs beside item 2 (renderer reliability) and does not replace items 4 to 7.

M1. Audit the library category by category: gaps, wrong names, shared pictures, wrong scales, repetition, and
    differences between live 3D, the photo renderer, the classic renderer and Cycles. Done before adding.
M2. One way of laying surfaces in units, on floors and walls: patterns, unit sizes, joint width, colour and depth,
    orientation, and several material zones in a room or wall. Floors started (`js/flooring.js`).
M3. Physical properties kept apart from the picture: colour or stain, finish, roughness, reflectivity,
    transparency, scale. People can save their own presets. Imitations are named as imitations.
M4. Missing families, each original (procedural) or a licensed photograph with its source recorded: flooring,
    tile, stone, wall and ceiling finishes, cabinetry and worktops, metals, glass, plastics, leather, fabrics,
    roofing, siding, masonry, paving, decking, landscaping.
M5. Environments: backdrops, panoramas a person uploads, transparent export, seasons, weather and times of day,
    with background, light, shadows and reflections agreeing. A backdrop is labelled as decoration, never as a
    modelled neighbour or site. Sun position, location and terrain come from the Design Assistant session
    (`js/sun.js`); nothing of its work is duplicated.
M6. Budgets: pictures fetched only when used, compressed, sized to need, held in bounded caches; startup and
    editing do not grow with the library.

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
