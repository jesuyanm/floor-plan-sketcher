/* Draws the solid shapes with WebGL and lets a finger or Pencil turn them. */
(function (root) {
  'use strict';

  const VERTEX = `
    attribute vec3 position; attribute vec3 normal; attribute vec4 colour;
    uniform mat4 camera; uniform float plain; uniform vec4 paint;
    varying vec4 shade;
    void main() {
      // light from above and to one side, the same from either face
      float lit = 0.62 + 0.28 * max(normal.y, 0.0) + 0.16 * abs(dot(normal, normalize(vec3(0.7, 0.2, 0.45))));
      shade = plain > 0.5 ? paint : vec4(colour.rgb * min(lit, 1.05), colour.a);
      gl_Position = camera * vec4(position, 1.0);
    }`;
  const FRAGMENT = `
    precision mediump float;
    varying vec4 shade;
    void main() { gl_FragColor = shade; }`;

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
    const f = 1 / Math.tan(0.35), near = Math.max(0.05, orbit.far / 200), end = orbit.far * 6 + 100;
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
      gl.uniformMatrix4fv(gl.getUniformLocation(program, 'camera'), false, matrix(orbit, width / height));
      const plain = gl.getUniformLocation(program, 'plain'), paint = gl.getUniformLocation(program, 'paint');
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
    function frameAll(top) {
      const size = sub(mesh.max, mesh.min);
      orbit.target = [(mesh.min[0] + mesh.max[0]) / 2, top ? 0 : mesh.max[1] * 0.2, (mesh.min[2] + mesh.max[2]) / 2];
      const aspect = (canvas.clientWidth || 1) / (canvas.clientHeight || 1);
      const reach = Math.max(size[0] / Math.min(aspect, 1.6), size[2], 3);
      orbit.far = reach * (top ? 1.55 : 1.7) + mesh.max[1];
      orbit.turn = top ? 0 : 0.55;
      orbit.tilt = top ? 1.569 : 0.98;
      redraw();
    }

    function show(next, keepView) {
      if (!gl) start();
      mesh = next;
      upload();
      if (keepView) redraw();
      else frameAll(false);
    }

    /* ---------- one finger turns, two move and zoom ---------- */

    const fingers = new Map();
    const middle = () => {
      const all = [...fingers.values()];
      const x = all.reduce((s, p) => s + p.x, 0) / all.length, y = all.reduce((s, p) => s + p.y, 0) / all.length;
      return { x, y, spread: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 };
    };
    const zoom = (factor) => { orbit.far = Math.max(1, Math.min(500, orbit.far * factor)); redraw(); };
    const slide = (dx, dy) => {
      const { right, up } = frame(orbit);
      const per = (orbit.far * 0.73) / (canvas.clientHeight || 1);
      orbit.target = orbit.target.map((v, i) => v - right[i] * dx * per + up[i] * dy * per);
      redraw();
    };
    const spin = (dx, dy) => {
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
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0015)); }, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('keydown', (e) => {
      const turns = { ArrowLeft: [30, 0], ArrowRight: [-30, 0], ArrowUp: [0, 30], ArrowDown: [0, -30] }[e.key];
      if (turns) spin(...turns);
      else if (e.key === '+' || e.key === '=') zoom(0.85);
      else if (e.key === '-') zoom(1.18);
      else return;
      e.preventDefault();
    });
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => { gl = null; start(); upload(); redraw(); });

    /* 'lines' (black on white, the default) or 'colour'. */
    const look = (next) => { if (next) { drawing = next; redraw(); } return drawing; };

    return { show, frameAll, zoom, redraw, orbit, look };
  }

  root.View3D = { create, matrix };
})(this);
