/* The photograph taken inside the browser: the shared scene, path traced on the graphics chip with WebGPU and
   cleaned with Open Image Denoise. Built into vendor/photo/photo.js by tools/build_photo.js, and fetched only when
   a photo is first asked for. Nothing leaves the device.

   The light is measured as a photographer would, and as the Blender script does: the colour of the light falling
   on what the camera sees sets the white balance, and how much of it there is sets the exposure. */
import * as THREE from 'three/webgpu';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { PhysicalCamera } from 'three-gpu-pathtracer';
import { WebGPUPathTracer, OIDNDenoiser } from 'three-gpu-pathtracer/webgpu';
import { initUNetFromURL } from 'oidn-webgpu';

const LUMENS_PER_WATT = 683, LUMA = [0.2126, 0.7152, 0.0722];
/* shared with the Blender script (lab/settings.json) so that the two agree */
const LOOK = { bounces: 8, lampRadius: 0.05, spotBlend: 0.3, whiteAdapt: 0.78, key: 0.4, exposure: 0.92 };
const UNLIT = 1000, FILL_LUMENS = 600; // an exposure above this means next to no light reaches what is seen
const DARK = 40; // without the added light such a view is left dark, as it is, not brightened into noise
const luma = (c) => c[0] * LUMA[0] + c[1] * LUMA[1] + c[2] * LUMA[2];
const stopped = (signal) => { if (signal && signal.aborted) throw new DOMException('Cancelled', 'AbortError'); };
const nextFrame = () => new Promise((ok) => { // a hidden tab gets no frames; carry on slowly there
  let done = false;
  const go = () => { if (!done) { done = true; ok(); } };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(go);
  setTimeout(go, typeof requestAnimationFrame === 'function' ? 250 : 16);
});

/* How much light the sky picture throws on open ground, per unit of its brightness. */
function openGround(data, w, h) {
  let total = 0;
  for (let y = 0; y < h; y++) {
    const theta = ((y + 0.5) / h) * Math.PI, facing = Math.max(Math.cos(theta), 0) * Math.sin(theta);
    if (!facing) continue;
    let row = 0;
    for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; row += data[i] * LUMA[0] + data[i + 1] * LUMA[1] + data[i + 2] * LUMA[2]; }
    total += row * facing;
  }
  return total * (Math.PI / h) * ((2 * Math.PI) / w);
}

/* Clear glass throws no shadow worth the name, as the Blender script also has it. Traced as a solid thing in the
   light's way, a lamp's globe would ring the walls with dark circles. */
function clearGlass(root) {
  root.traverse((o) => { if (o.material && /^glass(\.window|\.curved)?$/.test(o.material.name)) o.visibleToShadowRays = false; });
}

/* Window panes are single thin sheets. Drawn as glass that bends light they stand in the way of every straight
   path to the sky, and the picture stays speckled; drawn nearly all see-through, daylight comes straight in.
   Curved glass, such as a globe, keeps its bending and its shine. */
function thinPanes(root) {
  root.traverse((o) => {
    const m = o.material;
    if (!m || !/^glass(\.window)?$/.test(m.name)) return;
    Object.assign(m, { transmission: 0, transparent: true, opacity: 0.08, roughness: 0.02 });
    m.color.setRGB(1, 1, 1);
    m.vertexColors = false;
  });
}

function makeCamera(c, width, height, upright) {
  const camera = new PhysicalCamera((c.fovY * 180) / Math.PI, width / height, 0.05, 2000);
  camera.bokehSize = 0; // everything sharp until a blur is asked for
  const back = new THREE.Vector3(...c.back);
  let right = new THREE.Vector3(...c.right), up = new THREE.Vector3(...c.up), slide = 0;
  if (upright && Math.abs(back.y) < 0.7) { // held level with the lens slid, so that walls stand straight
    slide = Math.tan(Math.asin(Math.max(-1, Math.min(1, -back.y)))) / Math.tan(c.fovY / 2);
    back.set(back.x, 0, back.z).normalize();
    up = new THREE.Vector3(0, 1, 0);
    right = new THREE.Vector3().crossVectors(up, back);
  }
  camera.position.set(...c.position);
  camera.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, back));
  camera.updateMatrixWorld();
  // the slide is a view offset, which lasts when three.js works the lens out again
  if (slide) camera.setViewOffset(width, height, 0, (-slide / 2) * height, width, height);
  return camera;
}

