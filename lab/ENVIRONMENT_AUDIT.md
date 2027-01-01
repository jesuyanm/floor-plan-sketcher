# Environment and backdrop audit (2026-12-31)

Scope item M5 in `ROADMAP.md`. Read from the code; the problems marked "read, not yet pictured" still need side-by-side
pictures to confirm how much they show.

## What there is

| Part | Where | What it does |
|---|---|---|
| Surroundings | `js/site.js` | Modelled geometry: street, back lane, duplex, townhouse, acreage, industrial and similar, with homes, trees, cars, road. Seeded, so the same each time |
| Seasons | `js/site.js` | Summer, winter (snow on ground, roofs, boughs, road), and a half-built state |
| Land beyond | `js/view3d.js`, `js/renderscene.js` | One wide ground sheet |
| Outdoor surfaces | `textures/*.webp` | 12 photographs: grass, asphalt, concrete, shingle, soil, gravel, snow, bark, foliage, siding, stone, planks |
| Times of day | four: morning, midday, evening, night | classic renderer has its own sun, sky colours and white balance for each |
| Sky | `assets/hdri/sky.hdr` | one daytime sky picture, used by the photo renderer and Cycles |
| Sun by place and date | `Lot.sun(lat, day, hour)` in `js/lot.js` (Design Assistant) | used for lot shadows only; no renderer uses it |
| Drawing-view sun | `js/view3d.js` | a fixed direction |

## Problems, worst first

1. **The three renderers do not agree on the sun.** Live 3D uses one fixed direction; the classic renderer picks one
   of four; the photo renderer and Cycles have no sun of their own, only whatever is in the one sky picture. (Read,
   not yet pictured.)
2. **Time of day barely changes a photo.** The photo renderer only changes how bright the sky picture is (2500, 4000,
   900 or 4 lux) and then balances the colour of the light away. Evening and night skies are the daytime picture,
   dimmed. (Read, not yet pictured.)
3. **No weather.** No overcast, rain, fog or falling snow.
4. **No backdrops.** No urban skyline, forest, mountain, water, desert, tropical or studio settings, no uploaded
   panorama, no transparent export.
5. **One sky only.** Repetition in every picture that shows sky or reflects it.
6. **Terrain is flat** apart from the yard's grade; the Design Assistant has no terrain module yet.

## Plan

1. **One description of the environment**, read by every renderer: sun direction and colour, sky, ground, season,
   weather, backdrop. The sun comes from `Lot.sun` for the lot's latitude, a date and an hour, with the four named
   times as shortcuts, and a standard place where no lot is set. `js/sun.js` replaces that call when it lands on main.
2. **A sky made by calculation** from the sun's height (clear and overcast), used by all renderers: no new files, and
   morning, evening and night stop being the noon picture dimmed. The photographed sky stays as "Midday, clear", so
   approved renders do not change.
3. Weather as settings on that sky, plus fog; then seasons (spring, autumn foliage colours).
4. Backdrops as a ring picture behind the modelled site, clearly labelled decoration; a few CC0 panoramas fetched only
   when chosen, plus the person's own upload, kept on their device.
5. Transparent export.

Constraint: the owner's approved colour balance is for the midday sky picture. Any change to lighting is checked
against it (`lab/colour_check.py`).

## Done since (2026-12-31)

- One description of the sun and daylight (`js/sun.js`): latitude, longitude, date, clock time in the property's own
  time zone with daylight saving, and true north, from the site plan. Sunrise and sunset at Edmonton checked against
  published times.
- One calculated sky with exactly one sun (`js/sky.js`), for the photo renderer. The photographed midday sky is not
  mixed with it.
- Under 3D settings, **Daylight: Sun at the site** drives live 3D, the classic renderer and the photo renderer.
  **Standard** stays the default and is unchanged.

Still open: Cycles; the Design Assistant's site shadows still use solar hours; no moon or town glow at night, and no
outdoor lamps; rain, fog, snowfall, seasons' foliage, backdrops, photographed skies as a choice separate from the
lighting, transparent export. The classic renderer looks darker than the photo renderer when the sun is low.
