# Polish job handoff (branch `ph-polish`)

_Written 2026-12-01 about 02:25 by the builder, stopped for a chat reset. For the next Claude; stands alone. Delete this file when the job is merged._

Worktree: `C:/Users/timha/AppData/Local/Temp/claude/wt/perfect-human-polish`, branch `ph-polish`, made from main `3d574fe` (version 2026-12-01.2, Every cell merged). No push, no merge, `version.json` untouched.

## The job (coordinator's brief, in order, one commit each)
1. **WebGL contexts.** "Too many active WebGL contexts" fires in the all-sections run. Harness or site? In one page session open every section and demo through normal use, close each, count live contexts. If the site keeps contexts after closing, fix it in `js/kit.js`. Must not bring back the blank-after-turn bug (ff08cc6) or the slow-opening bug (540404c). Report the count before and after. Likewise `ears/echo` "still animating with reduce motion": site or harness?
2. **Skin's opening** holds the main thread 3.5 to 5 s in headless WebKit. Measure which work does it (also on the laptop's real GPU, headless) and shorten or split it without changing the look. Report longest blocked stretch before and after.
3. **Weakest Cells frames:** guards' closing view fills about 40% of the phone's height; radiation's two outcomes look nearly alike; longevity's repair crews read white instead of the accent; cancer's lump is cropped at the left on the laptop.
4. **Body polish** from `docs/story-plan.md` and `progress.md`: joins between organs and skin, eyeballs, bones, the "Every cell" bubble, frame rate. Refine only; no new design, no wording changes, no heavier download. Skip spine, knees, pelvis.

Rules: never ask permission; PowerShell and Read/Write/Edit over Bash; nothing in a `.claude` folder; no installs; no sub-agents; one headless browser at a time across all builders (start only when no other test browser runs and committed memory is under 27.5 GB: `(Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory).CommittedBytes/1GB`); nothing visible on Tim's screen; only touched suites (`tests/data.test.mjs`, `tests/sections-ui.mjs` for touched parts, `tests/ui-flow.mjs`); before and after phone and laptop pictures for anything visible, each one looked at; report what is NOT verified and anything changed that Tim did not ask for. If 1 and 2 finish well before 3 and 4, report then so they ship first.

## Done
- Nothing in the site is changed. No file under `js/`, `sections/`, `css/` or `tests/` was edited.
- Added `dev/ctx-probe.mjs` (the measuring script below). Not asked for; delete it if unwanted. Nothing loads it.
- One measurement for job 1 (below). It was stopped before the last section, so it is partial.

## Not done
- Job 1: no conclusion committed, no fix, the reduced-motion case not measured, `ears/echo` not looked at.
- Jobs 2, 3, 4: not started.

## Findings so far

### Contexts: measured
**A. All sections in one page, the test's stills group** (`set ONLY=stills&& node tests/sections-ui.mjs webkit`, no part named; reduced motion on, stub body, each screen reached by changing the address):
- main before Cells (`ed14a90`): `28 failed (of 246 checks)`. With Cells: `32 failed (of 268 checks)`. Same list plus the four Cells screens.
- From `eyes/night` (the 14th screen) on, every screen logs `There are too many active WebGL contexts on this page, the oldest context will be lost.` together with `WebGL: INVALID_OPERATION: loseContext: context already lost`. The test counts any console error as a failure.
- Also `ears/echo: still animating with "reduce motion" on (4 frames in 0.4 s)`, on main too. Not investigated. Not known whether it also fails when ears runs by itself.
- Per-part runs pass (cells 238, skin 236 in WebKit; cells 221 in Chromium, all on the code that is now main).

**B. Normal use, one page, real body** (`node dev/ctx-probe.mjs . webkit real all`, phone size, motion on: pick the part in the list, next arrow through every change, back arrow; 44 of the 48 screens, stopped during Cells):

| after closing | made so far | still held by the page | not lost | collected | body's context | "too many" |
|---|---|---|---|---|---|---|
| page loaded | 1 | 1 | 1 | 0 | live | 0 |
| brain (10) | 10 | 2 | 1 | 8 | live | 0 |
| eyes (9) | 23 | 3 | 1 | 20 | live | 0 |
| senses (8) | 37 | 6 | 1 | 31 | live | 0 |
| ears (2) | 40 | 2 | 1 | 38 | live | 0 |
| throat (2) | 41 | 2 | 1 | 39 | live | 0 |
| lungs (1) | 42 | 2 | 1 | 40 | live | 0 |
| gut (5) | 48 | 3 | 1 | 45 | live | 0 |
| limbs (3) | 51 | 2 | 1 | 49 | live | 0 |
| skin (4) | 57 | 3 | 1 | 54 | live | 0 |

