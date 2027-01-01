# Roadmap

The permanent record of what is built, what is wrong or missing, and what may come next. Update it with each release.
Standing requirements: [PRODUCT.md](PRODUCT.md) (AI optional, ease of use, long-term capabilities) and
[PERFORMANCE.md](PERFORMANCE.md) apply to every item; unverified code requirements are always
labelled as such; drawings are planning drawings until a professional verifies them; saved projects stay readable.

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

## Next, in order

0. Roofs: angled walls, shed roofs, a chosen direction for gables, roof colour and material, per-wing choices.

1. Code: read the STANDATA bulletins (the listing site was failing on 2026-12-31), then the plumbing code once readable.
2. Drawings: room-by-room dimensions and fixture schedules; choose where sections are cut.
3. Performance: reuse unchanged floors, load the assistant and 3D on first use, measure edit latency.
4. Lighting: line rows up with windows and counters; symmetry about islands and tables in open rooms.
5. Mechanical: compare arrangements side by side; routes between floors.

## Site planning and zoning (first version built)

Aimed at narrow-lot development and detached house designs 18 to 30 ft wide, but not limited to rectangular lots or
to any one city.

- Still to do: zoning figures entered only from a bylaw actually read, with section and date, as named rule sets per
  city; contour lines and drainage between spot levels; roof shape in the height and shadow; parking counts; fire
  separation between buildings; neighbouring buildings; a survey or DXF import for the boundary.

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
