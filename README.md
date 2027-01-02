# Floor Plan Sketcher

Sketch a top-view floor plan by hand; rough strokes become clean walls, rooms, doors and furniture.

## Floors

The **Floors** menu adds floors above, or a basement below. Each floor has its own drawing, ceiling height, structure thickness and elevation (automatic from the floors under it, or typed). The floor below shows faintly on the plan. In 3D, show this floor, up to this floor or all floors; staircases climb to the floor above and cut an opening in it. A room's floor covering has its own thickness, and so does a countertop.

## Ceilings

Select a room to choose its ceiling: flat, tray, coffered, diamond coffers, beams, panelled, boards, ceiling rose, gable (four-walled rooms) or none, with its colour, the colour of beams and mouldings, pattern spacing and depth or gable rise. **Double height** runs the room up through the floor above, with a rail where that floor has no wall. Stairs and the library's floor openings cut through floors and ceilings. In 3D, **Ceiling** shows it from inside only, always, or not at all.

## Open-plan areas

Split an open room into named areas with no walls. Select the room and press **Add open-plan area inside** (or draw a room and tick **Open-plan area (no walls)**). Name it, drag it or type its width and depth, and the plan shows its size and floor area. Each area can have its own floor, its own ceiling, and a transition strip (brass, oak, black metal or marble) where its floor meets the next.

## Trim, cabinets, shelves and doors

Select a room to choose its **baseboard**, **crown moulding**, **wall trim** (picture-frame panels, wainscoting, chair rail, picture rail, board and batten, shiplap or none) and trim colour. Select a cabinet to choose its moulding (no crown, crown with light rail and plinth, or crown up to the ceiling) and brass or black hardware. Bookcases and open shelves come styled with books, art, vases and plants; untick **Books and art on the shelves** to empty them. Doors are shaker by default, with one, two or five panels, half glass, full glass or plain flat.

## Design Assistant

**Design** in the top bar plans lighting, switches, outlets and smoke and carbon monoxide alarms for a room, a floor or the whole house.

- **Check my house** lists what needs sorting out in what is drawn. **Design my house** suggests a layout, drawn on the plan before anything changes.
- **Suggestions** are accepted one at a time, by room, by system or all together. Each acceptance is one step to undo. Changes to the building and locked items are approved one at a time.
- **Compare** puts your plan beside Economical, Balanced and Premium: fittings, rooms lit, likely problems, energy and cost allowances. Alarms are the same at every level.
- **Space** shows where the floor area goes and offers better furniture positions, storage and inside-wall moves. Furniture and building changes are approved one at a time.
- **Lighting controls** are standard switches unless you choose otherwise. Dimmers, smart switches and sensors are optional upgrades, never code requirements.
- **See in 3D** shows the suggestions before they are accepted. **Download schedule** (under Compare) lists every fitting by room for pricing.
- **Review** lists every finding, including what was not assessed, and prints as a report (or saves as a PDF). **Light levels** colours the plan by estimated light.

Building rules for stairs, bedroom exits, ceiling heights, halls, doors, alarms, required lights and ventilation were checked against the National Building Code, 2023 Alberta Edition (second printing), and each finding names its article. Electrical distances have not been verified, and STANDATA bulletins, the plumbing code and city bylaws are not covered. It is a planning aid, not a code review or a permit approval, and finding nothing does not mean a house complies. Light levels are estimates and costs are placeholders. It does no circuit or load sizing, and networking, plumbing and mechanical are not built.

## Run it

Open `index.html` in a browser. There is nothing to install or build.

## What to draw

Draw each shape in one stroke.

| You draw | You get |
| --- | --- |
| A line | Wall |
| A bent line | Joined walls |
| A large box or L-shaped outline | Room, with sizes and area |
| A line along a wall | Asks: window, swing door, sliding door or open doorway |
| A quarter curve starting or ending on a wall | Door swing |
| A small circle or tiny square | Column |
| A mid-sized box | Asks, suggesting what suits the room it is in and its size |
| Zig-zags | Asks: stairs or sketch |

After a correction, **Not that** lets you pick a different reading and **Name it** adds a label.
Answer the same question the same way twice and it stops asking for similar strokes.

