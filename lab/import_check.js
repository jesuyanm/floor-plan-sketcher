/* Imports a textured GLB, made on the spot, through the app's own reader in a real browser, where pictures can be
   decoded. Run:  node lab/import_check.js */
const serve = require('./serve.js'), browser = require('./browser.js');
(async () => {
  const server = await serve(), chrome = await browser('nvidia');
  try {
    const page = await (await chrome.newContext({ serviceWorkers: 'block' })).newPage();
    await page.route(/^https:/, (route) => route.abort());
    await page.goto(server.url);
    const got = await page.evaluate(async () => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 8;
      const pen = cv.getContext('2d');
      pen.fillStyle = '#966e3c';
      pen.fillRect(0, 0, 8, 8);
      const png = new Uint8Array(await (await new Promise((ok) => cv.toBlob(ok, 'image/png'))).arrayBuffer());
      const numbers = new Uint8Array(60 + Math.ceil(png.length / 4) * 4);
      new Float32Array(numbers.buffer, 0, 9).set([0, 0, 0, 1, 0, 0, 0, 1, 0]);
      new Float32Array(numbers.buffer, 36, 6).set([0.2, 0.2, 0.8, 0.2, 0.2, 0.8]);
      numbers.set(png, 60);
      let text = JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
        meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, material: 0 }] }],
        materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }], textures: [{ source: 0 }], images: [{ bufferView: 2, mimeType: 'image/png' }],
        accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }, { bufferView: 1, componentType: 5126, count: 3, type: 'VEC2' }],
        bufferViews: [{ buffer: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 24 }, { buffer: 0, byteOffset: 60, byteLength: png.length }], buffers: [{ byteLength: numbers.length }] });
      while (text.length % 4) text += ' ';
      const body = new TextEncoder().encode(text), glb = new Uint8Array(28 + body.length + numbers.length), head = new DataView(glb.buffer);
      [0x46546c67, 2, glb.length, body.length, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true));
      glb.set(body, 20);
      head.setUint32(20 + body.length, numbers.length, true);
      head.setUint32(24 + body.length, 0x004e4942, true);
      glb.set(numbers, 28 + body.length);
      return [...(await window.Models.readFiles([new File([glb], 'board.glb')])).col];
    });
    console.log(JSON.stringify(got), String(got) === '150,110,60' ? 'PASS' : 'LOOK');
  } finally {
    await chrome.close();
    server.close();
  }
})().catch((error) => { console.error(error.message); process.exit(1); });
