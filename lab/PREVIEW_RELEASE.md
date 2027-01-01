# Proposed test build (not published; the owner decides)

**What:** a copy of the app from `render-lab` for testing the new browser photo renderer on an iPad and ordinary
laptops. Built with `node tools/build_dist.js .dist/preview --preview` (88 MB, 977 files).

**Where (proposed):** a new public repository `floor-plan-sketcher-preview` with GitHub Pages, at
`https://jesuyanm.github.io/floor-plan-sketcher-preview/`. The live app and its repository are not changed.
Anything published there is public, the app's code included.

## What it keeps out
- The lab, tests, tools, documents, private plans and renders.
- Every model and picture without a verified licence (`assets/manifest.json`).
- Any connection outside itself.

## Kept apart from the live app
Both addresses are on `jesuyanm.github.io`, so a browser would give them the same storage. `tools/preview-guard.js`
gives the test build its own. Checked 2027-01-01 in Chromium: with a plan, projects, sign-in and backups seeded as
the live app's, then a first visit, editing and a photo in the test build, all were unchanged and no request left
the site. Not yet checked in Safari: check on the iPad that your own plans are still there.

## New to try
Site daylight in the photo renderer; Auto/Draft/Photo/Best; library materials and your own materials; floors laid
your way; tiles, brick and stone on walls.

## Limitations
- **282 of 507 furniture models appear as plain boxes** of the right size: their licences are not verified. (The live
  app still shows them.)
- No accounts, cloud sync or AI.
- Your plans do not carry over by themselves: use Save file in the live app, then open the file in the test build.
- Never run on a real iPad, Mac or 8 GB laptop. iPad needs iPadOS 26 for the photo renderer; older ones get the
  classic one.
- Intel graphics keeps memory after each detailed photo; after about 43 the classic renderer is offered.
- The live 3D view is darker than the photo in enclosed rooms.
- No rain, snow or fog, no chosen backdrops, no outdoor night lighting.

## Checks on this code
737 tests and the performance check pass; midday colour baseline passes (dining, kitchen); custom materials run at
820 x 1100. Not run: phone width, the saved-project rollback check.

## Removing it
Delete the preview repository, or switch its Pages off. Nothing else depends on it.