Name a room `Bathroom`, `Kitchen`, `Bedroom`, `Living room`, `Dining` or `Office` and the
suggestions inside it follow: toilet, sink, bathtub and shower in a bathroom, and so on.

## DeepSeek suggestions (optional)

Open **Options > AI**, paste your key under **DeepSeek API key** and press **Save key**.
Never put the key in a file in this project: the repository is public.
When the app is unsure, it sends a picture of the area around your stroke (with labels) to
DeepSeek and marks the answer it suggests. The key is stored in that browser only.

Labelling a shape `bed`, `sofa`, `table`, `desk`, `toilet`, `sink`, `bath`, `stairs`, `door`,
`window`, `column`, `wall`, `shower`, `wardrobe`, `counter`, `stove`, `fridge`, `lift`, `opening`,
`sliding door` or `room` changes what it is. Any other text is only a name. A full-size room keeps being a room.

## Ink, layers and tracing

- **Ink** (`P`): pen, pencil, marker and highlighter. Ink is never auto-corrected. The pen keeps one width
  unless you tick **Pressure changes pen width**. After a stylus is used, fingers only move the page.
- **Layers**: add trace layers, fade, hide, lock and reorder them. Drawing goes on the selected layer.
- **Import picture, PDF or DXF**: adds a layer underneath (see Import below). **Set scale of import**: drag along a
  known length and type it. Imported files stay in your browser, and imported pictures are never sent to DeepSeek.

## Finding things

- **Top bar:** your project, undo and redo, 3D view, layers, floors (levels and ceiling heights) and Options.
- **Options** has four tabs: View (what shows on the plan), Drawing (auto-correct, snapping, doors), Files (export, import, lists, backups) and AI.
- **Item panel:** tap a section to open or close it. It remembers.
- **Library:** pick a kind from the column on the left, or search.

## Library

Models that imported badly or were so detailed that they slowed the 3D view are no longer listed; plans that already hold one still open. A **Gable window wall, black frame** fills an end wall with glass up into a gable ceiling.

**Library** (`B`) has about 440 items: doors, windows, furniture for each room, window seats and
built-ins, kitchen, bathroom, heating, lighting, electrical, stairs, indoor plants, trees and garden,
outdoor furniture and play equipment, pools, decks and ground surfaces, gym, vehicles, shop fittings
and plan symbols. Choose a group or search, then tap the drawing. Things you used lately are listed
first. You can also print a word such as `door` where you want it.

**Ready-made rooms** (bedrooms, bathrooms, kitchens, living, dining, office, laundry, closet, mudroom,
garages) arrive with walls, doors, windows and furniture. **Ready-made yards** (deck, patio, pool area,
garden, play yard) arrive on their own surface. Both land selected, so one drag moves everything. After
that, each piece changes on its own.

Decks, paving, lawns, driveways and rugs are drawn underneath everything else. An eraser passing over
their middle leaves them alone; touch an edge to erase one.

## Stairs

**Library > Stairs and structure** has straight, landing, L, winder, U, U winder, three-flight, split T,
curved and spiral stairs, plus floating, centre-beam and boxed-in versions. The walking run is 39 inches
wide to start with. Select a staircase to set that width and the length of each run on its own (a long
first run and a short second one make a shallow L), the number of steps, which sides have railings, the railing style (spindles, glass, cables, half wall or
handrail), what is underneath, risers, nosing and the direction of climb. **Height** is how far it climbs;
empty means the wall height. **Pieces** removes or recolours the treads, risers, side boards, handrail,
railing infill and posts.
You can also set the height it climbs, the riser height and the tread depth, and lay a runner carpet.

A new staircase has 7" risers and 11" treads and a 39" width. Drag its knobs and it takes exactly that size;
typing a tread depth fits it to that again. The limits are those of the National Building Code, Alberta Edition, for stairs inside
a home (Edmonton): risers 125 to 200 mm, treads 255 to 355 mm, width 860 mm or more, 3.7 m at most in one flight, and
winders of 30 to 45 degrees turning no more than 90 degrees a set. The panel says when a choice breaks one, and
a yellow mark shows on the stairs on the plan. Headroom
(1.95 m) is checked only under a floor extension (below). When a straight or L-shaped stair is bigger than its room, the panel
offers a reshaped L or winder stairs that fit with the same treads.

