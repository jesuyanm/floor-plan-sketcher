/* The rule pack for new Part 9 homes in Edmonton, Alberta: data about each rule. What is measured lives with the
   check that does it. No rule here has been verified against the code's own text, so none can call anything a
   violation. To verify one, give it its article, set status 'verified' and date verifiedOn; nothing else changes.
   Code text is not copied here. */
(function (root) {
  'use strict';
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
  const stairs = any((e) => e.c && (e.type === 'stairs' || e.style === 'lstairs' || e.style === 'winder'));
  const doors = any((e) => e.type === 'door');
  const outlet = any(is(/^(outlet|outlet2|gfci|flooroutlet)$/));
  const furniture = any((e) => !!e.c);
  const anyRoom = (floor) => floor.rooms.length > 0;

  const building = make(NBC, 'unverified', 'code', 'code');
  const electrical = make(CEC, 'unverified', 'outlets', 'code');
  const switching = make(CEC, 'unverified', 'controls', 'code');
  const alarm = make(NBC, 'unverified', 'alarms', 'code');
  const comfort = make(OWN, 'guideline', 'space', 'tip');
  const tidy = (module) => make(OWN, 'guideline', module, 'tip');

  const RULES = [
    building('door-width', 'Door widths', 'Door leaf between the jambs, against 24, 30 or 32 in by what it leads to.', { has: doors }),
    building('door-height', 'Door heights', 'Door height against 1.98 m.', { has: doors }),
    building('door-swing', 'Doors swing clear', 'Sample points over the swept leaf against what stands on the floor.', { has: doors }),
    building('doorway-blocked', 'Clear way through doorways', 'A 60 cm lane to each side of the opening.', { has: any((e) => ['door', 'sliding', 'opening'].includes(e.type)) }),
    building('stair-geometry', 'Stair rise, run, width and flight', 'Rise 125–200 mm, tread 255–355 mm, width 860 mm, flight 3.7 m.', { has: stairs }),
    building('stair-headroom', 'Headroom over stairs', 'Clear height 1.95 m over the walking line.', { has: stairs, article: '9.8.2.2 (cited, not re-verified)' }),
    building('stair-closed-off', 'Floors do not close off stairs', 'Head height where a floor covers a flight.', { has: stairs }),
    building('stair-reach', 'Stairs reach the next floor', 'Set climbing height against the floor-to-floor height.', { has: stairs }),
    building('platform-guard', 'Guards on raised platforms', 'Platform lift over 600 mm.', { has: any((e) => e.style === 'floorfill' && e.lift > 0.15), article: '9.8.8 (cited, not re-verified)' }),
    building('stairwell-obstruction', 'Nothing over the open stairwell', 'Footprints against the opening from the floor below.', { has: stairs }),
    building('stairwell-door', 'No door swings over a stairwell', 'Door sweep against the stair opening.', { has: stairs }),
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
    switching('switch-stair', 'Stair lighting switches', 'Looks for a three-way switch.', { has: stairs, partial: 'Only looks for a three-way switch somewhere on the floor, not one at each end of each flight.' }),
    alarm('smoke-storey', 'A smoke alarm on each storey', 'Counts alarms on the floor.', { has: anyRoom }),
    alarm('smoke-bedroom', 'A smoke alarm in each bedroom', 'An alarm inside each bedroom.', { has: rooms('bedroom') }),
    alarm('co-bedroom', 'Carbon monoxide alarms for sleeping rooms', 'An alarm in the bedroom or within 5 m of its door, when the house burns fuel or has an attached garage.', { has: rooms('bedroom'), inputs: ['fuel', 'garage'] }),

    tidy('outlets')('duplicate-device', 'No device drawn twice', 'Two devices of one kind within 5 cm.', { has: any(is(/^(outlet|outlet2|gfci|outlet240|switch|switch3|dimmer|smoke|codetector|datajack|tvjack)$/)) }),
    tidy('lighting')('light-none', 'Every room has a light', 'A light fitting inside the room.', { has: (floor) => floor.rooms.length > 0 }),
    tidy('lighting')('light-low', 'Light levels suit what the room is for', 'Estimated average light on a surface 0.8 m up, against a usual design level.', { has: (floor) => floor.rooms.length > 0 }),
    tidy('controls')('switch-none', 'Lit rooms have a switch', 'A switch inside a room that has lights and a doorway.', { has: (floor) => floor.rooms.length > 0 }),
  ];

  /* What the assistant does not look at yet, said rather than left out. */
  const NOT_ASSESSED = [
    ['code', 'Room sizes, ceiling heights and hallway widths'], ['code', 'Bedroom escape windows and basement exits'], ['code', 'Handrails, glazing safety and ventilation'],
    ['code', 'Fire separations, garage separation and structure'], ['code', 'Energy efficiency, plumbing code, zoning and site'],
    ['outlets', 'Arc-fault protection, circuits, wire sizing, EV charging and service capacity'], ['controls', 'Wiring of switch circuits'],
    ['alarms', 'Alarm interconnection, power supply and secondary suites'], ['space', 'Storage capacity, kitchen work zones and closet layout'],
    ['lighting', 'Glare, colour rendering and daylight'], ['network', 'Networking and low voltage'], ['services', 'Plumbing and mechanical coordination'],
  ];

  const Pack = { id: 'ab-part9', name: 'Alberta, new Part 9 homes', editions: [NBC.edition, CEC.edition], RULES, NOT_ASSESSED };
  if (typeof module !== 'undefined' && module.exports) module.exports = Pack;
  else root.RulesAB = Pack;
})(this);
