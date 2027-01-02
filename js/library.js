/* Ready-made doors, windows, furniture and fittings. Sizes are in metres. */
(function (root) {
  'use strict';

  const ITEMS = [];
  let group = '';
  const item = (name, type, w, h, extra = {}) => ITEMS.push({ group, name, type, w, h, ...extra });
  /* Furniture drawn by style. `words` is what can be typed or written to ask for it;
     `lift` is how far off the floor it hangs, in metres. */
  const f = (name, style, w, h, words, extra = {}) => item(name, 'furniture', w, h, { style, ...(words ? { words: words.split('|') } : {}), ...extra });
  const typed = (words) => ({ words: words.split('|') });

  group = 'Doors';
  item('Single door', 'door', 0.9, 0, typed('door|single door'));
  for (const inches of [24, 28, 30, 32, 34, 36]) item(`Door, ${inches} in wide`, 'door', inches * 0.0254, 0, typed(`${inches} in door|${inches} inch door|${inches}" door|door ${inches}`));
  item('Narrow door', 'door', 0.7, 0);
  item('Wide door', 'door', 1.05, 0);
  item('Double door', 'door', 1.5, 0, { style: 'double' });
  item('French doors', 'door', 1.6, 0, { style: 'french', ...typed('french door|french doors') });
  item('Pocket door', 'door', 0.9, 0, { style: 'pocket' });
  item('Bifold door', 'door', 0.9, 0, { style: 'bifold' });
  item('Accordion door', 'door', 1.8, 0, { style: 'accordion', ...typed('folding door') });
  item('Barn door', 'door', 1.0, 0, { style: 'barn', ...typed('barn door') });
  item('Pivot door', 'door', 1.2, 0, { style: 'pivot', ...typed('pivot door') });
  item('Swing door', 'door', 0.9, 0, { style: 'swing', ...typed('swing door') });
  item('Revolving door', 'door', 1.8, 0, { style: 'revolving' });
  item('Garage door', 'door', 2.7, 0, { style: 'garage', ...typed('garage door') });
  item('Double garage door', 'door', 4.9, 0, { style: 'garage' });
  item('Sliding door', 'sliding', 1.8, 0, typed('sliding door'));
  /* Doors in other styles: [name, width, leaf, colour, extra] */
  for (const [name, width, leaf, colour, extra] of [
    ['Six panel door, white', 0.9, 'sixpanel', '#efede7'], ['Six panel door, black', 0.9, 'sixpanel', '#2f2e2d', { hardware: 'brass' }],
    ['Arched panel door, cream', 0.9, 'archpanel', '#e9e2d0', { hardware: 'brass' }], ['Arched panel door, sage', 0.9, 'archpanel', '#93a086', { hardware: 'brass' }],
    ['Craftsman door, oak', 0.9, 'craftsman', '#b08552', { hardware: 'black' }], ['Craftsman front door, navy', 0.95, 'craftsman', '#2f4059', { hardware: 'brass', pull: 'bar' }],
    ['French door, single, white', 0.9, 'french10', '#efede7'], ['French doors, 15 panes, black', 1.6, 'french15', '#2f2e2d', { style: 'french', hardware: 'brass' }],
    ['Frosted glass door, white', 0.9, 'frosted', '#efede7'], ['Frosted glass door, walnut', 0.9, 'frosted', '#70503a', { hardware: 'black' }],
    ['Reeded glass door, oak', 0.9, 'reededglass', '#c19a66', { hardware: 'brass' }], ['Reeded glass pantry door, sage', 0.75, 'reededglass', '#8f9d85', { hardware: 'brass' }],
    ['Black steel glass door', 0.9, 'steelgrid', '#2f2e2c', { hardware: 'black' }], ['Black steel glass doors, pair', 1.6, 'steelgrid', '#2f2e2c', { style: 'double', hardware: 'black' }],
    ['Black steel arched doors', 1.5, 'steelarch', '#2f2e2c', { style: 'double', hardware: 'black' }], ['Black steel sliding barn door', 1.1, 'steelgrid', '#2f2e2c', { style: 'barn' }],
    ['Modern door, three windows, black', 1.0, 'lites3', '#33322f', { hardware: 'chrome', pull: 'bar' }], ['Modern door, slim window, walnut', 1.0, 'slimlite', '#6e4d36', { hardware: 'black', pull: 'bar' }],
    ['Front door, oval window, burgundy', 0.95, 'oval', '#6e2f35', { hardware: 'brass' }], ['Front door, fan window, red', 0.95, 'fanlite', '#8d3428', { hardware: 'brass' }],
    ['Front door with sidelight, black', 1.4, 'lites3', '#2f2e2d', { sidelights: 1, hardware: 'brass', pull: 'bar' }],
    ['Front door with two sidelights, navy', 1.7, 'craftsman', '#2f4059', { sidelights: 2, hardware: 'brass', pull: 'bar' }],
    ['Front door with two sidelights, oak', 1.7, 'slimlite', '#a97c4c', { sidelights: 2, hardware: 'black', pull: 'bar' }],
    ['Louvred door, white', 0.8, 'louvre', '#efede7'], ['Louvred closet doors, pair', 1.2, 'louvre', '#efede7', { style: 'double' }],
    ['Slatted door, oak', 0.9, 'slats', '#bf9664', { hardware: 'black', pull: 'bar' }], ['Slatted pivot door, walnut', 1.2, 'slats', '#6e4d36', { style: 'pivot', hardware: 'brass', pull: 'bar' }],
    ['Plank door, rustic', 0.9, 'planks', '#a67c50', { hardware: 'black' }], ['Barn door, Z brace, oak', 1.0, 'zbrace', '#b08552', { style: 'barn' }],
    ['Barn door, X brace, white', 1.0, 'xbrace', '#ece9e1', { style: 'barn' }], ['Barn door, X brace, rustic', 1.0, 'xbrace', '#8a6440', { style: 'barn' }],
    ['Grooved door, greige', 0.9, 'grooves', '#c6bfb1', { hardware: 'black' }], ['Brass inlay door, charcoal', 0.9, 'inlay', '#45433f', { hardware: 'brass' }],
    ['Pocket door, frosted glass', 0.9, 'frosted', '#efede7', { style: 'pocket' }], ['Pocket door, walnut with black pull', 0.9, 'shaker1', '#5a3d2b', { style: 'pocket', hardware: 'black' }],
    ['Sliding door on a track, oak and frosted glass', 0.9, 'frosted', '#c09a6e', { style: 'barn' }], ['Bifold doors, louvred', 1.2, 'louvre', '#efede7', { style: 'bifold' }],
  ]) item(name, 'door', width, 0, { leaf, leafColour: colour, ...(extra || {}), words: [name.toLowerCase()] });
  item('Triple sliding door', 'sliding', 2.7, 0, { style: 'triple' });
  /* Sliding doors with other faces, hung on a track inside the opening. */
  for (const [name, width, leaf, colour, extra] of [
    ['Sliding closet doors, mirrored', 1.8, 'mirror', '#d9dad6'], ['Sliding closet doors, mirrored, black frames', 1.8, 'mirror', '#2f2e2c', { hardware: 'black' }],
    ['Sliding closet doors, white shaker', 1.5, 'shaker1', '#efede7'], ['Sliding closet doors, white, five panels', 1.5, 'shaker5', '#efede7'],
    ['Sliding closet doors, louvred', 1.5, 'louvre', '#efede7'], ['Sliding closet doors, plain flat white', 1.5, 'flush', '#f1efea'],
    ['Sliding doors, oak slats', 1.5, 'slats', '#bf9664', { hardware: 'black' }], ['Sliding doors, walnut slats', 1.5, 'slats', '#6e4d36', { hardware: 'brass' }],
    ['Sliding doors, grooved greige', 1.5, 'grooves', '#c6bfb1', { hardware: 'black' }], ['Sliding doors, shoji paper, black frames', 1.8, 'shoji', '#2f2e2c'],
    ['Sliding doors, shoji paper, pale wood', 1.8, 'shoji', '#c9ab7c'], ['Sliding doors, frosted glass', 1.8, 'frosted', '#efede7'],
    ['Sliding doors, reeded glass, oak', 1.8, 'reededglass', '#c19a66', { hardware: 'brass' }], ['Sliding doors, black steel and glass', 1.8, 'steelgrid', '#2f2e2c', { hardware: 'black' }],
    ['Sliding patio door, black frames', 1.8, 'glass', '#2f2e2c', { hardware: 'black' }], ['Sliding doors, French, 15 panes', 1.8, 'french15', '#efede7'],
    ['Sliding closet doors, three panels, mirrored', 2.7, 'mirror', '#d9dad6', { style: 'triple' }], ['Sliding doors, three panels, oak slats', 2.7, 'slats', '#bf9664', { style: 'triple', hardware: 'black' }],
  ]) item(name, 'sliding', width, 0, { leaf, leafColour: colour, ...(extra || {}), words: [name.toLowerCase(), 'sliding door'] });
  item('Open doorway', 'opening', 0.9, 0, typed('opening|doorway'));
  item('Wide opening', 'opening', 1.8, 0);
  item('Arched opening', 'opening', 1.2, 0, { style: 'arched', ...typed('arch|archway|arched doorway') });
  item('Arched opening, plain plaster', 'opening', 1.2, 0, { style: 'arched', frame: 'plaster', ...typed('plaster arch|trimless arch') });

  group = 'Windows';
  item('Window', 'window', 1.2, 0, typed('window'));
  item('Small window', 'window', 0.6, 0);
  item('Wide window', 'window', 1.8, 0);
  item('Casement window', 'window', 1.2, 0, { style: 'casement' });
  item('Sliding window', 'window', 1.5, 0, { style: 'sliding' });
  item('Double-hung window', 'window', 0.9, 0, { style: 'hung' });
  item('Awning window', 'window', 0.9, 0, { style: 'awning' });
  item('Picture window', 'window', 2.4, 0, { style: 'picture' });
  item('Bay window', 'window', 2.0, 0, { style: 'bay' });
  item('Bow window', 'window', 2.4, 0, { style: 'bow' });
  item('High window', 'window', 1.2, 0, { style: 'high', ...typed('clerestory') });
  item('Louvre window', 'window', 0.9, 0, { style: 'louvre' });
  item('Glass block window', 'window', 1.2, 0, { style: 'block', ...typed('glass block') });
  /* Other shapes and patterns: [name, width, height, sill, how it looks] */
  for (const [name, width, tall, lift, extra] of [
    ['Arched window', 1.2, 1.6, 0.7, { winShape: 'arch' }], ['Arched window, colonial', 1.2, 1.6, 0.7, { winShape: 'arch', winBars: 'colonial' }],
    ['Arched window, black steel', 1.5, 2.3, 0.05, { winShape: 'arch', winBars: 'steel', frame: 'black' }], ['Arched window, wood', 1.0, 1.5, 0.8, { winShape: 'arch', winBars: 'double', frame: 'wood' }],
    ['Pointed arch window', 0.9, 1.6, 0.8, { winShape: 'gothic', winBars: 'diamond', frame: 'black' }], ['Pointed arch window, stained glass', 0.9, 1.7, 0.8, { winShape: 'gothic', winBars: 'stained', frame: 'walnut' }],
    ['Round window', 0.8, 0.8, 1.3, { winShape: 'round', winBars: 'plain' }], ['Round window, spokes', 1.0, 1.0, 1.2, { winShape: 'round', winBars: 'radial' }],
    ['Round window, black cross', 0.9, 0.9, 1.25, { winShape: 'round', winBars: 'cross', frame: 'black' }], ['Oval window', 0.7, 1.0, 1.1, { winShape: 'round', winBars: 'plain' }],
    ['Half round window, sunburst', 1.2, 0.6, 1.7, { winShape: 'half', winBars: 'sunburst' }], ['Triangle gable window', 1.8, 0.9, 1.5, { winShape: 'triangle', winBars: 'double', frame: 'black' }],
    ['Sloped top window', 1.4, 1.6, 0.7, { winShape: 'slope', winBars: 'plain', frame: 'black' }], ['Octagon window', 0.8, 0.8, 1.3, { winShape: 'octagon', winBars: 'prairie' }],
    ['Hexagon window', 1.0, 0.85, 1.3, { winShape: 'hexagon', winBars: 'plain', frame: 'black' }],
    ['Colonial window, six over six', 1.0, 1.4, 0.8, { winBars: 'colonial' }], ['Prairie window', 1.2, 1.3, 0.85, { winBars: 'prairie', frame: 'walnut' }],
    ['Diamond leaded window', 1.0, 1.2, 0.9, { winBars: 'diamond', frame: 'black' }], ['Craftsman window', 1.1, 1.3, 0.85, { winBars: 'craftsman', frame: 'wood' }],
    ['Black steel window', 1.8, 1.6, 0.6, { winBars: 'steel', frame: 'black' }], ['Black steel window, floor to ceiling', 2.4, 2.4, 0.05, { winBars: 'steel', frame: 'black' }],
    ['Floor to ceiling window', 1.8, 2.4, 0.05, { winBars: 'double', frame: 'black' }], ['Window with transom', 1.8, 1.8, 0.5, { winBars: 'transom' }],
    ['Three light window', 2.1, 1.3, 0.8, { winBars: 'triple' }], ['Stained glass window', 0.8, 1.2, 1.0, { winBars: 'stained', frame: 'wood' }],
    ['Window, navy frame', 1.2, 1.2, 0.9, { winBars: 'grid', frame: 'navy' }], ['Window, sage frame', 1.2, 1.2, 0.9, { winBars: 'cross', frame: 'sage' }],
    ['Window with shutters', 1.1, 1.3, 0.85, { winBars: 'colonial', winTrim: 'shutters' }], ['Window with blue shutters', 1.1, 1.3, 0.85, { winBars: 'cross', winTrim: 'shutters', shutterColour: '#3f5c7a' }],
    ['Window with flower box', 1.2, 1.2, 0.9, { winBars: 'grid', winTrim: 'box' }], ['Window with shutters and flower box', 1.1, 1.2, 0.9, { winBars: 'cross', winTrim: 'shutters box', shutterColour: '#8d3428' }],
    ['Window with striped awning', 1.4, 1.2, 0.9, { winBars: 'double', winTrim: 'awning', shutterColour: '#a5533a' }], ['Window with window seat', 1.8, 1.4, 0.7, { winBars: 'triple', winTrim: 'seat' }],
    ['Arched window with window seat', 1.6, 1.7, 0.6, { winShape: 'arch', winBars: 'grid', winTrim: 'seat' }],
  ]) item(name, 'window', width, 0, { ...extra, tall, lift, words: [name.toLowerCase().replace(/,/g, '')] });
  f("Curtain panel, sheer linen", 'appliance', 0.66, 0.123, "curtain|drape|sheer curtain");

  group = 'Bedroom';
  item('Single bed', 'bed', 0.9, 2.0, typed('single bed'));
  item('Twin XL bed', 'bed', 0.97, 2.03);
  item('Double bed', 'bed', 1.4, 1.9, typed('bed|double bed'));
  item('Queen bed', 'bed', 1.5, 2.0, typed('queen bed'));
  item('King bed', 'bed', 1.9, 2.0, typed('king bed'));
  item('California king bed', 'bed', 1.83, 2.13);
  item('Bunk bed', 'bed', 0.9, 2.0, { style: 'bunk', ...typed('bunk bed') });
  // more frames for the usual mattress sizes
  for (const [size, w, d] of [['Twin', 0.99, 2.0], ['Double', 1.45, 2.0], ['Queen', 1.62, 2.12], ['King', 1.98, 2.1]]) {
    for (const [look, style] of [['white slatted headboard', 'bedslat'], ['oak panel headboard', 'bedpanel'], ['storage drawers', 'bedstore'],
      ['black metal frame', 'bedmetal'], ['fluted upholstered headboard', 'bedchannel'], ['low oak platform', 'bedlow']]) {
      item(`${size} bed, ${look}`, 'bed', w, d, { style, ...typed(`${size.toLowerCase()} bed|${look}`) });
    }
  }
  for (const [look, style] of [['buttoned wingback headboard', 'bedwing'], ['arched channel headboard', 'bedarch'], ['walnut and cane headboard', 'bedcane'],
    ['dark wood sleigh frame', 'bedsleigh'], ['black canopy frame', 'bedcanopy'], ['low rounded cloud frame', 'bedcloud']]) {
    item(`Queen bed, ${look}`, 'bed', 1.62, 2.12, { style, ...typed(`queen bed|${look}`) });
  }
  for (const [look, style] of [['buttoned wingback headboard', 'bedwing'], ['arched channel headboard', 'bedarch'], ['walnut and cane headboard', 'bedcane'],
    ['dark wood sleigh frame', 'bedsleigh'], ['black canopy frame', 'bedcanopy'], ['low rounded cloud frame', 'bedcloud'], ['diamond-tufted velvet headboard', 'bedchester'],
    ['panelled walnut frame', 'bedshaker'], ['reeded oak headboard with ledge', 'bedreed'], ['cognac leather and steel', 'bedleather']]) {
    item(`King bed, ${look}`, 'bed', 1.98, 2.1, { style, ...typed(`king bed|${look}`) });
  }
  for (const [look, style] of [['buttoned wingback headboard', 'bedwing'], ['arched channel headboard', 'bedarch'], ['walnut and cane headboard', 'bedcane'],
    ['dark wood sleigh frame', 'bedsleigh'], ['black canopy frame', 'bedcanopy'], ['low rounded cloud frame', 'bedcloud'], ['diamond-tufted velvet headboard', 'bedchester'],
    ['panelled walnut frame', 'bedshaker'], ['reeded oak headboard with ledge', 'bedreed'], ['cognac leather and steel', 'bedleather'],
    ['antique brass rails', 'bedbrass'], ['turned spindle frame', 'bedspindle'], ['arched rattan headboard', 'bedrattan'], ['scalloped headboard and gathered skirt', 'bedscallop']]) {
    item(`Double bed, ${look}`, 'bed', 1.45, 2.0, { style, ...typed(`double bed|${look}`) });
  }
  f('Day bed', 'daybed', 2.0, 0.95, 'daybed|day bed');
  f('Four-poster bed', 'fourposter', 1.7, 2.1, 'four poster');
  f('Round bed', 'roundbed', 2.1, 2.1, 'round bed');
  item('Wardrobe', 'wardrobe', 1.8, 0.6, typed('wardrobe|closet'));
  item('Sliding wardrobe', 'wardrobe', 2.4, 0.65, { style: 'sliding' });
  item('Narrow wardrobe', 'wardrobe', 0.9, 0.6);
  f('Walk-in shelving', 'closetshelf', 1.8, 0.4, 'closet shelf');
  f('Dresser', 'dresser', 1.4, 0.5, 'dresser|chest of drawers|drawers');
  f('Tall chest', 'dresser', 0.8, 0.45, 'tallboy');
  f('Vanity dresser', 'vanity', 1.1, 0.9, 'vanity|dressing table|vanity table');
  f('Nightstand', 'nightstand', 0.5, 0.45, 'nightstand|night stand|bedside table');
  f('Bench', 'bench', 1.2, 0.45, 'bench');
  f('Blanket chest', 'chest', 1.1, 0.5, 'chest|trunk');
  f('Standing mirror', 'mirror', 0.7, 0.15, 'mirror');
  f('Valet stand', 'valet', 0.5, 0.35, 'valet');
  f("Bedside table, rose-gold frame, white drawer", 'appliance', 0.48, 0.8, "rose gold bedside table|gold nightstand|glass top bedside table");
  f("Headboard, curved, woven tan, 2.1 m", 'appliance', 2.136, 0.408, "headboard|curved headboard|woven headboard");
  f("Bed made up with grey bedding, 2.5 m wide", 'appliance', 2.48, 2.322, "grey bed|made up bed|bed with bedding");
  f("Headboard, tall rattan, 2.1 m", 'appliance', 2.133, 0.538, "rattan headboard|tall headboard");
  f("Bed, 120 cm, tall grey panel headboard, white bedding", 'appliance', 1.203, 2.239, "grey headboard bed|panel headboard bed");
  f("Bed, king, low oak platform with wide headboard", 'appliance', 2.687, 2.097, "platform bed|oak bed|low bed");
  f("Bed, single, charcoal throw on a white base", 'appliance', 1.061, 2.036, "charcoal bed|grey throw bed");
  f("Bed, single, tall wood headboard, orange cushions", 'appliance', 1.098, 1.985, "wood headboard bed|single bed with headboard");
  f("Bed, double, teal upholstered headboard", 'appliance', 1.56, 2.523, "teal bed|upholstered bed");
  f("Bed, single, dark grey headboard, patterned throw", 'appliance', 1.175, 2.254, "dark headboard bed|single bed dark grey");
  f("Bed, small double, mint green with drawers", 'appliance', 1.394, 2.259, "mint bed|bed with drawers|storage bed");
  f("Mattress on the floor with bedding", 'appliance', 1.089, 2.048, "floor mattress|mattress");
  f("Bed, double, iron headboard and wooden posts", 'appliance', 1.728, 2.295, "iron bed|metal bed|wrought iron bed");
  f("Bed, king, beige upholstered, tall headboard", 'appliance', 2.151, 2.119, "upholstered king bed|beige bed");
  f("Bed with a walnut headboard wall and built-in bedside tables", 'appliance', 2.946, 2.101, "headboard wall|walnut bed");

  group = 'Seats and built-ins';
  f('Window seat', 'windowseat', 1.8, 0.55, 'window seat');
  f('Window seat with drawers', 'windowseatstore', 1.8, 0.6, 'window seat with storage');
  f('Bay window seat', 'bayseat', 2.2, 0.7, 'bay seat|bay window seat');
  f('Window seat with shelves', 'seatshelves', 2.7, 0.5, 'built in seat');
  f('Banquette', 'banquette', 1.8, 0.6, 'banquette');
  f('Corner banquette', 'lbanquette', 2.0, 2.0, 'corner banquette|corner bench');
  f('Breakfast nook', 'nook', 2.0, 2.0, 'breakfast nook|nook');
  f('Mudroom bench', 'mudbench', 1.8, 0.5, 'mudroom bench|cubbies');
  f('Murphy bed', 'murphy', 1.6, 2.1, 'murphy bed|wall bed');
  f('Built-in desk', 'builtindesk', 2.4, 1.2, 'built in desk');

  group = 'Kids';
  f('Crib', 'crib', 0.7, 1.3, 'crib|cot');
  f('Toddler bed', 'toddler', 0.75, 1.45, 'toddler bed');
  f('Changing table', 'changing', 0.9, 0.55, 'changing table');
  f('Loft bed with desk', 'loft', 1.0, 2.05, 'loft bed');
  f('Trundle bed', 'trundle', 1.8, 2.0, 'trundle');
  f('Toy box', 'chest', 0.9, 0.45, 'toy box');
  f('High chair', 'highchair', 0.6, 0.6, 'high chair');
  f('Playpen', 'playpen', 1.0, 1.0, 'playpen');
  f('Kids table and chairs', 'kidstable', 1.1, 1.1, 'kids table');
  f('Bean bag', 'beanbag', 0.8, 0.8, 'bean bag');
  f('Rocking chair', 'rocker', 0.7, 0.9, 'rocking chair');
  // study desks: the chair sits tucked in, and How far open pulls it out
  f('Kids study desk with chair', 'kdesk', 1.0, 0.95, 'kids desk|study desk|childs desk|homework desk');
  f('Kids desk with shelves and pin board', 'kdesk', 1.1, 0.95, 'desk with hutch|kids desk with shelves', { unit: { kind: 'hutch' } });
  f('Kids desk with a bookcase', 'kdesk', 1.25, 0.95, 'bookcase desk', { unit: { kind: 'books' } });
  f('Height-adjustable kids desk, tilting top', 'kdesk', 1.0, 0.95, 'adjustable kids desk|tilt desk|growing desk', { unit: { kind: 'tilt' } });
  f('Study desk for two children', 'kdesk', 1.8, 0.95, 'desk for two|double desk|twin desk', { unit: { kind: 'two' } });
  f('Kids corner desk', 'kdesk', 1.35, 1.25, 'kids corner desk', { unit: { kind: 'corner' } });
  f('Kids study desk, no chair', 'kdesk', 1.0, 0.55, 'desk without chair|kids desk no chair');
  f('Kids desk with shelves, no chair', 'kdesk', 1.1, 0.55, 'hutch desk no chair', { unit: { kind: 'hutch' } });
  f('Fold-down wall desk', 'folddesk', 0.8, 0.72, 'fold down desk|wall desk|folding desk', { lift: 0.68 });
  f('Kids chair', 'kidchair', 0.36, 0.36, 'childs chair|kids chair');
  f('Study pegboard, hung above a desk', 'kpegboard', 0.8, 0.14, 'pegboard|peg board', { lift: 1.0 });
  f('Front-facing bookshelf', 'bookdisplay', 0.7, 0.3, 'book display|kids bookshelf|montessori bookshelf');
  f('Toy storage with pull-out bins', 'toybins', 1.1, 0.4, 'toy storage|toy bins|cube storage');
  f('Kids wardrobe', 'kidwardrobe', 0.8, 0.5, 'kids wardrobe|childs closet');
  // the little bedroom drawn after its pictures
  f('Oak bunk bed with dinosaur bedding', 'dinobunk', 1.05, 2.05, 'dinosaur bunk bed|oak bunk bed|kids bunk');
  f('Small oak desk with sage chair', 'oakdesk', 0.75, 0.85, 'oak desk|small desk|kids desk');
  f('Small oak desk with drawer and sage chair', 'oakdesk', 0.75, 0.85, 'desk with drawer|oak desk drawer', { unit: { drawer: true } });
  f('Small oak desk, square legs, no chair', 'oakdesk', 0.75, 0.45, 'oak desk no chair', { noChairs: true });
  f('Desk lamp, cream dome', 'domelamp', 0.24, 0.18, 'desk lamp|kids lamp|dome lamp', { lift: 0.75 });
  f('Oak shelf with pothos and books', 'plantshelf', 0.62, 0.18, 'plant shelf|floating shelf|wall shelf', { lift: 1.35 });
  f('Cork board with drawings', 'corkboard', 0.62, 0.05, 'pinboard|cork board|bulletin board', { lift: 1.02 });
  f('White closet, one door open', 'opencloset', 1.3, 0.58, 'open closet|kids closet|louvred wardrobe');
  f('Woven runner, cream stripes', 'wovenrunner', 0.8, 1.75, 'striped runner|woven rug|runner rug');
  f('Art easel with paper roll', 'artdesk', 0.6, 0.55, 'easel|art easel|kids easel');
  f('Play kitchen', 'playkitchen', 0.72, 0.36, 'play kitchen|toy kitchen');
  f('Rocking horse', 'rockhorse', 0.88, 0.38, 'rocking horse');
  f('Dollhouse', 'dollhouse', 0.72, 0.32, 'dollhouse|dolls house');
  f("Kids bed, pink floral bedding", 'appliance', 1.131, 2.283, "girls bed|pink bed|kids bed");
  f("Kids bed, white slatted wood, bare mattress", 'appliance', 1.04, 1.983, "white wooden bed|slatted bed");
  f("Kids house bed with a trundle", 'appliance', 1.185, 2.178, "house bed|montessori bed|trundle house bed");
  f("Loft bed, oak, with a ladder", 'appliance', 2.086, 1.24, "loft bed with ladder|high sleeper");
  f("Bunk bed, oak, with a ladder", 'appliance', 2.098, 1.259, "oak bunk bed|bunk with ladder");
  f("Bunk bed, dark wood, wide bottom bunk and stairs", 'appliance', 2.384, 2.299, "l-shaped bunk|bunk with stairs");
  f("Bunk bed set with a tower and slide", 'appliance', 4.52, 2.109, "bunk with slide|tower bed");
  f("Cot, white, with a canopy", 'appliance', 1.38, 0.824, "canopy cot|canopy crib");
  f("Kids teepee bed", 'appliance', 2.22, 1.143, "teepee bed|tent bed");
  f("Kids bed, scalloped headboard, moon and stars", 'appliance', 2.53, 2.862, "scalloped headboard|moon and stars bed");
  f("Kids alcove bed in an arched wooden niche", 'appliance', 1.757, 1.898, "alcove bed|bed nook");

  group = 'Living';
  item('Armchair', 'sofa', 0.9, 0.85, typed('armchair'));
  item('Two-seat sofa', 'sofa', 1.6, 0.85, typed('loveseat|love seat'));
  item('Three-seat sofa', 'sofa', 2.2, 0.85, typed('sofa|couch'));
  item('Four-seat sofa', 'sofa', 2.8, 0.88);
  item('L-shaped sofa', 'sofa', 2.6, 1.6, { style: 'l', ...typed('l sofa|corner sofa') });
  f('U-shaped sofa', 'usofa', 3.2, 2.0, 'u sofa|sectional');
  f('Curved sofa', 'curvedsofa', 2.6, 1.2, 'curved sofa');
  f('Sofa bed', 'sofabed', 2.0, 1.0, 'sofa bed');
  f('Recliner', 'recliner', 0.9, 1.0, 'recliner');
  f('Chaise lounge', 'chaise', 0.75, 1.7, 'chaise|chaise lounge');
  f('Swivel chair', 'swivel', 0.8, 0.8, 'swivel chair');
  f('Ottoman', 'ottoman', 0.7, 0.7, 'ottoman|footstool|pouf');
  f('Tufted ottoman stool, round', 'tuftround', 0.5, 0.5, 'tufted stool|round ottoman|ottoman stool');
  f('Tufted ottoman stool, velvet, brass legs', 'tuftvelvet', 0.55, 0.55, 'tufted stool|velvet ottoman|ottoman stool');
  f('Tufted bench ottoman', 'tuftbench', 1.1, 0.45, 'tufted bench|end of bed bench|ottoman bench');
  f('Storage ottoman with lid', 'storeotto', 0.8, 0.45, 'storage ottoman|storage stool');
  f('Knitted pouf', 'knitpouf', 0.55, 0.55, 'knit pouf|floor pouf');
  f('Saddle counter stool, oak', 'saddlestool', 0.45, 0.32, 'saddle stool|wood counter stool|kitchen stool');
  f('Low modern sofa, two seats', 'lowsofa2', 1.95, 1.02, 'low sofa|modern sofa');
  f('Low modern sofa, three seats', 'lowsofa3', 2.75, 1.02, 'modular sofa|low modern sofa');
  f('Low modern armchair', 'lowchair', 1.2, 1.02, 'low armchair|modern armchair');
  f('Low modern sectional with chaise', 'lowsectional', 3.2, 1.75, 'modular sectional|low sectional');
  f('Low modern ottoman', 'lowottoman', 0.95, 0.95, 'modular ottoman');
  f('High-back sofa, three seats', 'highsofa', 2.3, 0.95, 'high back sofa');
  f('High-back sofa, two seats', 'highsofa2', 1.65, 0.95, 'high back loveseat');
  f('High-back armchair with head cushion', 'tallchair', 0.86, 0.92, 'high back armchair|high back chair');
  f('Wing chair, tall back', 'wingchair', 0.84, 0.88, 'wing chair|wingback');
  f('Channel-back chair', 'channelchair', 0.82, 0.82, 'channel chair|shell armchair');
  f('Barrel chair, low back', 'barrelchair', 0.76, 0.76, 'barrel chair|tub chair');
  f('Lounge chair, wood frame', 'woodlounge', 0.72, 0.82, 'lounge chair|wood armchair');
  item('Coffee table', 'table', 1.1, 0.6, typed('coffee table'));
  item('Round coffee table', 'table', 0.9, 0.9, { round: true });
  f('Side table', 'side', 0.5, 0.5, 'side table|end table');
  f('Console table', 'console', 1.3, 0.4, 'console');
  f('Nesting tables', 'nesting', 0.8, 0.55, 'nesting tables');
  item('TV unit', 'tv', 1.8, 0.45, typed('tv|television'));
  f('Wall-mounted TV', 'walltv', 1.45, 0.08, 'wall tv', { lift: 1.2 });
  f('Media cabinet', 'sideboard', 2.0, 0.5, 'media cabinet');
  f('Speaker', 'speaker', 0.3, 0.35, 'speaker');
  f('Projector screen', 'screen', 2.4, 0.1, 'projector screen', { lift: 1.0 });
  f('Bookshelf', 'bookshelf', 1.2, 0.35, 'bookshelf|bookcase|shelf|shelves');
  f('Tall bookcase', 'bookshelf', 0.8, 0.3);
  f('Display cabinet', 'cabinet', 1.2, 0.4, 'display cabinet');
  f('Fireplace', 'fireplace', 1.5, 0.55, 'fireplace');
  f('Corner fireplace', 'cornerfire', 1.1, 1.1, 'corner fireplace');
  f('Wood stove', 'woodstove', 0.65, 0.6, 'wood stove');
  const living = group;
  group = 'Fireplaces and media walls';
  f('Fireplace wall, limewash with a linear flame', 'linearwall', 2.4, 0.5, 'linear fireplace|modern fireplace|gas fireplace');
  f('Fireplace wall, bookmatched marble', 'marblewall', 2.2, 0.45, 'marble fireplace|luxury fireplace');
  f('Fireplace wall, black marble', 'marblewall', 2.2, 0.45, 'black fireplace|black marble fireplace', { fill: '#3f3c39' });
  f('Fireplace wall, stacked stone and walnut mantel', 'ledgestone', 2.3, 0.55, 'stone fireplace|ledgestone');
  f('Cabin fireplace, fieldstone with a log niche', 'cabinfire', 2.4, 0.75, 'cabin fireplace|rustic fireplace|fieldstone');
  f('Fireplace, plaster arch with a curved bench', 'archfire', 2.2, 0.6, 'arched fireplace|arch fireplace');
  f('Fireplace, curved plaster chimney and hearth', 'curvedfire', 2.2, 0.65, 'curved fireplace');
  f('Fireplace, fluted rounded column', 'flutedfire', 1.6, 0.5, 'fluted fireplace|reeded fireplace');
  f('Parisian marble mantel with arched mirror', 'parisfire', 1.8, 0.4, 'parisian fireplace|french fireplace|chic fireplace');
  f('Cast stone mantel, classic', 'caststone', 1.7, 0.5, 'cast stone fireplace|classic fireplace|mantel');
  f('Hanging round fireplace, black', 'hangfire', 1.0, 1.0, 'hanging fireplace|suspended fireplace|round fireplace');
  f('See-through fireplace divider', 'throughfire', 1.8, 0.45, 'see through fireplace|double sided fireplace');
  f('Wood stove on a plaster bench with logs', 'benchstove', 2.0, 0.55, 'stove bench|log bench');
  f('Media wall, screen over a fire with lit shelves', 'mediawall', 3.2, 0.45, 'media wall|entertainment wall|multimedia');
  f('Media wall, oak slats, stone shelf and fire', 'slatmedia', 2.8, 0.45, 'slat media wall');
  f('Media built-in, shaker cupboards and shelves', 'builtinmedia', 3.4, 0.5, 'media built in|built in media|entertainment centre');
  f('Media unit, floating, on a fluted panel', 'floatmedia', 2.2, 0.42, 'floating tv unit|floating media unit');
  f('Fireplace wall, fluted plaster', 'flutedwall', 2.4, 0.4, 'fluted plaster fireplace');
  f('Plaster hood fireplace, Mediterranean', 'hoodfire', 1.9, 0.7, 'plaster fireplace|mediterranean fireplace|adobe fireplace');
  f('Plaster fireplace with a lit niche', 'nichefire', 1.8, 0.45, 'niche fireplace');
  f('Plaster fireplace, timber mantel and shelves', 'beamfire', 3.0, 0.6, 'timber mantel fireplace');
  f('Plaster fireplace with mantel ledge and arched oak built-ins', 'archbuiltin', 4.3, 0.55, 'arched built in fireplace|plaster fireplace with arch');
  f('Fluted plaster fireplace with floating shelves', 'flutedshelves', 3.4, 0.55, 'fluted fireplace with shelves');
  f('Grey plaster fireplace with raised hearth and benches', 'benchfire', 3.6, 0.75, 'fireplace with benches|raised hearth fireplace');
  f('Framed plaster fireplace, electric', 'framefire', 1.6, 0.3, 'electric fireplace|moulded fireplace');
  f('Arched plaster fireplace between shelves', 'archshelves', 3.2, 0.6, 'arched fireplace with shelves');
  f('Fireplace, fine reeded plaster with open niches', 'reedniche', 2.8, 0.45, 'reeded fireplace');
  f('Plaster fireplace with cupboards and shelves', 'cottagefire', 3.4, 0.5, 'fireplace with built ins|built in fireplace');
  f('Mushroom stool, boucle on wood legs', 'mushroomstool', 0.4, 0.4, 'mushroom stool|boucle stool');
  f('Ribbed ceramic vases, set of three', 'ribvases', 0.5, 0.25, 'ribbed vases|ceramic vases');
  f('Turned candlesticks, set of three', 'candlesticks', 0.3, 0.1, 'candlesticks|candles');
  f('Fireplace tool set, black and brass', 'firetools', 0.28, 0.28, 'fire tools|fireplace tools');
  f('Firewood rack, tall black steel', 'logtower', 0.5, 0.35, 'firewood|log rack|wood storage');
  f('Brass picture light', 'picturelight', 0.45, 0.18, 'picture light|art light', { lift: 1.9 });
  f('Curved plaster shelves, set of three', 'plastershelves', 1.1, 0.24, 'plaster shelves|floating shelves', { lift: 0.9 });
  f('Arched plaster niche with shelves', 'archniche', 1.0, 0.32, 'arched niche|arch niche|wall niche');
  group = 'Dividers and partitions';
  for (const [name, kind, wood, w, d, tall] of [
    ['Slat room divider, oak, to the ceiling', 'slats', 'oak', 1.2, 0.1, 2.4], ['Slat room divider, walnut, to the ceiling', 'slats', 'walnut', 1.2, 0.1, 2.4],
    ['Slat room divider with cross rails', 'slatrail', 'pale', 1.2, 0.1, 2.4], ['Turned louvre divider, walnut', 'louvre', 'walnut', 1.2, 0.18, 2.4],
    ['Wavy slat divider, oak', 'wavy', 'teak', 1.2, 0.18, 2.4], ['Slat divider on a low cabinet', 'console', 'oak', 1.4, 0.36, 2.4], ['Branch screen, teak', 'branches', 'pale', 1.2, 0.24, 2.2],
    ['Folding screen, rattan cane', 'cane', 'teak', 1.8, 0.35, 1.75], ['Folding screen, barn X panels', 'barnx', 'walnut', 1.8, 0.35, 1.75], ['Folding screen, louvred wood', 'louvred', 'pale', 1.8, 0.35, 1.75],
    ['Folding screen, shoji paper', 'shoji', 'black', 1.8, 0.35, 1.75], ['Folding screen, carved wood', 'carved', 'walnut', 1.8, 0.35, 1.8], ['Folding screen, arched cane', 'arched', 'teak', 1.5, 0.35, 1.9],
    ['Cut-out panel screen, squares', 'squares', 'teak', 0.9, 0.08, 2.1], ['Cut-out panel screen, hexagons', 'hexagon', 'oak', 0.9, 0.08, 2.1], ['Cut-out panel screen, quatrefoil', 'quatrefoil', 'walnut', 0.9, 0.08, 2.1],
    ['Cut-out panel screen, leaves, black', 'leaves', 'black', 0.9, 0.08, 2.1], ['Cut-out panel screen, criss-cross, black', 'crisscross', 'black', 0.9, 0.08, 2.1]]) {
    f(name, 'partition', w, d, `partition|room divider|screen|${name.toLowerCase().replace(/,/g, '')}`, { unit: { kind, wood }, tall });
  }
  f('Entry divider, oak slats over a bench', 'slatbench', 1.6, 0.48, 'slat divider|entry partition|slat wall divider|entry bench|mudroom', { unit: { kind: 'curved' } });
  f('Entry bench, slats and drawer tower', 'slatbench', 1.9, 0.48, 'slat divider|entry partition|slat wall divider|entry bench|mudroom', { unit: { kind: 'tower' } });
  f('Entry bench, painted with mirror and end slats', 'slatbench', 1.7, 0.5, 'slat divider|entry partition|slat wall divider|entry bench|mudroom', { unit: { kind: 'painted' } });
  f('Entry bench, shoe cubbies under oak slats', 'slatbench', 1.5, 0.45, 'slat divider|entry partition|slat wall divider|entry bench|mudroom', { unit: { kind: 'cubbies' } });
  f('Entry divider, hall tree with shelves', 'halltree', 1.5, 0.42, 'hall tree|coat partition|entryway divider');
  f('Ribbed glass screen on a console', 'reededscreen', 1.1, 0.34, 'reeded glass divider|fluted glass partition|glass screen');
  f('Black steel and glass screen', 'steelscreen', 1.6, 0.08, 'glass partition|steel partition|crittall');
  f('Carved lattice screen, oak', 'latticescreen', 1.1, 0.08, 'lattice screen|fretwork screen');
  f('Brass arched screen', 'archscreen', 1.5, 0.12, 'arched screen|brass divider');
  group = living;
  f('Upright piano', 'piano', 1.5, 0.9, 'piano');
  f('Grand piano', 'grand', 1.5, 1.9, 'grand piano');
  f('Rug', 'rug', 2.4, 1.7, 'rug|carpet');
  f('Round rug', 'roundrug', 2.0, 2.0, 'round rug');
  f('Runner rug', 'rug', 0.75, 2.4, 'runner');
  for (const [name, style, w, h, words, rug] of [
    ['Rug, vintage faded', 'rug', 2.4, 1.7, 'vintage rug', 'vintage'],
    ['Rug, Moroccan Beni Ourain', 'rug', 2.4, 1.7, 'beni ourain|shag rug', 'beni'],
    ['Rug, Moroccan trellis, navy', 'rug', 2.4, 1.7, 'trellis rug|navy rug', 'trellis'],
    ['Rug, kilim', 'rug', 2.4, 1.7, 'kilim', 'kilim'],
    ['Rug, woven jute', 'rug', 2.4, 1.7, 'jute rug|sisal', 'jute'],
    ['Rug, striped flatweave', 'rug', 2.4, 1.7, 'striped rug', 'stripe'],
    ['Rug, checkerboard', 'rug', 2.4, 1.7, 'checkered rug|checkerboard', 'check'],
    ['Rug, wool with border', 'rug', 2.4, 1.7, 'wool rug|bordered rug', 'border'],
    ['Rug, modern shapes', 'rug', 2.4, 1.7, 'modern rug|abstract rug', 'shapes'],
    ['Cowhide rug', 'rug', 2.1, 1.8, 'cowhide|hide rug', 'cowhide'],
    ['Runner rug, kilim', 'rug', 0.75, 2.4, 'kilim runner', 'kilim'],
    ['Runner rug, striped', 'rug', 0.75, 2.4, 'striped runner', 'stripe'],
    ['Runner rug, jute', 'rug', 0.75, 2.4, 'jute runner', 'jute'],
    ['Round rug, Persian medallion', 'roundrug', 2.0, 2.0, 'round persian rug', 'persian'],
    ['Round rug, wool with border', 'roundrug', 2.0, 2.0, 'round wool rug', 'border'],
  ]) f(name, style, w, h, words, { unit: { rug } });
  for (const [name, style, w, h, words, rug, colours] of [
    ['Rug, Persian, blue', 'rug', 2.4, 1.7, 'persian rug blue', 'persian', 'blue'],
    ['Rug, Persian, green', 'rug', 2.4, 1.7, 'persian rug green', 'persian', 'green'],
    ['Rug, Persian, blush', 'rug', 2.4, 1.7, 'persian rug blush', 'persian', 'blush'],
    ['Rug, Persian, black', 'rug', 2.4, 1.7, 'persian rug black', 'persian', 'black'],
    ['Rug, Persian, terracotta', 'rug', 2.4, 1.7, 'persian rug terracotta', 'persian', 'terracotta'],
    ['Rug, shag, ivory', 'rug', 2.4, 1.7, 'shag', 'shag', 'ivory'],
    ['Rug, shag, charcoal', 'rug', 2.4, 1.7, 'charcoal shag', 'shag', 'charcoal'],
    ['Rug, shag, blush', 'rug', 2.4, 1.7, 'blush shag', 'shag', 'blush'],
    ['Rug, sisal herringbone', 'rug', 2.4, 1.7, 'herringbone rug', 'sisal', 'natural'],
    ['Rug, sisal, charcoal binding', 'rug', 2.4, 1.7, 'bound sisal', 'sisal', 'ivory'],
    ['Rug, plaid, sage', 'rug', 2.4, 1.7, 'plaid rug|gingham', 'gingham', 'sage'],
    ['Rug, plaid, navy', 'rug', 2.4, 1.7, 'navy plaid', 'gingham', 'navy'],
    ['Rug, chevron, mustard', 'rug', 2.4, 1.7, 'chevron rug', 'chevron', 'mustard'],
    ['Rug, chevron, ocean', 'rug', 2.4, 1.7, 'ocean chevron', 'chevron', 'ocean'],
    ['Rug, diamonds, charcoal', 'rug', 2.4, 1.7, 'diamond rug', 'lattice', 'charcoal'],
    ['Rug, diamonds, terracotta', 'rug', 2.4, 1.7, 'terracotta diamonds', 'lattice', 'terracotta'],
    ['Rug, Greek key, ivory', 'rug', 2.4, 1.7, 'greek key rug', 'greek', 'ivory'],
    ['Rug, Greek key, navy', 'rug', 2.4, 1.7, 'navy greek key', 'greek', 'navy'],
    ['Rug, dotted, blush', 'rug', 2.4, 1.7, 'polka dot rug|dotted rug', 'dots', 'blush'],
    ['Rug, trellis, sage', 'rug', 2.4, 1.7, 'sage trellis', 'trellis', 'sage'],
    ['Rug, striped, terracotta', 'rug', 2.4, 1.7, 'terracotta stripes', 'stripe', 'terracotta'],
    ['Rug, checkerboard, sage', 'rug', 2.4, 1.7, 'sage check', 'check', 'sage'],
    ['Square rug, Persian', 'rug', 2.0, 2.0, 'square rug', 'persian'],
    ['Square rug, Persian, blue', 'rug', 2.0, 2.0, 'square blue rug', 'persian', 'blue'],
    ['Square rug, checkerboard', 'rug', 2.0, 2.0, 'square checkerboard', 'check'],
    ['Square rug, diamonds', 'rug', 2.0, 2.0, 'square diamonds', 'lattice', 'navy'],
    ['Square rug, shag', 'rug', 1.8, 1.8, 'square shag', 'shag', 'natural'],
    ['Square rug, Greek key', 'rug', 2.0, 2.0, 'square greek key', 'greek', 'charcoal'],
    ['Round rug, Persian, blue', 'roundrug', 2.0, 2.0, 'round blue rug', 'persian', 'blue'],
    ['Round rug, Persian, blush', 'roundrug', 2.0, 2.0, 'round blush rug', 'persian', 'blush'],
    ['Round rug, shag, ivory', 'roundrug', 1.6, 1.6, 'round shag', 'shag', 'ivory'],
    ['Round rug, shag, charcoal', 'roundrug', 1.6, 1.6, 'round charcoal shag', 'shag', 'charcoal'],
    ['Round rug, sunburst', 'roundrug', 2.0, 2.0, 'sunburst rug', 'sunburst', 'mustard'],
    ['Round rug, rings, terracotta', 'roundrug', 2.0, 2.0, 'ringed rug', 'bands', 'terracotta'],
    ['Round rug, rings, ocean', 'roundrug', 2.0, 2.0, 'ocean rings', 'bands', 'ocean'],
    ['Round rug, flower, blush', 'roundrug', 1.8, 1.8, 'flower rug', 'petals', 'blush'],
    ['Round rug, braided, navy', 'roundrug', 2.0, 2.0, 'braided rug', 'jute', 'navy'],
    ['Round rug, braided, sage', 'roundrug', 2.0, 2.0, 'sage braided rug', 'jute', 'sage'],
    ['Oval rug, braided jute', 'roundrug', 2.4, 1.6, 'oval rug', 'jute'],
    ['Oval rug, Persian', 'roundrug', 2.4, 1.6, 'oval persian rug', 'persian', 'green'],
    ['Oval rug, shag', 'roundrug', 2.4, 1.6, 'oval shag', 'shag', 'ivory'],
    ['Oval rug, wool with border', 'roundrug', 2.4, 1.6, 'oval wool rug', 'border', 'natural'],
    ['Runner rug, Persian, blue', 'rug', 0.75, 2.4, 'blue runner', 'persian', 'blue'],
    ['Runner rug, chevron', 'rug', 0.75, 2.4, 'chevron runner', 'chevron', 'charcoal'],
    ['Runner rug, plaid', 'rug', 0.75, 2.4, 'plaid runner', 'gingham', 'natural'],
    ['Runner rug, sisal', 'rug', 0.75, 2.4, 'sisal runner', 'sisal', 'natural'],
  ]) f(name, style, w, h, words, { unit: { rug, colours } });
  f('Floor lamp', 'lamp', 0.4, 0.4, 'lamp|floor lamp');
  item('Plant', 'plant', 0.5, 0.5, { round: true, ...typed('plant') });
  item('Large plant', 'plant', 0.9, 0.9, { round: true });
  const potted = (name, style, size, words) => item(name, 'plant', size, size, { style, round: true, ...typed(words) });
  potted('Monstera', 'monstera', 0.8, 'monstera');
  potted('Fern', 'fern', 0.7, 'fern');
  potted('Snake plant', 'snake', 0.45, 'snake plant');
  potted('Cactus', 'cactus', 0.4, 'cactus');
  potted('Succulent', 'succulent', 0.3, 'succulent');
  potted('Bamboo', 'bamboo', 0.6, 'bamboo');
  potted('Flowering pot plant', 'flowering', 0.5, 'flowers|pot plant');
  potted('Fiddle-leaf fig', 'fig', 0.8, 'fiddle leaf fig|fig');
  potted('Olive tree in a pot', 'olive', 0.9, 'olive tree');
  potted('Potted palm', 'palm', 0.9, 'potted palm');
  potted('Trailing plant', 'trailing', 0.5, 'trailing plant');
  item('Herb box', 'plant', 0.9, 0.25, { style: 'herbs', ...typed('herbs|herb box') });
  f('Aquarium', 'aquarium', 1.2, 0.45, 'aquarium|fish tank');
  f('Folding screen', 'divider', 1.5, 0.35, 'room divider');
  f('Coat rack', 'coatrack', 0.55, 0.55, 'coat rack');
  f('Curtain', 'curtain', 1.8, 0.2, 'curtain|curtains');
  for (const [name, w, d, words, more] of [
    ["Curtains, pinch pleat, ivory linen", 2.4, 0.2, "curtains pinch pleat ivory linen", {"unit": {"curtain": {"kind": "drapes", "fabric": "#e9e3d5"}}, "tall": 2.4}],
    ["Curtains, pinch pleat, oatmeal", 2.4, 0.2, "curtains pinch pleat oatmeal", {"unit": {"curtain": {"kind": "drapes", "fabric": "#cfc3ab", "metal": "black"}}, "tall": 2.4}],
    ["Curtains, velvet, emerald", 2.4, 0.2, "curtains velvet emerald", {"unit": {"curtain": {"kind": "drapes", "fabric": "#2f5a47"}}, "tall": 2.4}],
    ["Curtains, velvet, navy", 2.4, 0.2, "curtains velvet navy", {"unit": {"curtain": {"kind": "drapes", "fabric": "#2c3a5a"}}, "tall": 2.4}],
    ["Curtains, velvet, rust", 2.4, 0.2, "curtains velvet rust", {"unit": {"curtain": {"kind": "drapes", "fabric": "#a5533a", "metal": "black"}}, "tall": 2.4}],
    ["Curtains, velvet, charcoal", 2.4, 0.2, "curtains velvet charcoal", {"unit": {"curtain": {"kind": "drapes", "fabric": "#46464b", "metal": "black"}}, "tall": 2.4}],
    ["Curtains, velvet, blush", 2.4, 0.2, "curtains velvet blush", {"unit": {"curtain": {"kind": "drapes", "fabric": "#d3a59c"}}, "tall": 2.4}],
    ["Curtains, puddled velvet, mustard", 2.4, 0.2, "curtains puddled velvet mustard", {"unit": {"curtain": {"kind": "drapes", "fabric": "#c2953a", "hem": "puddle"}}, "tall": 2.4}],
    ["Curtains, ripple fold, white", 2.4, 0.2, "curtains ripple fold white", {"unit": {"curtain": {"kind": "drapes", "fabric": "#f0ede6", "head": "ripple", "open": "pairclosed", "metal": "none"}}, "tall": 2.4}],
    ["Curtains, ripple fold, greige", 2.4, 0.2, "curtains ripple fold greige", {"unit": {"curtain": {"kind": "drapes", "fabric": "#bfb5a4", "head": "ripple", "open": "closed", "metal": "none"}}, "tall": 2.4}],
    ["Curtains, grommet, grey", 2.4, 0.2, "curtains grommet grey", {"unit": {"curtain": {"kind": "drapes", "fabric": "#9a9a98", "head": "grommet", "metal": "chrome"}}, "tall": 2.4}],
    ["Curtains, grommet, navy", 2.4, 0.2, "curtains grommet navy", {"unit": {"curtain": {"kind": "drapes", "fabric": "#34456a", "head": "grommet", "metal": "black"}}, "tall": 2.4}],
    ["Curtains, rod pocket, white cotton", 2.4, 0.2, "curtains rod pocket white cotton", {"unit": {"curtain": {"kind": "drapes", "fabric": "#f3f0e8", "head": "gathered", "metal": "wood"}}, "tall": 2.4}],
    ["Curtains, tab top, natural", 2.4, 0.2, "curtains tab top natural", {"unit": {"curtain": {"kind": "drapes", "fabric": "#d9cbaa", "head": "tab", "metal": "black"}}, "tall": 2.4}],
    ["Curtains, tied back, cream", 2.4, 0.2, "curtains tied back cream", {"unit": {"curtain": {"kind": "drapes", "fabric": "#ece2cb", "tied": true}}, "tall": 2.4}],
    ["Curtains, tied back, sage", 2.4, 0.2, "curtains tied back sage", {"unit": {"curtain": {"kind": "drapes", "fabric": "#8f9d7e", "tied": true}}, "tall": 2.4}],
    ["Curtains, tied back, burgundy", 2.4, 0.2, "curtains tied back burgundy", {"unit": {"curtain": {"kind": "drapes", "fabric": "#7a3440", "tied": true, "trim": "#c2a059"}}, "tall": 2.4}],
    ["Curtains, striped ticking", 2.4, 0.2, "curtains striped ticking", {"unit": {"curtain": {"kind": "drapes", "fabric": "#eee8da", "style": "stripe", "trim": "#5b6b85", "head": "gathered", "metal": "black"}}, "tall": 2.4}],
    ["Curtains, leading edge trim, ivory and black", 2.4, 0.2, "curtains leading edge trim ivory and black", {"unit": {"curtain": {"kind": "drapes", "fabric": "#ece6d8", "style": "edge", "trim": "#2f2d2b", "metal": "black"}}, "tall": 2.4}],
    ["Curtains, border band, white and navy", 2.4, 0.2, "curtains border band white and navy", {"unit": {"curtain": {"kind": "drapes", "fabric": "#f1ede4", "style": "band", "trim": "#2e3f5c"}}, "tall": 2.4}],
    ["Curtains, two tone, linen and terracotta", 2.4, 0.2, "curtains two tone linen and terracotta", {"unit": {"curtain": {"kind": "drapes", "fabric": "#ddd2bd", "style": "twotone", "trim": "#b4694c"}}, "tall": 2.4}],
    ["Curtain, single panel, linen", 2.4, 0.2, "curtain single panel linen", {"unit": {"curtain": {"kind": "drapes", "fabric": "#d8cfbc", "open": "left"}}, "tall": 2.4}],
    ["Curtains, layered sheer and linen", 2.4, 0.2, "curtains layered sheer and linen", {"unit": {"curtain": {"kind": "drapes", "fabric": "#c9bda4", "layered": "#f6f3ec"}}, "tall": 2.4}],
    ["Curtains, layered sheer and velvet", 2.4, 0.2, "curtains layered sheer and velvet", {"unit": {"curtain": {"kind": "drapes", "fabric": "#3f5248", "layered": "#f6f3ec", "metal": "black"}}, "tall": 2.4}],
    ["Sheer curtains, open", 2.4, 0.2, "sheer curtains open", {"unit": {"curtain": {"kind": "drapes", "fabric": "#f6f3ec", "head": "ripple", "sheer": true}}, "tall": 2.4}],
    ["Sheer curtain, closed", 2.4, 0.2, "sheer curtain closed", {"unit": {"curtain": {"kind": "drapes", "fabric": "#f6f3ec", "head": "ripple", "open": "closed", "sheer": true}}, "tall": 2.4}],
    ["Curtains, floor to ceiling, ripple, oyster", 3.6, 0.2, "curtains floor to ceiling ripple oyster", {"unit": {"curtain": {"kind": "drapes", "fabric": "#ddd8cc", "head": "ripple", "open": "split", "metal": "none"}}, "tall": 2.7}],
    ["Curtains, sill length, gingham blue", 1.4, 0.2, "curtains sill length gingham blue", {"unit": {"curtain": {"kind": "drapes", "fabric": "#e8eaec", "hem": "sill", "style": "stripe", "trim": "#7f96b5", "head": "gathered"}}, "tall": 2.4}],
    ["Curtain panel, sheer", 0.66, 0.12, "curtain panel sheer", {"unit": {"curtain": {"kind": "drapes", "head": "ripple", "open": "closed", "fabric": "#f4f0e6", "sheer": true}}, "tall": 2.4}],
    ["Cafe curtain, white", 1.2, 0.1, "cafe curtain white", {"unit": {"curtain": {"kind": "cafe", "fabric": "#f3f0e8"}}, "tall": 0.55, "lift": 1.0}],
    ["Cafe curtain, striped sage", 1.2, 0.1, "cafe curtain striped sage", {"unit": {"curtain": {"kind": "cafe", "fabric": "#f1ede2", "style": "stripe", "trim": "#7d8c69", "metal": "black"}}, "tall": 0.55, "lift": 1.0}],
    ["Valance, gathered", 1.8, 0.15, "valance gathered", {"unit": {"curtain": {"kind": "valance", "fabric": "#e5dcc8", "trim": "#a5533a"}}, "tall": 0.4, "lift": 1.95}],
    ["Pelmet box, upholstered", 1.8, 0.18, "pelmet box upholstered", {"unit": {"curtain": {"kind": "valance", "shape": "box", "fabric": "#cbbfa8", "trim": "#8a6a48"}}, "tall": 0.32, "lift": 2.1}],
    ["Roman blind, linen", 1.2, 0.1, "roman blind linen", {"unit": {"curtain": {"kind": "roman", "fabric": "#ded5c1"}}, "tall": 1.3, "lift": 0.9}],
    ["Roman blind, striped", 1.2, 0.1, "roman blind striped", {"unit": {"curtain": {"kind": "roman", "fabric": "#ece7da", "trim": "#5f7390", "style": "stripe"}}, "tall": 1.3, "lift": 0.9}],
    ["Roman blind, trimmed white", 1.2, 0.1, "roman blind trimmed white", {"unit": {"curtain": {"kind": "roman", "fabric": "#f0ede4", "trim": "#2f2d2b", "style": "edge"}}, "tall": 1.3, "lift": 0.9}],
    ["Roller blind, white", 1.2, 0.1, "roller blind white", {"unit": {"curtain": {"kind": "roller", "fabric": "#efece4"}}, "tall": 1.3, "lift": 0.9}],
    ["Roller blind, charcoal", 1.2, 0.1, "roller blind charcoal", {"unit": {"curtain": {"kind": "roller", "fabric": "#4a4a4e"}}, "tall": 1.3, "lift": 0.9}],
    ["Woven bamboo blind", 1.2, 0.1, "woven bamboo blind", {"unit": {"curtain": {"kind": "roller", "fabric": "#c09a63", "weave": true}}, "tall": 1.3, "lift": 0.9}],
    ["Venetian blind, wood", 1.2, 0.1, "venetian blind wood", {"unit": {"curtain": {"kind": "venetian", "fabric": "#b08557"}}, "tall": 1.3, "lift": 0.9}],
    ["Venetian blind, white", 1.2, 0.1, "venetian blind white", {"unit": {"curtain": {"kind": "venetian", "fabric": "#eeece5"}}, "tall": 1.3, "lift": 0.9}],
    ["Vertical blind, ivory", 1.8, 0.1, "vertical blind ivory", {"unit": {"curtain": {"kind": "vertical", "fabric": "#e9e3d3"}}, "tall": 1.3, "lift": 0.9}],
    ["Plantation shutters, white", 1.2, 0.1, "plantation shutters white", {"unit": {"curtain": {"kind": "shutters", "fabric": "#f3f1ea"}}, "tall": 1.3, "lift": 0.9}],
    ["Plantation shutters, oak", 1.2, 0.1, "plantation shutters oak", {"unit": {"curtain": {"kind": "shutters", "fabric": "#b8915f"}}, "tall": 1.3, "lift": 0.9}],
  ]) f(name, 'curtain', w, d, words, more);
  for (const [name, w, curtain, tall, lift] of [
    ['Honeycomb blind, white', 1.2, { kind: 'cellular', fabric: '#f1efe8' }, 1.3, 0.9], ['Honeycomb blind, sand', 1.2, { kind: 'cellular', fabric: '#d3c5a8' }, 1.3, 0.9],
    ['Pleated blind, oyster', 1.2, { kind: 'pleated', fabric: '#ddd7c8' }, 1.3, 0.9], ['Pleated blind, slate', 1.2, { kind: 'pleated', fabric: '#6e7a84' }, 1.3, 0.9],
    ['Zebra blind, linen', 1.4, { kind: 'zebra', fabric: '#cfc6b3' }, 1.4, 0.85], ['Zebra blind, grey', 1.4, { kind: 'zebra', fabric: '#8b8d8c' }, 1.4, 0.85],
    ['Panel track blind, linen', 2.4, { kind: 'panels', fabric: '#e6dfcf', trim: '#d2c8b2' }, 2.3, 0], ['Panel track blind, charcoal and grey', 2.4, { kind: 'panels', fabric: '#55565a', trim: '#97989a' }, 2.3, 0],
    ['Austrian blind, cream', 1.4, { kind: 'austrian', fabric: '#ece3cc' }, 1.4, 0.9], ['Balloon shade, blush', 1.3, { kind: 'balloon', fabric: '#dcb2a8' }, 1.3, 0.95],
    ['Balloon shade, blue', 1.3, { kind: 'balloon', fabric: '#9db0c2' }, 1.3, 0.95], ['Matchstick blind, natural', 1.3, { kind: 'matchstick', fabric: '#bd9863' }, 1.4, 0.85],
    ['Matchstick blind, dark', 1.3, { kind: 'matchstick', fabric: '#6f5238' }, 1.4, 0.85], ['Blackout blind, cassette, charcoal', 1.2, { kind: 'cassette', fabric: '#4c4e53' }, 1.3, 0.9],
    ['Blackout blind, cassette, half open, grey', 1.2, { kind: 'cassette', fabric: '#8f9294', down: 0.5 }, 1.3, 0.9],
    ['Roller blind, sage', 1.2, { kind: 'roller', fabric: '#9eab8f' }, 1.3, 0.9], ['Roller blind, natural, mostly up', 1.2, { kind: 'roller', fabric: '#d8ccb0', down: 0.7 }, 1.3, 0.9],
    ['Venetian blind, mini, aluminium', 1.2, { kind: 'venetian', fabric: '#c6c9ca', pitch: 0.028 }, 1.3, 0.9], ['Venetian blind, black', 1.2, { kind: 'venetian', fabric: '#3a3937' }, 1.3, 0.9],
    ['Venetian blind, white with linen tapes', 1.4, { kind: 'venetian', fabric: '#f1efe8', pitch: 0.062, tape: '#cbbd9f' }, 1.4, 0.85], ['Venetian blind, walnut with black tapes', 1.4, { kind: 'venetian', fabric: '#75533a', pitch: 0.062, tape: '#2f2d2b' }, 1.4, 0.85],
    ['Curtain rod, brass, ball ends', 2.2, { kind: 'rod', metal: 'brass' }, 0.2, 2.2], ['Curtain rod, black, cap ends', 2.2, { kind: 'rod', metal: 'black', finial: 'cap' }, 0.2, 2.2],
    ['Curtain rod, nickel, crystal ends', 2.2, { kind: 'rod', metal: 'nickel', finial: 'crystal' }, 0.2, 2.2], ['Curtain rod, bronze, spear ends', 2.2, { kind: 'rod', metal: 'bronze', finial: 'spear' }, 0.2, 2.2],
    ['Curtain rod, black iron, scroll ends', 2.2, { kind: 'rod', metal: 'black', finial: 'scroll' }, 0.2, 2.2], ['Curtain rod, brass, returns to the wall', 2.2, { kind: 'rod', metal: 'brass', finial: 'return' }, 0.2, 2.2],
    ['Curtain rod, industrial pipe', 2.2, { kind: 'rod', metal: 'black', finial: 'pipe' }, 0.2, 2.2], ['Curtain rod, wooden pole', 2.2, { kind: 'rod', metal: 'wood', finial: 'wood' }, 0.2, 2.2],
    ['Curtain rod, double, brass', 2.2, { kind: 'rod', metal: 'brass', double: true }, 0.2, 2.2],
    ['Curtains, linen, on a return rod', 2.4, { kind: 'drapes', fabric: '#d9cfba', metal: 'brass', finial: 'return' }, 2.4, 0], ['Curtains, velvet, teal, crystal ends', 2.4, { kind: 'drapes', fabric: '#245a63', metal: 'nickel', finial: 'crystal' }, 2.4, 0],
    ['Curtains, olive, spear ends', 2.4, { kind: 'drapes', fabric: '#767a4c', metal: 'bronze', finial: 'spear' }, 2.4, 0], ['Curtains, ivory, scroll iron rod', 2.4, { kind: 'drapes', fabric: '#eee8da', metal: 'black', finial: 'scroll' }, 2.4, 0],
    ['Curtains, canvas, industrial pipe rod', 2.4, { kind: 'drapes', head: 'grommet', fabric: '#c9bb9e', metal: 'black', finial: 'pipe' }, 2.4, 0], ['Curtains, white, wooden pole', 2.4, { kind: 'drapes', fabric: '#f2eee5', metal: 'wood', finial: 'wood' }, 2.4, 0],
  ]) f(name, 'curtain', w, 0.15, name.toLowerCase().replace(/,/g, ''), { unit: { curtain }, tall, ...(lift ? { lift } : {}) });
  f("Side table with plant and books", 'appliance', 0.615, 0.558, "side table|table|plant");
  f("Side table, marble column, black top", 'appliance', 0.45, 0.52, "side table|table|end table");
  f("Coffee table, marble top, black frame", 'appliance', 0.6, 0.6, "coffee table|side table|marble table");
  f("Side table, black frame cube", 'appliance', 0.534, 0.534, "side table|end table|cube table");
  f("Armchair, grey, curved back, black legs", 'appliance', 0.83, 0.95, "armchair|lounge chair|chair");
  f("Sofa, three-seat, grey, slim black feet", 'appliance', 2.766, 0.98, "sofa|couch");
  f("Stool, black, round seat", 'appliance', 0.343, 0.343, "black stool|round stool|bar stool black");
  f("Coffee table, oval, white top, black frame", 'appliance', 0.824, 0.983, "oval coffee table|white coffee table");
  f("Coffee table, round, gold frame", 'appliance', 1.207, 1.207, "round coffee table|gold coffee table");
  f("Side table, gold pedestal, round top", 'appliance', 0.45, 0.45, "gold side table|pedestal side table");
  f("Side table, round wood top, brass stem", 'appliance', 0.298, 0.298, "bistro table|pedestal table|round side table");
  f("Hanging egg chair on a stand, white rattan", 'appliance', 0.919, 1.019, "hanging egg chair|swing chair|hanging chair");
  f("Egg chair, woven wicker", 'appliance', 0.962, 0.97, "egg chair|wicker egg chair|cocoon chair");
  f("Pouf, round, pale yellow", 'appliance', 0.84, 0.86, "round pouf|yellow pouf|round ottoman");
  f("Egg chair, red wire frame, white seat", 'appliance', 1.018, 1.141, "wire egg chair|red egg chair");
  f("Swivel armchair, cream bouclé, rounded", 'appliance', 0.969, 0.854, "swivel armchair|boucle armchair|cream armchair");
  f("Egg chair, brown leather, swivel base", 'appliance', 0.694, 0.695, "leather egg chair|brown egg chair");
  f("Lounge chair and ottoman, woven leather straps", 'appliance', 0.863, 1.843, "woven lounge chair|chair and ottoman|strap lounge chair");
  f("Side table, stone top on a gold base, with decor", 'appliance', 0.404, 0.408, "stone side table|gold base side table");
  f("Sofa, dark green velvet, low back, 2.3 m", 'appliance', 2.331, 0.882, "green sofa|velvet sofa|green velvet sofa");
  f("Wingback armchair, dark green", 'appliance', 0.858, 0.958, "wingback chair|wing chair|green armchair");
  f("Egg chair and footstool, patterned fabric", 'appliance', 0.92, 1.417, "patterned egg chair|egg chair with footstool");
  f("Pouf, square, teal pattern", 'appliance', 0.766, 0.774, "square pouf|teal pouf");
  f("Barrel chair, cream seat, dark wood frame", 'appliance', 0.743, 0.732, "barrel chair|cream barrel chair");
  f("Tub chair, blue velvet, brass cantilever base", 'appliance', 0.631, 0.661, "blue velvet chair|cantilever chair|blue tub chair");
  f("Side table, solid wood drum", 'appliance', 0.4, 0.4, "drum table|wood side table|stump table");
  f("Pouf, green velvet drum", 'appliance', 0.398, 0.412, "green pouf|velvet pouf|footstool");
  f("Coffee table, black marble, brass base, 2.3 m", 'appliance', 2.286, 0.973, "coffee table|marble coffee table|long coffee table");
  f("Armchair, grey shell, black legs", 'appliance', 0.612, 0.612, "shell chair|grey armchair|tub chair");
  f("Low cabinet, marble top, rounded ends", 'appliance', 0.759, 0.418, "low cabinet|marble cabinet|tv bench|media unit");
  f("Bookcase, brass frame, styled shelves", 'appliance', 1.599, 0.476, "bookcase|bookshelf|shelving|etagere");
  f("Rug, brown and cream, 1.1 × 2.4 m", 'appliance', 1.1, 2.4, "rug|runner|carpet");

  group = 'Plants';
  f("Potted palm, white pot", 'appliance', 0.829, 1.049, "palm|plant|potted plant");
  f("Plant in white pot on wooden stand", 'appliance', 0.346, 0.448, "plant|potted plant|snake plant");
  f("Plant in a concrete pot on a metal stand", 'appliance', 0.6, 0.487, "plant|potted plant");
  f("Plant in a round white pot", 'appliance', 0.669, 0.538, "plant|potted plant");
  f("Plant in a gold pot on a gold stand", 'appliance', 0.627, 0.762, "plant|potted plant");
  f("Plant, broad leaves, in a glass pot", 'appliance', 0.957, 1.217, "broad leaf plant|glass pot plant");
  f("Potted tree with orange flowers, on a stand", 'appliance', 0.728, 0.675, "flowering tree|orange flower plant|potted tree");
  f("Plant, small, in a black pot", 'appliance', 0.287, 0.236, "small plant|desk plant|black pot plant");
  f("Two ferns in grey pots", 'appliance', 0.651, 0.465, "ferns|fern pots");
  f("Plant, spiky leaves, in a white pot", 'appliance', 0.661, 0.71, "spiky plant|white pot plant");
  f("Small tree in a white pot", 'appliance', 0.918, 0.719, "small tree|indoor tree|slim tree");
  f("Palm in a square grey pot", 'appliance', 1.172, 0.896, "palm|indoor palm|potted palm");
  f("Monstera in a black pot", 'appliance', 1.135, 0.869, "monstera|cheese plant|swiss cheese plant");
  f("Areca palm in a black pot", 'appliance', 1.129, 1.252, "areca palm|bamboo palm");
  f("Ficus tree in a black pot", 'appliance', 1.079, 1.037, "ficus|fig tree|rubber tree");
  f("Hanging plant on a rope", 'appliance', 0.503, 0.524, "hanging plant|macrame plant|hanging pot", { lift: 0.9, keepReal: true });
  f("Planter, woven basket", 'appliance', 0.48, 0.48, "basket planter|woven pot");
  f("Planter, tall, black", 'appliance', 0.306, 0.306, "tall planter|tall black pot");
  f("Plant ladder shelf, black", 'appliance', 0.52, 0.281, "plant ladder|plant stand shelf|ladder shelf");
  f("Trailing plant, pothos", 'appliance', 0.341, 0.408, "pothos|trailing plant|devil's ivy");
  f("Blue agave in a stone pot, large", 'appliance', 0.599, 0.555, "agave|blue agave|succulent");
  f("Blue agave in a stone pot, small", 'appliance', 0.369, 0.392, "small agave|small succulent");
  f("Peace lily in a stone pot, tall", 'appliance', 0.714, 0.753, "peace lily|lily plant");
  f("Bushy plant in a stone pot", 'appliance', 0.837, 0.781, "bushy plant|stone pot plant");
  f("Bird's nest fern in a stone pot", 'appliance', 0.356, 0.378, "bird's nest fern|nest fern");
  f("Dieffenbachia in a stone pot, wide", 'appliance', 1.216, 1.123, "dieffenbachia|dumb cane|variegated plant");
  f("Snake plant in a stone pot", 'appliance', 0.394, 0.403, "snake plant|sansevieria|mother in law's tongue");
  f("Red-leaf plant in a stone pot", 'appliance', 0.634, 0.526, "red leaf plant|coleus|red plant");
  f("Cactus in a stone pot", 'appliance', 0.459, 0.483, "cactus|potted cactus");
  f("Calathea in a black pot", 'appliance', 0.593, 0.629, "calathea|prayer plant");
  f("Yucca, two trunks", 'appliance', 1.172, 0.896, "yucca|yucca tree");
  f("Tall palm in a stone planter, 2.6 m", 'appliance', 0.886, 0.965, "tall palm|tall indoor palm|stone planter palm");
  f("Dracaena in a silver pot on a brass dish", 'appliance', 0.985, 0.806, "dracaena|silver pot plant");
  f("Eucalyptus in white jars, set of three", 'appliance', 0.426, 0.389, "eucalyptus|white jars");
  f("Bird of paradise plant, 1.6 m", 'appliance', 1.068, 1.162, "bird of paradise|strelitzia|banana leaf plant");
  f("Hanging pothos, long trails", 'appliance', 0.564, 0.45, "hanging pothos|hanging trailing plant", { lift: 1.1, keepReal: true });
  f("Pothos spilling from a black bowl", 'appliance', 0.836, 0.532, "pothos bowl|black bowl plant");
  f("Fiddle-leaf fig tree, 2.2 m", 'appliance', 1.094, 1.07, "fiddle leaf fig tree|tall fig tree");
  f("Aloe in a concrete pot", 'appliance', 0.475, 0.484, "aloe|concrete pot plant");
  f("Leafy plant in a white pot on a wooden stand", 'appliance', 0.704, 0.684, "plant on a stand|white pot on stand");
  f("Banana plant, young, no pot", 'appliance', 0.679, 0.622, "banana plant|young banana plant");
  f("Rubber plant, no pot", 'appliance', 0.388, 0.416, "rubber plant|ficus elastica");
  f("Palm, small, no pot", 'appliance', 0.669, 0.882, "small palm|palm without pot");
  f("Plant stand, black wire, 64 cm", 'appliance', 0.455, 0.453, "wire plant stand|metal plant stand");
  f("Palm, kentia, no pot", 'appliance', 0.889, 1.254, "kentia|kentia palm");
  f("Plant in a white bowl on a black wire stand", 'appliance', 0.709, 0.834, "plant on a stand|plant on wire stand");
  f("Fern, wide, in a white pot", 'appliance', 0.997, 0.933, "boston fern|fern in white pot");
  f("Fern, small, in a woven basket", 'appliance', 0.141, 0.151, "fern in a basket|small fern");
  f("Pothos, small, trailing from a black pot", 'appliance', 0.672, 0.353, "small pothos|shelf plant");
  f("Plant, small, bushy, in a white pot", 'appliance', 0.168, 0.147, "small bushy plant|small white pot plant");
  f("Plant, small, in a tall white planter", 'appliance', 0.173, 0.156, "tall white planter|white planter");
  f("Areca palm, no pot", 'appliance', 1.276, 1.096, "areca palm without pot|palm clump");
  f("Flowering plants in a white bowl on a wire stand", 'appliance', 0.316, 0.303, "flowering plants|flower bowl on stand");
  f("Plant, leafy, in a white pot on a black stand", 'appliance', 0.408, 0.387, "leafy plant on stand|pot on black stand");
  f("Plant, tall, in a grey stone pot", 'appliance', 0.593, 0.522, "tall stone pot plant|grey pot plant");
  f("Dieffenbachia in a grey stone pot", 'appliance', 0.383, 0.583, "dieffenbachia grey pot|spotted leaf plant");
  f("Bird of paradise, no pot", 'appliance', 0.724, 0.878, "strelitzia without pot|bird of paradise no pot");
  f("Snake plant, tall, in a grey stone pot", 'appliance', 0.265, 0.283, "tall snake plant|sansevieria tall");
  f("Plant, feathery, in a grey stone pot", 'appliance', 0.449, 0.629, "feathery plant|asparagus fern");
  f("Hanging plant in a macrame basket", 'appliance', 0.296, 0.296, "macrame hanger|hanging basket plant", { lift: 1.48, keepReal: true });
  f("Plant, small, in a grey stone pot", 'appliance', 0.261, 0.346, "small stone pot plant|small grey pot plant");

  group = 'Decor';
  f("Tall white vases", 'appliance', 0.216, 0.231, "vase|vases|decor", { lift: 0.9, keepReal: true });
  f("Antelope head sculpture on a stand", 'appliance', 0.379, 0.353, "sculpture|statue|decor");
  f("Glass dome on a brass stand", 'appliance', 0.188, 0.187, "cloche|dome|cake stand|decor", { lift: 0.45, keepReal: true });
  f("Stack of magazines and books", 'appliance', 0.419, 0.319, "magazines|books|book", { lift: 0.45, keepReal: true });
  f("Magazine rack, metal and glass", 'appliance', 0.818, 0.263, "magazine rack|rack|magazines");
  f("Cushion, teal", 'appliance', 0.646, 0.584, "teal cushion|blue cushion|scatter cushion");
  f("Cushion, beige, long", 'appliance', 0.26, 0.701, "beige cushion|bolster cushion|long cushion");
  f("Cushion, orange, soft", 'appliance', 0.46, 0.46, "orange cushion|mustard cushion");
  f("Books, white spines, in a stack", 'appliance', 0.182, 0.368, "stack of books|books|book stack");
  f("Storage box, teal, with lid", 'appliance', 0.453, 0.352, "storage box|teal box|lidded box");
  f("Three vases with white flowers", 'appliance', 0.732, 0.396, "vases with flowers|flower vases|white flowers");
  f("Vase with a pink blossom branch", 'appliance', 0.229, 0.209, "blossom vase|cherry blossom|flower branch");
  f("Dried grass in a vase on a black stand", 'appliance', 0.25, 0.25, "dried grass|pampas|dried flowers");
  f("Tall blossom branches in a white jar, with candles", 'appliance', 0.5, 0.723, "blossom branches|blossom jar|branch arrangement");
  f("Lilies in a glass vase", 'appliance', 0.416, 0.574, "lilies|lily vase|flowers in a vase");
  f("Tray with a fern and glass bottles", 'appliance', 0.318, 0.34, "fern tray|decor tray|tray with bottles");
  f("Dried grass and fern in a black bottle vase", 'appliance', 0.306, 0.364, "fern in a vase|black bottle vase");
  f("Reed diffuser, black glass bottle", 'appliance', 0.09, 0.096, "diffuser|reed diffuser|scent");
  f("Eiffel Tower ornament on books", 'appliance', 0.213, 0.265, "eiffel tower|ornament|books|decor");
  f("Storage basket, woven wicker", 'appliance', 0.38, 0.28, "basket|wicker basket|storage basket");
  f("Vase of wild flowers, tall glass", 'appliance', 0.822, 0.607, "flowers|vase|bouquet");
  f("Urn, dark carved wood, with lid", 'appliance', 0.223, 0.223, "urn|lidded jar|ginger jar|decor");
  f("Bird ornaments, a pair", 'appliance', 0.151, 0.495, "bird ornament|birds|decor");
  f("Sculpture, white horse and rider", 'appliance', 0.285, 0.379, "sculpture|horse|statue|decor");
  f("Wall art, abstract, black and gold", 'appliance', 1.574, 0.039, "wall art|painting|picture|canvas", { lift: 1.1, keepReal: true });
  f("Dried flowers in a round vase", 'appliance', 0.497, 0.466, "dried flowers|vase|decor");
  f("Vases, gold woven, a pair", 'appliance', 0.534, 0.251, "gold vase|vases|decor");
  f("Wall art, black and wood panels", 'appliance', 1.12, 0.025, "wall art|panel art|picture", { lift: 1.0, keepReal: true });

  group = 'Dining';
  item('Table', 'table', 1.2, 0.8, typed('table'));
  item('Square table', 'table', 0.9, 0.9);
  item('Long table', 'table', 2.4, 1.0);
  item('Bare round table', 'table', 1.1, 1.1, { round: true });
  item('Dining set for 4', 'table', 1.5, 1.7, { style: 'chairs' });
  item('Dining table for 4, no chairs', 'table', 1.2, 0.8);
  item('Dining table for 6, no chairs', 'table', 1.8, 0.95);
  item('Dining table for 8, no chairs', 'table', 2.4, 1.1);
  item('Dining set for 6', 'table', 2.2, 1.7, { style: 'chairs', ...typed('dining table|dining set') });
  item('Dining set for 8', 'table', 2.9, 1.8, { style: 'chairs' });
  item('Dining set for 12', 'table', 4.0, 1.9, { style: 'chairs' });
  item('Round set for 4', 'table', 1.8, 1.8, { style: 'chairs', round: true, ...typed('round table') });
  f('Round set for 6', 'roundset', 2.2, 2.2);
  f('Oval table', 'ovaltable', 1.9, 1.05, 'oval table');
  item('Chair', 'chair', 0.5, 0.5, typed('chair'));
  // round dining sets and their pieces, built from parts that can be swapped in the panel (see dining.js)
  const dine = (name, w, h, parts, words) => f(name, 'dine', w, h, words, { dine: parts });
  dine('Fluted oak table, four curved chairs', 1.82, 1.82, { base: 'fluted', top: 'oak', chair: 'curved', seats: 4 }, 'fluted dining set|round dining table');
  dine('Glass table on a stone base, black leather chairs', 1.8, 1.8, { base: 'egg', top: 'glass', chair: 'sled', seats: 4 }, 'glass dining table|glass round table|stone base table');
  dine('Glass table, crossed legs, wood chairs', 1.9, 1.9, { base: 'cross', top: 'glass', chair: 'wood', seats: 4 }, 'glass top table');
  dine('Walnut table, crossed legs, two tub chairs', 1.82, 1.82, { base: 'cross', top: 'walnut', chair: 'tub', seats: 2 }, 'walnut dining set');
  dine('White tulip table, woven chairs', 1.66, 1.66, { base: 'tulip', top: 'marble', finish: 'brass', chair: 'woven', seats: 4 }, 'tulip table|woven dining set');
  dine('White pedestal table, moulded chairs', 1.66, 1.66, { base: 'tulip', top: 'white', chair: 'shell', seats: 4 }, 'white dining set');
  dine('Cone table, leather bucket chairs', 1.75, 1.75, { base: 'cone', top: 'oak', chair: 'bucket', seats: 4 }, 'cone table');
  dine('Scalloped walnut table, upholstered chairs', 1.95, 1.95, { base: 'scallop', top: 'walnut', chair: 'parsons', seats: 4 }, 'scalloped table');
  dine('Pedestal table, cane-back chairs, six', 2.0, 2.0, { base: 'turned', top: 'oak', chair: 'cane', seats: 6 }, 'cane dining set');
  dine('Turned pedestal table, black ladder-back chairs', 1.9, 1.9, { base: 'turned', top: 'oak', chair: 'ladder', seats: 4 }, 'ladder back dining set');
  dine('Farmhouse round table, six chairs', 2.0, 2.0, { base: 'trestle', top: 'oak', chair: 'cloud', seats: 6 }, 'farmhouse dining set');
  dine('Three-post walnut table, black-framed chairs', 1.8, 1.8, { base: 'posts', top: 'walnut', chair: 'curved', seats: 3 }, 'three post table');
  dine('Eight-sided base table, six rounded chairs', 2.1, 2.1, { base: 'facet', top: 'walnut', chair: 'cloud', seats: 6 }, 'octagon base table');
  dine('Grey marble table, six upholstered chairs', 2.1, 2.1, { base: 'cone', top: 'greymarble', finish: 'black', chair: 'tub', seats: 6 }, 'marble dining set');
  dine('Splayed-leg walnut table, black chairs', 1.8, 1.8, { base: 'star', top: 'walnut', chair: 'sled', seats: 4 }, 'mid century dining set');
  dine('Fluted round table, 120 cm', 1.2, 1.2, { base: 'fluted', top: 'oak', seats: 0 }, 'fluted table');
  dine('Glass round table, stone base, 120 cm', 1.2, 1.2, { base: 'egg', top: 'glass', seats: 0 });
  dine('Tulip round table, marble, 105 cm', 1.05, 1.05, { base: 'tulip', top: 'marble', seats: 0 });
  dine('Scalloped round table, 137 cm', 1.37, 1.37, { base: 'scallop', top: 'walnut', seats: 0 });
  dine('Oval fluted table, 180 cm', 1.8, 1.1, { base: 'fluted', top: 'stone', finish: 'oak', seats: 0 }, 'oval fluted table');
  for (const [chair, name, words] of [['curved', 'Curved-back dining chair, cream', 'curved chair'], ['tub', 'Tub dining chair, cream', 'tub dining chair'],
    ['parsons', 'Tall upholstered chair, olive', 'olive chair'], ['cloud', 'Rounded bouclé chair, wood legs', 'boucle dining chair'],
    ['cane', 'Oval cane-back chair', 'cane chair'], ['wood', 'Wood chair with rail back', 'wood chair'], ['ladder', 'Black ladder-back chair', 'ladder back chair'],
    ['shell', 'Moulded white chair, wood legs', 'moulded chair'], ['woven', 'Woven rattan dining chair', 'rattan chair'],
    ['bucket', 'Leather bucket chair', 'leather dining chair'], ['sled', 'Black leather chair, metal frame', 'black leather chair']]) {
    dine(name, 0.52, 0.55, { base: '', chair }, words);
  }
  f('Shaker sink cabinet with farmhouse sink', 'sinkbase', 0.9, 0.61, 'farmhouse sink|shaker sink');
  f('Shaker cooktop cabinet', 'hobbase', 0.9, 0.61, 'shaker cooktop|gas cooktop cabinet');
  f('Shaker drawer base, 60 cm', 'drawerbase', 0.6, 0.61, 'drawer base');
  f('Oak oven tower, double oven', 'oventower', 0.75, 0.65, 'oven tower|double oven');
  f('Fridge in an oak surround', 'fridgesurround', 1.05, 0.7, 'panelled fridge|fridge surround');
  f('Shaker glass wall cabinet', 'glasscab', 0.9, 0.34, 'glass cabinet', { lift: 1.45, tall: 0.8 });
  f('Oak and plaster range hood', 'oakhood', 1.0, 0.5, 'oak hood|plaster hood', { lift: 1.6, tall: 0.95 });
  f('Backsplash, subway tile', 'splashtile', 1.8, 0.02, 'backsplash|splashback|subway tile', { lift: 0.9, tall: 0.5 });
  f('Backsplash, marble slab', 'splashslab', 1.8, 0.02, 'marble backsplash', { lift: 0.9, tall: 0.5 });
  f('Backsplash, zellige squares', 'splashzellige', 1.8, 0.02, 'zellige|zellige backsplash', { lift: 0.9, tall: 0.5 });
  f('Backsplash, vertical ivory tile', 'splashvert', 1.8, 0.02, 'vertical subway tile|ivory tile|handmade tile', { lift: 0.9, tall: 0.5 });
  f('Countertop, marble slab', 'worktopslab', 1.8, 0.63, 'countertop|worktop slab', { lift: 0.86, tall: 0.04 });
  f('Kitchen tap, brass gooseneck', 'kitchentap', 0.14, 0.26, 'tap|faucet', { lift: 0.9 });
  f('Chimney hood, stainless', 'chimneyhood', 0.9, 0.5, 'chimney hood|exhaust hood|stainless hood', { lift: 1.55 });
  f('Open oak shelves', 'oakshelves', 1.0, 0.28, 'oak shelves|open shelves', { lift: 1.4 });
  f('Brass dome pendant', 'brasspendant', 0.3, 0.3, 'brass pendant', { lift: 1.7, tall: 0.75 });
  f('Soffit', 'soffit', 1.8, 0.4, 'soffit|bulkhead', { lift: 2.1, tall: 0.3 });
  f('Under-cabinet light strip', 'underlight', 0.9, 0.08, 'under cabinet light', { lift: 1.37, tall: 0.025 });
  f('Wall outlet', 'outlet', 0.075, 0.015, 'outlet|socket', { lift: 1.1, tall: 0.115 });
  f('Branching chandelier, black', 'branchlight', 1.3, 1.0, 'branch chandelier|black chandelier', { lift: 1.45, tall: 1.0 });
  f('Slat wall panel, oak', 'slatwall', 1.8, 0.05, 'slat wall|wood slats|fluted panel', { tall: 2.4 });
  f('Slat wall panel, dark green', 'slatwall', 1.8, 0.05, 'green slat wall', { tall: 2.4 });
  f('Reeded glass cabinet, black frame', 'reededcab', 0.9, 0.36, 'glass cabinet|reeded|fluted glass', { lift: 1.4, tall: 0.95 });
  f('Kitchen tap, black gooseneck', 'blacktap', 0.14, 0.26, 'black tap', { lift: 0.9 });
  for (const [name, faucet, tap] of [['Kitchen tap, pull-down, chrome', 'pulldown', 'chrome'], ['Kitchen tap, pull-down, brushed nickel', 'pulldown', 'nickel'], ['Kitchen tap, pull-down, matte black', 'pulldown', 'black'],
    ['Kitchen tap, spring spout, stainless', 'spring', 'nickel'], ['Kitchen tap, spring spout, matte black', 'spring', 'black'], ['Kitchen tap, square, chrome', 'square', 'chrome'], ['Kitchen tap, square, matte black', 'square', 'black'],
    ['Kitchen tap, low single lever, chrome', 'lever', 'chrome'], ['Kitchen tap, bridge, brass', 'bridge', 'brass'], ['Kitchen tap, bridge, brushed nickel', 'bridge', 'nickel'], ['Kitchen tap, two pillar taps, chrome', 'pillar', 'chrome'],
    ['Basin tap, single hole, chrome', 'basin', 'chrome'], ['Basin tap, single hole, matte black', 'basin', 'black'], ['Basin tap, tall for a vessel basin, brass', 'vessel', 'brass'], ['Basin tap, widespread, brushed nickel', 'widespread', 'nickel'],
    ['Basin tap, widespread, brass', 'widespread', 'brass'], ['Basin tap, waterfall, chrome', 'waterfall', 'chrome']]) {
    f(name, 'tapset', 0.14, 0.26, `tap|faucet|${name.toLowerCase().replace(/,/g, '')}`, { unit: { faucet, tap }, lift: 0.9 });
  }
  f('Dining chair, black, curved back', 'wishchair', 0.52, 0.52, 'black chair|wishbone chair');
  f('Dining chair, tall upholstered back', 'diningtall', 0.5, 0.56, 'high back dining chair|upholstered chair');
  f('Dining chair, low curved back', 'diningcurve', 0.56, 0.54, 'low back dining chair|curved dining chair');
  f('Coffee table, round pedestal, oak', 'pedtable', 0.85, 0.85, 'pedestal coffee table', { tall: 0.4 });
  f('Coffee table, round pedestal, white', 'pedtable', 1.0, 1.0, 'white coffee table', { tall: 0.34 });
  f('Floor opening with railing', 'floorvoid', 2.0, 2.0, 'void|double height|floor opening|cutout');
  f('Floor opening, no railing', 'floorhole', 1.5, 1.5, 'floor hole');
  item('Floor extension over stairs', 'floorover', 1.0, 1.0, { style: 'floorfill', ...typed('extend floor|floor over stairs|floor extension') });
  item('Gable window wall, black frame', 'window', 4.0, 0, { style: 'gablewall', words: ['gable window', 'glass wall', 'window wall'] });
  f('Leather sofa, cognac', 'leathersofa', 2.3, 0.95, 'leather sofa|cognac sofa|tan sofa');
  f('Leather sectional, cognac', 'leathersectional', 2.9, 1.75, 'leather sectional|leather corner sofa');
  f('Rug, charcoal, patterned', 'charcoalrug', 3.0, 2.2, 'patterned rug|charcoal rug|black rug');
  f('Rug, green wave runner', 'waverug', 0.85, 2.4, 'green rug|wave rug');
  f('Black dome pendant', 'domependant', 0.42, 0.42, 'dome pendant', { lift: 1.7, tall: 0.7 });
  f('Black linear pendant with bulbs', 'linearpendant', 1.2, 0.18, 'linear pendant|island light', { lift: 1.75, tall: 0.65 });
  const pendantWords = (more) => `${more}|pendant|hanging light`;
  for (const [name, style, w, words, lift] of [
    ['Island pendants, three black domes', 'pdblack', 1.5, 'island light|island pendants|black pendants', 1.65],
    ['Island pendants, three brass domes', 'pdbrass', 1.5, 'island light|island pendants|brass pendants', 1.65],
    ['Island pendants, three opal globes', 'pdopal', 1.5, 'island light|island pendants|globe pendants', 1.65],
    ['Island pendants, three clear globes', 'pdglobe', 1.5, 'island light|island pendants|glass pendants', 1.65],
    ['Island pendants, three fluted glass', 'pdflute', 1.5, 'island light|island pendants|fluted pendant|reeded', 1.65],
    ['Island pendants, three black lanterns', 'pdlantern', 1.6, 'island light|island pendants|lantern pendants|farmhouse', 1.65],
    ['Island pendants, three black cylinders', 'pdcyl', 1.4, 'island light|island pendants|cylinder pendants', 1.6],
    ['Island light, brass rod with opal globes', 'pdglobebar', 1.3, 'island light|linear chandelier|globe bar', 1.75],
    ['Island light, long linen shade', 'pdshade', 1.2, 'island light|linear shade|dining light', 1.75],
    ['Island light, slim lit bar', 'pdbar', 1.4, 'island light|linear light|led bar', 1.75],
  ]) f(name, style, w, style === 'pdbar' ? 0.08 : style === 'pdshade' ? 0.34 : style === 'pdglobebar' ? 0.18 : style === 'pdlantern' ? 0.3 : style === 'pdcyl' ? 0.16 : 0.3, pendantWords(words), { lift, tall: 0.75 });
  for (const [name, style, w, words, lift] of [
    ['Pendant, sage green dome', 'pdsage', 0.4, 'green pendant', 1.7],
    ['Pendant, opal globe', 'pdopal', 0.35, 'globe pendant|milk glass', 1.7],
    ['Pendant, clear glass globe', 'pdglobe', 0.35, 'glass globe pendant', 1.7],
    ['Pendant, fluted glass bell', 'pdflute', 0.3, 'fluted pendant|reeded glass light', 1.7],
    ['Pendant, woven rattan bell', 'pdrattan', 0.5, 'rattan pendant|woven light|boho', 1.6],
    ['Pendant, pleated linen shade', 'pdpleat', 0.45, 'pleated pendant|linen light', 1.7],
    ['Pendant, black glass lantern', 'pdlantern', 0.32, 'lantern|entry light', 1.6],
    ['Pendant, white dome lined in brass, on a chain', 'pdbrassdome', 0.46, 'white pendant|chain pendant|dome', 1.75],
    ['Pendant, opal schoolhouse on a brass rod', 'pdschool', 0.32, 'schoolhouse|milk glass|opal pendant', 1.75],
  ]) f(name, style, w, w, pendantWords(words), { lift, tall: 0.75 });
  f('Built-in bookcase wall, books and art', 'builtinshelves', 2.4, 0.4, 'built in bookcase|bookcase wall|library wall');
  f('Bookcase, brass frame, books and art', 'brassshelves', 1.6, 0.42, 'brass bookcase|etagere');
  f('Pantry wall, shaker doors to the ceiling', 'pantrywall', 3.0, 0.62, 'pantry cupboards|tall cabinet wall', { cab: 'ceiling' });
  f('Pantry wall with double oven', 'ovenwall', 3.0, 0.62, 'oven wall|double oven', { cab: 'ceiling' });
  f('Fridge freezer, steel, with freezer drawers', 'steelfridge', 0.92, 0.75, 'steel fridge');
  f('Chimney hood, flat steel canopy', 'flathood', 0.9, 0.5, 'flat hood', { lift: 1.55 });
  f('Shower screen, glass and brass', 'showerdoor', 0.85, 0.12, 'shower door|glass shower door');
  f('Double sink cabinet with spring tap', 'doublesink', 0.9, 0.61, 'double sink');
  f('Vanity, black, brass handles', 'drawervanity', 1.2, 0.55, 'black vanity');
  f('Bunk beds with drawer stairs', 'stairbunk', 2.55, 1.05, 'bunk bed with stairs');
  f('Bunk beds with play tower and slide', 'towerbunk', 3.1, 2.3, 'bunk bed with slide');
  f('Floor lamp, jointed, black and brass', 'jointlamp', 0.32, 1.0, 'reading lamp');
  f('Waterfall island, marble and oak', 'waterfall', 2.6, 1.1, 'waterfall island|marble island');
  f('Tall pantry cabinet, four doors', 'larder4', 0.9, 0.6, 'tall cabinet|pantry');
  f('Open larder with stocked shelves', 'openlarder', 0.9, 0.6, 'larder|open pantry');
  f('Larder wall, full-height pantry cabinets', 'larderwall', 2.4, 0.62, 'larder wall|pantry wall');
  f('Shaker island with marble top', 'shakerisland', 2.6, 1.0, 'shaker island|oak island');
  // cabinets to any width, with the fronts chosen afterwards
  const unit = (name, w, d, words, set, more = {}) => f(name, 'kunit', w, d, words, { unit: set, ...more });
  unit('Cabinet, drawers, any width', 0.6, 0.61, 'drawer cabinet|drawers cabinet', { kind: 'base', front: 'drawers' });
  unit('Cabinet, doors, any width', 0.9, 0.61, 'door cabinet', { kind: 'base', front: 'doors' });
  unit('Cabinet, drawer over doors', 0.9, 0.61, 'drawer and door cabinet', { kind: 'base', front: 'combo' });
  unit('Sink cabinet with drawers', 0.9, 0.61, 'sink cabinet|sink drawers', { kind: 'base', front: 'drawers', drawers: 2, sink: 'under' });
  unit('Sink cabinet with wide doors', 0.9, 0.61, 'sink cupboard', { kind: 'base', front: 'wide', sink: 'under' });
  unit('Wall cabinet, any width', 0.9, 0.35, 'upper cabinet', { kind: 'wall', front: 'doors' }, { lift: 1.45, tall: 0.75 });
  unit('Pantry wall, drawers below, doors above', 2.4, 0.62, 'built in pantry|pantry with drawers', { kind: 'tall', front: 'combo' }, { cab: 'ceiling' });
  const island = (name, words, set, d = 1.1) => f(name, 'kisland', 2.4, d, words, { isle: set });
  island('Peninsula with seating', 'peninsula|breakfast peninsula|return with stools', { seat: 0.3, ends: 'open', join: 'left' });
  island('Island, waterfall edges', 'waterfall|island with waterfall', { seat: 0.3, ends: 'fall' });
  island('Island with seating overhang', 'breakfast bar island|seating island', { seat: 0.3, ends: 'open' });
  island('Island with seating and closed sides', 'island with side panels', { seat: 0.35, ends: 'panels' }, 1.15);
  unit('Filler panel, closes a gap', 0.0762, 0.61, 'filler|filler panel|scribe filler|cabinet filler|spacer', { kind: 'base', front: 'filler' });
  unit('Appliance garage on the countertop', 0.6096, 0.4064, 'appliance garage|appliance cupboard|tambour cupboard|toaster cupboard', { kind: 'wall', front: 'garage' }, { lift: 0.9144, tall: 0.4572 });
  unit('Pull-out pantry cabinet', 0.4572, 0.61, 'pull out pantry|pantry pull out|slide out pantry|tall pull out', { kind: 'tall', front: 'pullout' }, { tall: 2.13 });
  unit('Integrated fridge cabinet, matching doors', 0.9144, 0.62, 'integrated fridge|panel ready fridge|built in fridge|hidden fridge|paneled fridge', { kind: 'tall', front: 'fridge' }, { tall: 2.13 });
  unit('Fluted cabinet, doors, any width', 0.9, 0.62, 'fluted cabinet|reeded cabinet', { kind: 'base', front: 'doors' }, { front: 'fluted' });
  unit('Frosted glass wall cabinet', 0.9, 0.35, 'frosted glass cabinet', { kind: 'wall', front: 'doors' }, { lift: 1.45, tall: 0.75, front: 'frosted' });
  f('Fluted island, waterfall edges', 'kisland', 2.4, 1.1, 'fluted island|reeded island', { isle: { seat: 0.3, ends: 'fall' }, front: 'fluted' });
  f('Fluted marble island', 'kisland', 2.4, 1.1, 'fluted marble island|fluted stone island', { isle: { seat: 0.3, ends: 'fall' }, front: 'flutedmarble' });
  f('Fluted sideboard', 'sideboard', 1.6, 0.45, 'fluted sideboard|reeded sideboard', { front: 'fluted' });
  item('Wardrobe with mirror doors', 'wardrobe', 1.8, 0.6, { front: 'mirror', words: ['mirrored wardrobe', 'mirror closet'] });
  f('Counter stool, cream and brass', 'creamstool', 0.45, 0.48, 'cream stool|counter stool');
  f('Bar stool', 'stool', 0.4, 0.4, 'stool|bar stool');
  f('Breakfast bar with stools', 'bar', 2.0, 1.0, 'breakfast bar|bar');
  f('Dining booth', 'booth', 1.3, 1.7, 'booth');
  f('Sideboard', 'sideboard', 1.6, 0.45, 'sideboard|buffet');
  f('Cabinet', 'cabinet', 1.0, 0.45, 'cabinet|cupboard|china cabinet');
  f('Wine rack', 'winerack', 0.9, 0.35, 'wine rack');
  f('Serving cart', 'cart', 0.85, 0.5, 'bar cart');
  f("Dining chair, round back, dark green, metal legs", 'appliance', 0.584, 0.613, "green dining chair|round back chair");
  f("Tub dining chair, dark green bouclé", 'appliance', 0.584, 0.613, "tub chair|green chair|boucle chair");
  f("Dining chair, patterned fabric, walnut shell", 'appliance', 0.623, 0.654, "walnut chair|patterned chair|fabric dining chair");
  f("Dining chair, cream bouclé, dark wood legs", 'appliance', 0.544, 0.544, "boucle chair|cream dining chair|curved back chair");
  f("Dining chair, round bouclé back, black legs", 'appliance', 0.501, 0.584, "round back chair|boucle chair|shell chair");
  f("Dining chair, walnut frame, cream seat", 'appliance', 0.781, 0.815, "walnut chair|wood dining chair");
  f("Dining chair, dark wood, tall slatted back", 'appliance', 0.55, 0.555, "tall back chair|slatted chair|wood dining chair");
  item('Dining set, oak table, six grey chairs', 'table', 3.241, 2.447, { style: 'chairs', look: 'oak6', ...typed("dining set|dining table and chairs|oak dining set") });
  f("Dining table, oak, carved top, 2 m", 'appliance', 2.01, 1.07, "dining table|oak table|wood table");
  f("Sideboard, dark wood on a brass frame, 2.4 m", 'appliance', 2.4, 0.45, "sideboard|credenza|media console|tv unit");
  item('Bistro set, round table, two rattan chairs', 'table', 2.381, 0.898, { style: 'chairs', look: 'bistro2', ...typed("bistro set|cafe table|small dining set") });
  f("Dining armchair, walnut, open curved arms", 'appliance', 0.713, 0.77, "carver chair|dining armchair|walnut armchair");
  item('Dining set, dark wood, six oval-back chairs', 'table', 1.71, 2.666, { style: 'chairs', look: 'oval6', ...typed("dining set|oval back chairs|traditional dining set") });
  item('Dining set, dark wood table, white chairs', 'table', 1.844, 2.795, { style: 'chairs', look: 'white6', ...typed("dining set|white dining chairs") });
  f("Dining armchair, woven frame, cream seat", 'appliance', 0.579, 0.535, "woven chair|rattan dining chair");
  item('Dining set, rough wood table, pale chairs', 'table', 1.975, 1.525, { style: 'chairs', look: 'slab6', ...typed("dining set|farmhouse table|rustic dining") });
  item('Dining set, grey top, six white chairs', 'table', 2.39, 1.7, { style: 'chairs', look: 'glass6', ...typed("dining set|six seat dining|large dining table") });

  group = 'Office';
  item('Desk and chair', 'table', 1.4, 1.2, { style: 'desk', ...typed('desk') });
  item('Desk, no chair', 'table', 1.4, 0.7, { style: 'desk' });
  item('Small desk, no chair', 'table', 1.0, 0.6, { style: 'desk' });
  f('L-shaped desk, no chair', 'ldesk', 1.8, 1.6, 'l desk without chair', { noChairs: true });
  f('Executive desk, no chairs', 'execdesk', 2.0, 1.7, 'executive desk without chairs', { noChairs: true });
  f('Built-in desk, no chair', 'builtindesk', 2.4, 1.2, 'built in desk without chair', { noChairs: true });
  item('Small desk and chair', 'table', 1.0, 1.1, { style: 'desk' });
  f('L-shaped desk', 'ldesk', 1.8, 1.6, 'l desk|corner desk');
  f('Executive desk', 'execdesk', 2.0, 1.7, 'executive desk');
  f('Standing desk', 'standdesk', 1.4, 0.7, 'standing desk');
  f('Drafting table', 'drafting', 1.5, 0.95, 'drafting table');
  f('Office chair', 'office', 0.65, 0.65, 'office chair');
  f('Guest chair', 'swivel', 0.6, 0.6, 'guest chair');
  f('Conference table for 8', 'conference', 2.8, 1.9, 'conference table');
  f('Round meeting table', 'roundset', 2.0, 2.0, 'meeting table');
  f('Cubicle', 'cubicle', 1.8, 1.8, 'cubicle');
  f('Reception desk', 'reception', 2.4, 1.3, 'reception|reception desk');
  f('Filing cabinet', 'filing', 0.45, 0.6, 'filing cabinet|filing');
  f('Lateral file', 'sideboard', 0.9, 0.5, 'lateral file');
  f('Printer', 'printer', 0.6, 0.55, 'printer');
  f('Copier', 'copier', 1.0, 0.7, 'copier');
  f('Laser printer', 'printer', 0.45, 0.45, 'laser printer', { unit: { kind: 'laser' } });
  f('Whiteboard', 'whiteboard', 1.8, 0.1, 'whiteboard', { lift: 0.9 });
  f('Server rack', 'server', 0.6, 1.0, 'server|server rack');
  f('Lockers', 'lockers', 1.8, 0.5, 'lockers|locker');
  f('Safe', 'safe', 0.6, 0.6, 'safe');
  f('Water cooler', 'watercooler', 0.35, 0.35, 'water cooler');
  f("Laptop, open", 'appliance', 0.364, 0.32, "laptop|computer|notebook");
  f("Office chair, pale grey, on castors", 'appliance', 0.737, 0.712, "office chair|desk chair|swivel chair");
  f("Desk lamp, white dome, long arm", 'appliance', 0.456, 0.29, "desk lamp|reading lamp|lamp");
  f("Desktop computer with keyboard and mouse", 'appliance', 0.555, 0.371, "computer|desktop computer|monitor|imac");
  f("Office chair, white upholstered swivel", 'appliance', 0.725, 0.743, "office chair|white desk chair|swivel chair");

  group = 'Kitchen';
  item('Counter', 'counter', 2.0, 0.6, typed('counter|worktop'));
  item('Short counter', 'counter', 0.9, 0.6);
  item('Long counter', 'counter', 3.0, 0.6);
  item('L-shaped counter', 'counter', 2.4, 1.8, { style: 'l', ...typed('l counter') });
  f('U-shaped counter', 'ucounter', 3.0, 2.2, 'u counter');
  item('Island', 'counter', 1.8, 0.9, { style: 'island', ...typed('island') });
  f('Island with stools', 'bar', 2.4, 1.3, 'kitchen island');
  f('Shaker base cabinet, 100 cm', 'basecab', 0.99, 0.61, 'shaker cabinet');
  f('Shaker base cabinet, 80 cm, wide', 'basecab', 0.8, 0.61, 'shaker cabinet');
  f('Shaker base cabinet, 80 cm', 'basecab', 0.8, 0.61, 'shaker cabinet');
  f('Shaker base cabinet, 60 cm', 'basecab', 0.6, 0.61, 'shaker cabinet');
  f('Shaker base cabinet, 45 cm', 'basecab', 0.45, 0.61, 'shaker cabinet');
  f('Shaker base cabinet, 40 cm', 'basecab', 0.4, 0.61, 'shaker cabinet');
  f('Shaker wall cabinet, 70 cm', 'wallcab', 0.7, 0.34, 'shaker cabinet', { lift: 1.45, tall: 0.75 });
  f('Shaker wall cabinet, 110 cm', 'wallcab', 1.1, 0.34, 'shaker cabinet', { lift: 1.45, tall: 0.75 });
  f('Shaker tall cabinet, 60 cm', 'pantry', 0.6, 0.62, 'shaker cabinet');
  f('Base cabinet', 'basecab', 0.6, 0.6, 'base cabinet');
  f('Wall cabinet', 'wallcab', 0.9, 0.35, 'wall cabinet|upper cabinet', { lift: 1.4 });
  f('Corner cabinet', 'cornercab', 0.9, 0.9, 'corner cabinet');
  f('Pantry cabinet', 'pantry', 0.9, 0.6, 'pantry cabinet');
  item('Cooker', 'stove', 0.6, 0.6, typed('stove|cooker|oven'));
  f('Range, six burners', 'range', 0.9, 0.65, 'range');
  f('Cooktop', 'cooktop', 0.75, 0.52, 'cooktop|hob');
  f('Wall oven', 'walloven', 0.75, 0.65, 'wall oven');
  f('Range hood', 'hood', 0.9, 0.5, 'hood|range hood', { lift: 1.7 });
  item('Fridge', 'fridge', 0.7, 0.7, typed('fridge|refrigerator'));
  f("Refrigerator, grey, top freezer", 'appliance', 0.61, 0.63, "fridge|refrigerator");
  f("Fridge, white", 'appliance', 0.91, 0.69, "fridge|refrigerator");
  f("Panasonic NR-BW465XSVN fridge freezer", 'appliance', 0.67, 0.73, "fridge|refrigerator|panasonic");
  f("Fridge freezer, stainless steel", 'appliance', 0.6, 0.65, "fridge|refrigerator");
  f("Fridge, aluminium finish", 'appliance', 0.89, 0.72, "fridge|refrigerator");
  f("Bosch B36CD50SNS French door fridge", 'appliance', 0.91, 0.77, "fridge|refrigerator|bosch");
  f("Range hood, chimney, flat canopy", 'appliance', 0.9, 0.52, "range hood|hood|extractor", { lift: 1.52, keepReal: true });
  f("Cooktop, 77 cm", 'appliance', 0.77, 0.54, "cooktop|hob", { lift: 0.83, keepReal: true });
  f("Kitchen island, 3 m, with drawers", 'appliance', 3.0, 0.92, "island with hob");
  f("Bar stool, chrome", 'appliance', 0.46, 0.52, "bar stool|stool");
  f("Tall cabinet with built-in appliance, 60 cm", 'appliance', 0.6, 0.65, "tall cabinet with appliance");
  f("Kitchen tap, pull-down", 'appliance', 0.12, 0.13, "tap|faucet", { lift: 0.9, keepReal: true });
  f("Gas hob, 86 cm", 'appliance', 0.5, 0.86, "hob|cooktop|gas", { lift: 0.9, keepReal: true });
  f("Range hood, chimney, angled front", 'appliance', 0.9, 0.29, "range hood|hood|extractor", { lift: 1.45, keepReal: true });
  f("Built-in appliance, 57 cm, stainless", 'appliance', 0.57, 0.54, "built-in|appliance", { lift: 0.88, keepReal: true });
  f("Fridge freezer, black and white, with display", 'appliance', 0.91, 0.75, "fridge|refrigerator");
  f("Casserole pot, orange", 'appliance', 0.33, 0.35, "casserole|pot|cookware", { lift: 0.94, keepReal: true });
  f("Beer bottle, green", 'appliance', 0.1, 0.08, "beer|bottle", { lift: 0.9, keepReal: true });
  f("Pint glass", 'appliance', 0.09, 0.08, "pint|glass|beer", { lift: 0.9, keepReal: true });
  f("Wine bottles, red and white, with a glass", 'appliance', 0.35, 0.37, "wine|bottle", { lift: 0.66, keepReal: true });
  f("Chopping board with knife and tomato, and bowl", 'appliance', 0.45, 0.87, "chopping board|cutting board|bowl", { lift: 0.89, keepReal: true });
  f("Plate of cooked meat", 'appliance', 0.3, 0.3, "plate|meat|food", { lift: 0.9, keepReal: true });
  f("Saucepan with long handle", 'appliance', 0.27, 0.45, "saucepan|pan|cookware", { lift: 0.96, keepReal: true });
  f("Tray, 46 cm", 'appliance', 0.47, 0.47, "tray");
  f("Salt bowl", 'appliance', 0.1, 0.1, "salt|bowl");
  f("Pepper bowl", 'appliance', 0.11, 0.1, "pepper|bowl");
  f("Oil bottle with herb sprigs", 'appliance', 0.07, 0.07, "oil|bottle|herb");
  f("Olive oil bottle with olive", 'appliance', 0.07, 0.08, "olive oil|bottle");
  f("Oil and vinegar cruet", 'appliance', 0.09, 0.09, "cruet|oil|vinegar");
  f("Potted rosemary", 'appliance', 0.19, 0.21, "rosemary|plant|herb");
  f("Kitchen island with breakfast bar, 3.7 m, with hob", 'appliance', 1.15, 3.68, "island with hob");
  f("Bar stool, wooden legs", 'appliance', 0.46, 0.43, "stool|bar stool");
  f("Kitchen island with rail, 3.7 m, with hob", 'appliance', 1.15, 3.68, "island with hob");
  f("Low stool, wooden legs", 'appliance', 0.46, 0.47, "chair");
  f("Dinner plate", 'appliance', 0.3, 0.3, "plate");
  f("Knife, fork and spoon", 'appliance', 0.38, 0.39, "cutlery|fork|knife");
  f("Drinking glass", 'appliance', 0.12, 0.12, "glass");
  f("Kitchen, 4.5 m cabinet run with island, hood and stools", 'appliance', 5.6, 3.95, "whole kitchen");
  f("Open base cabinet, 80 cm", 'appliance', 0.8, 0.59, "open base cabinet");
  f("Base cabinet, 80 cm, with drawer opening", 'appliance', 0.8, 0.59, "base cabinet with drawer opening");
  f("Open base cabinet, 60 cm", 'appliance', 0.6, 0.59, "open base cabinet 60");
  f("Open base cabinet, 40 cm", 'appliance', 0.4, 0.59, "open base cabinet 40");
  f("Open base cabinet, 20 cm", 'appliance', 0.2, 0.37, "open base cabinet 20");
  f("Tall open cabinet, 50 cm", 'appliance', 0.5, 0.59, "tall open cabinet");
  f("Open wall cabinet, 70 cm", 'appliance', 0.7, 0.32, "open wall cabinet", { lift: 1.52, keepReal: true });
  f("Wall cabinet, 110 cm, with lift-up door", 'appliance', 1.1, 0.32, "wall cabinet with lift-up door", { lift: 1.52, keepReal: true });
  f("Base cabinet, 100 cm, with two drawers", 'appliance', 0.99, 0.48, "base cabinet with two drawers");
  f("Base cabinet, 45 cm, with shelves", 'appliance', 0.45, 0.46, "base cabinet with shelves");
  f("Island worktop with end panel, 3 m", 'appliance', 3.0, 0.9, "island worktop|countertop");
  f("Kitchen tap, spring spout", 'appliance', 0.12, 0.25, "spring tap|tap", { lift: 0.91, keepReal: true });
f("Range hood, steel, box chimney", 'appliance', 0.661, 0.488, "range hood|hood|extractor", { lift: 1.45, keepReal: true });
  f("Gas hob, four burners, 76 cm", 'appliance', 0.762, 0.503, "hob|cooktop|gas", { lift: 0.9, keepReal: true });
  f("Kitchen canisters with lids", 'appliance', 0.257, 0.15, "canister|jar|storage", { lift: 0.9, keepReal: true });
  f("Storage jar with wooden lid", 'appliance', 0.153, 0.152, "jar|canister|storage", { lift: 0.9, keepReal: true });
  f("Gas hob, four burners, 51 cm", 'appliance', 0.51, 0.7, "hob|cooktop|gas", { lift: 0.9, keepReal: true });
  f("Sink unit, single bowl, with spring tap", 'appliance', 0.617, 0.755, "kitchen sink|tap");
  f("Fridge freezer, tall, 60 cm", 'appliance', 0.6, 0.6, "fridge|refrigerator|freezer");
  f("Built-in oven in a cabinet, 60 cm", 'appliance', 0.602, 0.678, "oven|built-in oven|cabinet");
  f("Corner sink, stainless, double bowl", 'appliance', 0.733, 0.734, "corner sink|kitchen sink", { lift: 0.9, keepReal: true });
  f("Kitchen tap, swan neck, chrome", 'appliance', 0.176, 0.164, "tap|faucet", { lift: 0.9, keepReal: true });
f("Kitchen sink, double bowl, with spring tap", 'appliance', 0.46, 1.27, "kitchen sink|double sink|tap", { lift: 0.9, keepReal: true });
  f("Microwave oven", 'appliance', 0.612, 0.505, "microwave|oven", { lift: 0.9, keepReal: true });
  f("Fridge freezer, steel, with water dispenser", 'appliance', 0.97, 0.739, "fridge|refrigerator|freezer");
  f("Gas hob, five burners, 72 cm", 'appliance', 0.51, 0.721, "hob|cooktop|gas", { lift: 0.9, keepReal: true });
  f("Tray with two brown mugs", 'appliance', 0.507, 0.584, "tray|mug|mugs", { lift: 0.45, keepReal: true });
  f("Dishwasher, black, steel handle", 'appliance', 0.591, 0.64, "black dishwasher|steel dishwasher");
  f("Pot filler tap, folding arm, wall mounted", 'appliance', 0.274, 0.366, "pot filler|pot filler tap");
  f("Pot, black, round", 'appliance', 0.225, 0.225, "black pot|black vase");
  f('French door fridge', 'frenchfridge', 0.9, 0.8, 'french door fridge');
  f('Under-counter fridge', 'appliance', 0.6, 0.6, 'mini fridge');
  f('Freezer', 'freezer', 0.7, 0.7, 'freezer');
  f('Chest freezer', 'chest', 1.2, 0.7, 'chest freezer');
  item('Double sink', 'sink', 1.0, 0.5, { style: 'double', ...typed('double sink') });
  f('Kitchen sink with drainer', 'drainsink', 1.0, 0.5, 'kitchen sink');
  item('Square sink', 'sink', 0.55, 0.5, { style: 'square', ...typed('square sink') });
  item('Rectangular sink', 'sink', 0.8, 0.5, { style: 'square', ...typed('rectangular sink|rectangle sink') });
  item('Double square sink', 'sink', 1.0, 0.5, { style: 'doublesquare', ...typed('double square sink') });
  f('Dishwasher', 'dishwasher', 0.6, 0.6, 'dishwasher');
  f('Microwave', 'microwave', 0.55, 0.4, 'microwave');
  f('Wine cooler', 'winecooler', 0.6, 0.6, 'wine cooler');
  f('Ice maker', 'icemaker', 0.4, 0.6, 'ice maker');
  f('Trash pull-out', 'trashpull', 0.45, 0.6, 'trash pull out');
  f('Bin', 'bin', 0.4, 0.4, 'bin|trash');

  group = 'Bathroom';
  item('Toilet', 'toilet', 0.4, 0.7, typed('toilet|wc'));
  item('Skirted toilet', 'toilet', 0.39, 0.72, { style: 'skirted', ...typed('skirted toilet') });
  item('One-piece toilet', 'toilet', 0.4, 0.72, { style: 'onepiece', ...typed('one piece toilet') });
  item('Round-front toilet', 'toilet', 0.39, 0.66, { style: 'round', ...typed('round toilet|round front toilet') });
  item('Square toilet', 'toilet', 0.38, 0.68, { style: 'square', ...typed('square toilet') });
  item('Wall-hung toilet', 'toilet', 0.38, 0.56, { style: 'wall', ...typed('wall hung toilet') });
  item('Back-to-wall toilet', 'toilet', 0.37, 0.58, { style: 'back', ...typed('back to wall toilet') });
  item('Smart toilet', 'toilet', 0.42, 0.7, { style: 'smart', ...typed('smart toilet|bidet toilet') });
  item('Corner toilet', 'toilet', 0.55, 0.78, { style: 'corner', ...typed('corner toilet') });
  item('Squat toilet', 'toilet', 0.5, 0.65, { style: 'squat', ...typed('squat toilet') });
  f('Accessible toilet', 'adatoilet', 1.0, 0.75, 'accessible toilet');
  f('Bidet', 'bidet', 0.38, 0.6, 'bidet');
  f('Urinal', 'urinal', 0.4, 0.35, 'urinal');
  item('Basin', 'sink', 0.6, 0.45, typed('sink|basin'));
  item('Square basin', 'sink', 0.45, 0.45, { style: 'square', ...typed('square basin|square bathroom sink') });
  item('Rectangular basin', 'sink', 0.65, 0.42, { style: 'square', ...typed('rectangular basin|rectangle basin|rectangular bathroom sink') });
  item('Round basin', 'sink', 0.45, 0.45, { style: 'round', ...typed('round basin|round sink') });
  item('Vessel basin', 'sink', 0.42, 0.52, { style: 'vessel', ...typed('vessel basin|vessel sink') });
  item('Oval vessel basin', 'sink', 0.6, 0.48, { style: 'ovalvessel', ...typed('oval basin|oval sink') });
  item('Wall-hung basin', 'sink', 0.55, 0.42, { style: 'wallhung', ...typed('wall hung basin|wall hung sink') });
  item('Trough basin', 'sink', 1.2, 0.45, { style: 'trough', ...typed('trough sink|trough basin') });
  f('Pedestal basin', 'pedestal', 0.55, 0.45, 'pedestal sink');
  f('Corner basin', 'cornersink', 0.5, 0.5, 'corner sink');
  f('Bathroom vanity', 'basin', 0.9, 0.55, 'bathroom vanity');
  f('Double vanity', 'basins', 1.6, 0.55, 'double vanity');
  f('Vanity with square basin', 'basinrect', 0.9, 0.55, 'square vanity');
  f('Double vanity with square basins', 'basinsrect', 1.6, 0.55, 'double square vanity');
  f('Fluted vanity', 'basin', 0.9, 0.55, 'fluted vanity|reeded vanity', { front: 'fluted' });
  f('Fluted double vanity', 'basins', 1.6, 0.55, 'fluted double vanity|reeded double vanity', { front: 'fluted' });
  f('Fluted marble vanity', 'basinrect', 1.0, 0.55, 'fluted marble vanity|fluted stone vanity', { front: 'flutedmarble' });
  item('Bathtub', 'bath', 1.7, 0.75, typed('bath|bathtub|tub'));
  item('Freestanding bath', 'bath', 1.7, 0.8, { style: 'free' });
  item('Freestanding rectangular bath', 'bath', 1.7, 0.8, { style: 'softsquare', ...typed('rectangular bath|square bath') });
  item('Double-ended bath', 'bath', 1.8, 0.8, { style: 'double', ...typed('double ended bath') });
  item('Slipper bath', 'bath', 1.7, 0.78, { style: 'slipper', ...typed('slipper bath') });
  item('Clawfoot bath', 'bath', 1.7, 0.8, { style: 'claw', ...typed('clawfoot|clawfoot bath') });
  item('Round bath', 'bath', 1.5, 1.5, { style: 'round', ...typed('round bath'), round: true });
  item('Soaking tub', 'bath', 1.2, 1.0, { style: 'soak', ...typed('soaking tub') });
  f('Corner bath', 'cornerbath', 1.4, 1.4, 'corner bath');
  f('Whirlpool bath', 'whirlpool', 1.9, 1.1, 'whirlpool|jacuzzi');
  item('Shower', 'shower', 0.9, 0.9, typed('shower'));
  item('Corner shower', 'shower', 0.9, 0.9, { style: 'corner' });
  item('Neo-angle shower', 'shower', 1.0, 1.0, { style: 'neo', ...typed('neo angle shower') });
  item('Shower with bench', 'shower', 1.5, 0.9, { style: 'bench', ...typed('shower bench|shower with bench') });
  f('Walk-in shower', 'walkin', 1.8, 0.9, 'walk in shower');
  f('Round shower', 'roundshower', 1.0, 1.0, 'round shower');
  f('Linen cabinet', 'cabinet', 0.6, 0.45, 'linen cabinet');
  f('Medicine cabinet', 'wallcab', 0.6, 0.15, 'medicine cabinet', { lift: 1.3 });
  f('Towel rail', 'towelrail', 0.7, 0.12, 'towel rail', { lift: 1.0 });
  f('Grab bar', 'grabbar', 0.9, 0.1, 'grab bar', { lift: 0.85 });
  f('Sauna', 'sauna', 2.0, 1.8, 'sauna');
  f("Toilet, close-coupled, round seat", 'appliance', 0.387, 0.635, "close coupled toilet|two piece toilet");
  f("Round wall basin with tap and trap", 'appliance', 0.475, 0.494, "round basin|wall basin|wash basin");
  f("Vanity unit, wood top, dark front", 'appliance', 0.8, 0.5, "vanity unit|vanity|wood vanity");
  f("Towel radiator, chrome ladder", 'appliance', 0.528, 0.07, "towel radiator|towel warmer|heated towel rail");
  f("Shower column with rain head and hand shower", 'appliance', 0.276, 0.513, "shower column|rain shower|shower set");
  f("Soap dispenser, pump bottle", 'appliance', 0.071, 0.054, "soap dispenser|soap pump");
  f("Tissue box, square", 'appliance', 0.072, 0.072, "tissue box|tissues|kleenex");
  f("Basin tap, tall single lever", 'appliance', 0.086, 0.279, "basin tap|bathroom tap|vessel tap");
  f("Bathtub, freestanding, oval, with overflow", 'appliance', 1.502, 0.702, "freestanding tub|freestanding bath|oval bathtub");
  f("Basin, rectangular, countertop", 'appliance', 0.6, 0.4, "countertop basin|rectangular basin|vessel basin");
  f("Towel rail with white towels", 'appliance', 0.503, 0.115, "towel rail|towel bar|hand towels");
  f("Wall basin tap, brushed brass", 'appliance', 0.175, 0.21, "wall tap|brass tap|wall mounted tap", { lift: 0.95, keepReal: true });
  f("Double trough basin, white stone, 2.2 m", 'appliance', 2.232, 0.46, "double basin|trough basin|double sink top");
  f("Double vanity, white, with two mirrors, 1.83 m", 'appliance', 1.83, 0.716, "white double vanity|vanity with mirrors|double sink vanity");
  f("Bathroom tray with soap bottles and a plant", 'appliance', 0.57, 0.551, "bathroom tray|toiletries|soap bottles");
  f("Shower door, glass, 85 cm", 'appliance', 0.847, 0.057, "shower door|glass shower door|shower screen");
  f("Toiletry bottles and jars, set of six", 'appliance', 0.373, 0.104, "toiletry bottles|lotion bottles|bathroom bottles");
  f("Toilet, one-piece, seat lid up", 'appliance', 0.403, 0.712, "toilet seat up|open toilet");
  f("Toilet, one-piece, long bowl", 'appliance', 0.449, 0.72, "elongated toilet|one piece toilet");
  f("Toilet, two-piece, top button", 'appliance', 0.453, 0.69, "two piece button toilet|dual flush toilet");
  f("Toilet, smart, with bidet seat, no cistern", 'appliance', 0.422, 0.668, "smart toilet|bidet toilet|japanese toilet");
  f("Toilet, slim, tall cistern", 'appliance', 0.313, 0.543, "slim toilet|narrow toilet|compact toilet");
  f("Toilet, square, modern", 'appliance', 0.284, 0.538, "square toilet|modern toilet");
  f("Toilet, rounded cistern", 'appliance', 0.37, 0.7, "rounded toilet|curved toilet");
  f("Toilet, classic two-piece", 'appliance', 0.494, 0.725, "classic toilet|traditional toilet");
  f("Toilet, one-piece, low cistern", 'appliance', 0.47, 0.733, "low toilet");
  f("Toilet, round front, side lever", 'appliance', 0.379, 0.456, "round front toilet|lever toilet");
  f("Toilet, wall-hung, with flush plate and brush", 'appliance', 0.837, 0.501, "wall hung toilet set|concealed cistern toilet", { lift: 0.1, keepReal: true });
  f("Toilet bowl, wall-hung", 'appliance', 0.36, 0.545, "wall hung toilet|floating toilet", { lift: 0.1, keepReal: true });
  f("Urinal, wall-mounted", 'appliance', 0.344, 0.384, "urinal", { lift: 0.2, keepReal: true });
  f("Pedestal basin, wide ledge", 'appliance', 0.532, 0.461, "pedestal basin|pedestal sink");
  f("Pedestal basin, oval, three tap holes", 'appliance', 0.46, 0.397, "oval pedestal basin");
  f("Pedestal basin, classic square", 'appliance', 0.61, 0.442, "classic pedestal basin|victorian basin");
  f("Console basin on brass legs, with tap", 'appliance', 0.61, 0.419, "console basin|brass leg basin|washstand");
  f("Wall basin with black tap and towel bar", 'appliance', 0.5, 0.3, "black tap basin|wall hung basin", { lift: 0.62, keepReal: true });
  f("Basin, round stone bowl", 'appliance', 0.418, 0.355, "stone basin|bowl basin|vessel sink", { lift: 0.85, keepReal: true });
  f("Vanity, floating, oak, with basin and tap", 'appliance', 1.026, 0.486, "floating vanity|oak vanity", { lift: 0.3, keepReal: true });
  f("Vanity, floating, black, with basin and tap", 'appliance', 0.826, 0.486, "black vanity|black floating vanity", { lift: 0.3, keepReal: true });
  f("Vanity, dark wood, marble top and basin", 'appliance', 0.914, 0.559, "marble top vanity|dark vanity");
  f("Vanity, black, four drawers, brass handles", 'appliance', 1.303, 0.512, "vanity with drawers|brass handle vanity");
  f("Shower column, black, rain head", 'appliance', 0.355, 0.617, "black shower|rain shower|shower column", { lift: 0.7, keepReal: true });
  f("Towel rail with a black towel", 'appliance', 0.51, 0.102, "black towel rail|black towel", { lift: 0.9, keepReal: true });
  f("Wall tap and mixer, black", 'appliance', 0.205, 0.169, "black wall tap|wall mixer", { lift: 0.95, keepReal: true });
  f("Wall tap and mixer, brass", 'appliance', 0.205, 0.201, "brass tap|brass wall tap", { lift: 0.95, keepReal: true });

  group = 'Laundry and utility';
  f('Washing machine', 'washer', 0.69, 0.8, 'washer|washing machine');
  f('Dryer', 'dryer', 0.69, 0.8, 'dryer');
  f('Washing machine, graphite', 'washer', 0.69, 0.8, 'graphite washer|black washer', { fill: '#55585d' });
  f('Dryer, graphite', 'dryer', 0.69, 0.8, 'graphite dryer|black dryer', { fill: '#55585d' });
  f('Washing machine, top load', 'washertop', 0.69, 0.7, 'top load washer|top loader');
  f('Dryer, top console', 'dryertop', 0.74, 0.72, 'top console dryer');
  f('Stacked washer and dryer', 'washstack', 0.69, 0.82, 'stacked washer|stacked washer and dryer');
  f('Wash tower', 'washtower', 0.69, 0.82, 'wash tower|laundry tower');
  f('Wash tower, graphite', 'washtower', 0.69, 0.82, 'graphite wash tower|black wash tower', { fill: '#55585d' });
  f('Laundry centre, top load', 'washcentre', 0.69, 0.79, 'laundry centre|laundry center');
  f('Washer and dryer, side by side', 'washpair', 1.4, 0.8, 'washer and dryer|laundry pair');
  f('Washer and dryer on pedestals', 'washpedestal', 1.4, 0.8, 'washer pedestals|pedestal washer and dryer');
  f('Laundry sink', 'laundrysink', 0.635, 0.584, 'laundry sink|utility sink|laundry tub', { tall: 0.875 });
  f('Ironing board', 'ironing', 1.3, 0.35, 'ironing board');
  f('Drying rack', 'dryrack', 1.2, 0.6, 'drying rack');
  f('Drying tower, three tiers', 'dryrack', 0.75, 0.6, 'drying tower|tiered airer', { unit: { kind: 'tower' } });
  f('Ceiling pulley airer', 'dryrack', 1.4, 0.55, 'pulley airer|ceiling airer|clothes airer', { unit: { kind: 'wall' }, lift: 1.9 });
  f('Ironing board with iron', 'ironing', 1.3, 0.35, 'ironing station', { unit: { kind: 'iron' } });
  f('Tabletop ironing board', 'ironing', 0.75, 0.3, 'small ironing board', { unit: { kind: 'table' } });
  f('Wall-mounted ironing cabinet', 'ironing', 0.45, 1.05, 'fold down ironing board', { unit: { kind: 'wall' }, lift: 0.72 });
  f('Steam iron', 'iron', 0.35, 0.2, 'iron|clothes iron', { lift: 0.9 });
  f('Water heater', 'heater', 0.55, 0.55, 'heater|water heater|boiler');
  f('Water softener', 'softener', 0.45, 0.45, 'water softener');
  f('Tankless water heater', 'tankless', 0.45, 0.25, 'tankless|on demand heater', { lift: 1.2 });
  f('Main water shutoff', 'shutoff', 0.25, 0.15, 'water shutoff|main valve', { lift: 0.5 });
  f('Sump pit', 'sump', 0.5, 0.5, 'sump|sump pump');
  f('Shoe rack', 'shoerack', 0.9, 0.35, 'shoe rack|shoes');
  f('Shoe rack, black metal tiers', 'shoerack', 0.8, 0.33, 'metal shoe rack', { unit: { kind: 'metal' } });
  f('Shoe bench with cushion', 'shoerack', 1.0, 0.36, 'shoe bench|entry bench', { unit: { kind: 'bench' } });
  f('Shoe cabinet, tip-out fronts', 'shoerack', 0.8, 0.28, 'shoe cabinet', { unit: { kind: 'cabinet' } });
  f('Storage shelving', 'closetshelf', 1.5, 0.5, 'shelving');
  f('Broom cupboard', 'cabinet', 0.6, 0.6, 'broom cupboard');
  f('Vacuum', 'vacuum', 0.33, 0.39, 'vacuum|upright vacuum|ball vacuum|dyson');
  f('Cordless stick vacuum', 'vacuum', 0.25, 0.28, 'stick vacuum|cordless vacuum|dyson', { unit: { kind: 'stick' } });
  for (const [colour, label] of [['gold', ''], ['purple', ', purple'], ['red', ', red'], ['blue', ', blue']]) f(`Cordless vacuum hanging on its wall dock${label}`, 'vacuum', 0.33, 0.28, `hanging vacuum|wall mounted vacuum|vacuum dock|dyson|dyson hanging|cordless vacuum ${colour}`, { unit: { kind: 'walldock', colour } });
  f('Cordless vacuum on a floor stand with tools', 'vacuum', 0.31, 0.31, 'vacuum stand|floor dock|dyson|dyson stand|cordless vacuum', { unit: { kind: 'stand' } });
  f('Handheld vacuum on a wall bracket', 'vacuum', 0.15, 0.51, 'handheld vacuum|car vacuum|dust buster|dyson|dyson handheld', { unit: { kind: 'handheld' }, lift: 1.0 });
  f('Canister vacuum', 'vacuum', 0.6, 0.6, 'canister vacuum', { unit: { kind: 'canister' } });
  f('Shop vacuum', 'vacuum', 0.45, 0.45, 'wet dry vacuum|shop vac', { unit: { kind: 'shop' } });
  f('Robot vacuum', 'robovac', 0.35, 0.35, 'robot vacuum|roomba');
  f('Robot vacuum with self-emptying dock', 'robovac', 0.35, 0.53, 'robot vacuum dock|self emptying|roomba dock', { unit: { dock: true } });
  f("Round laundry basket, wooden slats", 'appliance', 0.42, 0.402, "basket|laundry basket");
  f("Washing machine, front loading, steel", 'washer', 0.686, 0.813, "front loader|steel washing machine", { fill: '#b4aea5' });

  group = 'Heating and cooling';
  f('Radiator', 'radiator', 1.0, 0.12, 'radiator');
  f('Baseboard heater', 'baseboard', 1.5, 0.1, 'baseboard');
  f('Furnace', 'furnace', 0.65, 0.75, 'furnace');
  f('Air handler', 'furnace', 0.6, 0.6, 'air handler|heat pump indoor', { unit: { kind: 'airhandler' } });
  f('Heat recovery ventilator (HRV)', 'hrv', 0.75, 0.45, 'hrv|heat recovery ventilator', { lift: 1.3 });
  f('Energy recovery ventilator (ERV)', 'hrv', 0.75, 0.45, 'erv|energy recovery ventilator', { lift: 1.3 });
  f('Air conditioner indoor unit', 'acunit', 0.95, 0.25, 'ac|air conditioner', { lift: 2.0 });
  f('Outdoor condenser', 'condenser', 0.9, 0.9, 'condenser');
  f('Supply vent', 'vent', 0.35, 0.2, 'vent');
  f('Return grille', 'returnvent', 0.6, 0.35, 'return vent');
  f('Exhaust fan', 'exhaust', 0.3, 0.3, 'exhaust fan', { lift: 2.4 });
  f('Ceiling fan', 'ceilingfan', 1.3, 1.3, 'ceiling fan|fan', { lift: 2.3 });
  for (const [name, fan, size, words] of [['Ceiling fan, black with light', 'black', 1.3, 'black fan'], ['Ceiling fan, three oak blades', 'modern', 1.4, 'modern fan'], ['Ceiling fan, three white blades', 'white', 1.3, 'white fan'],
    ['Ceiling fan, low-profile', 'hugger', 1.1, 'flush fan|hugger fan'], ['Ceiling fan, woven palm blades', 'palm', 1.35, 'palm fan|tropical fan'], ['Ceiling fan, six oak paddles', 'paddle', 1.5, 'large fan']]) f(name, 'ceilingfan', size, size, words, { lift: 2.3, unit: { fan } });
  f('Thermostat', 'thermostat', 0.22, 0.22, 'thermostat', { lift: 1.5 });
  f("Ceiling fan, four grey blades", 'appliance', 1.35, 1.35, "grey ceiling fan|four blade fan", { lift: 2.04, keepReal: true });

  group = 'Lighting';
  const up = (lift) => ({ lift });
  // more lighting, from the plain fittings a builder puts in to pieces that are art in themselves
  for (const [name, style, size, words, tall] of [
    ['Flush mount, frosted dome, builder basic', 'fmbuilder', 0.33, 'builder light|flush mount|basic light', 0.13],
    ['Flush mount, brass drum', 'fmdrum', 0.36, 'drum light|flush mount|brass flush', 0.13],
    ['Flush mount, black cage', 'fmcage', 0.34, 'cage light|flush mount', 0.22],
    ['Flush mount, alabaster disc', 'fmalabaster', 0.42, 'alabaster|stone light|flush mount', 0.11],
    ['Flush mount, crystal drops', 'fmcrystal', 0.42, 'crystal light|flush mount', 0.25],
    ['Semi-flush, schoolhouse glass', 'fmschool', 0.3, 'schoolhouse|semi flush', 0.28],
    ['Semi-flush, linen drum', 'fmlinen', 0.45, 'drum shade|semi flush', 0.27],
    ['Semi-flush, brass sputnik', 'fmsputnik', 0.62, 'sputnik|semi flush|starburst', 0.36],
  ]) f(name, style, size, size, words, { lift: +(2.44 - tall).toFixed(2), tall });
  for (const [name, style, w, h, words, lift, tall] of [
    ['Pendant, wide ribbed milk glass dome', 'pdribdome', 0.45, 0.45, 'ribbed pendant|milk glass|island light', 1.7, 0.75],
    ['Pendant, paper lantern', 'pdpaper', 0.55, 0.55, 'paper lantern|japandi', 1.55, 0.75],
    ['Pendant, layered white petals', 'pdpetal', 0.55, 0.55, 'petal pendant|art light|sculptural', 1.5, 0.75],
    ['Chandelier, two lit halo rings', 'chhalo', 0.85, 0.85, 'halo|ring chandelier|modern chandelier', 1.6, 0.9],
    ['Chandelier, balanced mobile with opal globes', 'chmobile', 1.3, 0.8, 'mobile chandelier|art light|sculptural', 1.5, 1.0],
    ['Chandelier, cloud of glass bubbles', 'chbubbles', 0.8, 0.8, 'bubble chandelier|art light|cluster', 1.45, 1.0],
    ['Chandelier, looping ribbon of light', 'chribbon', 1.1, 0.6, 'ribbon light|art light|sculptural', 1.6, 0.9],
  ]) f(name, style, w, h, words, { lift, tall });
  for (const [name, style, w, h, words, lift] of [
    ['Sconce, fluted glass bell on a brass arm', 'scbell', 0.18, 0.22, 'sconce|bathroom light|wall light', 1.6],
    ['Sconce, opal globe', 'scglobe', 0.2, 0.22, 'globe sconce|wall light', 1.65],
    ['Sconce, black up and down cylinder', 'scupdown', 0.1, 0.13, 'up down light|wall light|exterior light', 1.55],
    ['Sconce, plaster half bowl', 'scplaster', 0.32, 0.13, 'plaster sconce|wall light', 1.7],
    ['Vanity light bar, three glass shades', 'vanitybar', 0.6, 0.18, 'vanity light|bathroom light|builder', 1.9],
  ]) f(name, style, w, h, words, { lift });
  f('Ceiling light', 'ceilinglight', 0.35, 0.35, 'light|ceiling light', up(2.4));
  f('Recessed light', 'recessed', 0.2, 0.2, 'recessed light|can light', up(2.4));
  f('Pendant light', 'pendant', 0.35, 0.35, 'pendant', up(1.9));
  f('Chandelier', 'chandelier', 0.7, 0.7, 'chandelier', up(2.0));
  f('Wall light', 'sconce', 0.3, 0.18, 'sconce|wall light', up(1.7));
  f('Track light', 'track', 1.2, 0.18, 'track light', up(2.4));
  f('Fluorescent light', 'tube', 1.2, 0.2, 'fluorescent', up(2.4));
  f('Light panel', 'panellight', 0.6, 0.6, 'light panel', up(2.4));
  f('Table lamp', 'tablelamp', 0.35, 0.35, 'table lamp', up(0.7));
  f('Under-cabinet light', 'tube', 0.6, 0.08, 'under cabinet light', up(1.35));
  f('Flood light', 'flood', 0.3, 0.3, 'flood light', up(2.5));
  f("Pendant lamp, black dome shade", 'appliance', 0.268, 0.267, "pendant lamp|pendant|lamp|light", { lift: 1.03, keepReal: true });
  f("Pendant lamp, cage shade", 'appliance', 0.203, 0.202, "pendant lamp|pendant|lamp|light", { lift: 1.14, keepReal: true });
  f("Pendant lamps, wire cage, set of three", 'appliance', 1.214, 0.835, "pendant lamp|pendant|lamp|light", { lift: 1.31, keepReal: true });
  f("Chandelier, five glass globes", 'appliance', 0.673, 0.728, "chandelier|pendant lamp|lamp|light", { lift: 1.27, keepReal: true });
  f("Floor lamp, jointed arm, black and brass", 'appliance', 0.56, 0.392, "floor lamp|lamp|light");
  f("Pendant lamp, black woven shade", 'appliance', 0.594, 0.594, "pendant lamp|pendant|lamp|light", { lift: 1.58, keepReal: true });
  f("Chandelier, brass ring, suspended", 'appliance', 1.085, 1.084, "chandelier|pendant lamp|lamp|light", { lift: 1.05, keepReal: true });
  f("Arc floor lamp, marble base", 'appliance', 1.625, 1.626, "arc lamp|floor lamp|lamp");
  f("Pendant light, branching arms with globes", 'appliance', 1.161, 1.024, "branch chandelier|globe pendant|sputnik light", { lift: 0.85, keepReal: true });
  f("Chandelier, gold arms, shell discs", 'appliance', 1.281, 0.767, "shell chandelier|capiz chandelier|large chandelier", { lift: 1.75, keepReal: true });
  f("Wall light, gold, three globes", 'appliance', 0.098, 0.159, "globe wall light|gold wall light|gold sconce", { lift: 1.5, keepReal: true });
  f("Wall lamp, white swing arm", 'appliance', 0.412, 0.376, "swing arm lamp|wall reading lamp|bedside wall lamp", { lift: 1.2, keepReal: true });
  f("Pendant lamp, layered white globe", 'appliance', 0.676, 0.686, "layered pendant|white globe pendant|globe pendant lamp", { lift: 1.4, keepReal: true });
  f("Chandelier, brass branches, glass globes", 'appliance', 1.303, 1.483, "chandelier|globe chandelier|branch chandelier", { lift: 1.2, keepReal: true });
  f("Pendant lamp, cluster of white drops", 'appliance', 0.282, 0.283, "cluster pendant|drop pendant|pendant lamp", { lift: 1.75, keepReal: true });
  f("Chandelier, looped brass rings", 'appliance', 0.918, 0.791, "ring chandelier|loop pendant|modern chandelier", { lift: 1.45, keepReal: true });
  f("Pendant lamps, row of four black cones", 'appliance', 0.116, 1.216, "pendant row|island pendants|pendant lamps", { lift: 1.18, keepReal: true });
  f("Table lamp, orange glass globe", 'appliance', 0.202, 0.202, "table lamp|globe lamp|orange lamp|lamp");

  group = 'Electrical';
  f('Outlet', 'outlet', 0.22, 0.22, 'outlet|socket');
  f('Double outlet', 'outlet2', 0.22, 0.22, 'double outlet');
  f('GFCI outlet', 'gfci', 0.22, 0.22, 'gfci');
  f('240V outlet', 'outlet240', 0.22, 0.22, '240v outlet');
  f('Floor outlet', 'flooroutlet', 0.22, 0.22, 'floor outlet');
  f('Switch', 'switch', 0.2, 0.2, 'switch', up(1.2));
  f('Three-way switch', 'switch3', 0.2, 0.2, 'three way switch', up(1.2));
  f('Dimmer switch', 'dimmer', 0.2, 0.2, 'dimmer', up(1.2));
  f('Data jack', 'datajack', 0.2, 0.2, 'data jack|ethernet');
  f('TV jack', 'tvjack', 0.2, 0.2, 'tv jack');
  f('Smoke detector', 'smoke', 0.25, 0.25, 'smoke detector|smoke alarm', up(2.4));
  f('Carbon monoxide detector', 'codetector', 0.25, 0.25, 'co detector', up(2.4));
  f('Doorbell', 'doorbell', 0.2, 0.2, 'doorbell', up(1.2));
  f('Security camera', 'camera', 0.25, 0.25, 'camera', up(2.4));
  f('Electrical panel', 'panel', 0.45, 0.12, 'electrical panel|breaker box', up(1.0));
  f('Kitchen counter outlet, 20A', 'outlet', 0.22, 0.22, 'counter outlet|kitchen plug|20 amp', up(1.1));
  f('Outdoor outlet, weatherproof GFCI', 'gfci', 0.22, 0.22, 'outdoor outlet|exterior plug', up(0.45));
  f('Smoke and CO alarm, combination', 'codetector', 0.25, 0.25, 'smoke detector|co detector|combination alarm', { unit: { combo: true }, ...up(2.4) });
  f('Wi-Fi router', 'router', 0.26, 0.18, 'router|modem|internet|wifi', up(0.75));
  f('Network cabinet, internet hub', 'netcabinet', 0.4, 0.12, 'network panel|structured wiring|internet panel|media panel', up(1.0));
  f('Wi-Fi access point, ceiling', 'accesspoint', 0.22, 0.22, 'access point|wifi|internet', up(2.4));

  group = 'Stairs and structure';
  // every staircase starts with a 39 inch run; the other measurements are its footprint
  const SW = 39 * 0.0254;
  const flight = (name, w, h, more = {}) => item(name, 'stairs', w, h, { ...more, stair: { width: SW, ...more.stair } });
  f('Arched niche with shelves', 'niche', 0.9, 0.3, 'niche|arched niche|alcove');
  flight('Straight stairs', 2.8, SW, typed('stairs|staircase|steps'));
  item('Wide stairs', 'stairs', 3.0, 1.5);
  flight('Stairs with a landing', 4.0, SW, { style: 'landing', ...typed('stairs with landing') });
  flight('L-shaped stairs', 2.8, 2.8, { style: 'l', ...typed('l stairs') });
  flight('Winder stairs', 2.4, 2.4, { style: 'winder', ...typed('winder') });
  flight('U-shaped stairs', 2.8, 2 * SW + 0.1, { style: 'u', ...typed('u stairs') });
  flight('U-shaped winder stairs', 2.6, 2 * SW + 0.1, { style: 'uwinder' });
  flight('Three-flight stairs', 2.8, 3.0, { style: 'three' });
  flight('Split T stairs', 4.2, 3.2, { style: 't', ...typed('t stairs|split stairs') });
  flight('Stairs with a runner', 3.6, SW, { stair: { runner: '#d8cebd', under: 'closed' } });
  flight('Curved stairs', 2.8, 2.8, { style: 'curved', ...typed('curved stairs') });
  item('Spiral stairs', 'stairs', 1.8, 1.8, { style: 'spiral', round: true, ...typed('spiral stairs') });
  flight('Floating stairs, glass rail', 3.6, SW, { stair: { under: 'float', style: 'glass' }, ...typed('floating stairs') });
  flight('Open stairs, centre beam and cables', 3.6, SW, { stair: { under: 'spine', style: 'cable' } });
  flight('L-shaped stairs, black flat rails', 2.8, 2.8, { style: 'l', stair: { style: 'bars', under: 'closed' }, ...typed('black rail stairs|horizontal rail') });
  flight('Floating stairs, black flat rails', 3.6, SW, { stair: { under: 'spine', style: 'bars' }, ...typed('black horizontal rail stairs') });
  flight('Boxed-in stairs, half walls', 3.6, SW, { stair: { under: 'closed', style: 'solid' } });
  flight('Enclosed stairs, walls both sides', 2.8, SW, { stair: { walls: 'both', under: 'closed' }, ...typed('enclosed stairs|closed stairs|stairs between walls') });
  flight('Stairs with one wall and a railing', 2.8, SW, { stair: { walls: 'left', rail: 'both', style: 'wood' }, ...typed('stairs with a wall') });
  flight('Enclosed L-shaped stairs', 2.8, 2.8, { style: 'l', stair: { walls: 'both', under: 'closed' }, ...typed('enclosed l stairs') });
  flight('Enclosed U-shaped stairs', 2.8, 2 * SW + 0.1, { style: 'u', stair: { walls: 'both', under: 'closed' }, ...typed('enclosed u stairs') });
  flight('Stairs with wood spindles', 3.6, SW, { stair: { style: 'wood' }, ...typed('wood railing stairs') });
  flight('Stairs with tall wood slats', 3.6, SW, { stair: { style: 'slats', rail: 'right', walls: 'left' }, ...typed('slat stairs') });
  f('Ramp', 'ramp', 3.0, 1.2, 'ramp');
  f('Ladder', 'ladder', 1.5, 0.5, 'ladder');
  f('Railing', 'railing', 2.0, 0.1, 'railing|handrail');
  item('Lift', 'lift', 1.6, 1.6, typed('lift|elevator'));
  item('Square column', 'column', 0.3, 0.3, typed('column|pillar|post'));
  item('Round column', 'column', 0.3, 0.3, { round: true });
  f('Steel column', 'steelcolumn', 0.25, 0.25, 'steel column');
  f('Beam overhead', 'beam', 3.0, 0.2, 'beam', up(2.4));
  f('Chimney', 'chimney', 0.8, 0.6, 'chimney');
  f('Skylight', 'skylight', 0.8, 1.2, 'skylight', up(2.6));
  f('Floor hatch', 'hatch', 0.8, 0.8, 'hatch|access hatch');
  f('Floor drain', 'drain', 0.2, 0.2, 'floor drain|drain');
  item('Wall', 'wall', 3, 0, typed('wall'));
  item('Curved wall', 'curve', 3, 0, typed('curved wall'));

  group = 'Outdoor';
  f('Patio set for 4', 'patioset', 2.1, 2.1, 'patio set');
  f('Sun lounger', 'lounger', 0.7, 1.95, 'lounger|sun lounger');
  f('Sun lounger, rattan', 'lounger', 0.7, 1.95, 'rattan lounger', { unit: { kind: 'rattan' } });
  f('Deck chair', 'deckchair', 0.7, 0.8, 'deck chair');
  f('Porch swing', 'porchswing', 1.5, 0.7, 'porch swing');
  f('Parasol', 'parasol', 2.4, 2.4, 'parasol|umbrella', up(2.2));
  f('Cantilever parasol', 'parasol', 2.6, 2.6, 'offset umbrella|cantilever umbrella', { ...up(2.2), unit: { kind: 'side' } });
  f('Grill', 'grill', 1.3, 0.6, 'grill|bbq');
  f('Fire pit', 'firepit', 1.0, 1.0, 'fire pit');
  f('Fire bowl, steel', 'firepit', 0.9, 0.9, 'fire bowl', { unit: { kind: 'bowl' } });
  f('Shed', 'shed', 3.0, 2.4, 'shed');
  f('Pergola', 'pergola', 3.6, 3.0, 'pergola', up(2.4));
  f('Fence panel', 'fence', 2.4, 0.1, 'fence');
  f('Gate', 'gate', 1.0, 1.0, 'gate');
  f('Mailbox', 'mailbox', 0.3, 0.5, 'mailbox');
  f('Trash and recycling', 'bins', 1.5, 0.7, 'recycling');
  f('Outdoor kitchen', 'outdoorkitchen', 2.7, 0.7, 'outdoor kitchen');
  f('Pizza oven', 'pizzaoven', 1.0, 1.0, 'pizza oven');
  f('Outdoor sofa set', 'patiosofa', 2.8, 2.2, 'outdoor sofa|patio sofa');
  f('Table with parasol', 'umbrellatable', 2.4, 2.4, 'patio table');
  f('Picnic table', 'picnic', 1.8, 1.5, 'picnic table');
  f('Gazebo', 'gazebo', 3.5, 3.5, 'gazebo', { lift: 2.4 });
  f('Hammock', 'hammock', 2.8, 1.0, 'hammock');
  f('Outdoor shower', 'outdoorshower', 1.0, 1.0, 'outdoor shower');
  f('Greenhouse', 'greenhouse', 3.0, 2.0, 'greenhouse');
  f('Fountain', 'fountain', 1.6, 1.6, 'fountain');
  f('Bird bath', 'birdbath', 0.6, 0.6, 'bird bath');
  f('Dog house', 'doghouse', 0.8, 1.0, 'dog house|kennel');
  f('Trampoline', 'trampoline', 3.0, 3.0, 'trampoline');
  f('Swing set', 'swingset', 3.0, 1.6, 'swing set|swings');
  f('Slide', 'slide', 0.8, 2.4, 'slide');
  f('Sandbox', 'sandbox', 1.5, 1.5, 'sandbox|sand pit');
  f('Playhouse', 'playhouse', 1.8, 1.5, 'playhouse');
  f('Basketball hoop', 'hoop', 3.6, 2.2, 'basketball hoop|hoop');
  f('Outdoor lamp post', 'streetlamp', 0.4, 0.4, 'lamp post', { lift: 2.4 });

  group = 'Pools';
  f('Swimming pool', 'swimpool', 6.0, 3.0, 'swimming pool');
  f('Lap pool', 'lappool', 12.0, 2.6, 'lap pool');
  f('Plunge pool', 'plungepool', 2.4, 2.4, 'plunge pool');
  f('Kidney pool', 'kidneypool', 6.5, 3.8, 'kidney pool');
  f('Freeform pool', 'freepool', 7.0, 4.2, 'freeform pool');
  f('Oval pool', 'ovalpool', 5.5, 3.2, 'oval pool');
  f('Roman pool', 'romanpool', 7.0, 3.6, 'roman pool');
  f('L-shaped pool', 'lpool', 7.0, 5.0, 'l pool');
  f('Pool with spa', 'spapool', 7.0, 3.6, 'pool with spa');
  f('Round pool', 'roundpool', 3.6, 3.6, 'round pool');
  f('Hot tub', 'hottub', 2.1, 2.1, 'hot tub|spa');

  group = 'Decks and ground';
  f('Wood deck', 'deck', 4.0, 3.0, 'deck|decking');
  f('Large deck', 'deck', 8.0, 5.0, 'large deck');
  f('Porch', 'porch', 3.6, 1.8, 'porch|front porch|back porch|veranda|raised deck');
  f('Balcony', 'balcony', 3.0, 1.2, 'balcony');
  f('Outdoor steps', 'gardensteps', 1.2, 1.8, 'outdoor steps|garden steps|outside stairs|exterior stairs|yard steps');
  f('Paved patio', 'paving', 3.6, 3.0, 'patio|paving');
  f('Brick paving', 'pavers', 3.0, 2.4, 'brick|bricks');
  f('Gravel area', 'gravel', 3.0, 2.4, 'gravel');
  f('Lawn', 'lawn', 5.0, 4.0, 'lawn|grass');
  f('Driveway', 'driveway', 3.0, 6.0, 'driveway');
  f('Parking space', 'parking', 2.5, 5.0, 'parking|parking space');
  f('Concrete walk', 'concreteslab', 1.0, 4.0, 'concrete|walk|walkway|path|sidewalk');
  f('Garden path', 'pavers', 0.9, 4.0, 'garden path|pathway');
  f('Asphalt', 'asphalt', 3.0, 6.0, 'asphalt|tarmac');
  f('Mulch bed', 'mulch', 2.4, 1.2, 'mulch|bark');
  f('Bare soil', 'soil', 2.4, 1.8, 'soil|dirt');
  f('Artificial turf', 'turf', 4.0, 3.0, 'artificial turf|synthetic grass|astroturf');
  f('Ground height point', 'levelpoint', 0.6, 0.6, 'ground height|spot height|spot level|elevation point');
  f('Level ground area', 'terrace', 4.0, 3.0, 'level area|level ground|flat area|terrace area');

  group = 'Garden';
  f('Tree', 'tree', 3.0, 3.0, 'tree');
  f('Small tree', 'tree', 1.5, 1.5, 'small tree');
  f('Pine tree', 'pine', 2.4, 2.4, 'pine|pine tree');
  f('Palm tree', 'palm', 2.4, 2.4, 'palm');
  f('Shrub', 'shrub', 0.9, 0.9, 'shrub|bush');
  f('Hedge', 'hedge', 2.4, 0.6, 'hedge');
  f('Flower bed', 'flowerbed', 2.0, 0.8, 'flower bed');
  f('Planter box', 'planter', 1.2, 0.4, 'planter');
  f('Vegetable bed', 'veggiebed', 2.4, 1.2, 'vegetable bed');
  f('Retaining wall', 'retainwall', 3.0, 0.3, 'retaining wall');
  f('Raised terrace with retaining wall', 'retainbed', 3.6, 1.8, 'terrace|retained bed');
  f('Pond', 'pond', 2.4, 1.6, 'pond');
  f('Rock', 'rock', 0.9, 0.7, 'rock|boulder');
  f('Stepping stones', 'stones', 2.4, 0.5, 'stepping stones');
  f('Leafy tree', 'leafytree', 3.6, 3.6, 'leafy tree');
  f('Flowering tree', 'flowertree', 3.0, 3.0, 'flowering tree|blossom tree');
  f('Fruit tree', 'fruittree', 3.0, 3.0, 'fruit tree');
  f('Willow tree', 'willow', 4.0, 4.0, 'willow');
  f('Bare tree', 'baretree', 3.0, 3.0, 'bare tree');
  f('Group of trees', 'treegroup', 5.0, 4.5, 'trees');
  f('Flowering shrub', 'flowershrub', 1.0, 1.0, 'flowering shrub');
  f('Boxwood ball', 'boxwood', 0.6, 0.6, 'boxwood');
  f('Ornamental grass', 'grasses', 0.9, 0.9, 'ornamental grass|grasses');
  f("Ornamental grass, pink plumes", 'appliance', 1.489, 1.168, "ornamental grass|pink grass|fountain grass");
  f("Ornamental grass, tall green clump", 'appliance', 1.021, 1.299, "tall grass|grass clump");
  f("Grass mound, low and wide", 'appliance', 3.361, 2.38, "grass mound|low grass");
  f("Low hedge, 2.5 m", 'hedge', 2.533, 0.61, "low hedge|box hedge|border hedge");
  f("Flower bed, mixed planting", 'appliance', 1.956, 1.222, "flower bed|mixed planting");
  f("Flower bed, yellow flowers", 'appliance', 1.956, 0.737, "yellow flower bed|yellow flowers");
  f("Flower bed, purple flowers", 'appliance', 1.956, 0.737, "purple flower bed|lavender bed|purple flowers");
  f("Grass patch, long blades", 'appliance', 1.881, 2.206, "grass patch|turf patch|long grass");
  f("Row of tall green grass, 1.7 m", 'appliance', 1.71, 0.757, "grass row|row of grass");

  group = 'Gym and leisure';
  f('Treadmill', 'treadmill', 0.9, 1.9, 'treadmill');
  f('Exercise bike', 'exbike', 0.6, 1.2, 'exercise bike');
  f('Step ladder, three steps', 'stepladder', 0.5, 0.75, 'step ladder|stepladder|step stool');
  f('Step ladder, wooden', 'stepladder', 0.55, 0.85, 'wooden ladder|library ladder', { unit: { kind: 'wood' } });
  f('City bicycle with basket', 'bike', 0.6, 1.8, 'city bike|basket bike', { unit: { kind: 'city' } });
  f('Elliptical', 'elliptical', 0.7, 1.8, 'elliptical');
  f('Rowing machine', 'rower', 0.6, 2.2, 'rowing machine');
  f('Weight bench', 'weightbench', 1.6, 1.4, 'weight bench');
  f('Squat rack', 'squatrack', 1.4, 1.4, 'squat rack');
  f('Dumbbell rack', 'dumbbells', 1.6, 0.6, 'dumbbells');
  f('Yoga mat', 'yogamat', 0.65, 1.8, 'yoga mat');
  f('Pool table', 'pool', 2.5, 1.4, 'pool table|pool');
  f('Ping pong table', 'pingpong', 2.74, 1.52, 'ping pong');
  f('Air hockey table', 'airhockey', 2.1, 1.2, 'air hockey');
  f('Foosball table', 'foosball', 1.4, 0.75, 'foosball');
  f('Poker table', 'poker', 1.4, 1.4, 'poker table');
  f('Dartboard', 'dartboard', 0.45, 0.1, 'dartboard', up(1.5));
  f('Drum kit', 'drums', 1.8, 1.4, 'drums');

  group = 'Garage and vehicles';
  f('Car', 'car', 1.9, 4.6, 'car');
  f('Compact car', 'car', 1.75, 3.9, 'compact car');
  f('SUV', 'car', 2.0, 4.9, 'suv');
  f('Pickup truck', 'pickup', 2.05, 5.6, 'truck|pickup');
  f('Motorcycle', 'motorcycle', 0.8, 2.1, 'motorcycle');
  f('Bicycle', 'bike', 0.6, 1.8, 'bike|bicycle');
  f('Golf cart', 'golfcart', 1.2, 2.4, 'golf cart');
  f('Boat on trailer', 'boat', 2.2, 5.5, 'boat');
  f('Workbench', 'workbench', 1.8, 0.65, 'workbench');
  f('Tool chest', 'dresser', 1.0, 0.5, 'tool chest');
  f('Garage shelving', 'closetshelf', 2.4, 0.6, 'garage shelves');
  f('Lawn mower', 'mower', 0.6, 1.5, 'lawn mower|mower');
  f('EV charger', 'evcharger', 0.35, 0.2, 'ev charger', up(1.1));
  f("Bicycle, old-fashioned, black", 'appliance', 2.003, 0.678, "old bicycle|vintage bicycle");

  group = 'Shop and restaurant';
  f('Checkout counter', 'checkout', 2.0, 0.8, 'checkout');
  f('Bar counter', 'barcounter', 3.0, 1.2, 'bar counter');
  f('Display shelving', 'gondola', 2.4, 0.9, 'display shelf');
  f('Clothes rail', 'clothesrail', 1.5, 0.55, 'clothes rail');
  f('Fitting room', 'fitting', 1.2, 1.2, 'fitting room');
  f('Restaurant booth', 'booth', 1.2, 1.9, 'restaurant booth');
  f('Table for two', 'bistro', 0.75, 1.5, 'bistro table');
  f('Waiting chairs', 'waiting', 2.0, 0.6, 'waiting chairs');
  f('Vending machine', 'vending', 0.9, 0.8, 'vending machine');
  f('ATM', 'atm', 0.6, 0.6, 'atm');
  f('Pallet rack', 'palletrack', 2.7, 1.1, 'pallet rack');
  f('Massage table', 'massage', 0.75, 1.9, 'massage table');
  f('Salon chair', 'salon', 0.7, 0.9, 'salon chair');
  f('Hospital bed', 'hospitalbed', 1.0, 2.2, 'hospital bed');

  group = 'Mirrors';
  f('Wall mirror', 'wallmirror', 0.8, 0.04, 'wall mirror|mirror', { lift: 0.9, tall: 1.0 });
  f('Wide wall mirror', 'wallmirror', 1.4, 0.04, 'wide mirror|vanity mirror|bathroom mirror', { lift: 1.0, tall: 0.9 });
  f('Full-length wall mirror', 'wallmirror', 0.6, 0.04, 'full length mirror|full-length mirror|dressing mirror', { lift: 0.1, tall: 1.8 });
  f('Mirror wall', 'wallmirror', 3.0, 0.04, 'mirror wall|gym mirror|studio mirror|dance mirror', { tall: 2.2 });
  f('Round wall mirror', 'roundmirror', 0.7, 0.04, 'round mirror', { lift: 1.1, tall: 0.7 });
  f('Oval wall mirror', 'ovalmirror', 0.6, 0.04, 'oval mirror', { lift: 1.0, tall: 0.9 });
  f('Arched mirror', 'archmirror', 0.7, 0.04, 'arched mirror|arch mirror', { lift: 0.2, tall: 1.7 });
  f('Sunburst mirror', 'sunburst', 0.8, 0.05, 'sunburst mirror|starburst mirror', { lift: 1.2, tall: 0.8 });
  f('Mirrored medicine cabinet', 'medcab', 0.5, 0.13, 'medicine cabinet|mirror cabinet', { lift: 1.1, tall: 0.7 });
  f('Backlit LED mirror', 'ledmirror', 0.9, 0.05, 'led mirror|backlit mirror|lit mirror', { lift: 1.0, tall: 0.7 });
  f('Hollywood lighted mirror', 'hollywoodmirror', 0.8, 0.06, 'hollywood mirror|vanity lights|makeup mirror', { lift: 1.0, tall: 0.8 });
  f('Cheval mirror', 'chevalmirror', 0.7, 0.5, 'cheval mirror|swivel mirror|standing mirror');
  f('Leaning floor mirror', 'leanermirror', 0.6, 0.4, 'leaner mirror|leaning mirror|floor mirror', { tall: 1.7 });
  f('Mirrored wardrobe', 'mirrorrobe', 2.0, 0.6, 'mirrored wardrobe|mirror wardrobe');
  f('Tabletop makeup mirror', 'tablemirror', 0.3, 0.18, 'tabletop mirror|makeup mirror|desk mirror', { lift: 0 });
  f("Standing mirror in a wooden frame", 'appliance', 0.575, 0.271, "mirror|standing mirror|floor mirror");
  f("Large square wall mirror, dark frame", 'appliance', 2.342, 0.1, "wall mirror|mirror", { lift: 0.3, keepReal: true });
  f("Mirror, large, dark wood frame", 'appliance', 2.342, 0.1, "large mirror|wood frame mirror|leaning mirror");
  f("Mirror, round, hanging on a leather strap", 'appliance', 0.645, 0.045, "round mirror|strap mirror|hanging mirror", { lift: 0.9, keepReal: true });
  f("Floor mirror, 2.4 m tall, silver frame", 'appliance', 1.0, 0.2, "tall mirror|silver mirror|tall floor mirror");

  group = 'Makeup and dressing';
  f('Built-in makeup vanity', 'builtinvanity', 1.8, 0.55, 'built in makeup vanity|built-in makeup vanity|makeup desk|built in vanity');
  f('Built-in makeup vanity, drawers on the left', 'builtinvanityl', 1.6, 0.55, 'makeup vanity with drawers|vanity with drawers on the left');
  f('Floating makeup vanity', 'floatvanity', 1.4, 0.5, 'floating makeup vanity|wall hung vanity|floating vanity', { lift: 0.45 });
  f('Corner makeup vanity', 'cornervanity', 1.6, 1.6, 'corner makeup vanity|l shaped vanity|corner vanity');
  f('Makeup counter with tall cabinet', 'vanitytower', 1.9, 0.55, 'vanity with tall cabinet|makeup counter|vanity tower');
  f('Hollywood vanity desk', 'hollywoodvanity', 1.1, 0.5, 'hollywood vanity|lighted vanity|vanity with lights');
  f('Makeup vanity with stool', 'vanity', 1.1, 0.9, 'makeup vanity|vanity with stool');
  f('Vanity stool', 'vstool', 0.5, 0.4, 'vanity stool|upholstered stool|dressing stool');
  f('Vanity chair', 'vchair', 0.55, 0.55, 'vanity chair|curved back chair|dressing chair');
  f("Clothes rail with hangers", 'appliance', 1.159, 0.438, "clothes rail|clothing rail|hanging rail");

  group = 'Niche and special';
  f('Cat tree', 'cattree', 0.5, 0.5, 'cat tree|cat tower|cat condo');
  f('Pet bed', 'petbed', 0.75, 0.55, 'pet bed|dog bed|cat bed');
  f('Dog crate', 'dogcrate', 0.9, 0.6, 'dog crate|kennel|pet crate');
  f('Easel', 'easel', 0.6, 0.6, 'easel|art easel|painting easel');
  f('Record player console', 'recordconsole', 1.4, 0.4, 'record player|turntable|vinyl console|stereo console');
  f('Sewing table', 'sewingtable', 1.2, 0.55, 'sewing table|sewing machine|sewing desk');
  f('Craft table with storage', 'crafttable', 1.8, 0.9, 'craft table|craft island|hobby table');
  f('Kegerator', 'kegerator', 0.6, 0.62, 'kegerator|keg fridge|beer tap');
  f('Undercounter wine cooler', 'winecooler', 0.6, 0.6, 'wine cooler|wine fridge|beverage fridge');
  f('Telescope on tripod', 'telescope', 0.8, 0.8, 'telescope|tripod telescope');
  f('Lectern', 'lectern', 0.6, 0.5, 'lectern|podium|pulpit');
  f('Display plinth', 'plinth', 0.5, 0.5, 'plinth|pedestal|sculpture stand|display stand');
  f('Christmas tree', 'xmastree', 1.2, 1.2, 'christmas tree|holiday tree|xmas tree', { round: true });
  f('Christmas tree, frosted', 'xmastree', 1.2, 1.2, 'snowy tree|flocked tree', { round: true, unit: { kind: 'snowy' } });
  f('Large bonsai tree', 'bonsai', 0.95, 0.55, 'bonsai|bonsai tree');
  for (const [name, plant, size, words] of [['Olive tree in a terracotta pot', 'olive', 0.8, 'olive tree|indoor tree'], ['Bird of paradise, tall', 'paradise', 0.85, 'bird of paradise|tall plant'], ['Snake plant, tall', 'snake', 0.45, 'snake plant|sansevieria'],
    ['Rubber plant, tall', 'rubber', 0.65, 'rubber plant|ficus'], ['Palm in a basket, tall', 'palm', 1.0, 'indoor palm|bamboo palm'], ['Dracaena, three canes', 'dracaena', 0.7, 'dracaena|corn plant']]) f(name, 'houseplant', size, size, words, { round: true, unit: { kind: plant } });
  f('Meditation cushion', 'zafu', 0.5, 0.5, 'meditation cushion|zafu|floor cushion', { round: true });
  f('Terrarium', 'terrarium', 0.8, 0.4, 'terrarium|reptile tank|vivarium');
  f('Mudroom bench with cubbies', 'mudbench', 1.4, 0.45, 'mudroom bench|shoe bench|entry bench|hall tree');
  f('Pottery wheel', 'potterywheel', 0.7, 0.6, 'pottery wheel|ceramics wheel');
  f('Kiln', 'kiln', 0.8, 0.8, 'kiln|pottery kiln', { round: true });

  group = 'People and pets';
  f('Man standing', 'person', 0.54, 0.3, 'man|person|adult|people');
  f('Woman standing', 'person', 0.45, 0.28, 'woman|person|adult|people');
  f('Black man', 'person', 0.56, 0.3, 'man|person|black');
  f('Asian man', 'person', 0.5, 0.3, 'man|person|asian');
  f('Latino man', 'person', 0.52, 0.3, 'man|person|latino');
  f('South Asian man', 'person', 0.5, 0.3, 'man|person|indian');
  f('Black woman', 'person', 0.5, 0.3, 'woman|person|black');
  f('Asian woman', 'person', 0.44, 0.3, 'woman|person|asian');
  f('Latina woman', 'person', 0.48, 0.3, 'woman|person|latina');
  f('Woman in a skirt', 'person', 0.45, 0.3, 'woman|skirt|person');
  f('Girl', 'person', 0.3, 0.3, 'girl|child|kid');
  f('Woman walking', 'person', 0.5, 0.3, 'walking|woman|person');
  f('Woman in a dress', 'person', 0.45, 0.3, 'woman|dress|person');
  f('Teenager', 'person', 0.45, 0.27, 'teen|teenager|person');
  f('Child', 'person', 0.32, 0.25, 'child|kid|person');
  f('Toddler', 'person', 0.3, 0.31, 'toddler|child|baby');
  f('Baby crawling', 'person', 0.22, 0.44, 'baby|infant|crawling');
  f('Man walking', 'person', 0.53, 0.66, 'walking|man|person');
  f('Person sitting', 'sitter', 0.53, 0.73, 'sitting|person');
  f('Large dog', 'dog', 0.3, 1.05, 'dog|labrador|large dog');
  f('Small dog', 'dog', 0.2, 0.55, 'small dog|terrier|dog');
  f('Puppy', 'dog', 0.15, 0.42, 'puppy|dog');
  f('Sleeping dog', 'dog', 0.56, 0.7, 'sleeping dog|dog');
  f('Cat sitting', 'cat', 0.2, 0.3, 'cat');
  f('Cat standing', 'cat', 0.15, 0.5, 'cat');
  f('Kitten', 'cat', 0.12, 0.32, 'kitten|cat');
  f('Rabbit', 'cat', 0.14, 0.4, 'rabbit|bunny');
  f('Chicken', 'cat', 0.22, 0.45, 'chicken|hen');
  f('Horse', 'dog', 0.5, 2.4, 'horse|pony');
  for (let i = 1; i <= 21; i++) f(`Person ${i}`, 'person', 0.55, 0.3, 'person|people|crowd'); // real people from a scanned crowd, in their own colours
  for (let i = 1; i <= 12; i++) f(`Seated person ${i}`, 'person', 0.6, 0.7, 'person|people|sitting|seated');
  f('Figure M-03X', 'person', 0.4, 0.42, 'figure|person|model');

  group = 'Plan symbols';
  f('North arrow', 'north', 1.0, 1.0, 'north|north arrow|compass');
  f('Direction arrow', 'arrow', 1.2, 0.4, 'arrow');
  f('Wheelchair turning circle', 'turning', 1.525, 1.525, 'turning circle|wheelchair circle');
  f('Wheelchair', 'wheelchair', 0.65, 1.05, 'wheelchair');
  f('Person for scale', 'person', 0.55, 0.35, 'person');
  f('Dog', 'dog', 0.35, 0.8, 'dog');
  f('Cat', 'cat', 0.2, 0.5, 'cat');
  f('Section marker', 'section', 0.6, 0.6, 'section marker');
  f('Elevation marker', 'elevmark', 0.6, 0.6, 'elevation marker');
  f('Exit sign', 'exit', 0.5, 0.22, 'exit', up(2.3));
  f('Fire extinguisher', 'extinguisher', 0.25, 0.25, 'fire extinguisher');
  f('First aid kit', 'firstaid', 0.3, 0.2, 'first aid', up(1.2));

  /* The kitchen pieces drawn by kitchen.js: each entry is one way of fitting it out. */
  const fit = (name, style, w, d, words, unit, more = {}) => f(name, style, w, d, words, { unit, ...more });
  group = 'Base cabinets';
  fit('Three-drawer base, 90 cm', 'kbase', 0.9, 0.6, 'deep drawers|pot drawers', { type: 'drawers' });
  fit('Drawer over door base, 45 cm', 'kbase', 0.45, 0.6, 'drawer and door', { type: 'combo' });
  fit('Base cabinet, pull-out baskets', 'kbase', 0.6, 0.6, 'pull out|pull-outs|pull out shelves', { type: 'pullout' });
  fit('Pull-out spice larder, 23 cm', 'kbase', 0.23, 0.6, 'spice pull out|spice rack', { type: 'spice' });
  fit('Pull-out bin cabinet', 'kbase', 0.45, 0.6, 'bin pull out|garbage|recycling', { type: 'bins' });
  fit('Open shelf base cabinet', 'kbase', 0.6, 0.6, 'open base', { type: 'open' });
  fit('Wine rack base cabinet', 'kbase', 0.45, 0.6, 'wine base', { type: 'wine' });
  group = 'Corner cabinets';
  const nooks = [['Corner cabinet, lazy Susan', 'susan', 'lazy susan|corner carousel', 0.9, 0.9], ['Corner cabinet, diagonal front', 'diagonal', 'angled corner|diagonal corner', 0.9, 0.9],
    ['Corner drawers', 'diagdrawers', 'corner drawers', 0.9, 0.9], ['Blind corner, pull-out baskets', 'blind', 'magic corner|blind corner', 1.1, 0.6],
    ['Blind corner, swing-out trays', 'lemans', 'le mans|blind corner|swing out', 1.1, 0.6]];
  for (const [name, type, words, w, d] of nooks) {
    fit(name, 'kcorner', w, d, words, { type });
    fit(`${name}, open`, 'kcorner', w, d, words, { type, open: true });
  }
  for (const [name, type] of [['Corner wall cabinet, L-shaped', 'susan'], ['Corner wall cabinet, diagonal', 'diagonal']]) {
    fit(name, 'kcorner', 0.65, 0.65, 'upper corner|corner wall cabinet', { type, wall: true }, { lift: 1.45, tall: 0.75 });
    fit(`${name}, open`, 'kcorner', 0.65, 0.65, 'upper corner|corner wall cabinet', { type, wall: true, open: true }, { lift: 1.45, tall: 0.75 });
  }
  group = 'Sinks and taps';
  fit('Sink cabinet, single bowl', 'ksink', 0.9, 0.61, 'undermount sink|kitchen sink', { type: 'under', tap: 'chrome' });
  fit('Sink cabinet, double bowl', 'ksink', 0.9, 0.61, 'double sink|kitchen sink', { type: 'double', tap: 'chrome', faucet: 'spring' });
  fit('Sink cabinet, white farmhouse', 'ksink', 0.9, 0.61, 'farmhouse sink|apron sink', { type: 'farm' });
  fit('Sink cabinet, fluted farmhouse, bridge tap', 'ksink', 0.9, 0.61, 'fluted sink|bridge tap', { type: 'farm', fluted: true, faucet: 'bridge' });
  fit('Sink cabinet, double farmhouse', 'ksink', 0.95, 0.61, 'double farmhouse', { type: 'farmdouble', faucet: 'bridge' });
  fit('Sink cabinet, copper farmhouse', 'ksink', 0.9, 0.61, 'copper sink', { type: 'farm', bowl: 'copper' });
  fit('Sink cabinet, black bowl and tap', 'ksink', 0.9, 0.61, 'black sink', { type: 'under', bowl: 'black', tap: 'black', faucet: 'spring' });
  fit('Sink cabinet with drainboard', 'ksink', 1.2, 0.61, 'drainboard|drainer', { type: 'drainer', tap: 'chrome' });
  fit('Workstation sink cabinet', 'ksink', 0.95, 0.6, 'workstation sink|ledge sink', { type: 'work', tap: 'black' });
  fit('Bar sink cabinet, round bowl', 'ksink', 0.5, 0.6, 'bar sink|prep sink', { type: 'bar' });
  group = 'Ranges and cooktops';
  const stove = (name, w, words, unit, more) => fit(name, 'krange', w, 0.66, `range|stove|oven|${words}`, unit, more);
  stove('Induction range, slide-in', 0.76, 'induction', {});
  stove('Induction range, black stainless', 0.76, 'induction|black stove', { finish: 'blacksteel' });
  stove('Induction range, double oven', 0.76, 'double oven', { look: 'double' });
  stove('Electric range, glass top with back panel', 0.76, 'electric', { hob: 'glass', look: 'back' });
  stove('Electric range, coil, white', 0.76, 'electric|coil', { hob: 'coil', look: 'back', finish: 'white' });
  stove('Gas range, slide-in', 0.76, 'gas', { hob: 'gas' });
  stove('Electric range, 24 in, glass top', 0.61, '24 inch|24 in|apartment range|apartment package', { hob: 'glass' });
  stove('Gas range with back panel', 0.76, 'gas', { hob: 'gas', look: 'back' });
  stove('Pro range, 36 in, red knobs', 0.91, 'professional|gas', { hob: 'gas', look: 'pro', knobs: 'red' });
  stove('Pro range, 48 in, two ovens', 1.22, 'professional|gas', { hob: 'gas', look: 'pro' });
  stove('Pro range, 48 in, black and brass', 1.22, 'professional|gas|black stove', { hob: 'gas', look: 'pro', knobs: 'brass', bar: 'brass', finish: 'black' });
  stove('French-door range, 36 in, white', 0.91, 'french door|induction', { look: 'pro', french: true, finish: 'white' });
  for (const [colour, fill] of [['mint', '#a9cdb9'], ['cream', '#e8dfc8'], ['black', '#232325']]) stove(`Retro range, ${colour}`, 0.76, 'retro|vintage', { hob: colour === 'cream' ? 'gas' : 'induction', look: 'retro' }, { fill });
  for (const [name, w, hob] of [['Induction cooktop, 30 in', 0.76, 'induction'], ['Induction cooktop, 36 in', 0.91, 'induction'], ['Gas cooktop, 30 in', 0.76, 'gas'], ['Gas cooktop, 36 in', 0.91, 'gas'], ['Coil cooktop, 30 in', 0.76, 'coil']]) {
    fit(name, 'kcooktop', w, 0.52, 'cooktop|hob', { hob }, { lift: 0.9 });
  }
  group = 'Ovens and microwaves';
  const oven = (name, words, unit) => fit(name, 'ktower', 0.75, 0.65, `wall oven|oven|${words}`, unit, { tall: 2.3 });
  oven('Wall oven cabinet, single', 'single oven', { type: 'single' });
  oven('Wall oven cabinet, double', 'double oven', { type: 'double' });
  oven('Wall oven and microwave cabinet', 'microwave', { type: 'combo' });
  oven('Wall oven with microwave drawer', 'microwave drawer', { type: 'microdrawer' });
  oven('French-door wall oven cabinet', 'french door', { type: 'single', french: true });
  group = 'Range hoods';
  const vent = (name, w, words, unit, lift = 1.6, more = {}) => fit(name, 'khood', w, 0.5, `hood|range hood|${words}`, unit, { lift, ...more });
  vent('Range hood, stainless chimney', 0.9, 'chimney', { type: 'chimney' });
  vent('Range hood, under cabinet', 0.76, 'slim', { type: 'under' }, 1.45, { tall: 0.14 });
  vent('Range hood, black box with brass band', 0.9, 'black hood', { type: 'box', finish: 'black', bar: 'brass' });
  vent('Range hood, glass canopy', 0.9, 'glass', { type: 'glass' });
  vent('Plaster hood, tapered, oak band', 1.2, 'plaster', { type: 'plaster', band: 'oak' });
  vent('Plaster hood, curved', 1.2, 'plaster|arched', { type: 'curved', band: 'plaster' });
  vent('Plaster hood, brass band', 1.2, 'plaster|brass', { type: 'plaster', band: 'brass' });
  vent('Plaster hood, deep apron', 1.3, 'plaster|apron', { type: 'apron' });
  for (const [name, finish] of [['stainless', 'steel'], ['black', 'black'], ['black stainless', 'blacksteel'], ['white', 'white']]) vent(`Over-the-range microwave, ${name}`, 0.76, 'microwave|over the range', { type: 'otr', finish }, 1.4, { tall: 0.43 });
  for (const [name, w, words, unit, tall] of [
    ['Plaster hood, arched opening', 1.3, 'plaster|arch', { type: 'arch' }], ['Plaster hood, arched, oak shelf', 1.3, 'plaster|arch', { type: 'arch', band: 'oak' }],
    ['Cabinet hood, white shaker', 1.0, 'cabinet hood|shaker hood', { type: 'cabinet', wood: 'white' }], ['Cabinet hood, sage', 1.0, 'cabinet hood', { type: 'cabinet', wood: 'sage' }],
    ['Cabinet hood, navy', 1.0, 'cabinet hood', { type: 'cabinet', wood: 'navy' }], ['Cabinet hood, oak', 1.0, 'cabinet hood|wood hood', { type: 'cabinet', wood: 'oak' }],
    ['Mantel hood, dark beam and plaster', 1.3, 'mantel|farmhouse', { type: 'mantel', wood: 'dark' }], ['Mantel hood, oak beam and shiplap', 1.3, 'mantel|shiplap|farmhouse', { type: 'mantel', wood: 'oak', boards: true }],
    ['Metal hood, black with brass straps', 1.0, 'black hood|brass', { type: 'strapped', metal: 'black', strap: 'brass' }], ['Metal hood, white with brass straps', 1.0, 'white hood', { type: 'strapped', metal: 'white', strap: 'brass' }],
    ['Metal hood, copper, riveted', 1.0, 'copper hood', { type: 'strapped', metal: 'copper', strap: '#7d4a2e' }], ['Metal hood, zinc with steel straps', 1.0, 'zinc hood', { type: 'strapped', metal: 'zinc', strap: 'steel' }],
    ['Bell hood, copper', 1.0, 'bell hood|copper', { type: 'bell', metal: 'copper' }], ['Bell hood, brass', 1.0, 'bell hood|brass', { type: 'bell', metal: 'brass' }], ['Bell hood, plaster', 1.1, 'bell hood|plaster', { type: 'bell', metal: 'plaster' }],
    ['Fluted hood, oak', 0.9, 'fluted|reeded|wood hood', { type: 'reeded', wood: 'oak' }], ['Fluted hood, walnut', 0.9, 'fluted|reeded', { type: 'reeded', wood: 'walnut' }], ['Fluted hood, plaster', 0.9, 'fluted|reeded|plaster', { type: 'reeded', wood: 'plaster' }],
    ['Stone slab hood, white marble', 1.0, 'marble hood|stone', { type: 'stone' }], ['Stone slab hood, black marble', 1.0, 'marble hood|stone', { type: 'stone', stone: 'black' }],
    ['Stone slab hood, green marble', 1.0, 'marble hood|stone', { type: 'stone', stone: 'green' }], ['Stone slab hood, travertine', 1.0, 'travertine|stone', { type: 'stone', stone: 'travertine' }],
    ['Brick hood, red, oak lintel', 1.3, 'brick hood', { type: 'brick' }], ['Brick hood, whitewashed', 1.3, 'brick hood', { type: 'brick', white: true }],
    ['Drum hood, black', 0.6, 'drum|round hood|island hood', { type: 'drum', metal: 'black', trim: true }], ['Drum hood, plaster', 0.7, 'drum|round hood|island hood', { type: 'drum', metal: 'plaster' }],
    ['Cylinder hood, steel', 0.45, 'cylinder|round hood|island hood', { type: 'drum', metal: 'steel', tall: true }], ['Cylinder hood, brass', 0.45, 'cylinder|island hood', { type: 'drum', metal: 'brass', tall: true }],
    ['Island hood, stainless pyramid', 0.9, 'island hood', { type: 'island' }], ['Island hood, black box', 0.9, 'island hood', { type: 'island', shape: 'box', finish: 'black' }],
    ['Angled glass hood, black', 0.9, 'angled|slanted', { type: 'angled' }], ['Angled glass hood, white', 0.9, 'angled|slanted', { type: 'angled', finish: 'white' }],
    ['Ceiling hood, flush panel', 1.0, 'ceiling hood|island hood', { type: 'ceiling' }],
  ]) vent(name, w, words, unit);
  /* Microwaves to their real sizes: [capacity, width, depth, height] */
  for (const [name, w, d, tall, mw] of [
    ['Microwave, 2.2 cu ft, stainless', 0.61, 0.49, 0.36, { finish: 'steel' }], ['Microwave, 2.2 cu ft, stainless with dial', 0.61, 0.49, 0.36, { finish: 'steel', dial: true }],
    ['Microwave, 2.2 cu ft, black', 0.61, 0.49, 0.36, { finish: 'black' }], ['Microwave, 2.2 cu ft, black stainless', 0.61, 0.49, 0.36, { finish: 'blacksteel' }],
    ['Microwave, 1.6 cu ft, stainless', 0.55, 0.44, 0.31, { finish: 'steel' }], ['Microwave, 1.6 cu ft, black', 0.55, 0.44, 0.31, { finish: 'black' }],
    ['Microwave, 1.2 cu ft, stainless with handle', 0.52, 0.41, 0.3, { finish: 'steel', bar: true }], ['Microwave, 1.2 cu ft, white', 0.52, 0.41, 0.3, { finish: 'white', dial: true }],
    ['Microwave, 0.9 cu ft, compact', 0.48, 0.37, 0.27, { finish: 'steel', dial: true }],
  ]) f(name, 'microwave', w, d, `microwave|${name.toLowerCase().replace(/,/g, '')}`, { unit: { mw }, tall, lift: 0.9 });
  /* Cupboards and islands with an appliance built in */
  for (const [name, w, words, unit, more] of [
    ['Cabinet with built-in microwave and drawer', 0.62, 'microwave cabinet|built in microwave', { kind: 'base', type: 'micro' }],
    ['Cabinet with built-in black microwave', 0.62, 'microwave cabinet', { kind: 'base', type: 'micro', finish: 'black' }],
    ['Cabinet with microwave shelf and drawer', 0.65, 'microwave shelf|microwave nook', { kind: 'base', type: 'microshelf' }],
    ['Cabinet with microwave drawer', 0.62, 'microwave drawer', { kind: 'base', type: 'microdrawer' }],
    ['Cabinet with under-counter oven', 0.66, 'under counter oven', { kind: 'base', type: 'oven' }],
    ['Cabinet with beverage fridge', 0.62, 'beverage fridge|drinks fridge', { kind: 'base', type: 'beverage' }],
    ['Cabinet with built-in coffee machine', 0.62, 'coffee machine|coffee station', { kind: 'base', type: 'coffee' }],
    ['Microwave sideboard with fluted glass doors', 1.4, 'microwave stand|microwave cart|sideboard', { kind: 'base', type: 'microsideboard' }, { cabColour: '#34353a' }],
  ]) fit(name, 'kbase', w, 0.61, words, unit, more || {});
  for (const [name, w, words, isle] of [
    ['Island with built-in microwave and drawers', 1.9, 'microwave island', { appliance: 'micro', front: 'drawers' }],
    ['Island with microwave drawer', 1.9, 'microwave drawer island', { appliance: 'microdrawer', front: 'drawers' }],
    ['Island with microwave shelf', 1.9, 'microwave island', { appliance: 'microshelf', front: 'mix' }],
    ['Island with built-in oven', 2.1, 'oven island', { appliance: 'oven', front: 'drawers' }],
    ['Island with wine cooler', 2.1, 'wine island', { appliance: 'winecooler', front: 'mix' }],
    ['Island with beverage fridge', 2.1, 'beverage island|drinks island', { appliance: 'beverage', front: 'doors' }],
  ]) f(name, 'kisland', w, 1.1, words, { isle: { seat: 0.3, ends: 'panels', ...isle } });
  group = 'Pantry and tall';
  const larder = (name, w, d, words, unit) => fit(name, 'kpantry', w, d, `pantry|larder|${words}`, unit, { tall: 2.2 });
  for (const [name, type] of [['shaker doors', 'shaker'], ['glass doors over cupboards', 'glass'], ['reeded glass doors', 'reeded'], ['open shelves', 'open'], ['pull-out baskets', 'pullout'], ['drawers under, doors over', 'drawers']]) {
    for (const w of [0.6, 0.9, 1.2]) larder(`Pantry, ${name}, ${Math.round(w * 100)} cm`, w, 0.6, 'pantry cabinet', { type });
  }
  for (const [name, type, w] of [['shaker doors', 'shaker', 0.9], ['glass doors', 'glass', 0.9], ['pull-out baskets', 'pullout', 0.9], ['drawers', 'drawers', 0.9]]) larder(`Pantry, ${name}, standing open`, w, 0.6, 'open pantry', { type, open: true });
  larder('Narrow pull-out pantry, 45 cm', 0.45, 0.6, 'narrow pantry', { type: 'shaker' });
  larder('Coffee station pantry', 0.9, 0.6, 'coffee bar|coffee station', { type: 'coffee' });
  larder('Appliance pantry, microwave and toaster', 0.9, 0.6, 'appliance garage|microwave pantry', { type: 'appliance' });
  larder('Pantry with a sliding barn door', 0.9, 0.42, 'barn door pantry', { type: 'barn' });
  larder('Walk-in pantry shelving, U-shaped', 1.8, 1.5, 'walk in pantry', { type: 'walkin' });
  larder('Walk-in pantry shelving, L-shaped', 1.5, 1.5, 'walk in pantry', { type: 'walkinl' });
  group = 'Sinks and taps';
  const basin = (name, w, words, unit) => fit(name, 'ksink', w, 0.6, `kitchen sink|${words}`, unit);
  for (const [name, w, words, unit] of [
    ['single bowl, stainless', 0.8, 'single sink', { type: 'under', tap: 'chrome', faucet: 'pulldown' }],
    ['single bowl, granite grey', 0.8, 'composite sink|granite sink', { type: 'under', bowl: 'grey', tap: 'black', faucet: 'square' }],
    ['single bowl, biscuit', 0.8, 'composite sink', { type: 'under', bowl: 'biscuit', faucet: 'pulldown' }],
    ['drop-in, stainless', 0.8, 'drop in sink|top mount sink', { type: 'topmount', tap: 'chrome', faucet: 'lever' }],
    ['drop-in, white', 0.8, 'drop in sink|top mount sink', { type: 'topmount', bowl: 'white', tap: 'chrome' }],
    ['integrated stone', 0.9, 'marble sink|integrated sink|seamless sink', { type: 'integrated', faucet: 'square' }],
    ['low divide', 0.95, 'low divide sink|double sink', { type: 'lowdivide', tap: 'chrome', faucet: 'pulldown' }],
    ['offset double bowl', 0.95, 'offset sink|60 40 sink|double sink', { type: 'offset', tap: 'nickel' }],
    ['triple bowl', 1.2, 'triple sink|three bowl', { type: 'triple', tap: 'chrome', faucet: 'spring' }],
    ['double bowl with drainboard', 1.5, 'drainboard|double sink', { type: 'doubledrainer', tap: 'chrome', faucet: 'pulldown' }],
    ['round bowl', 0.6, 'round sink', { type: 'round', faucet: 'goose' }],
    ['round copper bowl', 0.6, 'copper sink|round sink', { type: 'round', bowl: 'copper', tap: 'copper' }],
    ['long trough, two taps', 1.5, 'trough sink|galley sink', { type: 'trough', tap: 'black', faucet: 'square' }],
    ['under-mount, black with gold tap', 0.8, 'black sink|gold tap', { type: 'under', bowl: 'black', faucet: 'square' }],
    ['square undermount, sharp corners', 0.7, 'square sink|zero radius', { type: 'square', corner: 'sharp', tap: 'chrome', faucet: 'square' }],
    ['square undermount, rounded corners', 0.7, 'square sink', { type: 'square', corner: 'round', tap: 'nickel', faucet: 'pulldown' }],
    ['rectangle undermount, sharp 90° corners', 0.85, 'zero radius sink|sharp corner sink', { type: 'under', corner: 'sharp', tap: 'black', faucet: 'square' }],
    ['rectangle undermount, rounded corners', 0.85, 'rounded sink', { type: 'under', corner: 'round', tap: 'chrome', faucet: 'spring' }],
    ['workstation, sharp corners', 1.0, 'workstation sink|ledge sink', { type: 'work', corner: 'sharp', tap: 'nickel', faucet: 'pulldown' }],
    ['workstation farmhouse, stainless', 0.95, 'workstation sink|stainless farmhouse', { type: 'farm', bowl: 'steel', work: true, corner: 'sharp', tap: 'chrome', faucet: 'spring' }],
    ['farmhouse, white ceramic', 0.9, 'ceramic sink|fireclay sink|apron sink', { type: 'farm', bowl: 'white', corner: 'soft', tap: 'brass', faucet: 'bridge' }],
    ['under-mount, wall tap', 0.8, 'wall mounted tap', { type: 'under', faucet: 'wall' }],
    ['farmhouse, stainless', 0.9, 'stainless apron sink|farmhouse sink', { type: 'farm', bowl: 'steel', tap: 'chrome', faucet: 'pulldown' }],
    ['farmhouse, black', 0.9, 'black farmhouse sink|apron sink', { type: 'farm', bowl: 'black', faucet: 'bridge' }],
    ['farmhouse, sage', 0.9, 'green farmhouse sink|apron sink', { type: 'farm', bowl: 'sage', faucet: 'bridge' }],
    ['farmhouse, navy', 0.9, 'blue farmhouse sink|apron sink', { type: 'farm', bowl: 'navy', faucet: 'bridge' }],
    ['farmhouse, hammered brass', 0.9, 'brass sink|hammered sink', { type: 'farm', bowl: 'brass', hammered: true, faucet: 'bridge' }],
    ['farmhouse, hammered copper', 0.9, 'copper farmhouse|hammered sink', { type: 'farm', bowl: 'copper', hammered: true, tap: 'copper', faucet: 'bridge' }],
    ['farmhouse, low divide', 0.95, 'double farmhouse|apron sink', { type: 'farmlow', faucet: 'bridge' }],
    ['farmhouse with drainboard', 1.4, 'farmhouse drainboard', { type: 'farmdrainer', faucet: 'pillar' }],
    ['vintage, two pillar taps', 0.9, 'vintage sink|belfast sink|pillar taps', { type: 'farm', faucet: 'pillar', tap: 'chrome' }],
  ]) basin(`Sink cabinet, ${name}`, w, words, unit);
  group = 'Backsplashes and shelves';
  for (const [name, metal] of [['brass', 'brass'], ['black', 'black']]) f(`Pot filler, ${name}`, 'potfiller', 0.45, 0.14, 'pot filler|pot tap|tap over the stove', { lift: 1.25, tall: 0.12, unit: { metal } });
  const shelf = (name, w, unit, tall = 0.76) => f(name, 'kshelf', w, 0.28, 'shelf|shelves|floating shelves|open shelves|oak shelves', { unit, lift: 1.4, tall });
  for (const [look, bracket] of [['floating', 'hidden'], ['on brass brackets', 'brass'], ['on oak corbels', 'corbel'], ['on black iron brackets', 'iron'], ['with brass gallery rails', 'rail']]) {
    for (const w of [0.45, 0.9]) shelf(`Three oak shelves ${look}, ${Math.round(w * 100)} cm`, w, { bracket, count: 3 });
  }
  for (const [look, wood] of [['walnut', 'walnut'], ['pale oak', 'light'], ['white', 'white'], ['black', 'black']]) shelf(`Three ${look} floating shelves, 60 cm`, 0.6, { bracket: 'hidden', wood, count: 3 });
  shelf('Two floating oak shelves, 90 cm', 0.9, { bracket: 'hidden', count: 2 }, 0.42);
  // shelves that come already holding things; each thing can be taken off or added to from the panel
  for (const [name, w, words, unit, tall, items] of [
    ["Kids' toy shelves, two white, 90 cm", 0.9, "toy shelf|kids shelf|nursery shelf|playroom shelf", { bracket: 'hidden', wood: 'white', count: 2 }, 0.42, ['teddy', 'rings', 'kidbooks', 'car', 'rocket', 'train']],
    ['Bathroom shelves, three pale oak, 60 cm', 0.6, 'bathroom shelf|towel shelf|over the toilet', { bracket: 'hidden', wood: 'light', count: 3 }, 0.76, ['rolls', 'soap', 'towels', 'cotton', 'pothos', 'diffuser']],
    ['Bedroom shelves, two walnut, 90 cm', 0.9, 'bedroom shelf|bedside shelf', { bracket: 'hidden', wood: 'walnut', count: 2 }, 0.42, ['bookstack', 'lamp', 'photo', 'succulent', 'box', 'candle']],
  ]) f(name, 'kshelf', w, 0.28, `shelf|shelves|floating shelves|${words}`, { unit, lift: 1.4, tall, items });
  shelf('Single floating oak shelf, 1.2 m', 1.2, { bracket: 'hidden', count: 1 }, 0.05);
  shelf('Single oak shelf on brass brackets, 90 cm', 0.9, { bracket: 'brass', count: 1 }, 0.032);
  for (const [name, style] of [['marble slab', 'splashslab'], ['subway tile', 'splashtile'], ['zellige squares', 'splashzellige'], ['vertical ivory tile', 'splashvert']]) {
    for (const w of [1.8, 2.7]) f(`Full-height backsplash, ${name}, ${w} m`, style, w, 0.02, `tall backsplash|${name} backsplash|splashback`, { lift: 0.9, tall: 1.5 });
  }
  group = 'Fridges and dishwashers';
  const wash = (name, w, words, unit) => fit(name, 'kbase', w, 0.6, `dishwasher|${words}`, { type: 'dishwasher', ...unit });
  for (const [name, w, words, unit] of [
    ['hidden controls, stainless', 0.6, 'top control', { look: 'hidden' }],
    ['pocket handle, stainless', 0.6, 'pocket handle', { look: 'pocket' }],
    ['black stainless', 0.6, 'black stainless', { finish: 'blacksteel' }],
    ['white', 0.6, 'white dishwasher', { finish: 'white', look: 'pocket' }],
    ['retro cream', 0.6, 'retro dishwasher', { finish: 'cream' }],
    ['retro mint', 0.6, 'retro dishwasher', { finish: 'mint' }],
    ['slim, 45 cm', 0.45, 'slimline|narrow dishwasher|18 inch', { look: 'hidden' }],
    ['slim, cabinet front, 45 cm', 0.45, 'slimline|18 inch|panel ready', { finish: 'panel' }],
    ['two drawers', 0.6, 'dishwasher drawers|drawer dishwasher', { look: 'drawers' }],
    ['two drawers, cabinet front', 0.6, 'dishwasher drawers|panel ready', { look: 'drawers', finish: 'panel' }],
    ['single drawer over a drawer', 0.6, 'drawer dishwasher', { look: 'onedrawer' }],
    ['open, racks pulled out', 0.6, 'open dishwasher', { open: true }],
  ]) wash(`Dishwasher, ${name}`, w, words, unit);
  fit('Dishwasher, raised in a tall cabinet', 'ktower', 0.65, 0.62, 'dishwasher|raised dishwasher', { type: 'dish' }, { tall: 2.1 });
  for (const [colour, finish] of [['white', 'white'], ['black', 'black']]) f(`Countertop dishwasher, ${colour}`, 'kdishtop', 0.55, 0.5, 'dishwasher|portable dishwasher|compact dishwasher', { unit: { finish }, lift: 0.9, tall: 0.46 });
  group = 'Fridges and dishwashers';
  const cool = (name, w, d, words, unit, tall) => fit(name, 'kfridge', w, d, `fridge|refrigerator|${words}`, unit, { tall });
  for (const [name, type, w, d, tall] of [['French door fridge', 'french', 0.91, 0.75, 1.78], ['Four-door fridge', 'french4', 0.91, 0.75, 1.78], ['Side-by-side fridge', 'side', 0.91, 0.75, 1.78],
    ['Bottom freezer fridge', 'bottom', 0.76, 0.72, 1.75], ['Top freezer fridge', 'top', 0.71, 0.72, 1.7]]) {
    for (const [colour, finish] of [['stainless', 'steel'], ['black stainless', 'blacksteel'], ['white', 'white'], ['black', 'black']]) cool(`${name}, ${colour}`, w, d, `${colour} fridge`, { type, finish }, tall);
  }
  cool('French door fridge with water dispenser', 0.91, 0.75, 'water dispenser', { type: 'french', water: true }, 1.78);
  cool('Side-by-side fridge with ice and water', 0.91, 0.75, 'ice maker|water dispenser', { type: 'side', water: true }, 1.78);
  cool('French door fridge, cabinet front, built in', 0.91, 0.65, 'panel ready|integrated fridge', { type: 'french', finish: 'panel', surround: true }, 2.3);
  cool('French door fridge in a cabinet surround', 1.0, 0.7, 'fridge surround|built in fridge', { type: 'french', surround: true }, 2.3);
  cool('Bottom freezer fridge in a cabinet surround', 0.84, 0.7, 'fridge surround|built in fridge', { type: 'bottom', surround: true }, 2.3);
  cool('French door fridge, standing open', 0.91, 0.75, 'open fridge', { type: 'french', open: true }, 1.78);
  cool('All-fridge column', 0.61, 0.65, 'column fridge', { type: 'column' }, 2.13);
  cool('All-freezer column', 0.61, 0.65, 'column freezer|freezer', { type: 'column' }, 2.13);
  cool('Upright freezer', 0.76, 0.72, 'freezer|standing freezer', { type: 'column', finish: 'white' }, 1.7);
  for (const [colour, finish] of [['stainless', 'steel'], ['black stainless', 'blacksteel']]) {
    cool(`French door fridge with door screen, ${colour}`, 0.91, 0.75, 'smart fridge|screen fridge', { type: 'french', finish, screen: true }, 1.78);
    cool(`French door fridge with glass window, ${colour}`, 0.91, 0.75, 'window fridge|knock on fridge', { type: 'french', finish, window: true, water: true }, 1.78);
  }
  cool('Fridge and freezer columns', 1.22, 0.65, 'twin columns|column fridge', { type: 'twin' }, 2.13);
  cool('Fridge and freezer columns, cabinet front', 1.22, 0.65, 'panel ready|integrated fridge', { type: 'twin', finish: 'panel' }, 2.13);
  for (const [colour, finish] of [['cream', 'cream'], ['mint', 'mint'], ['red', 'red'], ['pale blue', 'blue'], ['black', 'black']]) cool(`Retro fridge, ${colour}`, 0.6, 0.65, 'retro fridge|vintage fridge', { type: 'retro', finish }, 1.55);
  cool('Glass door fridge, one door', 0.61, 0.65, 'glass fridge|display fridge', { type: 'glass', finish: 'black' }, 1.95);
  cool('Glass door fridge, two doors', 1.2, 0.65, 'glass fridge|display fridge', { type: 'glass' }, 1.95);
  // the slim 24 inch fridges sold for apartments and small kitchens
  for (const [name, words, unit, d, tall] of [
    ['24 in bottom freezer fridge, counter depth', 'counter depth', { type: 'bottom', finish: 'silver', grip: 'rail', cut: 0.42 }, 0.62, 1.87],
    ['24 in top freezer fridge, silver', 'top freezer', { type: 'top', finish: 'silver', grip: 'groove', cut: 0.68 }, 0.65, 1.68],
    ['24 in bottom freezer fridge, slate', 'slate|grey fridge', { type: 'bottom', finish: 'slate', grip: 'groove', cut: 0.37, feet: true }, 0.65, 1.83],
    ['24 in French door fridge, two freezer drawers', 'french door|control panel', { type: 'french4', finish: 'steel', grip: 'groove', low: 0.3, cut: 0.5, panel: true }, 0.65, 1.9],
    ['24 in bottom freezer fridge, rounded doors', 'bright stainless', { type: 'bottom', finish: 'bright', grip: 'none', curve: true, cut: 0.44 }, 0.63, 1.86],
    ['24 in top freezer fridge, stainless', 'top freezer|apartment package', { type: 'top', finish: 'steel', grip: 'groove', cut: 0.68 }, 0.65, 1.68],
  ]) cool(name, 0.61, d, `24 inch|24 in|apartment fridge|narrow fridge|${words}`, unit, tall);
  fit('24 in dishwasher, black control strip', 'kbase', 0.61, 0.6, 'dishwasher|24 inch|apartment package', { type: 'dishwasher', finish: 'steel', look: 'pocket', strip: 'black' });
  cool('Compact fridge', 0.5, 0.52, 'mini fridge|bar fridge', { type: 'mini' }, 0.85);
  cool('Under-counter fridge drawers', 0.6, 0.6, 'fridge drawer', { type: 'drawers' }, 0.86);
  for (const [name, finish] of [['Dishwasher, stainless, under counter', 'steel'], ['Dishwasher, cabinet front', 'panel'], ['Dishwasher, black, under counter', 'black']]) fit(name, 'kbase', 0.6, 0.6, 'dishwasher', { type: 'dishwasher', finish });

  /* Everything in its own part of the library. Items filed under the kitchen or dining are sorted by what they are. */
  const BY_STYLE = {
    'Base cabinets': 'basecab drawerbase trashpull', 'Corner cabinets': 'cornercab', 'Wall cabinets': 'wallcab glasscab reededcab underlight',
    'Pantry and tall': 'pantry larder4 openlarder larderwall pantrywall ovenwall kpantry', 'Islands and counters': 'ucounter shakerisland waterfall kisland worktopslab',
    'Sinks and taps': 'sinkbase doublesink drainsink kitchentap blacktap tapset', 'Ranges and cooktops': 'range cooktop hobbase stove', 'Ovens and microwaves': 'walloven oventower microwave',
    'Range hoods': 'hood oakhood chimneyhood flathood', 'Fridges and dishwashers': 'fridge frenchfridge kfridge kdishtop freezer chest steelfridge fridgesurround winecooler icemaker dishwasher',
    'Backsplashes and shelves': 'splashtile splashslab splashzellige splashvert potfiller oakshelves kshelf', Living: 'leathersofa leathersectional pedtable builtinshelves brassshelves',
    Decor: 'charcoalrug waverug', Lighting: 'pdbrassdome pdschool brasspendant branchlight domependant linearpendant jointlamp pdblack pdbrass pdsage pdopal pdglobe pdflute pdrattan pdpleat pdcyl pdlantern pdbar pdglobebar pdshade', Electrical: 'outlet',
    'Stairs and structure': 'floorvoid floorhole floorfill soffit', Windows: 'gablewall', Kids: 'stairbunk towerbunk kdesk folddesk kidchair bookdisplay toybins kidwardrobe dinobunk oakdesk domelamp plantshelf corkboard opencloset wovenrunner artdesk playkitchen rockhorse dollhouse kpegboard', Bathroom: 'drawervanity showerdoor',
    Bedroom: 'wardrobe', 'Dividers and partitions': 'slatwall partition divider',
  };
  const BY_NAME = [[/stool|chair/i, 'Dining'], [/sink|\btap\b|pot filler/i, 'Sinks and taps'], [/hob\b|cooktop/i, 'Ranges and cooktops'], [/hood/i, 'Range hoods'],
    [/oven|microwave|built-in appliance/i, 'Ovens and microwaves'], [/fridge|refrigerator|freezer|dishwasher/i, 'Fridges and dishwashers'],
    [/island/i, 'Islands and counters'], [/wall cabinet/i, 'Wall cabinets'], [/tall .*cabinet/i, 'Pantry and tall']];
  const styled = new Map(Object.entries(BY_STYLE).flatMap(([name, styles]) => styles.split(' ').map((s) => [s, name])));
  const homeOf = (i) => {
    const s = i.style || '';
    if (i.group !== 'Kitchen' && i.group !== 'Dining') return i.group;
    if (s === 'kunit') return { wall: 'Wall cabinets', tall: 'Pantry and tall' }[(i.unit || {}).kind] || 'Base cabinets';
    if (/^Kitchen island/.test(i.name)) return 'Islands and counters'; // an island with a hob is still an island
    if (styled.has(s)) return styled.get(s);
    if (styled.has(i.type)) return styled.get(i.type);
    if (i.group === 'Dining') return 'Dining';
    if (i.type === 'sink') return 'Sinks and taps';
    if (i.type === 'counter' || s === 'bar') return 'Islands and counters';
    const named = BY_NAME.find(([pattern]) => pattern.test(i.name));
    return named ? named[1] : 'On the counter';
  };
  const ENTRY = ['mudbench', 'shoerack', 'halltree', 'slatbench', 'coatrack', 'lockers'];
  for (const i of ITEMS) i.group = ENTRY.includes(i.style) || i.name === 'Broom cupboard' ? 'Mudroom and entry' : i.style === 'curtain' ? 'Curtains and blinds' : /rug$/.test(i.style || '') || /^(Rug,|Runner rug|Cowhide rug)/.test(i.name) ? 'Rugs' : homeOf(i);
  const KITCHEN_GROUPS = ['Base cabinets', 'Corner cabinets', 'Wall cabinets', 'Pantry and tall', 'Islands and counters', 'Sinks and taps', 'Ranges and cooktops',
    'Ovens and microwaves', 'Range hoods', 'Fridges and dishwashers', 'Backsplashes and shelves', 'On the counter'];

  const LINES = ['wall', 'door', 'sliding', 'opening', 'window'];

  /* No longer offered: models that came through badly, or are so detailed they slow the 3D view.
     They stay known, so plans that already hold one still open and look as they did. */
  const RETIRED = ['Under-counter fridge', 'Kitchen, 4.5 m cabinet run with island, hood and stools', 'Panasonic NR-BW465XSVN fridge freezer', 'Tall open cabinet, 50 cm', 'Open wall cabinet, 70 cm',
    'Fridge freezer, stainless steel', 'Range hood, chimney, flat canopy', 'Bookcase, brass frame, styled shelves',
    'Bunk bed, dark wood, wide bottom bunk and stairs', 'Bunk bed set with a tower and slide', 'Shower door, glass, 85 cm',
    'Kitchen sink, double bowl, with spring tap', 'Figure M-03X',
    'Vanity, black, four drawers, brass handles', 'Floor lamp, jointed arm, black and brass',
    // these arrived as empty frames or a stool with no seat; the any-width cabinets and other stools do the job
    'Low stool, wooden legs', 'Open base cabinet, 80 cm', 'Open base cabinet, 60 cm', 'Open base cabinet, 40 cm', 'Open base cabinet, 20 cm',
    'Base cabinet, 80 cm, with drawer opening', 'Base cabinet, 100 cm, with two drawers', 'Base cabinet, 45 cm, with shelves',
    // rough downloaded sinks, hobs and ovens; the drawn ones are to size and have real depth
    'Cooktop, 77 cm', 'Gas hob, 86 cm', 'Gas hob, four burners, 76 cm', 'Gas hob, four burners, 51 cm', 'Gas hob, five burners, 72 cm', 'Corner sink, stainless, double bowl',
    'Sink unit, single bowl, with spring tap', 'Built-in oven in a cabinet, 60 cm', 'Built-in appliance, 57 cm, stainless', 'Tall cabinet with built-in appliance, 60 cm',
    'Curtain panel, sheer linen',
    // its downloaded pattern is a blur of squares; the drawn rugs replace it
    'Rug, brown and cream, 1.1 × 2.4 m',
    // the audit of every item: models that draw ragged, blotchy or broken, and second copies of one already there
    'Bedside table, rose-gold frame, white drawer', 'Headboard, curved, woven tan, 2.1 m', 'Headboard, tall rattan, 2.1 m',
    'Bed made up with grey bedding, 2.5 m wide', 'Bed, 120 cm, tall grey panel headboard, white bedding', 'Bed, single, charcoal throw on a white base',
    'Bed, single, tall wood headboard, orange cushions', 'Bed, double, teal upholstered headboard', 'Bed, single, dark grey headboard, patterned throw',
    'Bed, small double, mint green with drawers', 'Mattress on the floor with bedding', 'Bed, double, iron headboard and wooden posts',
    'Bed, king, beige upholstered, tall headboard', 'Kids bed, pink floral bedding', 'Kids house bed with a trundle', 'Loft bed, oak, with a ladder',
    'Bunk bed, oak, with a ladder', 'Cot, white, with a canopy', 'Kids teepee bed', 'Kids bed, scalloped headboard, moon and stars',
    'Kids alcove bed in an arched wooden niche', 'Coffee table, round, gold frame', 'Side table, gold pedestal, round top',
    'Side table, round wood top, brass stem', 'Pouf, round, pale yellow', 'Egg chair, red wire frame, white seat', 'Lounge chair and ottoman, woven leather straps',
    'Side table, stone top on a gold base, with decor', 'Sofa, dark green velvet, low back, 2.3 m', 'Wingback armchair, dark green',
    'Egg chair and footstool, patterned fabric', 'Pouf, square, teal pattern', 'Tub chair, blue velvet, brass cantilever base', 'Side table, solid wood drum',
    'Coffee table, black marble, brass base, 2.3 m', 'Armchair, grey shell, black legs', 'Antelope head sculpture on a stand', 'Stack of magazines and books',
    'Cushion, orange, soft', 'Books, white spines, in a stack', 'Lilies in a glass vase', 'Eiffel Tower ornament on books', 'Urn, dark carved wood, with lid',
    'Wall art, abstract, black and gold', 'Wall art, black and wood panels', 
    
    'Dining set, oak table, six grey chairs',
    'Dining table, oak, carved top, 2 m', 'Bistro set, round table, two rattan chairs', 
    'Dining set, dark wood, six oval-back chairs', 'Dining set, dark wood table, white chairs', 
    'Dining set, rough wood table, pale chairs', 'Dining set, grey top, six white chairs', 'Bar stool, chrome', 'Kitchen tap, pull-down',
    'Kitchen tap, spring spout', 'Pot filler tap, folding arm, wall mounted', 'Microwave oven', 'Refrigerator, grey, top freezer', 'Fridge, white',
    'Fridge, aluminium finish', 'Bosch B36CD50SNS French door fridge', 'Fridge freezer, black and white, with display', 'Fridge freezer, tall, 60 cm',
    'Fridge freezer, steel, with water dispenser', 'Range hood, chimney, angled front', 'Pendant lamp, black woven shade', 'Wall lamp, white swing arm',
    'Tissue box, square', 'Bathtub, freestanding, oval, with overflow', 'Toiletry bottles and jars, set of six', 'Toilet, smart, with bidet seat, no cistern',
    'Toilet, slim, tall cistern', 'Toilet, rounded cistern', 'Toilet, classic two-piece', 'Toilet, one-piece, low cistern', 'Pedestal basin, oval, three tap holes',
    'Office chair, pale grey, on castors', 'Desk lamp, white dome, long arm', 'Office chair, white upholstered swivel', 'Plate of cooked meat', 'Tray, 46 cm',
    'Salt bowl', 'Olive oil bottle with olive', 'Dinner plate', 'Drinking glass', 'Pot, black, round', 'Washing machine, front loading, steel',
    'Fireplace (detailed)', 'Office chair, detailed', 'Baby crib, detailed', 'Dishwasher, detailed', 'Double vanity, detailed',
    'Corner bathtub, detailed', 'Freestanding island bath', 'Jacuzzi, detailed', 'Television, detailed', 'Aquarium, detailed', 'Bonsai tree',
    'Rattan sofa', 'Beach chair', 'Step ladder', 'Baby high chair', 'Indoor exercise bike',
    'Mudroom wall, wardrobe, drawers and slatted hook bench, 90 in', 'Mudroom wall, white fronts, 90 in', 'Mudroom wall, sage fronts, 90 in'];
  const retired = (entry) => RETIRED.includes(entry.name) || /^(Seated person|Person) \d+$/.test(entry.name);

  // still found by writing their name, but left off the shelves beside the fuller versions
  const SUPERSEDED = ['Cooker', 'Corner cabinet',
    // downloaded bathroom pieces that our own drawings do better: not offered now, still shown on plans that have them
    'Toilet, close-coupled, round seat', 'Toilet, one-piece, seat lid up', 'Toilet, one-piece, long bowl', 'Toilet, two-piece, top button', 'Toilet, square, modern',
    'Toilet, round front, side lever', 'Toilet, wall-hung, with flush plate and brush', 'Toilet bowl, wall-hung', 'Basin tap, tall single lever',
    'Shower column with rain head and hand shower', 'Shower column, black, rain head', 'Pedestal basin, wide ledge', 'Pedestal basin, classic square',
    // downloaded chairs and pendants that our own drawings do better
    'Dining chair, round back, dark green, metal legs', 'Tub dining chair, dark green bouclé', 'Dining chair, patterned fabric, walnut shell', 'Dining chair, cream bouclé, dark wood legs',
    'Dining chair, round bouclé back, black legs', 'Dining chair, walnut frame, cream seat', 'Dining chair, dark wood, tall slatted back', 'Dining armchair, walnut, open curved arms',
    'Dining armchair, woven frame, cream seat', 'Pendant lamp, black dome shade', 'Pendant lamp, cage shade', 'Pendant lamps, wire cage, set of three', 'Pendant lamp, layered white globe',
    'Pendant lamps, row of four black cones',
    // and the same for a fan, a tap and a dishwasher we already draw
    'Ceiling fan, four grey blades', 'Kitchen tap, swan neck, chrome', 'Dishwasher, black, steel handle',
    // other widths of a cabinet that is listed once: the width is chosen after it is put down
    'Shaker base cabinet, 100 cm', 'Shaker base cabinet, 80 cm, wide', 'Shaker base cabinet, 80 cm', 'Shaker base cabinet, 45 cm', 'Shaker base cabinet, 40 cm',
    'Shaker wall cabinet, 70 cm', 'Shaker wall cabinet, 110 cm',
    ...['shaker doors', 'glass doors over cupboards', 'reeded glass doors', 'open shelves', 'pull-out baskets', 'drawers under, doors over']
      .flatMap((type) => [`Pantry, ${type}, 60 cm`, `Pantry, ${type}, 120 cm`]),
    // the same cabinet drawn open: "Show it open" does this
    'Pantry, shaker doors, standing open', 'Pantry, glass doors, standing open', 'Pantry, pull-out baskets, standing open', 'Pantry, drawers, standing open',
    'Corner cabinet, lazy Susan, open', 'Corner cabinet, diagonal front, open', 'Corner drawers, open', 'Blind corner, pull-out baskets, open', 'Blind corner, swing-out trays, open',
    'Corner wall cabinet, L-shaped, open', 'Corner wall cabinet, diagonal, open'];
  /* ---------- cabinets come in standard sizes ---------- */
  /* Widths, depths and heights as they are sold in North America, in inches: a piece is put down at one of them.
     Any other size can still be typed afterwards. */
  const IN = 0.0254;
  const WIDTHS = [9, 12, 15, 18, 21, 24, 27, 30, 33, 36, 39, 42, 45, 48, 54, 60, 66, 72, 78, 84, 90, 96, 102, 108, 114, 120, 126, 132, 144];
  const HIGH = [12, 15, 18, 21, 24, 30, 36, 42, 48, 60, 72, 84, 90, 96, 108];
  const nearest = (metres, list) => (metres > (list[list.length - 1] + 6) * IN ? metres : list.reduce((a, b) => (Math.abs(b * IN - metres) < Math.abs(a * IN - metres) ? b : a)) * IN);
  const BASE = ['basecab', 'drawerbase', 'sinkbase', 'hobbase', 'doublesink', 'kbase', 'ksink', 'trashpull'];
  const UPPER = ['wallcab', 'glasscab', 'reededcab'];
  const TALL = ['pantry', 'kpantry', 'ktower', 'walloven', 'larder4', 'openlarder', 'larderwall', 'pantrywall', 'ovenwall'];
  const VANITY = ['legvanity', 'roundvanity', 'slabvanity', 'drawervanity', 'builtinvanity', 'builtinvanityl', 'floatvanity', 'vanitytower', 'basin', 'basins', 'basinrect', 'basinsrect'];
  const APPLIANCE = ['krange', 'range', 'kcooktop', 'cooktop', 'kfridge', 'khood', 'hood', 'dishwasher', 'kisland', 'shakerisland', 'kshelf'];
  /* The standard width, depth and height (null where a piece has none) for something of this style. */
  function standardSize(style, unit, w, d, tall) {
    const kind = (unit || {}).kind, type = (unit || {}).type;
    const upper = UPPER.includes(style) || (style === 'kunit' && kind === 'wall');
    const cabinet = upper || BASE.includes(style) || TALL.includes(style) || style === 'kunit';
    let out = null;
    if (style === 'kcorner' || style === 'cornercab') {
      if (unit && unit.wall) out = { w: 24 * IN, h: 24 * IN };
      else if (type === 'blind' || type === 'lemans') out = { w: nearest(w, WIDTHS), h: 24 * IN };
      else out = { w: 36 * IN, h: 36 * IN };
    } else if ((unit || {}).front === 'filler') out = { w: Math.max(1, Math.round(w / IN)) * IN, h: upper ? 12 * IN : 24 * IN };
    else if ((unit || {}).front === 'garage') out = { w: nearest(w, WIDTHS), h: 16 * IN };
    else if (upper) out = { w: nearest(w, WIDTHS), h: 12 * IN };
    else if (TALL.includes(style) && d > 0.7) out = null; // a walk-in's shelving, not a cabinet
    else if (cabinet) out = { w: nearest(w, WIDTHS), h: 24 * IN };
    else if (VANITY.includes(style)) out = { w: nearest(w, WIDTHS), h: 21 * IN };
    else if (style === 'dishwasher' || (style === 'kbase' && type === 'dishwasher')) out = { w: 24 * IN, h: 24 * IN };
    else if (APPLIANCE.includes(style)) out = { w: nearest(w, WIDTHS), h: Math.round(d / IN) * IN };
    if (out && tall > 0 && (upper || TALL.includes(style))) out.tall = nearest(tall, HIGH);
    return out;
  }
  /* Everything else is sold in whole inches too, and many things in one usual size. [name or style, width, depth] */
  const BEDS = [[/california/i, 72, 84], [/king/i, 76, 80], [/queen/i, 60, 80], [/twin xl/i, 38, 80], [/double|full/i, 54, 75], [/twin|single/i, 39, 75]];
  const USUAL = [
    [/^armchair$/i, 33, 35], [/^two-seat sofa$/i, 64, 36], [/^three-seat sofa$/i, 84, 36], [/^four-seat sofa$/i, 108, 36],
    [/^coffee table$/i, 48, 24], [/^long table$/i, 96, 40], [/^bathtub$/i, 60, 30], [/^shower$/i, 36, 36], [/^corner shower$/i, 36, 36],
    [/^shower with bench$/i, 60, 36], [/^fridge$/i, 30, 30], [/^cooker$/i, 30, 26], [/^nightstand$/i, 22, 18], [/^dresser$/i, 60, 20],
    [/^single door$/i, 36], [/^narrow door$/i, 30], [/^wide door$/i, 42], [/^double door$/i, 60], [/^french doors$/i, 60], [/^sliding door$/i, 72], [/^triple sliding door$/i, 108],
    [/^window$/i, 48], [/^small window$/i, 24], [/^wide window$/i, 72],
  ];
  const whole = (metres) => Math.round(metres / IN) * IN;
  // a length close to a half-foot step is one that was meant to be on it
  const even = (metres) => { const inches = metres / IN, six = Math.round(inches / 6) * 6; return (inches >= 20 && Math.abs(six - inches) <= 1.3 ? six : Math.round(inches)) * IN; };
  const HOODS = ['khood', 'hood', 'oakhood', 'chimneyhood', 'flathood'];
  function standardise(entry) {
    if (['wall', 'curve', 'stairs', 'floorover'].includes(entry.type)) return;
    const cabinet = entry.type === 'furniture' && standardSize(entry.style, entry.unit, entry.w, entry.h, entry.tall);
    const bed = entry.type === 'bed' && BEDS.find(([name]) => name.test(entry.name));
    const usual = USUAL.find(([name]) => name.test(entry.name));
    if (entry.type === 'door' && !['garage', 'revolving', 'barn'].includes(entry.style)) { // the door's own width, and 2 in of jamb round it
      const own = usual ? usual[1] : Math.round(entry.w / IN);
      const sold = entry.sidelights ? own : [24, 28, 30, 32, 34, 36, 42, 48, 54, 60, 64, 72].reduce((a, b) => (Math.abs(b - own) < Math.abs(a - own) ? b : a));
      entry.w = (sold + 2) * IN;
      return;
    }
    if (cabinet) Object.assign(entry, cabinet);
    else if (bed) Object.assign(entry, { w: bed[1] * IN, h: bed[2] * IN });
    else if (usual) Object.assign(entry, { w: usual[1] * IN, ...(usual[2] ? { h: usual[2] * IN } : {}) });
    else {
      entry.w = even(entry.w);
      if (entry.h > 0) entry.h = entry.round ? entry.w : even(entry.h);
    }
    if (!cabinet && entry.tall > 0) entry.tall = whole(entry.tall);
    if (/^splash/.test(entry.style || '') && entry.lift > 0 && entry.tall < 0.6) entry.tall = 18 * IN; // counter to the uppers
    if (entry.lift > 0) { // off the floor: on a 36 in counter, uppers 18 in above it, hoods 30 in above the cooking
      const at = entry.lift;
      entry.lift = HOODS.includes(entry.style) ? 66 * IN : at > 0.87 && at < 0.93 ? 36 * IN
        : at > 1.33 && at < 1.46 && (UPPER.includes(entry.style) || entry.style === 'kshelf' || (entry.unit || {}).kind === 'wall' || (entry.unit || {}).wall) ? 54 * IN : whole(at);
    }
  }
  /* ---------- finished bathrooms, dressing rooms and kitchens (interiors.js) ---------- */
  const inch = (v) => Math.round(v * 254) / 10000;
  const piece = (name, style, w, d, words, extra = {}) => f(name, style, inch(w), inch(d), words, extra);
  group = 'Mudroom and entry';
  piece('Mudroom wall, wardrobe, drawers and slatted hook bench, 90 in', 'mudwall', 90, 18, 'mudroom|mud room|built in|built-in storage|entryway|hall tree|coat closet|bench', { tall: inch(90) });
  piece('Mudroom wall, white fronts, 90 in', 'mudwall', 90, 18, 'mudroom|built in|entryway|white mudroom', { tall: inch(90), unit: { paint: '#efece5' } });
  piece('Mudroom wall, sage fronts, 90 in', 'mudwall', 90, 18, 'mudroom|built in|entryway|sage mudroom', { tall: inch(90), unit: { paint: '#98a08a' } });
  piece('Mudroom end shelves, open, 9 in', 'mudshelf', 9, 18, 'mudroom|open shelves|shelf tower|end shelves', { tall: inch(90) });
  piece('Mudroom wardrobe over drawers, 39 in', 'mudwardrobe', 39, 18, 'mudroom|coat closet|wardrobe|built in', { tall: inch(90) });
  piece('Mudroom hook bench, slats and drawers, 42 in', 'mudbench', 42, 18, 'mudroom|hook bench|hall tree|bench', { tall: inch(90) });
  piece('Mudroom wardrobe and hook bench, compact, 60 in', 'mudwall', 60, 18, 'mudroom|compact mudroom|small entry|built in', { tall: inch(84) });
  piece('Mudroom lockers, open, three bays, sage', 'mudlockers', 54, 16, 'mudroom lockers|cubbies|boot cubby|entryway', { tall: inch(84) });
  piece('Mudroom lockers, open, two bays, white', 'mudlockers', 36, 16, 'mudroom lockers|cubbies|small entry', { tall: inch(84), unit: { paint: '#efece5' } });
  piece('Mudroom lockers with vented doors, three bays', 'closedlockers', 54, 16, 'mudroom lockers|closed lockers|entryway', { tall: inch(84) });
  piece('Built-in shoe tower, open shelves and boot space', 'shoewall', 36, 14, 'shoe storage|built in shoe|shoe shelves|shoe wall|boot storage', { tall: inch(84) });
  piece('Built-in shoe cupboard, shaker doors', 'shoecupboard', 36, 14, 'shoe storage|shoe cupboard|shoe closet|built in shoe', { tall: inch(84) });
  piece('Shoe bench with two deep drawers and cushion', 'shoebench', 48, 16, 'shoe storage|shoe bench|drawer bench|window seat|entry bench');
  piece('Slim tip-out shoe cabinet, 10 in deep', 'tipout', 30, 10, 'shoe cabinet|narrow entry|slim shoe storage|flip drawer|small space', { tall: inch(48) });
  piece('Broom cupboard, tools, bucket and shelves, 24 in', 'broomcab', 24, 16, 'broom storage|broom closet|cleaning cupboard|mop storage|utility', { tall: inch(84) });
  piece('Broom cupboard, standing open, 24 in', 'broomcab', 24, 16, 'broom storage|broom closet|open broom cupboard|mop', { tall: inch(84), open: 100 });
  piece('Cleaning cupboard, standing open, hanging cordless vacuum, 24 in', 'broomcab', 24, 16, 'broom storage|vacuum cupboard|dyson cupboard|hanging vacuum', { tall: inch(84), unit: { vac: true }, open: 100 });
  piece('Broom cupboard, slim, 16 in', 'broomcab', 16, 14, 'broom storage|narrow broom cupboard|small space', { tall: inch(71) });
  piece('Cleaning cupboard, wide, with side shelves, 30 in', 'broomcab', 30, 16, 'broom storage|cleaning cupboard|vacuum cupboard', { tall: inch(84) });
  piece('Broom and mop rail on the wall', 'toolrail', 30, 6, 'broom holder|mop holder|tool rail|broom storage|small space');
  piece('Fold-down wall bench with hooks', 'foldbench', 36, 15, 'fold down bench|folding bench|wall seat|small entry|small space');
  piece('Corner mudroom bench, cubbies, slats and hooks', 'cornermud', 48, 48, 'corner bench|corner mudroom|l shaped bench|small space|entry', { tall: inch(76) });
  piece('Hall tree with mirror, hooks and drawer bench, 30 in', 'mirrorhall', 30, 15, 'hall tree|entry mirror|narrow entry|small space|exit', { tall: inch(76) });
  piece('Peg rail with shelf, coats and hat', 'pegrail', 36, 10, 'peg rail|shaker pegs|coat hooks|wall hooks|small space|by the door', { lift: inch(52) });
  piece('Boot tray with pebbles and rain boots', 'boottray', 30, 15, 'boot tray|wet boots|by the door|back door');
  group = 'Bathroom';
  piece('Vanity, oak on slim legs, square basin and wall tap, 48 in', 'legvanity', 48, 21, 'oak vanity|vanity on legs|vessel basin vanity|bathroom vanity', { tall: inch(36) });
  piece('Vanity, floating walnut, round basin and wall tap, 36 in', 'roundvanity', 36, 21, 'walnut vanity|floating vanity|round basin|vessel basin', { lift: inch(12), tall: inch(26) });
  piece('Vanity, floating oak, two drawers, moulded basin, 36 in', 'slabvanity', 36, 21, 'oak vanity|floating vanity|integrated basin', { lift: inch(12), tall: inch(24) });
  piece('Bathtub, deep soaking, alcove, 60 × 32 in', 'alcovetub', 60, 32, 'alcove tub|soaking tub|deep tub|bathtub', { tall: inch(22) });
  piece('Bathtub, soaking, tiled front, 60 × 32 in', 'alcovetub', 60, 32, 'alcove tub|tiled tub|tiled apron|bathtub', { tall: inch(22), unit: { apron: 'tiled', tap: 'none' } });
  piece('Glass bath screen, brass', 'bathscreen', 32, 2, 'shower screen|tub screen|bath screen|glass panel', { lift: inch(22), tall: inch(56) });
  piece('Rain shower head on a wall arm', 'rainarm', 10, 18, 'rain head|rain shower|shower head', { lift: inch(80), tall: inch(6) });
  piece('Shower column, rain head and hand shower', 'showercolumn', 10, 20, 'shower column|shower set|rain shower', { lift: inch(34), tall: inch(52) });
  piece('Hand shower on a slide rail', 'showerslide', 8, 8, 'hand shower|shower rail|slide bar', { lift: inch(36), tall: inch(26) });
  for (const [name, tile, words] of [
    ['Tiled wall, large beige marble, to the ceiling', 'beige', 'marble tile|beige tile|large tile'], ['Tiled wall, vertical ribbed, to the ceiling', 'reed', 'ribbed tile|kit kat tile|reeded tile|finger tile'],
    ['Tiled wall, fine fluted, to the ceiling', 'flute', 'fluted tile|fluted wall'], ['Tiled wall, small white squares, to the ceiling', 'square', 'square tile|white tile']]) piece(name, 'splashwall', 60, 0.5, `tile wall|wall tile|shower wall|${words}`, { tall: inch(96), unit: { tile } });
  piece('Wall niche, long, with bottles', 'tileniche', 36, 3.5, 'niche|shower niche|shampoo niche', { lift: inch(42), tall: inch(14) });
  piece('Floating shelf with bottles and towel', 'bottleshelf', 30, 7, 'bath shelf|bathroom shelf|floating shelf', { lift: inch(50), tall: inch(9) });
  piece('Hand towel on a brass hook', 'hooktowel', 13, 3, 'towel|towel hook|hanging towel', { lift: inch(30), tall: inch(26) });
  piece('Rolled towels, stack of three', 'towelstack', 14, 10, 'towels|rolled towels', { tall: inch(9) });
  group = 'Bedroom';
  for (const [name, kind, d, words] of [
    ['Closet unit, lit, open shelves, 36 in', 'shelves', 16, 'closet shelves|shoe shelves|open shelving'], ['Closet unit, lit, long hanging, 36 in', 'hang', 24, 'closet rod|hanging rod|wardrobe|clothes'],
    ['Closet unit, lit, double hanging, 36 in', 'double', 24, 'closet rod|double hang|clothes'], ['Closet unit, lit, drawers and shelves, 36 in', 'drawers', 20, 'closet drawers|closet organizer'],
    ['Closet unit, lit, shoe wall, 36 in', 'shoes', 14, 'shoe wall|shoe shelves|shoes']]) piece(name, 'closetlit', 36, d, `closet|walk-in closet|dressing room|${words}`, { tall: inch(96), unit: { kind }, front: 'flat' });
  piece('Closet corner unit, lit, hanging and shelves, 42 in', 'closetlit', 42, 42, 'closet|walk-in closet|corner closet|corner wardrobe|dressing room|L-shaped closet', { tall: inch(96), unit: { kind: 'corner' }, front: 'flat' });
  piece('Mirrored closet doors in oak frames', 'oakmirrors', 60, 3, 'mirror doors|closet doors|full height mirror', { tall: inch(96) });
  piece('Suitcase, rolling', 'suitcase', 16, 10, 'suitcase|luggage|carry on', { tall: inch(26) });
  piece('Handbag', 'handbag', 13, 6, 'handbag|purse|bag', { tall: inch(12) });
  group = 'On the counter';
  piece('Electric kettle, steel', 'kettle', 8, 10, 'kettle|tea kettle|electric kettle', { lift: inch(36), tall: inch(10) });
  piece('Coffee maker, drip', 'coffeemaker', 8, 11, 'coffee maker|coffee machine|coffee', { lift: inch(36), tall: inch(13.5) });
  group = 'Decor';
  piece('Wall clock, round, 12 in', 'wallclock', 12, 2, 'clock|wall clock', { lift: inch(66), tall: inch(12) });
  group = 'Bathroom';
  piece('Toilet roll holder with roll', 'paperholder', 7, 5, 'toilet paper|toilet roll|paper holder|tp', { lift: inch(24), tall: inch(7) });
  group = 'Laundry and utility';
  // front loaders are 27 in wide and 39 high; a stacked pair stands 68 to 76 in
  for (const [finish, fill, words] of [['platinum', '#b4aea5', 'stainless|silver'], ['black steel', '#3a3b3d', 'black']]) {
    piece(`Washing machine, ${finish}`, 'washer', 27, 32, `${words} washer`, { fill });
    piece(`Dryer, ${finish}`, 'dryer', 27, 32, `${words} dryer`, { fill });
    piece(`Stacked washer and dryer, ${finish}`, 'washstack', 27, 32, `${words} stacked washer`, { fill });
  }
  piece('Compact washer and dryer, stacked, 24 in', 'washstack', 24, 24, 'compact washer|apartment washer|24 inch washer', { tall: inch(67) });
  for (const [name, kind, w, d, words, extra] of [
    ['Laundry tub, two basins', 'twin', 45, 23, 'double laundry sink|twin tub|double utility sink', {}],
    ['Laundry tub, stainless steel', 'steel', 25, 23, 'steel utility sink|stainless laundry sink', {}],
    ['Laundry sink in a cabinet, stainless bowl', 'cabinet', 30, 25, 'sink cabinet|laundry cabinet with sink', { tall: inch(36) }],
    ['Laundry sink, farmhouse, in a cabinet', 'farmhouse', 33, 25, 'farmhouse laundry sink|apron sink', { tall: inch(36) }],
    ['Laundry sink, wall-hung china tub', 'wall', 24, 21, 'wall sink|wall hung tub|service sink', { tall: inch(34) }]]) piece(name, 'laundrysink', w, d, `laundry sink|utility sink|${words}`, { tall: inch(34.5), ...extra, unit: { kind } });
  piece('Laundry closet unit, stacked washer and dryer with baskets above', 'lniche', 30, 32, 'laundry closet|laundry niche|built-in washer dryer', { tall: inch(92) });
  piece('Laundry shelves, lit oak, baskets and jars, 36 in', 'lshelves', 36, 14, 'laundry shelves|lit shelves', { lift: inch(44), tall: inch(48), unit: { kind: 'lit' } });
  piece('Laundry shelves, white, towels and jars, 36 in', 'lshelves', 36, 12, 'laundry shelves|white shelves|wall shelves', { lift: inch(45), tall: inch(43), unit: { kind: 'white' } });
  piece('Linen tower with baskets and hanger rail', 'ltower', 18, 22, 'linen tower|basket tower|laundry cubbies', { tall: inch(92) });
  piece('Laundry counter, quartz, cupboard one end, 40 in', 'lcounter', 40, 25, 'laundry counter|folding counter|folding station', { tall: inch(36) });
  piece('Fold-down folding shelf, oak', 'foldshelf', 34, 18, 'folding shelf|fold down shelf|folding table', { lift: inch(35), tall: inch(1.25) });
  piece('Slatted oak panel', 'slatpanel', 10, 1.5, 'slat wall|slat divider|wood slats', { tall: inch(92) });
  piece('Hamper, wicker with lid', 'hamper', 19, 15, 'hamper|laundry hamper|wicker basket', { tall: inch(26), unit: { kind: 'wicker' } });
  piece('Laundry sorter, three bags on wheels', 'hamper', 34, 16, 'laundry sorter|sorting hamper', { tall: inch(33), unit: { kind: 'sorter' } });
  piece('Rolling cart, slim, between the machines', 'hamper', 8, 24, 'slim cart|laundry cart|rolling cart', { tall: inch(33), unit: { kind: 'cart' } });
  piece('Basket of folded washing', 'hamper', 24, 16, 'folded laundry|clothes basket|laundry basket', { tall: inch(13), unit: { kind: 'folded' } });
  piece('Woven basket, square', 'lsupplies', 15, 13, 'woven basket|storage basket|seagrass basket', { tall: inch(10), unit: { kind: 'basket' } });
  piece('Glass jars with wood lids, set of three', 'lsupplies', 17, 5, 'jars|canisters|detergent jars', { lift: inch(36), tall: inch(8), unit: { kind: 'jars' } });
  piece('Detergent bottles', 'lsupplies', 17, 5, 'detergent|soap|fabric softener', { lift: inch(36), tall: inch(12), unit: { kind: 'detergent' } });
  piece('Bowl of clothes pegs', 'lsupplies', 6, 6, 'clothes pegs|clothes pins', { lift: inch(36), tall: inch(5), unit: { kind: 'pegs' } });
  piece('Folded towels, white', 'lsupplies', 15, 11, 'white towels|folded towels', { lift: inch(36), tall: inch(6), unit: { kind: 'white' } });
  piece('Folded towels, grey', 'lsupplies', 15, 11, 'grey towels|gray towels', { lift: inch(36), tall: inch(6), unit: { kind: 'grey' } });
  piece('Shelf over the machines with grey towels', 'lsupplies', 27, 18, 'shelf over washer|laundry shelf', { lift: inch(70), tall: inch(7), unit: { kind: 'over' } });
  piece('Hanger rail with wooden hangers', 'lsupplies', 24, 16, 'hanger rail|hangers|hanging rod', { lift: inch(62), tall: inch(6), unit: { kind: 'hangers' } });
  group = 'Dining';
  piece('Counter stool, dark wood, spindle back', 'spindlestool', 18, 19, 'spindle stool|wood stool|counter stool', { tall: inch(37) });
  group = 'Kitchen';
  piece('Kitchen island, walnut, turned legs and marble top, 84 in', 'turnisland', 84, 40, 'walnut island|turned leg island|furniture island|work table', { tall: inch(36) });
  piece('Floating oak shelves with lights, three', 'litshelves', 36, 11, 'lit shelves|oak shelves|floating shelves|pantry shelves', { lift: inch(40), tall: inch(34), unit: { count: 3 } });
  piece('Arched pantry niche, oak casing, tile and lit shelves, 48 in', 'archpantry', 48, 24, 'butlers pantry|pantry nook|coffee bar|arched niche', { tall: inch(96) });
  group = 'Mirrors';
  piece('Arched mirror, frameless', 'archmirrorbare', 28, 1.5, 'frameless mirror|arched mirror|arch mirror', { lift: inch(42), tall: inch(44) });
  group = 'Decor';
  piece('Bowl of oranges', 'fruitbowl', 14, 14, 'fruit bowl|oranges|fruit', { lift: inch(36), tall: inch(7) });
  piece('Brass jug with leafy branches', 'branchjug', 16, 16, 'jug|branches|greenery|vase', { lift: inch(36), tall: inch(26) });
  piece('Ceramic vase with dried flowers', 'dryvase', 10, 10, 'vase|dried flowers|pampas', { lift: inch(34), tall: inch(20) });
  ITEMS.forEach(standardise);

  /* Better names for what is on show, by design rather than by colour or material (ASSETS.md). The first name stays
     the item's key, so saved plans, sets, pictures and models are untouched, and it still works when searched or
     typed. Add to this list; never rename a key. */
  const TITLES = {
    'Carved lattice screen, oak': 'Geometric lattice partition',
    'Branch screen, teak': 'Branch motif partition',
    'Wavy slat divider, oak': 'Wavy slat partition',
    'Chandelier, brass branches, glass globes': 'Branching globe chandelier',
    'Chandelier, brass branches, clear globes': 'Branching globe chandelier', // what older plans call it
    'Barrel chair, cream seat, dark wood frame': 'Fluted barrel armchair',
    // one of each is listed now, so the width no longer belongs in the name
    'Shaker base cabinet, 60 cm': 'Shaker base cabinet',
    ...Object.fromEntries(['shaker doors', 'glass doors over cupboards', 'reeded glass doors', 'open shelves', 'pull-out baskets', 'drawers under, doors over']
      .map((type) => [`Pantry, ${type}, 90 cm`, `Pantry, ${type}`])),
  };
  const titled = (name) => TITLES[name] || name;
  for (const e of ITEMS) if (TITLES[e.name]) {
    e.title = TITLES[e.name];
    e.words = [...new Set([...(e.words || []), e.title.toLowerCase(), e.name.toLowerCase()])];
  }

  const listed = (entry) => !retired(entry) && !SUPERSEDED.includes(entry.name);

  /* The item a typed word asks for: "door", "a king bed", "add a window". */
  function find(text) {
    const word = String(text).toLowerCase().trim().replace(/^add\s+/, '').replace(/^(a|an)\s+/, '');
    const offered = ITEMS.filter((i) => !retired(i));
    const exact = (w) => offered.find((i) => i.name.toLowerCase() === w) || offered.find((i) => (i.words || []).includes(w));
    return exact(word) || (word.endsWith('s') && exact(word.slice(0, -1))) || null;
  }

  /* Searching the library as people type: each word of the query must begin (or end) a word of the entry, in any
     order, so "oven" finds no woven rug and "tv stand" finds the TV unit. */
  const SAID = [ // what people call things, and what the library calls them
    [/\bmud room/g, 'mudroom'], [/\barm chair/g, 'armchair'], [/\bside board/g, 'sideboard'], [/\bbook (shelf|case)/g, 'book$1'],
    [/\btv stand/g, 'tv unit'], [/\b(king|queen) size(d)?\b/g, '$1'], [/\bcooker\b/g, 'stove'], [/\b(loo|wc)\b/g, 'toilet'], [/\bcouch(es)?\b/g, 'sofa'],
    [/\bair condition(er|ing)\b/g, 'ac'], [/\bfridge freezer\b/g, 'fridge'],
  ];
  const WHOLE = ['ac', 'art', 'car', 'tap', 'bed', 'tub', 'cat', 'dog', 'pot', 'pan']; // too many words start with these
  const wordsOf = (text) => String(text).toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const indexed = new WeakMap();
  function matches(entry, query, extra = '') {
    let asked = String(query).toLowerCase().trim().replace(/^add\s+(an?\s+)?/, '');
    for (const [from, to] of SAID) asked = asked.replace(from, to);
    let have = indexed.get(entry);
    if (!have) {
      have = [...new Set(wordsOf(`${entry.name} ${entry.title || ''} ${entry.group} ${(entry.words || []).join(' ')}`))];
      indexed.set(entry, have);
    }
    const also = extra ? wordsOf(extra) : [];
    return wordsOf(asked).every((w) => {
      const one = w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w;
      const fits = (t) => (WHOLE.includes(one) ? t === one || t === `${one}s` : t.startsWith(one) || (one.length >= 4 && t.length - one.length >= 3 && (t.endsWith(one) || t.endsWith(`${one}s`))));
      return have.some(fits) || also.some(fits);
    });
  }

  /* A new element of this kind centred on c. */
  function make(entry, c) {
    const base = { type: entry.type, label: '' };
    if (entry.style) base.style = entry.style;
    if (entry.fill) base.fill = entry.fill;
    for (const key of ['leaf', 'leafColour', 'hardware', 'pull', 'sidelights', 'frame', 'winShape', 'winBars', 'winTrim', 'shutterColour', 'cabColour', 'noChairs', 'look', 'open']) if (entry[key]) base[key] = entry[key];
    if (entry.type === 'window') { if (entry.tall) base.tall = entry.tall; if (entry.lift !== undefined) base.lift = entry.lift; }
    if (entry.stair) base.stair = { ...entry.stair };
    if (entry.cab) base.cab = entry.cab;
    if (entry.front) base.front = entry.front;
    if (entry.unit) base.unit = { ...entry.unit };
    if (entry.items) base.items = [...entry.items];
    if (entry.isle) base.isle = { ...entry.isle };
    if (entry.dine) base.dine = { ...entry.dine };
    if (entry.model) { base.model = entry.model; if (entry.tall) base.tall = entry.tall; }
    if (entry.real) { // drawn from a real model, at that model's own size
      const r = entry.real;
      return { ...base, style: 'model', model: r.model, tall: r.h, item: entry.name, c, w: r.w, h: r.d, angle: 0, round: false, ...(entry.lift ? { lift: entry.lift } : {}) };
    }
    if (entry.type === 'curve') {
      // a quarter circle whose chord is about w long
      const r = entry.w / Math.SQRT2;
      return { ...base, c: { x: c.x, y: c.y + r * 0.85 }, r, start: -Math.PI * 0.75, sweep: Math.PI / 2 };
    }
    if (LINES.includes(entry.type)) {
      const line = { ...base, a: { x: c.x - entry.w / 2, y: c.y }, b: { x: c.x + entry.w / 2, y: c.y } };
      return entry.type === 'wall' ? line : { ...line, side: -1 };
    }
    return { ...base, item: entry.name, c, w: entry.w, h: entry.h, angle: 0, round: !!entry.round,
      ...(entry.lift ? { lift: entry.lift } : {}), ...(entry.tall && !entry.model ? { tall: entry.tall } : {}) };
  }

  const DOORS = ['door', 'sliding', 'opening'];
  // names a piece has had before, so plans already holding one still know it
  const FORMERLY = { 'Dining set, grey top, eight white chairs': 'Dining set, grey top, six white chairs' };
  const entryNamed = (name) => (name ? ITEMS.find((i) => i.name === (FORMERLY[name] || name)) || null : null);

  /* Doors swap among doors and windows among windows. Furniture swaps within its
     part of the library; other things within their type. */
  function variants(el) {
    return choices(el).filter((i) => !retired(i));
  }
  function choices(el) {
    if (['wall', 'curve'].includes(el.type)) return [];
    if (el.type === 'stairs' || ['lstairs', 'winder'].includes(el.style)) return ITEMS.filter((i) => i.type === 'stairs');
    const mine = match(el);
    if (!mine) return [];
    const family = kind(mine);
    return ITEMS.filter((i) => kind(i) === family);
  }

  /* What an item is, finely enough that only real alternatives are offered for it: a sink cabinet other sink
     cabinets and not taps, a dishwasher other dishwashers, a bed other beds. */
  const MAKEUP = ['vanity', 'builtinvanity', 'builtinvanityl', 'floatvanity', 'cornervanity', 'vanitytower', 'hollywoodvanity'];
  const MIRRORS = ['mirror', 'wallmirror', 'roundmirror', 'ovalmirror', 'archmirror', 'sunburst', 'medcab', 'ledmirror', 'hollywoodmirror', 'chevalmirror', 'leanermirror', 'mirrorrobe', 'tablemirror', 'archmirrorbare', 'strapmirror'];
  // by style first, where a style settles it
  const BY_KIND = {
    'sink cabinet': 'ksink sinkbase doublesink drainsink', 'kitchen tap': 'tapset kitchentap blacktap potfiller',
    'corner cabinet': 'kcorner cornercab', 'wall cabinet': 'wallcab glasscab reededcab liftcab', 'base cabinet': 'basecab drawerbase trashpull hobbase',
    'tall cabinet': 'pantry kpantry larder4 openlarder larderwall pantrywall ovenwall', 'island': 'kisland shakerisland waterfall ucounter turnisland',
    'range hood': 'hood khood oakhood chimneyhood flathood', 'backsplash': 'splashtile splashslab splashzellige splashvert', 'tiled wall': 'splashwall', 'vanity cabinet': 'legvanity roundvanity slabvanity', 'closet unit': 'closetlit', 'kitchen shelf': 'kshelf oakshelves',
    'range': 'range krange stove', 'cooktop': 'cooktop kcooktop', 'wall oven': 'walloven ktower oventower', 'countertop dishwasher': 'kdishtop',
    'bed': 'daybed fourposter roundbed murphy bedslat bedpanel bedstore bedmetal bedchannel bedlow bedwing bedarch bedcane bedsleigh bedcanopy bedcloud bedchester bedshaker bedreed bedleather bedbrass bedspindle bedrattan bedscallop',
    'kids bed': 'crib toddler loft trundle stairbunk towerbunk', 'window seat': 'windowseat windowseatstore bayseat seatshelves banquette lbanquette nook',
    'sofa': 'usofa curvedsofa sofabed lowsofa2 lowsofa3 lowsectional highsofa highsofa2 leathersofa leathersectional',
    'armchair': 'recliner chaise swivel lowchair tallchair wingchair channelchair barrelchair woodlounge rocker beanbag',
    'ottoman': 'ottoman tuftround tuftvelvet storeotto knitpouf lowottoman mushroomstool', 'bench': 'bench tuftbench mudbench',
    'bar stool': 'stool creamstool saddlestool spindlestool', 'dining chair': 'wishchair diningtall diningcurve', 'dining set': 'roundset ovaltable',
    'side table': 'side nesting', 'console table': 'console', 'coffee table': 'pedtable', 'tv': 'walltv', 'media unit': 'sideboard floatmedia',
    'fireplace': 'fireplace cornerfire woodstove archbuiltin flutedshelves benchfire framefire archshelves linearwall marblewall ledgestone cabinfire archfire curvedfire flutedfire parisfire caststone hangfire throughfire benchstove mediawall slatmedia builtinmedia flutedwall hoodfire nichefire beamfire reedniche cottagefire',
    'bookcase': 'bookshelf builtinshelves brassshelves closetshelf plastershelves', 'display cabinet': 'cabinet', 'chest of drawers': 'dresser chest',
    'room divider': 'partition divider slatbench halltree reededscreen steelscreen latticescreen archscreen slatwall', 'piano': 'piano grand',
  };
  const STYLE_KIND = new Map(Object.entries(BY_KIND).flatMap(([name, styles]) => styles.split(' ').map((x) => [x, name])));
  // then by what it is called
  const NAMED = [
    [/dishwasher/i, 'dishwasher'], [/pot filler|\btaps?\b|faucet/i, 'kitchen tap'], [/wine|ice maker|beverage/i, 'drinks fridge'], [/fridge|refrigerator|freezer/i, 'fridge'],
    [/microwave/i, 'microwave'], [/^(plant|potted|palm|monstera|fern|cactus|snake plant|bird|yucca|dracaena|eucalyptus|fiddle|aloe|rubber|banana|peace|bushy|dieffenbachia|red-leaf|calathea|tall palm|pothos|areca|ficus|blue agave|two ferns|small tree|trailing|hanging p|leafy|flowering p|olive tree|bamboo|succulent|herb)/i, 'plant'],
    [/cushion|pillow/i, 'cushion'], [/vase|jar|bottle/i, 'vase'], [/basket|storage box/i, 'basket'],
    [/\bcrib\b|kids bed|bunk/i, 'kids bed'], [/^bed\b|\bbed with\b|headboard/i, 'bed'],
    [/dining chair|wood chair|ladder-back|cane-back chair|bucket chair|leather chair|moulded .*chair|rattan dining|tub .*chair|upholstered chair|bouclé chair|oval cane/i, 'dining chair'],
    [/office chair|desk chair/i, 'office chair'], [/bar stool|counter stool/i, 'bar stool'],
    [/pouf|ottoman/i, 'ottoman'], [/sofa|loveseat|sectional|settee/i, 'sofa'], [/armchair|egg chair|lounge chair|swivel.*chair|barrel chair|hanging egg/i, 'armchair'],
    [/coffee table/i, 'coffee table'], [/side table|end table/i, 'side table'], [/low cabinet/i, 'media unit'],
    [/(set for|table,.*chairs|round table|oval .*table)/i, 'dining set'], [/desk/i, 'desk'],
  ];
  // names that settle it whatever the style or shelf says, in order
  const FIRST = [
    [/table.*chair|chairs.*table|set for \d|\bset of \d.*table/i, 'dining set'],
    [/^dishwasher|countertop dishwasher/i, 'dishwasher'], [/\bisland\b(?!.*(light|pendant))/i, 'island'], [/bird bath/i, 'bird bath'], [/under-cabinet light/i, 'under-cabinet light'], [/^wall cabinet/i, 'wall cabinet'], [/outdoor shower/i, 'outdoor shower'], [/chest freezer/i, 'fridge'], [/wine cooler|ice maker/i, 'drinks fridge'],
    [/^(basin tap|wall basin tap|wall tap)/i, 'basin tap'], [/^(kitchen tap|pot filler)/i, 'kitchen tap'],
    [/vanity (unit|,)|^vanity,|double vanity|bathroom vanity|vanity with|fluted.*vanity/i, 'bathroom vanity'],
    [/toilet(?! roll| brush)|bidet|urinal/i, 'toilet'], [/shower screen/i, 'shower screen'], [/shower column/i, 'shower column'],
    [/towel (rail|radiator)/i, 'towel rail'], [/laundry sink/i, 'laundry sink'], [/shower(?! curtain)/i, 'shower'],
    [/bathtub|\bbath\b|soaking tub/i, 'bathtub'], [/basin|^(double )?(square |rectangular )?sink$/i, 'basin'],
    [/mirrored wardrobe|wardrobe/i, 'wardrobe'], [/^(?!.*(mantel|bench)).*mirror/i, 'mirror'],
    [/range hood|chimney hood/i, 'range hood'],
    [/^(washing machine|dryer|washer|stacked washer|wash tower|laundry centre)/i, 'washer and dryer'],
    [/ironing|steam iron/i, 'ironing'], [/drying|airer/i, 'drying rack'], [/vacuum/i, 'vacuum'], [/^shoe (rack|cabinet)/i, 'shoe rack'],
    [/ceiling fan/i, 'ceiling fan'], [/radiator|baseboard heater/i, 'heater'], [/supply vent|return grille|exhaust fan/i, 'vent'],
    [/outlet/i, 'outlet'], [/switch$/i, 'switch'], [/data jack|tv jack/i, 'jack'], [/detector/i, 'detector'],
    [/pendant|chandelier|island light/i, 'hanging light'], [/floor lamp|arc floor/i, 'floor lamp'], [/table lamp/i, 'table lamp'],
    [/^(ceiling light|recessed light|track light|fluorescent light|light panel|flush mount|semi-flush)/i, 'ceiling light'], [/wall light|flood light|^sconce|vanity light|wall lamp/i, 'wall light'],
    [/floor opening/i, 'floor opening'], [/^(square|round|steel) column/i, 'column'],
    [/lounger|deck chair/i, 'lounger'], [/porch swing|hammock/i, 'swing seat'], [/^(cantilever )?parasol/i, 'parasol'],
    [/grill|pizza oven|outdoor kitchen/i, 'outdoor cooking'], [/fire pit|fire bowl/i, 'fire pit'], [/^(shed|pergola|gazebo|greenhouse)$/i, 'garden building'],
    [/fence|^gate$/i, 'fence'], [/trampoline|swing set|^slide$|sandbox|playhouse/i, 'play'], [/picnic table|table with parasol/i, 'outdoor table'],
    [/shrub|hedge|boxwood/i, 'shrub'], [/grass(?!.*vase)(?!es)/i, 'grass'], [/flower bed|vegetable bed/i, 'garden bed'],
    [/^(tree|pine tree|flowering tree|fruit tree|willow tree|bare tree|group of trees)$/i, 'tree'],
    [/treadmill|exercise bike|elliptical|rowing machine|weight bench|squat rack|dumbbell/i, 'exercise'], [/step ladder/i, 'step ladder'],
    [/(pool|ping pong|air hockey|foosball|poker) table/i, 'games table'], [/^(car|compact car|suv|pickup truck)$/i, 'car'], [/bicycle|motorcycle/i, 'bicycle'],
    [/printer|copier/i, 'printer'], [/christmas tree/i, 'christmas tree'], [/clothes rail/i, 'clothes rail'],
    [/dining armchair|^chair$|guest chair/i, 'dining chair'], [/shoe bench|dining booth/i, 'bench'], [/^sideboard|^tv unit/i, 'media unit'],
    [/(large|small) dog|puppy|sleeping dog|^dog$|^cat( sitting| standing)?$|kitten|rabbit|chicken|^horse$/i, 'animal'],
    [/^(man|woman|girl|teenager|child|toddler|baby|person|black man|asian man|latino man|south asian man|black woman|asian woman|latina woman)\b(?!.*(bed|chair))/i, 'person'],
  ];
  // and things with nothing else like them, which are offered nothing but themselves
  const ALONE = /^(bin$|trash and|wall-mounted tv|speaker|projector screen|aquarium|coat rack|valet stand|toy box|tool chest|lateral file|changing table|high chair|playpen|kids table|desktop computer|wine rack$|wine bottles|serving cart|breakfast bar|basketball hoop|soffit|arched niche|ramp|ladder|railing|beam overhead|chimney|skylight|floor hatch|floor drain|under-cabinet light|lift|furnace|air conditioner|outdoor condenser|thermostat|doorbell|security camera|electrical panel|water heater|water softener|sump pit|sauna|grab bar|rock|pond|stepping stones|mailbox|outdoor shower|fountain|dog house|outdoor lamp post|workbench|lawn mower|ev charger|golf cart|boat|dartboard|drum kit|yoga mat)\b/i;
  /* Working it out means many patterns against the name, and the panel asks for every item on every edit, so each
     answer is kept. An entry is never renamed; a changed one is a new object. */
  const kinds = new WeakMap();
  function kind(i) {
    let found = kinds.get(i);
    if (found === undefined) kinds.set(i, (found = kindOf(i)));
    return found;
  }
  function kindOf(i) {
    const s = i.style || '', name = i.name;
    if (DOORS.includes(i.type)) return /garage/i.test(name) ? 'garage door' : /front door|modern door|revolving/i.test(name) ? 'front door' : 'door';
    if (i.type === 'window') return 'window';
    if (i.type === 'plant') return 'plant';
    const first = FIRST.find(([pattern]) => pattern.test(name));
    if (first) return first[1];
    if (ALONE.test(name)) return `only:${name}`;
    if (i.type === 'bed') return s === 'bunk' ? 'kids bed' : 'bed';
    if (s === 'curtain') return /rod\b|curtain rod/i.test(name) && !/^Curtains/.test(name) ? 'curtain rod' : /blind|shade|shutter/i.test(name) ? 'blind' : 'curtain';
    if (/rug$/i.test(s) || /^(Rug|Round rug|Square rug|Oval rug|Runner rug|Cowhide rug)\b/.test(name)) return 'rug';
    if (s === 'kunit' || s === 'kbase') {
      const u = i.unit || {};
      if (u.type === 'dishwasher') return 'dishwasher';
      if (u.front === 'filler' || u.front === 'garage') return u.front === 'filler' ? 'filler' : 'appliance garage';
      if (u.front === 'fridge') return 'fridge';
      if (u.kind === 'wall') return 'wall cabinet';
      if (u.kind === 'tall') return 'tall cabinet';
      return 'base cabinet';
    }
    if (s === 'kfridge') return /wine|drink/i.test(name) ? 'drinks fridge' : 'fridge';
    if (/^basins?(rect)?$/.test(s)) return 'bathroom vanity';
    if (MAKEUP.includes(s)) return 'makeup vanity';
    if (['vstool', 'vchair'].includes(s)) return 'vanity seat';
    if (MIRRORS.includes(s)) return 'mirror';
    if (STYLE_KIND.has(s)) return STYLE_KIND.get(s);
    if (i.type === 'sofa') return s === 'l' || i.w >= 1.3 ? 'sofa' : 'armchair';
    if (i.type === 'table') return s === 'chairs' ? 'dining set' : s === 'desk' ? 'desk' : /coffee/i.test(name) ? 'coffee table' : 'table';
    const named = NAMED.find(([pattern]) => pattern.test(name));
    if (named) return named[1];
    if (s === 'dine') return /chair/i.test(name) && !/table/i.test(name) ? 'dining chair' : 'dining set';
    return `${i.type}:${i.group}`;
  }

  /* Which item an element currently is: by the name it was made from, else by style and size. */
  function match(el) {
    const named = entryNamed(el.item);
    if (named && named.type === el.type && ((named.style || '') === (el.style || '') || (named.real && el.style === 'model' && named.real.model === el.model))) return named;
    const same = ITEMS.filter((i) => i.type === el.type && (i.style || '') === (el.style || ''));
    const size = (i) => (el.a ? Math.abs(i.w - Math.hypot(el.b.x - el.a.x, el.b.y - el.a.y))
      : Math.abs(i.w - el.w) + Math.abs(i.h - el.h) + (!!i.round === !!el.round ? 0 : 10));
    return same.sort((a, b) => size(a) - size(b))[0] || null;
  }

  /* The same element in another style. Furniture takes that style's size. */
  function restyle(el, entry) {
    const next = { ...el, type: entry.type, style: entry.style || '' };
    delete next.open;
    delete next.model;
    // what made it look the way it did goes; what the new one is made of comes with it
    for (const key of ['unit', 'isle', 'leaf', 'leafColour', 'hardware', 'pull', 'sidelights', 'winShape', 'winBars', 'winTrim', 'shutterColour', 'noChairs', 'seating', 'chairW', 'deskD', 'look']) delete next[key];
    for (const key of ['unit', 'isle']) if (entry[key]) next[key] = { ...entry[key] };
    for (const key of ['leaf', 'leafColour', 'hardware', 'pull', 'sidelights', 'frame', 'winShape', 'winBars', 'winTrim', 'shutterColour', 'cabColour', 'cab', 'front', 'fill', 'noChairs', 'look']) if (entry[key]) next[key] = entry[key];
    next.item = entry.name;
    if (entry.style !== 'kshelf') delete next.items; // the things you chose stay when one shelf is swapped for another
    if (entry.items) next.items = [...entry.items];
    if (entry.real) return { ...next, ...make(entry, el.c), id: el.id, layer: el.layer, label: el.label, angle: el.angle, flip: el.flip };
    if (el.a) {
      if (LINES.includes(entry.type) && entry.type !== 'wall') next.side = el.side || -1;
      return next;
    }
    delete next.lift;
    delete next.lines;
    delete next.dine;
    if (entry.dine) next.dine = { ...entry.dine };
    // another shape of staircase keeps its height, its railings and whatever was changed on it
    if (entry.type === 'stairs' && (el.type === 'stairs' || ['lstairs', 'winder'].includes(el.style))) {
      if (entry.stair) next.stair = { ...el.stair, ...entry.stair };
      const chosen = el.stair && el.stair.width;
      if (chosen && entry.stair && entry.stair.width) { // the new shape's usual legs, at the width already chosen
        const St = typeof module !== 'undefined' && module.exports ? require('./stairs.js') : root.Stairs;
        const fresh = { ...next, item: entry.name, w: entry.w, h: entry.h, round: !!entry.round, stair: { ...next.stair, width: entry.stair.width } };
        return { ...fresh, ...St.resize(fresh, { width: St.dims(el).width || chosen }) };
      }
    } else {
      delete next.tall;
      delete next.parts;
      delete next.stair;
    }
    if (el.part) return { ...next, item: entry.name, w: el.w, h: el.h, round: false, ...(el.tall > 0 ? { tall: el.tall } : {}), ...(entry.lift ? { lift: entry.lift } : {}) };
    return { ...next, item: entry.name, w: entry.w, h: entry.h, round: !!entry.round, ...(entry.lift ? { lift: entry.lift } : {}), ...(entry.tall ? { tall: entry.tall } : {}) };
  }

  /* ---------- ready-made rooms and yards ----------
     w and h run between wall centres. Along a wall, a place is the distance from
     its left or top end to the near edge of the thing, `end(d)` is measured from
     the other end, and null is the middle. `put` places something by its centre,
     measured from the top left. */
  const SETS = [];
  const end = (d) => ({ end: d });
  const on = (name, wall, place = null, lift = 0, more = null) => ({ name, wall, place, lift, more });
  const put = (name, x, y, turn = 0, lift = 0, more = null) => ({ name, x, y, turn, lift, more });
  const kitchenSet = (name, w, h, parts) => SETS.push({ group: 'Kitchen sets', name, type: 'set', w, h, walls: false, grouped: true, parts });
  // the sink under a window: full-height marble, and open shelves to each side of where the window goes
  kitchenSet('24 in appliances: fridge, range and dishwasher', 1.84, 0.66, [
    put('24 in top freezer fridge, stainless', 0.31, 0.33), put('Electric range, 24 in, glass top', 0.92, 0.33), put('24 in dishwasher, black control strip', 1.53, 0.3),
  ]);
  kitchenSet('Sink wall with open shelves each side', 2.7, 0.62, [
    put('Full-height backsplash, marble slab, 2.7 m', 1.35, 0.01), put('Three-drawer base, 90 cm', 0.44, 0.31), put('Sink cabinet, white farmhouse', 1.35, 0.31), put('Three-drawer base, 90 cm', 2.26, 0.31),
    put('Three oak shelves on oak corbels, 45 cm', 0.3, 0.14), put('Three oak shelves on oak corbels, 45 cm', 2.4, 0.14),
  ]);
  kitchenSet('Range wall with floating shelves and plaster hood', 2.7, 0.65, [
    put('Full-height backsplash, vertical ivory tile, 2.7 m', 1.35, 0.01), put('Three-drawer base, 90 cm', 0.44, 0.33), put('Three-drawer base, 90 cm', 2.26, 0.33),
    put('Range, six burners', 1.35, 0.33), put('Plaster hood, tapered, oak band', 1.35, 0.26), put('Pot filler, brass', 1.35, 0.09),
    put('Three pale oak floating shelves, 60 cm', 0.34, 0.15), put('Three pale oak floating shelves, 60 cm', 2.36, 0.15)]);
  const room = (name, w, h, label, parts, ceiling) => SETS.push({ group: 'Ready-made rooms', name, type: 'set', w, h, walls: true, label, parts, ...(ceiling ? { ceiling } : {}) });
  const yard = (name, w, h, parts) => SETS.push({ group: 'Ready-made yards', name, type: 'set', w, h, walls: false, parts });

  room('Bedroom', 3.6, 3.4, 'Bedroom', [
    on('Single door', 'bottom', end(0.15)), on('Window', 'left'),
    on('Curtain panel, sheer', 'left', 0.5), on('Curtain panel, sheer', 'left', end(0.5)),
    put('Rug', 1.8, 1.75), on('Queen bed', 'top'),
    on('Nightstand', 'top', 0.45), on('Nightstand', 'top', end(0.45)),
    on('Table lamp', 'top', 0.53), on('Table lamp', 'top', end(0.53)),
    on('Wardrobe', 'bottom', 0), on('Low cabinet, marble top, rounded ends', 'right', 1.0),
    on('Vase with a pink blossom branch', 'right', 1.27), on('Round wall mirror', 'right', 1.03),
    on('Plant, small, in a black pot', 'top', end(0.05)), put('Ceiling light', 1.8, 1.7),
  ]);
  room('Main bedroom', 4.8, 4.2, 'Bedroom', [
    on('Single door', 'bottom', end(0.2)), on('Window', 'left'), on('Window', 'right'),
    on('Curtain panel, sheer', 'left', 0.9), on('Curtain panel, sheer', 'left', end(0.9)),
    on('Curtain panel, sheer', 'right', 0.9), on('Curtain panel, sheer', 'right', end(0.9)),
    put('Rug', 2.4, 2.2), on('King bed', 'top'),
    on('Nightstand', 'top', 0.65), on('Nightstand', 'top', end(0.65)),
    on('Table lamp', 'top', 0.73), on('Table lamp', 'top', end(0.73)),
    put('Bench', 2.4, 2.5), on('Sliding wardrobe', 'bottom', 0),
    put('Swivel armchair, cream bouclé, rounded', 4.3, 1.35, 90), put('Floor lamp', 4.5, 0.75),
    on('Snake plant in a stone pot', 'top', 0.1), put('Chandelier, looped brass rings', 2.4, 1.4),
  ], 'tray');
  room('Kids’ room', 3.2, 3.0, 'Kids’ room', [
    on('Single door', 'bottom', end(0.15)), on('Window', 'top', end(0.35)),
    on('Single bed', 'top', 0), on('Small desk and chair', 'right', 0.9),
    on('Toy box', 'bottom', 0), on('Storage basket, woven wicker', 'bottom', 1.0),
    put('Bean bag', 1.7, 0.55), put('Ceiling light', 1.6, 1.5),
  ]);
  room('Kids’ study bedroom with bunk beds', 4.0, 3.4, 'Kids’ room', [
    on('Single door', 'bottom', end(0.15)), on('Window', 'top', 0.55),
    on('Bunk bed', 'left', 0), on('Kids desk with shelves and pin board', 'right', 0.1), on('Kids study desk with chair', 'right', 1.34),
    on('Toy storage with pull-out bins', 'bottom', 0.15), on('Front-facing bookshelf', 'bottom', 1.4),
    put('Rocking horse', 1.7, 1.7), put('Ceiling light', 2.0, 1.7),
  ]);
  for (const [name, above, height] of [['Small kids’ room, bunk bed and desk, plant shelf', 'Oak shelf with pothos and books', 1.35], ['Small kids’ room, bunk bed and desk, cork board', 'Cork board with drawings', 1.02]]) {
    room(name, 3.0, 3.15, 'Kids’ room', [
      on('Door, 30 in wide', 'bottom', 0.12), on('Small window', 'top', 1.3),
      on('Woven runner, cream stripes', 'left', 1.05), put('Oak bunk bed with dinosaur bedding', 2.395, 1.085),
      on('White closet, one door open', 'left', 0.06), on('Small oak desk with drawer and sage chair', 'right', 2.2),
      on(above, 'right', 2.26, height), put('Desk lamp, cream dome', 2.76, 2.42, 90, 0.75),
      put('Ceiling light', 1.4, 1.6),
    ]);
  }
  /* A mudroom wall that goes down as one and comes apart: each piece can be changed, taken away or swapped. */
  const mudRun = (name, pieces, paint) => {
    let x = 0;
    const parts = pieces.map(([item, wide]) => {
      const w = wide * 0.0254, part = put(item, x + w / 2, 9 * 0.0254, 0, 0, { w, h: 18 * 0.0254, tall: 90 * 0.0254, ...(paint ? { unit: { paint } } : {}) });
      x += w;
      return part;
    });
    SETS.push({ group: 'Mudroom and entry', name, type: 'set', w: x, h: 18 * 0.0254, walls: false, grouped: true, split: true, parts });
  };
  const TOWER = 'Mudroom end shelves, open, 9 in', WARD = 'Mudroom wardrobe over drawers, 39 in', BENCH = 'Mudroom hook bench, slats and drawers, 42 in';
  const BROOM = 'Broom cupboard, tools, bucket and shelves, 24 in';
  mudRun('Mudroom wall in pieces: shelves, wardrobe and hook bench, 90 in', [[TOWER, 9], [WARD, 39], [BENCH, 42]]);
  mudRun('Mudroom wall in pieces, white, 90 in', [[TOWER, 9], [WARD, 39], [BENCH, 42]], '#efece5');
  mudRun('Mudroom wall in pieces, sage, 90 in', [[TOWER, 9], [WARD, 39], [BENCH, 42]], '#98a08a');
  mudRun('Mudroom wall in pieces: broom cupboard, wardrobe and hook bench, 96 in', [[BROOM, 24], [WARD, 30], [BENCH, 42]]);
  mudRun('Mudroom wall in pieces: lockers, hook bench and shoe tower, 120 in', [['Mudroom lockers, open, three bays, sage', 54], [BENCH, 42], ['Built-in shoe tower, open shelves and boot space', 24]]);
  room('Mudroom, built-in wall and broom cupboard', 2.9, 2.3, 'Mudroom', [
    on('Single door', 'bottom', end(0.15)), on('Mudroom end shelves, open, 9 in', 'top', 0.247), on('Mudroom wardrobe over drawers, 39 in', 'top', 0.476), on('Mudroom hook bench, slats and drawers, 42 in', 'top', 1.467),
    on('Broom cupboard, tools, bucket and shelves, 24 in', 'left', 0.85), on('Boot tray with pebbles and rain boots', 'bottom', 0.25),
    put('Ceiling light', 1.45, 1.25),
  ]);
  room('Small entry, lockers and slim shoe cabinet', 1.8, 1.8, 'Entry', [
    on('Single door', 'bottom', 0.12), on('Mudroom lockers, open, two bays, white', 'top'),
    on('Slim tip-out shoe cabinet, 10 in deep', 'left', 0.55), on('Peg rail with shelf, coats and hat', 'right', 0.5, 52 * 0.0254),
    put('Ceiling light', 0.9, 0.95),
  ]);
  for (const set of SETS.slice(-2)) set.wallTrim = 'none'; // plain walls behind the built-ins
  room('Bathroom with tub', 2.4, 2.1, 'Bathroom', [
    on('Narrow door', 'right', end(0.1)), on('Small window', 'left', 0.9),
    on('Bathtub', 'top', 0), on('Vanity unit, wood top, dark front', 'bottom', 0, 0.4),
    on('Basin, rectangular, countertop', 'bottom', 0.1, 0.85), on('Round wall mirror', 'bottom', 0.05),
    on('Plant, small, bushy, in a white pot', 'bottom', 0.62, 0.85),
    on('Round-front toilet', 'bottom', 1.1), on('Towel radiator, chrome ladder', 'right', 0.1),
    put('Ceiling light', 1.2, 1.05),
  ]);
  room('Shower room', 2.3, 1.7, 'Bathroom', [
    on('Narrow door', 'bottom', end(0.1)),
    on('Shower', 'top', 0), on('Round-front toilet', 'top', 1.11),
    on('Round wall basin with tap and trap', 'top', end(0)), on('Mirrored medicine cabinet', 'top', end(0)),
    on('Towel rail with white towels', 'left', 0.98), put('Ceiling light', 1.15, 0.85),
  ]);
  room('Powder room', 1.6, 1.5, 'Powder room', [
    on('Narrow door', 'bottom'), on('Round-front toilet', 'top', 0.25),
    on('Round wall basin with tap and trap', 'right', 0.15), on('Round wall mirror', 'right', 0.04),
    on('Wall mirror', 'left'), put('Pendant lamp, cluster of white drops', 0.8, 0.75),
  ]);
  room('Kitchen, one wall', 4.4, 2.8, 'Kitchen', [
    on('Single door', 'bottom', end(0.2)), on('Window', 'top', 1.4),
    on('Fridge in an oak surround', 'top', 0), on('Shaker base cabinet, 40 cm', 'top', 1.069), on('Shaker sink cabinet with farmhouse sink', 'top', 1.454),
    on('Shaker drawer base, 60 cm', 'top', 2.372), on('Shaker cooktop cabinet', 'top', 2.985),
    on('Shaker base cabinet, 40 cm', 'top', end(0)), on('Oak and plaster range hood', 'top', 2.946, 1.6),
    on('Open oak shelves', 'left', 0.3, 1.4),
  ]);
  room('Kitchen, L-shaped', 3.8, 3.4, 'Kitchen', [
    on('Single door', 'left', end(0.15)), on('Window', 'top', 1.3),
    on('Fridge in an oak surround', 'top', 0), on('Shaker sink cabinet with farmhouse sink', 'top', 1.45),
    on('Shaker drawer base, 60 cm', 'top', 2.35), on('Shaker base cabinet, 60 cm', 'top', end(0)),
    on('Shaker cooktop cabinet', 'right', 0.62), on('Shaker base cabinet, 60 cm', 'right', 1.52),
    on('Shaker base cabinet, 45 cm', 'right', 2.12), on('Oak and plaster range hood', 'right', 0.57, 1.6),
    on('Shaker glass wall cabinet', 'right', 1.75, 1.45), put('Table', 1.7, 2.4),
  ]);
  room('Kitchen, galley', 3.8, 2.6, 'Kitchen', [
    on('Open doorway', 'left'), on('Open doorway', 'right'),
    on('Fridge in an oak surround', 'top', 0.1), on('Shaker drawer base, 60 cm', 'top', 1.15),
    on('Shaker sink cabinet with farmhouse sink', 'top', 1.75), on('Shaker base cabinet, 80 cm', 'top', 2.65),
    on('Shaker glass wall cabinet', 'top', 2.6, 1.45),
    on('Dishwasher', 'bottom', 0.6), on('Shaker cooktop cabinet', 'bottom', 1.2),
    on('Oak and plaster range hood', 'bottom', 1.15, 1.6), on('Shaker base cabinet, 60 cm', 'bottom', 2.1),
    on('Shaker base cabinet, 45 cm', 'bottom', 2.7),
  ]);
  room('Kitchen with island', 5.2, 4.4, 'Kitchen', [
    on('Wide opening', 'bottom'), on('Wide window', 'top', 1.9),
    on('Fridge in an oak surround', 'top', 0), on('Oak oven tower, double oven', 'top', 1.05),
    on('Shaker drawer base, 60 cm', 'top', 1.8), on('Shaker base cabinet, 80 cm', 'top', 2.4),
    on('Shaker base cabinet, 60 cm', 'top', 3.2), on('Shaker cooktop cabinet', 'top', 3.8),
    on('Shaker base cabinet, 40 cm', 'top', end(0)), on('Oak and plaster range hood', 'top', 3.75, 1.6),
    put('Waterfall island, marble and oak', 2.6, 2.4),
    put('Counter stool, cream and brass', 1.8, 3.15), put('Counter stool, cream and brass', 2.6, 3.15), put('Counter stool, cream and brass', 3.4, 3.15),
    put('Black dome pendant', 1.95, 2.4, 0, 1.7), put('Black dome pendant', 3.25, 2.4, 0, 1.7),
  ]);

  room('Living room', 5.0, 4.0, 'Living room', [
    on('Single door', 'right', end(0.2)), on('Wide window', 'left'),
    on('Curtain panel, sheer', 'left', 0.45), on('Curtain panel, sheer', 'left', end(0.45)),
    put('Rug', 2.5, 2.0), put('Round coffee table', 2.5, 2.0),
    put('Vase with a pink blossom branch', 2.8, 1.9),
    on('Media cabinet', 'top'), on('Wall-mounted TV', 'top'),
    on('Sofa, three-seat, grey, slim black feet', 'bottom'), on('Wall mirror', 'bottom'),
    put('Armchair, grey, curved back, black legs', 0.85, 2.0, -90), put('Armchair, grey, curved back, black legs', 4.15, 2.0, 90),
    put('Side table', 0.7, 3.3), put('Table lamp, orange glass globe', 0.7, 3.3),
    put('Floor lamp', 4.45, 0.4), put('Plant in a gold pot on a gold stand', 0.65, 0.5),
    put('Chandelier, five glass globes', 2.5, 2.0),
  ], 'beams');
  room('Dining room', 3.8, 3.6, 'Dining room', [
    on('Arched opening', 'left'), on('Wide window', 'bottom'),
    put('Dining set for 6', 1.9, 1.95, 90), put('Flowering pot plant', 1.9, 1.95),
    on('Sideboard', 'top'),
    on('Table lamp', 'top', 1.3), on('Table lamp', 'top', end(1.3)), on('Vases, gold woven, a pair', 'top'),
    on('Wall mirror', 'top', null, 1.3),
    put('Plant in a gold pot on a gold stand', 3.4, 3.1), put('Chandelier, brass branches, glass globes', 1.9, 1.95),
  ], 'coffered');
  room('Home office', 3.0, 2.8, 'Office', [
    on('Single door', 'bottom', end(0.15)), on('Window', 'left'),
    on('Square table', 'top'), on('Desktop computer with keyboard and mouse', 'top', 0.88),
    on('Table lamp', 'top', end(0.88)), put('Office chair', 1.5, 1.15, 180),
    on('Tall bookcase', 'right', 0.2), on('Filing cabinet', 'bottom', 0.1),
    on('Snake plant in a stone pot', 'top', 0.1), put('Black dome pendant', 1.5, 0.5),
  ]);
  room('Window seat room', 2.8, 2.8, 'Reading nook', [
    on('Open doorway', 'bottom'), on('Wide window', 'top'),
    on('Window seat with shelves', 'top'), on('Cushion, teal', 'top', 0.45, 0.48), on('Cushion, teal', 'top', end(0.45), 0.48),
    put('Round rug', 1.4, 1.65), put('Side table', 1.4, 1.35),
    on('Floor lamp', 'bottom', 0.15), on('Two ferns in grey pots', 'bottom', end(0.1)),
    put('Ceiling light', 1.4, 1.4),
  ]);
  room('Laundry room', 2.4, 1.8, 'Laundry', [
    on('Single door', 'bottom'),
    on('Washing machine', 'top', 0.1), on('Dryer', 'top', 0.75), on('Laundry sink', 'top', end(0.1)),
    on('Shaker wall cabinet, 70 cm', 'top', 0.1, 1.52), on('Shaker wall cabinet, 70 cm', 'top', 0.75, 1.52),
    on('Round laundry basket, wooden slats', 'left', end(0.1)), put('Ceiling light', 1.2, 0.9),
  ]);
  room('Laundry closet, stacked pair, lit shelves and pocket doors', 1.94, 0.9, 'Laundry', [
    on('Laundry closet unit, stacked washer and dryer with baskets above', 'top', 0.02),
    on('Laundry shelves, lit oak, baskets and jars, 36 in', 'top', end(0.02), 1.12),
    on('Laundry counter, quartz, cupboard one end, 40 in', 'top', end(0.02)),
    on('Pocket door, walnut with black pull', 'bottom', 0.04), on('Pocket door, walnut with black pull', 'bottom', end(0.04)),
    put('Ceiling light', 0.97, 0.55),
  ]);
  room('Laundry closet, oak with folding shelf and linen tower', 2.26, 0.9, 'Laundry', [
    on('Stacked washer and dryer', 'top', 0.04), on('Shelf over the machines with grey towels', 'top', 0.04, 1.78),
    on('Slatted oak panel', 'top', 0.74), on('Laundry shelves, white, towels and jars, 36 in', 'top', 0.74, 1.14),
    on('Fold-down folding shelf, oak', 'top', 0.77, 0.89), on('Linen tower with baskets and hanger rail', 'top', end(0.02)),
    on('Sliding door on a track, oak and frosted glass', 'bottom', end(0.04)),
    put('Ceiling light', 1.13, 0.55),
  ]);
  room('Walk-in closet', 2.6, 2.2, 'Closet', [
    on('Single door', 'bottom'),
    on('Walk-in shelving', 'top'), on('Walk-in shelving', 'left', end(0)), on('Walk-in shelving', 'right', end(0)),
    put('Ottoman', 1.3, 0.8), put('Pendant, layered white petals', 1.3, 1.1),
  ]);
  room('Mudroom', 2.4, 1.8, 'Mudroom', [
    on('Open doorway', 'left'), on('Single door', 'bottom', end(0.7)),
    on('Mudroom bench', 'top'), on('Storage basket, woven wicker', 'top', 0.45, 0.47), on('Storage basket, woven wicker', 'top', end(0.45), 0.47),
    on('Coat rack', 'right', end(0.2)), put('Ceiling light', 1.2, 0.9),
  ]);
  room('Single garage', 3.8, 6.4, 'Garage', [
    on('Garage door', 'bottom'), on('Single door', 'right', 1.0),
    put('Car', 1.9, 3.5), on('Workbench', 'top', 0.2), on('Tool chest', 'top', end(0.3)),
    on('Garage shelving', 'left', 0.9), on('Bicycle, old-fashioned, black', 'right', 2.0),
  ]);
  room('Double garage', 6.4, 6.4, 'Garage', [
    on('Double garage door', 'bottom'), on('Single door', 'right', 1.0),
    put('Car', 1.7, 3.5), put('SUV', 4.45, 3.5), on('Workbench', 'top', 0.3), on('Tool chest', 'top', 2.3),
    on('Garage shelving', 'top', end(0.3)), on('EV charger', 'left', 2.0), on('Bicycle, old-fashioned, black', 'right', 2.2),
  ]);

  // the first part of a yard is its surface, drawn to the yard's own size
  yard('Deck with dining', 7.0, 5.0, [
    put('Large deck', 3.5, 2.5), put('Table with parasol', 2.0, 3.0), put('Outdoor kitchen', 4.7, 0.5),
    put('Sun lounger', 6.0, 3.5), put('Flowering pot plant', 0.5, 0.5), put('Potted palm', 0.6, 4.4),
  ]);
  yard('Patio with fire pit', 4.8, 4.4, [
    put('Paved patio', 2.4, 2.2), put('Outdoor sofa set', 2.4, 1.3), put('Fire pit', 2.4, 3.35),
    put('Deck chair', 0.9, 3.35, -90), put('Deck chair', 3.9, 3.35, 90),
  ]);
  yard('Pool area', 10.0, 7.0, [
    put('Paved patio', 5.0, 3.5), put('Swimming pool', 5.0, 4.5), put('Hot tub', 8.5, 1.4),
    put('Sun lounger', 2.0, 1.4), put('Sun lounger', 3.2, 1.4), put('Parasol', 4.9, 1.4), put('Potted palm', 0.7, 0.7), put('Potted palm', 0.7, 6.3),
  ]);
  yard('Back garden', 10.0, 8.0, [
    put('Lawn', 5.0, 4.0), put('Leafy tree', 2.2, 2.4), put('Flowering tree', 8.0, 2.2), put('Hedge', 5.0, 0.4),
    put('Flower bed', 1.4, 7.3), put('Vegetable bed', 8.4, 6.9), put('Stepping stones', 5.0, 6.4, 90), put('Picnic table', 5.2, 3.8),
  ]);
  yard('Play yard', 8.0, 6.0, [
    put('Lawn', 4.0, 3.0), put('Swing set', 2.0, 1.4), put('Slide', 4.4, 1.8), put('Sandbox', 6.6, 1.3),
    put('Trampoline', 2.1, 4.1), put('Playhouse', 6.2, 4.3),
  ]);

  /* ---------- the rooms from the reference pictures ---------- */
  const BEIGE = 'Tiled wall, large beige marble, to the ceiling', RIBBED = 'Tiled wall, vertical ribbed, to the ceiling', FINE = 'Tiled wall, fine fluted, to the ceiling';
  const SCONCE = 'Sconce, fluted glass bell on a brass arm', DRUM = 'Flush mount, brass drum', CREAM = '#ece4d2';
  const wide = (w, more = {}) => ({ w: Math.round(w * 39.3701) * 0.0254, ...more });
  room('Bathroom, soaking tub, ribbed tile and oak vanity', 1.644, 3.32, 'Bathroom', [
    on('Narrow door', 'bottom', end(0.06)), on('Small window', 'right', 1.2),
    on('Venetian blind, white', 'right', 1.2, 1.02, { w: 0.6096, tall: 1.2 }),
    on(BEIGE, 'top', 0), on(BEIGE, 'left', 0, 0, wide(0.81)), on(BEIGE, 'right', 0, 0, wide(0.81)),
    on('Bathtub, deep soaking, alcove, 60 × 32 in', 'top', 0), on('Wall niche, long, with bottles', 'top', null),
    on('Rain shower head on a wall arm', 'left', 0.28),
    on(RIBBED, 'left', 0.83, 0, wide(1.45)),
    on('Vanity, oak on slim legs, square basin and wall tap, 48 in', 'left', 0.95),
    on('Arched mirror, frameless', 'left', 1.21, 1.08), on(SCONCE, 'left', 0.97, 1.55), on(SCONCE, 'left', 1.97, 1.55),
    on('Ceramic vase with dried flowers', 'left', 0.99, 0.91),
    on('Round-front toilet', 'left', 2.45), on('Hand towel on a brass hook', 'right', 0.9),
    put(DRUM, 0.82, 1.6),
  ]);
  room('Bathroom, floating walnut vanity and glass screen', 1.644, 3.2, 'Bathroom', [
    on('Narrow door', 'bottom', end(0.06)),
    on(BEIGE, 'top', 0), on(BEIGE, 'left', 0, 0, wide(0.81)), on(BEIGE, 'right', 0, 0, wide(0.81)),
    on('Bathtub, deep soaking, alcove, 60 × 32 in', 'top', 0, 0, { unit: { tap: 'none' } }),
    put('Glass bath screen, brass', 0.47, 0.84), on('Hand shower on a slide rail', 'left', 0.3),
    on('Vanity, floating walnut, round basin and wall tap, 36 in', 'left', 1.2),
    on('Backlit LED mirror', 'left', 1.3, 1.12, { w: 0.7112, tall: 0.8 }),
    on('Floating shelf with bottles and towel', 'right', 0.95), on('Round-front toilet', 'left', 2.38),
    on('Rolled towels, stack of three', 'right', 1.3, 0.02), on('Olive tree in a pot', 'right', 1.75, 0, { w: 0.45, h: 0.45 }),
    put(DRUM, 0.82, 1.6),
  ]);
  room('Bathroom, floating oak vanity, fluted tile and tiled tub', 1.644, 3.15, 'Bathroom', [
    on('Narrow door', 'bottom', end(0.06)),
    on(FINE, 'top', 0), on(FINE, 'left', 0, 0, wide(2.0)), on(BEIGE, 'right', 0, 0, wide(0.81)),
    on('Bathtub, soaking, tiled front, 60 × 32 in', 'top', 0), on('Wall niche, long, with bottles', 'top', null),
    on('Shower column, rain head and hand shower', 'left', 0.3), put('Glass bath screen, brass', 0.47, 0.84),
    on('Vanity, floating oak, two drawers, moulded basin, 36 in', 'left', 1.2),
    on('Backlit LED mirror', 'left', 1.2, 1.12, { tall: 0.75 }),
    on('Hand towel on a brass hook', 'right', 0.95), on('Round-front toilet', 'left', 2.38),
    put(DRUM, 0.82, 1.6),
  ]);
  const SHELVES = 'Closet unit, lit, open shelves, 36 in', LONG = 'Closet unit, lit, long hanging, 36 in', DOUBLE = 'Closet unit, lit, double hanging, 36 in';
  const DRAWERS = 'Closet unit, lit, drawers and shelves, 36 in', SHOEWALL = 'Closet unit, lit, shoe wall, 36 in';
  room('Walk-in closet, lit shelving and mirrored doors', 2.56, 3.05, 'Closet', [
    on('Single door', 'bottom'),
    on('Mirrored closet doors in oak frames', 'top', null, 0, { w: 1.2192 }),
    on(SHELVES, 'left', 0.02), on(LONG, 'left', 0.94), on(DRAWERS, 'left', 1.86),
    on(DOUBLE, 'right', 0.02), on(SHELVES, 'right', 0.94), on(SHOEWALL, 'right', 1.86),
    put('Runner rug, jute', 1.28, 1.55, 0, 0, { w: 0.75, h: 2.2 }),
    put('Stool, black, round seat', 1.05, 0.75), put('Stool, black, round seat', 1.5, 0.95),
    put('Suitcase, rolling', 1.6, 0.35), put(DRUM, 1.28, 1.5),
  ]);
  room('Walk-in closet, hanging, drawers and pouf', 2.56, 2.5, 'Closet', [
    on('Single door', 'bottom'),
    on(DRAWERS, 'top', 0.01), on(SHELVES, 'top', 0.93),
    on(SHOEWALL, 'left', end(0)), on(DOUBLE, 'right', end(0)), on(LONG, 'left', 0.54),
    put('Knitted pouf', 1.3, 1.3), put('Handbag', 1.55, 1.75), put(DRUM, 1.28, 1.25),
  ]);
  room('Kitchen, arched oak and cream', 6.0, 4.6, 'Kitchen', [
    on('Arched opening', 'left', 2.4, 0, { frame: 'wood' }), on('Wide opening', 'bottom'),
    on('Arched pantry niche, oak casing, tile and lit shelves, 48 in', 'top', 0.03),
    on('Shaker drawer base, 60 cm', 'top', 1.3, 0, { cabColour: CREAM }), on('Range, six burners', 'top', 1.92),
    on('Shaker base cabinet, 60 cm', 'top', 2.84, 0, { cabColour: CREAM }), on('Shaker base cabinet, 45 cm', 'top', 3.452, 0, { w: 0.4318, cabColour: CREAM }), on('Shaker sink cabinet with farmhouse sink', 'top', 3.884, 0, { cabColour: CREAM }),
    on('Fridge in an oak surround', 'top', end(0)),
    on('Full-height backsplash, marble slab, 2.7 m', 'top', 1.3, 0, { w: 3.5052 }),
    on('Fluted hood, oak', 'top', 1.92, 1.68),
    on('Shaker wall cabinet, 70 cm', 'top', 1.3, 1.37, { w: 0.6096, cabColour: CREAM, cab: 'ceiling' }),
    on('Floating oak shelves with lights, three', 'top', 2.86, 1.45, { w: 0.6096, fill: '#f4f2ec', unit: { count: 2 }, tall: 0.45 }),
    on('Shaker wall cabinet, 70 cm', 'top', 3.5, 1.37, { w: 0.8382, cabColour: CREAM, cab: 'ceiling' }),
    put('Fluted island, waterfall edges', 3.0, 2.55, 0, 0, { isle: { seat: 0.3, ends: 'panels' }, cabColour: '#cfab7d' }),
    put('Counter stool, cream and brass', 2.1, 3.3), put('Counter stool, cream and brass', 2.7, 3.3), put('Counter stool, cream and brass', 3.3, 3.3), put('Counter stool, cream and brass', 3.9, 3.3),
    put('Pendant, white dome lined in brass, on a chain', 2.4, 2.55), put('Pendant, white dome lined in brass, on a chain', 3.6, 2.55),
    put('Brass jug with leafy branches', 2.2, 2.45, 0, 0.914), put('Turned candlesticks, set of three', 3.75, 2.5, 0, 0.914),
  ]);
  room('Kitchen, cream cabinet wall and walnut island', 5.4, 4.4, 'Kitchen', [
    on('Wide opening', 'bottom'), on('Window', 'left', 1.6),
    on('Tall pantry cabinet, four doors', 'top', 0, 0, { cabColour: CREAM, cab: 'ceiling', pullStyle: 'latch' }),
    on('Tall pantry cabinet, four doors', 'top', 0.915, 0, { cabColour: CREAM, cab: 'ceiling', pullStyle: 'latch' }),
    on('Shaker drawer base, 60 cm', 'top', 1.83, 0, { w: 0.9144, cabColour: CREAM, pullStyle: 'cup' }),
    on('Shaker base cabinet, 80 cm', 'top', 2.745, 0, { w: 0.9144, cabColour: CREAM, pullStyle: 'knob' }),
    on('Shaker glass wall cabinet', 'top', 1.83, 1.37, { cabColour: CREAM, cab: 'ceiling', pullStyle: 'knob' }),
    on('Shaker glass wall cabinet', 'top', 2.745, 1.37, { cabColour: CREAM, cab: 'ceiling', pullStyle: 'knob' }),
    on('Full-height backsplash, marble slab, 1.8 m', 'top', 1.83),
    on('Fridge in an oak surround', 'top', 3.66, 0, { cabColour: CREAM }),
    on('Pantry cabinet', 'top', end(0), 0, { w: 0.5334, cabColour: CREAM, cab: 'ceiling', pullStyle: 'latch' }),
    put('Kitchen island, walnut, turned legs and marble top, 84 in', 2.7, 2.35, 180),
    put('Counter stool, dark wood, spindle back', 2.05, 3.05, 180), put('Counter stool, dark wood, spindle back', 2.7, 3.05, 180), put('Counter stool, dark wood, spindle back', 3.35, 3.05, 180),
    put('Pendant, opal schoolhouse on a brass rod', 2.05, 2.35), put('Pendant, opal schoolhouse on a brass rod', 2.7, 2.35), put('Pendant, opal schoolhouse on a brass rod', 3.35, 2.35),
    put('Bowl of oranges', 2.45, 2.35, 0, 0.914), put('Brass jug with leafy branches', 3.35, 2.3, 0, 0.914),
  ]);

  const AWAY = { top: 0, right: 90, bottom: 180, left: -90 };

  /* The elements of a ready-made set, centred on c, without ids. */
  // a basement or suite kitchen in 90 inches: a bar sink, a small fridge and a microwave, and no range
  kitchenSet('Basement kitchenette wall, 90 in', 2.29, 0.61, [put('Compact fridge', 0.267, 0.254), put('Bar sink cabinet, round bowl', 0.8, 0.305), put('Cabinet, drawers, any width', 1.372, 0.305),
    put('Cabinet with microwave drawer', 1.982, 0.305), put('Wall cabinet, any width', 0.971, 0.152, 0, 1.3716, { w: 0.8764 }), put('Wall cabinet, any width', 1.848, 0.152, 0, 1.3716, { w: 0.8764 })]);
  kitchenSet('Kitchen wall with island and stools', 4.5, 3.15, [put('Fridge in an oak surround', 0.46, 0.36), put('Shaker drawer base, 60 cm', 1.3, 0.3), put('Shaker sink cabinet with farmhouse sink', 2.05, 0.31),
    put('Shaker base cabinet, 60 cm', 2.8, 0.3), put('Shaker cooktop cabinet', 3.55, 0.31), put('Shaker base cabinet, 45 cm', 4.22, 0.3), put('Oak and plaster range hood', 3.55, 0.25, 0, 1.6),
    put('Shaker glass wall cabinet', 1.4, 0.17, 0, 1.45), put('Waterfall island, marble and oak', 2.5, 2.25), put('Counter stool, cream and brass', 1.8, 2.9), put('Counter stool, cream and brass', 2.5, 2.9), put('Counter stool, cream and brass', 3.2, 2.9)]);
  kitchenSet("Kitchen island with breakfast bar and two bar stools", 1.15, 3.68, [put("Kitchen island with breakfast bar, 3.7 m, with hob", 0.58, 1.84, 0, 0.00), put('Counter stool, cream and brass', 0.40, 1.05, 0, 0.00), put('Counter stool, cream and brass', 0.40, 0.42, 0, 0.00)]);
  kitchenSet("Kitchen island with two low stools", 1.38, 3.68, [put("Kitchen island with rail, 3.7 m, with hob", 0.58, 1.84, 0, 0.00), put("Counter stool, cream and brass", 1.14, 2.63, 0, 0.00), put("Counter stool, cream and brass", 1.14, 3.30, 0, 0.00)]);

  /* A set saved from the plan: the chosen pieces, kept with their sizes and finishes about their own middle. */
  function ownSet(name, elements) {
    const pieces = elements.filter((e) => e.c && e.w > 0 && e.h > 0);
    if (!pieces.length) return null;
    const xs = [], ys = [];
    for (const e of pieces) {
      const cos = Math.abs(Math.cos(e.angle || 0)), sin = Math.abs(Math.sin(e.angle || 0));
      const x = (e.w * cos + e.h * sin) / 2, y = (e.w * sin + e.h * cos) / 2;
      xs.push(e.c.x - x, e.c.x + x);
      ys.push(e.c.y - y, e.c.y + y);
    }
    const mid = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
    const own = pieces.map(({ id, group, layer, ...e }) => ({ ...e, c: { x: e.c.x - mid.x, y: e.c.y - mid.y } }));
    return { group: 'My sets', name, type: 'set', w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), walls: false, grouped: true, own };
  }

  function build(set, c, thickness = 0.12) {
    if (set.own) return set.own.map((e) => ({ ...e, c: { x: c.x + e.c.x, y: c.y + e.c.y } }));
    const origin = { x: c.x - set.w / 2, y: c.y - set.h / 2 };
    const half = thickness / 2;
    const out = [];
    if (set.walls) {
      const corners = [[0, 0], [set.w, 0], [set.w, set.h], [0, set.h]];
      out.push({ type: 'room', label: set.label, ...(set.wallTrim ? { wallTrim: set.wallTrim } : {}), pts: corners.map(([x, y]) => ({ x: origin.x + x, y: origin.y + y })) }); // ceilings start flat; others are chosen
    }
    set.parts.forEach((part, index) => {
      const entry = entryNamed(part.name);
      const line = LINES.includes(entry.type);
      // a real model stands in at its own size
      const more = part.more || {};
      const w = more.w || (entry.real ? entry.real.w : entry.w), h = more.h || (entry.real ? entry.real.d : entry.h);
      if (!part.wall) {
        const element = { ...make(entry, { x: origin.x + part.x, y: origin.y + part.y }), ...more };
        const surface = !set.walls && !set.grouped && index === 0 ? { w: set.w, h: set.h } : {};
        out.push({ ...element, angle: (part.turn * Math.PI) / 180, ...(part.lift ? { lift: part.lift, liftSet: true } : {}), ...surface });
        return;
      }
      const across = part.wall === 'top' || part.wall === 'bottom';
      const span = across ? set.w : set.h;
      // furniture is measured between the inside faces, openings along the wall itself
      const edge = line ? 0 : half;
      const clear = span - 2 * edge;
      const from = part.place === null ? (clear - w) / 2
        : part.place.end !== undefined ? clear - w - part.place.end - (line ? half : 0)
          : part.place + (line ? half : 0);
      const along = edge + from + w / 2;
      const inward = line ? 0 : half + h / 2;
      const centre = {
        x: origin.x + (across ? along : part.wall === 'left' ? inward : set.w - inward),
        y: origin.y + (across ? (part.wall === 'top' ? inward : set.h - inward) : along),
      };
      const element = { ...make(entry, centre), ...(line ? { ...more, w: undefined } : more) };
      if (line) delete element.w;
      if (!line) {
        out.push({ ...element, angle: (AWAY[part.wall] * Math.PI) / 180, ...(part.lift ? { lift: part.lift, liftSet: true } : {}) });
        return;
      }
      // run clockwise round the room, so that side 1 opens into it
      const step = { top: [1, 0], right: [0, 1], bottom: [-1, 0], left: [0, -1] }[part.wall];
      const at = (k) => ({ x: centre.x + (step[0] * k * w) / 2, y: centre.y + (step[1] * k * w) / 2 });
      out.push({ ...element, a: at(-1), b: at(1), side: entry.type === 'window' ? -1 : 1 });
    });
    return out;
  }

  /* Items that have a real model (js/realmap.js, in the browser only) are drawn and placed from that model;
     the built-in shape stays for everything else, and for anything with parts to edit. */
  const REAL = typeof window === 'undefined' || typeof module !== 'undefined' ? null : root.RealMap;
  // these are drawn here as well: their downloaded models are dark, orange or plain
  const SHAKER = ['Serving cart', 'Tall bookcase', 'Person sitting', 'Sideboard', 'Bar stool', 'Chair', 'Armchair', 'Ottoman', 'Console table', 'Dresser', 'Bench', 'Bookshelf', 'Microwave', 'Double vanity', 'Whirlpool bath', 'Base cabinet', 'Wall cabinet', 'Corner cabinet', 'Pantry cabinet', 'Cabinet', 'Linen cabinet', 'Display cabinet', 'Media cabinet'];
  // the laundry machines are drawn here, so no model stands in for them
  // (the beds, sofas and plain tables too: their models drew ragged, and the drawn ones are to size and can be changed)
  // pieces that used downloaded models and are drawn by us now; those already on a plan keep theirs
  const OURS = {
    'Standing mirror in a wooden frame': { style: 'chevalmirror', tall: 1.7, fill: '#a9825a' },
    'Large square wall mirror, dark frame': { style: 'wallmirror', tall: 2.21, lift: 0.3048, fill: '#3d2e23' },
    'Mirror, large, dark wood frame': { style: 'leanermirror', tall: 2.21, fill: '#3d2e23' },
    'Mirror, round, hanging on a leather strap': { style: 'strapmirror', tall: 0.8 },
    'Floor mirror, 2.4 m tall, silver frame': { style: 'leanermirror', tall: 2.43, fill: '#c4c6c8' },
    'Side table, marble column, black top': { style: 'marblecolumn', tall: 0.575 },
    'Coffee table, marble top, black frame': { style: 'marblecoffee', tall: 0.432 },
    'Side table, black frame cube': { style: 'blackcube', tall: 0.616 },
    'Plant stand, black wire, 64 cm': { style: 'wireplantstand', tall: 0.637 },
    'Coffee table, oval, white top, black frame': { style: 'ovaltable', tall: 0.557 },
    'Pouf, green velvet drum': { style: 'drumpouf', tall: 0.499 },
    'Glass dome on a brass stand': { style: 'belljar', tall: 0.425 },
    'Magazine rack, metal and glass': { style: 'magrack', tall: 0.555 },
    'Soap dispenser, pump bottle': { style: 'soappump', tall: 0.172 },
    'Towel rail with white towels': { style: 'toweledrail', tall: 0.511 },
    'Towel rail with a black towel': { style: 'toweledrailblack', tall: 0.396 },
    'Wall basin tap, brushed brass': { style: 'walltapbrass', tall: 0.126 },
    'Wall tap and mixer, black': { style: 'walltapblack', tall: 0.12 },
    'Wall tap and mixer, brass': { style: 'walltapbrass', tall: 0.12 },
    'Round laundry basket, wooden slats': { style: 'slatbasket', tall: 0.506 },
    'Laptop, open': { style: 'laptop', tall: 0.244 },
    'Desktop computer with keyboard and mouse': { style: 'desktop', tall: 0.404 },
    'Casserole pot, orange': { style: 'casserole', tall: 0.199 },
    'Saucepan with long handle': { style: 'saucepan', tall: 0.174 },
    'Beer bottle, green': { style: 'beerbottle', tall: 0.22 },
    'Pint glass': { style: 'pintglass', tall: 0.185 },
    'Wine bottles, red and white, with a glass': { style: 'winebottles', tall: 0.365 },
    'Chopping board with knife and tomato, and bowl': { style: 'choppingboard', tall: 0.11 },
    'Oil bottle with herb sprigs': { style: 'oilherbs', tall: 0.296 },
    'Oil and vinegar cruet': { style: 'cruet', tall: 0.195 },
    'Potted rosemary': { style: 'rosemarypot', tall: 0.345 },
    'Kitchen canisters with lids': { style: 'canisters', tall: 0.2 },
    'Storage jar with wooden lid': { style: 'woodjar', tall: 0.175 },
    'Tray with two brown mugs': { style: 'mugtray', tall: 0.11 },
    'Tall white vases': { style: 'whitevases', tall: 0.273 },
    'Storage box, teal, with lid': { style: 'lidbox', tall: 0.24 },
    'Cushion, teal': { style: 'scattercushion', w: 0.61, h: 0.19, tall: 0.41 },
    'Cushion, beige, long': { style: 'scattercushion', w: 0.64, h: 0.19, tall: 0.36 },
    'Storage basket, woven wicker': { style: 'wickerbasket', tall: 0.26 },
    'Reed diffuser, black glass bottle': { style: 'reeddiffuser', tall: 0.262 },
  };
  for (const entry of ITEMS) if (OURS[entry.name]) Object.assign(entry, OURS[entry.name]);
  const DRAWN = [...Object.keys(OURS), 'Washing machine', 'Floor lamp', 'Bicycle',
    'Bunk bed', 'Day bed', 'Four-poster bed', 'Tall chest',
    'Vanity dresser', 'Coffee table', 'Round coffee table', 'Side table', 'Square table', 'Bare round table', 'Two-seat sofa', 'Three-seat sofa', 'Four-seat sofa',
    'L-shaped sofa', 'Dishwasher', 'Rocking chair', 'Picnic table', 'Fire pit',
    // drawn here so their chairs can be pushed in and pulled out
    'Dining set, oak table, six grey chairs', 'Bistro set, round table, two rattan chairs', 'Dining set, dark wood, six oval-back chairs',
    'Dining set, dark wood table, white chairs', 'Dining set, rough wood table, pale chairs', 'Dining set, grey top, six white chairs'];
  if (REAL) for (const entry of ITEMS) if (!SHAKER.includes(entry.name) && !DRAWN.includes(entry.name) && REAL[entry.name] && (!entry.lift || entry.keepReal)) entry.real = REAL[entry.name];
  /* These beds are drawn by us, so they take the usual frame sizes (the mattress and about an inch of frame), not the
     sizes of the models they replaced. Beds already in a plan keep the size they were saved with. */
  const FRAMES = { 'Double bed': [1.4, 1.91], 'Queen bed': [1.55, 2.03], 'King bed': [1.96, 2.03] };
  for (const entry of ITEMS) if (entry.real && FRAMES[entry.name]) entry.real = { ...entry.real, w: FRAMES[entry.name][0], d: FRAMES[entry.name][1] };

  // these are drawn standing in pots now, and are named for them
  const POTTED = { 'Banana plant, young, no pot': 'Banana plant, young, in a basket', 'Rubber plant, no pot': 'Rubber plant in a black pot',
    'Palm, small, no pot': 'Palm, small, in a white pot', 'Palm, kentia, no pot': 'Palm, kentia, in a basket',
    'Areca palm, no pot': 'Areca palm in a cream pot', 'Bird of paradise, no pot': 'Bird of paradise in a stone pot' };
  for (const entry of ITEMS) if (POTTED[entry.name]) { entry.was = entry.name; entry.name = POTTED[entry.name]; }

  /* Ready-made sets place the listed cabinet at the width they were drawn with, so each piece can be had on its own. */
  const TWINS = [[/^Shaker base cabinet/, 'Shaker base cabinet, 60 cm'], [/^Shaker wall cabinet/, 'Wall cabinet']];
  for (const set of SETS) {
    for (const part of set.parts) {
      const twin = SUPERSEDED.includes(part.name) && TWINS.find(([pattern]) => pattern.test(part.name));
      if (!twin) continue;
      part.more = { w: ITEMS.find((i) => i.name === part.name).w, ...part.more };
      part.name = twin[1];
    }
  }

  const Library = { matches, ownSet, titled, standardSize, ITEMS, SETS, KITCHEN_GROUPS, retired, listed, find, make, build, variants, match, restyle };

  if (typeof module !== 'undefined' && module.exports) module.exports = Library;
  else root.Library = Library;
})(this);
