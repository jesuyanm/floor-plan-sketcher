# Product principles and long-term capabilities

Permanent requirements, with [PERFORMANCE.md](PERFORMANCE.md). They bind every session and every feature. The order of
work is in [ROADMAP.md](ROADMAP.md).

## 1. AI is optional

The core design software never depends on an AI service or subscription. Drawing, customising, visualising,
rendering, measuring, estimating and exporting all work with AI off or unreachable.

- One project format for every way of starting: blank drawing, house templates, rule-based layouts and, later,
  natural-language generation. Whatever made it, it is edited by hand like any other.
- Geometry, spatial calculations, building rules, quantities, costs and rendering are deterministic code, kept apart
  from any AI service.
- AI may interpret a request, suggest alternatives and call the same validated design operations a person's action
  calls. It is never the only source of architectural data or of a calculation.
- AI features are separate modules that can be configured and switched off on their own.

Today: handwriting, shape and symbol recognition, snapping, placement and checking run on the device and are on for
everyone. An external AI service is asked only for a second opinion on an uncertain stroke and to name a photographed
object. It is **off unless the person switches it on**, and the app asks for agreement before it first sends anything.
Any new feature that sends project information outside must go through the same gate (`js/ai.js`), and if what is sent
or who receives it changes, raise `TERMS` there so people are asked again.

### Who gets what

