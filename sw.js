/* Keeps a copy of the app's own files on the device, so it opens and works without a connection.

   The network is always asked first, so a published fix arrives on the next load; the copy is only used when the
   network is not there. Only this site's own files are kept: nothing from accounts or any other server.

   The block below is written by tools/stamp.js. Run it before publishing; a test fails if it is out of date. */
'use strict';
// stamp:start
const VERSION = '43735ac0078c';
const FILES = ["./","index.html","privacy.html","styles.css","js/access.js","js/account.js","js/advice.js","js/ai.js","js/alarms.js","js/analysis.js","js/app.js","js/appliances.js","js/assetinfo.js","js/assist.js","js/backup.js","js/checks.js","js/codecheck.js","js/controls.js","js/crafted.js","js/curtains.js","js/design.js","js/detail3d.js","js/dining.js","js/doors.js","js/dxfread.js","js/edit.js","js/edit3d.js","js/efficiency.js","js/electric.js","js/elevation.js","js/export.js","js/fit.js","js/fittings.js","js/fixtures3d.js","js/flooring.js","js/floorpick.js","js/floors.js","js/floorshape.js","js/fresh.js","js/garden.js","js/geometry.js","js/glass.js","js/grade.js","js/handwriting.js","js/hearths.js","js/household.js","js/interiors.js","js/kids.js","js/kitchen.js","js/lamps.js","js/laundry.js","js/library.js","js/lighting.js","js/lineedit.js","js/loader.js","js/lot.js","js/lotview.js","js/manage.js","js/materials.js","js/matlib.js","js/matpick.js","js/matpics.js","js/matsets.js","js/mechroom.js","js/merge.js","js/mesh3d.js","js/model.js","js/models.js","js/mudroom.js","js/network.js","js/nook.js","js/openings.js","js/outdoors.js","js/outlets.js","js/parts.js","js/photo-worker.js","js/photo.js","js/photorender.js","js/pipeline.js","js/placement.js","js/plants.js","js/porch.js","js/projects.js","js/raytrace.js","js/realmap.js","js/recognizer.js","js/redrawn.js","js/render.js","js/renderinfo.js","js/renderscene.js","js/replica.js","js/roof.js","js/rugs.js","js/rules-ab.js","js/rules.js","js/schedule.js","js/services.js","js/session.js","js/sheets.js","js/shelfitems.js","js/site.js","js/sky.js","js/space.js","js/spaces.js","js/spatial.js","js/square.js","js/stairopt.js","js/stairplan.js","js/stairs.js","js/studio.js","js/sun.js","js/symbols.js","js/takeoff.js","js/terrain.js","js/texture.js","js/thinker.js","js/units.js","js/versions.js","js/view3d.js","js/walk.js","js/walker3d.js","js/walls.js","js/windows.js","js/worker-assist.js","js/workspace.js"];
// stamp:end
const CACHE = `floorplan-app-${VERSION}`;
/* What may be kept: the pages, the scripts and the pictures the app is made of. */
const OURS = /^(|[\w-]+\.(html|css|png|webp|ico)|(js|textures|models|vendor)\/[^?]+)$/;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // checked against the server, so the copy is of this release and not an older one the browser still holds
    await cache.addAll(FILES.map((file) => new Request(file, { cache: 'no-cache' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('floorplan-app-') && name !== CACHE) await caches.delete(name);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event, url = new URL(request.url), scope = new URL(self.registration.scope);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname) || request.headers.has('authorization')) return;
  const file = url.pathname.slice(scope.pathname.length);
  if (!OURS.test(file)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(request.mode === 'navigate' ? request : new Request(request, { cache: 'no-cache' }));
      if (fresh.status === 200) event.waitUntil(cache.put(file || './', fresh.clone()));
      return fresh;
    } catch (error) {
      const kept = await cache.match(file || './', { ignoreSearch: true }) || (request.mode === 'navigate' && await cache.match('./'));
      if (kept) return kept;
      throw error;
    }
  })());
});
