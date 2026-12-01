# Floor Plan Sketcher

Sketch a top-view floor plan by hand; rough strokes become clean walls, rooms, doors and furniture.

## Run it

Open `index.html` in a browser. There is nothing to install or build.

## What to draw

Draw each shape in one stroke.

| You draw | You get |
| --- | --- |
| A line | Wall |
| A bent line | Joined walls |
| A large box or L-shaped outline | Room, with sizes and area |
| A line along a wall | Asks: window, door or wall |
| A quarter curve starting or ending on a wall | Door swing |
| A small circle or tiny square | Column |
| A mid-sized box | Asks: table, bed, sofa, room or other |
| Zig-zags | Asks: stairs or sketch |

After a correction, **Not that** lets you pick a different reading and **Name it** adds a label.
Answer the same question the same way twice and it stops asking for similar strokes.

Labelling a shape `bed`, `sofa`, `table`, `desk`, `toilet`, `sink`, `bath`, `stairs`, `door`,
`window`, `column`, `wall` or `room` changes what it is. Any other text is only a name.

## Keys

`D` draw, `V` select, `E` eraser, `L` label, `H` or hold `Space` to move the page, mouse wheel to zoom,
`Ctrl+Z` undo, `Ctrl+Y` redo, `Delete` removes the selection, `1`–`9` answers a question.

## Saving

The plan is saved in this browser automatically. Use **Options** to save a file, open one, or download a PNG.

## Code

- `js/geometry.js`: line, corner and circle fitting
- `js/recognizer.js`: decides what a stroke is, and when to ask
- `js/model.js`: plan elements, type changes, hit testing
- `js/render.js`: drawing
- `js/app.js`: tools, undo, saving
- `tests/`: run with `node --test tests/recognizer.test.js`
