/* What is not needed to draw and change a plan is fetched later, in groups. The plan is usable first; the 3D engine
   follows at once, and the rest waits until it is asked for. Within a group the order is the order of need. */
(function (root) {
  'use strict';
  const GROUPS = {
    // 3D: the shapes of everything, the views, the walk and the plan's coloured furniture pictures
    engine: ['terrain', 'porch', 'detail3d', 'fixtures3d', 'crafted', 'redrawn', 'walk', 'site', 'lighting', 'fit', 'mesh3d', 'walker3d', 'materials', 'matpics', 'sun', 'view3d', 'edit3d'],
    // the Design Assistant
    design: ['analysis', 'outlets', 'controls', 'alarms', 'network', 'design', 'services', 'mechroom', 'rules-ab', 'codecheck', 'rules', 'space', 'advice', 'pipeline', 'thinker', 'assist'],
    // photographs of the 3D view
    photo: ['sky', 'raytrace', 'renderscene', 'studio', 'photorender'],
    // the material library and floor setting-out windows
    picker: ['matpick', 'floorpick'],
  };
  if (typeof module !== 'undefined' && module.exports) { module.exports = { GROUPS }; return; }

  const files = new Map(), whole = new Map(), here = new Set();
  /* One script, once. `async = false` keeps scripts asked for together running in the order they were asked. */
  const file = (src) => {
    if (files.has(src)) return files.get(src);
    const got = new Promise((done, failed) => {
      const script = document.createElement('script');
      script.src = src;
      script.async = false;
      script.onload = done;
      script.onerror = () => { files.delete(src); script.remove(); failed(new Error(`${src} could not be loaded`)); };
      document.head.append(script);
    });
    files.set(src, got);
    return got;
  };
  /* Every script of a group; a failure can be tried again. */
  const need = (name) => {
    if (whole.has(name)) return whole.get(name);
    const got = Promise.all(GROUPS[name].map((s) => file(`js/${s}.js`))).then(() => { here.add(name); });
    whole.set(name, got);
    got.catch(() => whole.delete(name));
    return got;
  };
  root.Loader = { GROUPS, file, need, ready: (name) => here.has(name) };
})(typeof self !== 'undefined' ? self : this);
