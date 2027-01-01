/* The materials a part can be given. Each has a permanent id that saved designs keep, so never change or reuse one;
   the name, and the numbers, may be improved. Every renderer takes its values from here, and nothing is guessed
   from the colour.

   A name claims a species or a stone only where the photograph behind it really is that: the oak is Poly Haven's
   oak veneer, so other colours of it are "-stained oak"; the veined stones are pictures of marble used for quartz-like
   and marble-like worktops, so they are "-effect". Numbers: `rough` 0 mirror to 1 chalk, `metal` 0 or 1, `tile` the
   metres one copy of the picture covers (from assets/pbr, see materials.js), `colour` what it averages to the eye. */
(function (root) {
  'use strict';
  const Sets = typeof module !== 'undefined' && module.exports ? require('./matsets.js') : root.MatSets;

  const list = [], known = new Map();
  /* `kind` is how the live view and the classic renderer draw it (Mesh3D.MATERIAL). */
  function add(id, name, category, colour, kind, physical) {
    const entry = Object.freeze({ id, name, category, colour, kind, texture: null, rough: 0.6, metal: 0, bevel: 0.0025, bump: 1, grain: false, sheen: 0, ...physical });
    list.push(entry);
    known.set(id, entry);
  }
  const each = (rows, fn) => rows.split(';').map((row) => row.trim()).filter(Boolean).forEach((row) => fn(...row.split('|').map((cell) => cell.trim())));

  /* ---------- wood: one real oak veneer, natural and stained, in two sheens ---------- */
  const SHEEN = [['matte', 'Matte', 0.55], ['satin', 'Satin', 0.32]];
  each(`natural     | Oak — Natural                 | #c6a57c;
        whitewashed | Oak — Whitewashed             | #ddd0bb;
        bleached    | Oak — Bleached                | #d9c4a0;
        light       | Oak — Light Stain             | #d0b184;
        honey       | Honey-Stained Oak             | #b8894f;
        chestnut    | Chestnut-Stained Oak          | #94603c;
        walnut      | Walnut-Stained Oak            | #75533a;
        darkwalnut  | Dark Walnut-Stained Oak       | #5e4431;
        espresso    | Espresso-Stained Oak          | #46342a;
        smoked      | Smoked-Grey Oak               | #8b7f72;
        ebonised    | Ebonised Oak                  | #2f2a27`, (key, name, colour) => {
    for (const [sheen, label, rough] of SHEEN) add(`wood.oak.${key}.${sheen}`, `${name} — ${label}`, 'Wood', colour, 'grain', { texture: 'veneer', rough, grain: true, bump: 0.6, bevel: 0.0022 });
  });

  /* ---------- paint: smooth, told apart by colour and sheen ---------- */
  const PAINT = [['matte', 'Matte', 0.85], ['satin', 'Satin', 0.42], ['gloss', 'Gloss', 0.14]];
  each(`white    | White          | #f4f2ec;
        ivory    | Ivory          | #f0eadd;
        cream    | Cream          | #e8dcc2;
        greige   | Greige         | #cfc6b6;
        taupe    | Taupe          | #a8998a;
        mushroom | Mushroom       | #b3a597;
        sage     | Sage Green     | #9fa88f;
        olive    | Olive Green    | #74744f;
        forest   | Forest Green   | #2f4a39;
        navy     | Navy Blue      | #27374d;
        slate    | Slate Blue     | #5d7085;
        mist     | Mist Blue      | #b7c4cb;
        blush    | Blush Pink     | #d9b4a6;
        terra    | Terracotta     | #b36a4a;
        charcoal | Charcoal       | #474644;
        black    | Black          | #232221`, (key, name, colour) => {
    for (const [sheen, label, rough] of PAINT) add(`paint.${key}.${sheen}`, `${name} Paint — ${label}`, 'Paint', colour, rough < 0.2 ? 'gloss' : 'plain', { rough });
  });

  /* ---------- metals: the colour is what the metal reflects ---------- */
  each(`chrome            | Polished Chrome        | #dfe1e2 | 0.05;
        stainless.brushed | Brushed Stainless      | #c4c5c3 | 0.34;
        nickel.brushed    | Brushed Nickel         | #c2bcb0 | 0.36;
        nickel.polished   | Polished Nickel        | #d3ccc0 | 0.07;
        brass.satin       | Satin Brass            | #c8a865 | 0.34;
        brass.polished    | Polished Brass         | #d8b670 | 0.08;
        brass.antique     | Antique Brass          | #9a7d4c | 0.42;
        champagne         | Champagne Bronze       | #c3a983 | 0.3;
        bronze.oil        | Oil-Rubbed Bronze      | #4d3b2e | 0.45;
        copper.polished   | Polished Copper        | #d99a7b | 0.1;
        black.matte       | Matte Black Steel      | #2a2a2b | 0.55;
        gunmetal          | Gunmetal               | #5c5d60 | 0.3`, (key, name, colour, rough) => add(`metal.${key}`, name, 'Metal', colour, 'metal', { rough: +rough, metal: 1, bevel: 0.002 }));

  /* ---------- cloth: one woven photograph, dyed; smooth leather ---------- */
  each(`ivory     | Ivory     | #e9e2d2;
        oatmeal   | Oatmeal   | #cdbfa6;
        sand      | Sand      | #c3a888;
        lightgrey | Light Grey| #bcbab5;
        grey      | Grey      | #8b8984;
        charcoal  | Charcoal  | #4b4a48;
        sage      | Sage      | #98a389;
        olive     | Olive     | #6f7050;
        navy      | Navy      | #2d3b52;
        denim     | Denim Blue| #5a7393;
        rust      | Rust      | #9d5537;
        mustard   | Mustard   | #b98f3e;
        blush     | Blush     | #d3aa9c`, (key, name, colour) => add(`fabric.weave.${key}`, `Woven Fabric — ${name}`, 'Fabric', colour, 'weave', { texture: 'fabric', rough: 0.92, sheen: 0.12, bevel: 0.006 }));
  each(`cognac | Cognac  | #9a5b32;
        tan    | Tan     | #b4875b;
        chocolate | Chocolate | #4f3528;
        black  | Black   | #232020;
        stone  | Stone   | #bdb3a4;
        oxblood| Oxblood | #5a2a26`, (key, name, colour) => add(`leather.${key}`, `Leather — ${name}`, 'Leather', colour, 'leather', { rough: 0.45, bevel: 0.006 }));

  /* ---------- stone and hard surfaces ---------- */
  const STONE = [['polished', 'Polished', 0.08], ['honed', 'Honed', 0.38]];
  for (const [finish, label, rough] of STONE) {
    add(`stone.marble-effect.white.${finish}`, `White Marble-Effect — ${label}`, 'Stone', '#e4e1da', 'veined', { texture: 'quartz', rough, bevel: 0.003 });
    add(`stone.marble-effect.warm.${finish}`, `Warm White Marble-Effect — ${label}`, 'Stone', '#e3dac9', 'veined', { texture: 'quartz', rough, bevel: 0.003 });
    add(`stone.marble-effect.grey.${finish}`, `Grey Marble-Effect — ${label}`, 'Stone', '#a9a9ab', 'veined', { texture: 'marble', rough, bevel: 0.003 });
    add(`stone.marble-effect.black.${finish}`, `Black Marble-Effect — ${label}`, 'Stone', '#35363a', 'veined', { texture: 'marble', rough, bevel: 0.003 });
  }
  add('stone.concrete.light', 'Light Concrete', 'Stone', '#c3c1bc', 'slab', { texture: 'concrete', rough: 0.8, bump: 0.5 });
  add('stone.concrete.mid', 'Grey Concrete', 'Stone', '#96948f', 'slab', { texture: 'concrete', rough: 0.8, bump: 0.5 });
  add('stone.concrete.dark', 'Charcoal Concrete', 'Stone', '#56554f', 'slab', { texture: 'concrete', rough: 0.75, bump: 0.5 });

  each(`white | White | #f2f1ec; cream | Cream | #e6dcc4; green | Deep Green | #2e4d40; blue | Ink Blue | #2b3e57; black | Black | #1f1f20`, (key, name, colour) => add(`ceramic.glazed.${key}`, `Glazed Ceramic — ${name}`, 'Ceramic', colour, 'gloss', { rough: 0.07, bevel: 0.003 }));
  each(`white | White | #efede7; sand | Sand | #d8c9ae; clay | Clay | #b8856a`, (key, name, colour) => add(`plaster.${key}`, `Textured Plaster — ${name}`, 'Plaster', colour, 'plaster', { texture: 'plaster', rough: 0.88, bump: 0.35 }));

  /* ---------- photographed surfaces (Poly Haven, CC0): the true colour picture, at its true size ---------- */
  /* `colour` '' is the colour the photograph is; another colour is the same grain or weave finished or dyed so. */
  const photo = (id, name, category, set, colour, kind, physical) => add(id, name, category, colour || Sets[set].average, kind, { texture: set, photo: true, ...physical });
  /* floors: `plan` is the built-in floor the drawing and schedules fall back on; `shows` the metres a swatch spans */
  const floor = (id, name, set, plan, kind, rough, bevel) => photo(`floor.${id}`, name, 'Flooring', set, '', kind, { rough, bevel, plan, shows: 1.2 });
  each(`parquet.herringbone    | herringbone_parquet   | herringbone | herringbone | Herringbone Parquet;
        parquet.diagonal       | diagonal_parquet      | paleoak     | planks      | Diagonal Strip Parquet;
        parquet.finger-block   | rectangular_parquet   | paleoak     | planks      | Finger-Block Parquet;
        plank.wide-brown       | wood_floor            | paleoak     | planks      | Wide Brown Plank Floor;
        plank.short-mixed      | plank_flooring        | paleoak     | planks      | Mixed-Tone Short Plank Floor;
        plank.knotty-golden    | plank_flooring_02     | paleoak     | planks      | Knotty Golden Plank Floor;
        laminate.strip-golden  | laminate_floor        | paleoak     | boards      | Golden Laminate Strip Floor;
        laminate.plank-greige  | laminate_floor_02     | paleoak     | planks      | Greige Laminate Plank Floor;
        laminate.plank-honey   | laminate_floor_03     | paleoak     | planks      | Knotty Honey Laminate Floor`, (key, set, plan, kind, name) => {
    for (const [sheen, label, rough] of [['matte', 'Matte', 0.48], ['satin', 'Satin', 0.28]]) floor(`${key}.${sheen}`, `${name} — ${label}`, set, plan, kind, rough, 0.0015);
  });
  each(`tile.granite-grey      | granite_tile                | tile      | tile      | 0.3  | Dark Grey Granite Tile;
        tile.marble-cream      | marble_01                   | marble    | marble    | 0.15 | Cream Marble Tile;
        tile.diagonal-beige    | interior_tiles              | tile      | tile      | 0.22 | Beige Tile, Laid Diagonally;
        tile.finger-white      | long_white_tiles            | tile      | tile      | 0.18 | White Stacked Finger Tile;
        tile.checker-grey      | floor_tiles_06              | tile      | tile      | 0.2  | Grey Checkerboard Stone Tile;
        tile.square-taupe      | floor_tiles_08              | tile      | tile      | 0.4  | Taupe Square Tile;
        tile.square-tan        | brown_floor_tiles           | tile      | tile      | 0.4  | Tan Square Tile;
        tile.terracotta-insets | patterned_terracotta_tiling | tile      | tile      | 0.45 | Terracotta Tile with Dark Insets;
        tile.speckled-sand     | mixed_stone_tiles           | tile      | tile      | 0.35 | Speckled Sand Stone Tile;
        tile.mosaic-dark       | square_tiles_02             | tile      | tile      | 0.3  | Dark Mixed Mosaic;
        stone.slate-crazy      | slate_floor                 | limestone | limestone | 0.6  | Dark Slate Crazy Paving`, (key, set, plan, kind, rough, name) => floor(key, name, set, plan, kind, +rough, 0.002));

  each(`white-oak       | white_oak       | White Oak Veneer;
        red-oak         | red_oak         | Red Oak Veneer;
        silver-oak      | silver_oak      | Silver Oak Veneer;
        washed-oak      | washed_oak      | Washed Grey Oak Veneer;
        mocha-oak       | mocha_oak       | Mocha Oak Veneer;
        black-oak       | black_oak       | Black Oak Veneer;
        ash             | ash             | Ash Veneer;
        white-maple     | white_maple     | White Maple Veneer;
        cherry          | cherry          | Cherry Veneer;
        teak            | teak            | Teak Veneer;
        bamboo          | bamboo          | Bamboo Veneer;
        sapele          | sapele          | Sapele Veneer;
        rosewood        | rosewood        | Rosewood Veneer;
        olive           | olive           | Olive Wood Veneer;
        plywood         | plywood         | Plywood;
        american-walnut | american_walnut | American Walnut Veneer;
        black-walnut    | black_walnut    | Black Walnut Veneer;
        european-walnut | european_walnut | European Walnut Veneer;
        natural-walnut  | natural_walnut  | Figured Walnut Veneer;
        smoked-walnut   | smoked_walnut   | Smoked Walnut Veneer`, (key, set, name) => {
    for (const [sheen, label, rough] of SHEEN) add(`veneer.${key}.${sheen}`, `${name} — ${label}`, 'Veneer', Sets[set].average, 'grain', { texture: set, photo: true, rough, grain: true, bump: 0.5, bevel: 0.0022 });
  });
  each(`american-walnut | american_walnut | American Walnut        | #6b4a35;
        black-walnut    | black_walnut    | Black Walnut           | #573b2b;
        european-walnut | european_walnut | European Walnut        | #7d5738;
        natural-walnut  | natural_walnut  | Figured Walnut         | #6e4c34;
        white-oak       | white_oak       | White Oak              | #b99268`, (key, set, name, colour) => {
    for (const [sheen, label, rough] of SHEEN) photo(`veneer.${key}.oiled.${sheen}`, `${name} Veneer, Oiled — ${label}`, 'Veneer', set, colour, 'grain', { rough, grain: true, bump: 0.5, bevel: 0.0022 });
  });
  const CLOTHS = { rough: 0.93, sheen: 0.12, bevel: 0.006 };
  each(`linen.sky        | linen            | Linen — Sky Blue          |;
        linen.white      | linen            | Linen — White             | #e9e6df;
        linen.natural    | linen            | Linen — Natural Flax      | #bfae91;
        linen.stone      | linen            | Linen — Stone             | #a7a299;
        linen.charcoal   | linen            | Linen — Charcoal          | #4a4a4b;
        linen.sage       | linen            | Linen — Sage              | #8f9c83;
        linen.terracotta | linen            | Linen — Terracotta        | #a9603f;
        velvet.crimson   | velvet           | Velvet — Crimson          |;
        velvet.emerald   | velvet           | Velvet — Emerald          | #1f5c46;
        velvet.navy      | velvet           | Velvet — Navy             | #25365a;
        velvet.mustard   | velvet           | Velvet — Mustard          | #b2862b;
        velvet.blush     | velvet           | Velvet — Blush            | #c99a92;
        velvet.ivory     | velvet           | Velvet — Ivory            | #e3dbc9;
        denim.indigo     | denim            | Denim — Indigo            |;
        wool.herringbone.grey  | herringbone_wool | Herringbone Wool — Grey  |;
        wool.herringbone.camel | herringbone_wool | Herringbone Wool — Camel | #a98356;
        wool.herringbone.dark  | herringbone_wool | Herringbone Wool — Charcoal | #444345;
        wool.checked     | boucle           | Checked Wool Bouclé       |`, (key, set, name, colour) => photo(`cloth.${key}`, name, 'Fabric', set, colour, 'weave', CLOTHS));
  each(`saddle | leather_brown | Grained Leather — Saddle Brown |;
        black  | leather_brown | Grained Leather — Black        | #262120;
        tan    | leather_brown | Grained Leather — Tan          | #9c6b43;
        pebble | leather_white | Grained Leather — Pebble Grey  |;
        cream  | leather_white | Grained Leather — Cream        | #d9d0bc`, (key, set, name, colour) => photo(`hide.${key}`, name, 'Leather', set, colour, 'leather', { rough: 0.48, bevel: 0.006 }));

  /* computer-made stone (ambientCG, CC0), for worktops and floors: each name says "effect", for none is a photograph */
  each(`granite-effect.sand | granite_sand | Sand Speckled Granite-Effect;
        granite-effect.salt-pepper | granite_salt | Salt and Pepper Granite-Effect;
        granite-effect.blue-grey | granite_blue | Blue-Grey Granite-Effect;
        granite-effect.brown | granite_brown | Brown Granite-Effect;
        granite-effect.mauve | granite_mauve | Mauve-Grey Granite-Effect;
        granite-effect.red | granite_red | Red Granite-Effect;
        granite-effect.gold | granite_gold | Gold-Brown Granite-Effect;
        marble-effect.cloud | marble_cloud | Cloud White Marble-Effect;
        marble-effect.black-brown | marble_black | Black Marble-Effect with Brown Veins;
        marble-effect.taupe | marble_taupe | Taupe Marble-Effect;
        marble-effect.beige | marble_beige | Beige Veined Marble-Effect;
        marble-effect.cream | marble_cream | Plain Cream Marble-Effect;
        marble-effect.charcoal | marble_charcoal | Charcoal Fine-Veined Marble-Effect;
        marble-effect.fine-white | marble_fine_white | White Fine-Veined Marble-Effect;
        marble-effect.fine-beige | marble_fine_beige | Beige Fine-Veined Marble-Effect;
        marble-effect.bright | marble_bright | Bright White Faint-Veined Marble-Effect;
        marble-effect.blue-grey | marble_blue | Blue-Grey Veined Marble-Effect;
        onyx-effect.grey | onyx_grey | Grey Banded Onyx-Effect;
        onyx-effect.amber | onyx_amber | Amber Banded Onyx-Effect;
        onyx-effect.blue | onyx_blue | Blue Banded Onyx-Effect;
        onyx-effect.red | onyx_red | Red-Brown Banded Onyx-Effect;
        onyx-effect.white | onyx_white | White Banded Onyx-Effect;
        travertine-effect.beige | travertine_beige | Beige Banded Travertine-Effect;
        travertine-effect.golden | travertine_gold | Golden Brown Travertine-Effect;
        travertine-effect.ivory | travertine_ivory | Ivory Travertine-Effect;
        terrazzo.fine-grey | terrazzo_grey | Fine Grey Terrazzo;
        terrazzo.black | terrazzo_black | Black Terrazzo;
        terrazzo.multicolour | terrazzo_multi | Multicolour Terrazzo;
        terrazzo.white | terrazzo_white | White Terrazzo with Dark Chips;
        terrazzo.warm | terrazzo_warm | Warm Large-Chip Terrazzo`, (key, set, name) => {
    for (const [finish, label, rough] of STONE) photo(`stone.${key}.${finish}`, `${name} — ${label}`, 'Stone', set, '', /^(marble|onyx|travertine)/.test(key) ? 'veined' : 'slab', { rough, bump: 0.25, bevel: 0.003, shows: 0.6 });
  });

  /* ---------- materials of the person's own: a library one, changed ---------- */
  /* What is saved: { id: 'my.…', slot, name, base, colour, rough, scale, turn, relief }. `slot` is the project's own
     number for it and is never given to another, so that geometry already built still means the same material. */
  const OWN = 1000, LIMIT = 200; // codes above OWN are a person's own; the library is far shorter
  const own = new Map(), slots = new Map();
  let saved = [], stamp = '[]';
  const number = (v, low, high, usual) => (v !== null && v !== '' && Number.isFinite(+v) ? Math.min(high, Math.max(low, +v)) : usual);
  /* Project files come from anywhere: only what is understood is kept, each value held to its range. */
  function clean(defs) {
    const ids = new Set(), taken = new Set(), out = [];
    for (const d of Array.isArray(defs) ? defs : []) {
      const base = d && known.get(d.base);
      if (!base || out.length >= LIMIT || typeof d.id !== 'string' || !/^my\.[a-z0-9]{4,24}$/.test(d.id) || ids.has(d.id)) continue;
      let slot = Math.floor(number(d.slot, 1, 9999, 1));
      while (taken.has(slot)) slot++;
      ids.add(d.id);
      taken.add(slot);
      out.push({ id: d.id, slot, name: String(d.name || '').trim().slice(0, 60) || base.name, base: base.id,
        colour: /^#[0-9a-f]{6}$/i.test(d.colour) ? d.colour.toLowerCase() : base.colour,
        rough: number(d.rough, 0.03, 1, base.rough), scale: number(d.scale, 0.25, 4, 1), turn: +d.turn === 90 ? 90 : 0, relief: number(d.relief, 0, 3, 1) });
    }
    return out;
  }
  /* One of them as every renderer reads it: the library entry it came from, with its changes. */
  const made = (d) => {
    const base = known.get(d.base);
    return Object.freeze({ ...base, id: d.id, name: d.name, category: 'My materials', colour: d.colour, rough: d.rough,
      bump: base.bump * d.relief, scale: d.scale, spin: d.turn, shows: base.shows, from: d.base, custom: true });
  };
  /* Sets which of the person's own materials exist; true if that changed anything. */
  function setCustom(defs) {
    const next = clean(defs), now = JSON.stringify(next);
    if (now === stamp) return false;
    [saved, stamp] = [next, now];
    own.clear();
    slots.clear();
    for (const d of next) { const e = made(d); own.set(d.id, e); slots.set(d.slot, e); }
    MatLib.revision++;
    return true;
  }
  const customs = () => saved.map((d) => ({ ...d }));

  const get = (id) => known.get(id) || own.get(id) || null;
  /* a number for the geometry to carry; 0 is none. Worked out afresh each visit, so it is never saved */
  const code = (id) => {
    const mine = saved.find((d) => d.id === id);
    return mine ? OWN + mine.slot : list.indexOf(known.get(id)) + 1;
  };
  const byCode = (n) => (n > OWN ? slots.get(n - OWN) : list[n - 1]) || null;
  const categories = () => [...new Set(list.map((e) => e.category))];

  const MatLib = { list, get, code, byCode, categories, clean, made, setCustom, customs, revision: 0 };
  if (typeof module !== 'undefined' && module.exports) module.exports = MatLib;
  else root.MatLib = MatLib;
})(this);
