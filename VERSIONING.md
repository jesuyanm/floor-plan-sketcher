# Versions, backup and releases

## Branches
- `main` is the live site. Only tested, finished work goes there.
- `design-assistant` and `render-lab` are the two development branches, each in its own folder. Neither session
  edits the other's folder. Shared changes are merged, not copied over, and announced before shared files are edited.

There is one repository and one live website: no second repository, preview site or extra hosting. The repository is
public, so every branch pushed to it is public: audit before pushing (no private data, credentials or unlicensed assets).

## Every milestone
1. Tests pass: `node --test tests/*.test.js tests/*.test.mjs`, and `node tools/perf/bench.js --check`.
2. Commit with a message saying what changed for the person using it.
3. Push the development branch to GitHub. No approval needed.

## Every release (development branch to `main`)
1. The milestone checks above, a browser run at desktop, iPad and phone sizes, and the saved-project upgrade and
   rollback check.
2. Nothing private in the commits: no projects, renders, credentials, recovery codes or unlicensed assets.
3. Tag the version that is live now: `live-DATE-before-NAME`, and push the tag.
4. Run `node tools/stamp.js` and commit `sw.js`: it renews the copy that devices keep for use without a connection.
   Then publish, and check the live site.
5. Add an entry to RELEASES.md saying what to try on a laptop and an iPad.

Releasing unfinished functionality to the live site is the owner's decision, separate from backing it up.

## Rolling back
`git push origin +TAG^{commit}:main` puts the live site back to a tagged version. This rewrites `main`, so it is done
only when a release has to be withdrawn. Saved projects from the newer version have been checked to open in the older
one at each release where the file format changed.

## What is never committed
`private/` and `audit/` (excluded in the clone). They are not backed up by git: keep a copy of them yourself.