/* How far along the lens's axis the thing in the middle of the picture is. Glass is looked through. */
function focusOn(scene, camera) {
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(0, 0), camera);
  const hit = ray.intersectObjects(scene.children, true).find((h) => h.object.isMesh && !h.object.material.transparent && !h.object.material.transmission);
  if (!hit) return 4;
  return hit.distance * ray.ray.direction.dot(camera.getWorldDirection(new THREE.Vector3()));
}

/* Everything a scene holds, given back. Decoded pictures (ImageBitmap) live outside the script's memory, where
   nothing tidies them up in good time, so each is closed. */
function release(made) {
  const geometries = new Set(), materials = new Set(), textures = new Set([made.sky]);
  made.scene.traverse((o) => {
    if (!o.isMesh) return;
    geometries.add(o.geometry);
    for (const m of [o.material].flat()) {
      materials.add(m);
      for (const value of Object.values(m)) if (value && value.isTexture) textures.add(value);
    }
  });
  for (const g of geometries) g.dispose();
  for (const m of materials) m.dispose();
  for (const t of textures) {
    t.dispose();
    if (t.source && t.source.data && typeof t.source.data.close === 'function') t.source.data.close();
  }
}

/* Floats, top row first, laid out as the sky picture is when read. */
function worked({ data, width, height }) {
  const sky = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
  Object.assign(sky, { flipY: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.LinearSRGBColorSpace, needsUpdate: true });
  return sky;
}

async function loadScene(job) {
  const gltf = await new GLTFLoader().parseAsync(job.glb.buffer.slice(job.glb.byteOffset, job.glb.byteOffset + job.glb.byteLength), '');
  // a sky worked out for the site's own hour, or the photographed one
  const sky = job.panorama ? worked(job.panorama) : await new HDRLoader().setDataType(THREE.FloatType).loadAsync(job.sky);
  const scene = new THREE.Scene();
  scene.add(gltf.scene);
  thinPanes(gltf.scene);
  clearGlass(gltf.scene);
  const lamps = [];
  for (const lamp of job.side.lights) {
    const omni = lamp.beam >= 360;
    const power = (lamp.lumens * job.lamps) / LUMENS_PER_WATT / (omni ? 4 * Math.PI : 2 * Math.PI * (1 - Math.cos((lamp.beam * Math.PI) / 360)));
    if (!(power > 0)) continue;
    const colour = new THREE.Color().setRGB(...lamp.colour, THREE.LinearSRGBColorSpace);
    const light = omni ? new THREE.PointLight(colour, power, 0, 2) : new THREE.SpotLight(colour, power);
    light.position.set(...lamp.position);
    if (!omni) {
      Object.assign(light, { angle: (lamp.beam * Math.PI) / 360, penumbra: LOOK.spotBlend, distance: 0, decay: 2, radius: LOOK.lampRadius });
      light.target.position.set(lamp.position[0], lamp.position[1] - 1, lamp.position[2]);
      scene.add(light.target);
    }
    scene.add(light);
    lamps.push(light);
  }
  const glowing = new Set();
  gltf.scene.traverse((o) => {
    const m = o.material;
    if (m && m.emissive && m.emissive.getHex() && !glowing.has(m)) { glowing.add(m); m.emissiveIntensity *= job.lamps; }
  });
  const data = sky.image.data, strength = job.skyLux / LUMENS_PER_WATT / openGround(data, sky.image.width, sky.image.height);
  for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) data[i + k] *= strength;
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.needsUpdate = true;
  scene.environment = scene.background = sky;
  scene.updateMatrixWorld(true);
  return { scene, sky, lamps, glowing: [...glowing] };
}

