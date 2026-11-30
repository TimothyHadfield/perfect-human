# The Perfect Human — progress (handoff for Claude)

## START HERE
_Last updated 2026-11-30. For Claude only; Tim doesn't read this. Catch-up authorizes nothing: only "Authorized next steps" below is approved work._
1. Read this file (it's short on purpose).
2. Read `direction.md` (it overrules everything).
3. Skim the last 3 entries of `chat.md`. Older history: `docs/archive/`.

## Goal right now
v1 is built and pushed (2026-11-30): a 3D human, pick a body part (tap it or use the list), read about it (human today vs perfect human, borrowed from, trade-offs). Waiting for Tim to look at it and add more topics. Contract between the 3D module and the page: [docs/v1-plan.md](docs/v1-plan.md).

## Status
| Area | State | Notes |
|---|---|---|
| Repo + Pages | live | `TimothyHadfield/perfect-human`, public, Pages from `main` |
| three.js vendored | on main | 0.170.0 in `vendor/` |
| 3D figure (`js/scene.js`) | built, e67c5ba | see-through mannequin from simple shapes, 13 tappable parts, selected part turns the accent colour and the camera eases to it (spine: from behind); "Every cell" is a bubble beside the body |
| Page + content (`index.html`, `js/app.js`, `data/parts.js`, `css/style.css`) | built, c591a8a | phone: 3D on top (287 of 659 px), 13 names in two columns or the picked part's detail with a back arrow; laptop ≥900 px: list left, 3D middle, detail right; `?` help sheet with build stamp; "3D view isn't available" fallback |
| Prior-art notes (`docs/research.md`) | written | nothing equivalent exists; closest: Meet Graham, Alice Roberts' Perfect Body |

## Authorized next steps
- 2026-11-30 · Tim, after seeing v1: "i really don't like the 3D design of the human. Is there a way to make it look much much better? I suspect just putting more effore into making it entirely custome by hand won't be enough to satisfy me." → RUNNING: one builder replaces the figure with a real, freely licensed anatomical model (BodyParts3D / Z-Anatomy first), same contract and 13 parts. Worktree `Temp/claude/wt/perfect-human-model`, branch `model`, brief in the manager's session scratchpad (`ph-model-brief.md`); it commits on its branch and does not push. Manager then: merge, screenshot the real page at 393 + laptop, bump `version.json`, push, live-check, add the licence credit to Decisions, tell Tim.
- (2026-11-29 · "Just build the repository with the simple 3D human design…" → v1, done.)

## Open for Tim (told to him 2026-11-30; no answer yet)
- Wording not straight from his notes: all 13 one-line summaries; three "today" lines inferred from the fixes ("The retina has a blind spot.", "Reading glasses with age.", "Airway and food pipe are not separate."); spine and knees say only "Redesigned …" because the notes say no more.
- Looks he didn't specify: teal accent `#56c7b0`, dark theme, slight three-quarter home view, stylised face, faint floor glow, names ordered head to toe.
- Parked idea: a switch that changes the figure's look between today's human and the perfect one.

## Standing instructions (Tim's words)
- "Just build" (2026-11-29): no interview was run; defaults are marked (assumed) in direction.md.
- The hand-made figure (spheres and tubes) is rejected (2026-11-30, words above): do not go back to hand-built shapes for the body.

## Traps / rules that bite
- Parent folder's git repo is Estimator_Quiz → run git only from inside `Perfect Human/`.
- Facts and wording come only from Tim's notes (`docs/source-notes.md`). `tests/data.test.mjs` fails on numbers or animals that are not in the notes.
- `tests/ui-flow.mjs` swaps `js/scene.js` for a stub; the real 3D inside the real page is only covered by `tests/scene-ui.mjs` (its own test page) plus a look at screenshots. After changing either side, screenshot the real page (phone-view, WebKit has WebGL headless).
- The page loads `scene.js` and `parts.js` with `?v=<version.json>`; bump `version.json` on every change Tim will look at.
- Legs belong to `skin` in the 3D figure; only the arms are `limbs` (name shown: "Arms and legs").

## Decisions
- 2026-11-29 · three.js vendored and pinned (no CDN) because an unpinned CDN once blanked Craft Horse.
- 2026-11-29 · Figure made from simple shapes instead of a downloaded human model: "simple 3D human design", no licence questions.
- 2026-11-29 · No service worker: avoids stale builds on his phone.
- 2026-11-29 · "talk to you about it" = on-screen text (spoken audio is in the parking lot).

## NOT verified
- A real iPhone: touch turn, two-finger pinch, frame rate.
- Head parts are only about 8–20 px across in the phone's whole-body view; exact taps pass in tests, a finger will mostly use the list.
- Sideways-phone layout (CSS only, no test or screenshot).
- Laptop: with the spine picked, the "Every cell" bubble slides partly under the left list (seen in a screenshot, left as is).

## Rejected / parked
- (see direction.md Parking lot)

## Map
- `index.html`, `css/style.css`, `js/app.js` · the page
- `js/scene.js` · the 3D figure (`dev/scene-test.html` is its own test page)
- `data/parts.js` · all content
- `vendor/` · three.js 0.170.0
- Tests (Playwright from `~/.claude/tools/node_modules`): `node tests/data.test.mjs` (7) · `node tests/ui-flow.mjs` (20 scenarios, WebKit + Chromium, 393×659 and 1440×900, stub scene) · `node tests/scene-ui.mjs` (83 checks, real WebGL)
- Live: https://timothyhadfield.github.io/perfect-human/ · hosting: GitHub Pages
