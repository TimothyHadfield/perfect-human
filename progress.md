# The Perfect Human — progress (handoff for Claude)

## START HERE
_Last updated 2026-11-29. For Claude only; Tim doesn't read this. Catch-up authorizes nothing: only "Authorized next steps" below is approved work._
1. Read this file (it's short on purpose).
2. Read `direction.md` (it overrules everything).
3. Skim the last 3 entries of `chat.md`. Older history: `docs/archive/`.

## Goal right now
v1: a simple 3D human, pick a body part, read about it (human today vs perfect human, borrowed from, trade-offs). Contract and file owners: [docs/v1-plan.md](docs/v1-plan.md).

## Status
| Area | State | Notes |
|---|---|---|
| Repo + Pages | set up 2026-11-29 | `TimothyHadfield/perfect-human`, public |
| three.js vendored | on main | 0.170.0 in `vendor/` |
| 3D figure (`js/scene.js`) | building | builder `scene`, worktree `Temp/claude/wt/perfect-human-scene` |
| Page + content (`index.html`, `js/app.js`, `data/parts.js`) | building | builder `ui`, worktree `Temp/claude/wt/perfect-human-ui` |
| Prior-art notes (`docs/research.md`) | being written | research agent |

## Authorized next steps
- 2026-11-29 · Tim: "Just build the repository with the simple 3D human design that you can select the specific parts of the body and it will talk to you about it." → v1 only.

## Standing instructions (Tim's words)
- "Just build" (2026-11-29): no interview was run; defaults are marked (assumed) in direction.md.

## Traps / rules that bite
- Parent folder's git repo is Estimator_Quiz → run git only from inside `Perfect Human/`.
- Facts and wording come only from Tim's notes (`docs/source-notes.md`).

## Decisions
- 2026-11-29 · three.js vendored and pinned (no CDN) because an unpinned CDN once blanked Craft Horse.
- 2026-11-29 · Figure made from simple shapes instead of a downloaded human model: "simple 3D human design", no licence questions.
- 2026-11-29 · No service worker: avoids stale builds on his phone.

## NOT verified
- Real iPhone (touch turn / pinch on the 3D view).

## Rejected / parked
- (see direction.md Parking lot)

## Map
- `index.html`, `css/`, `js/app.js` · the page
- `js/scene.js` · the 3D figure
- `data/parts.js` · all content
- `vendor/` · three.js 0.170.0
- Tests: (filled in when built)
- Live: https://timothyhadfield.github.io/perfect-human/ · hosting: GitHub Pages