**Building floor over a stairwell.** Select the stairs and press **Build floor over these stairs**. It goes on
the floor above (added if there is none), carried as far up the stairs as keeps 1.95 m of headroom, measured
straight up from the sloped line over the nosings (so it can stop part way along a step, and may be an L). You can also place
**Floor extension over stairs** yourself from Library > Stairs and structure and stretch it. The warnings say when the stairs below have less than 1.95 m of headroom
under it. Confirm the final design with your municipality's inspector.

**The Stairs panel.** Every measurement is in one list you can type into, with the Alberta limit beside it and
anything outside it in red. Each side is set on its own: railing, wall with a handrail, wall only, or open. Railing
styles are iron bars, wood spindles, glass, cables, tall wood slats, a half wall, or posts with no bars. Walls sit
just outside the width of the steps.

The button opens **Floor over these stairs**. Choose the best shape for the money, the most floor possible, the
largest rectangle or square-cornered shape, a width and depth, a number of square feet, a shape you draw on the
floor above, the most storage, or the smallest opening, and say what it is for (hallway, wardrobe, linen and
laundry have minimum sizes). It says what fits with the stairs as they are and will not build more than that.
**Find stairs that manage it** looks for other stairs that do. Clicking the built floor shows its area, the
opening left, the headroom under it and lets you change its shape.

**Better layouts.** In the Stairs panel, **Find better layouts** tries other shapes against the walls, doors,
furniture, landings, other stairs and the floor above, and shows only those that are really better than what you
have, or says yours is already the best; **Show all alternatives** lists the rest and why. You lock what must not
change, how far the bottom step may move (12 in unless you change it) and the tread and riser you prefer.
**Preview on the plan** shows the change on both floors and in 3D before **Apply**. It works from the drawing
alone: joists, beams, ducts and structure are not checked, and it is not a permit approval.

**Up or down** at the top of the panel says which floor the stairs go to; **Swap the bottom and top ends** turns
the climb round. **Side section** draws the stairs from the side with the headroom. **Storage ideas** measures the
space under them and offers raised storage decks over the part of the opening that cannot be floored.
**Optimize all stacked stairs** treats stairs on following floors together. **Colour on the plan** tints headroom,
floor, storage or walkway. Floor built with the button follows the stairs when they or the heights change, unless
you have reshaped it.

**Options > Floor plan check** adds up gross, inside, stair, hall, usable and storage areas, and compares the plan
with a set of design preferences (starter home, townhouse, apartment, luxury or your own). These are preferences,
not code, and rooms are recognised by their names.

## Walls and corners

Walls that meet are mitred, so corners come to a point. Select a wall and drag the arrow past either end to extend it;
from a corner of a room this adds a wall carrying straight on.

## Seating

The library has low modern sofas, armchair, sectional and ottoman, high-back sofas and chairs, barrel, wing, channel-back
and wood-frame chairs, and two upholstered dining chairs. With soft seating selected, **Upholstery** changes its fabric
or leather.

**Laundry** has front-load and top-load washers and dryers (white or graphite), stacked sets, a one-piece
wash tower, a top-load laundry centre, and a side-by-side pair with or without drawer pedestals.

## Cabinets and islands

With cabinets, vanities, islands or wardrobes selected, **Door and drawer fronts** offers shaker, flat, fluted, fluted marble, frosted glass doors and mirror doors.

With cabinets or islands selected, **Cabinet colour** offers oak, white, greige, sage, deep green, charcoal, navy and
walnut. **Options → Files → Cabinet sizes** lists every cabinet and island with its room, size, colour and fronts,
to print, save as a PDF or download as a spreadsheet for a cabinet maker.

**Cabinet, any width** pieces (base, sink, wall and pantry wall) take any width; choose drawers, doors, wide doors, a
sink, the pantry's drawer height, ovens, or show them open. Islands take a seating overhang depth and ends that are
open, closed with side panels, or waterfall on either or both ends, with cupboard fronts, a sink and a cooktop.
**Round dining sets** are under Dining in the library. Pick one, then change its table base, tabletop, base colour, number of chairs and chair style in the item panel. Chairs and tables can also be placed on their own.

