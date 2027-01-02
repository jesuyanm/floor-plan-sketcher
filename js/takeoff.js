/* What the outside of the house takes (fetched after js/lot.js, when the materials list is first opened): roofing, cladding, the length of eaves and of foundation. Worked out from the
   rooms as drawn and the roof chosen. These are areas for early budgeting, not a supplier's take-off. */
(function (root) {
  'use strict';
  const need = (file, name) => (typeof require === 'function' && typeof module !== 'undefined' ? require(file) : root[name]);
  const G = need('./geometry.js', 'Geo');
  const M = need('./model.js', 'Model');
  const Fl = need('./floors.js', 'Floors');
  const Lot = need('./lot.js', 'Lot');
  const Roof = need('./roof.js', 'Roof');

  const OPENING = /^(door|sliding|window|opening)$/;

  /* The true area of a flat face standing any way up: half the length of the summed cross products. */
  function area3(pts) {
    let x = 0, y = 0, z = 0;
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      x += p.y * q.z - p.z * q.y; y += p.z * q.x - p.x * q.z; z += p.x * q.y - p.y * q.x;
    });
    return Math.hypot(x, y, z) / 2;
  }

  /* `tallOf(opening, floorHeight)` gives how tall an opening is. → { roofing, cladding, eaves, foundation } in
     square metres and metres; roofing and eaves are nought where no roof is chosen. */
  function outside(floors, roof, usual = 0.14, tallOf = (e, h) => Math.min(h, e.tall > 0 ? e.tall : e.type === 'window' ? 1.2 : 2.05)) {
    const ground = Math.max(0, floors.findIndex((f) => f.id === Fl.GROUND));
    let cladding = 0, foundation = 0;
    floors.slice(ground).forEach((floor, i) => {
      const rings = floor.elements.filter((e) => e.type === 'room' && !e.zone && e.pts).map((r) => M.ring(r)).filter((r) => r.length > 2);
      if (!rings.length) return;
      const openings = floor.elements.filter((e) => OPENING.test(e.type) && e.a && e.b);
      for (const outline of Lot.joined(rings)) {
        const outer = Lot.outward(outline, usual / 2);
        outer.forEach((a, k) => {
          const b = outer[(k + 1) % outer.length], long = G.dist(a, b), dir = G.unit(G.sub(b, a));
          if (i === 0) foundation += long;
          cladding += long * (floor.height + Fl.slabOf(floor));
          for (const o of openings) {
            const hit = G.projectOnSegment(G.mid(o.a, o.b), a, b);
            if (hit.distance < usual + 0.1 && Math.abs(G.dot(G.unit(G.sub(o.b, o.a)), dir)) > 0.9) cladding -= G.dist(o.a, o.b) * tallOf(o, floor.height);
          }
        });
      }
    });
    const faces = Roof.build(floors, roof, usual).faces;
    let roofing = 0, eaves = 0;
    for (const f of faces) {
      if (f.kind === 'gable') { cladding += area3(f.pts); continue; }
      roofing += area3(f.pts);
      // the level edges at the bottom of a face are where gutters go
      const low = Math.min(...f.pts.map((p) => p.z));
      for (const [a, b] of f.edges) if (Math.abs(a.z - low) < 0.005 && Math.abs(b.z - low) < 0.005) eaves += G.dist(a, b);
    }
    return { roofing, cladding: Math.max(0, cladding), eaves, foundation };
  }

  const Takeoff = { outside, area3 };
  if (typeof module !== 'undefined' && module.exports) module.exports = Takeoff;
  else root.Takeoff = Takeoff;
})(this);