/* The same view with every surface showing only its own colour: what the light has to be divided by. */
async function colours(renderer, made, camera, width, height) {
  const swapped = [], plain = new Map();
  made.scene.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (!plain.has(m)) {
      const clear = m.transparent || m.transmission > 0;
      plain.set(m, new THREE.MeshBasicMaterial({ color: m.emissive && m.emissive.getHex() ? 0 : m.color, map: m.map, vertexColors: m.vertexColors, side: THREE.DoubleSide, alphaTest: m.alphaTest, visible: !clear }));
    }
    swapped.push([o, m]);
    o.material = plain.get(m);
  });
  const background = made.scene.background;
  made.scene.background = new THREE.Color(0);
  const target = new THREE.RenderTarget(width, height, { type: THREE.FloatType });
  renderer.setRenderTarget(target);
  renderer.render(made.scene, camera); // the renderer has been started already
  const pixels = await renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height);
  renderer.setRenderTarget(null);
  made.scene.background = background;
  for (const [o, m] of swapped) o.material = m;
  for (const m of plain.values()) m.dispose();
  target.dispose();
  return pixels;
}

/* A small quick trace of the view as it is, divided by the surfaces' colours, gives the light itself. */
async function meter(renderer, tracer, made, camera, width, height, signal, adapt = LOOK.whiteAdapt) {
  const surface = await colours(renderer, made, camera, width, height);
  const target = new THREE.RenderTarget(width, height, { type: THREE.FloatType });
  const started = performance.now();
  let count = 0;
  for (let n = 0; count < 32 && performance.now() - started < 30000; n++) {
    stopped(signal);
    renderer.setRenderTarget(target);
    tracer.renderSample();
    renderer.setRenderTarget(null);
    await nextFrame();
    if (n % 4 === 3) count = (await tracer.getSampleCountsAsync()).avg;
  }
  renderer.setRenderTarget(target);
  tracer.renderSample();
  const seen = await renderer.readRenderTargetPixelsAsync(target, 0, 0, width, height);
  renderer.setRenderTarget(null);
  target.dispose();
  const seconds = (performance.now() - started) / 1000;
  const lit = [];
  for (let i = 0; i < width * height; i++) {
    const a = [surface[i * 4], surface[i * 4 + 1], surface[i * 4 + 2]];
    if (a[0] + a[1] + a[2] <= 0.02) continue;
    const l = [0, 1, 2].map((k) => seen[i * 4 + k] / Math.max(a[k], 0.02));
    if (l.every(Number.isFinite)) lit.push([luma(l), l]);
  }
  if (lit.length < 50 || !lit.some((l) => l[0] > 0)) return { gain: [1, 1, 1], exposure: 1, seconds, count };
  lit.sort((a, b) => a[0] - b[0]);
  const low = lit[Math.floor(lit.length * 0.05)][0], high = lit[Math.floor(lit.length * 0.92)][0];
  const kept = lit.filter((l) => l[0] > low && l[0] < high), light = [0, 0, 0];
  for (const [, l] of kept) for (let k = 0; k < 3; k++) light[k] += l[k] / kept.length;
  const middle = lit[Math.floor(lit.length / 2)][0];
  // no light at all would otherwise balance every lamp to nothing; a single coloured light is only partly evened out
  const gain = light.map((v) => (luma(light) > 1e-6 ? Math.min(6, Math.max(0.15, (luma(light) / Math.max(v, 1e-6)) ** adapt)) : 1));
  return { gain, exposure: (LOOK.key / Math.max(middle, 1e-4)) * LOOK.exposure, seconds, count };
}

/* A closet with no lamp, or a room no window reaches, is black in truth, and no exposure makes a picture of it.
   A soft lamp just above the eye is added for the picture only; the plan is not touched. */
