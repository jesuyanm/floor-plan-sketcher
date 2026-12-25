/* Surface textures for the 2D plan: wood grain, upholstery weave, quilting, carpet, stone, brushed metal.
   Each is a small tile used as a pattern fill, so it follows the exact shape of whatever is drawn. */
(function (root) {
  'use strict';

  /* Which material a plan item is made of, from its type, style and name. */
  const RULES = [
    ['brushed', /fridge|refrig|freezer|stove|cooker|oven|range|cooktop|hob|dishwasher|washer|dryer|microwave|heater|furnace|softener|server|printer|copier|safe|locker|filing|radiator|icemaker|ice maker|vending|atm|condenser|acunit|air conditioner|hood|exhaust|grill|fireplace|woodstove|wood stove/],
    ['quilt', /^bed\b|\bbed\b|mattress|crib|cot\b|toddler|trundle|murphy|daybed|day bed|bunk|loft|sofabed|sofa bed|massage|hospital|chaise/],
    ['fabric', /sofa|couch|armchair|recliner|ottoman|beanbag|bean bag|swivel|rocker|rocking|banquette|booth|windowseat|window seat|nook|seat|\bchair|office|stool|waiting|sectional|cushion/],
    ['carpet', /\brug\b|roundrug|runner|yogamat|yoga mat|carpet/],
    ['stone', /counter|island|vanity|basin|basins|worktop|reception|checkout/],
    ['tile', /shower|walkin|walk-in|neo|steam/],
    ['wood', /table|desk|wardrobe|cabinet|cupboard|shelf|shelves|bookcase|bookshelf|dresser|drawer|chest|nightstand|bench|console|sideboard|\btv\b|pantry|closet|piano|conference|workbench|drafting|cart|winerack|wine rack|bar\b|cubicle|dividers?|screen|valet|coatrack|sauna|pergola|deck|swing|picnic|trough/],
  ];
  const materials = new Map(); // worked out once for each kind of thing: this is asked at every redraw
  const materialOf = (el) => {
    const key = `${el.type} ${el.style || ''} ${el.item || ''}`.toLowerCase();
    if (!materials.has(key)) materials.set(key, materialFor(el, key));
    return materials.get(key);
  };
  const materialFor = (el, key) => {
    if (el.type === 'table' || /dining|roundset|round set|ovaltable|oval table|conference/.test(key)) return 'wood';
    for (const [kind, pattern] of RULES) if (pattern.test(key)) return kind;
    return null;
  };

  /* A tile is { size in metres, draw(ctx, n, ink) } with the tile n pixels square. */
  let seed = 7;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  const TILES = {
    wood: { size: 0.9, px: 256, draw(c, n, ink) {
      seed = 11;
      for (let i = 0; i < 9; i++) {
        const y = ((i + 0.5) * n) / 9 + (random() - 0.5) * 8, amp = 2 + random() * 4, ph = random() * 6;
        c.strokeStyle = ink(0.1 + random() * 0.14); c.lineWidth = 1 + random();
        c.beginPath();
        for (let x = 0; x <= n; x += 8) { const yy = y + Math.sin(x / 38 + ph) * amp; if (x) c.lineTo(x, yy); else c.moveTo(x, yy); }
        c.stroke();
      }
      for (let k = 0; k < 2; k++) { // a knot, with grain bending around it
        const x = 40 + random() * (n - 80), y = 30 + random() * (n - 60);
        c.strokeStyle = ink(0.2); c.lineWidth = 1.2;
        for (let r = 3; r <= 11; r += 4) { c.beginPath(); c.ellipse(x, y, r * 2.2, r, 0, 0, Math.PI * 2); c.stroke(); }
      }
    } },
    fabric: { size: 0.1, px: 48, draw(c, n, ink) {
      c.strokeStyle = ink(0.13); c.lineWidth = 1.2;
      c.beginPath();
      for (let i = 0; i <= n; i += n / 4) { c.moveTo(i, 0); c.lineTo(i, n); c.moveTo(0, i); c.lineTo(n, i); }
      c.stroke();
    } },
    quilt: { size: 0.32, px: 128, draw(c, n, ink) {
      c.strokeStyle = ink(0.22); c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(0, n / 2); c.lineTo(n / 2, 0); c.lineTo(n, n / 2); c.lineTo(n / 2, n); c.closePath();
      c.moveTo(0, 0); c.lineTo(n / 2, n / 2); c.moveTo(n, 0); c.lineTo(n / 2, n / 2);
      c.moveTo(0, n); c.lineTo(n / 2, n / 2); c.moveTo(n, n); c.lineTo(n / 2, n / 2);
      c.stroke();
      c.fillStyle = ink(0.3);
      c.beginPath(); c.arc(n / 2, n / 2, 3, 0, Math.PI * 2); c.fill();
    } },
    carpet: { size: 0.4, px: 160, draw(c, n, ink) {
      c.strokeStyle = ink(0.24); c.lineWidth = 1.5;
      for (const r of [0.46, 0.32, 0.18]) {
        c.beginPath();
        c.moveTo(n / 2, n / 2 - r * n); c.lineTo(n / 2 + r * n, n / 2); c.lineTo(n / 2, n / 2 + r * n); c.lineTo(n / 2 - r * n, n / 2); c.closePath();
        c.stroke();
      }
      c.fillStyle = ink(0.26);
      for (const [x, y] of [[0, 0], [n, 0], [0, n], [n, n]]) { c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill(); }
      c.beginPath(); c.arc(n / 2, n / 2, 4, 0, Math.PI * 2); c.fill();
    } },
    stone: { size: 0.5, px: 200, draw(c, n, ink) {
      seed = 3;
      for (let i = 0; i < 90; i++) {
        c.fillStyle = ink(0.12 + random() * 0.22);
        c.beginPath(); c.arc(random() * n, random() * n, 0.7 + random() * 1.8, 0, Math.PI * 2); c.fill();
      }
      c.strokeStyle = ink(0.14); c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, n * 0.3); c.bezierCurveTo(n * 0.3, n * 0.2, n * 0.6, n * 0.5, n, n * 0.4); c.stroke();
    } },
    brushed: { size: 0.3, px: 120, draw(c, n, ink) {
      seed = 5;
      for (let y = 0; y < n; y += 3) { c.strokeStyle = ink(0.05 + random() * 0.12); c.lineWidth = 1; c.beginPath(); c.moveTo(0, y); c.lineTo(n, y); c.stroke(); }
    } },
    hatch: { size: 0.07, px: 32, draw(c, n, ink) { // diagonal section lines, for cut walls
      c.strokeStyle = ink(1); c.lineWidth = 3.4; c.lineCap = 'butt';
      c.beginPath();
      c.moveTo(0, n); c.lineTo(n, 0); c.moveTo(-n / 2, n / 2); c.lineTo(n / 2, -n / 2); c.moveTo(n / 2, n * 1.5); c.lineTo(n * 1.5, n / 2);
      c.stroke();
    } },
    tile: { size: 0.1, px: 40, draw(c, n, ink) {
      c.strokeStyle = ink(0.3); c.lineWidth = 1.5; c.strokeRect(0.75, 0.75, n - 1.5, n - 1.5);
    } },
  };

  const cache = new Map();
  /* A pattern for the kind, tinted warm in colour mode. `turn` lays the grain across the other way. */
  function pattern(ctx, kind, colour, turn) {
    const tile = TILES[kind];
    if (!tile || !root.document || !ctx.createPattern) return null;
    const key = `${kind}:${colour ? 'c' : 'b'}`;
    let p = cache.get(key);
    if (!p) {
      const canvas = root.document.createElement('canvas');
      canvas.width = canvas.height = tile.px;
      const rgb = colour ? ({ wood: '120, 78, 40', quilt: '90, 90, 130', fabric: '110, 90, 70', carpet: '150, 60, 60', stone: '70, 70, 80', brushed: '60, 70, 80', tile: '60, 110, 130', hatch: '40, 48, 52' }[kind]) : '40, 48, 52';
      tile.draw(canvas.getContext('2d'), tile.px, (a) => `rgba(${rgb}, ${a})`);
      p = ctx.createPattern(canvas, 'repeat');
      cache.set(key, p);
    }
    if (p && p.setTransform && root.DOMMatrix) {
      const s = tile.size / tile.px;
      p.setTransform(new root.DOMMatrix().rotate(turn ? 90 : 0).scale(s));
    }
    return p;
  }

  const Texture = { materialOf, pattern, TILES };
  if (typeof module !== 'undefined' && module.exports) module.exports = Texture;
  else root.Texture = Texture;
})(this);