During development every feature is open to everyone: no paywalls, project limits, rendering quotas or locked
features. Only real service limits apply (for example the relay's rate limit).

- Accounts are by invitation; there is no public sign-up. The server holds the roles (`owner`, `tester`), checks the
  account on every request, and only the owner invites and removes people. `js/access.js` chooses defaults from the
  signed-in role; it unlocks nothing.
- Projects are private by default. The owner keeps unrestricted access; public access and AI defaults are set
  separately when the app is launched. Keep features checkable in
  one place so subscription tiers can be added without restructuring, and never enforce a tier in the browser alone.

## 2. Ease of use

The depth of professional software with the feel of sketching a house on paper.

- Handwriting, sketch and symbol recognition and writing a word to place an object are core features. Grow them
  locally: more handwriting styles, synonyms, architectural and furniture words, abbreviations and measurements.
- Short commands where practical: “36-inch door”, “king bed”, “8 by 4 foot island”, “double vanity”, “10-foot
  ceiling”, mapped to configurable native asset families and validated operations.
- Use context: nearby walls, the room, free space, the selection.
- When unsure, show a preview or a few likely readings. Never discard a sketch or change something unasked. Undo,
  correction and a manual way always exist.
- Progressive disclosure: drawing, selecting, building, furnishing and viewing are easy to find; advanced controls
  appear where they apply. No CAD or BIM words needed for ordinary tasks. New features must not crowd the screen.
- Touch, Apple Pencil, mouse and keyboard; searchable tools; accessible controls; the same gestures everywhere.
- **The newcomer test**, repeated regularly: without help, draw a room, add a door and windows, furnish it, change
  its size and materials, and make a render. Record the time and where it stuck. Automated runs do not replace a
  person trying it.

## 3. Refinement comes with every feature (owner's requirement, 2027-01-02)

Usability, intuitiveness, consistency and refinement of what already exists are permanent requirements. The app must be
approachable for someone designing a first home and still powerful enough for experienced designers and developers,
and it must not grow more cluttered as features are added.

- **Improve before adding.** Anything confusing, needlessly difficult, inconsistent, duplicated, unreliable or poorly
  presented is work in its own right. No wholesale redesign and no second copy of a working feature.
- **Keep the screen for drawing.** Controls appear where they apply, advanced ones one step further in, with the same
  word for the same thing everywhere, useful defaults and touch targets big enough for a finger.
- **Keep the warm, approachable identity** while bettering hierarchy, spacing, type, icons and consistency.
- **Audit continually**, on desktop, iPad and phone: toolbars, editing panels, menus, furniture browsing, material
  selection, dimension editing, snapping, alignment, grouping, multi-selection, undo and redo, keyboard shortcuts,
  Apple Pencil, accessibility and discoverability.
- **Test whole journeys** on realistic projects from an empty canvas: plan, furnish, customise, site, Design Assistant
  review, 3D, render, save, share, export.
- **A release is judged on** beginner usability, visual quality, workflow efficiency, saved-project compatibility,
  privacy, reliability and performance. A count of features or of automated tests is not a measure of it.

## 4. Long-term capabilities (phased; finish and settle what exists first)

### House generation
Describe storeys, bedrooms, bathrooms, sizes, layout, style, accessibility, budget, lot, garage, landscaping, pool.
Get several editable starting points weighing space, circulation, clearances, structural sense, daylight, plumbing
organisation, cost and verified constraints. Hard requirements are told apart from preferences; conflicts and
impossibilities are explained, never dropped silently. Nothing generated is called certified or permit-ready.

### Site and place
Address, coordinates, a parcel picked on a map, an imported survey or a drawn boundary. Where reliable and properly
licensed data exists: lot lines, zoning, elevation and terrain, roads, orientation, neighbours and constraints.
Placement, setbacks, height, coverage, easements, drives, garages, accessory buildings, landscaping, pools, grading;
true north, sun position, seasons and shadows. A survey the user provides is always told apart from approximate
public mapping. Selected Canadian municipalities first, Alberta then others such as Manitoba, as separate rule sets.
Every verified rule records jurisdiction, source, edition, effective date, exceptions and status; missing information
and points needing a professional or the municipality are said plainly.

### Sun, daylight and environment
One environment and lighting model, shared by the live 3D view, walkthroughs, browser photo and fallback rendering and
optional Cycles rendering. The sun is computed from the **designed property's** latitude, longitude, true north, date,
time and time zone (with daylight saving), never from where the user is sitting: someone in Edmonton can see a house
in Las Vegas as it is lit there now. Live local time, chosen dates and times, sunrise, sunset and twilight, seasons,
clear, cloudy and overcast skies, optional live weather, and manual artistic overrides; the morning, midday, evening
and night presets stay for anyone who sets no location. A date and time slider, a live toggle and sunrise and sunset
shortcuts. Established, properly licensed solar algorithms; no AI or paid service. Orientation, neighbours, overhangs,
windows and terrain cast what they should. Changing the time updates light and shadow without rebuilding the scene.
Later: animated day studies, seasonal daylight, exposure maps, interior illuminance, window and shading evaluation and
early solar panel placement. Visual simulation is always told apart from validated daylight or energy analysis.

Today: the site plan shows an approximate sun (about a degree, in solar time, no time zone) and a shadow that ignores
roofs, slope and neighbours. 3D and photo rendering use fixed presets.

### Freeform and parametric geometry
Not limited for good to straight walls, circular curves and plans extruded upward. Residential comes first, but
nothing built now may close the door on organic houses, towers, domes, shells, spirals, terminals or stadiums.

- A hybrid model: sketching, intelligent building components, direct 3D editing and parametric definitions together.
- Eventually: lines, arcs, variable curves, splines and freeform paths; push and pull; extrude, loft, sweep, revolve;
  union, subtract, intersect; face, edge and control-point editing; bend, twist, taper; bevel, fillet, offset, shell;
  complex roofs, double curvature, irregular floor plates; repeated facade parts, curtain walls, louvres, columns.
- Direct handling and exact numbers side by side: sketch a shape, pull it into a volume, reshape it, set what matters,
  with no CAD words needed.
- The editable source (curves, profiles, parameters) is kept apart from the triangles drawn from it.
- Plain solids are told apart from building components; a solid can be classed as a wall, roof, floor or facade and
  keeps its material, sizes, quantities and specification.
- Complex shapes take part in 3D, elevations, sections, drawings, quantities and later BIM export, each checked.
- **Before building a freeform system**, compare established geometry kernels and architectures (licence, size,
  robustness, running in a browser and on an iPad). Do not write a kernel from scratch or rewrite the app without
  that comparison and the owner's decision.
- Phases: better curved and irregular elements; simple custom solids, extrusion and direct editing; then surfaces and
  parameters.
- Geometric robustness, performance, old projects, undo and large projects are requirements throughout.

Today: rooms from polygons with circular bulges, straight and curved walls, stacked floors; no solids, roofs or
splines in the model. Elevations and sections read rooms and openings only.

### Quantities and cost
A deterministic estimate from the saved building: by project, floor, room, trade, material and component, covering
foundations to landscaping. Quantities measured from geometry are told apart from allowances. Regional material and
labour rates, installation, overhead, profit, permits, contingency and taxes; land, financing and soft costs kept
separate. Economy to luxury levels, builder price books, supplier quotes and overrides. Updates as the design changes;
low, expected and high where it helps. Prices are never invented or implied to be quotes; each records source, place,
date and unit, and price data is updated on its own. **Needs from the asset library:** true dimensions, materials,
assembly class and quantity data on every native parametric asset.

### Comparison and feasibility
Alternatives compared by cost, areas, room sizes, usable space, quantities, daylight, coverage and compliance points.
Later, families of standard house plans adjusted to different lots, with their construction economics side by side.

## Always

Privacy, security, backward compatibility, honest data handling and offline use where practical.
