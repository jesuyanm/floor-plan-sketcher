/* A still photograph of the 3D view, traced ray by ray on this device: sunlight and sky through the windows, warm
   lamps, shadows, light bouncing from surface to surface and sheen on polished things. It starts grainy and clears
   as it goes. Nothing is sent anywhere. */
(function (root) {
  'use strict';

  const Glass = root.Glass || require('./glass.js');
  const WIDE = 2048; // texels across the data textures
  const TEXELS = 7; // to a triangle: a corner, two edges, three normals, colour and material

  /* A tree of boxes round the triangles, so that a ray only tries the ones near it. `tri` is nine numbers to a
     triangle. Returns the boxes (eight numbers each: low, first, high, count) and the order to store the triangles
     in. A box with no count has its two halves side by side, starting at `first`. */
  function tree(tri) {
    const n = tri.length / 9, lo = new Float32Array(n * 3), hi = new Float32Array(n * 3), order = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      order[i] = i;
      for (let k = 0; k < 3; k++) {
        const a = tri[i * 9 + k], b = tri[i * 9 + 3 + k], c = tri[i * 9 + 6 + k];
        lo[i * 3 + k] = Math.min(a, b, c); hi[i * 3 + k] = Math.max(a, b, c);
      }
    }
    let nodes = new Float32Array(Math.max(1, n) * 8), count = 1, deepest = 0;
    const BINS = 12, bins = new Float64Array(BINS * 7), area = (b) => { const x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x < 0 ? 0 : x * y + y * z + z * x; };
    const empty = () => [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    const grow = (box, from, at) => { for (let k = 0; k < 3; k++) { if (from[at + k] < box[k]) box[k] = from[at + k]; if (from[at + 3 + k] > box[k + 3]) box[k + 3] = from[at + 3 + k]; } };
    const work = [[0, 0, n, 1]];
    while (work.length) {
      const [node, from, to, depth] = work.pop();
      if (depth > deepest) deepest = depth;
      const box = empty(), mids = empty();
      for (let i = from; i < to; i++) {
        const t = order[i] * 3;
        for (let k = 0; k < 3; k++) {
          if (lo[t + k] < box[k]) box[k] = lo[t + k];
          if (hi[t + k] > box[k + 3]) box[k + 3] = hi[t + k];
          const m = lo[t + k] + hi[t + k];
          if (m < mids[k]) mids[k] = m;
          if (m > mids[k + 3]) mids[k + 3] = m;
        }
      }
      const at = node * 8;
      if (to === from) box.fill(0);
      nodes[at] = box[0]; nodes[at + 1] = box[1]; nodes[at + 2] = box[2]; nodes[at + 4] = box[3]; nodes[at + 5] = box[4]; nodes[at + 6] = box[5];
      let cut = -1;
      if (to - from > 4 && depth < 30) {
        let axis = 0;
        for (let k = 1; k < 3; k++) if (mids[k + 3] - mids[k] > mids[axis + 3] - mids[axis]) axis = k;
        const low = mids[axis], span = mids[axis + 3] - low;
        const bin = (i) => Math.min(BINS - 1, Math.floor(((lo[i * 3 + axis] + hi[i * 3 + axis] - low) / span) * BINS));
        if (span > 1e-7) {
          // sort into slices along the longest way, then cut where the two halves cost least to search
          for (let b = 0; b < BINS; b++) { bins[b * 7] = bins[b * 7 + 1] = bins[b * 7 + 2] = Infinity; bins[b * 7 + 3] = bins[b * 7 + 4] = bins[b * 7 + 5] = -Infinity; bins[b * 7 + 6] = 0; }
          for (let i = from; i < to; i++) {
            const t = order[i], b = bin(t) * 7;
            for (let k = 0; k < 3; k++) { if (lo[t * 3 + k] < bins[b + k]) bins[b + k] = lo[t * 3 + k]; if (hi[t * 3 + k] > bins[b + 3 + k]) bins[b + 3 + k] = hi[t * 3 + k]; }
            bins[b + 6]++;
          }
          const after = [];
          let box2 = empty(), held = 0;
          for (let b = BINS - 1; b > 0; b--) { grow(box2, bins, b * 7); held += bins[b * 7 + 6]; after[b] = area(box2) * held; }
          box2 = empty(); held = 0;
          let best = Infinity, where = 0;
          for (let b = 1; b < BINS; b++) {
            grow(box2, bins, (b - 1) * 7); held += bins[(b - 1) * 7 + 6];
            const cost = area(box2) * held + after[b];
            if (held && held < to - from && cost < best) { best = cost; where = b; }
          }
          if (where) {
            let i = from, j = to - 1;
            while (i <= j) {
              if (bin(order[i]) < where) i++;
              else { const swap = order[i]; order[i] = order[j]; order[j--] = swap; }
            }
            cut = i;
          }
        }
        if (cut <= from || cut >= to) cut = (from + to) >> 1; // all in one spot: halve them anyway
      }
      if (cut < 0) { nodes[at + 3] = from; nodes[at + 7] = to - from; continue; }
      if ((count + 2) * 8 > nodes.length) { const bigger = new Float32Array(nodes.length * 2); bigger.set(nodes); nodes = bigger; }
      nodes[at + 3] = count; nodes[at + 7] = 0;
      work.push([count, from, cut, depth + 1], [count + 1, cut, to, depth + 1]);
      count += 2;
    }
    return { nodes: nodes.subarray(0, count * 8), order, count, depth: deepest };
  }

  /* Metals are told apart by the colours the app draws them in. */
  const METALS = [
    [1, ['#c3c5c3', '#aeb0ad', '#b9bec2', '#c4c5c1', '#b9bcbe', '#b4b8bb', '#74767a', '#d8dad9', '#55575a', '#45474a']], // brushed stainless
    [2, ['#d3d6d8', '#b4babf', '#c4c9cc']], // polished chrome
    [3, ['#b28a4a', '#b3945c', '#c2a46a', '#b89a5e', '#c9a24b', '#8b6c46']], // brass and bronze
    [4, ['#2b2b2c', '#3a3a3c', '#34322f', '#2f2e2c']], // blackened iron
  ];
  const GLASSY = 5;
  const metalOf = new Map();
  for (const [kind, list] of METALS) for (const hex of list) metalOf.set(parseInt(hex.slice(1), 16), kind);
  const kindOf = (r, g, b) => metalOf.get((Math.round(r * 255) << 16) | (Math.round(g * 255) << 8) | Math.round(b * 255)) || 0;

  /* The photographs of outdoor surfaces the tracer uses, in the order it knows them by. */
  const PHOTOS = ['grass', 'asphalt', 'concrete', 'shingles', 'soil', 'gravel', 'snow', 'bark', 'foliage', 'siding', 'stone', 'planks'];
  const LEAF = 42; // a card of leaves: its "normals" are where it sits on the foliage picture

  /* The triangles worth tracing, out of the view's lists of corners (ten numbers each: place, normal, colour, and
     1 + material for solid things, or how solid for glass). Leaf cards are cut-out pictures, kept only when there is
     a picture to cut them with; anything a long way off is left out. The last number kept for each is its material
     + 128 times its kind (a metal, or glass). */
  function gather(lists, eye, reach = 45, leaves = false) {
    let most = 0;
    for (const v of lists) most += v.length / 30;
    const tri = new Float32Array(most * 9), rest = new Float32Array(most * 13), lib = new Uint16Array(most), from = new Uint32Array(most * 2);
    let n = 0;
    for (const [list, v] of lists.entries()) {
      for (let i = 0; i + 29 < v.length; i += 30) {
        const a = v[i + 9], glass = a < 0.999;
        if (glass && a > 0.9) continue;
        const whole = glass ? 0 : Math.floor(a - 0.5), chosen = Math.floor(whole / 128); // a library material
        // for glass the number says how far it spreads what comes through, and 32 more that it is coloured
        const pane = glass && Glass.FINISHES[Glass.finishOf(v[i + 6], v[i + 7], v[i + 8], a)];
        const stuff = !glass ? whole % 128 : pane ? Math.round(pane.rough * 20) + (Math.max(...pane.tint) < 0.9 ? 32 : 0) : 0;
        const leaf = stuff % 64 === LEAF;
        if (leaf && !leaves) continue;
        // how near any part of it comes: a long lawn strip passes close by with all its corners far off
        const gap = (at, k) => Math.max(0, Math.min(v[at + k], v[at + 10 + k], v[at + 20 + k]) - eye[k], eye[k] - Math.max(v[at + k], v[at + 10 + k], v[at + 20 + k]));
        if (Math.hypot(gap(i, 0), gap(i, 2)) > reach) continue;
        for (let c = 0; c < 3; c++) {
          for (let k = 0; k < 3; k++) { tri[n * 9 + c * 3 + k] = v[i + c * 10 + k]; rest[n * 13 + c * 3 + k] = v[i + c * 10 + 3 + k]; }
        }
        const r = v[i + 6], g = v[i + 7], b = v[i + 8];
        rest[n * 13 + 9] = r; rest[n * 13 + 10] = g; rest[n * 13 + 11] = b; rest[n * 13 + 12] = stuff + 128 * (glass ? GLASSY : leaf || chosen || (stuff % 64 >= 24 && stuff % 64 <= 30) || stuff % 64 >= 46 ? 0 : kindOf(r, g, b)); // a chosen material is not guessed from its colour
        lib[n] = chosen;
        from[n * 2] = list; from[n * 2 + 1] = i / 30;
        n++;
      }
    }
    return { tri: tri.subarray(0, n * 9), rest: rest.subarray(0, n * 13), lib: lib.subarray(0, n), from: from.subarray(0, n * 2), count: n };
  }

  /* The window panes daylight comes through, so the tracer can aim at them: the biggest upright pieces of glass
     near the eye, each once however many faces the pane was drawn with. */
  function portals({ tri, rest, count }, eye, most = 24) {
    const found = [];
    for (let i = 0; i < count; i++) {
      if (Math.floor(rest[i * 13 + 12] / 128) !== GLASSY) continue;
      const t = tri.subarray(i * 9, i * 9 + 9), e1 = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], e2 = [t[6] - t[0], t[7] - t[1], t[8] - t[2]];
      const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      const size = Math.hypot(...c) / 2;
      if (size < 0.08 || Math.abs(c[1]) > size) continue;
      const mid = [0, 1, 2].map((k) => (t[k] + t[3 + k] + t[6 + k]) / 3);
      found.push({ mid, size, from: [t[0], t[1], t[2]], e1, e2, score: size / (1 + (mid[0] - eye[0]) ** 2 + (mid[2] - eye[2]) ** 2) });
    }
    found.sort((a, b) => b.score - a.score);
    const kept = [];
    for (const f of found) {
      if (kept.length < most && !kept.some((k) => Math.hypot(k.mid[0] - f.mid[0], k.mid[1] - f.mid[1], k.mid[2] - f.mid[2]) < 0.07)) kept.push(f);
    }
    return kept;
  }

  /* How far along a ray the first solid thing is, for focusing. */
  function reachOf({ tri, rest, count }, o, d) {
    let best = 60;
    for (let i = 0; i < count; i++) {
      if (rest[i * 13 + 12] >= 640) continue;
      const a = i * 9;
      const ax = tri[a], ay = tri[a + 1], az = tri[a + 2], ux = tri[a + 3] - ax, uy = tri[a + 4] - ay, uz = tri[a + 5] - az, vx = tri[a + 6] - ax, vy = tri[a + 7] - ay, vz = tri[a + 8] - az;
      const px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz;
      if (det > -1e-10 && det < 1e-10) continue;
      const sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * px + sy * py + sz * pz) / det;
      if (u < 0 || u > 1) continue;
      const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
      if (v < 0 || u + v > 1) continue;
      const t = (vx * qx + vy * qy + vz * qz) / det;
      if (t > 0.05 && t < best) best = t;
    }
    return best;
  }

  /* The light of each time of day: where the sun is, its colour, the sky overhead and at the horizon, how much
     the lamps count and how the camera is balanced. */
  const TIMES = {
    morning: { sun: [-0.75, 0.42, 0.5], light: [3.6, 2.9, 2.1], zenith: [0.55, 0.8, 1.35], horizon: [1.5, 1.35, 1.2], lamps: 0.55, balance: [0.97, 1.0, 1.04] },
    day: { sun: [0.55, 0.8, 0.45], light: [4.2, 3.85, 3.4], zenith: [0.75, 1.05, 1.75], horizon: [1.7, 1.75, 1.85], lamps: 0.7, balance: [0.98, 1.0, 1.04] },
    evening: { sun: [0.85, 0.22, 0.35], light: [4.4, 2.5, 1.15], zenith: [0.28, 0.38, 0.75], horizon: [1.35, 0.8, 0.55], lamps: 1.0, balance: [0.955, 1.0, 1.09] },
    night: { sun: [0.3, 0.7, -0.4], light: [0.05, 0.07, 0.12], zenith: [0.012, 0.02, 0.05], horizon: [0.05, 0.07, 0.13], lamps: 1.15, balance: [0.93, 1.0, 1.15] },
  };

  /* The same four things for the site's own sun (js/sun.js), `day` being { env, north }. At a clear midday it comes to
     about what `TIMES.day` holds; the sun's height, the cloud and the hour take it from there. */
  function siteTime({ env, north }) {
    const Sun = root.Sun || require('./sun.js'), look = Sun.look(env), base = TIMES.day, up = env.altitude;
    const between = (a, b, t) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, t)));
    const strength = Math.max(0, Math.min(1, env.sunLux / 90000)) ** 0.2, warm = Sun.kelvin(5500), most = Math.max(...look.fillTint);
    const amount = Math.max(0.012, Math.min(1, env.skyLux / 15000) ** 0.25);
    const sky = (of, painted, plain) => of.map((v, i) => v * (painted[i] / plain[i]) * (look.fillTint[i] / most) * amount);
    return {
      sun: up > 0.5 ? Sun.direction(env.bearing, up, north) : [0.3, 0.9, 0.3],
      light: base.light.map((v, i) => v * (env.sunColour[i] / warm[i]) * strength),
      zenith: sky(base.zenith, look.zenith, Sun.PLAIN.zenith), horizon: sky(base.horizon, look.horizon, Sun.PLAIN.horizon),
      lamps: up > 20 ? 0.7 : up > -6 ? 0.7 + (0.45 * (20 - up)) / 26 : 1.15,
      balance: up > 0 ? between(TIMES.evening.balance, base.balance, up / 25) : between(TIMES.evening.balance, TIMES.night.balance, -up / 8),
      night: up < -6,
    };
  }

  const QUAD = `#version 300 es
in vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

  const TRACE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uTri, uNode, uPrev, uNoise;
uniform highp sampler2DArray uPhoto;
uniform highp sampler2DArray uLib; uniform vec3 libMean[16]; uniform float libTile[16];
uniform int photos;
uniform float grain; // metres that one dot of the picture covers, a metre away
uniform vec3 eye, right, up, back, sunDir, sunLight, zenith, horizon;
uniform vec2 size, lens;
uniform vec4 lamps[64];
uniform vec3 panes[72]; /* three to a pane: a corner and its two edges */
uniform int lampCount, paneCount, frameNo, mode, three; /* "three" keeps those loops from being unrolled into copies */
uniform float lampPower, aperture, focus, upright;
layout(location = 0) out vec4 first;
layout(location = 1) out vec4 second;
uint seed;
float rnd() { seed = seed * 747796405u + 2891336453u; uint w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u; return float((w >> 22u) ^ w) / 4294967296.0; }
vec4 cell(sampler2D s, int i) { return texelFetch(s, ivec2(i % ${WIDE}, i / ${WIDE}), 0); }
float box(vec3 lo, vec3 hi, vec3 o, vec3 inv, float far) {
  vec3 a = (lo - o) * inv, b = (hi - o) * inv, n = min(a, b), f = max(a, b);
  float t0 = max(max(n.x, n.y), max(n.z, 0.0)), t1 = min(min(f.x, f.y), min(f.z, far));
  return t0 <= t1 ? t0 : 1e9;
}
/* The nearest triangle along the ray, or with "any" set, whether anything that stops light is in the way. */
bool trace(vec3 o, vec3 d, float far, bool any, out float t, out int hit, out vec2 bary) {
  vec3 inv = 1.0 / (d + vec3(1e-9));
  int stack[32]; int sp = 0, node = 0;
  t = far; hit = -1; bary = vec2(0.0);
  for (int step = 0; step < 1100; step++) {
    vec4 a = cell(uNode, node * 2), b = cell(uNode, node * 2 + 1);
    int count = int(b.w), at = int(a.w);
    if (count > 0) {
      for (int i = 0; i < count; i++) {
        int base = (at + i) * ${TEXELS};
        vec3 v0 = cell(uTri, base).xyz, e1 = cell(uTri, base + 1).xyz, e2 = cell(uTri, base + 2).xyz;
        vec3 p = cross(d, e2);
        float det = dot(e1, p);
        if (abs(det) < 1e-10) continue;
        float k = 1.0 / det;
        vec3 s = o - v0;
        float u = dot(s, p) * k;
        if (u < -1e-5 || u > 1.00001) continue;
        vec3 q = cross(s, e1);
        float v = dot(d, q) * k;
        if (v < -1e-5 || u + v > 1.00001) continue;
        float x = dot(e2, q) * k;
        if (x > 1e-4 && x < t) {
          if (any) {
            float stuffed = cell(uTri, base + 6).w;
            if (mod(stuffed, 1024.0) > 639.0) continue; // light goes through glass; 1024s number its picture
            // and gets between the leaves of a card about half the time
            if (photos == 1 && int(stuffed + 0.5) % 64 == 42 && rnd() < 0.5) continue;
            t = x; hit = base; return true;
          }
          t = x; hit = base; bary = vec2(u, v);
        }
      }
    } else {
      float l = box(cell(uNode, at * 2).xyz, cell(uNode, at * 2 + 1).xyz, o, inv, t);
      float r = box(cell(uNode, at * 2 + 2).xyz, cell(uNode, at * 2 + 3).xyz, o, inv, t);
      if (l < 1e9 || r < 1e9) {
        if (l < 1e9 && r < 1e9) { node = l <= r ? at : at + 1; if (sp < 32) stack[sp++] = l <= r ? at + 1 : at; }
        else node = l < 1e9 ? at : at + 1;
        continue;
      }
    }
    if (sp == 0) break;
    node = stack[--sp];
  }
  return hit >= 0;
}
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/* Smooth noise read from a little picture of random dots: far quicker to build than working it out each time. */
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return textureLod(uNoise, (i + f + 0.5) / 256.0, 0.0).r;
}
float fbm(vec2 p) { return 0.5 * noise(p) + 0.3 * noise(p * 2.13 + 7.1) + 0.2 * noise(p * 4.7 + 3.3); }
/* Sawn oak, growth running along y: broad figure, growth rings and the short dark pores. Returns how light it is,
   how deep the grain sits and how open the pores are. */
vec3 oak(vec2 p, float board) {
  vec2 q = p + vec2(board * 3.1, board * 11.7);
  float bend = fbm(q * vec2(5.0, 0.9)) * 2.2;
  float ring = fract(q.x * 17.0 + bend * 1.7 + fbm(q * vec2(2.0, 0.6)) * 2.0);
  float late = smoothstep(0.0, 0.35, ring) * (1.0 - smoothstep(0.55, 1.0, ring));
  float pore = smoothstep(0.62, 0.86, noise(q * vec2(420.0, 34.0))) * (0.35 + 0.65 * late);
  float ray = smoothstep(0.72, 0.9, noise(q * vec2(26.0, 160.0))) * noise(q * vec2(9.0, 4.0));
  float tone = 0.93 + 0.2 * fbm(q * vec2(11.0, 0.7)) - 0.16 * late - 0.2 * pore + 0.12 * ray;
  return vec3(tone, late * 0.4 + pore, pore);
}
/* The surface at a point of a flat face, in metres: its colour, its height (for the relief) and its finish. */
void surface(int m, int kind, vec3 base, vec3 where, vec2 uv, vec2 lean, out vec3 albedo, out float height, out float rough, out float metal, out float coat) {
  float tone = 1.0; vec3 tint = vec3(1.0);
  height = 0.0; rough = 0.75; metal = 0.0; coat = 0.04;
  if (kind == 1) { metal = 1.0; rough = 0.3; tone = 0.95 + 0.1 * noise(uv * vec2(900.0, 4.0)); height = 0.00004 * noise(uv * vec2(900.0, 4.0)); }
  else if (kind == 2) { metal = 1.0; rough = 0.06; }
  else if (kind == 3) { metal = 1.0; rough = 0.24; tone = 0.94 + 0.1 * noise(uv * 60.0); }
  else if (kind == 4) { metal = 0.6; rough = 0.42; tone = 0.85 + 0.3 * noise(uv * 40.0); }
  else if (m >= 24 && m <= 30) { // a board or tile of a laid floor, already cut to shape: only its surface
    float far = length(lean);
    vec2 way = far > 0.0002 ? lean / far : vec2(1.0, 0.0), on = vec2(dot(uv, way), dot(uv, vec2(-way.y, way.x))) / max(far / 0.002, 0.25);
    if (m < 27) {
      vec3 g = oak(on.yx, fract(dot(base, vec3(17.0, 31.0, 47.0))));
      tone = mix(1.0, g.x, 0.8); height = -0.00018 * g.y; coat = 0.05;
      rough = (m == 24 ? 0.46 : m == 25 ? 0.24 : 0.08) + 0.1 * g.z;
    } else {
      tone = 0.96 + 0.08 * (fbm(on * 9.0) - 0.5);
      if (m == 30) tone -= 0.14 * smoothstep(0.975, 1.0, abs(sin(uv.x * 2.3 + uv.y * 1.3 + fbm(uv * 1.3) * 5.0)));
      height = 0.0001 * fbm(on * 40.0);
      rough = m == 27 ? 0.55 : m == 28 ? 0.25 : 0.07;
    }
  } else if (m == 1 || m == 15 || m == 18) { // timber floors: every board its own piece of the tree
    vec2 along; float pick, seam;
    if (m == 15) {
      vec2 p = vec2(uv.x + uv.y, uv.y - uv.x) * 0.7071 / 0.09, c = floor(p), f = fract(p);
      float k = mod(c.x - c.y, 8.0), flat_ = step(k, 3.5);
      vec2 board = flat_ > 0.5 ? vec2(c.x - k, c.y) : vec2(c.x, c.y - (7.0 - k) + 101.0);
      pick = hash(board); along = (flat_ > 0.5 ? p.yx : p) * 0.09;
      float side = flat_ > 0.5 ? min(f.y, 1.0 - f.y) : min(f.x, 1.0 - f.x);
      float end_ = flat_ > 0.5 ? (k < 0.5 ? f.x : k > 2.5 ? 1.0 - f.x : 1.0) : (k > 6.5 ? f.y : k < 4.5 ? 1.0 - f.y : 1.0);
      seam = min(side, end_) * 0.09;
    } else {
      float row = floor(uv.x / 0.19), run = uv.y / 1.8 + hash(vec2(row, 3.0));
      pick = hash(vec2(row, floor(run))); along = uv;
      seam = min(min(fract(uv.x / 0.19), 1.0 - fract(uv.x / 0.19)) * 0.19, min(fract(run), 1.0 - fract(run)) * 1.8);
    }
    vec3 g = oak(along, pick);
    float gap = 1.0 - smoothstep(0.0004, 0.0022, seam);
    tone = (0.86 + 0.26 * pick) * g.x * (1.0 - 0.45 * gap);
    tint = mix(vec3(1.0), vec3(1.05, 0.98, 0.9), hash(vec2(pick, 4.0)));
    height = -0.0012 * (1.0 - smoothstep(0.0, 0.005, seam)) - 0.00018 * g.y;
    rough = 0.2 + 0.16 * g.z + 0.1 * noise(uv * 3.0); coat = 0.05;
  } else if (m == 4) { // joinery: the grain stands upright on doors and runs along tops
    vec3 g = oak(uv, hash(vec2(floor(uv.x / 0.4), 5.0)));
    // white paint hides the grain: it shows only faintly, if at all
    float painted = smoothstep(0.68, 0.84, dot(base, vec3(0.333))) * (1.0 - smoothstep(0.1, 0.22, max(base.r, max(base.g, base.b)) - min(base.r, min(base.g, base.b))));
    tone = mix(g.x, 1.0, 0.93 * painted); height = -0.00022 * g.y * (1.0 - 0.85 * painted); rough = 0.34 + 0.2 * g.z * (1.0 - painted);
  } else if (m == 2 || m == 16 || m == 17) {
    float s = m == 2 ? 0.3 : m == 16 ? 0.6 : 0.8;
    vec2 f = fract(uv / s), id = floor(uv / s);
    float edge = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * s, grout = 1.0 - smoothstep(0.0015, 0.003, edge);
    tone = (0.95 + 0.08 * hash(id) + 0.08 * (fbm(uv * 9.0 + hash(id) * 30.0) - 0.5)) * (1.0 - 0.2 * grout);
    if (m == 17) tone -= 0.14 * smoothstep(0.975, 1.0, abs(sin(uv.x * 2.3 + uv.y * 1.3 + fbm(uv * 1.3 + id) * 5.0)));
    height = -0.0012 * (1.0 - smoothstep(0.0, 0.006, edge)) + 0.0001 * fbm(uv * 40.0);
    rough = grout > 0.5 ? 0.8 : m == 17 ? 0.06 : 0.3;
  } else if (m == 19) { // marble: a few long veins with finer ones branching off
    float warp = fbm(uv * 1.3 + where.y * 0.7) * 5.0 + fbm(uv * 6.0) * 0.9;
    float wide = 1.0 - smoothstep(0.0, 0.16, abs(sin(uv.x * 1.3 + uv.y * 2.1 + warp)));
    float fine = 1.0 - smoothstep(0.0, 0.05, abs(sin(uv.x * 3.7 - uv.y * 2.3 + warp * 1.7)));
    tone = 1.0 - 0.14 * wide * fbm(uv * 4.0) - 0.22 * fine * noise(uv * 2.5 + 4.0) - 0.04 * fbm(uv * 30.0);
    rough = 0.07; coat = 0.05;
  } else if (m == 3 || m == 5 || m == 12 || m == 23) { // cloth and pile: a fine weave
    float weave = sin(uv.x * 1500.0) * sin(uv.y * 1500.0);
    tone = 0.92 + 0.12 * fbm(uv * 130.0) + 0.03 * weave;
    height = 0.0005 * fbm(uv * 150.0) + 0.0001 * weave; rough = 0.95; coat = 0.015;
  } else if (m == 6) { metal = 1.0; rough = 0.3; tone = 0.95 + 0.1 * noise(uv * vec2(3.0, 300.0)); }
  else if (m == 7) { rough = 0.09; coat = 0.05; height = 0.00006 * noise(uv * 25.0); }
  else if (m == 9 || m == 13) { tone = 0.86 + 0.28 * fbm(uv * 14.0); height = 0.002 * fbm(uv * 22.0); }
  else if (m == 20) { tone = 0.9 + 0.2 * fbm(uv * 60.0); height = 0.00035 * noise(uv * 260.0); rough = 0.42; }
  else if (m == 44) { tone = 0.95 + 0.1 * fbm(uv * 1.7) * fbm(uv * 7.0 + 3.0); height = 0.0011 * fbm(uv * 14.0) + 0.0003 * noise(uv * 90.0); rough = 0.85; }
  else if (m >= 32 && m <= 41) { tone = 0.72 + 0.56 * fbm(uv * 28.0) * (0.6 + 0.8 * fbm(uv * 1.6 + 5.0)); height = 0.006 * fbm(uv * 24.0); rough = 0.95; }
  else { height = 0.00012 * noise(uv * 130.0); rough = 0.6; } // paint: the faint stipple a roller leaves
  albedo = clamp(base * tone * tint, 0.0, 0.86);
}
/* A photograph, "span" metres across, seen from "far" metres: a smaller copy the further off, so it never sparkles. */
vec3 photo(int which, vec2 at, float span, float far) {
  return textureLod(uPhoto, vec3(at / span, float(which)), max(log2(far * grain * 1024.0 / span), 0.0)).rgb;
}
/* The surfaces out of doors, from photographs of the real things, toned to the colour each was given. Which
   picture and where on it is settled first and it is read in one place: each place it is read from makes the
   shader much slower to build. */
vec3 outside(int m, vec3 where, vec3 n, vec3 tone, float far, out float height, out float rough) {
  vec2 p = where.xz, at = p;
  float along = abs(n.x) > abs(n.z) ? where.z : where.x, span = 1.0;
  int which = -1;
  if (m == 32 || m == 40) { which = 0; span = 1.7; }
  else if (m == 33) { which = 1; span = 3.4; }
  else if (m == 34) { which = 2; span = 2.2; }
  else if (m == 35) {
    float slope = length(n.xz);
    vec2 t = slope > 0.02 ? vec2(-n.z, n.x) / slope : vec2(1.0, 0.0);
    which = 3; span = 2.0; at = vec2(dot(p, t), -where.y / max(slope, 0.25));
  }
  else if (m == 37) { which = 4; span = 2.4; }
  else if (m == 38) { which = 5; span = 1.6; }
  else if (m == 39) { which = 6; span = 3.1; }
  else if (m == 41) { which = 7; at = vec2((where.x + where.z) * 1.4, where.y * 0.8); }
  else if (m == 36) { which = 9; span = 1.4; at = vec2(along, -(where.y - 0.43)); }
  else if (m == 13) { which = 10; span = 1.5; at = vec2(along, -where.y); }
  else if (m == 4) { which = 11; span = 1.4; at = abs(n.y) > 0.7 ? p.yx : vec2(where.y, along); }
  height = 0.0; rough = 0.9;
  if (which < 0) { rough = 0.6; return tone; }
  vec3 s = textureLod(uPhoto, vec3(at / span, float(which)), max(log2(far * grain * 1024.0 / span), 0.0)).rgb;
  vec3 wide = vec3(1.0 + (noise(p * 0.13) - 0.5) * 0.22 + (noise(p * 0.9 + 7.0) - 0.5) * 0.1); // so repeats never show
  float light_ = dot(s, vec3(0.3, 0.6, 0.1));
  if (which == 0) {
    vec3 turf = s * (0.82 + 0.36 * noise(p * 0.55 + 3.0));
    vec3 lean = m == 40 ? tone / vec3(0.268, 0.359, 0.159) * 0.58 : mix(vec3(1.0), tone / vec3(0.57, 0.67, 0.41), 0.6) * 1.02;
    height = 0.03 * light_; // blades standing up off the soil
    return turf * lean * mix(vec3(0.9, 0.95, 0.86), vec3(1.12, 1.08, 0.96), noise(p * 0.31)) * wide;
  }
  if (which == 1) { height = 0.004 * s.g; return mix(vec3(0.355, 0.352, 0.332), s, 0.6) * tone / 0.39 * 0.9 * wide; }
  if (which == 2) { height = 0.002 * s.g; rough = 0.8; return tone * mix(vec3(1.0), s / vec3(0.524, 0.508, 0.495), 1.3) * 0.85 * wide; }
  if (which == 3) { height = 0.006 * s.g; return tone * s / 0.504 * 1.08 * wide; }
  if (which == 4) { height = 0.02 * s.r; return s * tone / vec3(0.6, 0.5, 0.39) * wide; }
  if (which == 5) { height = 0.012 * s.g; return s * tone / vec3(0.7, 0.68, 0.62) * 0.84 * wide; }
  if (which == 6) { height = 0.03 * fbm(p * 1.3); rough = 0.55; return tone * mix(vec3(1.0), s / 0.65, 0.7) * 0.93; }
  if (which == 7) { height = 0.01 * s.r; return tone * mix(vec3(1.0), s / vec3(0.373, 0.336, 0.25), 0.9); }
  if (which == 9) { height = 0.008 * light_; rough = 0.65; return tone * (1.0 + (light_ / 0.755 - 1.0) * 1.5); }
  if (which == 10) { height = 0.02 * s.g; return s * mix(vec3(1.0), tone / vec3(0.62, 0.59, 0.54), 0.6); }
  height = 0.002 * s.g; rough = 0.7; return tone * mix(vec3(1.0), s / vec3(0.337, 0.271, 0.21), 0.75);
}
vec3 skyOf(vec3 d) {
  if (d.y < 0.0) return horizon * 0.22;
  vec3 c = mix(horizon, zenith, pow(d.y, 0.45));
  vec2 q = d.xz / (d.y + 0.18) * 1.2;
  float cloud = smoothstep(0.52, 0.8, fbm(q) * 0.7 + fbm(q * 3.0 + 9.0) * 0.3) * smoothstep(0.0, 0.2, d.y);
  return mix(c, horizon * 1.15, cloud * 0.7);
}
vec3 ball() { float z = rnd() * 2.0 - 1.0, a = 6.2831853 * rnd(), r = sqrt(1.0 - z * z); return vec3(r * cos(a), r * sin(a), z); }
mat3 basis(vec3 n) {
  vec3 t = normalize(abs(n.y) < 0.99 ? cross(vec3(0.0, 1.0, 0.0), n) : cross(vec3(1.0, 0.0, 0.0), n));
  return mat3(t, cross(n, t), n);
}
vec3 around(vec3 n) {
  float a = 6.2831853 * rnd(), r = sqrt(rnd());
  return basis(n) * vec3(cos(a) * r, sin(a) * r, sqrt(max(0.0, 1.0 - r * r)));
}
/* The GGX model Blender and the rest use: how tightly the tiny facets of a surface are aligned. */
float facets(float nh, float a) { float d = nh * nh * (a * a - 1.0) + 1.0; return a * a / (3.14159265 * d * d); }
float shadowing(float nx, float a) { return 2.0 * nx / (nx + sqrt(a * a + (1.0 - a * a) * nx * nx)); }
vec3 fresnel(vec3 f0, float c) { return f0 + (1.0 - f0) * pow(1.0 - c, 5.0); }
/* Light going from direction l toward v off the surface, diffuse and shine together, times the cosine. */
vec3 reflected(vec3 v, vec3 l, vec3 n, vec3 diffuse, vec3 f0, float a) {
  float nl = dot(n, l), nv = max(dot(n, v), 1e-3);
  if (nl <= 0.0) return vec3(0.0);
  vec3 h = normalize(v + l);
  vec3 F = fresnel(f0, max(dot(v, h), 0.0));
  float D = facets(max(dot(n, h), 0.0), max(a, 0.02)), G = shadowing(nl, a) * shadowing(nv, a);
  return diffuse * (1.0 - F) * nl / 3.14159265 + F * min(D * G / (4.0 * nv), 40.0);
}
const vec3 WARM = vec3(1.0, 0.76, 0.52);
/* How much lamp "l" throws toward a point, before anything gets in the way. Weak ones shine only downward. */
float strength(vec4 l, vec3 p, vec3 n, out vec3 dir, out float dist) {
  vec3 to = l.xyz - p;
  float d2 = dot(to, to);
  dist = sqrt(d2); dir = to / max(dist, 1e-4);
  if (to.y > 3.2 || to.y < -0.5) return 0.0;
  float cone = l.w < 0.99 ? smoothstep(0.3, 0.92, dir.y) * 1.9 : 1.0;
  return l.w * cone * max(dot(n, dir) + 0.05, 0.0) / (d2 + 0.09);
}
/* Each of these picks somewhere to look for light, and says what it would bring if nothing is in the way. */
vec3 lampAim(vec3 p, vec3 v, vec3 n, vec3 diffuse, vec3 f0, float a, out vec3 l, out float far) {
  float total = 0.0, chosen = 0.0; int pick = -1;
  vec3 dir; float dist;
  l = n; far = 0.0;
  for (int i = 0; i < lampCount; i++) {
    float w = strength(lamps[i], p, n, dir, dist);
    total += w;
    if (w > 0.0 && rnd() * total < w) { pick = i; chosen = w; }
  }
  if (pick < 0) return vec3(0.0);
  vec3 to = lamps[pick].xyz + ball() * 0.08 - p;
  float d = length(to);
  l = to / d; far = d - 0.22; // the shade round the bulb is let through
  strength(lamps[pick], p, n, dir, dist);
  float falls = chosen / max(dot(n, dir) + 0.05, 1e-3);
  return WARM * reflected(v, l, n, diffuse, f0, a) * falls * (total / chosen) * 2.1 * lampPower;
}
/* Daylight, aimed through one of the windows. */
vec3 paneAim(vec3 p, vec3 v, vec3 n, vec3 diffuse, vec3 f0, float a, out vec3 l, out float far) {
  l = n; far = 0.0;
  if (paneCount == 0) return vec3(0.0);
  int i = min(int(rnd() * float(paneCount)), paneCount - 1) * 3;
  float r = sqrt(rnd()), s = rnd();
  vec3 at = panes[i] + panes[i + 1] * (r * (1.0 - s)) + panes[i + 2] * (r * s), face = cross(panes[i + 1], panes[i + 2]);
  vec3 to = at - p;
  float d2 = max(dot(to, to), 0.04);
  l = normalize(to);
  float solid = min(length(face) * 0.5 * abs(dot(normalize(face), l)) / d2, 2.5);
  if (dot(n, l) <= 0.0 || solid <= 0.0) return vec3(0.0);
  far = 200.0;
  return reflected(v, l, n, diffuse, f0, a) * skyOf(l) * solid * float(paneCount);
}
void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  seed = uint(pixel.x) * 1973u + uint(pixel.y) * 9277u + uint(frameNo) * 26699u + 1u;
  rnd(); rnd();
  vec2 jitter = mode == 1 ? vec2(0.5) : vec2(rnd(), rnd());
  vec2 q = (floor(gl_FragCoord.xy) + jitter) / size * 2.0 - 1.0;
  vec3 o = eye, d;
  if (upright > 0.5) { // as an architectural camera does: held level with the lens slid, so walls stand straight
    vec3 ahead = normalize(vec3(-back.x, 0.0, -back.z));
    float slide = -back.y / max(length(back.xz), 0.2);
    d = normalize(ahead + right * q.x * lens.x * lens.y + vec3(0.0, q.y * lens.y + slide, 0.0));
  } else d = normalize(right * q.x * lens.x * lens.y + up * q.y * lens.y - back);
  if (aperture > 0.0 && mode == 0) { // a lens with some width: sharp at the focus, soft away from it
    vec3 aim = o + d * focus;
    float a = 6.2831853 * rnd(), r = sqrt(rnd()) * aperture;
    o += right * cos(a) * r + up * sin(a) * r;
    d = normalize(aim - o);
  }
  vec3 light = vec3(0.0), through = vec3(1.0);
  bool sharp = true, aimed = false; // "aimed": the windows were already sampled from the last surface
  first = vec4(0.0); second = vec4(1.0);
  int bounce = 0;
  for (int leg = 0; leg < 40 && bounce < 6; leg++) {
    float t; int hit; vec2 bary;
    bool struck = trace(o, d, 400.0, false, t, hit, bary);
    if (sharp) { // a bulb seen directly, or in a shine
      for (int i = 0; i < lampCount; i++) {
        vec3 to = lamps[i].xyz - o;
        float along = dot(to, d);
        if (lamps[i].w > 0.4 && along > 0.0 && along < (struck ? t + 0.02 : 1e9) && dot(to, to) - along * along < (lamps[i].w < 0.99 ? 0.0036 : 0.0022)) { light += through * WARM * 14.0 * lampPower; break; }
      }
    }
    if (!struck) {
      if (!aimed || sharp) light += through * (skyOf(d) + (sharp ? sunLight * 12.0 * smoothstep(0.9993, 0.9997, dot(d, sunDir)) : vec3(0.0)));
      if (mode == 1) first = vec4(0.0, 0.0, 0.0, 1000.0);
      break;
    }
    vec3 v0 = cell(uTri, hit).xyz, e1 = cell(uTri, hit + 1).xyz, e2 = cell(uTri, hit + 2).xyz;
    vec3 flat_ = normalize(cross(e1, e2));
    vec3 n = normalize(cell(uTri, hit + 3).xyz * (1.0 - bary.x - bary.y) + cell(uTri, hit + 4).xyz * bary.x + cell(uTri, hit + 5).xyz * bary.y);
    if (dot(flat_, d) > 0.0) flat_ = -flat_;
    if (dot(n, flat_) < 0.0) n = -n;
    vec4 paint = cell(uTri, hit + 6);
    vec3 p = o + d * t;
    int stuff = int(paint.w + 0.5), worn = stuff / 1024, kind = (stuff / 128) % 8, m = stuff % 64;
    vec2 lean = n.xz; // which way a floor board's grain runs, before any bumps bend the normal
    if (kind == 5) { // a pane of glass: most light goes through, some is mirrored
      float mirrored = 0.07 + 0.93 * pow(1.0 - abs(dot(d, flat_)), 5.0);
      float spread = float(m % 32) / 20.0; // frosted and opal glass scatter what passes
      if (rnd() < mirrored) { d = reflect(d, flat_); o = p + flat_ * 0.002; sharp = true; aimed = false; bounce++; }
      else {
        through *= mix(vec3(1.0), paint.rgb, m >= 32 ? 0.85 : 0.12); o = p + d * 0.002;
        if (spread > 0.0) { d = normalize(d + (vec3(rnd(), rnd(), rnd()) - 0.5) * 2.4 * spread); sharp = false; aimed = false; }
      }
      continue;
    }
    bool leaf = photos == 1 && m == 42, outdoors = photos == 1 && (stuff / 64) % 2 == 1 && !leaf;
    vec3 foliage = vec3(0.0);
    if (leaf) {
      n = flat_;
      // the card's "normals" say where on the foliage picture it is: its lower half marks where there is leaf
      vec2 at_ = cell(uTri, hit + 3).xy * (1.0 - bary.x - bary.y) + cell(uTri, hit + 4).xy * bary.x + cell(uTri, hit + 5).xy * bary.y;
      bool hole = false;
      for (int k = 0; k < three - 1; k++) {
        vec3 found = textureLod(uPhoto, vec3(at_ + vec2(0.0, k == 0 ? 0.5 : 0.0), 8.0), 1.0).rgb;
        if (k == 1) foliage = found; else if (found.r < 0.4) { hole = true; break; }
      }
      if (hole) { o = p + d * 0.0006; continue; }
    }
    // the patch of surface, and its relief: the slope of its height bends the way it faces
    vec3 side = abs(flat_.y) > 0.5 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), flat_));
    if (abs(flat_.y) <= 0.5 && abs(side.x) + abs(side.z) < 0.5) side = vec3(1.0, 0.0, 0.0);
    vec3 other = abs(flat_.y) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
    vec2 uv = abs(flat_.y) > 0.5 ? p.xz : (abs(flat_.x) > abs(flat_.z) ? p.zy : p.xy);
    if (abs(flat_.y) <= 0.5) side = abs(flat_.x) > abs(flat_.z) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
    vec3 albedo = vec3(0.0); float height = 0.0, rough = 0.5, metal = 0.0, coat = 0.04;
    float rise[2]; rise[0] = 0.0; rise[1] = 0.0;
    int looks = bounce < 2 ? three : 1;
    for (int k = 0; k < looks; k++) {
      vec3 found; float h_, r_, m_, c_;
      vec2 shift = k == 1 ? vec2(0.0012, 0.0) : k == 2 ? vec2(0.0, 0.0012) : vec2(0.0);
      if (leaf) { // the leaves' own picture, deepened by the colour the card was given
        found = foliage * paint.rgb * 1.45;
        found = clamp(mix(vec3(dot(found, vec3(0.3, 0.6, 0.1))), found, 0.82), 0.0, 0.86); h_ = 0.0; r_ = 0.6; m_ = 0.0; c_ = 0.03;
      } else if (outdoors) {
        vec3 by = k == 1 ? side : k == 2 ? other : vec3(0.0);
        found = clamp(outside(m, p + by * 0.0012, flat_, paint.rgb, t, h_, r_), 0.0, 0.86); m_ = 0.0; c_ = 0.025;
      } else surface(m, kind, paint.rgb, p, uv + shift, lean, found, h_, r_, m_, c_);
      if (worn > 0 && !leaf) { // a library surface's own picture takes the place of the worked-out pattern
        vec2 at_ = vec2(cell(uTri, hit).w, cell(uTri, hit + 1).w) * (1.0 - bary.x - bary.y) + vec2(cell(uTri, hit + 2).w, cell(uTri, hit + 3).w) * bary.x + vec2(cell(uTri, hit + 4).w, cell(uTri, hit + 5).w) * bary.y;
        vec3 seen_ = textureLod(uLib, vec3(at_, float(worn - 1)), max(log2(t * grain * 512.0 / libTile[worn - 1]), 0.0)).rgb;
        found = clamp(paint.rgb * seen_ / libMean[worn - 1], 0.0, 0.86); h_ = 0.0;
      }
      if (k == 0) { albedo = found; height = h_; rough = r_; metal = m_; coat = c_; }
      else rise[k - 1] = h_;
    }
    if (looks > 1 && !leaf) n = normalize(n - side * clamp((rise[0] - height) / 0.0012, -1.2, 1.2) - other * clamp((rise[1] - height) / 0.0012, -1.2, 1.2));
    bool mirror = distance(paint.rgb, vec3(0.812, 0.839, 0.855)) < 0.004;
    if (mirror) { metal = 1.0; rough = 0.0; albedo = vec3(0.93); }
    vec3 v = -d;
    if (dot(n, v) < 0.02) n = normalize(n + v * (0.02 - dot(n, v)));
    vec3 base = pow(albedo, vec3(2.2));
    vec3 diffuse = base * (1.0 - metal), f0 = mix(vec3(coat), base, metal);
    float a = max(rough * rough, 0.002);
    float glow = 0.0;
    for (int i = 0; i < lampCount; i++) {
      vec3 to = lamps[i].xyz - p;
      if (lamps[i].w >= 0.99 && dot(to.xz, to.xz) < 0.16 && abs(to.y) < 0.3 && dot(albedo, vec3(0.333)) > 0.62 && abs(flat_.y) < 0.95) glow = 1.0;
    }
    if (mode == 1) { first = vec4(n, t); second = vec4(mirror ? vec3(1.0) : mix(base, vec3(1.0), max(glow, metal)), 1.0); return; }
    light += through * glow * WARM * 2.4 * lampPower;
    vec3 off = p + flat_ * 0.0015;
    if (rough > 0.025) { // light aimed for: the sun, the lamps and the windows
      vec3 gathered = vec3(0.0);
      for (int k = 0; k < three; k++) {
        vec3 l, brings; float far;
        if (k == 0) {
          l = normalize(sunDir + ball() * 0.012); far = 200.0;
          brings = dot(n, l) > 0.0 ? reflected(v, l, n, diffuse, f0, a) * sunLight : vec3(0.0);
          if (leaf && dot(n, l) <= 0.0) brings = diffuse * sunLight * -dot(n, l) * 0.2; // the sun glowing through a leaf
        } else if (k == 1) brings = lampAim(off, v, n, diffuse, f0, a, l, far);
        else brings = paneAim(off, v, n, diffuse, f0, a, l, far);
        if (far > 0.02 && max(brings.r, max(brings.g, brings.b)) > 1e-4) {
          float st; int sh; vec2 sb;
          if (!trace(leaf && dot(flat_, l) < 0.0 ? p - flat_ * 0.0015 : off, l, far, true, st, sh, sb)) gathered += brings;
        }
      }
      light += min(through * gathered, vec3(14.0));
    }
    // then on to wherever the light came from: off the shine, or off the body of the surface
    float nv = max(dot(n, v), 1e-3);
    float shine = metal > 0.5 ? 1.0 : clamp(fresnel(f0, nv).g * (1.0 - rough * 0.6), 0.03, 0.9);
    if (rnd() < shine) {
      // a facet picked from the ones that can be seen from here
      mat3 frame_ = basis(n);
      vec3 local = transpose(frame_) * v;
      vec3 vh = normalize(vec3(a * local.x, a * local.y, local.z));
      float len = dot(vh.xy, vh.xy);
      vec3 t1 = len > 0.0 ? vec3(-vh.y, vh.x, 0.0) / sqrt(len) : vec3(1.0, 0.0, 0.0), t2 = cross(vh, t1);
      float r = sqrt(rnd()), phi = 6.2831853 * rnd(), u1 = r * cos(phi), u2 = r * sin(phi), s = 0.5 * (1.0 + vh.z);
      u2 = (1.0 - s) * sqrt(1.0 - u1 * u1) + s * u2;
      vec3 nh = u1 * t1 + u2 * t2 + sqrt(max(0.0, 1.0 - u1 * u1 - u2 * u2)) * vh;
      vec3 h = frame_ * normalize(vec3(a * nh.x, a * nh.y, max(0.0, nh.z)));
      d = reflect(-v, h);
      if (dot(d, flat_) <= 0.0) d = reflect(d, flat_);
      through *= fresnel(f0, max(dot(v, h), 0.0)) * shadowing(max(dot(n, d), 1e-3), a) / shine;
      sharp = rough < 0.3; aimed = rough > 0.025 && !sharp;
    } else {
      d = around(n); if (dot(d, flat_) <= 0.0) d = reflect(d, flat_);
      through *= diffuse * (1.0 - fresnel(f0, nv)) / (1.0 - shine);
      sharp = false; aimed = true;
    }
    o = off; bounce++;
    if (bounce > 2) { // dim paths are dropped at random, and the rest counted for more
      float keep = clamp(max(through.r, max(through.g, through.b)), 0.08, 0.95);
      if (rnd() > keep) break;
      through /= keep;
    }
  }
  if (mode == 1) return;
  if (any(isnan(light)) || any(isinf(light))) light = vec3(0.0);
  vec4 held = texelFetch(uPrev, pixel, 0);
  first = vec4(mix(held.rgb, min(light, vec3(30.0)), 1.0 / float(frameNo + 1)), 1.0);
  second = vec4(0.0);
}`;

  /* Smooths the grain without blurring edges: neighbours count only when they are the same surface. The colour of
     the surface is divided out first, so wood grain and veins stay sharp. */
  const SMOOTH = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uLight, uShape, uPaint;
