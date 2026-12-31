/* Builds the in-browser photo engine into vendor/photo, so that the app needs no build step, no package download
   and no program on the computer.   Run:  npm --prefix lab install   then   node tools/build_photo.js */
const fs = require('fs'), path = require('path');
const lab = path.join(__dirname, '..', 'lab'), modules = path.join(lab, 'node_modules'), out = path.join(__dirname, '..', 'vendor', 'photo');
const esbuild = require(path.join(modules, 'esbuild'));
const at = (p) => path.join(modules, p);

fs.mkdirSync(out, { recursive: true });
esbuild.buildSync({
  entryPoints: [path.join(__dirname, 'photo_engine.mjs')],
  outfile: path.join(out, 'photo.js'),
  bundle: true, format: 'esm', minify: true, target: 'es2022', nodePaths: [modules], legalComments: 'eof',
  alias: { // one copy of three.js, shared by everything that asks for it
    three: at('three/build/three.webgpu.js'),
    'three/webgpu': at('three/build/three.webgpu.js'),
    'three/tsl': at('three/build/three.tsl.js'),
    'three/addons': at('three/examples/jsm'),
    'three/examples': at('three/examples'),
    'three-gpu-pathtracer/webgpu': at('three-gpu-pathtracer/src/webgpu/index.js'),
    'three-mesh-bvh': at('three-mesh-bvh/src/index.js'),
    'three-mesh-bvh/webgpu': at('three-mesh-bvh/src/webgpu/index.js'),
    'xatlas-web': path.join(__dirname, 'empty.js'),
  },
});
const notice = [];
for (const [name, file] of [['three.js', 'three/LICENSE'], ['three-gpu-pathtracer', 'three-gpu-pathtracer/LICENSE'], ['three-mesh-bvh', 'three-mesh-bvh/LICENSE'], ['oidn-webgpu', 'oidn-webgpu/LICENSE']]) {
  notice.push(`==== ${name} ====\n\n${fs.readFileSync(at(file), 'utf8')}`);
}
fs.writeFileSync(path.join(out, 'LICENSES.txt'), notice.join('\n'));
// the noise remover's trained weights (Open Image Denoise, Apache 2.0)
for (const [from, to] of [['rt_hdr_calb_cnrm_large.tza', 'clean.tza'], ['rt_hdr_alb_nrm_small.tza', 'clean-small.tza'], ['LICENSE.txt', 'weights-LICENSE.txt']]) {
  fs.copyFileSync(path.join(lab, 'weights', from), path.join(out, to));
}
console.log(fs.readdirSync(out).map((f) => `${f} ${(fs.statSync(path.join(out, f)).size / 1e6).toFixed(2)} MB`).join('\n'));