**Copy**, **Duplicate** and **Delete** sit at the top of the selection panel. After copying, tap **Paste** in the top bar, then tap the plan where it should go. It works across floors and projects.

## Style

Plans and the 3D view are in colour with warm neutrals: ivory walls with picture-frame mouldings, oak floors
and Shaker cabinets, marble worktops and brass handles. A room's floor can be chevron or herringbone oak,
limestone with dark insets or square tile. There are arched openings and an arched niche. A room's mouldings can be switched off when it is
selected. Kitchen pieces include oven towers, a fridge surround, glass wall cabinets, larders and islands.

## 3D view

**3D** at the top shows the plan standing up: walls with their door and window openings, doors as far open
as you set them, floors, and furniture as simple shapes. Drag to turn, use two fingers to move and zoom,
or choose **Top view**. **Wall height** is kept with the project. A window's sill and height follow
**Height off the floor** and **Height** where those are set.

The round marker on the plan is the person the 3D view starts with. They move to whatever you last clicked,
moved or drew. Drag them to put them somewhere else, or drag the small dot in front of them to turn them.
Back on the plan, they are where you walked to. **Options** can hide them.

## Walking through

At **Eye level**, drag to look around and tap or click a spot to walk there: round the furniture, through doorways and on the stairs. Tapping a wall walks up to it. The arrows on screen, or W A S D and the arrow keys, walk and turn; Shift hurries. Walls and furniture stop you. **Settings** has the walking speed, field of view and eye height, kept on this device. While **Edit** is on, a tap chooses a piece instead.

On a phone, tablet or small window the 3D view's bar shows only the essentials; **Settings** brings out the rest.

**Pencil with 3D beside the plan.** While the Pencil is down, a resting hand moves neither the plan nor the 3D view; a hand that touched just before the Pencil is put back where it was.

## Daylight from the site

Give the site a latitude, longitude and time zone (Site plan, Boundary and street), then choose **Daylight: Sun at the site** under the 3D view's **Settings** and set the date, time and sky. The sun stands where it would at the property by its own clocks, daylight saving included, and the site plan's shadows agree. Best seen in the **Realistic** look; the drawn look stays softly lit indoors. It is for seeing the direction and character of the light, not a measured daylight study. The standard daylight stays the default.

## Layouts

