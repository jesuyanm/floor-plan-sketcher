/* Draws the solid shapes with WebGL and lets a finger or Pencil turn them. */
(function (root) {
  'use strict';

  /* Solid faces carry what they are made of in their alpha, as 1 + a number (see MATERIAL in mesh3d.js).
     The pattern is worked out from where the surface is in the world, so it never stretches. */
  const VERTEX = `
    attribute vec3 position; attribute vec3 normal; attribute vec4 colour; attribute vec2 libUv;
    uniform mat4 camera; uniform mat4 mirrorM; uniform mat4 lightCamera; uniform float plain; uniform vec4 paint; uniform vec3 sunDir;
    varying vec2 libAt;
    varying vec4 shade; varying vec3 where; varying vec3 facing; varying float stuff; varying vec3 albedo; varying vec4 lightAt;
    void main() {
      float solid = colour.a >= 1.0 ? 1.0 : 0.0;
      stuff = solid > 0.5 ? mod(floor(colour.a - 0.5), 128.0) : 0.0; // above 128 is for other renderers
      float alpha = solid > 0.5 ? 1.0 : colour.a;
      albedo = colour.rgb;
      libAt = libUv;
      shade = plain > 0.5 ? paint : vec4(colour.rgb, alpha);
      where = position;
      facing = normal;
      // nudged toward the sun, so a surface does not shadow itself
      lightAt = lightCamera * vec4(position + normal * (dot(normal, sunDir) < 0.0 ? -0.025 : 0.025), 1.0);
      gl_Position = camera * mirrorM * vec4(position, 1.0);
    }`;
  const SHADOW_VERTEX = `
    attribute vec3 position; attribute vec3 normal; attribute vec4 colour;
    uniform mat4 lightCamera;
    varying vec3 cut; // where on the foliage picture, for a leaf card
    void main() {
      float kind = colour.a >= 1.0 ? mod(floor(colour.a - 0.5), 128.0) : 0.0;
      cut = vec3(normal.xy, abs(kind - 106.0) < 0.5 ? 1.0 : 0.0);
      gl_Position = lightCamera * vec4(position, 1.0) + vec4(colour.rgb * 0.0, 0.0);
    }`;
  const SHADOW_FRAGMENT = `
    precision mediump float;
    varying vec3 cut;
    uniform sampler2D tFoliage;
    void main() {
      if (cut.z > 0.5 && texture2D(tFoliage, cut.xy + vec2(0.0, 0.5)).r < 0.4) discard;
      gl_FragColor = vec4(1.0);
    }`;
  /* Light and surface: the sun with soft shadows, sky light from every side, a sky reflection in anything glossy,
     small bumps in boards, tile, stone and cloth, then a film-like tone curve. */
  const FRAGMENT = (derivatives) => `
    ${derivatives ? '#extension GL_OES_standard_derivatives : enable' : ''}
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec4 shade; varying vec3 where; varying vec3 facing; varying float stuff; varying vec3 albedo; varying vec4 lightAt;
    uniform float sketch; uniform float standing; uniform vec4 lamps[LAMP_ROOM]; uniform int lampCount; uniform float shine; uniform float plain; uniform float tinted; uniform float finish; uniform vec3 eyeAt; uniform vec3 sunDir; uniform float fogFrom;
    // the hour: how the sun and the sky light differ from full daylight, and the colour far things fade into
    uniform vec3 sunTint; uniform vec3 fillTint; uniform vec3 haze;
    uniform sampler2D shadowMap; uniform float hasShadow; uniform float shadowSize;
    uniform vec4 clipPlane; uniform float clipOn; uniform sampler2D reflA; uniform sampler2D reflB; uniform sampler2D reflC; uniform vec4 planeA; uniform vec4 planeB; uniform vec4 planeC; uniform vec2 viewSize; uniform float reflOn;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    vec3 sky(vec3 d) {
      vec3 horizon = vec3(0.78, 0.83, 0.88), zenith = vec3(0.30, 0.48, 0.80), ground = vec3(0.26, 0.24, 0.22);
      return (d.y > 0.0 ? mix(horizon, zenith, pow(d.y, 0.55)) : mix(horizon * 0.8, ground, pow(-d.y, 0.45))) * fillTint;
    }
    float lit(float ndl) {
      if (hasShadow < 0.5) return 1.0;
      vec3 c = lightAt.xyz / lightAt.w * 0.5 + 0.5;
      if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
      float bias = 0.0004 + 0.0016 * (1.0 - ndl), seen = 0.0, step = 1.6 / shadowSize;
      for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) {
        float depth = texture2D(shadowMap, c.xy + vec2(float(i), float(j)) * step).r;
        seen += (c.z - bias > depth) ? 0.0 : 1.0;
      }
      return seen / 25.0;
    }
    float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float vn(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    uniform float photos;
    uniform sampler2D tGrass; uniform sampler2D tAsphalt; uniform sampler2D tConcrete; uniform sampler2D tShingle; uniform sampler2D tSoil;
    uniform sampler2D tGravel; uniform sampler2D tSnow; uniform sampler2D tBark; uniform sampler2D tFoliage;
    uniform sampler2D tSiding; uniform sampler2D tStone; uniform sampler2D tPlanks;
    // a library surface's own picture: its average colour, and in w how glossy it is; all zero when there is none.
    // It is bound where the stone picture normally is, to stay within the 16 pictures a phone allows.
    uniform vec4 libPic; varying vec2 libAt;
    float near(float size, float foot) { return clamp(size / max(foot, 1e-5) * 0.8 - 0.3, 0.0, 1.0); }
    /* Stands in for the moment before the photographs of outdoor surfaces arrive. It is kept tiny on purpose: drawing
       each surface from scratch here made the whole shader take seconds longer to build, long enough on a laptop's
       built-in graphics for the browser to give up and switch 3D off. */
    vec3 land(vec2 p) { return vec3(0.92 + 0.16 * vn(p * 1.3)); }
    /* The colour of an outdoor surface, from a photograph of the real thing, toned to the colour it was given. */
    vec3 pictured(float m, vec2 p, vec3 n, vec3 tone, float foot) {
      vec3 wide = vec3(1.0 + (vn(p * 0.13) - 0.5) * 0.22 + (vn(p * 0.9 + 7.0) - 0.5) * 0.1); // so the repeats never show
      if (m == 32.0 || m == 40.0) { // lawn and fields: two sizes of the same turf laid over one another
        vec3 a = texture2D(tGrass, p / 1.7).rgb, far = texture2D(tGrass, vec2(p.y, -p.x) / 7.3 + 0.37).rgb;
        vec3 turf = a * (0.45 + 0.55 * dot(far, vec3(0.333)) / 0.262);
        vec3 lean = m == 40.0 ? tone / vec3(0.268, 0.359, 0.159) * 0.58 : mix(vec3(1.0), tone / vec3(0.57, 0.67, 0.41), 0.6) * 1.02;
        turf = mix(vec3(dot(turf, vec3(0.3, 0.6, 0.1))), turf * vec3(1.06, 0.97, 1.0), 0.82); // real lawn is a greyer green than paint
        return turf * lean * mix(vec3(0.9, 0.95, 0.86), vec3(1.12, 1.08, 0.96), vn(p * 0.31)) * wide;
      }
      if (m == 33.0) return mix(vec3(0.355, 0.352, 0.332), texture2D(tAsphalt, p / 3.4).rgb, 0.6) * tone / vec3(0.39) * 0.9 * wide;
      if (m == 34.0) return tone * mix(vec3(1.0), texture2D(tConcrete, p / 2.2).rgb / vec3(0.524, 0.508, 0.495), 1.3) * 0.85 * wide;
      if (m == 35.0) { // shingles, laid up the slope of the roof
        float slope = length(n.xz);
        vec2 t = slope > 0.02 ? vec2(-n.z, n.x) / slope : vec2(1.0, 0.0);
        vec3 s = texture2D(tShingle, vec2(dot(p, t), -where.y / max(slope, 0.25)) / 2.0).rgb;
        return tone * mix(vec3(1.0), s / vec3(0.504), 1.0) * 1.08 * wide;
      }
      if (m == 37.0) return texture2D(tSoil, p / 2.4).rgb * tone / vec3(0.6, 0.5, 0.39) * wide;
      if (m == 38.0) return texture2D(tGravel, p / 1.6).rgb * tone / vec3(0.7, 0.68, 0.62) * 0.84 * wide;
      if (m == 39.0) { // snow: the photograph's grain over drifts lit from the sun's side
        vec3 s = texture2D(tSnow, p / 3.1).rgb / 0.65;
        float drift = vn(p * 0.45) * 0.7 + vn(p * 1.3) * 0.3, lee = vn((p + sunDir.xz * 0.35) * 0.45) * 0.7 + vn((p + sunDir.xz * 0.35) * 1.3) * 0.3;
        vec3 shape = mix(vec3(0.86, 0.9, 0.98), vec3(1.04, 1.03, 1.02), clamp(0.66 + (drift - lee) * 3.6, 0.0, 1.0));
        float glint = step(0.985, h2(floor(p * 80.0))) * 0.2 * near(0.012, foot);
        return tone * mix(vec3(1.0), s, 0.7) * shape * 0.91 + glint;
      }
      if (m == 41.0) {
        float round_ = (where.x + where.z) * 1.4;
        return tone * mix(vec3(1.0), texture2D(tBark, vec2(round_, where.y * 0.8)).rgb / vec3(0.373, 0.336, 0.25), 0.9);
      }
      // up a wall: along it, and up it
      float along = abs(n.x) > abs(n.z) ? where.z : where.x;
      if (m == 36.0) { // painted lap siding: the boards and grain of real siding in the house's colour
        vec3 s = texture2D(tSiding, vec2(along, -(where.y - 0.43)) / 1.4).rgb;
        return tone * mix(vec3(1.0), s / vec3(0.791, 0.756, 0.617), 0.0) * (1.0 + (dot(s, vec3(0.3, 0.6, 0.1)) / 0.755 - 1.0) * 1.5);
      }
      if (m == 13.0) { // stone veneer
        vec3 s = texture2D(tStone, vec2(along, -where.y) / 1.5).rgb;
        return s * mix(vec3(1.0), tone / vec3(0.62, 0.59, 0.54), 0.6);
      }
      if (m == 4.0) { // fence boards and timber, grain running up
        vec3 s = texture2D(tPlanks, abs(n.y) > 0.7 ? p.yx / 1.4 : vec2(where.y, along) / 1.4).rgb;
        return tone * mix(vec3(1.0), s / vec3(0.337, 0.271, 0.21), 0.75);
      }
      return tone; // glass, flames and leaf cards keep their own colour
    }
    void main() {
      if (clipOn > 0.5 && dot(clipPlane.xyz, where) + clipPlane.w < 0.004) discard;
      if (plain > 0.5 || finish < 0.5) {
        gl_FragColor = shade;
        if (tinted > 0.5) { // line drawing: level faces stay paper white, upright ones take a light pencil tone by the way they face
          vec3 f = normalize(facing);
          if (abs(f.y) < 0.5) gl_FragColor.rgb *= 0.885 + 0.1 * abs(f.x * 0.83 + f.z * 0.55);
        }
        return;
      }
      bool outdoor = stuff > 63.5;
      float m0 = floor(stuff + 0.5) - (outdoor ? 64.0 : 0.0);
      if (outdoor && m0 == 42.0) { // a card of leaves: cut out round them, lit from above and by the sun
        vec3 leaf = vec3(0.3, 0.38, 0.17);
        if (photos > 0.5) {
          if (texture2D(tFoliage, facing.xy + vec2(0.0, 0.5)).r < 0.4) discard;
          leaf = texture2D(tFoliage, facing.xy).rgb;
        }
        vec3 c = leaf * albedo * (photos > 0.5 ? 1.45 : 2.2);
        c = mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))), c, 0.78); // leaves outdoors are duller than a scan on white
        float sun = lit(0.7);
        c = pow(c, vec3(2.2)) * (vec3(1.5, 1.35, 1.1) * (0.18 * fillTint + 0.62 * sun * sunTint) + vec3(0.42, 0.5, 0.6) * fillTint);
        c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
        c = mix(pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)), haze, smoothstep(fogFrom, fogFrom * 3.5, length(eyeAt - where)));
        gl_FragColor = vec4(c, 0.965);
        return;
      }
      if (m0 == 45.0) { // a flame: its own light, hottest where you look into it
        float ndv_ = abs(dot(normalize(facing), normalize(eyeAt - where)));
        gl_FragColor = vec4(min(vec3(1.0), shade.rgb * (0.82 + 0.4 * ndv_)), 0.965);
        return;
      }
      if (outdoor && m0 == 43.0) { // a window: the room behind it, and the sky and street across the glass
        vec2 w = facing.xy;
        float turn = facing.z - 10.0, kind = albedo.r;
        vec3 face = vec3(cos(turn), 0.0, sin(turn)), eye = normalize(eyeAt - where);
        vec3 room = mix(vec3(0.27, 0.25, 0.22), vec3(0.12, 0.13, 0.15), w.y) * (0.8 + 0.5 * noise(w * 3.0 + kind * 37.0));
        if (kind < 0.36) { // curtains drawn back to either side, hanging in folds
          float open_ = 0.2 + 0.16 * fract(kind * 17.0), side_ = min(w.x, 1.0 - w.x);
          vec3 cloth = mix(vec3(0.78, 0.75, 0.68), vec3(0.55, 0.6, 0.66), step(0.18, kind));
          room = mix(cloth * (0.72 + 0.28 * sin(side_ * 120.0 + noise(w * 5.0) * 2.0)), room, step(open_ * (1.0 - 0.35 * (1.0 - w.y)), side_));
        } else if (kind < 0.68) { // a blind of slats, let down part way
          float down = 1.0 - (0.3 + 0.6 * fract(kind * 29.0));
          room = mix(room, vec3(0.8, 0.79, 0.75) * (0.62 + 0.38 * smoothstep(0.1, 0.55, fract(w.y * 26.0))), step(down, w.y));
        } else if (kind < 0.86) { // a roller shade
          room = mix(room, vec3(0.72, 0.68, 0.6) * (0.86 + 0.14 * w.y), step(0.45 + 0.4 * fract(kind * 41.0), w.y));
        }
        // no pane is quite flat, so what it mirrors wavers a little
        vec3 back = reflect(-eye, normalize(face + 0.035 * vec3(noise(w * 2.3 + kind * 11.0) - 0.5, noise(w * 1.7 + kind * 53.0) - 0.5, 0.0)));
        back.y += 0.22; // glass leans out a touch in its frame and the street is bright: more sky than ground
        back = normalize(back);
        vec3 seen = sky(back);
        float cloud = smoothstep(0.45, 0.8, noise(back.xz / (abs(back.y) + 0.3) * 3.0) * 0.7 + noise(back.xz * 9.0) * 0.3);
        seen = mix(seen, vec3(0.93, 0.94, 0.96) * fillTint, cloud * step(0.0, back.y) * 0.7);
        float line_ = 0.1 + 0.16 * noise(vec2(atan(back.z, back.x) * 5.0, 1.0)) + 0.06 * noise(vec2(atan(back.z, back.x) * 23.0, 2.0)); // the trees and roofs across the way
        seen = mix((vec3(0.3, 0.33, 0.3) + 0.14 * noise(back.xy * 14.0)) * fillTint, seen, smoothstep(line_ - 0.02, line_ + 0.02, back.y));
        float ndv = max(dot(face, eye), 0.0), mirrored = 0.4 + 0.55 * pow(1.0 - ndv, 3.0);
        float shaded = smoothstep(0.88, 1.0, w.y) * 0.45 + smoothstep(0.06, 0.0, w.x) * 0.25; // the head and jamb throw a shadow on the glass
        vec3 c = mix(room * (0.7 + 0.3 * lit(0.6)) * mix(vec3(1.0), fillTint, 0.7), seen, mirrored) * (1.0 - shaded);
        c += vec3(1.0, 0.92, 0.75) * sunTint * pow(max(dot(back, sunDir), 0.0), 90.0) * 0.6;
        c = mix(c, haze, smoothstep(fogFrom, fogFrom * 3.5, length(eyeAt - where)));
        gl_FragColor = vec4(c, 0.965);
        return;
      }
      vec3 n = normalize(facing), toEye = normalize(eyeAt - where);
      if (dot(n, toEye) < 0.0) n = -n;
      bool level = abs(n.y) > 0.5;
      // a flat patch of the surface, in metres: along the floor, or up the wall
      vec2 uv = level ? where.xz : (abs(n.x) > abs(n.z) ? vec2(where.z, where.y) : vec2(where.x, where.y));
      float m = m0, tone = 1.0, gloss = 0.0, relief = 0.0;
      if (libPic.x > 0.0) m = -1.0; // its picture is its pattern
      if (m == 14.0) { // comic finish for people and animals: flat colour in three bands of light
        float ndl0 = max(dot(n, sunDir), 0.0);
        float t = 0.6 * ndl0 * lit(ndl0) + 0.4 * (n.y * 0.5 + 0.5);
        float band = t < 0.3 ? 0.74 : (t < 0.62 ? 0.88 : 1.0);
        gl_FragColor = vec4(albedo * band, 0.93);
        return;
      }
      if (m >= 24.0 && m <= 30.0) { // a board or tile of a laid floor: its normal leans the way its grain runs
        float far = length(n.xz);
        vec2 way = far > 0.0002 ? n.xz / far : vec2(1.0, 0.0), on = vec2(dot(uv, way), dot(uv, vec2(-way.y, way.x))) / max(far / 0.002, 0.25);
        if (m < 27.0) {
          tone = 0.965 + 0.07 * noise(vec2(on.x * 4.0, on.y * 70.0));
          gloss = m == 24.0 ? 0.12 : (m == 25.0 ? 0.3 : 0.55);
        } else {
          tone = 0.965 + 0.07 * noise(on * 7.0);
          if (m == 30.0) {
            float warp = noise(uv * 1.3) * 1.1 + noise(uv * 6.0) * 0.18;
            tone -= 0.1 * smoothstep(0.988, 1.0, abs(sin(uv.x * 2.3 + uv.y * 1.3 + warp * 2.0)));
          }
          gloss = m == 27.0 ? 0.15 : (m == 28.0 ? 0.4 : 0.75);
        }
      } else if (m == 15.0) { // herringbone: boards four widths long, each butting the side of the next
        vec2 p = vec2(uv.x + uv.y, uv.y - uv.x) * 0.7071 / 0.09;
        vec2 cell = floor(p), f = fract(p);
        float k = mod(cell.x - cell.y, 8.0), flat_ = step(k, 3.5);
        vec2 board = flat_ > 0.5 ? vec2(cell.x - k, cell.y) : vec2(cell.x, cell.y - (7.0 - k) + 101.0);
        float side = flat_ > 0.5 ? f.y : f.x;
        float end_ = flat_ > 0.5 ? (k < 0.5 ? f.x : 1.0) : (k > 6.5 ? f.y : 1.0);
        float seam = (side < 0.04 || end_ < 0.04) ? 1.0 : 0.0;
        tone = (0.93 + 0.12 * hash(board)) * (1.0 - 0.22 * seam) * (0.97 + 0.05 * noise(flat_ > 0.5 ? vec2(p.x * 1.5, p.y * 7.0) : vec2(p.y * 1.5, p.x * 7.0)));
        relief = -0.0014 * seam;
        gloss = 0.3;
      } else if (m == 16.0) { // limestone flags, with a small dark inset at every corner, as in old Paris halls
        vec2 t = uv / 0.6, f = fract(t), id = floor(t);
        vec2 near = abs(t - floor(t + 0.5)) * 0.6;
        float inset = near.x + near.y < 0.065 ? 1.0 : 0.0;
        float grout = (f.x < 0.007 || f.y < 0.007) ? 1.0 : 0.0;
        tone = (0.95 + 0.06 * hash(id) + 0.06 * (noise(uv * 7.0) - 0.5) + 0.03 * noise(uv * 45.0)) * (1.0 - 0.14 * grout) * (1.0 - 0.62 * inset);
        relief = -0.001 * grout;
        gloss = 0.35;
      } else if (m == 17.0) { // polished marble flags: fine joints and soft grey veins
        vec2 t = uv / 0.8, f = fract(t), id = floor(t);
        float grout = (f.x < 0.004 || f.y < 0.004) ? 1.0 : 0.0;
        vec2 p = uv + 11.0 * vec2(hash(id), hash(id + 3.0));
        float warp = noise(p * 1.3) * 1.1 + noise(p * 6.0) * 0.18;
        float vein = smoothstep(0.988, 1.0, abs(sin(p.x * 2.3 + p.y * 1.3 + warp * 2.0)));
        tone = (0.99 - 0.1 * vein + 0.04 * (noise(p * 3.0) - 0.5)) * (1.0 - 0.14 * grout);
        relief = -0.0006 * grout;
        gloss = 0.75;
      } else if (m == 18.0 || m == 1.0) { // oak planks, long and straight
        float row = floor(uv.x / 0.19);
        float along = uv.y / 1.8 + hash(vec2(row, 3.0));
        float seam = (fract(uv.x / 0.19) * 0.19 < 0.003 || fract(along) * 1.8 < 0.003) ? 1.0 : 0.0;
        tone = (0.93 + 0.12 * hash(vec2(row, floor(along)))) * (1.0 - 0.14 * seam) * (0.97 + 0.05 * noise(vec2(uv.x * 80.0, uv.y * 5.0)));
        relief = -0.001 * seam;
        gloss = 0.3;
      } else if (m == 19.0) { // white marble: thin wandering veins, a few broad soft ones
        float warp = noise(uv * 1.6 + where.y * 0.7) * 1.3 + noise(uv * 7.0) * 0.2;
        float fine = smoothstep(0.991, 1.0, abs(sin(uv.x * 2.1 + uv.y * 2.9 + warp * 2.6)));
        float soft = smoothstep(0.9, 1.0, abs(sin(uv.x * 1.1 - uv.y * 1.7 + warp * 1.8)));
        tone = 1.0 - 0.2 * fine * noise(uv * 3.0 + 4.0) - 0.05 * soft;
        gloss = 0.7;
      } else if (m == 20.0) { // leather: soft mottling and a low sheen
        tone = 0.9 + 0.14 * noise(uv * 4.0 + where.y * 3.0) + 0.06 * noise(uv * 19.0) + 0.03 * noise(uv * 90.0);
        gloss = 0.35;
      } else if (m == 21.0) { // a charcoal rug with rows of pale hand-knotted motifs
        float row = floor(uv.y / 0.26), y = fract(uv.y / 0.26) - 0.5;
        float kind = mod(row, 3.0), x = fract(uv.x / (kind < 0.5 ? 0.22 : 0.14) + hash(vec2(row, 1.0))) - 0.5;
        float cross_ = min(abs(x - y), abs(x + y)) < 0.07 && abs(x) < 0.28 ? 1.0 : 0.0;
        float diamond = abs(abs(x) + abs(y) - 0.3) < 0.06 ? 1.0 : 0.0;
        float dash = abs(y) < 0.05 && abs(x) < 0.3 ? 1.0 : 0.0;
        float mark = kind < 0.5 ? diamond : (kind < 1.5 ? cross_ : dash);
        tone = 1.0 + mark * 1.1 * step(0.28, noise(uv * 40.0)) + 0.14 * (hash(floor(uv * 150.0)) - 0.5);
      } else if (m == 22.0) { // flowing contour lines in moss greens
        float g = sin((uv.x * 9.0 + noise(uv * 2.3) * 7.0 + noise(uv * 5.0) * 2.0) * 3.0);
        tone = 0.92 + 0.28 * smoothstep(0.55, 0.9, g) - 0.14 * smoothstep(0.6, 0.95, -g) + 0.06 * (hash(floor(uv * 150.0)) - 0.5);
      } else if (m == 2.0) { // tile with grout
        vec2 t = uv / 0.3, f = fract(t), id = floor(t);
        float grout = (f.x < 0.02 || f.y < 0.02) ? 1.0 : 0.0;
        tone = (0.95 + 0.07 * hash(id)) * (1.0 - 0.25 * grout);
        relief = -0.0015 * grout;
        gloss = 0.7 * (1.0 - grout);
      } else if (m == 3.0) { // carpet pile
        tone = 0.94 + 0.1 * hash(floor(uv * 260.0));
        relief = 0.003 * noise(uv * 160.0);
      } else if (m == 4.0) { // wood grain, running along the longer way
        float g = noise(vec2(uv.x * 3.0, uv.y * 14.0)) * 5.0 + uv.y * 40.0;
        tone = 0.985 + 0.006 * sin(g) + 0.02 * noise(vec2(uv.x * 20.0, uv.y * 80.0));
        relief = 0.0;
        gloss = 0.4;
      } else if (m == 5.0) { // woven cloth
        tone = 0.95 + 0.05 * sin(uv.x * 420.0) * sin(uv.y * 420.0) + 0.02 * noise(uv * 90.0);
        relief = 0.0005 * sin(uv.x * 420.0) * sin(uv.y * 420.0);
      } else if (m == 6.0) { // brushed metal
        tone = 0.96 + 0.07 * noise(vec2(uv.x * 4.0, uv.y * 220.0));
        gloss = 0.85;
      } else if (m == 7.0) { // glazed ceramic
        gloss = 0.9;
      } else if (m == 8.0) { // grass
        tone = 0.9 + 0.08 * noise(uv * 55.0) + 0.1 * noise(uv * 3.0) + 0.05 * noise(uv * 0.4);
        relief = 0.006 * noise(uv * 70.0);
      } else if (m == 9.0) { // concrete and stone flecks
        tone = 0.93 + 0.1 * noise(uv * 40.0) + 0.04 * noise(uv * 4.0);
        relief = 0.0012 * noise(uv * 45.0);
      } else if (m == 10.0) { // deck boards
        float row = floor(uv.y / 0.14);
        float board = floor(uv.x / 2.0 + hash(vec2(row, 7.0)));
        float gap = fract(uv.y / 0.14) * 0.14 < 0.008 ? 1.0 : 0.0;
        tone = (0.92 + 0.12 * hash(vec2(board, row))) * (gap > 0.5 ? 0.72 : 1.0) * (0.96 + 0.06 * noise(vec2(uv.x * 5.0, uv.y * 90.0)));
        relief = -0.003 * gap;
      } else if (m == 11.0) { // leaves
        tone = 0.82 + 0.3 * noise(where.xz * 14.0 + where.y * 9.0);
        relief = 0.004 * noise(where.xz * 30.0);
      } else if (m == 12.0) { // a woven rug with a border
        vec2 w = abs(fract(uv * 2.0) - 0.5);
        tone = 0.93 + 0.1 * step(0.38, max(w.x, w.y)) + 0.04 * hash(floor(uv * 180.0));
        relief = 0.004 * noise(uv * 150.0);
      } else if (m == 13.0) { // stone
        tone = 0.92 + 0.14 * noise(uv * 26.0) + 0.05 * noise(uv * 3.0);
        relief = 0.0006 * noise(uv * 30.0);
        gloss = 0.55;
      }
      if (m == 44.0) { // trowelled plaster: soft clouds of tone and a faint skin
        tone = 0.945 + 0.075 * noise(uv * 2.6 + where.y * 0.7) + 0.035 * noise(uv * 11.0) + 0.012 * noise(uv * 60.0);
        relief = 0.0009 * noise(uv * 26.0) + 0.0016 * noise(uv * 7.0);
      }
      ${derivatives ? `
      if (relief != 0.0) { // bumps: lean the surface the way the relief slopes
        vec3 px = dFdx(where), py = dFdy(where);
        vec3 r1 = cross(py, n), r2 = cross(n, px);
        float det = dot(px, r1);
        if (abs(det) > 1e-12) n = normalize(abs(det) * n - sign(det) * (dFdx(relief) * r1 + dFdy(relief) * r2) * 3.0);
      }` : ''}
      vec3 grain = vec3(1.0);
      if (m > 31.5 && m < 42.5 && outdoor && photos < 0.5) grain = land(where.xz);
      if (libPic.x > 0.0) { grain = texture2D(tStone, libAt).rgb / libPic.xyz; gloss = libPic.w; }
      bool glass = stuff < 0.5 && shade.a < 0.999;
      if (glass) gloss = 0.95;
      float metal = m == 6.0 ? 1.0 : 0.0;
      float rough = clamp(1.0 - gloss, 0.06, 0.92);
      vec3 surface = albedo * grain;
      if (outdoor && photos > 0.5 && libPic.x == 0.0) surface = m > 31.5 || m == 13.0 || m == 4.0 ? pictured(m, where.xz, n, albedo, ${derivatives ? 'length(fwidth(where))' : 'length(eyeAt - where) * 0.0016'}) : albedo;
      vec3 base = pow(surface, vec3(2.2)) * tone;
      float ndl = max(dot(n, sunDir), 0.0), ndv = max(dot(n, toEye), 0.0);
      float sun = ndl * lit(ndl);
      if (sketch > 0.5 && !glass && !outdoor && m != 44.0) { // drawn look: the surface colour and texture, softly lit, no gloss or haze
        float lightv = 0.73 + 0.19 * sun + 0.08 * (n.y * 0.5 + 0.5);
        vec3 flat1 = min(vec3(1.0), albedo * grain * mix(1.0, tone, m == 8.0 ? 0.2 : 1.0) * lightv * 1.13);
        flat1 = mix(flat1, haze, smoothstep(fogFrom, fogFrom * 3.5, length(eyeAt - where))); // the ground outside melts into the sky
        gl_FragColor = vec4(flat1, shade.a < 0.999 ? 1.0 : (m == 11.0 ? 0.98 : (m == 23.0 ? 0.962 : 1.0)));
        return;
      }
      // sky light from above and bounce from the floor, less in low corners and under things
      float open = level ? 1.0 : 0.72 + 0.28 * smoothstep(0.0, 0.5, where.y);
      vec3 ambient = mix(vec3(0.30, 0.27, 0.24), vec3(0.40, 0.48, 0.62), n.y * 0.5 + 0.5) * open;
      vec3 sunLight = vec3(1.55, 1.36, 1.12);
      if (sketch < 0.5) { // more sun against less fill, and a wall's brightness turns with the way it faces, as by a window
        sunLight *= 1.06;
        ambient *= 0.9 * (1.0 + 0.17 * n.x - 0.11 * n.z);
        // a ceiling is lit by what comes up off a pale room, not by bare earth
        if (!outdoor && n.y < -0.7) ambient = vec3(0.56, 0.55, 0.53);
      }
      sunLight *= sunTint;
      ambient *= fillTint;
      float glowing = 0.0, pot = 0.0;
      vec3 lampLight = vec3(0.0);
      if (standing > 0.5 && sketch < 0.5 && !outdoor) { // indoors with the lights on: warm lamps, less daylight
        sunLight *= 0.5;
        ambient *= vec3(0.76, 0.74, 0.71);
        float total = 0.0;
        for (int i = 0; i < LAMP_ROOM; i++) {
          if (i >= lampCount) break;
          vec3 to = lamps[i].xyz - where;
          float d2 = dot(to, to) + 1e-4;
          float under = step(-0.45, to.y) * step(to.y, 3.1); // a light does not reach the floors above or below
          total += lamps[i].w * under * max(dot(n, to) * inversesqrt(d2) * 0.75 + 0.25, 0.0) / (1.0 + d2 * 3.2);
          // the fitting itself shines: pale shades and globes beside a lamp, and the pot lights in the ceiling
          glowing += step(1.0, lamps[i].w) * step(dot(to.xz, to.xz), 0.5) * step(abs(to.y), 0.36);
          pot += step(lamps[i].w, 0.99) * step(dot(to.xz, to.xz), 0.0058) * step(abs(to.y), 0.12);
        }
        lampLight = base * vec3(1.0, 0.8, 0.6) * min(total * 0.85, 1.5);
      }
      vec3 colour = base * (1.0 - 0.85 * metal) * (sunLight * sun + ambient) + lampLight;
      // a bright spot where the sun mirrors toward the eye, and the sky seen in anything glossy
      vec3 h = normalize(sunDir + toEye);
      float nh = max(dot(n, h), 0.0), vh = max(dot(toEye, h), 0.0), a2 = pow(rough, 4.0);
      float d = a2 / (3.14159 * pow(nh * nh * (a2 - 1.0) + 1.0, 2.0));
      vec3 f0 = mix(vec3(glass ? 0.06 : 0.04), base, metal);
      vec3 fresnel = f0 + (1.0 - f0) * pow(1.0 - vh, 5.0);
      colour += sunLight * fresnel * d * 0.25 / max(vh * vh, 0.15) * sun;
      vec3 env = sky(reflect(-toEye, n));
      vec3 fe = f0 + (1.0 - f0) * pow(1.0 - ndv, 5.0) * (1.0 - rough);
      colour += env * fe * (1.0 - rough) * (1.0 - rough) * 0.9 * open;
      if (pot > 0.5 && n.y < -0.7) colour = vec3(3.2, 2.7, 2.0);
      // glass chosen as clear, textured clear or ribbed (js/glass.js) stays see-through with its bulb lit
      bool limpid = glass && min(distance(shade.rgb, vec3(0.812, 0.886, 0.902)), min(distance(shade.rgb, vec3(0.804, 0.890, 0.898)), distance(shade.rgb, vec3(0.827, 0.902, 0.906)))) < 0.004;
      if (!(pot > 0.5 && n.y < -0.7) && glowing > 0.5 && (glass || dot(albedo, vec3(0.333)) > 0.58) && abs(n.y) < 0.97) {
        // coloured glass colours its own glow, and dark glass lets less of it out
        float most = max(shade.r, max(shade.g, shade.b));
        vec3 through = glass ? shade.rgb / most * clamp(most * most * 1.25, 0.0, 1.0) : vec3(1.0);
        colour = mix(colour, vec3(2.6, 2.1, 1.45) * through, limpid ? 0.18 : 0.85);
      }
      colour *= outdoor ? 0.88 : (sketch > 0.5 ? 0.72 : mix(0.64, 0.82, standing)); // standing indoors the eye opens up; white rooms keep their shading rather than glaring
      colour = (colour * (2.51 * colour + 0.03)) / (colour * (2.43 * colour + 0.59) + 0.14);
      colour = pow(clamp(colour, 0.0, 1.0), vec3(1.0 / 2.2));
      // far ground melts into the haze at the horizon
      colour = mix(colour, haze, smoothstep(fogFrom, fogFrom * 3.5, length(eyeAt - where)));
      float alpha = glass ? clamp(shade.a + (fe.r) * 0.6, 0.0, 1.0) : shade.a;
      if ((glass || (shine > 0.5 && n.y > 0.9 && !outdoor)) && reflOn > 0.5) {
        vec2 suv = gl_FragCoord.xy / viewSize;
        // which of the three mirrors this is, if any (one picture each, with no loop: far quicker to build)
        float hitA = step(abs(dot(planeA.xyz, where) + planeA.w), 0.03) * step(0.93, abs(dot(planeA.xyz, n)));
        float hitB = (1.0 - hitA) * step(abs(dot(planeB.xyz, where) + planeB.w), 0.03) * step(0.93, abs(dot(planeB.xyz, n)));
        float hitC = (1.0 - hitA - hitB) * step(abs(dot(planeC.xyz, where) + planeC.w), 0.03) * step(0.93, abs(dot(planeC.xyz, n)));
        if (shine > 0.5 && hitA > 0.5) { // the floor's sheen: blurred a little differently every still frame
          vec2 r = suv + (vec2(noise(where.xz * 31.0 + sunDir.xz * 700.0), noise(where.xz * 31.0 + sunDir.zx * 900.0 + 7.0)) - 0.5) * 0.016;
          if (n.y > 0.9) colour = mix(colour, texture2D(reflA, r).rgb, 0.05 + 0.4 * pow(1.0 - ndv, 4.0));
          hitA = 0.0;
        }
        bool water = abs(planeA.y * hitA + planeB.y * hitB + planeC.y * hitC) > 0.5;
        if (hitA + hitB + hitC > 0.5 && (water || distance(shade.rgb, vec3(0.812, 0.839, 0.855)) <= 0.03)) { // only mirror reflects, not glass that shares its wall
          vec2 q = suv;
          if (water) q += (vec2(noise(where.xz * 7.0), noise(where.xz * 7.0 + 9.7)) - 0.5) * 0.012;
          vec3 seen = texture2D(reflA, q).rgb * hitA + texture2D(reflB, q).rgb * hitB + texture2D(reflC, q).rgb * hitC;
          float F = water ? 0.2 + 0.75 * pow(1.0 - ndv, 4.0) : 0.9;
          seen = water ? seen * vec3(0.86, 0.95, 1.0) : seen * vec3(0.94, 0.97, 0.98);
          colour = mix(colour, seen, F);
          alpha = water ? clamp(alpha + F * 0.5, 0.0, 1.0) : 1.0;
        }
      }
      if (glass && glowing > 0.5 && !limpid) alpha = max(alpha, 0.9); // a globe with its bulb lit
      if ((m == 11.0 || m == 23.0) && shade.a >= 0.999) alpha = 0.98;
      if ((outdoor || m == 44.0) && !glass) alpha = 0.965; // and nothing outside is inked // leaves: the finishing pass draws a lighter outline
      gl_FragColor = vec4(colour, alpha);
    }`;

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

  /* Where the eye is and which ways are right and up, for an orbit about `target`. */
  function frame({ target, turn, tilt, far }) {
    const back = [Math.cos(tilt) * Math.sin(turn), Math.sin(tilt), Math.cos(tilt) * Math.cos(turn)];
    const eye = [target[0] + back[0] * far, target[1] + back[1] * far, target[2] + back[2] * far];
    const right = [Math.cos(turn), 0, -Math.sin(turn)];
    const up = unit(cross(back, right));
    return { eye, right, up, back };
  }

  /* Column-major perspective times view. */
  function matrix(orbit, aspect) {
    const { eye, right, up, back } = frame(orbit);
    const f = 1 / Math.tan(orbit.fov || 0.35), near = orbit.near || Math.max(0.05, orbit.far / 200), end = orbit.end || orbit.far * 6 + 100;
    const a = (end + near) / (near - end), b = (2 * end * near) / (near - end);
    const view = [right, up, back].map((axis) => [axis[0], axis[1], axis[2], -dot(axis, eye)]);
    const rows = [
      view[0].map((v) => (v * f) / aspect),
      view[1].map((v) => v * f),
      view[2].map((v, i) => v * a + (i === 3 ? b : 0)),
      view[2].map((v) => -v),
    ];
    return new Float32Array([0, 1, 2, 3].flatMap((column) => rows.map((row) => row[column])));
  }


  const SKY = `precision highp float;
varying vec2 uv;
uniform vec3 right, up, back, sunDir;
uniform vec2 lens;
uniform vec3 sunTint, fillTint, horizon, zenith;
uniform float cloudy;
float spot(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float puff(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(spot(i), spot(i + vec2(1.0, 0.0)), f.x), mix(spot(i + vec2(0.0, 1.0)), spot(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec2 q = uv * 2.0 - 1.0;
  vec3 d = normalize(right * q.x * lens.x * lens.y + up * q.y * lens.y - back);
  vec3 c = mix(horizon, zenith, pow(clamp(d.y, 0.0, 1.0), 0.5));
  if (d.y > 0.0) { // fair-weather cloud, thinning toward the horizon
    vec2 q2 = d.xz / (d.y + 0.16) * 1.3;
    float heap = puff(q2) * 0.55 + puff(q2 * 2.3 + 4.0) * 0.28 + puff(q2 * 5.1 + 9.0) * 0.12 + puff(q2 * 11.0) * 0.05;
    float cloud = smoothstep(0.52 - 0.5 * cloudy, 0.76 - 0.4 * cloudy, heap) * smoothstep(0.0, 0.14, d.y);
    c = mix(c, mix(vec3(0.83, 0.86, 0.9), vec3(1.0, 0.99, 0.97), smoothstep(0.6, 0.85, heap)) * mix(fillTint, fillTint * 0.75, cloudy), cloud * 0.92);
  }
  float s = max(dot(d, sunDir), 0.0);
  c += vec3(1.0, 0.86, 0.62) * sunTint * (pow(s, 12.0) * 0.18 + pow(s, 600.0) * 1.2);
  gl_FragColor = vec4(c, 1.0);
}`;

  /* After the scene is drawn: darken creases and contact points (ambient occlusion), then smooth jagged edges (FXAA). */
  const QUAD = `attribute vec2 position; varying vec2 uv;
void main() { uv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }`;

  const OCCLUDE = `precision highp float;
varying vec2 uv;
uniform sampler2D depthMap;
uniform vec2 texel;
uniform vec2 lens;   /* aspect, tan(fov) */
uniform vec2 clip;   /* near, far */
uniform float reach; /* metres */
uniform sampler2D scene;
uniform float spin;  /* turns the sample pattern from one still frame to the next, so the average comes smooth */
uniform float real;  /* the realistic look: a second, wider reach for room corners, and colour thrown back by what is near */
float straight(vec2 p) { float z = texture2D(depthMap, p).r * 2.0 - 1.0; return 2.0 * clip.x * clip.y / (clip.y + clip.x - z * (clip.y - clip.x)); }
vec3 at(vec2 p, float d) { return vec3((p * 2.0 - 1.0) * vec2(lens.x, 1.0) * lens.y * d, d); }
void main() {
  if (texture2D(depthMap, uv).r > 0.99999) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float d = straight(uv);
  vec3 here = at(uv, d);
  vec2 e = texel * 3.0;
  float dr = straight(uv + vec2(e.x, 0.0)), dl = straight(uv - vec2(e.x, 0.0)), du = straight(uv + vec2(0.0, e.y)), dd = straight(uv - vec2(0.0, e.y));
  vec3 px = abs(dr - d) < abs(dl - d) ? at(uv + vec2(e.x, 0.0), dr) - here : here - at(uv - vec2(e.x, 0.0), dl);
  vec3 py = abs(du - d) < abs(dd - d) ? at(uv + vec2(0.0, e.y), du) - here : here - at(uv - vec2(0.0, e.y), dd);
  vec3 n = normalize(cross(px, py));
  if (dot(n, here) > 0.0) n = -n;
  float turn = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) + spin) * 6.2831853;
  float contact = 0.0, room = 0.0;
  vec3 bounce = vec3(0.0);
  for (int i = 0; i < 20; i++) {
    float wide = i >= 12 ? real : 0.0; // the last eight look further, into corners and under tables
    float span = mix(reach, reach * 3.0, wide);
    float rad = min(span / (d * lens.y * 2.0), 0.3);
    float a = turn + float(i) * 2.399963;
    float r = sqrt(fract((float(i) + 0.5) / 12.0 + spin * 7.31)) * rad;
    vec2 p = uv + vec2(cos(a) / lens.x, sin(a)) * r;
    vec3 v = at(p, straight(p)) - here;
    float len = length(v) + 0.0001;
    float near = clamp(1.0 - len / span, 0.0, 1.0);
    float hit = max(dot(n, v) / len - mix(0.3, 0.12, real), 0.0) * near;
    if (i >= 12) room += hit * real;
    else contact += hit;
    bounce += texture2D(scene, p).rgb * max(dot(n, v) / len, 0.0) * near;
  }
  float open = clamp(1.0 - contact / 12.0 * mix(4.0, 3.4, real), 0.0, 1.0) * clamp(1.0 - room / 8.0 * 1.8, 0.0, 1.0);
  gl_FragColor = vec4(bounce * real / 20.0, open);
}`;

  /* How much the depth round a pixel disagrees with itself: opposite points of a small ring add up the same on any one surface,
     so a pit or a bump smaller than the ring (a speck) reads as nothing, and an edge running through it reads as its step. */
  const RING = `float ring(vec2 p) {
  vec2 a = vec2(pixel.x * 6.0, 0.0), b = vec2(0.0, pixel.y * 6.0), d = pixel * 4.2, e = vec2(d.x, -d.y);
  vec4 s = vec4(1.0 / straight(p + a) + 1.0 / straight(p - a), 1.0 / straight(p + b) + 1.0 / straight(p - b),
                1.0 / straight(p + d) + 1.0 / straight(p - d), 1.0 / straight(p + e) + 1.0 / straight(p - e));
  return max(max(s.x, s.y), max(s.z, s.w)) - min(min(s.x, s.y), min(s.z, s.w));
}`;

  const COMPOSE = `precision highp float;
varying vec2 uv;
uniform sampler2D scene, occlusion, depthMap;
uniform vec2 pixel, aoPixel, clip;
uniform float strength; uniform float sketch;
float straight(vec2 p) { float z = texture2D(depthMap, p).r * 2.0 - 1.0; return 2.0 * clip.x * clip.y / (clip.y + clip.x - z * (clip.y - clip.x)); }
vec4 soft(float centre) {
  vec4 sum = vec4(0.0);
  float weight = 0.0;
  for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) {
    vec2 p = uv + (vec2(float(x), float(y)) - 1.5) * aoPixel;
    float w = exp(-abs(straight(p) - centre) / (centre * 0.02 + 0.02));
    sum += texture2D(occlusion, p) * w;
    weight += w;
  }
  return sum / max(weight, 0.0001);
}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 clean(vec2 p) {
  vec3 nw = texture2D(scene, p + vec2(-1.0, -1.0) * pixel).rgb, ne = texture2D(scene, p + vec2(1.0, -1.0) * pixel).rgb;
  vec3 sw = texture2D(scene, p + vec2(-1.0, 1.0) * pixel).rgb, se = texture2D(scene, p + vec2(1.0, 1.0) * pixel).rgb;
  vec3 m = texture2D(scene, p).rgb;
  float lnw = luma(nw), lne = luma(ne), lsw = luma(sw), lse = luma(se), lm = luma(m);
  float lo = min(lm, min(min(lnw, lne), min(lsw, lse))), hi = max(lm, max(max(lnw, lne), max(lsw, lse)));
  vec2 dir = vec2(-((lnw + lne) - (lsw + lse)), (lnw + lsw) - (lne + lse));
  float cut = max((lnw + lne + lsw + lse) * 0.25 * 0.125, 1.0 / 128.0);
  float inv = 1.0 / (min(abs(dir.x), abs(dir.y)) + cut);
  dir = clamp(dir * inv, vec2(-8.0), vec2(8.0)) * pixel;
  vec3 a = 0.5 * (texture2D(scene, p + dir * (1.0 / 3.0 - 0.5)).rgb + texture2D(scene, p + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture2D(scene, p + dir * -0.5).rgb + texture2D(scene, p + dir * 0.5).rgb);
  float lb = luma(b);
  return (lb < lo || lb > hi) ? a : b;
}
/* The realistic look finished like a photograph: colour thrown back from nearby surfaces, a soft glow round what is
   bright, a film-like curve, greens a little calmer than paint, warm light against cool shade and darker corners. */
vec3 develop(vec3 c, vec3 bounce) {
  c += bounce * c * 0.9;
  vec3 glow = vec3(0.0);
  for (int k = 0; k < 8; k++) {
    float a = float(k) * 0.785398;
    glow += max(texture2D(scene, uv + vec2(cos(a), sin(a)) * pixel * (k < 4 ? 5.0 : 11.0)).rgb - 0.82, 0.0);
  }
  c += glow * 0.11;
  c = clamp(c, 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.3);
  c -= max(c - 0.76, 0.0) * 0.42; // the brightest whites are held back, so their shape still shows
  float l = luma(c);
  float green = clamp((c.g - max(c.r, c.b)) * 4.0, 0.0, 1.0);
  c = mix(vec3(l), c, 1.04 - 0.2 * green);
  c *= mix(vec3(1.01, 0.995, 1.0), vec3(1.03, 1.0, 0.955), smoothstep(0.15, 0.75, l));
  vec2 q = uv - 0.5;
  return c * (1.0 - 0.2 * smoothstep(0.14, 0.5, dot(q, q)));
}
/* Ink: a dark line wherever the surface turns a corner or one thing stands in front of another. Depth seen from the eye bends
   along a flat surface but its reciprocal does not, so any bend in the reciprocal is a real edge, whatever the angle. */
${RING}
float ink(vec2 p, float width) {
  if (texture2D(depthMap, p).r > 0.99999) return 0.0;
  vec2 o = pixel * width;
  float c = 1.0 / straight(p);
  float bx = abs(1.0 / straight(p + vec2(o.x, 0.0)) + 1.0 / straight(p - vec2(o.x, 0.0)) - 2.0 * c);
  float by = abs(1.0 / straight(p + vec2(0.0, o.y)) + 1.0 / straight(p - vec2(0.0, o.y)) - 2.0 * c);
  float line = smoothstep(0.012, 0.04, max(bx, by) / c); // the same fine line in both looks
  float deep = smoothstep(0.05, 0.08, max(bx, by) / c);
  if (line > deep) line = max(deep, line * smoothstep(0.012, 0.03, ring(p) / c)); // no black dots on bumpy cloth
  return line;
}
void main() {
  float d = straight(uv);
  vec4 shaded = texture2D(depthMap, uv).r > 0.99999 ? vec4(0.0, 0.0, 0.0, 1.0) : soft(d);
  float dark = shaded.a;
  float a0 = texture2D(scene, uv).a;
  float leafy = a0 >= 0.96 && a0 < 0.99 ? 1.0 : 0.0;
  float drawn = a0 > 0.5 && a0 < 0.96 ? 1.0 : 0.0; // people and animals get a bolder, comic-book line
  for (int k = 0; k < 4; k++) {
    vec2 s = k == 0 ? vec2(2.5, 0.0) : (k == 1 ? vec2(-2.5, 0.0) : (k == 2 ? vec2(0.0, 2.5) : vec2(0.0, -2.5)));
    float an = texture2D(scene, uv + s * pixel).a;
    if (an > 0.5 && an < 0.96) drawn = 1.0;
  }
  float outside = a0 >= 0.96 && a0 < 0.97 ? 1.0 : 0.0;
  vec3 colour = clean(uv) * mix(1.0, dark, mix(strength * (1.0 - 0.9 * drawn), 0.6 * (1.0 - smoothstep(14.0, 24.0, d)), outside));
  colour = mix(colour, vec3(0.07, 0.065, 0.065), ink(uv, mix(1.0, 1.3, drawn)) * mix(0.95, a0 < 0.97 ? 0.0 : 0.2, leafy) * step(0.5, sketch));
  if (sketch < 0.5) colour = develop(colour, shaded.rgb);
  gl_FragColor = vec4(colour, 1.0);
}`;

  /* Line drawing: a heavier outline where one thing stands in front of another, laid over the fine lines. */
  const OUTLINE = `precision highp float;
varying vec2 uv;
uniform sampler2D depthMap;
uniform vec2 pixel, clip;
float straight(vec2 p) { float z = texture2D(depthMap, p).r * 2.0 - 1.0; return 2.0 * clip.x * clip.y / (clip.y + clip.x - z * (clip.y - clip.x)); }
${RING}
void main() {
  float c = 1.0 / straight(uv), line = 0.0, deep = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 o = i == 0 ? vec2(1.0, 0.0) : (i == 1 ? vec2(0.0, 1.0) : (i == 2 ? vec2(0.7, 0.7) : vec2(0.7, -0.7)));
    float bend = 1.0 / straight(uv + o * pixel) + 1.0 / straight(uv - o * pixel) - 2.0 * c;
    // only the far side of a step is inked, so the line is one stroke wide and sits just outside the nearer thing
    line = max(line, smoothstep(0.006, 0.022, bend / c));
    deep = max(deep, smoothstep(0.05, 0.08, bend / c));
  }
  // specks are dropped; a deep step is always inked, however thin the thing
  if (line > deep) line = max(deep, line * smoothstep(0.005, 0.016, ring(uv) / c));
  gl_FragColor = vec4(0.07, 0.07, 0.08, 1.0) * (line * 0.9);
}`;

  function create(canvas, options = {}) {
    let lampRoom = 24, told = '', inReach = [];
    const LAMP_REACH = 12;
    const small = !!options.small; // little pictures: no shadows
    const gentle = !!options.plain; // after a graphics crash: none of the costly effects
    let gl = null, sky = null, ground = null, post = null, program = null, buffers = null, mesh = null, queued = false, drawing = 'lines';
    let parts = null, pics = new Map(); // the solid things sorted by library picture, and the pictures held
    const orbit = { target: [0, 0, 0], turn: 0, tilt: 0.85, far: 10 };
    /* Standing inside the plan: a spot on the floor, which way you face, and how high your eyes are. */
    const eye = { x: 0, z: 0, yaw: 0, pitch: 0, height: 1.55, foot: 0, lift: 0 }; // foot: the step stood on; lift follows it smoothly
    let mode = 'orbit', tour = null, held = {}, last = 0, running = false;
    const pace = { ahead: 0, aside: 0, turn: 0 }; // how fast the walker is going, easing toward what is held
    let gait = { speed: 1.4, fov: 0.52 };        // walking speed in metres a second; half the height of the view, radians
    /* At eye level you can follow a person walking about (default) or see through their eyes. */
    let follow = false; // eye level means through your own eyes unless asked otherwise
    const walk = { phase: 0, amp: 0, lx: null, lz: null };
    /* Followed from behind, the person turns to face where they are walking (`heading`) while the view holds still;
       the camera only drifts after them once they near the edge of the picture, and never passes through a wall. */
    let heading = 0, who = 'woman';
    const focus = { x: 0, z: 0 };
    /* The camera walks behind at about eye level. A wall or anything tall behind them brings it in close rather than
       over the top, and with no room at all you see through their eyes. */
    const AWAY = 2.2;
    let shown = Infinity, shownAt = 0, close = false, tall = null;
    /* The triangles standing about head height, which are all the camera can run into. */
    function tallOnes() {
      if (tall && tall.of === mesh) return tall;
      const v = mesh.solid, list = [];
      for (let i = 0; i + 29 < v.length; i += 30) {
        const a = v[i + 1], b = v[i + 11], c = v[i + 21];
        if (Math.max(a, b, c) > 1.35 && Math.min(a, b, c) < 2.1) list.push(i);
      }
      return (tall = { of: mesh, list });
    }
    /* How much of the way from one point to another is open, 0 to 1. */
    function openWay(from, to) {
      const v = mesh.solid, [ox, oy, oz] = from, d = sub(to, from);
      const x0 = Math.min(ox, to[0]), x1 = Math.max(ox, to[0]), z0 = Math.min(oz, to[2]), z1 = Math.max(oz, to[2]);
      let best = 1;
      for (const i of tallOnes().list) {
        const ax = v[i], az = v[i + 2], bx = v[i + 10], bz = v[i + 12], cx = v[i + 20], cz = v[i + 22];
        if ((ax < x0 && bx < x0 && cx < x0) || (ax > x1 && bx > x1 && cx > x1) || (az < z0 && bz < z0 && cz < z0) || (az > z1 && bz > z1 && cz > z1)) continue;
        const a = [ax, v[i + 1], az], e = sub([bx, v[i + 11], bz], a), f = sub([cx, v[i + 21], cz], a);
        const p = cross(d, f), det = dot(e, p);
        if (Math.abs(det) < 1e-9) continue;
        const s = sub(from, a), u = dot(s, p) / det;
        if (u < 0 || u > 1) continue;
        const q = cross(s, e), w = dot(d, q) / det;
        if (w < 0 || u + w > 1) continue;
        const t = dot(f, q) / det;
        if (t > 0.05 && t < best) best = t;
      }
      return best;
    }
    function behind() {
      const dx = eye.x - focus.x, dz = eye.z - focus.z, off = Math.hypot(dx, dz), slack = 0.45;
      if (off > 4) Object.assign(focus, { x: eye.x, z: eye.z }); // moved somewhere else altogether
      else if (off > slack) { focus.x += (dx / off) * (off - slack); focus.z += (dz / off) * (off - slack); }
      const walls = mesh && mesh.walk;
      // never circle a spot on the other side of a wall from them
      if (walls && walls.reach(eye.x, eye.z, focus.x, focus.z, 0.1) < Math.hypot(eye.x - focus.x, eye.z - focus.z) - 0.01) Object.assign(focus, { x: eye.x, z: eye.z });
      const bx = Math.sin(eye.yaw), bz = Math.cos(eye.yaw);
      let room = walls ? walls.reach(focus.x, focus.z, focus.x + bx * AWAY, focus.z + bz * AWAY, 0.18) : AWAY;
      if (mesh && mesh.solid) { // two looks a little apart, so a lamp cord or a chair leg does not count
        const look = (side) => openWay([focus.x + bz * side, eye.height, focus.z - bx * side], [focus.x + bz * side + bx * AWAY, eye.height + 0.15, focus.z - bx * side + bz * AWAY]);
        const open = Math.max(look(-0.14), look(0.14));
        if (open < 1) room = Math.min(room, Math.max(0, open * AWAY - 0.15));
      }
      // in at once, back out gently
      const now = performance.now(), gap = Math.min(0.1, (now - shownAt) / 1000);
      shown = room < shown ? room : Math.min(room, shown + gap * 2.5);
      shownAt = now;
      if (shown < room - 0.01) redraw();
      close = shown < 0.4;
      if (close) return firstPerson();
      const high = Math.max(0.6, Math.min(2.15, eye.height + 0.15 + 0.3 * (1 - shown / AWAY) - eye.pitch * shown * 0.55));
      const aim = eye.height * 0.8 + eye.pitch, level = shown + 1;
      return { target: [focus.x - bx, aim, focus.z - bz], turn: eye.yaw, tilt: Math.atan2(high - aim, level), far: Math.hypot(high - aim, level), near: 0.1, end: 400, fov: gait.fov + 0.08 };
    }
    const firstPerson = () => ({ target: [eye.x, eye.height, eye.z], turn: eye.yaw, tilt: -eye.pitch, far: 0, near: 0.05, end: 400, fov: gait.fov });
    let liftedAt = 0;
    const raised = (cam) => ({ ...cam, target: [cam.target[0], cam.target[1] + eye.lift, cam.target[2]] });
    const camera = () => {
      if (mode !== 'eye') return orbit;
      // the view rises and falls with the stairs rather than jolting a step at a time
      const now = performance.now(), dt = Math.min(0.1, (now - liftedAt) / 1000);
      liftedAt = now;
      eye.lift += (eye.foot - eye.lift) * Math.min(1, dt * 12);
      if (Math.abs(eye.foot - eye.lift) > 0.004) redraw(); else eye.lift = eye.foot;
      return raised(follow ? behind() : firstPerson());
    };

    const USUAL_SUN = unit([0.7, 0.8, 0.45]);
    let SUN = USUAL_SUN, day = null; // `day` is { env, north } while the sun is the site's own at a chosen time
    let air = { sunTint: [1, 1, 1], fillTint: [1, 1, 1], horizon: [0.8, 0.85, 0.9], zenith: [0.38, 0.57, 0.86], cloud: 0 };
    /* What the hour changes, given to whichever program is in use. */
    const hour = (prog) => {
      for (const [name, v] of [['sunTint', air.sunTint], ['fillTint', air.fillTint], ['haze', air.horizon], ['horizon', air.horizon], ['zenith', air.zenith]]) gl.uniform3fv(gl.getUniformLocation(prog, name), v);
      gl.uniform1f(gl.getUniformLocation(prog, 'cloudy'), air.cloud);
    };
    const SHADOW_SIZE = 2048;
    let shadow = null, shadowDirty = true, shadowProgram = null, derivs = null;
    /* The matrix that looks along the sun's rays and fits the whole plan in view, for the shadow map. */
    function sunMatrix() {
      const f = [-sunNow[0], -sunNow[1], -sunNow[2]], right = unit(cross(f, [0, 1, 0])), up = cross(right, f);
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      const round = mesh.land ? 26 : 0, top = mesh.land ? Math.max(mesh.max[1], 11) : mesh.max[1];
      for (const x of [mesh.min[0] - round, mesh.max[0] + round]) for (const y of [mesh.min[1], top]) for (const z of [mesh.min[2] - round, mesh.max[2] + round]) {
        [dot(right, [x, y, z]), dot(up, [x, y, z]), dot(f, [x, y, z])].forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); });
      }
      const pad = 0.4, span = lo.map((v, i) => hi[i] - v + 2 * pad);
      const rows = [right, up, f].map((axis, i) => [axis[0] * (2 / span[i]), axis[1] * (2 / span[i]), axis[2] * (2 / span[i]), -(2 * (lo[i] - pad)) / span[i] - 1]);
      return new Float32Array([0, 1, 2, 3].flatMap((c) => [rows[0][c], rows[1][c], rows[2][c], c === 3 ? 1 : 0]));
    }

    function start() {
      const wanted = { antialias: !gentle, alpha: !!options.alpha, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' };
      // a browser short of graphics memory will sometimes give a plainer surface where it refuses the fine one
      gl = canvas.getContext('webgl', wanted) || canvas.getContext('webgl', { ...wanted, antialias: false }) || canvas.getContext('experimental-webgl', { ...wanted, antialias: false });
      if (!gl) throw new Error('Your browser has switched 3D off. Restart it completely: in Chrome type chrome://restart in the address bar; on iPad swipe Safari away. Closing the windows may not be enough.');
      const link = (vertex, fragment) => {
        const compile = (type, source) => {
          const part = gl.createShader(type);
          gl.shaderSource(part, source);
          gl.compileShader(part);
          if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) console.warn('3D shader', gl.getShaderInfoLog(part));
          return part;
        };
        const made = gl.createProgram();
        gl.attachShader(made, compile(gl.VERTEX_SHADER, vertex));
        gl.attachShader(made, compile(gl.FRAGMENT_SHADER, fragment));
        ['position', 'normal', 'colour', 'libUv'].forEach((name, i) => gl.bindAttribLocation(made, i, name));
        gl.linkProgram(made);
        if (!gl.getProgramParameter(made, gl.LINK_STATUS)) console.warn('3D link', gl.getProgramInfoLog(made), [...made.__s || []]);
        return gl.getProgramParameter(made, gl.LINK_STATUS) ? made : null;
      };
      derivs = gl.getExtension('OES_standard_derivatives');
      // as many lamps as this graphics chip has room for: a house fully planned has dozens on a floor
      const lit = (rough) => FRAGMENT(rough).split('LAMP_ROOM').join(String(lampRoom));
      lampRoom = gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) >= 221 ? 64 : 24;
      program = derivs ? link(VERTEX, lit(true)) : null;
      if (!program) { derivs = null; program = link(VERTEX, lit(false)); }
      if (!program && lampRoom > 24) { lampRoom = 24; program = link(VERTEX, lit(false)); }
      if (!program) throw new Error('This browser cannot show 3D.');
      buffers = { ceiling: gl.createBuffer(), ceilingLines: gl.createBuffer(), solid: gl.createBuffer(), clear: gl.createBuffer(), lines: gl.createBuffer(), clearLines: gl.createBuffer(), trimLines: gl.createBuffer(), walker: gl.createBuffer(), walkerClear: gl.createBuffer() };
      shadow = null;
      if (!small && !gentle && gl.getExtension('WEBGL_depth_texture')) { // a map of what the sun can see, for shadows
        shadowProgram = link(SHADOW_VERTEX, SHADOW_FRAGMENT);
        const depth = gl.createTexture(), colour = gl.createTexture(), frame = gl.createFramebuffer();
        gl.bindTexture(gl.TEXTURE_2D, depth);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT, SHADOW_SIZE, SHADOW_SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
        for (const [pname, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, pname, value);
        gl.bindTexture(gl.TEXTURE_2D, colour);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SHADOW_SIZE, SHADOW_SIZE, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colour, 0);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
        const ok = shadowProgram && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (ok) shadow = { depth, frame, ready: false };
      }
      sky = small ? null : link(QUAD, SKY);
      ground = gl.createBuffer();
      post = null;
      if (!small && !gentle && gl.getExtension('WEBGL_depth_texture')) {
        const occlude = link(QUAD, OCCLUDE), compose = link(QUAD, COMPOSE), outline = link(QUAD, OUTLINE);
        if (occlude && compose) {
          const quad = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, quad);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
          post = { occlude, compose, outline, quad, sceneFrame: gl.createFramebuffer(), occlusionFrame: gl.createFramebuffer(), colour: gl.createTexture(), depth: gl.createTexture(), occlusion: gl.createTexture(), w: 0, h: 0 };
        }
      }
      shadowDirty = true;
      photoState = null;
      pics = new Map(); // a new graphics context holds none of the old pictures
      parts = null;
      for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i);
    }

    /* The pictures of the library surfaces in this plan. Only those in view's plan are held, MatPics.MOST at the
       very most, and at half size on a small view. */
    function libPicture(url) {
      let pic = pics.get(url);
      if (pic) return pic;
      pics.set(url, (pic = { texture: null }));
      const image = new Image(), context = gl, mine = pics;
      image.onload = () => {
        if (pics !== mine || pics.get(url) !== pic || context.isContextLost()) return;
        const side = small || gentle ? 256 : 512, fit = document.createElement('canvas');
        fit.width = fit.height = side;
        fit.getContext('2d').drawImage(image, 0, 0, side, side);
        context.activeTexture(context.TEXTURE15);
        context.bindTexture(context.TEXTURE_2D, (pic.texture = context.createTexture()));
        context.texImage2D(context.TEXTURE_2D, 0, context.RGB, context.RGB, context.UNSIGNED_BYTE, fit);
        context.generateMipmap(context.TEXTURE_2D);
        context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR_MIPMAP_LINEAR);
        context.activeTexture(context.TEXTURE0);
        redraw();
      };
      image.src = url;
      return pic;
    }

    /* The solid things, those wearing a library picture last and with that picture bound. */
    function drawSolid() {
      if (!mesh.solid.length) return;
      const where = gl.getUniformLocation(program, 'libPic');
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.solid);
      point();
      gl.drawArrays(gl.TRIANGLES, 0, parts.plain);
      for (const group of parts.groups) {
        const pic = libPicture(group.url);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers.solid);
        point();
        if (pic.texture) { // until it arrives, the surface keeps its plain pattern
          gl.activeTexture(gl.TEXTURE14);
          gl.bindTexture(gl.TEXTURE_2D, pic.texture);
          gl.uniform1i(gl.getUniformLocation(program, 'tStone'), 14);
          gl.uniform4f(where, ...group.mean, Math.max(0.01, group.gloss));
          gl.bindBuffer(gl.ARRAY_BUFFER, group.buffer);
          gl.enableVertexAttribArray(3);
          // the group's own list starts at nought, so its corners are pointed at from `first`
          gl.vertexAttribPointer(3, 2, gl.FLOAT, false, 8, 0);
          gl.bindBuffer(gl.ARRAY_BUFFER, buffers.solid);
          gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, group.first * 40);
          gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, group.first * 40 + 12);
          gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, group.first * 40 + 24);
          gl.drawArrays(gl.TRIANGLES, 0, group.count);
          gl.disableVertexAttribArray(3);
          gl.uniform4f(where, 0, 0, 0, 0);
          if (photoState && photoState.textures[10]) gl.bindTexture(gl.TEXTURE_2D, photoState.textures[10]); // stone's own, back
        } else gl.drawArrays(gl.TRIANGLES, group.first, group.count);
        gl.activeTexture(gl.TEXTURE0);
      }
      point();
    }

    function upload() {
      for (const group of parts?.groups || []) gl.deleteBuffer(group.buffer);
      parts = window.MatPics.split(mesh.solid);
      for (const group of parts.groups) {
        gl.bindBuffer(gl.ARRAY_BUFFER, (group.buffer = gl.createBuffer()));
        gl.bufferData(gl.ARRAY_BUFFER, group.uv, gl.STATIC_DRAW);
        group.uv = null; // the graphics chip has it now
      }
      const wanted = new Set(parts.groups.map((g) => g.url));
      for (const [url, pic] of pics) if (!wanted.has(url)) { gl.deleteTexture(pic.texture); pics.delete(url); }
      for (const key of ['solid', 'clear', 'lines', 'clearLines', 'trimLines', 'ceiling', 'ceilingLines']) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[key]);
        gl.bufferData(gl.ARRAY_BUFFER, (key === 'solid' ? parts.data : mesh[key]) || new Float32Array(0), gl.STATIC_DRAW);
      }
      shadowDirty = true;
    }

    /* The photographs of outdoor surfaces, on texture units of their own past the shadow map and mirrors. Until
       they arrive, or where a machine has too few units, the worked-out textures stand in. */
    const PHOTOS = ['grass', 'asphalt', 'concrete', 'shingles', 'soil', 'gravel', 'snow', 'bark', 'foliage', 'siding', 'stone', 'planks'];
    const UNIFORMS = ['tGrass', 'tAsphalt', 'tConcrete', 'tShingle', 'tSoil', 'tGravel', 'tSnow', 'tBark', 'tFoliage', 'tSiding', 'tStone', 'tPlanks'];
    let photoState = null;
    function loadPhotos() {
      if (small || photoState || gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS) < 4 + PHOTOS.length) return;
      const mine = photoState = { ready: false, left: PHOTOS.length, textures: [] }, context = gl;
      PHOTOS.forEach((name, i) => {
        const picture = new Image();
        picture.onload = () => {
          if (photoState !== mine || context.isContextLost()) return;
          const texture = mine.textures[i] = context.createTexture();
          context.activeTexture(context.TEXTURE4 + i);
          context.bindTexture(context.TEXTURE_2D, texture);
          context.texImage2D(context.TEXTURE_2D, 0, context.RGB, context.RGB, context.UNSIGNED_BYTE, picture);
          context.generateMipmap(context.TEXTURE_2D);
          context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR_MIPMAP_LINEAR);
          const sharp = context.getExtension('EXT_texture_filter_anisotropic');
          if (sharp) context.texParameterf(context.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
          context.activeTexture(context.TEXTURE0);
          if (--mine.left === 0) { mine.ready = true; shadowDirty = true; redraw(); }
        };
        picture.src = `textures/${name}.webp`;
      });
    }
    function usePhotos(which) {
      UNIFORMS.forEach((name, i) => gl.uniform1i(gl.getUniformLocation(which, name), 4 + i));
    }

    const point = () => { gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 40, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 40, 12); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 40, 24); };

    /* What the sun can see, drawn once for each new plan. */
    function castShadows() {
      shadowDirty = false;
      if (!shadow || !mesh.solid.length) { if (shadow) shadow.ready = false; return; }
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadow.frame);
      gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
      gl.clearColor(1, 1, 1, 1);
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(shadowProgram);
      usePhotos(shadowProgram);
      gl.uniformMatrix4fv(gl.getUniformLocation(shadowProgram, 'lightCamera'), false, shadow.matrix = sunMatrix());
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 3);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.solid);
      point();
      gl.drawArrays(gl.TRIANGLES, 0, mesh.solid.length / 10);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      shadow.ready = true;
    }

    /* Size the off-screen pictures the scene is drawn into before the finishing pass. */
    function sizePost(width, height) {
      if (post.w === width && post.h === height) return;
      post.w = width; post.h = height;
      const aw = Math.max(1, width >> 1), ah = Math.max(1, height >> 1);
      const make = (texture, w, h, format, type, filter) => {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, format, type, null);
        for (const [pname, value] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, pname, value);
      };
      make(post.colour, width, height, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
      make(post.depth, width, height, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
      make(post.occlusion, aw, ah, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, post.sceneFrame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, post.colour, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, post.depth, 0);
      const sceneOk = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, post.occlusionFrame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, post.occlusion, 0);
      const occlusionOk = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      post.ok = sceneOk && occlusionOk;
      if (!post.ok) console.warn('3D post framebuffers', sceneOk, occlusionOk);
    }

    /* Crease shading from the depth picture, then the scene with that shading and smoothed edges, onto the screen. */
    function finishPicture(width, height, cam, share = 1) {
      const near = cam.near || Math.max(0.05, cam.far / 200), end = cam.end || cam.far * 6 + 100;
      const lens = [width / height, Math.tan(cam.fov || 0.35)];
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.depthMask(false);
      gl.disableVertexAttribArray(1);
      gl.disableVertexAttribArray(2);
      gl.bindBuffer(gl.ARRAY_BUFFER, post.quad);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const put = (program, name, ...v) => gl[`uniform${v.length}f`](gl.getUniformLocation(program, name), ...v);
      const unit = (n, texture) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, texture); };
      gl.bindFramebuffer(gl.FRAMEBUFFER, post.occlusionFrame);
      gl.viewport(0, 0, Math.max(1, width >> 1), Math.max(1, height >> 1));
      gl.useProgram(post.occlude);
      unit(0, post.depth);
      unit(1, post.colour);
      gl.uniform1i(gl.getUniformLocation(post.occlude, 'depthMap'), 0);
      gl.uniform1i(gl.getUniformLocation(post.occlude, 'scene'), 1);
      put(post.occlude, 'spin', halton(still, 11));
      put(post.occlude, 'real', sketchOn ? 0 : 1);
      put(post.occlude, 'texel', 1 / width, 1 / height);
      put(post.occlude, 'lens', lens[0], lens[1]);
      put(post.occlude, 'clip', near, end);
      put(post.occlude, 'reach', 0.55);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.useProgram(post.compose);
      unit(0, post.colour); unit(1, post.occlusion); unit(2, post.depth);
      ['scene', 'occlusion', 'depthMap'].forEach((name, i) => gl.uniform1i(gl.getUniformLocation(post.compose, name), i));
      put(post.compose, 'pixel', 1 / width, 1 / height);
      put(post.compose, 'aoPixel', 1 / Math.max(1, width >> 1), 1 / Math.max(1, height >> 1));
      put(post.compose, 'clip', near, end);
      put(post.compose, 'strength', sketchOn ? 0.16 : 0.9);
      put(post.compose, 'sketch', sketchOn ? 1 : 0);
      if (share < 1) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, share); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0);
      gl.enableVertexAttribArray(1);
      gl.enableVertexAttribArray(2);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
    }

    /* The depth of the solid things drawn once more off screen, and the outlines found in it laid over the line drawing. */
    function outlinePicture(width, height, cam) {
      sizePost(width, height);
      if (!post.ok) return;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, null); // not reading the picture being drawn into
      gl.bindFramebuffer(gl.FRAMEBUFFER, post.sceneFrame);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program);
      for (const key of ['solid', 'ceiling']) {
        if ((key === 'ceiling' && !ceilingSeen(cam)) || !mesh[key] || !mesh[key].length) continue;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[key]);
        point();
        gl.drawArrays(gl.TRIANGLES, 0, mesh[key].length / 10);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.disableVertexAttribArray(1);
      gl.disableVertexAttribArray(2);
      gl.useProgram(post.outline);
      gl.bindBuffer(gl.ARRAY_BUFFER, post.quad);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, post.depth);
      gl.uniform1i(gl.getUniformLocation(post.outline, 'depthMap'), 0);
      gl.uniform2f(gl.getUniformLocation(post.outline, 'pixel'), 1 / width, 1 / height);
      gl.uniform2f(gl.getUniformLocation(post.outline, 'clip'), cam.near || Math.max(0.05, cam.far / 200), cam.end || cam.far * 6 + 100);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enableVertexAttribArray(1);
      gl.enableVertexAttribArray(2);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
    }

    /* The sky behind everything, with the sun in it. */
    function paintSky(cam, aspect, plane) {
      let { right, up, back } = frame(cam);
      if (plane) { const flip = (v) => { const k = 2 * dot(v, plane.n); return [v[0] - k * plane.n[0], v[1] - k * plane.n[1], v[2] - k * plane.n[2]]; }; right = flip(right); up = flip(up); back = flip(back); }
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disableVertexAttribArray(1);
      gl.disableVertexAttribArray(2);
      gl.bindBuffer(gl.ARRAY_BUFFER, post ? post.quad : quadBuffer());
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.useProgram(sky);
      for (const [name, v] of [['right', right], ['up', up], ['back', back], ['sunDir', SUN]]) gl.uniform3fv(gl.getUniformLocation(sky, name), v);
      hour(sky);
      gl.uniform2f(gl.getUniformLocation(sky, 'lens'), aspect, Math.tan(cam.fov || 0.35));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enableVertexAttribArray(1);
      gl.enableVertexAttribArray(2);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
    }
    /* Looking straight down with no perspective, so a picture lines up with the item's outline exactly. */
    let overhead = null;
    /* Mirrors and water: flat reflective faces found in the glass buffer, each drawn again, mirrored, for a true reflection. */
    const MIRROR = [0.81, 0.84, 0.855], WATER = [0.373, 0.714, 0.851];
    let planes = [], reflect = null, dummy = null, sketchOn = true, ceilingMode = 'inside';
    /* Ceilings show from below only, always, or never. */
    const ceilingSeen = (cam) => ceilingMode === 'always' || (ceilingMode !== 'never' && frame(cam).eye[1] < (mesh.ceilingAt || 0) - 0.02);
    const near = (c, k) => Math.abs(c[0] - k[0]) + Math.abs(c[1] - k[1]) + Math.abs(c[2] - k[2]) < 0.07;
    function findPlanes() {
      planes = [];
      const v = mesh && mesh.clear;
      if (!v || small) return;
      const found = new Map();
      for (let i = 0; i + 30 <= v.length; i += 30) {
        const c = [v[i + 6], v[i + 7], v[i + 8]], mirror = near(c, MIRROR), water = near(c, WATER);
        if (!mirror && !water) continue;
        const n = unit([v[i + 3], v[i + 4], v[i + 5]]);
        const d = -dot(n, [v[i], v[i + 1], v[i + 2]]);
        const key = [n.map((x) => Math.round(x * 25)).join(','), Math.round(d * 40)].join('|');
        const a = cross(sub([v[i + 10], v[i + 11], v[i + 12]], [v[i], v[i + 1], v[i + 2]]), sub([v[i + 20], v[i + 21], v[i + 22]], [v[i], v[i + 1], v[i + 2]]));
        const area = Math.hypot(...a) / 2;
        let e = found.get(key);
        if (!e) found.set(key, e = { n, d, area: 0, at: [0, 0, 0], water, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] });
        e.area += area;
        for (const o of [0, 10, 20]) for (let k = 0; k < 3; k++) { e.lo[k] = Math.min(e.lo[k], v[i + o + k]); e.hi[k] = Math.max(e.hi[k], v[i + o + k]); }
        for (let k = 0; k < 3; k++) e.at[k] += (v[i + k] + v[i + 10 + k] + v[i + 20 + k]) / 3 * area;
      }
      planes = [...found.values()].filter((e) => e.area > 0.05).map((e) => ({ ...e, at: e.at.map((x) => x / e.area) }));
    }
    const mirrorMatrix = (n, d) => new Float32Array([
      1 - 2 * n[0] * n[0], -2 * n[0] * n[1], -2 * n[0] * n[2], 0,
      -2 * n[1] * n[0], 1 - 2 * n[1] * n[1], -2 * n[1] * n[2], 0,
      -2 * n[2] * n[0], -2 * n[2] * n[1], 1 - 2 * n[2] * n[2], 0,
      -2 * d * n[0], -2 * d * n[1], -2 * d * n[2], 1]);
    function straightDown(cam, { w, h }) {
      const { eye, right, up, back } = frame(cam);
      const view = [right, up, back].map((axis) => [axis[0], axis[1], axis[2], -dot(axis, eye)]);
      const rows = [view[0].map((v) => (v * 2) / w), view[1].map((v) => (v * 2) / h), view[2].map((v, i) => (-v - (i === 3 ? 30.5 : 0)) / 29.5), [0, 0, 0, 1]];
      return new Float32Array([0, 1, 2, 3].flatMap((column) => rows.map((row) => row[column])));
    }
    function lookDown(next) { overhead = next; }
    let plainQuad = null;
    function quadBuffer() {
      if (!plainQuad) {
        plainQuad = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, plainQuad);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      }
      return plainQuad;
    }

    /* A wide plain ground under the whole plan, so it sits on a site instead of floating in a void. */
    function paintGround() {
      // well under the surroundings when there are some, so the two never flicker through one another
      const y = Math.min(-0.03, mesh.min[1] - (mesh.land ? 0.7 : 0.02)), cx = (mesh.min[0] + mesh.max[0]) / 2, cz = (mesh.min[2] + mesh.max[2]) / 2, r = 1500;
      const pale = mesh.land ? mesh.land.map((v) => v * (sketchOn ? 1 : 0.8)) : sketchOn ? [0.8, 0.79, 0.77] : [0.62, 0.61, 0.58];
      const corner = (x, z) => [cx + x, y, cz + z, 0, 1, 0, ...(mesh.land ? mesh.land : pale), mesh.landStuff || 1];
      gl.bindBuffer(gl.ARRAY_BUFFER, ground);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([corner(-r, -r), corner(r, -r), corner(r, r), corner(-r, -r), corner(r, r), corner(-r, r)].flat()), gl.DYNAMIC_DRAW);
      point();
      // seen from standing height it melts into the sky a little way out, so no window shows a line across it
      const fog = gl.getUniformLocation(program, 'fogFrom'), usual = gl.getUniform(program, fog);
      // and it is left out of the depth picture, so the ink treats it as sky: no line at the horizon or round window frames
      const standing = mode === 'eye' && !overhead;
      if (standing) { gl.uniform1f(fog, 6); gl.depthMask(false); }
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      if (standing) gl.depthMask(true);
      gl.uniform1f(fog, usual);
    }

    /* The walking person, rebuilt each frame at the spot they stand. */
    let figure = null;
    function placeFigure() {
      figure = null;
      if (mode !== 'eye' || overhead || small || !window.Walker) return;
      const moved = walk.lx === null ? 0 : Math.hypot(eye.x - walk.lx, eye.z - walk.lz);
      walk.lx = eye.x; walk.lz = eye.z;
      if (moved > 1e-4) { walk.phase += moved * 4.2; walk.amp = Math.min(0.65, walk.amp + 0.25); } else walk.amp = 0;
      figure = window.Walker.build({ x: eye.x, z: eye.z }, { height: eye.height / 0.94, phase: walk.phase, amp: walk.amp, yaw: heading, who });
      if (eye.lift) for (const data of [figure.solid, figure.clear]) for (let i = 1; i < data.length; i += 10) data[i] += eye.lift; // up on the stairs
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.walker); gl.bufferData(gl.ARRAY_BUFFER, figure.solid, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.walkerClear); gl.bufferData(gl.ARRAY_BUFFER, figure.clear, gl.DYNAMIC_DRAW);
    }
    const drawFigure = (key) => {
      const data = figure && figure[key === 'walker' ? 'solid' : 'clear'];
      if (!data || !data.length) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[key]); point(); gl.drawArrays(gl.TRIANGLES, 0, data.length / 10);
    };
    const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    function blankTexture() {
      if (!dummy) {
        dummy = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, dummy);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([200, 210, 220, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      }
      return dummy;
    }
    /* Draw the scene again as seen in each chosen mirror or pool, into a picture the glass then shows. */
    function reflections(cam, width, height, chosen, outdoors) {
      // drawn as finely as the picture itself, so a mirror is as sharp as what stands in front of it
      const fit = Math.min(1, 2048 / Math.max(width, height)), rw = Math.max(1, Math.round(width * fit)), rh = Math.max(1, Math.round(height * fit));
      if (!reflect || reflect.w !== rw || reflect.h !== rh) {
        if (reflect) for (const r of reflect.items) { gl.deleteTexture(r.tex); gl.deleteFramebuffer(r.frame); gl.deleteRenderbuffer(r.depth); }
        reflect = { w: rw, h: rh, items: [0, 1, 2].map(() => {
          const tex = gl.createTexture(), frame = gl.createFramebuffer(), depth = gl.createRenderbuffer();
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, rw, rh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
          for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
          gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
          gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, rw, rh);
          gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
          return { tex, frame, depth, ok: gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
        }) };
      }
      const eyeAt = frame(cam).eye, aspect = width / height, camMatrix = matrix(cam, aspect);
      const put = (name, ...v) => gl[v.length === 1 ? 'uniform1f' : `uniform${v.length}f`](gl.getUniformLocation(program, name), ...v);
      chosen.forEach((pl, i) => {
        const r = reflect.items[i];
        if (!r.ok) { pl.skip = true; return; }
        gl.bindFramebuffer(gl.FRAMEBUFFER, r.frame);
        gl.viewport(0, 0, rw, rh);
        gl.clearColor(0.93, 0.945, 0.95, 1);
        gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (outdoors) paintSky(cam, aspect, pl);
        gl.useProgram(program);
        gl.uniformMatrix4fv(gl.getUniformLocation(program, 'camera'), false, camMatrix);
        gl.uniformMatrix4fv(gl.getUniformLocation(program, 'mirrorM'), false, mirrorMatrix(pl.n, pl.d));
        const lift = 2 * (dot(pl.n, eyeAt) + pl.d);
        gl.uniform3fv(gl.getUniformLocation(program, 'eyeAt'), [eyeAt[0] - lift * pl.n[0], eyeAt[1] - lift * pl.n[1], eyeAt[2] - lift * pl.n[2]]);
        gl.uniform4f(gl.getUniformLocation(program, 'clipPlane'), pl.n[0], pl.n[1], pl.n[2], pl.d);
        put('clipOn', 1); put('sketch', sketchOn ? 1 : 0); put('reflOn', 0); put('plain', 0); put('finish', 1);
        put('fogFrom', outdoors ? Math.max(60, (cam.far || 0) * 2.5) : 1e9);
        const shaded = shadow && shadow.ready;
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, blankTexture());
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, blankTexture());
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, blankTexture());
        gl.activeTexture(gl.TEXTURE0);
        if (shaded) { gl.bindTexture(gl.TEXTURE_2D, shadow.depth); gl.uniform1i(gl.getUniformLocation(program, 'shadowMap'), 0); gl.uniformMatrix4fv(gl.getUniformLocation(program, 'lightCamera'), false, shadow.matrix); }
        put('hasShadow', shaded ? 1 : 0); put('shadowSize', SHADOW_SIZE);
        usePhotos(program); put('photos', photoState && photoState.ready ? 1 : 0);
        gl.uniform3fv(gl.getUniformLocation(program, 'sunDir'), SUN);
        hour(program);
        gl.uniform1i(gl.getUniformLocation(program, 'reflA'), 1); gl.uniform1i(gl.getUniformLocation(program, 'reflB'), 2); gl.uniform1i(gl.getUniformLocation(program, 'reflC'), 3);
        if (outdoors) paintGround();
        if (sketchOn) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); }
        if (mesh.solid.length) { gl.bindBuffer(gl.ARRAY_BUFFER, buffers.solid); point(); gl.drawArrays(gl.TRIANGLES, 0, mesh.solid.length / 10); }
        if (pl.floor && mesh.ceiling && mesh.ceiling.length) { gl.bindBuffer(gl.ARRAY_BUFFER, buffers.ceiling); point(); gl.drawArrays(gl.TRIANGLES, 0, mesh.ceiling.length / 10); }
        if (sketchOn) { // the same ink lines as in front of the glass
          gl.disable(gl.POLYGON_OFFSET_FILL);
          put('plain', 1);
          gl.uniform4f(gl.getUniformLocation(program, 'paint'), 0.13, 0.12, 0.11, 1);
          if (mesh.lines && mesh.lines.length) { gl.bindBuffer(gl.ARRAY_BUFFER, buffers.lines); point(); gl.drawArrays(gl.LINES, 0, mesh.lines.length / 10); }
          put('plain', 0);
        }
        drawFigure('walker');
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      });
    }

    /* A realistic picture goes on improving while nothing moves: each further frame is drawn a fraction of a pixel
       to one side, with the sun a shade elsewhere across its own disc, and averaged into what is there. Edges come
       smooth and shadows soften the further they fall, as in a photograph. */
    const STILL = 40;
    let still = 0, waiting = 0, strayed = false, sunNow = SUN;
    const halton = (i, base) => { let f = 1, r = 0; while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base); } return r; };
    const settle = () => { if (!queued) paint(true); };
    function paint(more) {
      queued = false;
      cancelAnimationFrame(waiting);
      still = more === true ? still + 1 : 0;
      if (!gl || !mesh || gl.isContextLost()) return;
      const dpr = gentle ? 1 : Math.min(2, window.devicePixelRatio || 1);
      const width = Math.round(canvas.clientWidth * dpr), height = Math.round(canvas.clientHeight * dpr);
      if (!width || !height) return;
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      const lined = drawing === 'lines';
      const round = halton(still, 5) * 2 * Math.PI, out = Math.sqrt(halton(still, 7)) * 0.022;
      sunNow = still ? unit([SUN[0] + Math.cos(round) * out, SUN[1], SUN[2] + Math.sin(round) * out]) : SUN;
      if (still || strayed) shadowDirty = true;
      strayed = still > 0;
      if (!lined && shadowDirty) castShadows();
      const cam = overhead ? { target: [overhead.x, 0, overhead.z], turn: 0, tilt: Math.PI / 2 - 1e-4, far: 30 } : camera();
      if (!lined && post) sizePost(width, height);
      placeFigure();
      let chosen = [];
      if (!lined && !small && !overhead && planes.length) {
        const at = frame(cam).eye;
        const cm = matrix(cam, width / height);
        const seen = (p) => { // false only when the whole box around the mirror is off one side of the screen or behind us
          const out = [0, 0, 0, 0, 0];
          for (let c = 0; c < 8; c++) {
            const x = c & 1 ? p.hi[0] : p.lo[0], y = c & 2 ? p.hi[1] : p.lo[1], z = c & 4 ? p.hi[2] : p.lo[2];
            const cx = cm[0] * x + cm[4] * y + cm[8] * z + cm[12], cy = cm[1] * x + cm[5] * y + cm[9] * z + cm[13], cw = cm[3] * x + cm[7] * y + cm[11] * z + cm[15];
            if (cw < 0.01) { out[4]++; continue; }
            if (cx < -cw) out[0]++; if (cx > cw) out[1]++; if (cy < -cw) out[2]++; if (cy > cw) out[3]++;
          }
          return !out.some((k) => k === 8) && out[4] < 8;
        };
        chosen = planes.filter((p) => dot(p.n, at) + p.d > 0.03 && seen(p))
          .map((p) => ({ ...p, score: p.area / (1 + Math.hypot(p.at[0] - at[0], p.at[1] - at[1], p.at[2] - at[2])) }))
          .sort((a, b) => b.score - a.score).slice(0, 3);
        // standing on a floor indoors, it reflects too
        if (mode === 'eye' && !sketchOn && !gentle) chosen = [{ n: [0, 1, 0], d: -(eye.lift + 0.012), floor: true }, ...chosen.slice(0, 2)];
        if (chosen.length && !gentle) reflections(cam, width, height, chosen, !!sky);
        chosen = chosen.filter((p) => !p.skip);
      }
      const finishing = !lined && post && post.ok;
      gl.bindFramebuffer(gl.FRAMEBUFFER, finishing ? post.sceneFrame : null);
      gl.viewport(0, 0, width, height);
      if (lined) gl.clearColor(1, 1, 1, 1); else if (options.alpha) gl.clearColor(0, 0, 0, 0); else if (sketchOn) gl.clearColor(0.975, 0.975, 0.97, 1); else gl.clearColor(0.93, 0.945, 0.95, 1);
      gl.depthMask(true);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const outdoors = !lined && !small && sky;
      if (outdoors) paintSky(cam, width / height);
      gl.useProgram(program);
      gl.uniformMatrix4fv(gl.getUniformLocation(program, 'mirrorM'), false, IDENT);
      gl.uniform1f(gl.getUniformLocation(program, 'clipOn'), 0);
      gl.uniform1f(gl.getUniformLocation(program, 'sketch'), sketchOn ? 1 : 0);
      const standing = mode === 'eye' && !overhead;
      gl.uniform1f(gl.getUniformLocation(program, 'standing'), standing ? 1 : 0);
      gl.uniform1f(gl.getUniformLocation(program, 'shine'), standing && chosen.length && chosen[0].floor ? 1 : 0);
      if (standing && mesh.lamps) { // the lights nearest to where you are
        const from = frame(cam).eye, near = (l) => Math.hypot(l[0] - from[0], (l[1] - from[1]) * 2, l[2] - from[2]) - l[3];
        // a lamp far off or floors away adds nothing that can be seen, and every one counted slows each dot of the picture
        inReach = mesh.lamps.filter((l) => l[1] - from[1] < 3.5 && from[1] - l[1] < 4 && Math.hypot(l[0] - from[0], l[2] - from[2]) < LAMP_REACH);
        const list = new Float32Array(lampRoom * 4), shown = Math.min(lampRoom, inReach.length);
        inReach.sort((a, b) => near(a) - near(b)).slice(0, lampRoom).forEach((l, i) => list.set(l, i * 4));
        gl.uniform4fv(gl.getUniformLocation(program, 'lamps[0]'), list);
        gl.uniform1i(gl.getUniformLocation(program, 'lampCount'), shown);
      }
      // never let a lit house pass for a complete picture of itself when some lamps are left out
      const short = standing && inReach.length > lampRoom ? `Lit by the ${lampRoom} nearest of ${inReach.length} lamps around you.` : '';
      if (options.onLamps && short !== told) options.onLamps((told = short));
      gl.uniform1f(gl.getUniformLocation(program, 'reflOn'), chosen.length ? 1 : 0);
      gl.uniform2f(gl.getUniformLocation(program, 'viewSize'), width, height);
      for (let i = 0; i < 3; i++) {
        const pl = chosen[i];
        gl.uniform4f(gl.getUniformLocation(program, ['planeA', 'planeB', 'planeC'][i]), pl ? pl.n[0] : 0, pl ? pl.n[1] : 0, pl ? pl.n[2] : 0, pl ? pl.d : 1e6);
        gl.activeTexture(gl.TEXTURE1 + i);
        gl.bindTexture(gl.TEXTURE_2D, pl ? reflect.items[i].tex : blankTexture());
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(gl.getUniformLocation(program, 'reflA'), 1); gl.uniform1i(gl.getUniformLocation(program, 'reflB'), 2); gl.uniform1i(gl.getUniformLocation(program, 'reflC'), 3);
      if (mesh.land) loadPhotos();
      usePhotos(program);
      gl.uniform1f(gl.getUniformLocation(program, 'photos'), photoState && photoState.ready ? 1 : 0);
      const view = overhead ? straightDown(cam, overhead) : matrix(cam, width / height);
      if (still) { // the picture, nudged less than a pixel
        const dx = (halton(still, 2) - 0.5) * (2 / width), dy = (halton(still, 3) - 0.5) * (2 / height);
        for (const c of [0, 4, 8, 12]) { view[c] += dx * view[c + 3]; view[c + 1] += dy * view[c + 3]; }
      }
      gl.uniformMatrix4fv(gl.getUniformLocation(program, 'camera'), false, view);
      const shaded = !lined && shadow && shadow.ready;
      if (shaded) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, shadow.depth);
        gl.uniform1i(gl.getUniformLocation(program, 'shadowMap'), 0);
        gl.uniformMatrix4fv(gl.getUniformLocation(program, 'lightCamera'), false, shadow.matrix);
      }
      gl.uniform1f(gl.getUniformLocation(program, 'hasShadow'), shaded ? 1 : 0);
      gl.uniform1f(gl.getUniformLocation(program, 'shadowSize'), SHADOW_SIZE);
      gl.uniform3fv(gl.getUniformLocation(program, 'sunDir'), sunNow);
      hour(program);
      const plain = gl.getUniformLocation(program, 'plain'), paint = gl.getUniformLocation(program, 'paint');
      gl.uniform1f(gl.getUniformLocation(program, 'finish'), lined ? 0 : 1);
      gl.uniform3fv(gl.getUniformLocation(program, 'eyeAt'), frame(cam).eye);
      // ceilings only from below: from above you look down into the rooms
      const under = !overhead && ceilingSeen(cam);
      const draw = (key, kind = gl.TRIANGLES) => {
        if (!mesh[key] || !mesh[key].length) return;
        if (key === 'solid' && kind === gl.TRIANGLES && !lined) { drawSolid(); return; }
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[key]);
        point();
        gl.drawArrays(kind, 0, mesh[key].length / 10);
      };
      gl.disable(gl.BLEND);
      if (lined) {
        // white faces hide what is behind them; the drawn lines sit on top, black
        gl.uniform1f(plain, 1);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1, 1);
        gl.uniform4f(paint, 1, 1, 1, 1);
        gl.uniform1f(gl.getUniformLocation(program, 'tinted'), 1);
        draw('solid');
        if (under) draw('ceiling');
        gl.uniform1f(gl.getUniformLocation(program, 'tinted'), 0);
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.uniform4f(paint, 0.34, 0.34, 0.36, 1);
        draw('lines', gl.LINES);
        draw('trimLines', gl.LINES);
        if (under) draw('ceilingLines', gl.LINES);
        gl.uniform4f(paint, 0.62, 0.62, 0.65, 1); // glass, water and leaves: lighter lines you can see through
        draw('clearLines', gl.LINES);
        if (post && !overhead) outlinePicture(width, height, cam);
        return;
      }
      gl.uniform1f(plain, 0);
      gl.uniform1f(gl.getUniformLocation(program, 'fogFrom'), outdoors ? Math.max(60, (cam.far || 0) * 2.5) : 1e9);
      if (outdoors) paintGround();
      // the drawn look inks every edge of every piece, so the faces are set back a hair for the lines to sit on top
      if (sketchOn) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1, 1); }
      draw('solid');
      if (under) draw('ceiling');
      if (sketchOn) {
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.uniform1f(plain, 1);
        gl.uniform4f(paint, 0.13, 0.12, 0.11, 1);
        draw('lines', gl.LINES);
        if (under) draw('ceilingLines', gl.LINES);
        gl.uniform1f(plain, 0);
      }
      if (follow && !close) drawFigure('walker');
      // glass, water and leaves are drawn after, and do not hide each other
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      draw('clear');
      if (follow && !close) drawFigure('walkerClear');
      if (finishing) finishPicture(width, height, cam, still ? 1 / (still + 1) : 1);
      if (options.onPaint) options.onPaint();
      if (finishing && !sketchOn && !gentle && !small && still < STILL - 1) waiting = requestAnimationFrame(settle);
    }

    const redraw = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(paint);
    };

    /* Look at the whole plan, from a corner or straight down. */
    function frameAll(top, tight) {
      stopMoving();
      mode = 'orbit';
      const size = sub(mesh.max, mesh.min);
      // a little picture frames the piece itself, however high on the wall it hangs
      // (the mesh's own lowest point is never above the floor, so a piece hung on a wall is measured here)
      let foot = tight ? Infinity : 0;
      if (tight) for (const data of [mesh.solid, mesh.clear]) for (let i = 1; i < data.length; i += 10) if (data[i] < foot) foot = data[i];
      const low = Number.isFinite(foot) ? Math.max(0, foot) : 0, high = mesh.max[1] - low;
      orbit.target = [(mesh.min[0] + mesh.max[0]) / 2, top ? 0 : low + high * (tight ? 0.4 : 0.2), (mesh.min[2] + mesh.max[2]) / 2];
      const aspect = (canvas.clientWidth || 1) / (canvas.clientHeight || 1);
      const reach = Math.max(size[0] / Math.min(aspect, 1.6), size[2], tight ? 0.2 : 3);
      // a wide flat thing seen from a corner spreads across its diagonal, so a tight frame has to allow for that
      orbit.far = tight ? Math.max(reach * 1.1 + high * 1.1, high * 1.8, Math.hypot(size[0], size[2]) * 1.3) : reach * (top ? 1.55 : 1.7) + mesh.max[1];
      // and a small one, a microwave on its own, must still fit inside the picture
      const across = Math.hypot(size[0], high, size[2]);
      if (tight && across < 3.6) orbit.far = Math.max(orbit.far, across * 1.65);
      orbit.turn = top ? 0 : 0.55;
      orbit.tilt = top ? 1.569 : 0.98;
      redraw();
    }

    function show(next, keepView, tight) {
      if (!gl) start();
      mesh = next;
      findPlanes();
      upload();
      if (keepView) redraw();
      else frameAll(false, tight);
    }

    /* ---------- one finger turns, two move and zoom ---------- */

    const fingers = new Map();
    const middle = () => {
      const all = [...fingers.values()];
      const x = all.reduce((s, p) => s + p.x, 0) / all.length, y = all.reduce((s, p) => s + p.y, 0) / all.length;
      return { x, y, spread: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 };
    };
    const zoom = (factor) => { if (mode === 'eye') return; orbit.far = Math.max(1, Math.min(500, orbit.far * factor)); redraw(); };
    const slide = (dx, dy) => {
      if (mode === 'eye') { step(dy * 0.012, -dx * 0.012); return; } // two fingers walk
      const { right, up } = frame(orbit);
      const per = (orbit.far * 0.73) / (canvas.clientHeight || 1);
      orbit.target = orbit.target.map((v, i) => v - right[i] * dx * per + up[i] * dy * per);
      redraw();
    };
    const spin = (dx, dy) => {
      if (mode === 'eye') {
        stopTour();
        eye.yaw += dx * 0.005;
        eye.pitch = Math.max(-1.3, Math.min(1.3, eye.pitch + dy * 0.004));
        redraw();
        return;
      }
      orbit.turn -= dx * 0.008;
      orbit.tilt = Math.max(0.08, Math.min(1.569, orbit.tilt + dy * 0.006));
      redraw();
    };

    /* While editing, a finger that lands on the chosen piece takes hold of it, and a tap chooses one. */
    let grabbed = null, tapped = null;
    /* While the Pencil is down anywhere, on the plan beside this view too, fingers do not move the camera: they are
       the hand that holds it. A hand that landed just before the Pencil is forgotten and the camera put back. */
    const pens = new Set();
    let before = null;
    root.document.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'pen') return;
      pens.add(e.pointerId);
      if (!before || !fingers.size) return;
      if (e.timeStamp - before.time < 700) { setPose(before.pose); redraw(); }
      fingers.clear(); tapped = null; before = null;
    }, true);
    for (const type of ['pointerup', 'pointercancel']) root.document.addEventListener(type, (e) => pens.delete(e.pointerId), true);
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' && pens.size) return;
      canvas.setPointerCapture(e.pointerId);
      if (e.pointerType === 'touch' && !fingers.size) before = { time: e.timeStamp, pose: pose() };
      if (!fingers.size && !grabbed && e.button !== 2 && options.onGrab) {
        const hold = options.onGrab(e.clientX, e.clientY);
        if (hold) { grabbed = { id: e.pointerId, hold }; tapped = null; return; }
      }
      if (grabbed) { grabbed.hold.cancel(); grabbed = null; } // a second finger means moving the view
      tapped = fingers.size ? null : { id: e.pointerId, x: e.clientX, y: e.clientY };
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button });
    });
    canvas.addEventListener('pointerup', (e) => {
      if (grabbed && grabbed.id === e.pointerId) { const { hold } = grabbed; grabbed = null; hold.end(); return; }
      if (tapped && tapped.id === e.pointerId && Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < 8 && options.onTap) options.onTap(e.clientX, e.clientY);
      tapped = null;
    });
    canvas.addEventListener('pointercancel', (e) => { if (grabbed && grabbed.id === e.pointerId) { grabbed.hold.cancel(); grabbed = null; } tapped = null; });
    canvas.addEventListener('pointermove', (e) => {
      if (grabbed && grabbed.id === e.pointerId) { grabbed.hold.move(e.clientX, e.clientY); return; }
      const finger = fingers.get(e.pointerId);
      if (!finger) return;
      const before = middle();
      fingers.set(e.pointerId, { ...finger, x: e.clientX, y: e.clientY });
      const now = middle(), dx = now.x - before.x, dy = now.y - before.y;
      if (fingers.size > 1) {
        slide(dx, dy);
        if (before.spread && now.spread) zoom(before.spread / now.spread);
      } else if (finger.button === 2 || e.shiftKey) slide(dx, dy);
      else spin(dx, dy);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(type, (e) => fingers.delete(e.pointerId));
    }
    /* A mouse wheel zooms (or walks, at eye level). A touchpad's two-finger slide turns the view, and its pinch,
       which arrives as a wheel turn with Ctrl held, zooms. Shift slides the view sideways. */
    const reach = (factor) => { // zoom in or out; at eye level that is a step forward or back
      if (mode === 'eye') { stopTour(); step(-Math.log(factor) * 3, 0); return; }
      zoom(factor);
    };
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      const dx = e.deltaX * unit, dy = e.deltaY * unit;
      if (e.ctrlKey) { reach(Math.exp(dy * 0.012)); return; } // pinch on a touchpad
      const mouseWheel = e.deltaMode !== 0 || (dx === 0 && Math.abs(dy) >= 50 && Number.isInteger(dy));
      if (mouseWheel) reach(Math.exp(dy * 0.0015));
      else if (e.shiftKey || e.altKey) slide(-(dx || dy), -(dx ? dy : 0));
      else spin(-dx, -dy);
    }, { passive: false });
    // Safari on a Mac sends a pinch as a gesture instead
    let pinched = 1;
    canvas.addEventListener('gesturestart', (e) => { e.preventDefault(); pinched = 1; });
    canvas.addEventListener('gesturechange', (e) => { e.preventDefault(); reach(pinched / (e.scale || 1)); pinched = e.scale || 1; });
    canvas.addEventListener('gestureend', (e) => e.preventDefault());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('keydown', (e) => {
      if (mode === 'eye') {
        const keys = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', a: 'left', A: 'left', d: 'right', D: 'right', ArrowLeft: 'turnLeft', ArrowRight: 'turnRight', Shift: 'fast' };
        if (keys[e.key]) { hold(keys[e.key], true); e.preventDefault(); return; }
      }
      const turns = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 30], ArrowDown: [0, -30] }[e.key];
      if (turns) spin(...turns);
      else if (e.key === '+' || e.key === '=') zoom(0.85);
      else if (e.key === '-') zoom(1.18);
      else return;
      e.preventDefault();
    });
    canvas.addEventListener('keyup', (e) => {
      const keys = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', a: 'left', A: 'left', d: 'right', D: 'right', ArrowLeft: 'turnLeft', ArrowRight: 'turnRight', Shift: 'fast' };
      if (keys[e.key]) hold(keys[e.key], false);
    });
    canvas.addEventListener('blur', () => { held = {}; });
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { gl = null; start(); upload(); redraw(); });

    /* ---------- walking about inside ---------- */

    const stopTour = () => { tour = null; };
    const halt = () => { pace.ahead = pace.aside = pace.turn = 0; };
    const stopMoving = () => { held = {}; tour = null; halt(); };
    /* Move `ahead` metres the way you face and `aside` to your right. */
    function step(ahead, aside) {
      stopTour();
      go(ahead, aside);
    }
    function go(ahead, aside) {
      if (follow && (ahead || aside)) heading = eye.yaw + Math.atan2(-aside, ahead); // they face the way they go
      const x = eye.x + -Math.sin(eye.yaw) * ahead + Math.cos(eye.yaw) * aside;
      const z = eye.z + -Math.cos(eye.yaw) * ahead - Math.sin(eye.yaw) * aside;
      // a wall stops you, and you slide along it, however big the step
      const [to, on, foot] = mesh.walk ? mesh.walk.move(eye.x, eye.z, x, z, 0.12, eye.foot) : [x, z, 0];
      Object.assign(eye, { x: to, z: on, foot });
      // at the head or the foot of a flight the next floor takes over, and heights are measured from it
      const walk3 = mesh.walk;
      if (walk3 && options.onFloor) {
        const lowest = Math.min(0, ...walk3.treads.filter((t) => !t.yard).map((t) => t.y)), outdoors = walk3.ground && walk3.ground(to, on) < 0;
        // the door at the foot of an outside stairwell leads from one floor to the other
        const door = (walk3.portals || []).find((q) => Math.abs(q.y - foot) < 0.05 && window.Walk.onRing(q.ring, to, on));
        const way = door ? door.way : walk3.up > 0 && foot >= walk3.up - 0.03 ? 1 : walk3.down > 0 && !outdoors && foot < -0.05 && foot <= Math.max(lowest, -walk3.down) + 0.3 ? -1 : 0;
        if (way) {
          const by = way > 0 ? walk3.up : -walk3.down;
          eye.foot -= by; eye.lift -= by;
          options.onFloor(way);
        }
      }
      redraw();
    }
    function tick(now) {
      const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
      last = now;
      if (mode !== 'eye') { running = false; halt(); return; }
      const want = { ahead: (held.up ? 1 : 0) - (held.down ? 1 : 0), aside: (held.right ? 1 : 0) - (held.left ? 1 : 0), turn: (held.turnRight ? 1 : 0) - (held.turnLeft ? 1 : 0) };
      const speed = gait.speed * (held.fast ? 2 : 1), ease = 1 - Math.exp(-14 * dt);
      // a short run-up and run-down, so that starting and stopping are not a jolt
      for (const k of ['ahead', 'aside', 'turn']) {
        pace[k] += (want[k] - pace[k]) * ease;
        if (!want[k] && Math.abs(pace[k]) < 0.06) pace[k] = 0;
      }
      const { ahead, aside, turn } = pace, moving = ahead || aside || turn;
      if (follow && moving) { // the arrows drive the person about the picture
        const across = Math.max(-1, Math.min(1, aside + turn)), long = Math.max(1, Math.hypot(ahead, across));
        step((ahead / long) * speed * dt, (across / long) * speed * dt);
        paint();
      } else if (moving) {
        eye.yaw -= turn * 1.6 * dt;
        const long = Math.max(1, Math.hypot(ahead, aside)); // no faster cornerways
        step((ahead / long) * speed * dt, (aside / long) * speed * dt);
        redraw();
      } else if (tour) {
        if (tour.wait > 0) {
          tour.wait -= dt;
          eye.yaw += 0.35 * dt; // a slow look about while standing in a room
        } else if (!tour.path.length) {
          if (tour.spots) leg(); else tour = null;
        } else {
          const goal = tour.path[0], dx = goal[0] - eye.x, dz = goal[1] - eye.z, d = Math.hypot(dx, dz);
          if (d < 0.08) {
            tour.path.shift();
            if (!tour.path.length && tour.spots) tour.wait = 2.2;
          } else {
            let gap = Math.atan2(-dx, -dz) - eye.yaw;
            gap = Math.atan2(Math.sin(gap), Math.cos(gap));
            eye.yaw += Math.sign(gap) * Math.min(Math.abs(gap), Math.max(0.3, Math.abs(gap) * 3) * dt, 2.2 * dt);
            if (tour.spots) eye.pitch += (0 - eye.pitch) * Math.min(1, 3 * dt);
            if (Math.abs(gap) < 0.6) {
              const length = Math.min(d, gait.speed * (tour.spots ? 0.8 : 1) * dt), x = eye.x, z = eye.z, going = tour;
              // the same move as the keys, so that stairs, doors, walls and furniture all count
              const mx = (dx / d) * length, mz = (dz / d) * length;
              go(-Math.sin(eye.yaw) * mx - Math.cos(eye.yaw) * mz, Math.cos(eye.yaw) * mx - Math.sin(eye.yaw) * mz);
              heading = eye.yaw;
              going.stuck = Math.hypot(eye.x - x, eye.z - z) < length * 0.2 ? (going.stuck || 0) + dt : 0;
              if (going.stuck > 0.6) { if (going.spots) { going.path = []; going.stuck = 0; } else tour = null; }
            }
          }
        }
        paint();
      }
      if (Object.values(held).some(Boolean) || pace.ahead || pace.aside || pace.turn || tour) requestAnimationFrame(tick); else running = false;
    }
    const kick = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } };
    /* Hold a direction: up, down, left, right (sidestep), turnLeft, turnRight. */
    function hold(name, on) { held[name] = on; if (on && name !== 'fast') { tour = null; kick(); } }
    /* Walking speed (metres a second) and field of view (half the picture's height, in radians), as chosen. */
    function walking(next) {
      if (next) { gait = { ...gait, ...next }; redraw(); }
      return { ...gait };
    }
    /* Walk to the place touched: to the floor there, or up to whatever is in the way. */
    function walkTo(clientX, clientY) {
      if (mode !== 'eye' || !mesh || !mesh.walk) return false;
      const { origin, dir } = ray(clientX, clientY), floor = eye.foot;
      let far = dir[1] < -0.04 ? (floor - origin[1]) / dir[1] : 6;
      const end = [0, 1, 2].map((i) => origin[i] + dir[i] * far);
      const hit = mesh.solid ? openWay(origin, end) : 1;
      let level = Math.hypot(dir[0], dir[2]) * far * Math.min(1, hit);
      if (hit < 0.98) level -= 0.35; // stop short of a wall or a piece of furniture
      level = Math.min(level, 12);
      const flat = Math.hypot(dir[0], dir[2]);
      if (level < 0.2 || flat < 0.05) return false;
      const to = [origin[0] + (dir[0] / flat) * level, origin[2] + (dir[2] / flat) * level];
      // straight there if nothing stands between; round the furniture and through the doors if something does
      const [x, z] = mesh.walk.move(eye.x, eye.z, to[0], to[1], 0.12, eye.foot);
      const path = Math.hypot(x - to[0], z - to[1]) < 0.15 ? [to] : mesh.walk.path([eye.x, eye.z], to);
      if (!path) return false;
      held = {}; halt();
      tour = { path: path.slice(), wait: 0 };
      kick();
      return true;
    }

    /* Stand in the first room, looking along it. `high` is the height of the eyes in metres. */
    /* `at` {x, z, yaw} is where to stand, when the plan says so. */
    function stand(high, at) {
      walk.lx = null;
      if (high > 0) eye.height = high;
      eye.foot = eye.lift = 0;
      halt();
      if (at) { stopMoving(); Object.assign(eye, { x: at.x, z: at.z, yaw: at.yaw, pitch: 0 }); mode = 'eye'; } // looking straight ahead
      else if (mode !== 'eye') {
        const first = (mesh.spots && mesh.spots[0]) || [(mesh.min[0] + mesh.max[0]) / 2, (mesh.min[2] + mesh.max[2]) / 2];
        Object.assign(eye, { x: first[0], z: first[1], pitch: 0 });
        const next = mesh.spots && mesh.spots[1];
        eye.yaw = next ? Math.atan2(-(next[0] - first[0]), -(next[1] - first[1])) : Math.PI;
        mode = 'eye';
      }
      if (mesh.walk && mesh.walk.ground) eye.foot = eye.lift = mesh.walk.ground(eye.x, eye.z); // out in a raised house's yard
      heading = eye.yaw;
      shown = Infinity;
      Object.assign(focus, { x: eye.x, z: eye.z });
      redraw();
    }
    const eyeHeight = (high) => { if (high > 0) { eye.height = high; redraw(); } return eye.height; };
    /* The next stretch of the tour: the way to the next stop that can be reached from here. */
    function leg() {
      for (let tries = 0; tries < tour.spots.length; tries++) {
        tour.at = (tour.at + 1) % tour.spots.length;
        const goal = tour.spots[tour.at];
        if (Math.hypot(goal[0] - eye.x, goal[1] - eye.z) < 0.3) continue;
        const path = mesh.walk ? mesh.walk.path([eye.x, eye.z], goal) : [goal];
        if (path) { tour.path = path.slice(); return; }
      }
      tour.wait = 2; // nowhere else to go: look about
    }
    /* Walk from room to room by itself; call again to stop. */
    function walkthrough(on = !tour) {
      if (!on) { tour = null; return false; }
      if (mode !== 'eye') stand();
      const spots = mesh.walk ? mesh.walk.stops() : (mesh.spots || []).slice();
      if (!spots.length) return false;
      let at = 0, best = Infinity;
      spots.forEach((p, i) => { const d = Math.hypot(p[0] - eye.x, p[1] - eye.z); if (d < best) { best = d; at = i; } });
      tour = { spots, at: at - 1 + spots.length, wait: 0, path: [] };
      kick();
      return true;
    }
    const inside = () => mode === 'eye';

    /* 'lines' (black on white, the default) or 'colour'. */
    const look = (next) => { if (next) { drawing = next; redraw(); } return drawing; };

    const ceilings = (next) => { if (next) { ceilingMode = next; redraw(); } return ceilingMode; };

    /* The line of sight through a point on the screen, and where a point in the house appears on the canvas. */
    const ray = (clientX, clientY) => {
      const cam = camera(), { eye: from, right, up, back } = frame(cam), box = canvas.getBoundingClientRect();
      const f = 1 / Math.tan(cam.fov || 0.35), nx = ((clientX - box.left) / box.width) * 2 - 1, ny = 1 - ((clientY - box.top) / box.height) * 2;
      const dir = [0, 1, 2].map((i) => -back[i] + right[i] * ((nx * box.width) / box.height / f) + up[i] * (ny / f));
      return { origin: from, dir: unit(dir) };
    };
    const project = ([x, y, z]) => {
      const w = canvas.clientWidth, h = canvas.clientHeight, m = matrix(camera(), w / h);
      const depth = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (depth < 0.05) return null;
      return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / depth + 1) * (w / 2), (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / depth) * (h / 2)];
    };

    /* What is being looked at, for tracing a photograph of it. */
    const shot = () => {
      const cam = camera();
      return { lists: mode === 'eye' ? [mesh.solid, mesh.ceiling || new Float32Array(0)] : [mesh.solid], lamps: mesh.lamps || [], clear: mesh.clear, ...frame(cam), fov: cam.fov || 0.35, sun: SUN, day, standing: mode === 'eye',
        // the land beyond what is modelled, for renderers that need it as a surface
        ground: mesh.land ? { colour: mesh.land, stuff: mesh.landStuff - 1, y: Math.min(-0.03, mesh.min[1] - 0.7) } : null };
    };
    /* The camera, to be kept and put back: where it orbits from, and where you stand inside. */
    function pose() {
      return { mode: mode === 'eye' ? 'eye' : 'orbit', orbit: { target: [...orbit.target], turn: orbit.turn, tilt: orbit.tilt, far: orbit.far }, eye: { x: eye.x, z: eye.z, yaw: eye.yaw, pitch: eye.pitch } };
    }
    function setPose(kept) {
      if (kept.mode === 'eye' && mode === 'eye') Object.assign(eye, { yaw: kept.eye.yaw, pitch: kept.eye.pitch });
      else if (kept.mode === 'orbit' && mode !== 'eye') Object.assign(orbit, { ...kept.orbit, target: [...kept.orbit.target] });
      redraw();
    }

    /* The site's sun at a chosen time ({ env, north }, from js/sun.js), or null for the usual standing daylight. */
    function daylight(next) {
      day = next || null;
      // a sun that is down casts nothing: it is parked overhead, with no light of its own
      SUN = !day ? USUAL_SUN : day.env.altitude > 0.5 ? unit(window.Sun.direction(day.env.bearing, day.env.altitude, day.north)) : unit([0.3, 0.9, 0.3]);
      air = window.Sun ? (day ? window.Sun.look(day.env) : window.Sun.PLAIN) : air;
      sunNow = SUN;
      shadowDirty = true;
      redraw();
    }

    return { daylight, pose, setPose, shot, ray, project, ceilings, show, lookDown, frameAll, zoom, redraw, orbit, look, paintNow: paint, stand, eyeHeight, walking, walkTo, hold, walkthrough, inside, eye, style: (on) => { if (on === undefined) return sketchOn; sketchOn = !!on; redraw(); }, person: (key) => { if (key) { who = key; walk.lx = null; redraw(); } return who; }, following: () => follow, follow: (on) => {
      if (on && !follow) { heading = eye.yaw; Object.assign(focus, { x: eye.x, z: eye.z }); } else if (!on && follow) eye.yaw = heading; // look the way they were facing
      follow = !!on; walk.lx = null; shown = Infinity; close = false; redraw();
    } };
  }

  root.View3D = { create, matrix };
})(this);
