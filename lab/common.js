/* What both browser tracers are given: the exported view, turned into a three.js scene the same way for each. */
export async function build(THREE, addons, view, { PhysicalSpotLight, glassy, neutral } = {}) {
  const [side, shared] = await Promise.all([`out/${view}.json`, 'settings.json'].map((u) => fetch(u).then((r) => r.json())));
  // what Cycles metered for this view, if it has been rendered there: the same light, balance and exposure
  const meter = await fetch(`out/${view}.meter.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const look = meter ? { balance: meter.gain, exposure: meter.exposure } : shared.views[view] || { balance: [1, 1, 1], exposure: 1 };
  const perCandela = meter ? 1 / 683 : shared.lightScale, sky0 = meter ? meter.skyStrength : shared.skyIntensity;
  const gltf = await new addons.GLTFLoader().loadAsync(`out/${view}.glb`);
  const scene = new THREE.Scene();
  scene.add(gltf.scene);
  /* A window pane or a globe is one thin sheet. Drawn as glass that bends light, it stands in the way of every
     straight path to the sky or a lamp, so daylight is only found by chance and the picture stays speckled. Drawn
     as a sheet that is nearly all see-through, light passes straight to the room, as it does in Cycles. */
  // clear glass throws no shadow, as in Blender
  gltf.scene.traverse((o) => { if (o.material && /^glass(\.window|\.curved)?$/.test(o.material.name)) o.visibleToShadowRays = false; });
  if (glassy !== 'bent') gltf.scene.traverse((o) => {
    const m = o.material;
    if (!m || !/^glass(\.window)?$/.test(m.name)) return;
    Object.assign(m, { transmission: 0, transparent: true, opacity: 0.08, roughness: 0.02 });
    m.color.setRGB(1, 1, 1);
    m.vertexColors = false;
  });
  const balanced = new Set();
  if (meter) gltf.scene.traverse((o) => { // light that surfaces give out is balanced with the rest
    if (o.material && o.material.emissive && !balanced.has(o.material) && balanced.add(o.material)) o.material.emissive.r *= look.balance[0], o.material.emissive.g *= look.balance[1], o.material.emissive.b *= look.balance[2];
  });

  for (const lamp of side.lights) {
    const omni = lamp.beam >= 360;
    const candela = lamp.lumens / (omni ? 4 * Math.PI : 2 * Math.PI * (1 - Math.cos((lamp.beam * Math.PI) / 360)));
    const colour = new THREE.Color().setRGB(...lamp.colour.map((v, i) => v * look.balance[i]), THREE.LinearSRGBColorSpace);
    const light = omni ? new THREE.PointLight(colour, candela * perCandela, 0, 2) : new (PhysicalSpotLight || THREE.SpotLight)(colour, candela * perCandela);
    light.position.set(...lamp.position);
    if (!omni) {
      Object.assign(light, { angle: (lamp.beam * Math.PI) / 360, penumbra: shared.spotBlend, distance: 0, decay: 2, radius: shared.lampRadius });
      light.target.position.set(lamp.position[0], lamp.position[1] - 1, lamp.position[2]);
      scene.add(light.target);
    }
    scene.add(light);
  }

  const sky = await new addons.HDRLoader().setDataType(THREE.FloatType).loadAsync('../assets/hdri/sky.hdr');
  const data = sky.image.data;
  for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) data[i + k] *= look.balance[k] * sky0;
  sky.mapping = THREE.EquirectangularReflectionMapping;
  sky.needsUpdate = true;
  scene.environment = sky;
  scene.background = sky;

  const c = side.camera;
  const camera = new THREE.PerspectiveCamera((c.fovY * 180) / Math.PI, 16 / 9, 0.05, 2000);
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(...c.right), new THREE.Vector3(...c.up), new THREE.Vector3(...c.back));
  camera.position.set(...c.position);
  camera.quaternion.setFromRotationMatrix(basis);
  camera.updateMatrixWorld();
  scene.updateMatrixWorld(true);
  if (neutral) { // plain white light from all round and nothing else, so that colours can be read back
    scene.children.filter((o) => o.isLight).forEach((o) => scene.remove(o));
    const white = new THREE.DataTexture(new Float32Array(64 * 32 * 4).fill(1), 64, 32, THREE.RGBAFormat, THREE.FloatType);
    white.mapping = THREE.EquirectangularReflectionMapping;
    white.needsUpdate = true;
    scene.environment = scene.background = white;
    return { scene, camera, side, shared, exposure: 1 };
  }
  return { scene, camera, side, shared, exposure: look.exposure * shared.browser.exposure };
}