function fillLight(made, camera) {
  const light = new THREE.PointLight(0xffffff, FILL_LUMENS / LUMENS_PER_WATT / (4 * Math.PI), 0, 2);
  light.position.setFromMatrixPosition(camera.matrixWorld);
  light.position.y += 0.25;
  made.scene.add(light);
  made.scene.updateMatrixWorld(true);
}

function balance(made, gain) {
  for (const light of made.lamps) light.color.setRGB(light.color.r * gain[0], light.color.g * gain[1], light.color.b * gain[2], THREE.LinearSRGBColorSpace);
  for (const m of made.glowing) m.emissive.setRGB(m.emissive.r * gain[0], m.emissive.g * gain[1], m.emissive.b * gain[2], THREE.LinearSRGBColorSpace);
  const data = made.sky.image.data;
  for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) data[i + k] *= gain[k];
  made.sky.needsUpdate = true;
}

/* job: { glb, side, sky, weights, widths, aspect, seconds, most, least, floor, lamps, skyLux, bright, upright, blur }
   `show(canvas)` is called while the picture clears; `tell(stage, fraction, facts)` says how far it has got.
   Gives back { canvas, samples, seconds, stages, meter }. Frees the graphics chip before it returns. */
let before = Promise.resolve(); // the picture before this one, until it has let go of everything

export function photo(job, hooks = {}) {
  const picture = before.then(() => { stopped(hooks.signal); return take(job, hooks); });
  before = picture.catch(() => {}); // one at a time: a picture given up is cleared away before the next begins
  return picture;
}

function take(job, hooks) {
  // A graphics device that is taken away leaves the steps waiting on it for ever, so its loss ends the whole picture.
  let lose;
  const gone = new Promise((_, no) => { lose = no; });
  return Promise.race([paint(job, hooks, (why) => lose(new Error(why))), gone]);
}

