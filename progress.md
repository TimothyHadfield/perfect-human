# The Perfect Human — progress (handoff for Claude)

## START HERE
_Last updated 2026-12-01 (all sections live except spine, pelvis, knees: version 2026-12-01.4; polish done). For Claude only; Tim doesn't read this. Catch-up authorizes nothing: only "Authorized next steps" below is approved work._
1. Read this file (it's short on purpose).
2. Read `direction.md` (it overrules everything; note the 2026-11-30 block).
3. Skim the last 3 entries of `chat.md`. Older history: `docs/archive/`.

## Goal right now
Turn the site from "pick a part, read text" into **a section per body part full of realistic, animated, interactive visuals** of every change (original human vs perfect human), entered by picking the organ and left by a back arrow (Tim 2026-11-30, words in direction.md). The body itself is now a real anatomical model (live). Contracts: scene ↔ page in [docs/v1-plan.md](docs/v1-plan.md) (+ `ready`), sections in `docs/sections-plan.md` (being written on branch `sections`).

## Status
| Area | State | Notes |
|---|---|---|
| Repo + Pages | live | `TimothyHadfield/perfect-human`, public, Pages from `main` |
| **Real body model** (`js/scene.js`, `assets/model/`) | **live 2026-11-30, 94c87ae** (commit 9fc1fce) | BodyParts3D: glass skin, ivory skeleton, organs; 13 tappable parts, picked part turns the accent colour and the camera eases to it; "Every cell" is a hand-built bubble beside the body. `human.glb` + `lungs.glb` = 1.35 MB, loaders in `vendor/` (GLTFLoader, meshopt decoder, 171 KB). 323k triangles (up to 451k drawn per frame because see-through pieces draw twice). Rebuild steps + part mapping: [docs/model-plan.md](docs/model-plan.md), pipeline in `tools/model/` |
| Page + content (`index.html`, `js/app.js`, `data/parts.js`, `css/style.css`) | live | phone: 3D on top, 13 names in two columns or the picked part's text panel with a back arrow; laptop ≥900 px: list left, 3D middle, detail right; `?` sheet with credit line + build stamp; wordless loading ring; "3D view isn't available" fallback |
| **Sections with visuals: frame + kit + Eyes + Lungs** | **live 2026-11-30, 0704f1e** | A pick (3D tap or list) eases the camera to the organ, then the section zoom-fades in at `#/<part>` (deep links like `#/eyes/night` and reload work); back arrow, browser Back and Escape return to the body with nothing picked. Phone: title (Tim's line), the visual, Original/Perfect switch, one control row, caption + "Borrowed from", dots + arrows. Laptop: the part's changes listed at the left, both sides side by side. Eyes = 8 changes + the mantis shrimp trade-off; Lungs = one-way flow. Contract: [docs/sections-plan.md](docs/sections-plan.md); sources and "values used but not shown": [docs/visual-sources.md](docs/visual-sources.md). Parts without a section keep the text panel |
| **Self-playing stories: Eyes, Lungs, Extra senses** | **live 2026-11-30, 2d0a09f** | 9 + 1 + 8 screens, `docs/story-plan.md` |
| **Ears (2), Throat (2), Gut (5) stories** | **live 2026-11-30, version .6** | |
| **Brain story, turn fix** | **live, version .7 (ff08cc6)** | |
| **Limbs (3), Skin (4), Every cell (4) stories** | **live, version 2026-12-01.2** | see Authorized next steps |
| Prior-art notes (`docs/research.md`) | written | nothing equivalent exists; closest: Meet Graham, Alice Roberts' Perfect Body |

## Authorized next steps
- 2026-12-01 (newest, branch ph-polish) · **Polish jobs 1 + 2, version 2026-12-01.3.** (1) WebGL contexts: the test harness, not the site. Its probe held every context strongly, and a lost context counts toward WebKit's 16 until it is collected. With WeakRef, reduced motion and all 48 screens by arrows in one page: 63 made, 2–4 held, 1 live after each close, 0 "too many" (headless WebKit). `ears/echo` was the same cause (12/12 alone). (2) Skin's opening, longest blocked stretch, opens 1/2/3, clean folders b6f704c → a9e7276: real GPU (headless Chromium) 198/177/189 → 173/none over 80/97 ms; headless WebKit (software) 278/263/375 → 188/283/281 ms, noisy, and ready no sooner (4.0–4.7 → 4.3–5.6 s). An earlier run (→ 0b8e143) had the first real-GPU open at 163 → 255. So later opens on the real GPU improved, **first open not improved**, and the **3.5–5 s freeze was not reproduced** (the 2.9–3.8 s readings were body-page work from before the click). scene-ui's two failing page checks were outdated, the gut tap works (3 of 3 on live .4 and on b6f704c): since 522a430 a tap opens the section, not a text panel, and since 540404c the body rests, so `_idle()` never turns true. They now check the section; mutation `tap-dead` fails 4 of 14. On .4: scene-ui webkit 116/116, data test 16/16, Skin chromium 217/0. Room-light shaders are built in the background (`warmEnvironment` in kit.js); `R.human` in skin/rig.js is async. Probes: `dev/ctx-probe.mjs`, `dev/open-probe.mjs`. **Jobs 3 + 4, version 2026-12-01.4:** Cells: guards' closing view has its own camera on narrow stages (patches one behind the other); radiation's Original keeps the cells the late tracks cross damaged (`late`) and Perfect's Dsup dots are solid accent, hidden behind nearer cells; longevity's crews are solid accent (`solid` motes in soft.js); cancer's closing camera is further back. Body: eyeballs fade when throat, lungs, gut, arms and legs, skin or the cell is picked; the cell keeps more of its own colors when picked and its folds have rounded ends. Frame rate measured on the real GPU (headless Chromium, 390 px at 2x and laptop): median 60 a second before and after, so nothing was changed for speed. Not done: liver seams, low-detail bones, stomach, ears and organ-to-skin joins (they need new or heavier model data). sections-ui cells: webkit 236/0, chromium 218/0.
- 2026-12-01 ~10:15 (newest) · **Every cell (4 stories) + sweat camera shot merged, version 2026-12-01.2.** The Skin "double back" failure was the test's 4 s wait, not a bug (132 rounds). sections-ui webkit cells on merged main: 1 of 236 failed once (which check not kept), then 238/0 and 239/0. **PAUSED by Tim for a full reset, nothing running:** `C:/Users/timha/AppData/Local/Temp/claude/wt/perfect-human-polish` (ph-polish 182a5a6, `HANDOFF-POLISH.md` + `dev/ctx-probe.mjs`, no site change; read it first, use a new builder, delete the handoff before merging). Measured: in normal use every WebGL context is lost on leaving (44 of 48 screens, 0 "too many" messages); the pile-up is seen only in the all-sections stills run (reduced motion + address jumps; cause unproven). Then: Skin's 3.5–5 s opening freeze (not started), body polish + the weakest Cells frames (guards' ending fills 40% of the phone height; radiation outcome frames nearly alike; cancer lump cropped on laptop).
- 2026-12-01 ~09:00 · **Limbs (3) and Skin (4) LIVE: fe8b141, version 2026-12-01.1.** sections-ui webkit: limbs 189/0; skin failed 2 of 3 runs (one seen: "double back: the section did not close", machine busy). Same builder (aa0e577…) now: that, Skin sweat's pasted-on block, then Cells (sec-cells).
- 2026-12-01 · **Brain merged (7ad9ff5) + blank-after-turn fix for Safari (ff08cc6): LIVE as 2026-11-30.7.** One at a time is lifted (cap 5). Limbs builder running (`wt/perfect-human-lsc-limbs`, sec-lsc-limbs); then Skin (d9ceea2, unreviewed strips), cells (`lsc-cells` e94dd87), body polish, opening speed. Turn fix measured in headless WebKit (eyes, ears, brain; one blank frame in one of two brain-cooling runs), no real iPhone. ui-flow and the Chromium story/still suites NOT run on merged .7.
- 2026-11-30 ~23:40 (newest) · **Ears, Throat, Gut merged + LIVE (version .6).** Brain builder (a9d22de…, sec-brain) now has the slot; then skin → limbs → cells → body polish + opening speed. Known flake: throat airway "switch and back" still 1.92% once, cause unknown. For Tim (looks): "As carbohydrate" label on gut/fat's Original side is the builder's, not in his notes. Fantasy dot graphs LIVE fab9738, CI green.
- 2026-11-30 ~22:30 (newest) · **Senses merged + LIVE 2d0a09f (version .5), with the slow-opening fix (540404c, 2d0a09f).** Measured on the laptop's real GPU, headless: Eyes opening froze 4.5 s on .3, now 0.4 s; senses 0.25 s. Fix = shader checks off, shaders built in the background (`ready()` in ctx.three, COMPLETION_STATUS in ctx.shader), `breathe()` between heavy steps, body loop rests while a section is open (`scene.rest`), ring until ready. Chromium tests now draw on the real GPU (SOFT=1 for software, where they still time out). Earlier note "loading ring" is done. NEXT: the one builder slot is on Fantasy dot graphs (Tim's newest ask); then resume etg → brain → skin → limbs → cells → body polish. Each must merge main first. Unclothed model on whiskers/ant/also left as is. Seven stale `.git/worktrees/*` entries could not be pruned (Permission denied, OneDrive lock): harmless.
- 2026-11-30 ~20:50 · **ONE BUILDER AT A TIME** (Tim: "i think we need to lighten the load, it's taking up a lot of computer effort on edge and whatnot."). No sub-builders, no parallel browsers. Others paused, to resume in this order after each merge: ~~frame2 (Eyes/Lungs)~~ merged + LIVE 6c96615 (version 2026-11-30.3; polish later: mantis small on the phone, cropped bodies at the hip). **Push first, tests after, fix forward** (Tim). → senses (b116894, running again as the only builder, review of redone screens pending) → etg (b4ed2d2, review pending) → brain (2eb5260 + UNCOMMITTED model.js, nerve.js, tube.js: redo of myelin, noise, cooling; other 7 screens accepted) → skin (d9ceea2) → limbs (`lsc-limbs`, barely started) → cells (`lsc-cells` e94dd87, in progress). Worktrees `Temp/claude/wt/perfect-human-*`.
- 2026-11-30 (~15:45, newest) · Tim: "work hard on the perfect human project. do what you can to improve it and the artifact-like sections throughout the whole thing. improve the animatoins or whatnot so that it's not jsut random drag things." → standard + scripts per screen in `docs/story-plan.md` (overrides the old quality bar). The four phase-2 builders were told to build to it; a fifth (`wt/perfect-human-frame2`, branch `frame2`) builds `ctx.story` in the kit first (commit "kit: story"), then rebuilds Eyes and Lungs. Afterwards: a body-page polish pass (joins, eyeballs, low-detail bones, cell, frame rate). Merge order: frame2, then each section branch; a section not meeting the bar is not merged.
- 2026-11-30 · Tim: "could you make very realistic and detailed visuals showing the changes this perfect human has rather than the original human (which also has visuals)… Every single change and whatnot should have clear visuals showing everything, not just wording… clicking on the specific organ would enter you into that section and a simple back arrow brings you back." (full words in direction.md)
  - Phase 1 (frame, kit, contract, Eyes, Lungs): done, live 0704f1e.
  - **Phase 2 RUNNING (launched 2026-11-30 ~05:10):** four builders, each in its own worktree under `Temp/claude/wt/`, branch from main 0704f1e, brief in the manager's session scratchpad (`ph-phase2-brief.md`); they commit on their branches and do NOT push or merge:
    - `perfect-human-brain`, branch `sec-brain`: brain (6 changes + 5 trade-offs)
    - `perfect-human-senses`, branch `sec-senses`: senses (7 + 3)
    - `perfect-human-etg`, branch `sec-etg`: ears, throat, gut
    - `perfect-human-lsc`, branch `sec-lsc`: limbs, skin, cells
  - Manager, as each reports: look at its screenshots (scratchpad `section-shots/<part>/`), merge its branch into main from this folder (expect one-line conflicts in `sections/index.js`, `tests/data.test.mjs`, `docs/visual-sources.md`, `docs/sections-plan.md`: keep both), run `node tests/data.test.mjs` + `node tests/sections-ui.mjs` for the merged parts + `node tests/ui-flow.mjs`, bump `version.json`, push, live-check, look at the live section at 393 + laptop, `git worktree remove`, tell Tim with its choices and questions. If a builder died: check its worktree's `git log`/status and re-brief only the unfinished parts.
  - **Spine, pelvis and knees wait for Tim's description**: his notes say only "Redesigned …" and nobody invents the redesign.
  - Phase-1 leftovers worth a pass after phase 2: four Eyes trade-off lines are captions only; the lens eye is small in the laptop side-by-side view; Lungs on a laptop has a nearly empty left column; shader demos redraw every frame even when static; helpers that phase-2 builders had to keep inside their own section files should move into `js/kit.js`.
- (2026-11-30 · real body model → done, live. 2026-11-29 · v1 → done.)

## Open for Tim (told to him 2026-11-30; no answer yet)
- **What the spine, knees and pelvis redesigns are** (needed before those sections can show anything).
- **Body model weight:** cut detail by about a quarter (softer brain and bone) for slow phones, or keep it? Kept; decide after he tries it on his iPhone.
- Body look choices he didn't specify: glass skin, ivory bones, muted pink/brown organs; heart and liver shown but not selectable; hand and foot bones count as Arms and legs, sacrum with Pelvis, airways with Lungs; knees = kneecaps + bone ends; Extra senses = the nose; the skin's groin smoothed flat (the source body is a nude man); skull, ribs and eyes fade when they hide the picked part; the cell is a hand-built bubble; credit wording and place.
- Section choices he didn't specify: full-screen section with a zoom-fade; side by side on wide screens; the chosen side is kept between changes; leaving returns with nothing picked; dots instead of a counter; the words "Original" / "Perfect", "Trade-off", "Borrowed from" and every control label; the UV flower pattern is drawn in false colour, not a UV photo. Researched values that drive visuals but are not printed are listed in `docs/visual-sources.md` for him to approve.
- Wording not straight from his notes: all 13 one-line summaries; three "today" lines inferred from the fixes ("The retina has a blind spot.", "Reading glasses with age.", "Airway and food pipe are not separate.").
- Parked idea: a switch that changes the figure's look between today's human and the perfect one.

## Standing instructions (Tim's words)
- "Just build" (2026-11-29): no interview was run; defaults are marked (assumed) in direction.md.
- The hand-made figure (spheres and tubes) is rejected (2026-11-30: "i really don't like the 3D design of the human… entirely custome by hand won't be enough"): do not go back to hand-built shapes for the body.
- Visuals bar (2026-11-30): "very realistic and detailed", "animations, demonstrations, interactable things" like his polar plotter; "not just wording".

## Traps / rules that bite
- Parent folder's git repo is Estimator_Quiz → run git only from inside `Perfect Human/`.
- Facts and wording come only from Tim's notes (`docs/source-notes.md`). `tests/data.test.mjs` fails on numbers or animals that are not in the notes.
- **Licences:** `human.glb` is BodyParts3D 4.0, CC BY 4.0; `lungs.glb` is BodyParts3D 3.0, **CC BY-SA 2.1 Japan (share-alike)**, so it stays a separate file and must never be merged into `human.glb`. Credit lives in the `?` sheet and `assets/model/LICENSE.txt`; keep both when touching either.
- `tests/ui-flow.mjs` swaps `js/scene.js` for a stub; the real 3D inside the real page is only covered by `tests/scene-ui.mjs` (its own test page) plus a look at screenshots. After changing either side, screenshot the real page (phone-view, WebKit has WebGL headless).
- `js/app.js` waits on the scene's `ready` promise (true = model on screen, false = could not load).
- The page loads `scene.js` and `parts.js` with `?v=<version.json>`; bump `version.json` on every change Tim will look at (now 2026-11-30.1).
- Headless WebKit draws the model at about 17–24 frames a second (Chrome 60); a real iPhone is unmeasured.

## Decisions
- 2026-11-30 · Body = BodyParts3D (Database Center for Life Science, Japan), converted by the node pipeline in `tools/model/`, meshopt-compressed; shading baked in, no live shadows. Chosen over Z-Anatomy for clean per-organ meshes and a clear licence.
- 2026-11-30 · Sections: one change per screen with an Original | Perfect switch, modules lazy-loaded per part; parts without a section keep the text panel so the site is never broken mid-build.
- 2026-11-29 · three.js vendored and pinned (no CDN) because an unpinned CDN once blanked Craft Horse.
- 2026-11-29 · No service worker: avoids stale builds on his phone.
- 2026-11-29 · "talk to you about it" = on-screen text (spoken audio is in the parking lot).

## NOT verified
- A real iPhone: touch turn, two-finger pinch, frame rate and memory with the real model.
- Head parts are small in the phone's whole-body view; a finger will mostly use the list.
- Sideways-phone layout (CSS only, no test or screenshot).
- Weak spots in the model (source detail): arm and leg bones, ears, stomach and food pipe are low-detail; the knee highlight ends in a straight cut across the bone; the liver shows seams.

## Rejected / parked
- ~~Hand-made mannequin from simple shapes (v1, e67c5ba)~~: rejected by Tim 2026-11-30; replaced by the real model.
- (see direction.md Parking lot)

## Map
- `index.html`, `css/style.css`, `js/app.js` · the page
- `js/scene.js` · the 3D body (`dev/scene-test.html` is its own test page); `assets/model/` · the GLB files + licence; `tools/model/` · the conversion pipeline
- `data/parts.js` · all content
- `vendor/` · three.js 0.170.0 + GLTFLoader, meshopt decoder, BufferGeometryUtils, RoomEnvironment
- `js/sections.js` + `css/sections.css` · the section frame; `js/kit.js` · shared drawing/controls kit; `sections/index.js` + `sections/<part>.js` · one lazy-loaded module per part; `assets/sections/` · photos
- Tests (Playwright from `~/.claude/tools/node_modules`): `node tests/sections-ui.mjs` (726 checks: every demo mounts, switches sides to a different picture, resizes, stops; WebKit 393×659 + Chromium 1440×900; `ONLY=demos,stills SHOTS=<folder> node tests/sections-ui.mjs webkit <part>` while building) · `node tests/data.test.mjs` (16 now, includes section strings and the list of still-open parts) · `node tests/ui-flow.mjs` (20 scenarios, WebKit + Chromium, 393×659 and 1440×900, stub scene) · `node tests/scene-ui.mjs` (114 checks per engine, real WebGL; `--mutate` runs seven deliberately broken copies)
- Live: https://timothyhadfield.github.io/perfect-human/ · hosting: GitHub Pages