The Layout list at the top of the 3D view puts it over the whole screen, beside the plan, under it, or in a floating window. Drag the divider (or the floating window's bar and corner). While the plan stays beside it, the view is rebuilt a moment after each change and keeps its camera; nothing is redrawn when nothing changes. The choice and size are kept per device. A narrow screen stacks instead of splitting side by side.

## Backups

- Copies of each plan are made on this device while you work. **Options > Files > Backups** lists them and restores one.
- Those copies live in the browser, so clearing the site's data removes them too. **Save a copy of everything**
  puts every project in one file; keep it in Files or iCloud Drive. The app reminds you when your newest work
  has had no such copy for a week.
- Restoring that file adds its projects alongside the ones you have.

## Start screen

Every time the page opens it shows a start screen: sign in or create an account, continue the project you were on, start a new one, open a file, restore a backup, or jump to another project. Options > Files > Start screen brings it back.

## Ground around the house

**Add a point on a side** puts a height anywhere along one side: a dip by a walkout door, a rise along a drive. The side runs straight from point to point; the other sides are not changed.

For ground away from the house, add a **Ground height point** or a **Level ground area** from the library, select it and type the height. The ground slopes between them; a retaining wall across a slope makes a step. The site plan shows contour lines. It is a picture of the heights you give, not a grading or drainage design (TERRAIN.md).

Retaining walls and a raised terrace are in the library under Garden. Set the length and height; on sloped ground they reach down to the lowest point under them. They are drawings, not designs: one over 1 m high is listed under Ground levels as needing advice.

Floors > Ground levels gives the height of the ground at each corner of the house (0 is the usual level, minus is lower), so each side can slope on its own. "Walkout along the top" lowers the back to the basement floor. Elevations, sections, the site plan's window wells and 3D all read the same four numbers. Windows and doors below the ground are listed; nothing is moved and no well is added for you. In 3D the ground is banked against the house at one in two above the lowest level, and the street and neighbours sit at that lowest level.

A window well is set in a window’s own settings (Edit door or window): rectangle, angled or rounded, how far it reaches, how much wider than the window, how far its floor is below the sill, what it is made of, and an optional grate or dome. It moves with its window and shows in 3D, photos, elevations and the site plan. The 760 mm clearance for a basement bedroom is checked against it. Drainage is not designed.

A basement door can likewise be given an outside stairwell: a landing, steps straight out or along the wall, retaining walls and, over a 600 mm drop, a rail. The steps follow the ground level on that side. At eye level you can walk down them from the yard, through the door into the basement, and back. The walls are not engineered.

## Private accounts

There is no public sign-up. The owner account is made with the server secret `OWNER_CODE`; the owner then issues
single-use invites from Account, People. Roles and access are checked by the server on every request. Without an
account the app still works and keeps projects in the browser only. The older shared space is closed (`/shared/` answers 410).

## Account and sync

Options > Files > Account signs in with a name and either a passkey (Face ID or Touch ID) or a password of 10 or more characters; you can add the other later. A password account gets a recovery code, shown once. The device stays signed in for 30 days after it was last used. Plans sync: changes go up a few seconds after you stop drawing, and come down when you open the app. A plan changed on two devices is kept as two plans and shown side by side under Your projects, to keep either or both; the one not kept goes to Recently deleted. Email (optional) needs Cloudflare Email Service: uncomment the `send_email` binding and `MAIL_FROM` in `worker/wrangler.toml` once the sending domain is set up; until then the app says email is not set up yet. The server is `worker/account.mjs` (one Durable Object per account name); tests are in `tests/account.test.mjs` and `tests/sharing.test.mjs`.

## Managing and sharing projects

The Projects window searches and sorts, and each project's More button renames it, adds a description and folder, duplicates it, starts an alternative design (listed under the original), shows earlier versions (from this device and from the account), exports, archives and deletes. Deleted projects can be brought back for 30 days. Import adds a saved file beside what is there.

Share gives another account "view only" or "can edit" on one project. The server checks this on every request. Duplicate first to let someone experiment without touching the original. A view-only project cannot be changed; "Make an editable copy" gives you one of your own.

## Import

**Options > Files > Import** takes:

| File | What you get |
| --- | --- |
| Picture | A faded underlay to trace over |
| PDF | One page as an underlay |
| DXF | Its lines and words on their own layer; each line can be selected or erased |
| Saved plan or backup | The plan, or all the projects in it |

Use **Layers > Set scale of import** to give a picture, PDF or DXF its real size. DWG files cannot be read;
ask for DXF or PDF. PDF reading uses Mozilla's PDF.js, in `vendor/pdfjs` with its licence.

## Doors

Select a door and set **How far open** with the slider or its buttons: 0 to 180 degrees for hinged doors,
0 to 100 percent for sliding, pocket, barn, bifold and accordion doors. Several selected doors change together.

## Furniture

- Furniture brought near a wall turns to match it and sits flush on its face, and tucks into corners.
  Placed from the library or by writing its name, it also turns its back to the wall.
- Inside a room it settles on the inside face, even if dragged a little way through the wall.
- Pushing a wall near furniture catches gently, so the wall's face lies against it.
- Away from walls it moves freely.
- Toilets, basins, baths and showers come in many shapes. Pick one in the Library, or change a placed one under **Style**.
- Selecting a room offers **Room only** or **Room and contents**. Moving, copying, turning and mirroring keep its doors and windows with it either way.
- Options > Drawing, **Snapping**: Off, Light (the usual setting) or Strong. Light catches only within a few pixels, never more than about 2 1/2 inches.
- Close the side panel with its cross, or tap the page with a finger.
- Drag the square knob to resize it. The panel has width and depth, height, height off the floor,
  fill colour and "Show its name on the plan".
- **Copy** and **Paste** (`Ctrl+C`, `Ctrl+V`), **Duplicate** (`Ctrl+D`), **Group** and **Ungroup**. With several selected, line them up or space them out.
- Options > Drawing, **Lock walls and rooms**, keeps the building still while you arrange.
- Options > Files, **Materials and items**, gives what to order (flooring, wall and ceiling paint, baseboard, crown), what each room takes, room sizes, the furniture and objects in each room, and the doors and windows. It prints, saves as a PDF or downloads as a spreadsheet. It covers the floor you are on.
- **Clearance warnings** are the yellow ! marks on the plan: a door that swings into something, a blocked doorway, a tight way between large pieces, a narrow kitchen aisle, chairs with no room to pull out, and too little room round a toilet or bed. Tap a mark with Select (or a finger when you draw with the Pencil) to read it, see them all with Options > Files > **Clearance check**, or hide them in Options > View. They are a guide, not a code inspection.

**Edit lines** in the panel opens a window for changing how one piece of furniture or fixture is drawn: move
points or whole lines, draw new ones, erase, or go back to the original. Nothing changes until you press
**Done**, and dragging on the plan can never reshape an item. Changing the item's style drops its line changes.

## Curved walls

Tap a wall and set **Arc extent** in degrees, or set "Dragging a wall" to "Bends it". This works on single
walls and on any wall of a room, where a positive number bows outward. 0 makes it straight again.

**Label** (`L`): write straight on the plan. Your handwriting is the label, and it moves and erases with the shape
it is on. To type a name instead, double-tap a shape with **Select**.

## Reshaping

Select something, then drag its dots: corners move, `+` dots add a corner to a wall or room, the filled
dot bends a curved wall, and the knob above turns the selection. The panel has angle, style, turn and
mirror controls. **Lasso** (`S`) selects everything the dashed line goes round or touches, or the one thing you tap.

Double-tap switches to the eraser and back (turn off under Options > Drawing). A stylus's eraser end also erases.

## Write a word

In **Draw** or **Write** (`W`), write or print `door`, `window`, `bed`, `sofa` and so on, then lift the pen. The item appears where
you wrote. A room name such as `kitchen` labels the room. When unsure it asks, and remembers your writing.
It reads a fixed list of words, on your device.

## Draw it as it looks

A box inside a box is a square or rectangular sink, two boxes side by side a double sink, a ring inside a ring a round basin, all at the size you drew. A tank and a bowl asks "Is this a toilet?". A box with a ring is a basin or bath, with several rings a
cooker, with pillows a bed, and with a cross a shower. A single oval also offers a toilet.

## Fixing a wrong guess

Every question has a box for what you actually meant: type it, or write it there with Apple Pencil.
The app adds it and remembers the way you wrote or drew it, on this device only.

## Walls

With **Select**, drag any wall of a room to push it in or out. The grid pulls only when you are very close to a line. Drag inside the room to move all of it.
Tap the + on a wall to add a corner. Corner angles can be shown or hidden on their own. Tap a room to type its width and depth.

## Wall thickness, sizes and measuring

- Walls are 6 inches (15 cm) thick to begin with. Change that for a whole project under Options > Drawing, "Scale, grid and walls".
- To change one wall, tap it with the Select tool: the panel shows only that wall, with its length, thickness, curve and **Delete this wall**. **Select whole room** goes back to the room, as does tapping inside it. A wall shared by two rooms changes in both.
- **Made of** turns a wall, or all the walls of a room, into glass with black frames, a half wall (with or without glass above), a wood slat feature wall, an open slat divider, a fluted wall or fluted marble. **Wall height** lowers a wall below the ceiling; on a half wall it sets the solid part (42 inches to begin with).
- **Options → Drawing → Open all doors / Close all doors**, also a button in the 3D view, sets every door at once; each door can still be set on its own.
- Each room shows the length of every wall on the inside face and the outside face, and its floor area inside the walls. Under **Options > View**, "Show on the plan" has a separate tick box for inside sizes, outside sizes, centre-line sizes, door and window widths, floor area and corner angles, so any mix can be shown. Exports follow the same ticks.
- Each size is the clear stretch of that face. Where another wall meets or crosses a wall, its size splits into the
  stretches either side, and a wall standing inside the house reads as inside on both faces.
- Room names: "Room names (every room)" under "Show on the plan" shows or hides them all. A selected room also has **Show this room's name** for that one. Handwritten names hide the same way. Changing the tick for all rooms overrides the single ones.
- Typed room widths and depths are inside sizes unless you switch "Typed sizes are".
- The Measure tool places a measurement between two points. Its ends catch on corners and wall faces.
- To pull a point out of a wall, hold still on it for a moment and then drag, or switch "Dragging a wall" to "Pulls a point".

## Projects and scale

The name at the top left opens your projects. A new project asks what one grid square equals
(1 inch to 5 feet, or 1 cm to 1 m), what drawn walls snap to, and the smallest measurement to show
(down to 1/64 inch or 0.1 mm). Rulers along the top and left count from the top left of your walls.
Type sizes as `12' 6 1/2"`, `12-6`, `3/4"`, `3.25` or `325 cm`.

## On an iPad

Open the site in Safari, then Share, **Add to Home Screen**. Apple Pencil draws and fingers move the page.

## Selecting

Furniture that overlaps or sits within 15 cm of other furniture is selected as one; a bed against a wall is
still selected on its own. A wall or room is always picked on its own and brings its doors and windows.
Lasso or box several walls to take them together. Click one part of a selection to pick just that part.

Options > Drawing, **Stop the page at 0, 0**, keeps the view from sliding past the corner where the rulers start.
Anything already drawn beyond it can still be reached.
Drag a box from empty space to select everything inside it, or Shift-click to add and remove.
`Ctrl+A` selects everything.

## Sharing AI suggestions with every visitor

The site is public, so a key must never be in its files. `worker/` is a small Cloudflare Worker that
keeps the key as a secret, answers only floor plan questions, and limits use to 10 questions a minute
per visitor and 200 a day in total (change `DAILY_LIMIT` in `worker/wrangler.toml`).
You pay DeepSeek for every visitor's questions.

1. Create a free Cloudflare account.
2. In the `worker` folder run `npx wrangler login`, then `npx wrangler deploy`.
3. Run `npx wrangler secret put DEEPSEEK_API_KEY` and paste the key at the prompt.
4. Put the address that `deploy` printed into `SHARED_URL` in `js/ai.js` and into `connect-src`
   in `index.html`, then publish the site.

Test the relay with `node --test tests/worker.test.mjs`.

## Privacy

`privacy.html` says what is sent. Update it if that changes.

## Keys

`D` draw, `V` select, `E` eraser, `L` label, `H` or hold `Space` to move the page, mouse wheel to zoom,
`Ctrl+Z` undo, `Ctrl+Y` redo, `Delete` removes the selection, `1`–`9` answers a question.

## Saving

The plan is saved in this browser automatically. Use **Options > Files** to save a file or open one, and **Export** there for:

| Format | For |
| --- | --- |
| PDF | Printing to scale (for example 1/4″ = 1′-0″ or 1:50) on Letter, Legal, Tabloid, A4 or A3 |
| PNG, JPEG | Pictures to paste into messages and documents |
| SVG | Design programs; each item is its own group |
| DXF | CAD programs; walls, doors, windows, furniture and notes on layers, furniture, doors and windows as blocks |
| CSV | Room sizes and a count of everything placed |
| Project file | Opening here again |

Files are made on the device. **Share** appears where the browser can pass a file to other apps, as on an iPad.

## Code

- `js/geometry.js`: line, corner and circle fitting
- `js/recognizer.js`: decides what a stroke is, and when to ask
- `js/model.js`: plan elements, type changes, hit testing
- `js/render.js`: drawing
- `js/ai.js`: optional DeepSeek suggestions
- `js/app.js`: tools, undo, saving
- `tests/`: run with `node --test tests/recognizer.test.js`

## Credits

The 3D models in the "Sweet Home 3D models" group are by Scopia (Creative Commons Attribution). See CREDITS.md for each one and what was changed. `tools/pack_scopia.py` rebuilds them from the original zips.
