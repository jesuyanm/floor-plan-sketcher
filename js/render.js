/* Draws the plan onto a canvas. The same code serves the screen and PNG export. */
(function (root) {
  'use strict';
  const G = root.Geo, M = root.Model;

  let INK = '#1c2326', PAPER = '#fbfbf8';
  const GRID_MINOR = '#e9ebe6', GRID_MAJOR = '#d6d9d2';
  const ACCENT = '#7a5c3e', DANGER = '#b3261e', ROOM_FILL = 'rgba(70, 110, 120, 0.07)';
  const TRANSITIONS = { brass: '#b3945c', oak: '#a8855c', black: '#33322f', marble: '#cfcac0' };
  let MUTED = '#6b6258', SURFACE = '#98a1a4';
  const WALL = 0.15;
  const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';

  const { formatLength, formatArea } = root.Units;
  const Walls = root.Walls;

  function path(ctx, pts, closed) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    if (closed) ctx.closePath();
  }

  /* One grid square is whatever the project says. Heavier lines fall on whole feet
     or metres, and squares too small to see are skipped. */
  function gridSteps(view, state) {
    const unit = state.units === 'ft' ? 0.3048 : 1;
    const square = state.grid > 0 ? state.grid : 0.5;
    let step = square;
    while (step * view.scale < 7) step *= 2;
    const perMajor = square < unit * 0.999 ? Math.round(unit / square) : 5;
    return { square, step, major: Math.max(square * perMajor, step * 2) };
  }

  function drawGrid(ctx, view, width, height, state) {
    const { step, major } = gridSteps(view, state);
    const x0 = -view.x / view.scale, y0 = -view.y / view.scale;
    const x1 = x0 + width / view.scale, y1 = y0 + height / view.scale;
    const heavy = (v) => Math.abs(v / major - Math.round(v / major)) < 1e-4;
    ctx.lineWidth = 1 / view.scale;
    for (const [wanted, color] of [[false, GRID_MINOR], [true, GRID_MAJOR]]) {
      ctx.strokeStyle = color;
      ctx.beginPath();
      for (let i = Math.floor(x0 / step); i <= Math.ceil(x1 / step); i++) {
        if (heavy(i * step) !== wanted) continue;
        ctx.moveTo(i * step, y0); ctx.lineTo(i * step, y1);
      }
      for (let i = Math.floor(y0 / step); i <= Math.ceil(y1 / step); i++) {
        if (heavy(i * step) !== wanted) continue;
        ctx.moveTo(x0, i * step); ctx.lineTo(x1, i * step);
      }
      ctx.stroke();
    }
  }

  /* A short form for ruler numbers: 12′, 12′ 6″, 6 1/2″ or 2.5 */
  function rulerLabel(m, state) {
    if (state.units !== 'ft') return String(Number(m.toFixed(4)));
    const full = formatLength(m, 'ft', 64);
    return full.replace(/′ 0″$/, '′').replace(/^(-?)0′ /, '$1').replace(/^0″$/, '0');
  }

  /* Numbered rulers along the top and left, counted from the page's 0, 0 corner. Zoom in and the squares split into halves, quarters and so on. */
  const RULER = 24;
  function drawRulers(ctx, state, view, width, height) {
    const { square } = gridSteps(view, state);
    const origin = { x: 0, y: 0 }; // fixed at the page corner, so moving a room never moves the rulers
    const feet = state.units === 'ft';
    // numbers go every so many squares, or every half, quarter ... of one when zoomed right in
    let labelEvery = square;
    const wide = 58;
    if (square * view.scale >= wide) {
      const least = root.Units.smallest(state.units, state.precision);
      while ((labelEvery / 2) * view.scale >= wide && labelEvery / 2 >= least * 0.999) labelEvery /= 2;
    } else {
      for (const times of [2, 4, 5, 10, 20, 50, 100, 200, 500, 1000]) {
        labelEvery = square * times;
        if (labelEvery * view.scale >= wide) break;
      }
      if (feet && square === 0.0254) labelEvery = [6, 12, 24, 60, 120, 600].map((n) => n * 0.0254).find((v) => v * view.scale >= wide) || labelEvery;
    }
    let tick = labelEvery;
    const parts = feet ? 2 : 5;
    while ((tick / parts) * view.scale >= 7 && tick / parts >= root.Units.smallest(state.units, state.precision) * 0.999) tick /= parts;

    ctx.save();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = 'rgba(244, 245, 241, 0.96)';
    ctx.fillRect(0, 0, width, RULER);
    ctx.fillRect(0, 0, RULER, height);
    ctx.strokeStyle = MUTED;
    ctx.fillStyle = INK;
    ctx.lineWidth = 1;
    ctx.font = `11px ${FONT}`;
    ctx.textBaseline = 'middle';
    for (const axis of ['x', 'y']) {
      const length = axis === 'x' ? width : height;
      const at = (value) => (origin[axis] + value) * view.scale + view[axis];
      const first = Math.floor((-view[axis] / view.scale - origin[axis]) / tick);
      const last = Math.ceil(((length - view[axis]) / view.scale - origin[axis]) / tick);
      for (let i = first; i <= last && last - first < 4000; i++) {
        const value = i * tick, p = at(value);
        if (p < RULER) continue;
        const numbered = Math.abs(value / labelEvery - Math.round(value / labelEvery)) < 1e-4;
        const mark = numbered ? 10 : Math.abs((value * 2) / labelEvery - Math.round((value * 2) / labelEvery)) < 1e-4 ? 7 : 4;
        ctx.beginPath();
        if (axis === 'x') { ctx.moveTo(p, RULER); ctx.lineTo(p, RULER - mark); } else { ctx.moveTo(RULER, p); ctx.lineTo(RULER - mark, p); }
        ctx.stroke();
        if (!numbered) continue;
        ctx.save();
        if (axis === 'x') { ctx.translate(p + 2, 8); } else { ctx.translate(8, p - 2); ctx.rotate(-Math.PI / 2); }
        ctx.textAlign = 'left';
        ctx.fillText(rulerLabel(value, state), 0, 0);
        ctx.restore();
      }
    }
    ctx.fillStyle = '#f4f5f1';
    ctx.fillRect(0, 0, RULER, RULER);
    ctx.restore();
  }

  let COLOUR = false; // plans are black and white unless colour is switched on
  let asked = false, DRAFT = false;
  const setColour = (on) => { asked = !!on; COLOUR = asked && !DRAFT; };
  /* Draft mode draws the plan as a drawing office would: black on white, no grid, finishes or tints, and every
     size on a dimension line. */
  const setDraft = (on) => {
    DRAFT = !!on;
    COLOUR = asked && !DRAFT;
    INK = DRAFT ? '#000000' : '#1c2326';
    PAPER = DRAFT ? '#ffffff' : '#fbfbf8';
    MUTED = DRAFT ? '#000000' : '#6b6258';
    SURFACE = DRAFT ? '#55595c' : '#98a1a4';
  };
  const DRAFT_FONT = '"Century Gothic", Futura, "Avenir Next", "Segoe UI", sans-serif';
  const lettered = (value) => (DRAFT ? String(value).toUpperCase() : value);
  let overheadOf = null; // gives a rendered top-down picture of an item, or null
  const setOverhead = (fn) => { overheadOf = fn; };
  /* How the plan is drawn: cut walls solid, hatched or as outlines, and how heavy the lines are. */
  let WALLS = 'solid', WEIGHT = 1;
  const setDrawing = ({ walls, weight } = {}) => {
    if (['solid', 'hatch', 'outline'].includes(walls)) WALLS = walls;
    if (weight > 0) WEIGHT = Math.min(2.5, Math.max(0.5, weight));
  };

  /* Soft colours by material, so a plan reads at a glance: fabric, wood, water, appliances, plants. */
  const TINTS = [
    [/pool|pond|fountain|aquarium|birdbath|bird bath|hot ?tub|whirlpool|jacuzzi|water feature/, '#dbe6e6'],
    [/toilet|sink|basin|bath|shower|tub|bidet|urinal|spa|trough/, '#eeece6'],
    [/fridge|refrig|stove|cooker|oven|range|cooktop|hob|dishwasher|washer|dryer|microwave|freezer|hood|heater|boiler|furnace|softener|icemaker|ice maker|wine ?cooler|printer|copier|server|safe|vending|atm|condenser|acunit|radiator|exhaust|grill/, '#e6e2da'],
    [/fireplace|chimney|firepit|fire pit|pizza|woodstove|wood stove|hearth|brick/, '#e8dacb'],
    [/lawn|grass|turf|plant|tree|shrub|bush|hedge|flower|garden|planter|pot|fern|cactus|succulent|bamboo|monstera|palm|olive|fig|herb|vegetable|willow|pine|boxwood|ornamental/, '#e3e6d6'],
    [/rug|carpet|yoga|runner/, '#ece2d3'],
    [/glass|greenhouse|conservatory|skylight|window/, '#e6ecea'],
    [/deck|pergola|gazebo|picnic|porch|swing set|sandbox|playhouse/, '#e6d4ba'],
    [/paving|pavers|patio|driveway|parking|gravel|stepping|path|slab/, '#e5e0d5'],
    [/piano|speaker|screen|tv|television|monitor|camera/, '#dfdcd6'],
    [/car|suv|truck|pickup|motorcycle|bicycle|golf cart|boat|trailer|mower|wheelchair|ev charger/, '#e2e0da'],
    [/sofa|couch|bed|chair|stool|bench|ottoman|cushion|recliner|crib|cot|mattress|seat|bean|playpen|toddler|trundle|banquette|booth|nook|chaise|massage|hospital|hammock|lounge|waiting/, '#eee7da'],
    [/table|desk|wardrobe|cabinet|cupboard|shelf|shelves|bookcase|dresser|drawer|counter|island|sideboard|pantry|vanity|closet|stand|chest|console|workbench|cart|rack|locker|cubicle|reception|checkout|bar|dining|roundset|round set|oval|conference|drafting|valet|coat|divider|sauna|shed|dog ?house/, '#e9d9bd'],
  ];
  const tints = new Map();
  function tint(el) {
    if (!COLOUR) return '#ffffff';
    const key = `${el.type} ${el.style || ''} ${el.item || ''}`.toLowerCase();
    let found = tints.get(key);
    if (!found) tints.set(key, found = (TINTS.find(([pattern]) => pattern.test(key)) || [0, '#ffffff'])[1]);
    return found;
  }

  /* A floor finish suggested by the room's name. */
  function floorKind(label) {
    const name = String(label || '').toLowerCase();
    if (/pool|pond/.test(name)) return 'water';
    if (/garden|yard|lawn|park|field|orchard/.test(name)) return 'grass';
    if (/deck|pergola|terrace|patio|porch|balcony/.test(name)) return 'deck';
    if (/bath|wc|toilet|shower|kitchen|laundry|utility|pantry|ensuite|powder|mud|scullery/.test(name)) return 'tile';
    if (/bed|living|lounge|dining|office|study|hall|corridor|landing|nook|library|den|family|guest|nursery|studio|room|reception|entry|foyer/.test(name)) return 'wood';
    if (/garage|storage|plant|workshop|store|cellar|basement|shed/.test(name)) return 'slab';
    return null;
  }

  const FLOOR_COLOUR = { paleoak: '#eadcc6', marble: '#eeebe4', tile: '#edeae3', wood: '#efe2cc', slab: '#e9e6df', grass: '#e4e7d5', deck: '#e9d9bf', water: '#dde8e8' };
  const hashed = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

  function drawFloor(ctx, view, el) {
    const kind = el.floor || floorKind(el.label);
    if (!kind || ctx.beginGroup || DRAFT) return;
    const pts = M.outline(el), box = G.bbox(pts);
    const px = view ? view.scale : 60;
    ctx.save();
    path(ctx, pts, true);
    ctx.clip();
    if (COLOUR) { ctx.fillStyle = FLOOR_COLOUR[kind] || FLOOR_COLOUR.wood; ctx.fillRect(box.minX, box.minY, box.w, box.h); }
    const ink = (a) => (COLOUR ? `rgba(95, 70, 40, ${a})` : `rgba(40, 52, 58, ${a})`);
    const hair = 1 / px;
    ctx.lineWidth = hair;
    const grid = (t, shade) => {
      ctx.strokeStyle = ink(shade);
      ctx.beginPath();
      for (let x = Math.floor(box.minX / t) * t; x <= box.maxX; x += t) { ctx.moveTo(x, box.minY); ctx.lineTo(x, box.maxY); }
      for (let y = Math.floor(box.minY / t) * t; y <= box.maxY; y += t) { ctx.moveTo(box.minX, y); ctx.lineTo(box.maxX, y); }
      ctx.stroke();
    };
    const boards = (plank, run, seam) => {
      ctx.strokeStyle = ink(seam);
      ctx.beginPath();
      let row = 0;
      for (let y = Math.floor(box.minY / plank) * plank; y <= box.maxY; y += plank, row++) {
        ctx.moveTo(box.minX, y); ctx.lineTo(box.maxX, y);
        const shift = hashed(row, 1) * run;
        for (let x = Math.floor(box.minX / run) * run + shift; x <= box.maxX + run; x += run) { ctx.moveTo(x, y); ctx.lineTo(x, y + plank); }
      }
      ctx.stroke();
      // every board a slightly different tone, with a faint grain line down it
      row = 0;
      for (let y = Math.floor(box.minY / plank) * plank; y <= box.maxY; y += plank, row++) {
        const shift = hashed(row, 1) * run;
        for (let x = Math.floor(box.minX / run) * run + shift - run; x <= box.maxX; x += run) {
          const tone = hashed(Math.round(x * 10), row);
          ctx.fillStyle = ink(0.015 + tone * 0.05);
          ctx.fillRect(x, y, run, plank);
          if (plank * px >= 9) {
            ctx.strokeStyle = ink(0.07);
            ctx.beginPath();
            ctx.moveTo(x + run * 0.08, y + plank * (0.3 + tone * 0.4)); ctx.lineTo(x + run * (0.5 + tone * 0.4), y + plank * (0.3 + tone * 0.4));
            ctx.stroke();
          }
        }
      }
    };
    if (kind === 'herringbone' || kind === 'chevron') {
      const wide = 0.09;
      if (wide * px >= 3) { // boards four widths long, laid corner to side and turned to point up the room
        ctx.translate(box.minX, box.minY);
        ctx.rotate(Math.PI / 4);
        ctx.strokeStyle = ink(0.22);
        ctx.beginPath();
        const n = Math.ceil((box.w + box.h) / wide) + 8;
        for (let y = -n; y <= n; y++) for (let x = -8; x <= n; x++) {
          const k = (((x - y) % 8) + 8) % 8;
          if (k === 0) ctx.rect(x * wide, y * wide, wide * 4, wide);
          else if (k === 7) ctx.rect(x * wide, y * wide, wide, wide * 4);
        }
        ctx.stroke();
      }
    } else if (kind === 'limestone') {
      if (0.6 * px >= 6) {
        grid(0.6, 0.18);
        ctx.fillStyle = ink(0.55);
        for (let x = Math.floor(box.minX / 0.6) * 0.6; x <= box.maxX; x += 0.6) for (let y = Math.floor(box.minY / 0.6) * 0.6; y <= box.maxY; y += 0.6) {
          ctx.beginPath(); ctx.moveTo(x - 0.06, y); ctx.lineTo(x, y - 0.06); ctx.lineTo(x + 0.06, y); ctx.lineTo(x, y + 0.06); ctx.fill();
        }
      }
    } else if (kind === 'marble') {
      if (0.8 * px >= 6) {
        grid(0.8, 0.16);
        ctx.strokeStyle = COLOUR ? 'rgba(110, 108, 104, 0.28)' : ink(0.22);
        ctx.beginPath();
        for (let x = Math.floor(box.minX / 0.8) * 0.8; x < box.maxX; x += 0.8) for (let y = Math.floor(box.minY / 0.8) * 0.8; y < box.maxY; y += 0.8) {
          const a = hashed(x, y), b = hashed(y, x);
          ctx.moveTo(x + a * 0.3, y); // one soft vein across each flag
          ctx.bezierCurveTo(x + 0.2 + b * 0.3, y + 0.25, x + 0.3 + a * 0.2, y + 0.5, x + 0.5 + b * 0.3, y + 0.8);
        }
        ctx.stroke();
      }
    } else if (kind === 'tile') {
      const t = 0.3;
      if (t * px >= 6) {
        for (let i = 0, x = Math.floor(box.minX / t) * t; x <= box.maxX; x += t, i++) {
          for (let j = 0, y = Math.floor(box.minY / t) * t; y <= box.maxY; y += t, j++) {
            if ((Math.round(x / t) + Math.round(y / t)) % 2) { ctx.fillStyle = ink(0.035); ctx.fillRect(x, y, t, t); }
          }
        }
        grid(t, 0.2);
      }
    } else if (kind === 'wood' || kind === 'paleoak') {
      if (0.18 * px >= 5) boards(0.18, 1.2, 0.2);
    } else if (kind === 'deck') {
      if (0.14 * px >= 5) boards(0.14, 2.4, 0.26);
    } else if (kind === 'slab') {
      if (1.2 * px >= 10) grid(1.2, 0.18);
      if (px >= 20) { // concrete speckle
        ctx.fillStyle = ink(0.2);
        for (let i = 0; i < Math.min(900, box.w * box.h * 14); i++) {
          const x = box.minX + hashed(i, 3) * box.w, y = box.minY + hashed(i, 9) * box.h;
          ctx.fillRect(x, y, hair * 1.5, hair * 1.5);
        }
      }
    } else if (kind === 'grass') {
      if (px >= 12) {
        ctx.strokeStyle = COLOUR ? 'rgba(60, 120, 50, 0.4)' : ink(0.3);
        ctx.beginPath();
        const n = Math.min(1400, box.w * box.h * 9);
        for (let i = 0; i < n; i++) {
          const x = box.minX + hashed(i, 5) * box.w, y = box.minY + hashed(i, 7) * box.h;
          ctx.moveTo(x - 0.04, y); ctx.lineTo(x, y - 0.08); ctx.lineTo(x + 0.04, y);
        }
        ctx.stroke();
      }
    } else if (kind === 'water') {
      ctx.strokeStyle = COLOUR ? 'rgba(40, 110, 160, 0.35)' : ink(0.25);
      ctx.beginPath();
      for (let y = Math.floor(box.minY / 0.5) * 0.5; y <= box.maxY; y += 0.5) {
        for (let x = box.minX - 0.5; x <= box.maxX; x += 0.8) {
          const dx = hashed(Math.round(x * 5), Math.round(y * 5)) * 0.4;
          ctx.moveTo(x + dx, y); ctx.bezierCurveTo(x + dx + 0.1, y - 0.09, x + dx + 0.2, y + 0.09, x + dx + 0.3, y);
        }
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  const HUNG = ['wallcab', 'cabinet', 'bookshelf', 'closetshelf', 'pantry', 'dresser', 'sideboard', 'basecab', 'hood'];

  /* Symbols are drawn in the box's own axes, centred on 0,0. */
  function drawSymbol(ctx, el, line) {
    const w = el.w, h = el.h, x = -w / 2, y = -h / 2;
    ctx.save();
    ctx.translate(el.c.x, el.c.y);
    ctx.rotate(el.angle);
    if (el.flip) ctx.scale(-1, 1);
    ctx.lineWidth = line * 1.5;
    ctx.fillStyle = !DRAFT && /^#[0-9a-f]{6}$/i.test(el.fill) ? el.fill : tint(el);
    if (el.lift >= 1.2 && HUNG.includes(el.style)) { // overhead cupboards are dashed, as on a drawing
      ctx.setLineDash([line * 5, line * 4]);
      ctx.fillStyle = 'rgba(0, 0, 0, 0)';
    }

    // surfaces get their material's texture, laid over every shape filled in the base colour
    const material = !DRAFT && !ctx.beginGroup && !(el.lift >= 1.2 && HUNG.includes(el.style)) && root.Texture ? root.Texture.materialOf(el) : null;
    const plain = ctx.fillStyle;
    const plainFill = ctx.fill;
    // in colour, standing furniture casts a faint shadow from its outline
    let shadowed = !(COLOUR && !ctx.beginGroup && !(el.lift > 0) && !M.isGround(el) && el.type !== 'column');
    const leafy = COLOUR && !ctx.beginGroup && tint(el) === '#e3e6d6'; // in colour, foliage is green not black
    if (material || !shadowed || leafy) {
      ctx.fill = function (...args) {
        if (leafy && ctx.fillStyle === '#1c2326') {
          ctx.fillStyle = '#3f7a3a'; plainFill.apply(ctx, args); ctx.fillStyle = '#1c2326';
          return;
        }
        if (!shadowed && ctx.fillStyle === plain) {
          shadowed = true;
          ctx.save();
          ctx.shadowColor = 'rgba(28, 35, 38, 0.28)';
          ctx.shadowBlur = 7; ctx.shadowOffsetX = 1; ctx.shadowOffsetY = 3;
          plainFill.apply(ctx, args);
          ctx.restore();
        }
        plainFill.apply(ctx, args);
        if (!material || ctx.fillStyle !== plain) return;
        const pat = root.Texture.pattern(ctx, material, COLOUR, h > w * 1.4 && material === 'wood');
        if (!pat) return;
        ctx.fillStyle = pat;
        plainFill.apply(ctx, args);
        ctx.fillStyle = plain;
      };
    }
    const done = () => { delete ctx.fill; };
    const on = (id) => !(el.parts && el.parts[id] && el.parts[id].off);
    // the cabinets under a straight counter, side by side along its long edge
    const runCells = (long, deep, turned) => {
      const n = root.Parts.runUnits(el), cw = long / n;
      if (n < 2 && on('u1') && !on('top')) { ctx.save(); if (turned) ctx.rotate(Math.PI / 2); rect(-long / 2, -deep / 2, long, deep); ctx.restore(); return; }
      ctx.save(); if (turned) ctx.rotate(Math.PI / 2);
      for (let i = 0; i < n; i++) {
        const cell = () => rect(-long / 2 + i * cw, -deep / 2, cw, deep);
        if (on(`u${i + 1}`)) { if (n > 1 || !on('top')) cell(); } else if (on('top')) ghost(cell);
      }
      ctx.restore();
    };
    const ghost = (draw) => { ctx.save(); ctx.setLineDash([line * 4, line * 3]); draw(); ctx.restore(); }; // where a piece was taken away

    // a downloaded model that we draw ourselves is shown on the plan as our drawing, as it is in 3D
    const imported = el.style === 'model' && !(root.Redrawn && root.Redrawn.own(el));
    // in colour, furniture is drawn as a lit, textured picture of the real piece seen from above
    if (COLOUR && overheadOf && !ctx.beginGroup && !imported && el.type !== 'column' && !(el.lift >= 1.2 && HUNG.includes(el.style)) && !M.isGround(el)) {
      const picture = overheadOf(el);
      if (picture) {
        ctx.save();
        ctx.shadowColor = 'rgba(28, 35, 38, 0.32)'; ctx.shadowBlur = 8; ctx.shadowOffsetX = 1; ctx.shadowOffsetY = 3;
        ctx.drawImage(picture, x, y, w, h);
        ctx.restore();
        ctx.fillStyle = 'rgba(0, 0, 0, 0)'; // the drawn outline and detail lines stay on top, softly, so arms and cushions still read
        ctx.globalAlpha = 0.5;
      }
    }

    if (imported) { // an imported model, seen from above
      const model = root.Models && root.Models.get(el.model);
      const picture = model && !ctx.beginGroup ? root.Models.topView(root.Models.dressed ? root.Models.dressed(model, el.parts) : model, COLOUR) : null;
      if (picture) ctx.drawImage(picture, x, y, w, h);
      else { ctx.fillStyle = 'rgba(0, 0, 0, 0)'; ctx.setLineDash(model ? [] : [line * 5, line * 4]); }
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.stroke();
      if (!model) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke(); }
      done();
      ctx.restore();
      return;
    }

    const rect = (rx, ry, rw, rh, radius = 0) => {
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, rh, Math.min(radius, rw / 2, rh / 2));
      ctx.fill(); ctx.stroke();
    };
    const oval = (cx, cy, rx, ry) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    };

    const stroke = (...pts) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.stroke();
    };
    const shape = (...pts) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
      ctx.closePath(); ctx.fill(); ctx.stroke();
    };
    const chair = (cx, cy, size, turned) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(turned);
      rect(-size * 0.46, -size / 2, size * 0.92, size * 0.84, size * 0.24);
      rect(-size / 2, size * 0.24, size, size * 0.26, size * 0.13); // the back, away from the table
      ctx.restore();
    };

    // lettering inside a symbol, such as DW for a dishwasher
    const mark = (value, size) => {
      ctx.save();
      ctx.scale((el.flip ? -size : size) / 100, size / 100); // lettering is never mirrored
      ctx.fillStyle = INK;
      ctx.font = '600 100px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(value, 0, 0);
      ctx.restore();
    };

    if (Array.isArray(el.lines)) { // lines the user has changed, as fractions of the box
      const paper = ctx.fillStyle;
      for (const part of el.lines) {
        if (part.text !== undefined) {
          ctx.save();
          ctx.translate(part.x * w, part.y * h);
          mark(part.text, part.size * Math.min(w, h));
          ctx.restore();
          continue;
        }
        ctx.beginPath();
        for (const [k, ...v] of part.d) {
          const at = v.map((n, i) => n * (i % 2 ? h : w));
          if (k === 'M') ctx.moveTo(...at);
          else if (k === 'L') ctx.lineTo(...at);
          else if (k === 'C') ctx.bezierCurveTo(...at);
          else ctx.closePath();
        }
        if (part.fill) { ctx.fillStyle = part.fill === 'ink' ? INK : paper; ctx.fill(); }
        if (part.pen) {
          ctx.lineWidth = line * 1.5 * part.pen;
          ctx.setLineDash(part.dash ? [line * 5, line * 4] : []);
          ctx.stroke();
        }
      }
      done(); ctx.restore();
      return;
    }

    if (root.Stairs.is(el)) {
      root.Stairs.draw(el, { ctx, line, shape, stroke, oval, mark });
      done(); ctx.restore();
      return;
    }
    if (el.type === 'furniture') {
      root.Fittings.draw(el.style, { ctx, line, x, y, w, h, s: Math.min(w, h), rect, oval, stroke, shape, chair, mark, el, colour: COLOUR, on: (id) => !(el.parts && el.parts[id] && el.parts[id].off) });
      done(); ctx.restore();
      return;
    }
    // beds, seating, fixtures and the like, drawn like furniture
    const own = `${el.type}:${el.style || ''}`;
    const drawn = root.Fittings.has(own) ? own : root.Fittings.has(`${el.type}:`) ? `${el.type}:` : null;
    if (drawn) {
      // some are drawn lying along x and some standing, whichever way round their box is
      const across = (['bath', 'sofa', 'wardrobe'].includes(el.type) && h > w) || (['toilet', 'bed'].includes(el.type) && w > h);
      const W = across ? h : w, H = across ? w : h;
      if (across) ctx.rotate(Math.PI / 2);
      root.Fittings.draw(drawn, { ctx, line, x: -W / 2, y: -H / 2, w: W, h: H, s: Math.min(W, H), rect, oval, stroke, shape, chair, mark, el, on });
      done(); ctx.restore();
      return;
    }
    if (styledSymbol()) { done(); ctx.restore(); return; }

    // Variants that differ too much from the basic symbol to share it.
    function styledSymbol() {
      const kind = `${el.type}:${el.style || ''}`, pulled = el.open > 0 ? Math.min(100, el.open) / 100 : 0;
      if (kind === 'counter:l') {
        const d = Math.min(0.6, w * 0.5, h * 0.5);
        const arms = [['run', x, y, w, d], ['return', x + w - d, y + d, d, h - d]];
        if (on('top')) {
          shape([x, y], [x + w, y], [x + w, y + h], [x + w - d, y + h], [x + w - d, y + d], [x, y + d]);
          stroke([x, y + d * 0.15], [x + w - d * 0.15, y + d * 0.15], [x + w - d * 0.15, y + h]);
          for (const [id, ax, ay, aw, ah] of arms) if (!on(id)) ghost(() => rect(ax, ay, aw, ah));
        } else for (const [id, ax, ay, aw, ah] of arms) if (on(id)) rect(ax, ay, aw, ah);
      } else if (kind === 'counter:island') {
        if (on('top')) { rect(x, y, w, h, 0.05); rect(x + 0.08, y + 0.08, w - 0.16, h - 0.16, 0.03); }
        runCells(w >= h ? w : h, w >= h ? h : w, w < h);
      } else if (kind === 'table:chairs' && el.look && typeof window !== 'undefined' && window.Replica && window.Replica.LOOKS[el.look]) {
        const R = window.Replica, look = R.LOOKS[el.look], size = { ...el, w, h }, top = R.topOf(size), k = R.scale(size);
        for (const p of R.places(size)) chair(p.x, p.y, look.chair[0] * k, p.turn + Math.PI);
        if (look.round) oval(0, 0, top.w / 2, top.d / 2); else rect(-top.w / 2, -top.d / 2, top.w, top.d, 0.06);
      } else if (kind === 'table:chairs' && el.round) {
        const s = el.chairW > 0 ? el.chairW : Math.min(w, h) * 0.24, reach = Math.min(w, h) / 2 - s / 2;
        const count = el.seating && Number.isInteger(el.seating.n) ? el.seating.n : 4, places = M.roundSeats(el, el.noChairs ? 0 : count);
        const near = Math.max(w * 0.3 + 0.07 - s / 2, count > 1 ? (count * s) / places.spread : 0), r = near + Math.max(0, reach - near) * pulled;
        for (const a of places.angles) chair(Math.sin(a) * r, -Math.cos(a) * r, s, a + Math.PI);
        oval(0, 0, w * 0.3, h * 0.3);
      } else if (kind === 'table:chairs') {
        const s = el.chairW > 0 ? el.chairW : Math.min(0.45, h * 0.28, w * 0.22);
        const { count } = M.tableSeats(el), along = (len, n, i) => -len / 2 + s + ((len - 2 * s) / n) * (i + 0.5);
        const tuck = Math.max(0, s * 0.85 - 0.07) * (1 - pulled), end = Math.min(tuck, Math.max(0, (w - s * 1.7) / 2 - 0.05));
        if (!el.noChairs) {
          for (let i = 0; i < count.top; i++) chair(along(w, count.top, i), y + s / 2 + tuck, s, Math.PI);
          for (let i = 0; i < count.bottom; i++) chair(along(w, count.bottom, i), y + h - s / 2 - tuck, s, 0);
          for (let i = 0; i < count.left; i++) chair(x + s / 2 + end, along(h, count.left, i), s, Math.PI / 2);
          for (let i = 0; i < count.right; i++) chair(x + w - s / 2 - end, along(h, count.right, i), s, -Math.PI / 2);
        }
        rect(x + s * 0.85, y + s * 0.85, w - s * 1.7, h - s * 1.7, 0.04);
      } else return false;
      return true;
    }

    // Long-axis symbols: draw as if the long side is horizontal.
    const turn = el.type === 'counter' && h > w;
    let W = w, H = h;
    if (turn) { ctx.rotate(Math.PI / 2); W = h; H = w; }
    const X = -W / 2, Y = -H / 2;

    switch (el.type) {
      case 'column':
        ctx.fillStyle = INK;
        if (el.round) oval(0, 0, w / 2, h / 2); else rect(x, y, w, h);
        break;
      case 'table':
        if (el.round) { oval(0, 0, w / 2, h / 2); oval(0, 0, w / 2 - Math.min(0.06, w / 8), h / 2 - Math.min(0.06, h / 8)); }
        else {
          const i = Math.min(0.08, w / 8, h / 8);
          rect(x, y, w, h, 0.04); rect(x + i, y + i, w - 2 * i, h - 2 * i, 0.02);
        }
        break;
      case 'counter':
        if (on('top')) {
          rect(X, Y, W, H);
          ctx.beginPath(); ctx.moveTo(X, Y + H * 0.85); ctx.lineTo(X + W, Y + H * 0.85); ctx.stroke();
        }
        runCells(W, H, false);
        break;
      case 'lift':
        rect(x, y, w, h);
        rect(x + w * 0.1, y + h * 0.1, w * 0.8, h * 0.8);
        ctx.beginPath(); ctx.moveTo(x + w * 0.1, y + h * 0.1); ctx.lineTo(x + w * 0.9, y + h * 0.9);
        ctx.moveTo(x + w * 0.9, y + h * 0.1); ctx.lineTo(x + w * 0.1, y + h * 0.9); ctx.stroke();
        break;
      default:
        rect(x, y, w, h);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.stroke();
    }
    done();
    ctx.restore();
  }

  /* What the window editor adds on the plan: a mullion where panes meet, and an extra pane line for double and triple glazing. */
  function windowExtras(ctx, el, line, wall) {
    if (el.type !== 'window' || (!(el.panes > 1) && !['double', 'triple'].includes(el.glaze))) return;
    const u = G.unit(G.sub(el.b, el.a)), n = { x: -u.y, y: u.x }, width = G.dist(el.a, el.b);
    const at = (t, k = 0) => G.add(G.add(el.a, G.mul(u, width * t)), G.mul(n, k));
    ctx.save();
    ctx.strokeStyle = INK; ctx.lineWidth = line * 1.2; ctx.lineCap = 'butt'; ctx.setLineDash([]);
    const draw = (pts) => { path(ctx, pts); ctx.stroke(); };
    const panes = Math.min(6, Math.max(1, Math.round(el.panes) || 1));
    for (let i = 1; i < panes; i++) draw([at(i / panes, -wall / 2), at(i / panes, wall / 2)]);
    const lines = el.glaze === 'triple' ? [-wall / 6, 0, wall / 6] : el.glaze === 'double' ? [-wall / 6, wall / 6] : [];
    for (const k of lines) draw([at(0.04, k), at(0.96, k)]);
    ctx.restore();
  }

  function drawOpening(ctx, el, line, WALL) {
    let d = G.sub(el.b, el.a), width = G.len(d);
    const u = G.unit(d), n = { x: -u.y, y: u.x };
    // clear the wall underneath
    ctx.lineCap = 'butt';
    ctx.strokeStyle = PAPER;
    ctx.lineWidth = WALL + line * 2;
    path(ctx, [el.a, el.b]); ctx.stroke();

    if (COLOUR && ['window'].includes(el.type) && !ctx.beginGroup) { // glass
      ctx.fillStyle = 'rgba(150, 200, 225, 0.55)';
      ctx.beginPath();
      [G.add(el.a, G.mul(n, WALL / 2)), G.add(el.b, G.mul(n, WALL / 2)), G.sub(el.b, G.mul(n, WALL / 2)), G.sub(el.a, G.mul(n, WALL / 2))]
        .forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = line * 1.5;
    const jamb = (p) => path(ctx, [G.add(p, G.mul(n, WALL / 2)), G.sub(p, G.mul(n, WALL / 2))]);
    jamb(el.a); ctx.stroke(); jamb(el.b); ctx.stroke();
    if (root.Model.sizedDoor(el)) { // the jambs, then the door itself hung between them
      el = root.Model.doorLeaf(el);
      d = G.sub(el.b, el.a); width = G.len(d);
      jamb(el.a); ctx.stroke(); jamb(el.b); ctx.stroke();
    }

    if (el.type === 'opening' && el.style !== 'arched') return;
    const side = el.side || 1, out = G.mul(n, side);
    const at = (t, k = 0) => G.add(G.add(el.a, G.mul(u, width * t)), G.mul(out, k));
    const trace = (pts, weight = 1.5) => { ctx.lineWidth = line * weight; path(ctx, pts); ctx.stroke(); };
    const swing = (hinge, radius, from, turn, angle = Math.PI / 2) => {
      if (angle < 0.01) return;
      ctx.lineWidth = line;
      ctx.beginPath();
      ctx.arc(hinge.x, hinge.y, radius, from, from + angle * turn, turn < 0);
      ctx.stroke();
    };
    // a door leaf has thickness and a hinge pin; a thin sill line marks the floor across the opening
    const door = (hinge, tip) => {
      const run = G.unit(G.sub(tip, hinge)), side2 = { x: -run.y * 0.022, y: run.x * 0.022 };
      ctx.fillStyle = PAPER;
      ctx.lineWidth = line * 1.2;
      ctx.beginPath();
      [G.add(hinge, side2), G.add(tip, side2), G.sub(tip, side2), G.sub(hinge, side2)].forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(hinge.x, hinge.y, 0.025, 0, Math.PI * 2); ctx.fill();
    };
    const threshold = () => { ctx.lineWidth = line * 0.8; path(ctx, [el.a, el.b]); ctx.stroke(); };
    const heading = Math.atan2(u.y, u.x);
    const open = root.Model.doorOpen(el);
    const turned = (open * Math.PI) / 180, share = open / 100;
    // a leaf hinged at `hinge`, closed along the wall (`along` is 1 or -1), swung toward `facing`
    const leaf = (hinge, radius, along, facing = side) =>
      G.add(hinge, G.add(G.mul(u, along * radius * Math.cos(turned)), G.mul(n, facing * radius * Math.sin(turned))));

    if (el.type === 'opening') { // an arch overhead is dashed
      ctx.setLineDash([line * 5, line * 4]);
      for (const k of [-WALL / 2, WALL / 2]) trace([at(0, k), at(1, k)], 1);
      ctx.setLineDash([]);
      return;
    }
    if (el.style === 'french') {
      for (const [hinge, along, from, turn] of [[el.a, 1, heading, side], [el.b, -1, heading + Math.PI, -side]]) {
        const tip = leaf(hinge, width / 2, along);
        trace([hinge, tip], 3);
        // the pane, set just inside the leaf
        const run = G.sub(tip, hinge), off = G.mul(G.unit({ x: -run.y, y: run.x }), width * 0.04 * turn);
        trace([0.16, 0.84].map((t) => G.add(G.add(hinge, G.mul(run, t)), off)), 1);
        swing(hinge, width / 2, from, turn, turned);
      }
      return;
    }
    if (el.style === 'accordion') {
      const long = 1 - share * 0.8; // folded back toward the first side
      trace(Array.from({ length: 9 }, (_, i) => at((i / 8) * long, i % 2 ? Math.min(0.2, width / 8) * (1 + share) : 0)), 2);
      return;
    }
    if (el.style === 'barn') { // hung outside the wall on a track, shown part open
      trace([at(share, WALL / 2 + 0.05), at(1 + share, WALL / 2 + 0.05)], 4);
      trace([at(0, WALL / 2 + 0.12), at(2, WALL / 2 + 0.12)], 1);
      return;
    }
    if (el.style === 'pivot') {
      const hinge = at(0.25);
      trace([leaf(hinge, width * 0.25, -1, -side), leaf(hinge, width * 0.75, 1)], 3);
      swing(hinge, width * 0.75, heading, side, turned);
      swing(hinge, width * 0.25, heading + Math.PI, side, turned);
      return;
    }
    if (el.style === 'swing') { // opens both ways
      trace([el.a, leaf(el.a, width, 1)], 2.5); swing(el.a, width, heading, side, turned);
      ctx.setLineDash([line * 5, line * 4]);
      trace([el.a, leaf(el.a, width, 1, -side)], 1.5); swing(el.a, width, heading, -side, turned);
      ctx.setLineDash([]);
      return;
    }
    if (el.style === 'garage') { // the door and, dashed, where it goes when up
      trace([at(0, 0), at(1, 0)], 4);
      ctx.setLineDash([line * 6, line * 5]);
      const deep = 2.1;
      trace([at(0), at(0, deep), at(1, deep), at(1)], 1);
      trace([at(0, deep / 2), at(1, deep / 2)], 1);
      ctx.setLineDash([]);
      return;
    }
    if (el.style === 'triple') {
      [[0, -WALL / 4], [0.32, 0], [0.64, WALL / 4]].forEach(([from, k]) => trace([at(from * (1 - share), k), at(from * (1 - share) + 0.36, k)], 2.5));
      return;
    }
    if (el.type === 'window' && ['hung', 'awning', 'high', 'louvre', 'block', 'bow'].includes(el.style)) {
      if (el.style === 'bow') {
        const depth = Math.min(0.5, width * 0.22) * -(el.side || -1);
        for (const [inset, deep] of [[0, depth], [0.04, depth - 0.09 * Math.sign(depth)]]) {
          trace(Array.from({ length: 6 }, (_, i) => at(inset + ((1 - 2 * inset) * i) / 5, deep * Math.sin((Math.PI * i) / 5))));
        }
        return;
      }
      if (el.style === 'high') ctx.setLineDash([line * 5, line * 4]);
      for (const k of [-WALL / 2, WALL / 2]) trace([at(0, k), at(1, k)]);
      if (el.style === 'high') { trace([el.a, el.b], 1); ctx.setLineDash([]); }
      if (el.style === 'hung') for (const k of [-WALL / 6, WALL / 6]) trace([at(0, k), at(1, k)]);
      if (el.style === 'awning') {
        trace([el.a, el.b], 1);
        ctx.setLineDash([line * 5, line * 4]);
        trace([el.a, at(0.5, Math.min(0.4, width * 0.4) * -(el.side || -1)), el.b], 1);
        ctx.setLineDash([]);
      }
      if (el.style === 'louvre') for (let i = 1; i < 6; i++) trace([at(i / 6 - 0.04, -WALL / 2), at(i / 6 + 0.04, WALL / 2)], 1);
      if (el.style === 'block') for (let i = 1; i < 5; i++) trace([at(i / 5, -WALL / 2), at(i / 5, WALL / 2)]);
      return;
    }
    if (el.style === 'double') {
      door(el.a, leaf(el.a, width / 2, 1)); swing(el.a, width / 2, heading, side, turned);
      door(el.b, leaf(el.b, width / 2, -1)); swing(el.b, width / 2, heading + Math.PI, -side, turned);
      threshold();
      return;
    }
    if (el.style === 'pocket') {
      trace([at(Math.min(share, 0.95)), at(1)], 3);
      ctx.setLineDash([line * 5, line * 4]);
      const into = Math.max(1.55, 1 + share);
      trace([at(1, WALL / 3), at(into, WALL / 3)]); trace([at(1, -WALL / 3), at(into, -WALL / 3)]);
      ctx.setLineDash([]);
      return;
    }
    if (el.style === 'bifold') {
      const fold = share * 1.45, reach = 0.25 * Math.cos(fold), deep = width * 0.25 * Math.sin(fold);
      trace([el.a, at(reach, deep), at(2 * reach)], 2.5);
      trace([el.b, at(1 - reach, deep), at(1 - 2 * reach)], 2.5);
      return;
    }
    if (el.style === 'revolving') {
      const c = at(0.5);
      ctx.lineWidth = line * 1.5;
      ctx.beginPath(); ctx.arc(c.x, c.y, width / 2, 0, Math.PI * 2); ctx.stroke();
      for (const turn of [Math.PI / 4, -Math.PI / 4]) {
        const arm = G.mul(G.rotate(u, turn), width / 2);
        trace([G.sub(c, arm), G.add(c, arm)], 2);
      }
      return;
    }
    if (el.type === 'window' && el.style === 'casement') {
      for (const k of [-WALL / 2, WALL / 2]) trace([at(0, k), at(1, k)]);
      trace([at(0.5, -WALL / 2), at(0.5, WALL / 2)]);
      trace([el.a, at(0.35, width * 0.35)]); swing(el.a, width * 0.495, heading, side * 0.5);
      trace([el.b, at(0.65, width * 0.35)]); swing(el.b, width * 0.495, heading + Math.PI, -side * 0.5);
      return;
    }
    if (el.type === 'window' && el.style === 'sliding') {
      for (const k of [-WALL / 2, WALL / 2]) trace([at(0, k), at(1, k)]);
      trace([at(0, -WALL / 6), at(0.55, -WALL / 6)], 2.5); trace([at(0.45, WALL / 6), at(1, WALL / 6)], 2.5);
      return;
    }
    if (el.type === 'window' && el.style === 'picture') {
      for (const k of [-WALL / 2, WALL / 2]) trace([at(0, k), at(1, k)], 2.5);
      trace([el.a, el.b], 1);
      return;
    }
    if (el.type === 'window' && el.style === 'bay') {
      const depth = Math.min(0.55, width * 0.3) * -(el.side || -1);
      for (const [inset, deep] of [[0, depth], [0.04, depth - 0.1 * Math.sign(depth)]]) {
        trace([at(inset), at(0.22 + inset / 2, deep), at(0.78 - inset / 2, deep), at(1 - inset)]);
      }
      return;
    }
    if (el.type === 'sliding') {
      // two panels that overlap in the middle (three are drawn above)
      const slid = 0.45 * (1 - share);
      for (const [from, to, k] of [[0, 0.55, -WALL / 6], [slid, slid + 0.55, WALL / 6]]) {
        path(ctx, [from, to].map((t) => G.add(G.add(el.a, G.mul(d, t)), G.mul(n, k))));
        ctx.lineWidth = line * 2.5; ctx.stroke();
      }
      return;
    }
    if (el.type === 'window') {
      for (const k of [-WALL / 2, 0, WALL / 2]) {
        path(ctx, [G.add(el.a, G.mul(n, k)), G.add(el.b, G.mul(n, k))]); ctx.stroke();
      }
      return;
    }
    if (el.sidelights > 0 && width > 1.1) { // fixed glass either side of the leaf, as in 3D
      const each = Math.min(0.36, (width - 0.8) / el.sidelights), left = el.sidelights > 1 ? each : 0, inner = width - left - each;
      for (const [x0, x1] of [...(left ? [[0, left]] : []), [width - each, width]]) for (const k of [-WALL / 4, 0, WALL / 4]) trace([at(x0 / width, k), at(x1 / width, k)], 1);
      const hinge = at(left / width);
      door(hinge, leaf(hinge, inner, 1));
      swing(hinge, inner, heading, side, turned);
      threshold();
      return;
    }
    door(el.a, leaf(el.a, width, 1));
    swing(el.a, width, heading, side, turned);
    threshold();
  }

  function strokeElement(ctx, el, color, width) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const pts = M.outline(el);
    if (el.type === 'text') {
      ctx.strokeRect(el.p.x - width * 10, el.p.y - width * 4, width * 20, width * 8);
    } else {
      path(ctx, pts, el.type === 'room' || el.type === 'image' || M.BOXED.includes(el.type));
      ctx.stroke();
    }
    ctx.restore();
  }

  /* Text is drawn in screen pixels so it stays readable at any zoom. */
  function text(ctx, view, p, value, { size = 13, color = INK, weight = 400, angle = 0, halo = true } = {}) {
    if (view.collect) { view.collect(p, value); return; }
    ctx.save();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.translate(p.x * view.scale + view.x, p.y * view.scale + view.y);
    ctx.rotate(angle);
    ctx.font = `${weight} ${size}px ${DRAFT ? DRAFT_FONT : FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (halo) {
      ctx.strokeStyle = DRAFT ? '#ffffff' : 'rgba(251, 251, 248, 0.92)';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.strokeText(value, 0, 0);
    }
    ctx.fillStyle = color;
    ctx.fillText(value, 0, 0);
    ctx.restore();
  }

  function drawDimension(ctx, view, a, b, units, away, precision, gap = WALL / 2 + 11 / view.scale, length = null, along = 0.5) {
    const d = G.sub(b, a), l = length === null ? G.len(d) : length;
    const label = formatLength(l, units, precision);
    if (l * view.scale < label.length * 6.4 + 12) return; // only when the figure fits along the wall
    let n = G.unit({ x: -d.y, y: d.x });
    if (away && G.dot(n, G.sub(G.mid(a, b), away)) < 0) n = G.mul(n, -1);
    let angle = Math.atan2(d.y, d.x);
    if (angle > Math.PI / 2 || angle <= -Math.PI / 2) angle += Math.PI;
    if (DRAFT && !view.collect) {
      const px = 1 / view.scale, out = gap + 3 * px, p0 = G.add(a, G.mul(n, out)), p1 = G.add(b, G.mul(n, out));
      const slash = G.mul(G.rotate(G.unit(d), -Math.PI / 4), 5 * px);
      ctx.save();
      ctx.setLineDash([]); ctx.lineCap = 'butt'; ctx.strokeStyle = INK; ctx.lineWidth = 0.7 * px;
      for (const [from, to] of [[a, p0], [b, p1]]) { path(ctx, [G.add(from, G.mul(n, Math.min(out, WALL / 2 + 3 * px))), G.add(to, G.mul(n, 4 * px))]); ctx.stroke(); }
      path(ctx, [p0, p1]); ctx.stroke();
      ctx.lineWidth = 1.6 * px;
      for (const end of [p0, p1]) { path(ctx, [G.sub(end, slash), G.add(end, slash)]); ctx.stroke(); }
      ctx.restore();
      text(ctx, view, G.add(G.add(a, G.mul(d, along)), G.mul(n, out)), label, { size: 11, color: INK, angle });
      return;
    }
    const p = G.add(G.add(a, G.mul(d, along)), G.mul(n, gap));
    text(ctx, view, p, label, { size: 11, color: MUTED, angle });
  }

  /* Each wall of a room: along its inside face, its outside face and its middle, as chosen. */
  /* How the plan marks a wall that is not solid plaster: a = one face [start, end], b = the other. */
  function drawBuild(ctx, a, b, build, line) {
    const mix = (p, q, k) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });
    const long = Math.hypot(a[1].x - a[0].x, a[1].y - a[0].y);
    const fill = { glass: '#d3e9f1', half: '#d8d5ce', halfglass: '#bcd9e4', halfslats: '#e2cba6', slatwall: '#e2cba6', slatscreen: '#ffffff', fluted: '#ffffff', marble: '#eeeae3' }[build];
    if (build === 'open' && long >= 0.02) { // where a wall was taken away: a faint line to tap, to put it back
      ctx.save();
      ctx.setLineDash([line * 5, line * 5]); ctx.lineWidth = line; ctx.strokeStyle = 'rgba(29, 35, 38, 0.35)';
      path(ctx, [mix(a[0], b[0], 0.5), mix(a[1], b[1], 0.5)]); ctx.stroke();
      ctx.restore();
    }
    if (!fill || long < 0.02) return;
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';
    path(ctx, [a[0], a[1], b[1], b[0]], true);
    ctx.fillStyle = DRAFT ? '#ffffff' : fill;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = line;
    ctx.stroke();
    const at = (s, k) => mix(mix(a[0], a[1], s), mix(b[0], b[1], s), k);
    const across = (every, from, to) => {
      const n = Math.max(1, Math.round(long / every));
      for (let i = 0; i < n; i++) path(ctx, [at((i + 0.5) / n, from), at((i + 0.5) / n, to)]), ctx.stroke();
    };
    if (build === 'glass' || build === 'halfglass') { path(ctx, [at(0, 0.5), at(1, 0.5)]); ctx.stroke(); across(0.9, 0, 1); }
    else if (build === 'slatscreen' || build === 'halfslats') across(0.1, 0, 1);
    else if (build === 'slatwall') across(0.075, 0, 0.55);
    else if (build === 'fluted' || build === 'marble') {
      const n = Math.max(1, Math.round(long / 0.11));
      for (let i = 0; i < n; i++) {
        const c = at((i + 0.5) / n, 0.42);
        path(ctx, [at(i / n, 0), mix(at(i / n, 0), c, 0.8), c, mix(at((i + 1) / n, 0), c, 0.8), at((i + 1) / n, 0)]);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawRoomSizes(ctx, view, state, room, rooms, all) {
    const walls = new Set(state.elements.filter((e) => e.type === 'wall').map((e) => e.id));
    const blockers = all.filter((body) => body.layer === room.layer && walls.has(body.id));
    const show = state.show || {}, gap = 10 / view.scale;
    const around = M.ring(room);
    const f = Walls.faces(around, state.wallThickness);
    const total = (segments) => segments.reduce((sum, [a, b]) => sum + G.dist(a, b), 0);
    room.pts.forEach((corner, edge) => {
      // a curved wall is many short pieces; it is labelled once, with its length along the curve
      const pieces = around.map((p, i) => i).filter((i) => around[i].edge === edge);
      const at = pieces[pieces.length >> 1];
      const curved = pieces.length > 1;
      if (show.centre) {
        const line = M.wallLine(room, edge);
        const [a, b] = [around[at], around[(at + 1) % around.length]];
        // it steps further out when the outside size is already there
        drawDimension(ctx, view, a, b, state.units, G.centroid(around), state.precision,
          (corner.t || state.wallThickness || WALL) / 2 + (show.outside ? 25 : 11) / view.scale,
          curved ? total(line.slice(1).map((q, i) => [line[i], q])) : null);
      }
      for (const [side, segments, sign] of [['inside', f.inner, 1], ['outside', f.outer, -1]]) {
        if (!show[side]) continue;
        const [a, b] = segments[at];
        const away = G.mul(f.walls[at].inward, sign), p = G.add(G.mid(a, b), G.mul(away, gap));
        // against another room this face is that room's inside, which that room already says
        if (side === 'outside' && rooms.some((r) => r !== room && G.pointInPolygon(p, M.outline(r)))) continue;
        if (curved) {
          drawDimension(ctx, view, a, b, state.units, G.sub(G.mid(a, b), away), state.precision, gap,
            total(pieces.map((i) => segments[i])));
          continue;
        }
        // a wall standing against this face splits its size into the clear stretches either side
        for (const [from, to] of Walls.clearSpans(a, b, away, blockers)) {
          drawDimension(ctx, view, from, to, state.units, G.sub(G.mid(from, to), away), state.precision, gap);
        }
      }
    });
  }

  /* A measurement someone placed: a thin line, a slash at each end, its length. */
  function drawMeasure(ctx, view, state, el) {
    const d = G.sub(el.b, el.a), length = G.len(d);
    if (length * view.scale < 2) return;
    const u = G.unit(d), tick = G.mul(G.rotate(u, Math.PI / 4), 7 / view.scale);
    ctx.save();
    ctx.strokeStyle = DRAFT ? INK : ACCENT;
    ctx.lineWidth = 1.4 / view.scale;
    ctx.lineCap = 'round';
    path(ctx, [el.a, el.b]); ctx.stroke();
    for (const end of [el.a, el.b]) { path(ctx, [G.add(end, tick), G.sub(end, tick)]); ctx.stroke(); }
    ctx.restore();
    let angle = Math.atan2(d.y, d.x);
    if (angle > Math.PI / 2 || angle <= -Math.PI / 2) angle += Math.PI;
    const above = { x: Math.sin(angle), y: -Math.cos(angle) };
    text(ctx, view, G.add(G.mid(el.a, el.b), G.mul(above, 11 / view.scale)),
      formatLength(length, state.units, state.precision), { size: 13, weight: 600, color: DRAFT ? INK : ACCENT, angle });
  }

  /* An arc in a corner with the angle written beside it. */
  function drawCorner(ctx, view, p, a, b) {
    const u = G.unit(G.sub(a, p)), v = G.unit(G.sub(b, p));
    if (Math.min(G.dist(a, p), G.dist(b, p)) * view.scale < 44) return;
    const angle = Math.acos(Math.max(-1, Math.min(1, G.dot(u, v))));
    // to a tenth, and a right angle is only marked as one when it is one
    const degrees = Math.round((angle * 1800) / Math.PI) / 10;
    if (degrees >= 178 || degrees <= 2) return;
    const reach = 18 / view.scale;
    ctx.save();
    ctx.strokeStyle = ACCENT;
    ctx.lineWidth = 1.2 / view.scale;
    ctx.beginPath();
    if (degrees === 90) { // the draughting mark for a right angle
      const q = G.mul(u, reach * 0.7), s = G.mul(v, reach * 0.7);
      ctx.moveTo(p.x + q.x, p.y + q.y);
      ctx.lineTo(p.x + q.x + s.x, p.y + q.y + s.y);
      ctx.lineTo(p.x + s.x, p.y + s.y);
    } else {
      const from = Math.atan2(u.y, u.x);
      ctx.arc(p.x, p.y, reach, from, Math.atan2(v.y, v.x), G.cross(u, v) < 0);
    }
    ctx.stroke();
    ctx.restore();
    const middle = G.unit(G.add(u, v));
    text(ctx, view, G.add(p, G.mul(middle, 31 / view.scale)), `${degrees}\u00b0`, { size: 11, color: ACCENT });
  }

  function drawAngles(ctx, view, elements, usual) {
    for (const room of elements.filter((e) => e.type === 'room' && !e.zone)) {
      // marked on the inside face, where a thick wall does not cover it
      const around = M.ring(room), inner = Walls.faces(around, usual).inner, n = room.pts.length;
      room.pts.forEach((p, i) => {
        if (p.arc || room.pts[(i + n - 1) % n].arc) return; // no corner angle where a wall curves
        const at = inner[around.findIndex((q) => q.edge === i)][0];
        drawCorner(ctx, view, at, G.add(at, G.sub(room.pts[(i + n - 1) % n], p)), G.add(at, G.sub(room.pts[(i + 1) % n], p)));
      });
    }
    // where exactly two walls meet
    const joints = new Map();
    for (const wall of elements.filter((e) => e.type === 'wall')) {
      for (const [end, other] of [[wall.a, wall.b], [wall.b, wall.a]]) {
        const key = `${Math.round(end.x * 20)},${Math.round(end.y * 20)}`;
        if (!joints.has(key)) joints.set(key, { p: end, others: [] });
        joints.get(key).others.push(other);
      }
    }
    for (const { p, others } of joints.values()) if (others.length === 2) drawCorner(ctx, view, p, others[0], others[1]);
    // a lone slanted wall says how far it leans
    for (const wall of elements.filter((e) => e.type === 'wall')) {
      const lean = Math.abs((Math.atan2(wall.b.y - wall.a.y, wall.b.x - wall.a.x) * 180) / Math.PI) % 90;
      const alone = [wall.a, wall.b].every((p) => joints.get(`${Math.round(p.x * 20)},${Math.round(p.y * 20)}`).others.length === 1);
      if (alone && lean > 0.5 && lean < 89.5) {
        const flat = Math.abs((Math.atan2(Math.abs(wall.b.y - wall.a.y), Math.abs(wall.b.x - wall.a.x)) * 180) / Math.PI);
        text(ctx, view, G.add(G.mid(wall.a, wall.b), { x: 0, y: 16 / view.scale }), `${Math.round(flat)}\u00b0`, { size: 11, color: ACCENT });
      }
    }
  }

  /* ---------- freehand ink and underlay images ---------- */

  const BRUSHES = {
    pen: { alpha: 1 },
    pencil: { alpha: 0.6 },
    marker: { alpha: 1 },
    highlighter: { alpha: 0.35, blend: 'multiply' },
  };

  function drawInk(ctx, el) {
    const brush = BRUSHES[el.brush] || BRUSHES.pen;
    const pts = el.pts;
    ctx.save();
    ctx.globalAlpha *= brush.alpha;
    if (brush.blend) ctx.globalCompositeOperation = brush.blend;
    ctx.strokeStyle = DRAFT ? INK : el.color;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = el.width;
    // curves through the midpoints smooth out hand jitter without moving the line
    const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    const varies = !!el.pressure;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const next = mid(pts[i], pts[i + 1]);
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, next.x, next.y);
      if (varies) {
        ctx.lineWidth = el.width * (0.35 + 1.3 * (pts[i].p ?? 0.5));
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(next.x, next.y);
      }
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
    ctx.restore();
  }

  const pictures = new Map();
  /* Called when a picture finishes decoding, so the page can repaint. */
  let onPicture = () => {};
  const setPictureListener = (fn) => { onPicture = fn; };

  function drawImage(ctx, el, images) {
    const src = images && images[el.src];
    if (!src) return;
    let picture = pictures.get(el.src);
    if (!picture) {
      picture = new Image();
      picture.onload = () => onPicture();
      picture.src = src;
      pictures.set(el.src, picture);
    }
    if (!picture.complete || !picture.naturalWidth) return;
    ctx.save();
    ctx.translate(el.c.x, el.c.y);
    ctx.rotate(el.angle);
    if (el.flip) ctx.scale(-1, 1);
    if (DRAFT) ctx.filter = 'grayscale(1)';
    ctx.drawImage(picture, -el.w / 2, -el.h / 2, el.w, el.h);
    ctx.restore();
  }

  function drawScene(ctx, state, view, width, height, opts = {}) {
    if (root.Floors) root.Stairs.setCeiling(root.Floors.climb(state, 2.4), root.Floors.drop(state, 2.4));
    else root.Stairs.setCeiling(state.wallHeight || 2.4);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.x, view.dpr * view.y);
    if (opts.grid !== false && !DRAFT) drawGrid(ctx, view, width, height, state);
    for (const layer of state.layers) {
      if (!layer.visible) continue;
      ctx.save();
      ctx.globalAlpha = layer.opacity;
      drawElements(ctx, state, view, state.elements.filter((e) => e.layer === layer.id));
      ctx.restore();
    }
    if (opts.under) { // the floor below, faint over this one, to line things up with
      ctx.save();
      // only what runs up through this floor is left: drawn plainly enough to be seen on its own
      const through = (e) => root.Stairs.is(e) || /^(steelcolumn|chimney|lift)$/.test(e.style || '');
      ctx.globalAlpha = opts.under.every(through) ? 0.55 : 0.18;
      // the floor below does not show through floor built over its stairs
      for (const el of state.elements.filter((e) => e.style === 'floorfill' && e.c)) {
        const box = root.Stairs.floorShape(el);
        ctx.beginPath();
        ctx.rect(-view.x / view.scale - 1, -view.y / view.scale - 1, width / view.scale + 2, height / view.scale + 2);
        box.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
        ctx.clip('evenodd');
      }
      drawElements(ctx, { ...state, show: {} }, view, opts.under.map((e) => (e.type === 'room' ? { ...e, label: '', fill: '' } : e)).filter((e) => ['room', 'wall', 'curve', 'door', 'sliding', 'opening', 'window', 'stairs'].includes(e.type) || through(e)));
      ctx.restore();
    }
  }

  /* Cabinets and counters that stand together have no line between them: the strip over the seam is painted with
     what lies just inside the one piece, so fronts and counters run straight across. */
  function unseam(ctx, elements, line) {
    if (!root.Kitchen || !ctx.canvas || ctx.beginGroup || !ctx.getTransform) return;
    for (const { a, p, q } of root.Kitchen.seams(elements)) {
      const piece = elements.find((e) => e.id === a);
      const long = Math.hypot(q.x - p.x, q.y - p.y);
      let nx = -(q.y - p.y) / long, ny = (q.x - p.x) / long; // across the seam, turned to point into the piece
      if ((piece.c.x - p.x) * nx + (piece.c.y - p.y) * ny < 0) { nx = -nx; ny = -ny; }
      const half = line * 2, step = half * 2.2, m = ctx.getTransform();
      ctx.save();
      ctx.beginPath();
      [[p, -half], [q, -half], [q, half], [p, half]].forEach(([at, off], i) => ctx[i ? 'lineTo' : 'moveTo'](at.x + nx * off, at.y + ny * off));
      ctx.closePath();
      ctx.clip();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(ctx.canvas, -(m.a * nx + m.c * ny) * step, -(m.b * nx + m.d * ny) * step);
      ctx.restore();
    }
  }

  function drawElements(ctx, state, view, elements) {
    const line = 1 / view.scale;
    const of = (...types) => elements.filter((e) => types.includes(e.type));

    for (const el of of('image')) drawImage(ctx, el, state.images);

    for (const el of of('room').slice().sort((a, b) => !!a.zone - !!b.zone)) {
      path(ctx, M.outline(el), true);
      ctx.fillStyle = /^#[0-9a-f]{6}$/i.test(el.fill) ? `${el.fill}b3` : ROOM_FILL;
      if (!DRAFT) ctx.fill();
      drawFloor(ctx, view, el);
    }

    const usual = state.wallThickness || WALL;
    // an export keeps each item as its own group
    const grouped = (el, paint) => {
      if (ctx.beginGroup) ctx.beginGroup(el.item || M.TYPE_NAMES[el.type] || el.style || el.type);
      paint();
      if (ctx.endGroup) ctx.endGroup();
    };
    ctx.lineJoin = 'miter';
    for (const el of of('furniture').filter(M.isGround)) {
      ctx.strokeStyle = el.style.endsWith('rug') || el.style === 'yogamat' ? INK : SURFACE;
      grouped(el, () => drawSymbol(ctx, el, line * WEIGHT * 0.85));
    }

    // cut walls: solid black, hatched with section lines, or drawn as outlines. Exports keep them solid.
    const style = ctx.beginGroup ? 'solid' : WALLS;
    const heavy = line * 2.2 * WEIGHT;
    const hatching = style === 'hatch' && root.Texture ? root.Texture.pattern(ctx, 'hatch', false, false) : null;
    const filling = style === 'outline' ? PAPER : hatching || INK;
    for (const el of of('room').filter((e) => e.zone && !e.space)) { // an open-plan area: no walls, only where it starts and ends
      ctx.save();
      ctx.strokeStyle = (!DRAFT && TRANSITIONS[el.transition]) || INK;
      ctx.lineWidth = line * (el.transition ? 3 : 1.2);
      if (!el.transition) ctx.setLineDash([line * 7, line * 5]);
      path(ctx, M.outline(el), true);
      ctx.stroke();
      ctx.restore();
    }
    for (const el of of('room').filter((e) => !e.zone)) { // the solid between the two faces, so each wall can differ
      const f = Walls.faces(M.ring(el), usual);
      ctx.beginPath();
      const rings = [Walls.ring(f.outer), Walls.ring(f.inner)];
      for (const face of rings) {
        face.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.closePath();
      }
      ctx.fillStyle = style === 'solid' ? INK : filling;
      ctx.fill('evenodd');
      if (style !== 'solid') {
        ctx.strokeStyle = INK; ctx.lineWidth = heavy; ctx.lineJoin = 'miter';
        for (const face of rings) { path(ctx, face, true); ctx.stroke(); }
      }
      const ringed = M.ring(el);
      ringed.forEach((p, i) => {
        const j = (i + 1) % ringed.length;
        if (p.build) drawBuild(ctx, [f.inner[i][0], f.inner[i][1]], [f.outer[i][0], f.outer[i][1]], p.build, line);
      });
    }
    ctx.strokeStyle = INK;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'miter';
    // straight walls are drawn as shapes, mitred where they meet: all the edges first, then the fill over
    // them, so walls that join read as one solid without lines across the joint
    const shapes = of('wall').map((el) => { const [one, two] = Walls.freeFaces(el, state.elements, usual); return [one[0], one[1], two[1], two[0]]; });
    if (style !== 'solid') {
      ctx.lineCap = 'butt';
      ctx.lineWidth = heavy * 2;
      for (const shape of shapes) { path(ctx, shape, true); ctx.stroke(); }
    }
    ctx.fillStyle = style === 'solid' ? INK : filling;
    for (const shape of shapes) { path(ctx, shape, true); ctx.fill(); }
    of('wall').forEach((el, i) => { const s = shapes[i]; if (el.build) drawBuild(ctx, [s[0], s[1]], [s[3], s[2]], el.build, line); });
    ctx.lineCap = 'square';
    const free = of('curve');
    for (const el of free) {
      ctx.lineWidth = el.thick || usual;
      path(ctx, M.outline(el));
      ctx.stroke();
    }
    if (style !== 'solid') { // the inside of each curved wall, over the black edge lines
      ctx.strokeStyle = filling;
      for (const el of free) {
        ctx.lineWidth = Math.max(line, (el.thick || usual) - 2 * heavy);
        path(ctx, M.outline(el));
        ctx.stroke();
      }
      ctx.strokeStyle = INK;
    }

    for (const el of of('door', 'sliding', 'opening', 'window')) {
      grouped(el, () => {
        const thick = Walls.thicknessAt(state.elements, G.mid(el.a, el.b), usual);
        drawOpening(ctx, el, line * WEIGHT, thick);
        windowExtras(ctx, el, line * WEIGHT, thick);
      });
    }

    ctx.strokeStyle = INK;
    ctx.lineJoin = 'miter';
    // in a draft the furniture is drawn finer, so the walls read first
    const fine = DRAFT ? 0.6 : 0.85;
    // lowest first, so what stands on something is drawn over it
    for (const el of of(...M.BOXED).map((e, i) => [e, i]).sort((a, b) => (a[0].lift || 0) - (b[0].lift || 0) || a[1] - b[1]).map((p) => p[0])) if (!M.isGround(el)) {
      if (el.style === 'floorfill' && !(el.lift > 0)) { // level floor: the room's own shows, merged with it
        if (state.elements.some((r) => r.type === 'room' && G.pointInPolygon(el.c, r.pts))) continue;
        ctx.save(); // outside every room there is nothing to merge with, so it keeps a faint edge to be found by
        ctx.strokeStyle = SURFACE; ctx.lineWidth = line; ctx.setLineDash([line * 3, line * 5]);
        path(ctx, root.Stairs.floorShape(el), true);
        ctx.stroke();
        ctx.restore();
        continue;
      }
      ctx.strokeStyle = INK;
      grouped(el, () => drawSymbol(ctx, el, line * WEIGHT * fine));
    }
    unseam(ctx, elements, line * WEIGHT * fine);

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const el of of('sketch')) {
      ctx.strokeStyle = MUTED; ctx.lineWidth = line * (el.imported ? 1.2 : 2);
      path(ctx, el.pts); ctx.stroke();
    }

    const unnamed = M.hiddenNotes(state.elements, state.show);
    for (const el of of('ink')) if (!unnamed.has(el.id)) drawInk(ctx, el);

    annotate(ctx, state, view, elements);
  }

  /* Every figure and name the plan shows, as places on it: the 3D view hangs the same ones in the room.
     `ctx` is anything that can be drawn on; nothing drawn there is kept. */
  function marks(ctx, state, elements, scale = 90) {
    const out = [];
    annotate(ctx, state, { x: 0, y: 0, scale, dpr: 1, collect: (p, label) => out.push({ p, label: String(label) }) }, elements);
    return out;
  }

  /* Sizes, measurements and names. */
  /* Where a room's name goes: its middle, unless a space inside it lies there. */
  function nameSpot(room, elements) {
    const c = room.namedAt || M.center(room);
    if (room.zone) return c;
    const inside = elements.filter((e) => e.type === 'room' && e.zone && G.pointInPolygon(G.centroid(e.pts), room.pts));
    const covered = (p) => inside.some((z) => G.pointInPolygon(p, z.pts));
    if (!covered(c)) return c;
    const box = G.bbox(room.pts), edges = [room, ...inside].flatMap((e) => e.pts.map((p, i, r) => [p, r[(i + 1) % r.length]]));
    let best = c, most = 0;
    for (let i = 1; i < 12; i++) {
      for (let j = 1; j < 12; j++) {
        const p = { x: box.minX + (box.w * i) / 12, y: box.minY + (box.h * j) / 12 };
        if (!G.pointInPolygon(p, room.pts) || covered(p)) continue;
        const clear = Math.min(...edges.map(([a, b]) => G.dist(p, G.projectOnSegment(p, a, b).point)));
        if (clear > most) { most = clear; best = p; }
      }
    }
    return best;
  }

  function annotate(ctx, state, view, elements) {
    const usual = state.wallThickness || WALL;
    const of = (...types) => elements.filter((e) => types.includes(e.type));
    const show = state.show || {}; // each kind of figure has its own switch
    const lengths = show.inside || show.outside || show.centre;
    if (show.angles && !DRAFT) drawAngles(ctx, view, elements, usual);
    const rooms = lengths ? state.elements.filter((e) => e.type === 'room' && !e.zone) : [];
    const all = lengths ? Walls.bodies(state.elements, usual) : [];
    if (lengths) {
      for (const el of of('wall')) {
        // between other walls a wall has an inside size (face to face), an outside size and a middle one
        const sizes = Walls.freeLengths(el, state.elements, usual), half = (el.thick || usual) / 2;
        const d = G.sub(el.b, el.a), n = G.unit({ x: -d.y, y: d.x }), m = G.mid(el.a, el.b);
        const side = (sign, length, gap) => drawDimension(ctx, view, el.a, el.b, state.units, G.sub(m, G.mul(n, sign)), state.precision, gap, length);
        const spans = show.inside || show.outside ? Walls.freeSpans(el, state.elements, usual, all) : null;
        if (spans) { // each clear stretch of each face, called inside or outside by where that face looks
          for (const { a, b, out } of spans) {
            const mid = G.mid(a, b);
            if (!show[Walls.indoors(G.add(mid, G.mul(out, 0.05)), rooms, all) ? 'inside' : 'outside']) continue;
            drawDimension(ctx, view, a, b, state.units, G.sub(mid, out), state.precision, 10 / view.scale);
          }
        } else { // a wall on its own
          if (show.inside) side(1, sizes.inside, half + 11 / view.scale);
          if (show.outside) side(-1, sizes.outside, half + 11 / view.scale);
        }
        if (show.centre) side(1, sizes.centre, half + (show.inside ? 25 : 11) / view.scale);
      }
      for (const el of of('curve')) { // length along the curve
        const around = M.outline(el), half = around.length >> 1;
        drawDimension(ctx, view, around[half - 1], around[half + 1], state.units, el.c, state.precision,
          (el.thick || usual) / 2 + 11 / view.scale, el.r * Math.abs(el.sweep));
      }
    }
    // door and window widths sit a line further out, clear of the wall sizes
    if (show.openings) {
      for (const el of of('door', 'sliding', 'opening', 'window')) {
        const t = Walls.thicknessAt(state.elements, G.mid(el.a, el.b), usual);
        // a door reads as its own width, not the frame's
        const leaf = M.doorLeaf(el);
        drawDimension(ctx, view, leaf.a, leaf.b, state.units, null, state.precision, t / 2 + 25 / view.scale, M.sizedDoor(el) ? M.doorSize(el) : null);
      }
    }
    if (lengths) {
      for (const el of of('room').filter((e) => !e.zone)) drawRoomSizes(ctx, view, state, el, rooms, all);
    }

    for (const el of of('measure')) drawMeasure(ctx, view, state, el);

    for (const el of elements) {
      if (el.type === 'text') {
        text(ctx, view, el.p, el.text, { size: 14, weight: 600 });
      } else if (el.type === 'room') {
        const c = nameSpot(el, state.elements); // clear of any space inside it
        const named = M.nameShown(el, show);
        if (el.label && named) text(ctx, view, c, lettered(el.label), { size: DRAFT ? 13 : 15, weight: 600 });
        if (el.zone && show.area) { // its width by depth, and its floor area
          const box = G.minAreaRect(el.pts), long = (m) => formatLength(m, state.units, state.precision);
          text(ctx, view, { x: c.x, y: c.y + (el.label && named ? 19 / view.scale : 0) },
            `${long(box.w)} × ${long(box.h)} · ${formatArea(G.polygonArea(M.outline(el)), state.units)}`, { size: 12 });
        } else if (show.area) {
          const written = named ? state.elements.filter((e) => e.on === el.id).flatMap((e) => e.pts) : [];
          const below = written.length ? Math.max(c.y, Math.max(...written.map((p) => p.y)) + 12 / view.scale)
            : c.y + (el.label && named ? 19 / view.scale : 0);
          const walled = el.zone ? 0 : state.elements.reduce((sum, z) => sum + (z.space === el.id ? G.polygonArea(z.pts) : 0), 0);
          text(ctx, view, { x: c.x, y: below },
            formatArea((show.centre && !show.inside && !show.outside ? G.polygonArea(M.outline(el)) : Walls.insideArea(M.ring(el), state.wallThickness)) - walled, state.units),
            { size: 12, color: MUTED });
        }
      } else if (el.showName) {
        const known = el.label || el.item || (el.style && ((root.Library && root.Library.match(el)) || {}).name) || M.TYPE_NAMES[el.type];
        text(ctx, view, M.center(el), lettered(known), { size: 12, weight: 600 });
      } else if (el.label && M.KEYWORDS[el.label.toLowerCase()] !== el.type) {
        // "sofa" written on a sofa symbol adds nothing
        text(ctx, view, M.center(el), el.label, { size: 12, weight: 600 });
      }
    }
  }

  root.Render = {
    marks, drawScene, drawSymbol, drawElements, drawOpening, annotate, setColour, setDraft, setOverhead, setDrawing, floorKind, drawRulers, drawMeasure, drawInk, setPictureListener, strokeElement, path, formatLength, formatArea,
    ACCENT, DANGER, INK, MUTED, WALL,
  };
})(this);
