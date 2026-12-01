/* Reads a handwritten plan word, on this device. It does not read text in general:
   it picks which of a short list of words the ink looks most like. */
(function (root) {
  'use strict';

  /* Letter shapes as pen strokes. y: 0 top of tall letters, 4 top of small ones,
     10 baseline, 14 bottom of tails. The number before the colon is the width. */
  const GLYPHS = {
    a: '5:5,5 3,4 1,5 0,7 1,9 3,10 5,8;5,4 5,10',
    b: '5:0,0 0,10;0,6 2,4 4,4 5,7 4,10 2,10 0,8',
    c: '5:5,5 3,4 1,5 0,7 1,9 3,10 5,9',
    d: '5:5,6 3,4 1,4 0,7 1,10 3,10 5,8;5,0 5,10',
    e: '5:0,7 5,7 4,5 3,4 1,5 0,7 1,9 3,10 5,9',
    f: '4:4,1 3,0 2,1 2,10;0,4 4,4',
    g: '5:5,5 3,4 1,5 0,7 1,9 3,9 5,8;5,4 5,12 4,14 1,13',
    h: '5:0,0 0,10;0,6 2,4 4,4 5,6 5,10',
    i: '1:0,4 0,10;0,1 0,2',
    j: '3:3,4 3,12 2,14 0,13;3,1 3,2',
    k: '4:0,0 0,10;4,4 0,8;2,7 4,10',
    l: '1:0,0 0,10',
    m: '8:0,4 0,10;0,6 2,4 4,5 4,10;4,6 6,4 8,5 8,10',
    n: '5:0,4 0,10;0,6 2,4 4,4 5,6 5,10',
    o: '5:3,4 1,5 0,7 1,9 3,10 4,9 5,7 4,5 3,4',
    p: '5:0,4 0,14;0,5 2,4 4,4 5,7 4,9 2,10 0,9',
    q: '5:5,5 3,4 1,5 0,7 1,9 3,10 5,9;5,4 5,14',
    r: '4:0,4 0,10;0,6 2,4 4,4',
    s: '4:4,5 2,4 0,5 1,7 3,7 4,9 2,10 0,9',
    t: '4:2,1 2,9 3,10 4,9;0,4 4,4',
    u: '5:0,4 0,8 1,10 3,10 5,8;5,4 5,10',
    v: '5:0,4 2.5,10 5,4',
    w: '8:0,4 2,10 4,5 6,10 8,4',
    x: '5:0,4 5,10;5,4 0,10',
    y: '5:0,4 3,10;5,4 2,12 0,14',
    z: '5:0,4 5,4 0,10 5,10',
    A: '7:0,10 3.5,0 7,10;1.5,6 5.5,6',
    B: '6:0,0 0,10;0,0 4,0 5,2 4,5 0,5;4,5 6,7 4,10 0,10',
    C: '7:7,2 4,0 1,2 0,5 1,8 4,10 7,8',
    D: '6:0,0 0,10;0,0 3,0 6,3 6,7 3,10 0,10',
    E: '5:5,0 0,0 0,10 5,10;0,5 4,5',
    F: '5:5,0 0,0 0,10;0,5 4,5',
    G: '7:7,2 4,0 1,2 0,5 1,8 4,10 7,8 7,5 4,5',
    H: '6:0,0 0,10;6,0 6,10;0,5 6,5',
    I: '4:0,0 4,0;2,0 2,10;0,10 4,10',
    J: '5:5,0 5,8 3,10 1,10 0,8',
    K: '6:0,0 0,10;6,0 0,6;2,4 6,10',
    L: '5:0,0 0,10 5,10',
    M: '8:0,10 0,0 4,6 8,0 8,10',
    N: '6:0,10 0,0 6,10 6,0',
    O: '7:4,0 1,2 0,5 1,8 4,10 6,8 7,5 6,2 4,0',
    P: '6:0,10 0,0 4,0 6,2 4,5 0,5',
    Q: '7:4,0 1,2 0,5 1,8 4,10 6,8 7,5 6,2 4,0;4,7 7,10',
    R: '6:0,10 0,0 4,0 6,2 4,5 0,5;3,5 6,10',
    S: '6:6,1 3,0 0,2 1,4 5,6 6,8 3,10 0,9',
    T: '6:0,0 6,0;3,0 3,10',
    U: '6:0,0 0,7 2,10 4,10 6,7 6,0',
    V: '6:0,0 3,10 6,0',
    W: '9:0,0 2,10 4.5,3 7,10 9,0',
    X: '6:0,0 6,10;6,0 0,10',
    Y: '6:0,0 3,5 6,0;3,5 3,10',
    Z: '6:0,0 6,0 0,10 6,10',
  };

  /* Words that put something on the plan, then words that name a room. */
  const ITEM_WORDS = ['door', 'window', 'bed', 'sofa', 'table', 'chair', 'desk', 'toilet', 'wc', 'sink', 'bath',
    'shower', 'wardrobe', 'stove', 'oven', 'fridge', 'counter', 'island', 'stairs', 'lift', 'column', 'tv',
    'plant', 'wall', 'armchair'];
  const ROOM_WORDS = ['kitchen', 'bedroom', 'bathroom', 'lounge', 'dining', 'office', 'hall', 'garage', 'study'];
  const WORDS = [...ITEM_WORDS, ...ROOM_WORDS];

  function wordStrokes(word) {
    const strokes = [];
    let x = 0;
    for (const letter of word) {
      const [width, paths] = GLYPHS[letter].split(':');
      for (const path of paths.split(';')) {
        strokes.push(path.split(' ').map((pair) => {
          const [px, py] = pair.split(',').map(Number);
          return { x: x + px, y: py };
        }));
      }
      x += Number(width) + 2;
    }
    return strokes;
  }

  const COLUMNS = 48, ROWS = 10, TURNS = 4, DEPTH = ROWS * TURNS;

  /* The ink as a strip of columns, each saying where it has ink and which way it runs. */
  function describe(strokes) {
    const all = strokes.flat();
    const xs = all.map((p) => p.x), ys = all.map((p) => p.y);
    const minX = Math.min(...xs), minY = Math.min(...ys);
    const w = Math.max(...xs) - minX, h = Math.max(...ys) - minY;
    if (!(h > 0) || !(w > 0)) return null;

    const grid = Array.from({ length: COLUMNS }, () => new Array(DEPTH).fill(0));
    const add = (x, y, turn, amount) => {
      // share each sample between neighbouring cells so small shifts cost little
      const cx = Math.floor(x), cy = Math.floor(y), tx = Math.floor(turn);
      for (const [i, wi] of [[cx, 1 - (x - cx)], [cx + 1, x - cx]]) {
        for (const [j, wj] of [[cy, 1 - (y - cy)], [cy + 1, y - cy]]) {
          for (const [k, wk] of [[tx, 1 - (turn - tx)], [tx + 1, turn - tx]]) {
            if (i >= 0 && i < COLUMNS && j >= 0 && j < ROWS) grid[i][j * TURNS + (k % TURNS)] += amount * wi * wj * wk;
          }
        }
      }
    };

    for (const stroke of strokes) {
      for (let i = 1; i < stroke.length; i++) {
        const a = stroke[i - 1], b = stroke[i];
        const du = (b.x - a.x) / h, dv = (b.y - a.y) / h;
        const length = Math.hypot(du, dv);
        if (!length) continue;
        const turn = (((Math.atan2(dv, du) + Math.PI) % Math.PI) / Math.PI) * TURNS;
        const steps = Math.ceil(length * 40);
        for (let s = 0; s < steps; s++) {
          const t = (s + 0.5) / steps;
          add(((a.x + (b.x - a.x) * t - minX) / w) * (COLUMNS - 1),
            ((a.y + (b.y - a.y) * t - minY) / h) * (ROWS - 1), turn, length / steps);
        }
      }
    }

    const columns = grid.map((column, i) => {
      const blur = column.map((v, d) => v + 0.5 * ((grid[i - 1]?.[d] || 0) + (grid[i + 1]?.[d] || 0)));
      const size = Math.hypot(...blur);
      return size > 0.02 ? blur.map((v) => Math.round((v / size) * 1000) / 1000) : blur.map(() => 0);
    });
    return { columns, aspect: w / h };
  }

  /* Compare two strips, letting letters be a little wider or narrower than expected. */
  function distance(a, b) {
    const BAND = 6;
    let previous = new Array(COLUMNS).fill(Infinity);
    for (let i = 0; i < COLUMNS; i++) {
      const row = new Array(COLUMNS).fill(Infinity);
      for (let j = Math.max(0, i - BAND); j <= Math.min(COLUMNS - 1, i + BAND); j++) {
        let sum = 0;
        for (let d = 0; d < DEPTH; d++) sum += (a.columns[i][d] - b.columns[j][d]) ** 2;
        const before = i === 0 && j === 0 ? 0
          : Math.min(previous[j], j ? previous[j - 1] : Infinity, j ? row[j - 1] : Infinity);
        row[j] = before + Math.sqrt(sum);
      }
      previous = row;
    }
    return previous[COLUMNS - 1] / COLUMNS + 0.25 * Math.abs(Math.log(a.aspect / b.aspect));
  }

  let templates = null;
  function builtIn() {
    if (!templates) {
      templates = WORDS.flatMap((word) => {
        const spellings = [word, word.toUpperCase(), word[0].toUpperCase() + word.slice(1)];
        return spellings.map((s) => ({ word, ...describe(wordStrokes(s)) }));
      });
    }
    return templates;
  }

  /* `learned` holds this person's own writing: [{ word, columns, aspect }].
     Returns the closest words, best first, and whether the best is clear enough to act on. */
  function read(strokes, learned = []) {
    const ink = describe(strokes);
    if (!ink) return null;
    const best = new Map();
    for (const template of builtIn().concat(learned)) {
      const d = distance(ink, template);
      if (!best.has(template.word) || d < best.get(template.word)) best.set(template.word, d);
    }
    const ranked = [...best].map(([word, score]) => ({ word, score })).sort((a, b) => a.score - b.score);
    const [first, second] = ranked;
    return { ranked, features: ink, confident: first.score < 0.85 && second.score - first.score > 0.045 };
  }

  /* Does a stroke starting at p carry on the writing in `strokes`? `unit` is the
     size of one screen pixel in the same coordinates. Letters follow each other
     closely, left to right on one line. */
  function continues(strokes, p, unit) {
    const all = strokes.flat();
    const xs = all.map((q) => q.x), ys = all.map((q) => q.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const tall = Math.max(maxY - minY, 24 * unit);
    return p.x >= minX - 30 * unit && p.x <= maxX + Math.max(90 * unit, tall * 1.4)
      && p.y >= minY - tall && p.y <= maxY + tall * 0.7;
  }

  /* Writing has several strokes and is wider than it is tall. */
  function looksWritten(strokes) {
    if (strokes.length < 3) return false;
    const all = strokes.flat();
    const xs = all.map((q) => q.x), ys = all.map((q) => q.y);
    return Math.max(...xs) - Math.min(...xs) > 0.9 * (Math.max(...ys) - Math.min(...ys));
  }

  const Handwriting = { read, continues, looksWritten, wordStrokes, WORDS, ITEM_WORDS, ROOM_WORDS };

  if (typeof module !== 'undefined' && module.exports) module.exports = Handwriting;
  else root.Handwriting = Handwriting;
})(this);
