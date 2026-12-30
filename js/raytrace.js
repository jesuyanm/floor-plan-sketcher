/* A still photograph of the 3D view, traced ray by ray on this device: sunlight and sky through the windows, warm
   lamps, shadows, light bouncing from surface to surface and sheen on polished things. It starts grainy and clears
   as it goes. Nothing is sent anywhere. */
(function (root) {
  'use strict';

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

  /* The triangles worth tracing, out of the view's lists of corners (ten numbers each: place, normal, colour, and
     1 + material for solid things). Glass is left out so light passes it; leaf cards are cut-out pictures and are
     left out too, as is anything a long way off. */
  function gather(lists, eye, reach = 45) {
    let most = 0;
    for (const v of lists) most += v.length / 30;
    const tri = new Float32Array(most * 9), rest = new Float32Array(most * 13);
    let n = 0;
    for (const v of lists) {
      for (let i = 0; i + 29 < v.length; i += 30) {
        const a = v[i + 9];
        if (a < 0.999) continue;
        const stuff = Math.floor(a - 0.5);
        if (stuff % 64 === 42) continue;
        if (Math.hypot(v[i] - eye[0], v[i + 2] - eye[2]) > reach) continue;
        for (let c = 0; c < 3; c++) {
          for (let k = 0; k < 3; k++) { tri[n * 9 + c * 3 + k] = v[i + c * 10 + k]; rest[n * 13 + c * 3 + k] = v[i + c * 10 + 3 + k]; }
        }
        rest[n * 13 + 9] = v[i + 6]; rest[n * 13 + 10] = v[i + 7]; rest[n * 13 + 11] = v[i + 8]; rest[n * 13 + 12] = stuff;
        n++;
      }
    }
    return { tri: tri.subarray(0, n * 9), rest: rest.subarray(0, n * 13), count: n };
  }

  const QUAD = `#version 300 es
in vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

  const TRACE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uTri, uNode, uPrev;
uniform vec3 eye, right, up, back, sunDir;
uniform vec2 size, lens;
uniform vec4 lamps[64];
uniform int lampCount, frameNo, mode;
uniform float indoors;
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
/* The nearest triangle along the ray, or with "any" set, whether there is one at all. */
bool trace(vec3 o, vec3 d, float far, bool any, out float t, out int hit, out vec2 bary) {
  vec3 inv = 1.0 / (d + vec3(1e-9));
  int stack[32]; int sp = 0, node = 0;
  t = far; hit = -1; bary = vec2(0.0);
  for (int step = 0; step < 600; step++) {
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
        if (x > 1e-4 && x < t) { t = x; hit = base; bary = vec2(u, v); if (any) return true; }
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
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/* Figure in wood: long streaks of darker and lighter growth, running along y. */
float grain(vec2 p, float board) {
  float warp = noise(vec2(p.x * 9.0, p.y * 1.3) + board * 17.0) * 1.8;
  float rings = sin(p.x * 95.0 + warp * 7.0 + board * 40.0);
  return 0.9 + 0.17 * noise(vec2(p.x * 38.0 + warp * 3.0, p.y * 1.7 + board * 9.0)) + 0.05 * rings * noise(p * vec2(6.0, 1.0)) + 0.06 * (noise(p * vec2(260.0, 14.0)) - 0.5);
}
/* What a surface is made of: its colour here, how rough it is and whether it is metal. */
void stuffOf(int m, vec3 base, vec3 where, vec3 n, out vec3 albedo, out float rough, out float metal) {
  vec2 uv = abs(n.y) > 0.5 ? where.xz : (abs(n.x) > abs(n.z) ? where.zy : where.xy);
  float tone = 1.0; rough = 0.8; metal = 0.0;
  if (m == 1) { // chevron boards
    float col = floor(uv.x / 0.45), across = uv.x - col * 0.45;
    float v = uv.y + (mod(col, 2.0) < 0.5 ? across : 0.45 - across), row = floor(v / 0.13), board = hash(vec2(col, row));
    float seam = (fract(v / 0.13) * 0.13 < 0.0025 || across < 0.0025) ? 1.0 : 0.0;
    tone = (0.92 + 0.13 * board) * mix(1.0, grain(vec2(v, across), board), 0.7) * (1.0 - 0.25 * seam); rough = 0.22;
  } else if (m == 15) { // herringbone
    vec2 p = vec2(uv.x + uv.y, uv.y - uv.x) * 0.7071 / 0.09, c = floor(p), f = fract(p);
    float k = mod(c.x - c.y, 8.0), flat_ = step(k, 3.5);
    vec2 board = flat_ > 0.5 ? vec2(c.x - k, c.y) : vec2(c.x, c.y - (7.0 - k) + 101.0);
    float side = flat_ > 0.5 ? f.y : f.x, end_ = flat_ > 0.5 ? (k < 0.5 ? f.x : 1.0) : (k > 6.5 ? f.y : 1.0);
    float seam = (side < 0.03 || end_ < 0.03) ? 1.0 : 0.0, pick = hash(board);
    tone = (0.9 + 0.17 * pick) * mix(1.0, grain((flat_ > 0.5 ? p.yx : p) * 0.09, pick), 0.75) * (1.0 - 0.25 * seam); rough = 0.22;
  } else if (m == 18) { // long planks
    float row = floor(uv.x / 0.19), along = uv.y / 1.8 + hash(vec2(row, 3.0)), pick = hash(vec2(row, floor(along)));
    float seam = (fract(uv.x / 0.19) * 0.19 < 0.0025 || fract(along) * 1.8 < 0.0025) ? 1.0 : 0.0;
    tone = (0.89 + 0.2 * pick) * grain(uv, pick) * (1.0 - 0.2 * seam); rough = 0.24;
  } else if (m == 4) { // joinery: grain stands upright on doors and runs along tops
    tone = grain(uv, floor(uv.x / 0.45) * 0.13); rough = 0.38;
  } else if (m == 2 || m == 16 || m == 17) {
    float s = m == 2 ? 0.3 : m == 16 ? 0.6 : 0.8;
    vec2 f = fract(uv / s), id = floor(uv / s);
    tone = (0.96 + 0.07 * hash(id)) * ((f.x < 0.008 || f.y < 0.008) ? 0.84 : 1.0) + 0.05 * (noise(uv * 7.0) - 0.5);
    if (m == 17) tone -= 0.12 * smoothstep(0.985, 1.0, abs(sin(uv.x * 2.3 + uv.y * 1.3 + noise(uv * 1.3) * 2.4)));
    rough = m == 17 ? 0.08 : 0.28;
  } else if (m == 19) {
    float warp = noise(uv * 1.6 + where.y * 0.7) * 1.3 + noise(uv * 7.0) * 0.2;
    tone = 1.0 - 0.24 * smoothstep(0.989, 1.0, abs(sin(uv.x * 2.1 + uv.y * 2.9 + warp * 2.6))) * noise(uv * 3.0 + 4.0) - 0.05 * smoothstep(0.9, 1.0, abs(sin(uv.x * 1.1 - uv.y * 1.7 + warp * 1.8)));
    rough = 0.1;
  } else if (m == 3 || m == 5 || m == 12 || m == 23) { tone = 0.93 + 0.14 * noise(uv * 190.0); rough = 0.95; }
  else if (m == 6) { metal = 1.0; rough = 0.3; tone = 0.96 + 0.08 * noise(uv * vec2(3.0, 300.0)); }
  else if (m == 7) rough = 0.12;
  else if (m == 20) { tone = 0.9 + 0.2 * noise(uv * 30.0); rough = 0.45; }
  else if (m == 44) { tone = 0.95 + 0.1 * noise(uv * 2.2) * noise(uv * 9.0 + 3.0); rough = 0.9; }
  else if (m >= 32 && m <= 41) tone = 0.82 + 0.36 * noise(uv * 30.0) * noise(uv * 2.0 + 5.0) + 0.1;
  albedo = clamp(base * tone, 0.0, 0.82);
}
vec3 sky(vec3 d) {
  if (d.y < 0.0) return vec3(0.28, 0.27, 0.24);
  return mix(vec3(0.95, 0.98, 1.02), vec3(0.42, 0.6, 0.95), pow(d.y, 0.55)) * 1.15;
}
vec3 around(vec3 n) {
  float a = 6.2831853 * rnd(), r = sqrt(rnd());
  vec3 t = normalize(abs(n.y) < 0.99 ? cross(vec3(0.0, 1.0, 0.0), n) : cross(vec3(1.0, 0.0, 0.0), n)), b = cross(n, t);
  return normalize(t * cos(a) * r + b * sin(a) * r + n * sqrt(max(0.0, 1.0 - r * r)));
}
vec3 ball() { float z = rnd() * 2.0 - 1.0, a = 6.2831853 * rnd(), r = sqrt(1.0 - z * z); return vec3(r * cos(a), r * sin(a), z); }
const vec3 WARM = vec3(1.0, 0.77, 0.54);
/* How much lamp "l" throws on a point, before anything gets in the way. Weak ones are pot lights, which shine down. */
float strength(vec4 l, vec3 p, vec3 n, out vec3 dir, out float dist) {
  vec3 to = l.xyz - p;
  float d2 = dot(to, to);
  dist = sqrt(d2); dir = to / max(dist, 1e-4);
  if (to.y > 3.2 || to.y < -0.5) return 0.0;
  float cone = l.w < 0.99 ? smoothstep(0.25, 0.9, dir.y) * 1.7 : 1.0;
  return l.w * cone * max(dot(n, dir), 0.0) / (d2 + 0.12);
}
vec3 lampLight(vec3 p, vec3 n) {
  float total = 0.0, chosen = 0.0; int pick = -1;
  vec3 dir; float dist;
  for (int i = 0; i < lampCount; i++) {
    float w = strength(lamps[i], p, n, dir, dist);
    total += w;
    if (w > 0.0 && rnd() * total < w) { pick = i; chosen = w; }
  }
  if (pick < 0) return vec3(0.0);
  vec3 spot = lamps[pick].xyz + ball() * 0.07, to = spot - p;
  float d = length(to); float t; int hit; vec2 bary;
  if (d > 0.24 && trace(p, to / d, d - 0.22, true, t, hit, bary)) return vec3(0.0); // the shade round the bulb is let through
  return WARM * total * 0.62;
}
void main() {
  ivec2 pixel = ivec2(gl_FragCoord.xy);
  seed = uint(pixel.x) * 1973u + uint(pixel.y) * 9277u + uint(frameNo) * 26699u + 1u;
  rnd(); rnd();
  vec2 jitter = mode == 1 ? vec2(0.5) : vec2(rnd(), rnd());
  vec2 q = (floor(gl_FragCoord.xy) + jitter) / size * 2.0 - 1.0;
  vec3 o = eye, d = normalize(right * q.x * lens.x * lens.y + up * q.y * lens.y - back);
  vec3 light = vec3(0.0), through = vec3(1.0);
  bool sharp = true;
  first = vec4(0.0); second = vec4(1.0);
  for (int bounce = 0; bounce < 4; bounce++) {
    float t; int hit; vec2 bary;
    bool struck = trace(o, d, 400.0, false, t, hit, bary);
    if (sharp) { // a bulb seen directly, or in a shine
      for (int i = 0; i < lampCount; i++) {
        vec3 to = lamps[i].xyz - o;
        float along = dot(to, d);
        if (along > 0.0 && along < (struck ? t + 0.02 : 1e9) && dot(to, to) - along * along < (lamps[i].w < 0.99 ? 0.0036 : 0.0025) && lamps[i].w > 0.4) { light += through * WARM * 9.0; break; }
      }
    }
    if (!struck) { light += through * sky(d) * (bounce == 0 ? 1.0 : 1.35); if (mode == 1 && bounce == 0) first = vec4(0.0, 0.0, 0.0, 1000.0); break; }
    vec3 v0 = cell(uTri, hit).xyz, e1 = cell(uTri, hit + 1).xyz, e2 = cell(uTri, hit + 2).xyz;
    vec3 flat_ = normalize(cross(e1, e2));
    vec3 n = normalize(cell(uTri, hit + 3).xyz * (1.0 - bary.x - bary.y) + cell(uTri, hit + 4).xyz * bary.x + cell(uTri, hit + 5).xyz * bary.y);
    if (dot(flat_, d) > 0.0) flat_ = -flat_;
    if (dot(n, flat_) < 0.0) n = -n;
    vec4 paint = cell(uTri, hit + 6);
    vec3 p = o + d * t;
    int stuff = int(paint.w + 0.5), m = stuff % 64;
    vec3 albedo; float rough, metal;
    stuffOf(m, paint.rgb, p, flat_, albedo, rough, metal);
    bool mirror = distance(paint.rgb, vec3(0.812, 0.839, 0.855)) < 0.004;
    if (mirror) { metal = 1.0; rough = 0.0; albedo = vec3(0.93); }
    vec3 base = pow(albedo, vec3(2.2));
    float glow = 0.0;
    for (int i = 0; i < lampCount; i++) {
      vec3 to = lamps[i].xyz - p;
      if (lamps[i].w >= 0.99 && dot(to.xz, to.xz) < 0.16 && abs(to.y) < 0.3 && dot(albedo, vec3(0.333)) > 0.62 && abs(flat_.y) < 0.95) glow = 1.0;
    }
    if (mode == 1) { first = vec4(n, t); second = vec4(mirror ? vec3(1.0) : mix(base, vec3(1.0), max(glow, metal)), 1.0); return; }
    light += through * glow * WARM * vec3(1.25, 1.3, 1.4);
    vec3 off = p + flat_ * 0.0015;
    float cosine = clamp(dot(-d, n), 0.0, 1.0);
    float f0 = mix(0.04, 0.9, metal), fresnel = f0 + (1.0 - f0) * pow(1.0 - cosine, 5.0);
    float shiny = metal > 0.5 ? 0.85 : clamp(fresnel * (1.0 - rough) * (1.0 - rough) * 1.6, 0.0, 0.9);
    if (rnd() < shiny) { // the reflection
      d = normalize(reflect(d, n) + ball() * rough * rough * 1.6);
      if (dot(d, flat_) <= 0.0) d = reflect(d, flat_);
      through *= metal > 0.5 ? base * 0.8 + 0.2 : vec3(1.0);
      sharp = rough < 0.45; o = off;
      continue;
    }
    vec3 gathered = vec3(0.0);
    // the sun, if nothing stands between
    vec3 toSun = normalize(sunDir + ball() * 0.02);
    float facing = dot(n, toSun);
    float st; int sh; vec2 sb;
    if (facing > 0.0 && !trace(off, toSun, 200.0, true, st, sh, sb)) gathered += vec3(3.1, 2.75, 2.3) * facing;
    gathered += lampLight(off, n);
    light += min(through * base * gathered, vec3(12.0));
    through *= base;
    d = around(n); if (dot(d, flat_) <= 0.0) d = reflect(d, flat_);
    o = off; sharp = false;
  }
  if (mode == 1) return;
  if (any(isnan(light))) light = vec3(0.0);
  vec4 held = texelFetch(uPrev, pixel, 0);
  first = vec4(mix(held.rgb, min(light, vec3(24.0)), 1.0 / float(frameNo + 1)), 1.0);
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
uniform sampler2D uLight; uniform float exposure; uniform vec2 size;
out vec4 colour;
void main() {
  vec3 c = texelFetch(uLight, ivec2(gl_FragCoord.xy), 0).rgb * exposure;
  // a soft halo round bright lamps, gathered smoothly from their surroundings
  vec3 glow = vec3(0.0); float total = 0.0;
  for (int i = -6; i <= 6; i++) for (int j = -6; j <= 6; j++) {
    ivec2 at = clamp(ivec2(gl_FragCoord.xy) + ivec2(i, j) * 2, ivec2(0), ivec2(size) - 1);
    float w = exp(-float(i * i + j * j) * 0.09);
    glow += max(texelFetch(uLight, at, 0).rgb * exposure - 2.0, 0.0) * w; total += w;
  }
  c += min(glow / total, vec3(3.0)) * 0.22;
  c *= vec3(0.955, 1.0, 1.085); // white balanced a little toward the lamps, as a camera would
  c = clamp((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  c = pow(c, vec3(1.0 / 2.2));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);
  vec2 q = gl_FragCoord.xy / size - 0.5;
  colour = vec4(c * (1.0 - 0.22 * dot(q, q)), 1.0);
}`;

  /* Starts tracing into `canvas` (already sized). `scene` is { lists, lamps, eye, right, up, back, fov, sun }.
     `tell(samples, done)` is called as it goes. Returns { stop }. Throws if the browser cannot do it. */
  function start(canvas, scene, tell, { samples = 220 } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('This browser cannot render photos. Update it, or try Chrome or Safari on a newer device.');
    const picked = gather(scene.lists, scene.eye);
    if (!picked.count) throw new Error('There is nothing to photograph yet. Draw a room first.');
    const boxes = tree(picked.tri);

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
    const tracer = program(TRACE), smoother = program(SMOOTH), shower = program(SHOW);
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

    const lamps = new Float32Array(256);
    const near = (l) => Math.hypot(l[0] - scene.eye[0], (l[1] - scene.eye[1]) * 2, l[2] - scene.eye[2]);
    const lit = [...scene.lamps].sort((a, b) => near(a) - near(b)).slice(0, 64);
    lit.forEach((l, i) => lamps.set(l, i * 4));

    const setUp = () => {
      tracer.use();
      bind(tracer, 'uTri', 0, tris);
      bind(tracer, 'uNode', 1, nodes);
      for (const name of ['eye', 'right', 'up', 'back']) gl.uniform3fv(tracer.at(name), scene[name]);
      gl.uniform3fv(tracer.at('sunDir'), scene.sun);
      gl.uniform2f(tracer.at('size'), w, h);
      gl.uniform2f(tracer.at('lens'), w / h, Math.tan(scene.fov || 0.35));
      gl.uniform4fv(tracer.at('lamps[0]'), lamps);
      gl.uniform1i(tracer.at('lampCount'), lit.length);
    };

    const TILE = 128, tiles = [];
    for (let y = 0; y < h; y += TILE) for (let x = 0; x < w; x += TILE) tiles.push([x, y]);
    let done = 0, tile = 0, stopped = false, shaped = false, batch = 1, exposure = 0, request = 0;
    const one = new Float32Array(4);
    /* Waits for the card to finish, so that no more is asked of it than it can do between two screen frames. */
    const settle = (frame) => { gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, one); };

    const present = () => {
      gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0, 0, w, h);
      smoother.use();
      let from = sums[done % 2].image;
      const passes = done < 24 ? 5 : done < 96 ? 4 : 3;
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
        exposure = Math.max(0.25, Math.min(3.5, 0.3 / Math.exp(logs.reduce((a, b) => a + b, 0) / logs.length)));
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      shower.use();
      bind(shower, 'uLight', 0, from);
      gl.uniform1f(shower.at('exposure'), exposure);
      gl.uniform2f(shower.at('size'), w, h);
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
    return { stop: () => { stopped = true; cancelAnimationFrame(request); gl.getExtension('WEBGL_lose_context')?.loseContext(); }, triangles: picked.count };
  }

  const api = { start, tree, gather };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Raytrace = api;
})(typeof self !== 'undefined' ? self : this);
