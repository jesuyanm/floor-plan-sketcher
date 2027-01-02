/* The rule pack for new Part 9 homes in Edmonton, Alberta: data about each rule. What is measured lives with the
   check that does it. A rule is 'verified' only after it was read in the code itself (the second printing, with its
   April 2026 amendments) and its method matches; only such a rule can find a violation. The electrical rules taken
   from guides stay 'unverified'. Code text is not copied here: article numbers, sizes and our own words only. */
(function (root) {
  'use strict';
  const CHECKED = '2026-12-31';
  const NBC = { edition: 'National Building Code, 2023 Alberta Edition', effective: '2024-05-01',
    source: 'https://nrc.canada.ca/en/certifications-evaluations-standards/codes-canada/codes-canada-publications/national-building-code-2023-alberta-edition' };
  const CEC = { edition: 'Canadian Electrical Code, Part I, 2024', effective: '2025-04-01',
    source: 'City of Calgary homeowners electrical wiring guide (a guide, not the code)' };
  const OWN = { edition: '', effective: '', source: 'Common design practice' };

  const UNSET = { jurisdiction: 'Edmonton, Alberta', article: '', applies: 'Not yet reviewed', exceptions: 'Not yet reviewed', verifiedOn: '' };
  const make = (base, status, module, severity) => (id, title, method, more = {}) =>
    ({ ...UNSET, ...base, id, title, method, explanation: title, fix: '', inputs: [], status, module, severity, ...more });

  const is = (re) => (e) => re.test(e.style || '');
  const any = (test) => (floor) => floor.elements.some(test);
  const rooms = (...uses) => (floor) => floor.rooms.some((r) => uses.includes(r.use));
  const flight = (e) => e.c && (e.type === 'stairs' || e.style === 'lstairs' || e.style === 'winder');
  const stairs = any(flight);
  // a flight arriving from below counts too: its top is on this floor
  const stairsHere = (floor) => stairs(floor) || !!(floor.below && floor.below.elements.some(flight));
  const doors = any((e) => e.type === 'door');
  const outlet = any(is(/^(outlet|outlet2|gfci|flooroutlet)$/));
  const furniture = any((e) => !!e.c);
  const anyRoom = (floor) => floor.rooms.length > 0;

  const electrical = make(CEC, 'unverified', 'outlets', 'code');
  const switching = make(CEC, 'unverified', 'controls', 'code');
  /* A verified rule: its article, when it applies, what excuses it, and what a clean result does not cover. */
  const verified = (module, severity = 'code') => (id, article, title, method, more = {}) =>
    make(NBC, 'verified', module, severity)(id, title, method, { article, verifiedOn: CHECKED, applies: 'A house (one dwelling unit), Part 9', exceptions: 'None that changes this check', ...more });
  const building = verified('code');
  const alarm = verified('alarms');
  const light = verified('lighting');
  const air = verified('services');
  const comfort = make(OWN, 'guideline', 'space', 'tip');
  const tidy = (module) => make(OWN, 'guideline', module, 'tip');

  const RULES = [
    building('door-width', '9.5.5.1', 'Door widths', 'Door leaf between the jambs, against the size for what it leads to: 810, 760 or 610 mm.', { has: doors, exceptions: 'Rooms off a hallway allowed to be 710 mm wide may have 610 mm doors. Secondary suites have their own height.' }),
    building('door-height', '9.5.5.1', 'Door heights', 'Door height against 1980 mm.', { has: doors, exceptions: 'Secondary suites may have 1890 mm doors.' }),
    building('door-bath-hall', '9.5.5.3', 'A wide door to each kind of bath fixture', 'Off a hallway of 860 mm or more, at least one doorway to each of toilet, tub and shower takes a 760 mm door.', { has: rooms('bathroom'), applies: 'Where a hallway at least 860 mm wide serves a bathroom' }),
    building('garage-door-bedroom', '9.10.13.15', 'No garage door into a bedroom', 'The rooms each side of a door.', { has: rooms('garage') }),
    building('garage-door', '9.10.13.15', 'Door from the garage', 'Looks for a door between the garage and the house.', { has: rooms('garage'), caveat: 'The drawing does not say whether the door closes itself or is weather-stripped.' }),
    building('ceiling-height', '9.5.3.1, 9.5.3.3', 'Ceiling heights', 'The floor ceiling height against 2.1 m, 2.0 m for an unfinished basement or a garage.', { has: anyRoom, exceptions: 'Unfinished basement 2.0 m clear; secondary suite 1.95 m; only part of a large room must have the full height.', caveat: 'Dropped ceilings, bulkheads and beams are not measured.' }),
    building('hall-width', '9.5.4.1', 'Hallway width', 'The narrowest distance between facing walls of a room used as a hallway.', { has: rooms('hall'), exceptions: '710 mm where only bedrooms and bathrooms are at the far end and there is a second exit.', caveat: 'Measured between walls; furniture and door swings are not taken off.' }),
    building('stair-rise', '9.8.4.1, 9.8.4.7', 'Stair rise', 'Rise 125 to 200 mm; a spiral stair up to 240 mm.', { has: stairs }),
    building('stair-run', '9.8.4.2', 'Stair tread run', 'Run of straight treads 255 to 355 mm.', { has: stairs, caveat: 'Curved and spiral treads are not measured.' }),
    building('stair-width', '9.8.2.1, 9.8.4.7', 'Stair width', 'At least one stair between floors 860 mm wide; a spiral 660 mm.', { has: stairs, exceptions: 'A second stair between the same floors may be narrower.' }),
    building('stair-flight', '9.8.3.3', 'Height of one flight', 'A flight climbs at most 3.7 m without a landing.', { has: stairs }),
    building('stair-headroom', '9.8.2.2, 9.8.6.4', 'Headroom over stairs and landings', 'Clear height 1950 mm above the nosings and landings.', { has: stairs, exceptions: '1850 mm under beams in a secondary suite.' }),
    building('stair-closed-off', '9.8.2.2', 'Floors do not close off stairs', 'Head height where a floor covers a flight.', { has: stairs }),
    building('stair-landing', '9.8.6.2, 9.8.6.3', 'Landings at doors', 'Distance from a door to the top or foot of a flight, against the stair width.', { has: stairsHere, exceptions: 'No landing at the top where the door swings away from an inside stair.', caveat: 'Landings between flights are drawn to the stair width and are not measured again.' }),
    building('stair-handrail', '9.8.7.1', 'Handrails', 'A handrail on at least one side of a stair with more than two risers.', { has: stairs, exceptions: 'Not needed for inside stairs of two risers or fewer.' }),
    building('stair-guard-openings', '9.8.8.5', 'Openings in stair guards', 'Flags a railing with posts and handrail only.', { has: stairs, caveat: 'Guards round stairwell openings are not checked.' }),
    building('stair-spiral', '9.8.4.7', 'Spiral stairs', 'Flags a spiral stair for review.', { has: stairs }),
    building('stair-tapered', '9.8.4.3', 'Curved treads', 'Flags curved treads for review.', { has: stairs }),
    building('platform-guard', '9.8.8.1, 9.8.8.3', 'Guards on raised platforms', 'Platform more than 600 mm up.', { has: any((e) => e.style === 'floorfill' && e.lift > 0.15) }),
    building('window-guard', '9.8.8.1', 'Upstairs windows that open', 'Sill under 900 mm on a floor above the ground floor.', { has: any((e) => e.type === 'window'), exceptions: 'A limiter opening no more than 100 mm, or a sill within 1.8 m of the ground outside.' }),
    building('egress-window', '9.9.10.1', 'A way out of each bedroom', 'An outside door, or an opening window of 0.35 m² with no side under 380 mm.', { has: rooms('bedroom'), exceptions: 'Not needed where the suite is sprinklered.', caveat: 'Confirm the clear opening from the window maker.' }),
    building('window-well', '9.9.10.1', 'Window wells', 'Flags basement bedrooms.', { has: rooms('bedroom') }),
    building('smoke-wiring', '9.10.19.4, 9.10.19.5', 'Smoke alarm power and interconnection', 'A note for the drawings.', { has: anyRoom }),
    building('garage-separation', '9.10.9.18, 9.35.4.1', 'Separating an attached garage', 'A note for the drawings.', { has: rooms('garage') }),
    building('suite-separation', '9.10.9.16', 'Separating a secondary suite', 'A note for the drawings.', { has: anyRoom, inputs: ['suite'] }),
    building('limiting-distance', '9.10.15.4', 'Windows near a property line', 'A note: the property line is not drawn.', { has: anyRoom }),
    building('foundation', '9.12, 9.13, 9.15', 'Foundation, damp-proofing and soil gas', 'A note for design.', { has: anyRoom }),
    verified('energy')('energy-windows', '9.36.2.7', 'Window and door energy ratings', 'A note with the zone 7A limits.', { has: anyRoom }),
    verified('energy')('energy-insulation', '9.36.2.6, 9.36.2.8', 'Insulation', 'A note with the zone 7A values.', { has: anyRoom, applies: 'Prescriptive path; a performance or trade-off design may differ' }),
    air('ventilation-fan', '9.32.3.3', 'Main ventilation fan', 'Fan capacity by number of bedrooms.', { has: anyRoom }),
    air('fan-bath', '9.32.3.7', 'Bathroom exhaust', 'An exhaust fan drawn in the room.', { has: rooms('bathroom'), exceptions: 'Not needed where the main fan draws from the bathroom.' }),
    air('fan-kitchen', '9.32.3.7', 'Kitchen exhaust', 'A range hood or exhaust fan in the kitchen.', { has: rooms('kitchen'), exceptions: 'Not needed where the main fan draws from the kitchen.' }),
    light('light-required', '9.34.2.2', 'Lights in the rooms that need one', 'A light fitting in the room and a switch in it or by its door.', { has: anyRoom, exceptions: 'A switched outlet may serve a bedroom or living room.' }),
    verified('controls')('stair-switches', '9.34.2.3', 'Stairs are switched from the head and the foot', 'A three-way switch within 3 m of each end of a stair of four or more risers. The distance is our measure: the article says at the head and foot.', { has: stairsHere, exceptions: 'A basement with no finished space, outside door or built-in garage, serving one dwelling, may have one switch at the head.', caveat: 'Which light the switches work is not checked by this rule.' }),
    light('light-garage', '9.34.2.6', 'Garage light', 'A light and switch in the garage.', { has: rooms('garage') }),
    light('light-entrance', '9.34.2.1', 'Light at each entrance', 'A light outside each outside door on the ground floor.', { has: doors }),
    alarm('smoke-storey', '9.10.19.3', 'A smoke alarm on each storey', 'Counts alarms on the floor.', { has: anyRoom }),
    alarm('smoke-bedroom', '9.10.19.3', 'A smoke alarm in each bedroom', 'An alarm inside each bedroom.', { has: rooms('bedroom') }),
    alarm('co-bedroom', '9.32.3.9', 'Carbon monoxide alarms for sleeping rooms', 'An alarm in the bedroom or within 5 m of its door, when the house burns fuel or has an attached garage.', { has: rooms('bedroom'), inputs: ['fuel', 'garage'], caveat: 'Distance is measured straight; along the hallway it may be longer.' }),
    comfort('front-blocked', 'Doors and drawers can open', 'What stands on the floor within most of the reach of a door or drawer.', { has: any((e) => e.type === 'wardrobe' || /^(kunit|closetlit|kfridge|frenchfridge|steelfridge|wardrobe|kidwardrobe)$/.test(e.style || '')) }),
    comfort('door-swing', 'Doors swing clear', 'Sample points over the swept leaf against what stands on the floor.', { has: doors }),
    comfort('doorway-blocked', 'Clear way through doorways', 'A 60 cm lane to each side of the opening.', { has: any((e) => ['door', 'sliding', 'opening'].includes(e.type)) }),
    comfort('stair-reach', 'Stairs reach the next floor', 'Set climbing height against the floor-to-floor height.', { has: stairs, module: 'code' }),
    comfort('stairwell-obstruction', 'Nothing over the open stairwell', 'Footprints against the opening from the floor below.', { has: stairs, module: 'code' }),
    comfort('stairwell-door', 'No door swings over a stairwell', 'Door sweep against the stair opening.', { has: stairs, module: 'code' }),
    comfort('stair-under-wall', 'Walls under and over stairs', 'Stair walls that stop above head height.', { has: stairs, module: 'code' }),
    comfort('kitchen-aisle', 'Kitchen aisle width', 'Gap to an island against 42 in.', { has: any((e) => e.style === 'kisland' || e.style === 'shakerisland' || e.style === 'island') }),
    comfort('passage-width', 'Room to walk between furniture', 'Gap between large pieces against 60 cm.', { has: furniture }),
    comfort('island-wall', 'Island to wall', 'Gap against 36 in.', { has: any((e) => e.style === 'kisland' || e.style === 'shakerisland' || e.style === 'island') }),
    comfort('dining-chairs', 'Room to pull out dining chairs', 'Gap to the nearest wall against 60 cm.', { has: any((e) => e.style === 'dine' || e.style === 'chairs' || e.style === 'roundset') }),
    comfort('toilet-front', 'Clear space before a toilet', '53 cm in front.', { has: any((e) => e.type === 'toilet') }),
    comfort('toilet-side', 'Space beside a toilet', '38 cm from its middle.', { has: any((e) => e.type === 'toilet') }),
    comfort('bed-access', 'Room to get into bed', '60 cm on at least one side.', { has: any((e) => e.type === 'bed') }),

    electrical('outlet-wall', 'Outlets along walls', 'No point of a usable wall more than 1.8 m from an outlet, walls 900 mm or wider. Measured on wall centre lines.', { has: rooms('bedroom', 'living', 'dining', 'office', 'kitchen') }),
    electrical('outlet-hall', 'Outlets in hallways', 'Gaps of at most 4.5 m along the longer side only.', { has: rooms('hall'), partial: 'Only the longer side of a hallway is measured, so a bent hallway is not fully assessed.' }),
    electrical('outlet-garage', 'Garage outlets', 'One for each car space.', { has: rooms('garage') }),
    electrical('outlet-laundry', 'Laundry outlets', 'At least two in the room.', { has: rooms('laundry') }),
    electrical('outlet-basin', 'Outlet by each bathroom basin', 'A GFCI protected outlet in the room within 1 m.', { has: rooms('bathroom') }),
    electrical('outlet-gfci', 'GFCI protection near water', 'Outlets within 1.5 m of a sink, tub or shower in the same room.', { has: outlet }),
    electrical('outlet-counter', 'Outlets along kitchen counters', 'No point of a counter more than 900 mm from an outlet above it.', { has: rooms('kitchen') }),
    electrical('outlet-island', 'Outlet on a kitchen island', 'An outlet on the island.', { has: any((e) => /^(kisland|shakerisland|island|turnisland)$/.test(e.style || '')) }),
    electrical('outlet-240', 'Range and dryer outlets', 'A 240 V outlet behind each, in the same room.', { has: any((e) => e.type === 'stove' || /^(range|krange|stove|dryer|washstack|washtower|washpair|washpedestal|washcentre|dryertop)$/.test(e.style || '')) }),
    electrical('panel-place', 'Where the breaker panel may go', 'Not in a bathroom, clothes closet or stairway.', { has: any(is(/^panel$/)) }),
    electrical('panel-height', 'Breaker height', 'No breaker above 1.7 m.', { has: any(is(/^panel$/)) }),
    electrical('panel-clearance', 'Clear floor at the panel', '1 m in front.', { has: any(is(/^panel$/)) }),
    switching('switch-bath', 'Switches near a bath or shower', '500 mm at least; GFCI within 1 m.', { has: any(is(/^(switch|switch3|dimmer)$/)) }),

    tidy('outlets')('duplicate-device', 'No device drawn twice', 'Two devices of one kind within 5 cm.', { has: any(is(/^(outlet|outlet2|gfci|outlet240|switch|switch3|dimmer|smoke|codetector|datajack|tvjack)$/)) }),
    tidy('lighting')('light-none', 'Every room has a light', 'A light fitting inside the room.', { has: (floor) => floor.rooms.length > 0 }),
    tidy('lighting')('light-low', 'Light levels suit what the room is for', 'Estimated average light on a surface 0.8 m up, against a usual design level.', { has: (floor) => floor.rooms.length > 0 }),
    tidy('alarms')('alarm-place', 'Alarms are where they can work', 'Clear of tall pieces, ceiling fans and the stove. Follow the maker’s instructions for the exact distances.', { has: any(is(/^(smoke|codetector)$/)) }),
    tidy('outlets')('outlet-place', 'Outlets can be reached', 'Not shut behind a wardrobe, pantry or other tall piece.', { has: any(is(/^(outlet|outlet2|gfci)$/)) }),
    tidy('controls')('device-conflict', 'Switches, outlets and jacks are on clear wall', 'Not in a window or doorway, off a wall, or shut behind a tall piece.', { has: any(is(/^(switch|switch3|dimmer|outlet|outlet2|gfci|outlet240|datajack|tvjack)$/)) }),
    tidy('controls')('device-access', 'Switches can be reached comfortably', 'Not behind an open door or a curtain, on door or window trim, or tight in a corner.', { has: any(is(/^(switch|switch3|dimmer)$/)) }),
    tidy('controls')('switch-none', 'Lit rooms have a switch', 'A switch inside a room that has lights and a doorway.', { has: (floor) => floor.rooms.length > 0 }),
    tidy('controls')('switch-cover', 'Every fixed light has a switch', 'Each fixed light is linked to a switch that names it, or to one for its layer of light in its room.', { has: (floor) => floor.rooms.length > 0 }),
    tidy('controls')('switch-idle', 'Every switch works a light', 'A switch with no light linked to it.', { has: any(is(/^(switch|switch3|dimmer)$/)) }),
    tidy('controls')('switch-reach', 'Switches are within easy reach', 'Between 0.9 and 1.4 m up, a usual comfortable height.', { has: any(is(/^(switch|switch3|dimmer)$/)) }),
  ];

  /* What the assistant does not look at yet, said rather than left out. */
  const NOT_ASSESSED = [
    ['code', 'Room areas, safety glazing, and guards round stairwells, decks and balconies'], ['code', 'Secondary suites, structure, and Alberta STANDATA bulletins'],
    ['code', 'Plumbing code, zoning, lot grading and the site'],
    ['outlets', 'Arc-fault protection, circuits, wire sizing, EV charging and service capacity'], ['controls', 'Wiring of switch circuits'],
    ['alarms', 'Alarms in secondary suites and where each is fixed'], ['space', 'Storage capacity, kitchen work zones and closet layout'],
    ['lighting', 'Glare, colour rendering and daylight'], ['network', 'Wireless coverage, cable routes and low-voltage power'], ['services', 'Pipe, duct and equipment sizing, venting and gas'],
  ];

  /* Where the house is. The verified rules are Alberta's: anywhere else they are only guidance. */
  const JURISDICTIONS = { edmonton: 'Edmonton, Alberta', alberta: 'Elsewhere in Alberta', other: 'Outside Alberta' };

  /* The codes that bear on a new house here, and how much of each has been read. 'read' means the text itself. */
  const GOV = 'https://www.alberta.ca/';
  const SOURCES = [
    { name: NBC.edition, inForce: 'May 1, 2024', standing: 'read', note: 'Second printing, with its April 2026 amendments. Only the articles listed below.', url: NBC.source },
    { name: CEC.edition, inForce: 'April 1, 2025', standing: 'guide', note: 'The code itself has not been read; electrical checks come from a homeowners guide.', url: `${GOV}electrical-codes-and-standards` },
    { name: 'National Plumbing Code of Canada 2020', inForce: 'April 1, 2023', standing: 'not-read', note: 'Nothing is checked against it.', url: `${GOV}plumbing-codes-and-standards` },
    { name: 'Alberta STANDATA bulletins, interpretations and variances', inForce: 'With the 2023 code', standing: 'not-read', note: 'These can change how an article applies.', url: `${GOV}building-standata` },
    { name: 'City zoning, lot grading and other bylaws', inForce: '', standing: 'not-read', note: 'Nothing is checked against them.', url: '' },
  ];

  /* How much of its requirement each check covers. 'measured' only where what the article limits is measured in full
     for what is drawn; a reminder where nothing is measured; otherwise only part. */
  const MEASURED = ['door-height', 'stair-rise', 'stair-flight'];
  const REMINDER = ['smoke-wiring', 'garage-separation', 'suite-separation', 'limiting-distance', 'foundation', 'energy-windows', 'energy-insulation', 'ventilation-fan', 'stair-spiral', 'stair-tapered'];
  for (const rule of RULES) rule.coverage = MEASURED.includes(rule.id) ? 'measured' : REMINDER.includes(rule.id) ? 'note' : 'part';

  const Pack = { id: 'ab-part9', name: 'Alberta, new Part 9 homes', editions: [NBC.edition, CEC.edition], RULES, NOT_ASSESSED, JURISDICTIONS, SOURCES, CHECKED };
  if (typeof module !== 'undefined' && module.exports) module.exports = Pack;
  else root.RulesAB = Pack;
})(this);