uniform float stride, choosy; uniform int pass_, last;
out vec4 colour;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), size = textureSize(uLight, 0) - 1;
  vec4 shape = texelFetch(uShape, p, 0);
  vec3 mine = texelFetch(uLight, p, 0).rgb;
  if (pass_ == 0) mine /= texelFetch(uPaint, p, 0).rgb + 0.02;
  if (shape.w > 999.0) { colour = vec4(last == 1 ? mine * (texelFetch(uPaint, p, 0).rgb + 0.02) : mine, 1.0); return; }
  float bright = dot(mine, vec3(0.3, 0.6, 0.1));
  vec3 sum = vec3(0.0); float total = 0.0;
  for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) {
    ivec2 at = clamp(p + ivec2(i, j) * int(stride), ivec2(0), size);
    vec4 other = texelFetch(uShape, at, 0);
    vec3 c = texelFetch(uLight, at, 0).rgb;
    if (pass_ == 0) c /= texelFetch(uPaint, at, 0).rgb + 0.02;
    float w = exp(-float(i * i + j * j) * 0.22) * pow(max(dot(shape.xyz, other.xyz), 0.0), 40.0)
      * exp(-abs(shape.w - other.w) * 30.0 / (0.3 + shape.w * stride * 0.25))
      * exp(-abs(dot(c, vec3(0.3, 0.6, 0.1)) - bright) / (choosy * (bright + 0.15)));
    sum += c * w; total += w;
  }
  vec3 out_ = total > 0.0 ? sum / total : mine;
  if (last == 1) out_ *= texelFetch(uPaint, p, 0).rgb + 0.02;
  colour = vec4(out_, 1.0);
}`;

  const SHOW = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D uLight; uniform float exposure; uniform vec2 size; uniform vec3 balance;
out vec4 colour;
/* The AgX film curve Blender uses: bright things roll off softly instead of clipping to flat yellow or white. */
vec3 film(vec3 c) {
  c = mat3(0.842479, 0.0423282, 0.0423756, 0.0784336, 0.878469, 0.0784336, 0.0792237, 0.0791661, 0.879143) * c;
  c = clamp((log2(max(c, vec3(1e-10))) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 c2 = c * c, c4 = c2 * c2;
  c = 15.5 * c4 * c2 - 40.14 * c4 * c + 31.96 * c4 - 6.868 * c2 * c + 0.4298 * c2 + 0.1191 * c - 0.00232;
  // the look on top: a touch more contrast and colour, as a finished photograph has
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = pow(max(c, vec3(0.0)), vec3(1.22));
  c = l + 1.22 * (c - pow(l, 1.22)) + (pow(l, 1.22) - l);
  c = mat3(1.19687, -0.0528968, -0.0529716, -0.0980208, 1.15190, -0.0980434, -0.0990297, -0.0989611, 1.15107) * c;
  return clamp(c, 0.0, 1.0);
}
void main() {
  ivec2 here = ivec2(gl_FragCoord.xy), most = ivec2(size) - 1;
  vec3 c = texelFetch(uLight, here, 0).rgb;
  // a soft halo round bright lamps and windows, gathered smoothly from their surroundings
  vec3 glow = vec3(0.0); float total = 0.0;
  int reach = max(1, int(size.x / 600.0));
  for (int i = -6; i <= 6; i++) for (int j = -6; j <= 6; j++) {
    float w = exp(-float(i * i + j * j) * 0.09);
    glow += max(texelFetch(uLight, clamp(here + ivec2(i, j) * reach * 2, ivec2(0), most), 0).rgb * exposure - 2.0, 0.0) * w; total += w;
  }
  c = c * exposure + min(glow / total, vec3(4.0)) * 0.16;
  c = film(c * balance);
  vec2 q = gl_FragCoord.xy / size - 0.5;
  c *= 1.0 - 0.2 * dot(q, q);
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  colour = vec4(c, 1.0);
}`;

  /* Starts tracing into `canvas` (already sized). `scene` is { lists, lamps, eye, right, up, back, fov, sun }.
     `tell(samples, done)` is called as it goes. Returns { stop }. Throws if the browser cannot do it. */
  function start(canvas, scene, tell, { samples = 300, time = 'evening', lampsAt = 1, bright = 1, aperture = 0, upright = true, photos = null, library = null } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('This browser cannot render photos. Update it, or try Chrome or Safari on a newer device.');
    const pictures = photos && photos.length === PHOTOS.length && photos.every(Boolean) ? photos : null;
    const picked = gather(scene.lists, scene.eye, 45, !!pictures);
    if (!picked.count) throw new Error('There is nothing to photograph yet. Draw a room first.');
    const boxes = tree(picked.tri);
    const day = scene.day ? siteTime(scene.day) : TIMES[time] || TIMES.evening, sunDir = day.sun.map((v) => v / Math.hypot(...day.sun));
    // every lamp of a planned house if the graphics chip has room for them
    const room = Math.max(64, Math.min(128, gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) - 96));
    const windows = portals(picked, scene.eye), paneData = new Float32Array(216);
    windows.forEach((w, i) => paneData.set([...w.from, ...w.e1, ...w.e2], i * 9));
    const level = upright && Math.abs(scene.back[1]) < 0.5;
    const focus = aperture > 0 ? reachOf(picked, scene.eye, scene.back.map((v) => -v)) : 1;

    const texture = (w, h, data) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data);
      return t;
    };
    const table = (texels, fill) => {
      const rows = Math.max(1, Math.ceil(texels / WIDE));
      if (rows > gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw new Error('This plan is too big to photograph on this device. Show one floor only and try again.');
      const data = new Float32Array(rows * WIDE * 4);
      fill(data);
      return texture(WIDE, rows, data);
    };
    // the library surfaces' pictures: which one each triangle wears, and where on it its corners fall
    const looks = library ? library.looks.filter((l, i) => library.images[i]) : [];
    const images = library ? library.images.filter(Boolean) : [];
    const worn = looks.length ? scene.lists.map((v) => root.MatPics.assign(v, looks)) : null;
    const tris = table(picked.count * TEXELS, (data) => {
      const { tri, rest } = picked;
      boxes.order.forEach((from, to) => {
        const at = to * TEXELS * 4, a = from * 9, r = from * 13;
        for (let k = 0; k < 3; k++) {
          data[at + k] = tri[a + k];
          data[at + 4 + k] = tri[a + 3 + k] - tri[a + k];
          data[at + 8 + k] = tri[a + 6 + k] - tri[a + k];
          data[at + 12 + k] = rest[r + k]; data[at + 16 + k] = rest[r + 3 + k]; data[at + 20 + k] = rest[r + 6 + k];
          data[at + 24 + k] = rest[r + 9 + k];
        }
        data[at + 27] = rest[r + 12];
        if (!worn) return;
        const { slot, uv } = worn[picked.from[from * 2]], t = picked.from[from * 2 + 1];
        if (!slot[t]) return;
        data[at + 27] += 1024 * slot[t];
        // the spare fourth number of the six texels before carries the corners' coordinates
        [3, 7, 11, 15, 19, 23].forEach((spare, k) => { data[at + spare] = uv[t * 6 + k]; });
      });
    });
    const nodes = table(boxes.count * 2, (data) => data.set(boxes.nodes));

    const program = (source) => {
      const p = gl.createProgram();
      for (const [kind, text] of [[gl.VERTEX_SHADER, QUAD], [gl.FRAGMENT_SHADER, source]]) {
        const s = gl.createShader(kind);
        gl.shaderSource(s, text);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Photo rendering could not start: ${gl.getShaderInfoLog(s)}`);
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, 'position');
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Photo rendering could not start: ${gl.getProgramInfoLog(p)}`);
      const where = new Map();
      return { use: () => gl.useProgram(p), at: (name) => { if (!where.has(name)) where.set(name, gl.getUniformLocation(p, name)); return where.get(name); } };
    };
    const tracer = program(TRACE.replace('lamps[64]', `lamps[${room}]`)), smoother = program(SMOOTH), shower = program(SHOW);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const w = canvas.width, h = canvas.height;
    const target = (images) => {
      const frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      images.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
      gl.drawBuffers(images.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      return { frame, image: images[0], images };
    };
    const plane = () => texture(w, h, null);
    const sums = [target([plane(), plane()]), target([plane(), plane()])], look = target([plane(), plane()]), cleaned = [target([plane()]), target([plane()])];
    const bind = (program_, name, unit, image) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, image); gl.uniform1i(program_.at(name), unit); };

    const lamps = new Float32Array(room * 4);
    const near = (l) => Math.hypot(l[0] - scene.eye[0], (l[1] - scene.eye[1]) * 2, l[2] - scene.eye[2]);
    const lit = [...scene.lamps].sort((a, b) => near(a) - near(b)).slice(0, room);
    lit.forEach((l, i) => lamps.set(l, i * 4));

    const dots = new Uint8Array(65536);
    for (let i = 0, n = 12345; i < 65536; i++) { n = (n * 48271) % 2147483647; dots[i] = n & 255; }
    const speckle = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, speckle);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, dots);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    // the library pictures, a stack of their own, and each one's average colour
    const shelf = gl.createTexture(), side = looks.length ? 512 : 1, means = new Float32Array(48).fill(1);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, shelf);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(side) + 1, gl.RGBA8, side, side, Math.max(1, looks.length));
    if (looks.length) {
      const sheet = document.createElement('canvas'), pen = (sheet.width = sheet.height = side, sheet.getContext('2d'));
      images.forEach((image, i) => {
        pen.drawImage(image, 0, 0, side, side);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, side, side, 1, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
        means.set(looks[i].mean, i * 3);
      });
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, looks.length ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    const spans = new Float32Array(16).fill(1);
    looks.forEach((look, i) => { spans[i] = look.tile; });

    // the photographs, one on each leaf of a stack, all the same size
    const album = gl.createTexture(), layers = pictures ? PHOTOS.length : 1, across = pictures ? 1024 : 1;
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, album);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(across) + 1, gl.RGBA8, across, across, layers);
    if (pictures) {
      const sheet = document.createElement('canvas'), pen = (sheet.width = sheet.height = across, sheet.getContext('2d'));
      pictures.forEach((picture, i) => {
        pen.drawImage(picture, 0, 0, across, across);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, across, across, 1, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
      });
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, pictures ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);

    const setUp = () => {
      tracer.use();
      bind(tracer, 'uTri', 0, tris);
      bind(tracer, 'uNode', 1, nodes);
      bind(tracer, 'uNoise', 3, speckle);
      gl.activeTexture(gl.TEXTURE4);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, album);
      gl.uniform1i(tracer.at('uPhoto'), 4);
      gl.uniform1i(tracer.at('uLib'), 5); gl.uniform3fv(tracer.at('libMean[0]'), means); gl.uniform1fv(tracer.at('libTile[0]'), spans);
      gl.uniform1i(tracer.at('photos'), pictures ? 1 : 0);
      gl.uniform1f(tracer.at('grain'), (2 * Math.tan(scene.fov || 0.35)) / h);
      for (const name of ['eye', 'right', 'up', 'back']) gl.uniform3fv(tracer.at(name), scene[name]);
      gl.uniform3fv(tracer.at('sunDir'), sunDir);
      gl.uniform3fv(tracer.at('sunLight'), day.light);
      gl.uniform3fv(tracer.at('zenith'), day.zenith);
      gl.uniform3fv(tracer.at('horizon'), day.horizon);
      gl.uniform3fv(tracer.at('panes[0]'), paneData);
      gl.uniform1i(tracer.at('paneCount'), windows.length);
      gl.uniform1i(tracer.at('three'), 3);
      gl.uniform1f(tracer.at('lampPower'), day.lamps * lampsAt);
      gl.uniform1f(tracer.at('aperture'), aperture);
      gl.uniform1f(tracer.at('focus'), focus);
      gl.uniform1f(tracer.at('upright'), level ? 1 : 0);
      gl.uniform2f(tracer.at('size'), w, h);
      gl.uniform2f(tracer.at('lens'), w / h, Math.tan(scene.fov || 0.35));
      gl.uniform4fv(tracer.at('lamps[0]'), lamps);
      gl.uniform1i(tracer.at('lampCount'), lit.length);
    };

    const TILE = 96, tiles = [];
    for (let y = 0; y < h; y += TILE) for (let x = 0; x < w; x += TILE) tiles.push([x, y]);
    let done = 0, tile = 0, stopped = false, shaped = false, batch = 1, exposure = 0, request = 0, latest = null;
    const one = new Float32Array(4);
    /* Waits for the card to finish, so that no more is asked of it than it can do between two screen frames. */
    const settle = (frame) => { gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, one); };

    const present = () => {
      gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0, 0, w, h);
      smoother.use();
      let from = sums[done % 2].image;
      const passes = done < 24 ? 5 : done < 96 ? 3 : 2;
      for (let i = 0; i < passes; i++) {
        const to = cleaned[i % 2];
        gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
        bind(smoother, 'uLight', 0, from);
        bind(smoother, 'uShape', 1, look.images[0]);
        bind(smoother, 'uPaint', 2, look.images[1]);
        gl.uniform1f(smoother.at('stride'), 1 << i);
        gl.uniform1f(smoother.at('choosy'), Math.max(0.12, 2.2 / Math.sqrt(done)));
        gl.uniform1i(smoother.at('pass_'), i === 0 ? 0 : 1);
        gl.uniform1i(smoother.at('last'), i === passes - 1 ? 1 : 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        from = to.image;
      }
      // open the shutter to suit the room: the middle tone of a scatter of spots across the picture
      if (done <= 8 || done % 32 === 0) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, sums[done % 2].frame);
        const logs = [];
        for (let i = 1; i < 10; i++) for (let j = 1; j < 8; j++) {
          gl.readPixels(Math.floor((w * i) / 10), Math.floor((h * j) / 8), 1, 1, gl.RGBA, gl.FLOAT, one);
          logs.push(Math.log(0.01 + 0.3 * one[0] + 0.6 * one[1] + 0.1 * one[2]));
        }
        // (night is left a little darker than day, as it is to the eye)
        exposure = Math.max(0.25, Math.min(4, ((scene.day ? day.night : time === 'night') ? 0.17 : 0.27) / Math.exp(logs.reduce((a, b) => a + b, 0) / logs.length)));
      }
      latest = from;
      show();
    };
    /* Draws what has been gathered, at the brightness asked for: that can change without starting again. */
    const show = () => {
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      shower.use();
      bind(shower, 'uLight', 0, latest);
      gl.uniform1f(shower.at('exposure'), exposure * bright);
      gl.uniform2f(shower.at('size'), w, h);
      gl.uniform3fv(shower.at('balance'), day.balance);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const step = () => {
      if (stopped || gl.isContextLost()) { if (!stopped) tell(done, true, 'The browser stopped the rendering. Close this and try again.'); return; }
      setUp();
      gl.viewport(0, 0, w, h);
      gl.enable(gl.SCISSOR_TEST);
      // the shape and colour of what each dot of the picture shows, once, to guide the smoothing
      const write = shaped ? sums[(done + 1) % 2] : look;
      gl.bindFramebuffer(gl.FRAMEBUFFER, write.frame);
      bind(tracer, 'uPrev', 2, shaped ? sums[done % 2].image : sums[0].image);
      gl.uniform1i(tracer.at('mode'), shaped ? 0 : 1);
      gl.uniform1i(tracer.at('frameNo'), done);
      const started = performance.now();
      let drawn = 0;
      for (; drawn < batch && tile < tiles.length; drawn++, tile++) {
        gl.scissor(tiles[tile][0], tiles[tile][1], TILE, TILE);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      settle(write.frame);
      const each = (performance.now() - started) / Math.max(1, drawn);
      batch = Math.max(1, Math.min(tiles.length, Math.round(60 / Math.max(each, 0.5))));
      if (tile >= tiles.length) {
        tile = 0;
        if (!shaped) shaped = true;
        else {
          done++;
          if (done <= 4 || done % 4 === 0 || done === samples) present();
          tell(done, done >= samples);
        }
      }
      if (done < samples) request = requestAnimationFrame(step);
    };
    request = requestAnimationFrame(step);
    const brighten = (value) => { bright = value; if (latest && !stopped && !gl.isContextLost()) show(); };
    return { total: samples, brighten, stop: () => { stopped = true; cancelAnimationFrame(request); gl.getExtension('WEBGL_lose_context')?.loseContext(); }, triangles: picked.count };
  }

  const api = { start, tree, gather, portals, reachOf, siteTime, TIMES, PHOTOS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Raytrace = api;
})(typeof self !== 'undefined' ? self : this);
