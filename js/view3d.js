/* Draws the solid shapes with WebGL and lets a finger or Pencil turn them. */
(function (root) {
  'use strict';

  /* Solid faces carry what they are made of in their alpha, as 1 + a number (see MATERIAL in mesh3d.js).
     The pattern is worked out from where the surface is in the world, so it never stretches. */
  const VERTEX = `
    attribute vec3 position; attribute vec3 normal; attribute vec4 colour;
    uniform mat4 camera; uniform float plain; uniform vec4 paint;
    varying vec4 shade; varying vec3 where; varying vec3 facing; varying float stuff; varying vec3 base;
    void main() {
      // light from above and to one side, the same from either face
      float lit = 0.62 + 0.28 * max(normal.y, 0.0) + 0.16 * abs(dot(normal, normalize(vec3(0.7, 0.2, 0.45))));
      float solid = colour.a >= 1.0 ? 1.0 : 0.0;
      stuff = solid > 0.5 ? floor(colour.a - 0.5) : 0.0;
      float alpha = solid > 0.5 ? 1.0 : colour.a;
      base = colour.rgb * min(lit, 1.05);
      shade = plain > 0.5 ? paint : vec4(base, alpha);
      where = position;
      facing = normal;
      gl_Position = camera * vec4(position, 1.0);
    }`;
  const FRAGMENT = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec4 shade; varying vec3 where; varying vec3 facing; varying float stuff; varying vec3 base;
    uniform float plain; uniform float finish; uniform vec3 eyeAt;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    void main() {
      if (plain > 0.5 || finish < 0.5) { gl_FragColor = shade; return; }
      vec3 n = normalize(facing);
      bool level = abs(n.y) > 0.5;
      // a flat patch of the surface, in metres: along the floor, or up the wall
      vec2 uv = level ? where.xz : (abs(n.x) > abs(n.z) ? vec2(where.z, where.y) : vec2(where.x, where.y));
      float m = floor(stuff + 0.5), tone = 1.0, gloss = 0.0;
      if (m == 1.0) { // floor boards, each its own tone, ends staggered
        float row = floor(uv.y / 0.14);
        float x = uv.x / 1.3 + hash(vec2(row, 3.0));
        float board = floor(x);
        tone = 0.93 + 0.12 * hash(vec2(board, row));
        vec2 cell = vec2(fract(x) * 1.3, fract(uv.y / 0.14) * 0.14);
        float seam = min(min(cell.x, 1.3 - cell.x) < 0.004 ? 1.0 : 0.0, 1.0) + (cell.y < 0.003 ? 1.0 : 0.0);
        tone *= 1.0 - 0.22 * min(seam, 1.0);
        tone *= 0.97 + 0.05 * noise(vec2(uv.x * 6.0, uv.y * 60.0));
        gloss = 0.1;
      } else if (m == 2.0) { // tile with grout
        vec2 t = uv / 0.3, f = fract(t), id = floor(t);
        float grout = (f.x < 0.02 || f.y < 0.02) ? 1.0 : 0.0;
        tone = (0.95 + 0.07 * hash(id)) * (1.0 - 0.2 * grout);
        gloss = 0.28 * (1.0 - grout);
      } else if (m == 3.0) { // carpet pile
        tone = 0.94 + 0.1 * hash(floor(uv * 260.0));
      } else if (m == 4.0) { // wood grain, running along the longer way
        float g = noise(vec2(uv.x * 3.0, uv.y * 14.0)) * 5.0 + uv.y * 40.0;
        tone = 0.93 + 0.08 * sin(g) + 0.04 * noise(vec2(uv.x * 20.0, uv.y * 80.0));
        gloss = 0.12;
      } else if (m == 5.0) { // woven cloth
        tone = 0.95 + 0.05 * sin(uv.x * 420.0) * sin(uv.y * 420.0) + 0.02 * noise(uv * 90.0);
      } else if (m == 6.0) { // brushed metal, with a bright streak
        tone = 0.96 + 0.07 * noise(vec2(uv.x * 4.0, uv.y * 220.0));
        gloss = 0.55;
      } else if (m == 7.0) { // glazed ceramic
        gloss = 0.6;
      } else if (m == 8.0) { // grass
        tone = 0.88 + 0.2 * noise(uv * 55.0) + 0.06 * noise(uv * 6.0);
      } else if (m == 9.0) { // concrete and stone flecks
        tone = 0.93 + 0.1 * noise(uv * 40.0) + 0.04 * noise(uv * 4.0);
      } else if (m == 10.0) { // deck boards
        float row = floor(uv.y / 0.14);
        float board = floor(uv.x / 2.0 + hash(vec2(row, 7.0)));
        vec2 cell = vec2(fract(uv.y / 0.14) * 0.14, 0.0);
        tone = (0.92 + 0.12 * hash(vec2(board, row))) * (cell.x < 0.008 ? 0.72 : 1.0) * (0.96 + 0.06 * noise(vec2(uv.x * 5.0, uv.y * 90.0)));
      } else if (m == 11.0) { // leaves
        tone = 0.82 + 0.3 * noise(where.xz * 14.0 + where.y * 9.0);
      } else if (m == 12.0) { // a woven rug with a border
        vec2 w = abs(fract(uv * 2.0) - 0.5);
        tone = 0.93 + 0.1 * step(0.38, max(w.x, w.y)) + 0.04 * hash(floor(uv * 180.0));
      } else if (m == 13.0) { // stone
        tone = 0.92 + 0.14 * noise(uv * 26.0) + 0.05 * noise(uv * 3.0);
        gloss = 0.2;
      }
      vec3 colour = base * tone;
      // darker where a wall or leg meets the floor, so things sit on it
      if (!level) colour *= 0.8 + 0.2 * smoothstep(0.0, 0.45, where.y);
      // a soft shine from the sun side
      vec3 toEye = normalize(eyeAt - where), sun = normalize(vec3(0.7, 0.8, 0.45));
      float shine = pow(max(dot(n * (dot(n, toEye) < 0.0 ? -1.0 : 1.0), normalize(sun + toEye)), 0.0), 36.0);
      colour += vec3(shine * gloss);
      gl_FragColor = vec4(colour, shade.a);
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

  function create(canvas) {
    let gl = null, program = null, buffers = null, mesh = null, queued = false, drawing = 'lines';
    const orbit = { target: [0, 0, 0], turn: 0, tilt: 0.85, far: 10 };
    /* Standing inside the plan: a spot on the floor, which way you face, and how high your eyes are. */
    const eye = { x: 0, z: 0, yaw: 0, pitch: 0, height: 1.55 };
    let mode = 'orbit', tour = null, held = {}, last = 0, running = false;
    const camera = () => (mode === 'eye'
      ? { target: [eye.x, eye.height, eye.z], turn: eye.yaw, tilt: -eye.pitch, far: 0, near: 0.05, end: 400, fov: 0.62 }
      : orbit);

    function start() {
      gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: true });
      if (!gl) throw new Error('This browser cannot show 3D.');
      const compile = (type, source) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        return shader;
      };
      program = gl.createProgram();
      gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('This browser cannot show 3D.');
      buffers = { solid: gl.createBuffer(), clear: gl.createBuffer(), lines: gl.createBuffer(), clearLines: gl.createBuffer() };
    }

    function upload() {
      for (const key of ['solid', 'clear', 'lines', 'clearLines']) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[key]);
        gl.bufferData(gl.ARRAY_BUFFER, mesh[key], gl.STATIC_DRAW);
      }
    }

    function paint() {
      queued = false;
      if (!gl || !mesh || gl.isContextLost()) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = Math.round(canvas.clientWidth * dpr), height = Math.round(canvas.clientHeight * dpr);
      if (!width || !height) return;
      if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
      gl.viewport(0, 0, width, height);
      const lined = drawing === 'lines';
      if (lined) gl.clearColor(1, 1, 1, 1); else gl.clearColor(0.93, 0.945, 0.95, 1);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.useProgram(program);
      gl.uniformMatrix4fv(gl.getUniformLocation(program, 'camera'), false, matrix(camera(), width / height));
      const plain = gl.getUniformLocation(program, 'plain'), paint = gl.getUniformLocation(program, 'paint');
      gl.uniform1f(gl.getUniformLocation(program, 'finish'), lined ? 0 : 1);
      gl.uniform3fv(gl.getUniformLocation(program, 'eyeAt'), frame(camera()).eye);
      const draw = (key, kind = gl.TRIANGLES) => {
        if (!mesh[key] || !mesh[key].length) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[key]);
        [['position', 3, 0], ['normal', 3, 12], ['colour', 4, 24]].forEach(([name, size, offset]) => {
          const at = gl.getAttribLocation(program, name);
          gl.enableVertexAttribArray(at);
          gl.vertexAttribPointer(at, size, gl.FLOAT, false, 40, offset);
        });
        gl.drawArrays(kind, 0, mesh[key].length / 10);
      };
      gl.disable(gl.BLEND);
      if (lined) {
        // white faces hide what is behind them; the drawn lines sit on top, black
        gl.uniform1f(plain, 1);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1, 1);
        gl.uniform4f(paint, 1, 1, 1, 1);
        draw('solid');
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.uniform4f(paint, 0.08, 0.08, 0.08, 1);
        draw('lines', gl.LINES);
        gl.uniform4f(paint, 0.5, 0.5, 0.52, 1); // glass, water and leaves: lighter lines you can see through
        draw('clearLines', gl.LINES);
        return;
      }
      gl.uniform1f(plain, 0);
      draw('solid');
      // glass, water and leaves are drawn after, and do not hide each other
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      draw('clear');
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
      orbit.target = [(mesh.min[0] + mesh.max[0]) / 2, top ? 0 : mesh.max[1] * (tight ? 0.4 : 0.2), (mesh.min[2] + mesh.max[2]) / 2];
      const aspect = (canvas.clientWidth || 1) / (canvas.clientHeight || 1);
      const reach = Math.max(size[0] / Math.min(aspect, 1.6), size[2], tight ? 0.2 : 3);
      orbit.far = tight ? reach * 1.1 + mesh.max[1] * 1.1 : reach * (top ? 1.55 : 1.7) + mesh.max[1];
      orbit.turn = top ? 0 : 0.55;
      orbit.tilt = top ? 1.569 : 0.98;
      redraw();
    }

    function show(next, keepView, tight) {
      if (!gl) start();
      mesh = next;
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

    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button });
    });
    canvas.addEventListener('pointermove', (e) => {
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
        const keys = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', a: 'left', A: 'left', d: 'right', D: 'right', ArrowLeft: 'turnLeft', ArrowRight: 'turnRight' };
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
      const keys = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', a: 'left', A: 'left', d: 'right', D: 'right', ArrowLeft: 'turnLeft', ArrowRight: 'turnRight' };
      if (keys[e.key]) hold(keys[e.key], false);
    });
    canvas.addEventListener('blur', () => { held = {}; });
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { gl = null; start(); upload(); redraw(); });

    /* ---------- walking about inside ---------- */

    const stopTour = () => { tour = null; };
    const stopMoving = () => { held = {}; tour = null; };
    /* Move `ahead` metres the way you face and `aside` to your right. */
    function step(ahead, aside) {
      stopTour();
      eye.x += -Math.sin(eye.yaw) * ahead + Math.cos(eye.yaw) * aside;
      eye.z += -Math.cos(eye.yaw) * ahead - Math.sin(eye.yaw) * aside;
      redraw();
    }
    const SPEED = 1.4; // a walking pace, metres a second
    function tick(now) {
      const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
      last = now;
      if (mode !== 'eye') { running = false; return; }
      const ahead = (held.up ? 1 : 0) - (held.down ? 1 : 0), aside = (held.right ? 1 : 0) - (held.left ? 1 : 0), turn = (held.turnRight ? 1 : 0) - (held.turnLeft ? 1 : 0);
      if (ahead || aside || turn) {
        eye.yaw -= turn * 1.6 * dt;
        const x = eye.x, z = eye.z;
        step(ahead * SPEED * dt, aside * SPEED * dt);
        if (x === eye.x && z === eye.z && !turn) redraw();
      } else if (tour) {
        const goal = tour.spots[tour.at];
        const dx = goal[0] - eye.x, dz = goal[1] - eye.z, d = Math.hypot(dx, dz);
        if (tour.wait > 0) {
          tour.wait -= dt;
          eye.yaw += Math.sin(now / 900) * 0.0015; // a slow look about while standing in a room
        } else if (d < 0.1) {
          tour.at = (tour.at + 1) % tour.spots.length;
          tour.wait = 1.6;
        } else {
          const want = Math.atan2(-dx, -dz);
          let gap = want - eye.yaw;
          gap = Math.atan2(Math.sin(gap), Math.cos(gap));
          eye.yaw += Math.max(-1.8 * dt, Math.min(1.8 * dt, gap));
          eye.pitch += (0 - eye.pitch) * Math.min(1, 3 * dt);
          if (Math.abs(gap) < 0.5) {
            const go = Math.min(d, SPEED * dt);
            eye.x += (dx / d) * go; eye.z += (dz / d) * go;
          }
        }
        paint();
      }
      if (Object.values(held).some(Boolean) || tour) requestAnimationFrame(tick); else running = false;
    }
    const kick = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } };
    /* Hold a direction: up, down, left, right (sidestep), turnLeft, turnRight. */
    function hold(name, on) { held[name] = on; if (on) { tour = null; kick(); } }

    /* Stand in the first room, looking along it. `high` is the height of the eyes in metres. */
    function stand(high) {
      if (high > 0) eye.height = high;
      if (mode !== 'eye') {
        const first = (mesh.spots && mesh.spots[0]) || [(mesh.min[0] + mesh.max[0]) / 2, (mesh.min[2] + mesh.max[2]) / 2];
        Object.assign(eye, { x: first[0], z: first[1], pitch: 0 });
        const next = mesh.spots && mesh.spots[1];
        eye.yaw = next ? Math.atan2(-(next[0] - first[0]), -(next[1] - first[1])) : Math.PI;
        mode = 'eye';
      }
      redraw();
    }
    const eyeHeight = (high) => { if (high > 0) { eye.height = high; redraw(); } return eye.height; };
    /* Walk from room to room by itself; call again to stop. */
    function walkthrough(on = !tour) {
      if (!on) { tour = null; return false; }
      if (mode !== 'eye') stand();
      const spots = (mesh.spots || []).slice();
      if (spots.length < 2) { const mid = [(mesh.min[0] + mesh.max[0]) / 2, (mesh.min[2] + mesh.max[2]) / 2]; spots.push(mid, [mesh.min[0] + 0.8, mesh.min[2] + 0.8], [mesh.max[0] - 0.8, mesh.max[2] - 0.8]); }
      let at = 0, best = Infinity;
      spots.forEach((p, i) => { const d = Math.hypot(p[0] - eye.x, p[1] - eye.z); if (d < best) { best = d; at = i; } });
      tour = { spots, at: (at + 1) % spots.length, wait: 0 };
      kick();
      return true;
    }
    const inside = () => mode === 'eye';

    /* 'lines' (black on white, the default) or 'colour'. */
    const look = (next) => { if (next) { drawing = next; redraw(); } return drawing; };

    return { show, frameAll, zoom, redraw, orbit, look, paintNow: paint, stand, eyeHeight, hold, walkthrough, inside, eye };
  }

  root.View3D = { create, matrix };
})(this);
