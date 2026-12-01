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

  /* The same letters as they come out in one pull of the pen. */
  const ONE_STROKE = {
    b: '5:0,0 0,10 0,7 2,4 4,4 5,7 4,10 2,10 0,9',
    d: '5:5,5 3,4 1,4.5 0,7 1,9.5 3,10 5,8 5,0 5,10',
    r: '4:0,4 0,10 0,6.5 2,4 4,4.5',
    n: '5:0,4 0,10 0,6 2,4 4,4 5,6 5,10',
    B: '6:0,10 0,0 4,0 5,2 4,5 0,5 4,5 6,7 4,10 0,10',
    D: '6:0,0 0,10 0,0 2,0.3 4.5,1.5 6,5 4.5,8.5 2,9.7 0,10',
    P: '6:0,10 0,0 4,0 6,2 4,5 0,5',
    R: '6:0,10 0,0 4,0 6,2 4,5 0,5 6,10',
  };

  /* Joined-up letters: one path each, entering low on the left and leaving on the
     right, so neighbours connect. Dots and crossbars follow after a '|'. */
  const CURSIVE = {
    a: '0,9 3,5 5,4.5 3,4.5 1.5,6 1,8 2,10 4,9 5,6 5,4.5 5,9 6,10 7,9',
    b: '0,9 3,3 4,0.5 3,0 2.5,2 2.5,9 3.5,10 5,9 5.5,7 4.5,6 3,7 5,7.5 7,7',
    c: '0,9 3,5 5,4 6,5 4,4.5 2,6 2,9 3.5,10 5,10 7,9',
    d: '0,9 3,5 5,4.5 3,4.5 1.5,6 1,8 2,10 4,9 5,6 6,0 5.5,5 5.5,9 6.5,10 8,9',
    e: '0,9 3,8 5,6 4,4 2.5,5 2,8 3,10 5,10 7,9',
    f: '0,9 3,5 4,1 3,0 2,2 2,13 3,14 4,12 2,9 4,9 6,8',
    g: '0,9 3,5 5,4.5 3,4.5 1.5,6 1,8 2,9.5 4,9 5,5 5,12 3.5,14 2,13 3,11 6,9',
    h: '0,9 3,3 4,0.5 3,0 2,3 2,10 2.5,7 4,5 5,5.5 5,9 6,10 7,9',
    i: '0,9 2,4.5 2,9 3,10 4.5,9|2,1.5 2,2.4',
    k: '0,9 3,3 4,0.5 3,0 2,3 2,10 2,7 4,5 5,5.5 3,7.5 5,10 7,9',
    l: '0,9 3,3 4,0.5 3,0 2,3 2,8 3,10 5,9',
    m: '0,8 1,4.5 2,5 2,10 2.5,6 4,4.5 5,6 5,10 5.5,6 7,4.5 8,6 8,9 9,10 10,9',
    n: '0,8 1,5 2,4.5 2,10 2.5,6 4,4.5 5,5.5 5,9 6,10 7,9',
    o: '0,9 2,5 4,4.5 2,5 1,7 1.5,9.5 3,10 4.5,8 4,4.5 5,6 7,5.5',
    p: '0,9 2,4.5 2,14 2,6 4,4.5 5.5,6 5,9 3,10 2,9 6,9',
    r: '0,9 2,6 2.5,4 3,5 5,5 5,9 6,10 7,9',
    s: '0,9 3,6 4,4 4.5,6 5,8 4,10 2,9.5 5,9.5 7,8.5',
    t: '0,9 3,4 4,1 3.5,5 3.5,9 4.5,10 6,9|2,3.5 6,3.5',
    u: '0,9 2,4.5 2,9 3,10 5,8 5.5,4.5 5.5,9 6.5,10 8,9',
    v: '0,8 1.5,4.5 2.5,5 2.5,9 3.5,10 5,8 5.5,5 6,6 7,5.5',
    w: '0,8 2,4.5 2,9 3,10 4.5,9 5,5 5,9 6,10 7.5,9 8,5 9,6.5',
    y: '0,8 1.5,4.5 2,5 2,9 3,10 4.5,8 5,4.5 5,12 3.5,14 2,13 3,11 6,9',
    j: '0,9 3,4.5 3,12 1.5,14 0,13 1,11 6,9|3,1.5 3,2.4',
    q: '0,9 3,5 5,4.5 3,4.5 1.5,6 1,8 2,10 4,9 5,5 5,14 6.5,12 8,9',
    x: '0,8 1.5,4.5 3,6 4,9 5.5,10 7,9|5.5,4.5 1.5,10',
    z: '0,8 1,5 3,4.5 4,6 2,8.5 4,9.5 3.5,13 2,14 1.5,12 6,9',
  };

  const point = (pair) => { const [x, y] = pair.split(',').map(Number); return { x, y }; };

  /* Cut the corners off, twice, as a quick hand does. */
  function soften(path) {
    let out = path;
    for (let round = 0; round < 2; round++) {
      out = [out[0], ...out.slice(1).flatMap((b, i) => {
        const a = out[i];
        return [{ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 },
          { x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 }];
      }), out[out.length - 1]];
    }
    return out;
  }

  function cursiveStrokes(word) {
    const joined = [], extras = [];
    let x = 0;
    for (const letter of word) {
      const [body, ...marks] = CURSIVE[letter].split('|');
      const path = body.split(' ').map(point);
      for (const p of path) joined.push({ x: x + p.x, y: p.y });
      for (const mark of marks) extras.push(mark.split(' ').map(point).map((p) => ({ x: x + p.x, y: p.y })));
      x += Math.max(...path.map((p) => p.x)) + 0.5;
    }
    return [soften(joined), ...extras];
  }

  /* Words that put something on the plan, then words that name a room. */
  const ITEM_WORDS = ['door', 'window', 'bed', 'sofa', 'table', 'chair', 'desk', 'toilet', 'wc', 'sink', 'bath',
    'shower', 'wardrobe', 'stove', 'oven', 'fridge', 'counter', 'island', 'stairs', 'lift', 'column', 'tv',
    'plant', 'wall', 'armchair', 'dresser', 'vanity', 'nightstand', 'bookshelf', 'shelf', 'cabinet', 'cupboard',
    'closet', 'bench', 'stool', 'ottoman', 'recliner', 'piano', 'fireplace', 'rug', 'lamp', 'mirror', 'crib',
    'sideboard', 'console', 'dishwasher', 'microwave', 'washer', 'dryer', 'heater', 'bidet', 'urinal', 'bin',
    'car', 'bike', 'treadmill', 'loveseat', 'couch', 'basin', 'tub', 'cooker', 'elevator'];
  const ROOM_WORDS = ['kitchen', 'bedroom', 'bathroom', 'lounge', 'living', 'dining', 'office', 'hall', 'garage',
    'study', 'laundry', 'pantry', 'porch', 'patio', 'balcony', 'entry', 'foyer', 'nursery'];
  const WORDS = [...ITEM_WORDS, ...ROOM_WORDS];

  function wordStrokes(word, shapes = {}) {
    const strokes = [];
    let x = 0;
    for (const letter of word) {
      const [width, paths] = (shapes[letter] || GLYPHS[letter]).split(':');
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
        const upper = word.toUpperCase(), capital = word[0].toUpperCase() + word.slice(1);
        const drawn = [wordStrokes(word), wordStrokes(upper), wordStrokes(capital), cursiveStrokes(word)];
        for (const spelling of [word, upper, capital]) {
          if ([...spelling].some((l) => ONE_STROKE[l])) drawn.push(wordStrokes(spelling, ONE_STROKE));
        }
        return drawn.map((s) => ({ word, ...describe(s) }));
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

  /* The closest thing this person has taught the app, whether a word or a drawing. */
  function recall(strokes, learned) {
    const ink = describe(strokes);
    if (!ink) return null;
    let best = null;
    for (const template of learned) {
      const score = distance(ink, template);
      if (!best || score < best.score) best = { word: template.word, score };
    }
    return best && best.score < 0.55 ? best : null;
  }

  /* One letter on its own, so a D or an R is not mistaken for walls. Plain shapes
     compete too, and win when the ink is really a box, ring or corner. */
  const LONE = 'BDEFGHKMNPRSabdefghkmnrs';
  const PLAIN = ['0,0 10,0 10,10 0,10 0,0', '0,0 20,0 20,10 0,10 0,0', '0,0 10,0 10,20 0,20 0,0', '0,0 6,0 6,10 0,10 0,0',
    '5,0 8.5,1.5 10,5 8.5,8.5 5,10 1.5,8.5 0,5 1.5,1.5 5,0', '3,0 5,3 6,10 5,17 3,20 1,17 0,10 1,3 3,0',
    '0,0 0,10 10,10', '0,0 10,0 10,10', '5,0 10,10 0,10 5,0', '0,10 0,0 10,0 10,10', '0,0 10,0 0,10 10,10'];
  let letters = null;
  function readLetter(strokes) {
    if (!letters) {
      letters = [...LONE].flatMap((l) => [wordStrokes(l), ...(ONE_STROKE[l] ? [wordStrokes(l, ONE_STROKE)] : [])]
        .map((s) => ({ letter: l, ...describe(s) })));
      for (const path of PLAIN) letters.push({ letter: '', ...describe([path.split(' ').map(point)]) });
    }
    const ink = describe(strokes);
    if (!ink) return null;
    let best = null;
    for (const template of letters) {
      const score = distance(ink, template);
      if (!best || score < best.score) best = { letter: template.letter, score };
    }
    return best.letter && best.score < 0.62 ? best : null;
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

  /* How often a stroke changes between going up and going down, ignoring tremble. */
  function reversals(stroke) {
    const ys = stroke.map((p) => p.y);
    const slack = (Math.max(...ys) - Math.min(...ys)) * 0.18;
    let turns = 0, way = 0, extreme = ys[0];
    for (const y of ys) {
      if (way >= 0 && y > extreme) { extreme = y; way = 1; }
      else if (way <= 0 && y < extreme) { extreme = y; way = -1; }
      else if (way && Math.abs(y - extreme) > slack) { turns++; way = -way; extreme = y; }
    }
    return turns;
  }

  const extent = (points) => {
    const xs = points.map((q) => q.x), ys = points.map((q) => q.y);
    return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  };

  /* A joined-up word: one long line that goes up and down many times. */
  function isScrawl(stroke) {
    const { w, h } = extent(stroke);
    return w > h * 1.1 && reversals(stroke) >= 5;
  }

  /* Writing is either joined up, or several strokes that make something wide. */
  function looksWritten(strokes) {
    if (strokes.some(isScrawl)) return true;
    if (strokes.length < 3) return false;
    const { w, h } = extent(strokes.flat());
    return w > 0.9 * h;
  }

  const Handwriting = { read, describe, recall, readLetter, continues, looksWritten, isScrawl, cursiveStrokes, wordStrokes, WORDS, ITEM_WORDS, ROOM_WORDS };

  if (typeof module !== 'undefined' && module.exports) module.exports = Handwriting;
  else root.Handwriting = Handwriting;
})(this);