async function paint(job, { show = () => {}, last = show, tell = () => {}, signal }, onLost) {
  const t0 = performance.now(), stages = {};
  let mark = t0;
  const stage = (name) => { const now = performance.now(); stages[name] = Math.round(now - mark) / 1000; mark = now; };
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas'); // a worker has no page
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  let tracer = null, denoiser = null, made = null, lost = null, over = false, finished = false;
  try {
    await renderer.init();
    if (!renderer.backend.isWebGPUBackend) throw new Error('WebGPU is not available here');
    renderer.backend.device.lost.then((info) => {
      if (over) return; // our own clearing up
      lost = info.message || info.reason || 'the graphics chip stopped';
      if (made) release(made); // steps still waiting on the lost chip may never return to do it
      onLost(lost);
    });
    renderer.setPixelRatio(1);
    renderer.toneMapping = THREE.NoToneMapping;
    tell('Reading the scene', 0);
    made = await loadScene(job);
    stage('load');
    stopped(signal);

    // measure the light on a small copy of the view
    const small = [200, Math.max(2, Math.round(200 / job.aspect))];
    renderer.setSize(small[0], small[1], false);
    tell('Building the scene', 0);
    tracer = new WebGPUPathTracer(renderer);
    tracer.maxBounces = LOOK.bounces;
    // one finished picture is wanted, not a view to turn: no rough preview or fade, and more work each frame
    Object.assign(tracer, { dynamicLowRes: false, renderDelay: 0, fadeDuration: 0, targetFrameTime: 30 });
    const camera = makeCamera(job.side.camera, job.aspect * 1000, 1000, job.upright);
    await tracer.setScene(made.scene, camera);
    stopped(signal);
    stage('build');
    tell('Measuring the light', 0);
    let read = await meter(renderer, tracer, made, camera, small[0], small[1], signal, job.adapt);
    if (read.exposure > UNLIT && !job.fill) read = { ...read, exposure: DARK, dark: true };
    if (read.exposure > UNLIT) {
      tell('Too dark to see, adding a soft light', 0);
      camera.updateMatrixWorld(true);
      fillLight(made, camera);
      await tracer.setScene(made.scene, camera);
      stopped(signal);
      read = { ...await meter(renderer, tracer, made, camera, small[0], small[1], signal, job.adapt), filled: true };
    }
    stage('meter');
    balance(made, read.gain);

    // The picture itself. The small trial says little about speed, being done in one short step a frame, so the
    // widest size is tried first (skipping any that is hopeless) and given up for a narrower one if a few
    // seconds of it show that it cannot get enough samples in the time.
    const rate = (read.count * small[0] * small[1]) / read.seconds; // samples of one pixel each second, at least
    const pixels = (w) => (w * w) / job.aspect;
    let at = job.widths.findIndex((w) => (rate * job.seconds) / pixels(w) >= job.least / 16);
    if (at < 0) at = job.widths.length - 1;
    let width = job.widths[at], height = Math.round(width / job.aspect);
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.AgXToneMapping;
    renderer.toneMappingExposure = read.exposure * job.bright;
    if (job.blur > 0) { // `blur` is the radius of the lens opening in metres, as the classic renderer has it
      camera.focusDistance = focusOn(made.scene, camera);
      camera.bokehSize = job.blur * 2000; // the diameter in millimetres
    }
    await tracer.setScene(made.scene, camera);
    stopped(signal);
    tracer.maxSamples = job.most;
    denoiser = new OIDNDenoiser({ initUNetFromURL, auxWeightsUrl: job.weights });
    let unclean = null;
    denoiser.addEventListener('error', (e) => { unclean = String((e.error && e.error.message) || e.error); });
    tracer.setDenoiser(denoiser);
    let started = performance.now(), samples = 0, frame = 0, closing = false, first = null;
    let least = job.least; // lowered, down to `floor`, only where the smallest size still cannot reach it
    while (!tracer.complete && !unclean) {
      stopped(signal);
      if (lost) throw new Error(lost);
      tracer.renderSample();
      show(canvas);
      await nextFrame();
      if (frame++ % 4 === 0) {
        samples = (await tracer.getSampleCountsAsync()).avg;
        const spent = (performance.now() - started) / 1000;
        // speed is judged from the first whole sample on, leaving out the time taken to get going
        if (!first && samples >= 1) first = { samples, spent };
        if (first && spent - first.spent > Math.min(4, job.seconds / 4)) {
          const speed = (samples - first.samples) / (spent - first.spent);
          if (at === job.widths.length - 1) least = Math.min(least, Math.max(job.floor || job.least, Math.floor(speed * job.seconds)));
          else if (spent < job.seconds && speed * job.seconds < job.least) {
            // straight to the widest size this speed can manage, not down one size at a time
            const manages = (w) => speed * (width / w) ** 2 * job.seconds >= job.least;
            do at++; while (at < job.widths.length - 1 && !manages(job.widths[at]));
            width = job.widths[at];
            height = Math.round(width / job.aspect);
            renderer.setSize(width, height, false);
            started = performance.now();
            samples = 0;
            first = null;
            continue;
          }
        }
        // the time allowed is up: stop here, once the picture is fair enough, and clean it
        if (!closing && spent > job.seconds && samples >= least) { tracer.maxSamples = Math.ceil(samples); closing = true; }
        const done = Math.min(0.97, Math.max(samples / job.most, Math.min(spent / job.seconds, samples / least)));
        tell(closing || samples >= job.most ? 'Cleaning the picture' : 'Painting with light', done, { width, height, samples: Math.round(samples) });
      }
    }
    tracer.renderSample();
    last(canvas);
    stage('render');
    finished = true;
    return { width, height, rate: Math.round(rate), samples: Math.round(samples), seconds: Math.round(performance.now() - t0) / 1000, stages, meter: read, unclean };
  } finally {
    over = true;
    if (tracer) tracer.dispose();
    if (denoiser && denoiser.dispose) denoiser.dispose();
    if (made) release(made);
    const device = renderer.backend && renderer.backend.device;
    renderer.dispose();
    if (device) device.destroy(); // the renderer lets go of its buffers but not of the device itself
    if (!finished) canvas.width = canvas.height = 0; // a picture given up holds no surface
  }
}
