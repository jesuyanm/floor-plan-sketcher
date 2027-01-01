/* Setting out a floor your own way: what it is, how it is laid, its sizes, colour and finish, with a picture of the
   result drawn by the same code that lays it in the plan and in 3D. */
(function (root) {
  'use strict';
  const F = root.Flooring, $ = (id) => document.getElementById(id);
  const INCH = 0.0254;
  let now = null, done = null, ready = false;

  const choices = (select, list) => select.replaceChildren(...list.map(([value, name]) => new Option(name, value)));
  const metric = () => now.units !== 'ft';
  const shown = (m) => (metric() ? +(m * 100).toFixed(1) : +(m / INCH).toFixed(2));
  const read = (v) => (metric() ? v / 100 : v * INCH);

  function spec() {
    return F.spec({ floor: now.base, lay: now.lay }, now.base) || F.spec({ lay: now.lay }, 'wood');
  }

  /* Two metres by one and a half of the floor, from above. */
  function preview() {
    const canvas = $('floor-preview'), ctx = canvas.getContext('2d'), s = spec();
    const wide = 2, tall = 1.5, scale = canvas.width / wide;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = F.shade(s.colour, F.TYPES[s.type].joint);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    for (const piece of F.lay(s, [{ x: 0, y: 0 }, { x: wide, y: 0 }, { x: wide, y: tall }, { x: 0, y: tall }], 0, 4000)) {
      ctx.fillStyle = F.toneColour(s, piece);
      ctx.beginPath();
      piece.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();
      if (s.type === 'tile' || s.type === 'stone') continue;
      // a few lines of grain, the way this board's grain runs
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = 'rgba(70, 45, 20, 0.16)';
      ctx.lineWidth = 1 / scale;
      const c = piece.pts.reduce((a, p) => ({ x: a.x + p.x / piece.pts.length, y: a.y + p.y / piece.pts.length }), { x: 0, y: 0 });
      ctx.beginPath();
      for (let k = -2; k <= 2; k++) {
        const across = k * s.w * 0.19 + (piece.tone - 0.5) * 0.02, x = c.x - piece.dir.y * across, y = c.y + piece.dir.x * across;
        ctx.moveTo(x - piece.dir.x * s.l, y - piece.dir.y * s.l);
        ctx.lineTo(x + piece.dir.x * s.l, y + piece.dir.y * s.l);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  /* The fields, written from what is chosen (or the floor as it stands). */
  function fill() {
    const s = spec(), unit = metric() ? 'cm' : 'in';
    $('floor-type').value = s.type;
    $('floor-pattern').value = s.pattern;
    $('floor-w').value = shown(s.w);
    $('floor-l').value = shown(s.l);
    for (const el of document.querySelectorAll('#floor-dialog .floor-unit')) el.textContent = unit;
    $('floor-colour').value = s.colour;
    $('floor-turn').value = String(s.turn);
    $('floor-grain').value = s.across ? 'across' : 'along';
    $('floor-finish').value = s.finish;
    $('floor-vary').value = String(s.vary);
    $('floor-scale').value = String(s.scale);
    const mat = s.mat && root.MatLib.get(s.mat);
    $('floor-mat').textContent = mat ? mat.name : 'Choose a wood or stone…';
    preview();
  }

  function set(key, value) {
    now.lay = { ...now.lay, [key]: value };
    preview();
  }

  function setUp() {
    ready = true;
    choices($('floor-type'), Object.entries(F.TYPES).map(([k, t]) => [k, t.name]));
    choices($('floor-pattern'), Object.entries(F.PATTERNS));
    choices($('floor-turn'), [['0', 'Along the house'], ['90', 'Across the house'], ['45', 'Diagonal, one way'], ['135', 'Diagonal, the other way']]);
    choices($('floor-grain'), [['along', 'Along each piece'], ['across', 'Across each piece']]);
    choices($('floor-finish'), Object.entries(F.FINISHES));
    choices($('floor-vary'), [['0', 'None'], ['0.25', 'Slight'], ['0.5', 'Usual'], ['1', 'Strong']]);
    choices($('floor-scale'), [['0.5', 'Finer'], ['1', 'As it is'], ['1.5', 'Bolder'], ['2', 'Boldest']]);
    // changing what it is starts from that kind's usual sizes, so a tile is not left plank shaped
    $('floor-type').addEventListener('change', (e) => {
      const usual = F.TYPES[e.target.value].family === 'mineral' ? { pattern: 'stacked', w: 0.3, l: 0.6 } : { pattern: 'straight', w: 0.19, l: 1.2 };
      const was = F.TYPES[spec().type].family, swapped = was !== F.TYPES[e.target.value].family;
      now.lay = { ...now.lay, type: e.target.value, ...(swapped ? { ...usual, mat: '', colour: undefined } : {}) };
      fill();
    });
    $('floor-pattern').addEventListener('change', (e) => {
      // sizes that suit the pattern, unless the person has typed their own
      const usual = { herringbone: [0.09, 0.36], chevron: [0.13, 0.636], basketweave: [0.1, 0.3], insets: [0.6, 0.6] }[e.target.value];
      now.lay = { ...now.lay, pattern: e.target.value, ...(usual && !now.sized ? { w: usual[0], l: usual[1] } : {}) };
      fill();
    });
    for (const [id, key] of [['floor-w', 'w'], ['floor-l', 'l']]) {
      $(id).addEventListener('input', (e) => { if (+e.target.value > 0) { now.sized = true; set(key, read(+e.target.value)); } });
      $(id).addEventListener('change', fill); // shows what was kept, if the number was out of range
    }
    $('floor-colour').addEventListener('input', (e) => set('colour', e.target.value));
    $('floor-turn').addEventListener('change', (e) => set('turn', +e.target.value));
    $('floor-grain').addEventListener('change', (e) => set('grain', e.target.value));
    $('floor-finish').addEventListener('change', (e) => set('finish', e.target.value));
    $('floor-vary').addEventListener('change', (e) => set('vary', +e.target.value));
    $('floor-scale').addEventListener('change', (e) => set('scale', +e.target.value));
    $('floor-mat').addEventListener('click', () => {
      const s = spec(), show = F.TYPES[s.type].family === 'wood' ? 'Veneer' : 'Stone';
      root.MatPick.open({ current: s.mat, show, title: 'Floor surface',
        onPick: (entry) => { now.lay = { ...now.lay, mat: entry.id, colour: entry.colour }; fill(); } });
    });
    $('floor-apply').addEventListener('click', () => {
      const s = spec(); // everything is written out, so a later change of usual sizes leaves this floor as it is
      $('floor-dialog').close();
      done({ type: s.type, pattern: s.pattern, w: s.w, l: s.l, colour: s.colour, mat: s.mat, finish: s.finish, turn: s.turn, vary: s.vary, grain: s.across ? 'across' : 'along', scale: s.scale });
    });
    $('floor-cancel').addEventListener('click', () => $('floor-dialog').close());
  }

  /* `room` is the room or area being changed, `base` its usual floor by name, `units` 'ft' or 'm'. */
  function open({ room, base, units, onApply }) {
    if (!ready) setUp();
    now = { base: F.PRESETS[room.floor] ? room.floor : F.PRESETS[base] ? base : 'wood', lay: { ...room.lay }, units, sized: !!room.lay };
    done = onApply;
    fill();
    $('floor-dialog').showModal();
  }

  root.FloorPick = { open };
})(window);