- While a section is open exactly 2 contexts are not lost (the body's and the screen's). After closing, 1 (the body's). So the kit does lose every context when a screen is left: `js/kit.js` lines 639 and 683.
- The page held 2 to 6 context objects at each close; the engine collected the rest by itself. The message never fired and the body's context was never taken.
- Not measured in that run: Cells, the peak held inside a section, and the forced-collection step at the end of the script.

### Contexts: reasoned, NOT measured
- Reading so far: in normal use with motion on the site does not pile contexts up; the pile-up shows in the test's all-sections stills run. Why the two differ is not established. Candidates: reduced motion (nothing draws after the still, so little garbage and no collection), the stub body, address jumps instead of arrows, or the pace.
- My recollection of WebKit's source, not checked: it allows 16 contexts per page, a lost context still counts until its object is garbage collected, and the least recently shown one is taken when the 17th is made. The second message (`context already lost`) fits a victim that the kit had already lost, which would make the message noise in that run. If the victim were ever the resting body's context, the body would come back blank. That was not seen in run B.
- So a visitor with "reduce motion" on who steps through 17 or more screens may hit the same message. Unmeasured, and it is the next thing to measure.

### If a fix turns out to be needed (design notes, nothing built)
- Losing the context is already done; the only way to bound the engine's count is to reuse a canvas and context between screens. Screens use `ctx.three` (with `alpha` true or false), `ctx.shader`, or both at once (`sections/eyes/photo.js`), and `sections/senses/cam.js` makes a small test context of its own once.
- For `ctx.three`, a fresh `THREE.WebGLRenderer({ canvas, context })` on a kept context after `renderer.resetState()` would avoid state leaking from one screen to the next (the kit's `ctx.body` sets tone mapping, and `thrift` in `cam.js` wraps `setPixelRatio`). Untested.
- ff08cc6 guard: `js/sections.js` builds a screen again 350 ms after its canvas changed size in Safari's engine, because a resized WebGL canvas showed on and off. A reused canvas must not undo that: do not put a canvas back for reuse once its size changed during the screen, and reuse one only when the wanted pixel size equals its size. Measure blank frames after a turn (393x659 to 659x393, screenshots over 2 s) before and after.
- 540404c guard: keep `checkShaderErrors = false`, the background shader build (`ready()` in `ctx.three`, `COMPLETION_STATUS_KHR` in `ctx.shader`), `breathe()` between heavy steps and `scene.rest`.

### Skin's opening (measured in the previous job, nothing new)
- Skin's first screen holds the main thread 3.5 to 5.1 s per open in headless WebKit on the busy laptop. In Chromium on the real GPU only the first open stalls, about 6 s; later opens 0.2 to 0.3 s.
- Which work causes it is not measured. Eyes went from 4.5 s to 0.4 s with 540404c, so compare what Skin does at mount that Eyes does not (`sections/skin/color.js` is the first screen).

## Exact next step
1. Finish run B: `node dev/ctx-probe.mjs . webkit real all <out.png>` from the worktree root (about 4 minutes; it prints only at the end if piped through `Select-Object -Last`). Read the Cells line, the "after a collection" line and look at the picture of the body.
2. Add a reduced-motion switch to the probe (`reducedMotion: 'reduce'` in `browser.newContext`) and a way to reach screens by address like the stills group, then run each to find which condition makes contexts pile up. Also `stub` in place of `real`, and `chromium` (the script starts it with `--expose-gc` and calls `gc()` to show whether the page itself still holds old contexts).
3. If only the test's run piles up: say so, and decide with the coordinator whether the stills group should open a fresh page per part. If a reduced-motion visitor piles up too: build the reuse above in `js/kit.js`, with the two guards measured.
4. `ears/echo`: run `set ONLY=stills&& node tests/sections-ui.mjs webkit ears` alone. If it passes alone, the four frames come from the all-sections run (likely the context being taken and the screen rebuilding through `onContextRestored`); if it fails alone, look at the loop in `sections/ears.js` near line 197.
5. Then jobs 2, 3, 4 in order.

## Safe to ship by itself
- Nothing needs shipping. The branch differs from main only by this file and `dev/ctx-probe.mjs`; neither is loaded by the site.

## Suites
- Not run on this branch (no site file changed).
- Seen passing on the code that is main now: `node tests/data.test.mjs` 16 of 16; `node tests/sections-ui.mjs webkit cells` `all ok (238 checks)`; `chromium cells` `all ok (221 checks)`; `webkit skin` `all ok (236 checks)`; `node tests/ui-flow.mjs` `all ok`.
- Seen failing: the all-sections stills run (A above), on main as well.

## NOT verified
- Anything on a real iPhone.
- Whether contexts pile up for a visitor with reduced motion on.
- Whether the body's context can be the one taken.
- The WebKit behavior described under "reasoned".
- `dev/ctx-probe.mjs` to its last line: it ran correctly for 44 screens and was then stopped; its collection step and screenshot never ran. Its Chromium and stub modes have never run.

## Tools outside the repo (the session scratchpad; may be gone)
- `run.ps1`: waits until no `WebKitWebProcess`, `Playwright` or `headless` process runs and memory is under 27.5 GB, then runs one command from the worktree. Rewrite it if missing; that rule is all it does.
- Pictures for this job go in `<scratchpad>/section-shots/polish/`. None taken yet.
