# Sections: the contract for building a body part's visuals

For Claude, not Tim. This file is enough to build one part's section without having seen the chat
that made it. Read it top to bottom once, then read `sections/lungs.js` (one change, 2D) and
`sections/eyes.js` (nine changes, every kind of visual). Sources and hidden values: [visual-sources.md](visual-sources.md).

Tim, 2026-11-30: "could you make very realistic and detailed visuals showing the changes this perfect human has rather than the original human (which also has visuals). Think about my polar plotter and the artifact's I had you make which showed animations, demonstrations, interactable things, etc. Every single change and whatnot should have clear visuals showing everything, not just wording. Bringing the user to different sections of the cite or something could help organize all this. Maybe clicking on the specific organ would enter you into that section and a simple back arrow brings you back."

He has already rejected a hand-made 3D body as not good enough. **A plain flat diagram with labels will not satisfy him.**

**Status 2026-11-30:** the frame, the kit, the tests, Eyes (9 screens) and Lungs (1 screen) are built. Eleven parts are open (table at the end).

## 1. What the visitor gets

- **Entering.** Picking a part (a tap on the 3D body or a name in the list) that has a section: the camera eases to the organ (about half a second), then the section comes in over the body with a short zoom-fade. The address becomes `#/eyes`.
- **Leaving.** One back arrow, top left, 44 px. It returns to the body with nothing picked. The browser's Back does the same, so does Escape. A link such as `#/eyes/night` opens that change directly; a reload stays in the section.
- **Parts without a section** keep the text panel. Nothing has to be done for that: a part whose line in `sections/index.js` is `null`, or whose file fails to load, falls back by itself.
- **One change per screen.** No page scroll at 393 x 659 (iPhone with Safari's bars) or on a laptop. Nothing moves or resizes when something is tapped.
- **Moving between changes** adds no history entry (Back always leaves the section in one step). The chosen side (Original or Perfect) is kept from change to change.

### The screen, phone (under 900 px wide)

Rows from the top, all fixed height except the visual:

| Row | Height | Holds |
|---|---|---|
| top | header height | back arrow, part name, "?" (only when the demo has `help`) |
| title | 44 px | the change: Tim's line from `data/parts.js` ("Trade-off" tag above it for a trade-off) |
| visual | all the rest (at least half the screen) | the demo's stage |
| switch | 48 px | Original / Perfect |
| controls | 56 px | the demo's own controls (one slider, or one stepper) |
| caption | 52 px | one of Tim's lines, and "Borrowed from" with the animals |
| nav | 44 px | previous, dots (one per change; a diamond for a trade-off), next |

### The screen, laptop (900 px and wider)

A column at the left lists the part's changes (trade-offs under their own heading). The visual fills the rest. When the stage is wide (`w >= 760` and `w / h >= 1.5`) **both sides are shown at once**, Original at the left and Perfect at the right, each half headed with its name, and the switch is hidden. Under the visual, in one row: previous/next, the controls, the caption.

A demo that sets `split: false` is never shown side by side (it keeps the switch); a demo with `sides: false` has no Original/Perfect at all (a trade-off that compares something else).

## 2. Files and who owns them

| File | Owner | What it is |
|---|---|---|
| `js/sections.js` | frame | The screen around a demo: routing, back arrow, title, switch, captions, dots, list, loading, fallback. **Section builders do not edit it.** |
| `js/kit.js` | frame | Everything a demo may use to draw, animate and take input. **Do not edit; ask for an addition in your report.** |
| `css/sections.css` | frame | The screen's layout and the kit's controls. Do not edit. |
| `sections/index.js` | shared | The list: part id to file name, or `null`. **Change only your own line.** The `//` lines between entries keep two builders' edits from colliding in a merge; leave them. |
| `sections/<part>.js` | you | Your part's demos. Loaded only when the part is first opened. |
| `sections/<part>/*.js` | you | Optional helper modules of your part (imported by your file with a relative path). |
| `assets/sections/<part>/*` | you | Optional photos: public domain or CC0 only, 150 KB or less each. |
| `docs/visual-sources.md` | shared | Add one block for your part (photos, science, values used but not shown). Touch no other block. |
| `tests/data.test.mjs` | shared | Move your part's id from `OPEN` to `BUILT` (two lines near line 87). Nothing else. |
| `docs/sections-plan.md` | shared | Set your rows in the table of section 9 to "built". |
| `tests/sections-ui.mjs`, `tests/ui-flow.mjs` | frame | No edits needed: the first reads the list, the second stubs it. |

Not yours: `js/scene.js`, `js/app.js`, `data/parts.js`, `index.html`, `vendor/`, the handoff files. If a line of `data/parts.js` blocks you, say so in your report; do not edit it.

When your part is done, bump `version.json` and the `?v=` stamps in `index.html` (same value in both; the manager may do this once for a wave).

## 3. The shape of a section file

`sections/<part>.js` exports `demos`: an array, one entry per screen, in the order they are shown. **Changes first, in the order of the part's `perfect` list, then trade-offs.** The file must import in Node (the tests load it there): no `document`, `window` or `import 'three'` at the top level, only inside `mount`.

| Key | Needed | Meaning |
|---|---|---|
| `id` | yes | Lower case, letters, digits and `-`. It is in the link (`#/part/id`), so never rename it later. |
| `title` | yes | A line of the part's `perfect` list (a change) or `tradeoffs` list (a trade-off screen), **word for word**. |
| `mount` | yes | `mount(ctx)`; may be `async`. Builds the visual. See below. |
| `caption` | no | A line of the same part, word for word: a string (both sides), or `{ original, perfect }` (either may be left out). |
| `borrowed` | no | Animal names from the part's `borrowed` list, word for word. Shown as "Borrowed from". |
| `labels` | if any text | **Every other piece of text the demo puts on screen** (control labels, slider ends, legend entries, tags, text drawn on the canvas). 1 to 3 words each. |
| `help` | no | How to use the visual, shown behind the "?". Every sentence under 15 words. |
| `split` | no | `false`: never side by side. |
| `sides` | no | `false`: no Original/Perfect switch. |

`mount(ctx)` may return nothing, or `{ setSide(side), resize(w, h), destroy() }` (each optional) when it must be told about a change of sides or do clean-up the kit cannot do. Returning `null` from an async mount is fine (the visitor already left, or WebGL is missing).

### A whole, working example

This file was run through `tests/sections-ui.mjs` in both browsers (130 checks, all ok) and through `tests/data.test.mjs` on 2026-11-30, in a copy of the site, so it is correct code. **It is also the "don't" example: it passes every test and would still be rejected**, because it is a flat diagram (section 6).

```js
const AIR = '#78e8ff', FOOD = '#e8b25c';

export const demos = [{
  id: 'airway',                                                       // goes in the link: #/throat/airway
  title: 'Airway separate from the food pipe, as in whales.',         // a `perfect` line, word for word
  caption: { original: 'Airway and food pipe are not separate.' },    // any line of this part, word for word
  borrowed: ['Whales'],                                               // animals from this part's list
  labels: ['Speed', 'Slow', 'Fast', 'Air', 'Food'],                   // every other word on screen, 1-3 words each
  help: 'Drag the slider to change the speed.',                       // behind the "?"; sentences under 15 words
  mount: airway,
}, {
  id: 'nerve',
  title: 'Recurrent laryngeal nerve rerouted.',
  split: false,                                                       // one 3D view: never side by side
  mount: nerve,
}];

// A 2D demo. The frame calls mount(ctx) once; everything made through ctx is cleaned up by the frame.
function airway(ctx) {
  const { lerp, track, TAU } = ctx.kit;
  let speed = 0.5, phase = 0, last = -1;
  ctx.slider({ label: 'Speed', ends: ['Slow', 'Fast'], value: speed, onInput: (v) => { speed = v; } });
  ctx.legend([{ color: AIR, label: 'Air' }, { color: FOOD, label: 'Food' }]);

  // draw() is called once per visible side: once on a phone, twice (Original, Perfect) on a wide stage.
  ctx.canvas2d((g, v, t, dt) => {
    if (t !== last) { last = t; phase += dt * lerp(0.15, 0.7, speed); }   // advance time once per frame, not once per side
    const X = (k) => v.w * k, Y = (k) => v.h * k;
    const mid = v.perfect ? [0.4, 0.6] : [0.5, 0.5];                      // Original: the two pipes share a stretch
    const pipes = [
      { color: AIR, pts: [[X(0.4), Y(0.1)], [X(mid[0]), Y(0.4)], [X(mid[0]), Y(0.6)], [X(0.4), Y(0.9)]] },
      { color: FOOD, pts: [[X(0.6), Y(0.1)], [X(mid[1]), Y(0.4)], [X(mid[1]), Y(0.6)], [X(0.6), Y(0.9)]] },
    ];
    for (const p of pipes) {
      g.strokeStyle = p.color; g.globalAlpha = 0.35; g.lineWidth = 14; g.lineJoin = 'round';
      g.beginPath(); p.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
      g.globalAlpha = 1; g.fillStyle = p.color;
      const tr = track(p.pts);
      for (let i = 0; i < 6; i++) { const [x, y] = tr.at(((phase + i / 6) % 1) * tr.len); g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); }
    }
  });
}

// A 3D demo. It returns a handle so the frame can tell it when the visitor flips the switch.
async function nerve(ctx) {
  const s3 = await ctx.three({ fov: 35 });
  if (!s3) return null;                                                   // no WebGL, or the visitor already left
  const { THREE, scene, camera } = s3;
  camera.position.set(0, 0, 6);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x223344, 2.2));
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a94a0, roughness: 0.5 });
  const loopOfNerve = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.12, 16, 64), mat);
  scene.add(loopOfNerve);
  const paint = () => {
    mat.color.set(ctx.side === 'perfect' ? ctx.accent : '#8a94a0');
    loopOfNerve.scale.y = ctx.side === 'perfect' ? 0.4 : 1.6;             // the long detour, or the short way
  };
  paint();
  ctx.loop((t) => { loopOfNerve.rotation.y = t * 0.6; s3.render(); });
  return { setSide: paint };                                              // optional: also resize(w, h) and destroy()
}
```

## 4. The kit: what `ctx` gives a demo

**The one hard rule: a demo makes its canvases, loops, listeners, WebGL and controls only through `ctx`.** Never `requestAnimationFrame`, `setInterval`, `addEventListener`, `getContext('webgl')` or `new ResizeObserver` directly. The frame then stops everything when the visitor leaves, pauses it when the tab is hidden, and the tests count what is left (it must be zero). The test also wraps the browser's own functions, so a leak outside the kit is caught too.

### State (read only)

| | |
|---|---|
| `ctx.stage`, `ctx.controls` | The two elements a demo may fill (prefer the helpers below over adding elements yourself). |
| `ctx.w`, `ctx.h` | Stage size in CSS px, kept current. |
| `ctx.side` | `'original'` or `'perfect'`. |
| `ctx.mix` | 0 to 1, eased over 0.38 s when the switch is flipped: draw from it for a smooth change. |
| `ctx.split` | `true` when both sides are shown at once. |
| `ctx.reducedMotion` | The visitor asked for less motion: loops draw a still picture; do not add motion of your own. |
| `ctx.accent` | The site's accent colour (`#56c7b0`). The Perfect side's colour. |
| `ctx.part` | The part id. |
| `ctx.dead` | `true` once the visitor left. Check it after every `await`. |
| `ctx.kit` | Pure helpers: `TAU, clamp, lerp, smooth, ease.{inOut,out,in}, rng(seed), track(points).at(s), spline(points, closed)` (a Path2D), `splinePoints(points, closed, per), inPolygon(x, y, poly), tokens()` (the site's colours), `rgba(hex, a), font(px, weight), GLSL`. |

### Drawing

| Call | Use |
|---|---|
| `ctx.canvas2d(draw, { still, maxDpr })` | The usual 2D demo. `draw(g, view, t, dt)` with `view = { w, h, perfect, side, i, dpr }`; it draws in its own box `(0,0)-(view.w, view.h)` in CSS px. Side by side, cross-fade and sharpness are handled for you. `{ still: true }` for a picture that only changes when the visitor does something. |
| `ctx.layer(key, stamp, w, h, dpr, paint)` | Paint that never changes (anatomy, a background): painted once into its own bitmap, then `g.drawImage(el, x, y, el.width / dpr, el.height / dpr)` each frame. Repainted when `stamp` changes (use the size). **Use it: gradients repainted 60 times a second were the main cause of slow frames.** |
| `ctx.shader({ frag, uniforms })` | One fragment shader over the stage (photo simulations, fluids, fields). Returns `{ ok, set(name, value), texture(name, img), draw(t) }`; drive it with `ctx.loop((t) => sh.draw(t))`. The prelude gives `uRes, uTime, uMix, uSplit`, `kSide()` (0 Original, 1 Perfect, already handling side by side and the cross-fade), `kUv()`, `kView()`, `kCover(uv, imgSize, focus)`, `kHash, kNoise, kFbm, kLuma`. See `sections/eyes/photo.js`. |
| `ctx.three({ fov })` | `await` it: `{ THREE, renderer, scene, camera, el, render }` or `null`. The vendored three.js, loaded only then. Geometry, materials and textures in the scene are freed for you. A 3D demo is one view, so set `split: false` unless you render both halves yourself. |
| `ctx.image('part/file.jpg')` | `await` it: a decoded `<img>` from `assets/sections/`, or `null`. The path must appear in your code exactly like that, in single quotes (the test looks for it). |
| `ctx.canvas()` | A bare 2D canvas that fills the stage, for an overlay on top of a shader. |
| `ctx.loop(fn, { still })` | `fn(t, dt)` every frame (seconds). Returns `{ stop, invalidate }`. `ctx.invalidate()` redraws still loops. |

At most **two WebGL contexts per demo** (the body's own scene holds one more; iPhones give a page only a few).

### Stories (since 2026-11-30: every screen; the standard is [story-plan.md](story-plan.md))

| Call | Use |
|---|---|
| `ctx.story([{ label, s, turn }], { hold, still, veil })` | One clock for both sides, with its play button and beats in the control row. **Call it before `ctx.canvas2d` / `ctx.loop`.** Fields: `t, beat, k, seed, playing, total, starts`; `at(i, easing)`, `span(a, b, easing)`, `seek(i)`, `go(seconds)`, `play()`, `pause()`, `hold(seconds)`. 3 or 4 beats, 8 to 16 s. Beat names go in `labels`; they must fit their segment on a phone (about 8 letters with 4 beats). `still`: where it rests with reduced motion (pick a moment after the turning point). The loop's seam is a short dip to dark, done for you (`veil: false` if the end meets the start). The clock waits until the demo is ready. `mount` may stay `async`: call `ctx.story` first, then load. |
| `ctx.action({ label, onPress })` | The one experiment button. Returns `{ el, set(label), enabled(on) }`. |
| `ctx.cam2d([{ at, x, y, zoom }])` | `apply(g, view, t)` moves the 2D drawing (inside your own `g.save()`/`g.restore()`); `(x, y)` is the point to centre as a share of the view; `at(t)`, `point(view, t, px, py)`. It glides through keys; two equal keys hold still. |
| `ctx.cam3(camera, [{ at, pos, look, fov }], { turn, yaw, pitch, low, high })` | `apply(t, aspect)`. Frame keys for a square view; a narrower one widens the lens. Left drag or one finger turns the view, right drag (middle, Shift, Ctrl) or two fingers move it, wheel or pinch zooms towards the pointer. It turns all the way round and to 85° up and down, and stays where it is left; a double click or tap, Replay or a new story resets it. Check every new view from 8 sides, above and below; where it falls apart, give that camera its own limit in radians (`yaw` each side or `[from, to]`, `pitch` up and down from the story, `low` / `high` the steepest ever). All cameras of a screen share one set of hands (do not add your own orbit; `turn: false` to switch off). |
| `await ctx.body(s3, { show, ghost, lights })` | The real anatomical model (`human.glb`, `lungs.glb`), lit like the body page; `null` if it cannot load. Each list is names (`'eyes'` or `'eyes.iris'`; `skin`, `skull`, `ribs`, `girdle`, `organs` too) or `{ name: { color, rough, coat, opacity, gain, base, power, floor, keep(x,y,z), move(p) } }`. Returns `{ group, mesh, box(name), data }`. Metres, y up, feet at 0, z to the front, +x the body's left. |
| `s3.sides((i, aspect) => ...)` | Renders the 3D stage once per visible side (side by side on a wide stage, a wipe while the switch is flipped), so a 3D demo needs no `split: false`. Set the scene and camera up for side `i` inside. |

With a slider or stepper next to a story, a phone shows only the play button and one thin line; a laptop shows everything. Tests: the `stories` group, and `SHOTS` writes a film strip per screen; `DEMO=<id>` runs one screen.
Draw from `st.t` only (seed random things once): with reduced motion, and in the film strip, `dt` is 0.

### Controls and input

| Call | Use |
|---|---|
| `ctx.slider({ label, min, max, step, value, ends: ['Slow', 'Fast'], ticks: [{ at, label }], onInput })` | Returns `{ set(v), value }`. |
| `ctx.stepper({ label, options: ['A', 'B'], value, onChange })` | Two to three choices (`onChange(index)`). |
| `ctx.toggle({ label, value, onChange })` | On/off. |
| `ctx.legend([{ color, label }], { at })` | A colour key on the stage. Returns `{ set(items) }`. |
| `ctx.tag(text, { at })` | A small tag on the stage, such as "Slow motion". Returns `{ set(text) }`. |
| `ctx.drag(el, { start, move, end })` | Pointer drag; handlers get `{ x, y, w, h }` in CSS px of the element. `start` returning `false` ignores the touch. Drags follow the finger. |
| `ctx.on(target, type, fn, opts)` | Any other listener. Returns a function that removes it. |

The control area is **one row, 56 px high**: one slider, or one stepper, or a stepper and a toggle. More than that does not fit a phone; make the visual itself draggable instead (most Eyes demos do both: a slider and a drag on the picture that moves the same value). Every control is at least 44 px to tap; the kit's controls already are.

## 5. Rules (the tests enforce most of them)

1. **Words and numbers come only from Tim's notes.** Titles and captions are lines of `data/parts.js`, word for word. Any other text is a label of 1 to 3 words. **No number may be on screen unless it is in `docs/source-notes.md`.** The test reads your code: any quoted string that starts with a capital letter, a digit or `~` and contains a small letter counts as text on screen and must be declared in `labels` (so keep internal names lower case, and put shader code in backticks).
2. **Every `perfect` line gets exactly one screen. Every trade-off line and every "today" line must be on a screen**, as a title or a caption. A trade-off that can be shown gets its own screen with its own visual; one that cannot is the caption of the change it belongs to. Every animal in the part's `borrowed` list is named on a screen.
3. **Values the notes do not give** (a blur radius, a rate, a field of view) may drive the picture but are never printed, and each is listed under "Values used but not shown" in `docs/visual-sources.md`.
4. **Mechanisms are drawn as real science has them**, with the source per demo in `docs/visual-sources.md` and what was simplified said plainly. No ability or claim the notes do not name.
5. **Spine, Knees, Pelvis: nobody invents the redesign.** The notes say only "Redesigned spine / knees / pelvis" (and, for the pelvis, "A conflict between birth and upright walking."). No builder draws what a redesigned spine, knee or pelvis looks like. These three stay on the text panel until Tim says what the redesign is. Showing only today's problem is allowed if Tim asks for it.
6. **They/them for people. American spelling. No emoji.**
7. **Photos:** public domain or CC0 only, 150 KB or less, saved in `assets/sections/<part>/`, each recorded in `docs/visual-sources.md` with its full path, source link, author and licence. Otherwise generate the picture in code. When fetching, send nothing about Tim or this project.
8. **Everything is lazy.** Nothing of a section loads before its part is opened; three.js only inside `ctx.three`; photos only inside `mount`.
9. **Original and Perfect must look clearly different at the start**, before the visitor touches anything (the test compares the two pictures), and each side must be more than an empty stage.
10. **Reduced motion:** the picture must still explain the change as a still. Pick the still moment with `{ stillAt: seconds }` if the default frame is a bad one.
11. **No attribute `data-part` on anything inside a section** (`js/app.js` treats a click inside `[data-part]` as a pick of that part; this bug cost an afternoon).
12. **Look and feel:** the site's dark theme and its accent; Original in neutral greys, Perfect in the accent where a colour distinguishes them; text on the stage at least 11 px; no scrolling; nothing that moves when tapped; how-to text only behind the "?".
13. **Memory on Tim's laptop is tight.** Before any headless browser run: `(Get-CimInstance Win32_PerfFormattedData_PerfOS_Memory).CommittedBytes/1GB` in PowerShell, and wait if it is above 26. One browser at a time, closed straight after. Never a visible window.

## 6. The quality bar

Tim's reference points are his polar plotter and the animated, interactive artifacts: **something moves, something can be grabbed, and the difference between Original and Perfect is seen in the picture, not read.** Ask of every screen: with all the text covered, would a visitor still know what changed?

**Do** (regenerate these any time with `SHOTS=<folder> node tests/sections-ui.mjs`; the copies reviewed on 2026-11-30 are in `C:\Users\timha\AppData\Local\Temp\claude\ce985f5ce351c512\41dc1ed3-efee-4f58-b5fe-5e330deddd16\scratchpad\section-shots\`, which a reboot may clear):

| Screenshot | Why it is the bar |
|---|---|
| `lungs-one-way-phone-o.png`, `-p.png`, `lungs-one-way-laptop-split.png` | Real anatomy (airway tree, air sacs, ribs), hundreds of air particles coloured fresh or used, and a slider that changes the breathing. The mechanism is watched, not labelled. |
| `eyes-acuity-phone-o.png`, `-p.png` | A real photo seen through each eye's receptor mosaic; zoom in and the mosaic itself shows. The visitor sees with the eye. |
| `eyes-night-laptop-split.png` | Same scene, same light: dim grey grain next to bright colour. No label needed. |
| `eyes-blind-spot-phone-o.png` | A direct experience (the dot vanishes) tied to the anatomy that causes it (the nerve leaving the eye), both live. |
| `eyes-options-laptop-split.png` | A map that answers the trade-off in the caption: the wider field visibly eats the area both eyes share. |
| `eyes-mantis-phone-o.png` | A trade-off made playable: drag two colours together until one eye calls them the same. |

**Don't:**

| Fault | Seen in |
|---|---|
| A flat diagram: two coloured lines with dots, or a spinning primitive. Passes every test, shows nothing real. | the example of section 3: `...\scratchpad\sec-example-shots\throat-airway-laptop-split.png`, `throat-nerve-phone-p.png` |
| One side nearly black or empty, so there is nothing to compare. | first drafts of night and blind-spot: `...\scratchpad\sheet-eyes-phone-1.png` |
| Legend or tag lying on top of the drawing; labels too small on the laptop; both sides looking the same until a control is moved. | `...\scratchpad\sheet-eyes-desk-1.png` |
| A picture that explains itself only through its caption. | - |
| Numbers on the stage that are not in the notes; an axis with units. | - |
| A static picture redrawn 60 times a second (battery, heat). Use `{ still: true }` or a layer. | - |

**Look at your own screenshots**, every demo, both sides, phone and laptop, and redo the weak ones. A passing test says the screen works; it does not say the visual is good.

Good sources of realism, in the order that worked: a real public-domain photo run through a shader that simulates the organ (Eyes); real anatomy drawn from splines with a particle simulation on top (Lungs); three.js for anything that has to be turned around.

## 7. Tests

All headless. Playwright is already in `~/.claude/tools`; install nothing.

| Command | Checks |
|---|---|
| `node tests/data.test.mjs` | Words and structure: 16 tests. Your part is checked once its id is in `BUILT`. |
| `node tests/sections-ui.mjs [webkit\|chromium] [part]` | Every built section in WebKit at 393 x 659 and Chromium at 1440 x 900. About 40 checks per demo and browser. |
| `node tests/ui-flow.mjs [webkit\|chromium]` | The body page and one section round trip (it stubs the list, so it does not change as parts are built). |
| `node tests/scene-ui.mjs` | The real 3D body. Slow; run it once before the final commit. |

While building: `ONLY=demos,stills node tests/sections-ui.mjs webkit <part>` (fast), and add `SHOTS=<folder>` to get the screenshots to look at. Before committing: all four, both browsers.

What `sections-ui` asks of every demo: it mounts and paints; the page does not scroll; the stage is at least half the screen and bigger than every other row; no control sticks out of the control row or is under 44 px; title, caption and "Borrowed from" are not cut off; flipping the switch moves nothing and adds no loop; a hidden tab draws nothing; after a resize and back everything still fits; with reduced motion nothing animates and Original and Perfect differ in at least 1% of the pixels; after leaving, no loop, WebGL context, timer or listener is left. No console error at any point.

**A new check must be seen failing first.** For a section that means: before moving your id to `BUILT`, run `node tests/data.test.mjs` with only the manifest line changed and see the "built/open" test fail; and break one thing on purpose in a copy (`SITE_ROOT=<copy>` for the browser tests, `SECTIONS_DIR=<copy>/sections` for the data test) to see that the checks really look at your demo.

## 8. Working next to other builders

- Work in your own worktree and branch. Your whole diff is: `sections/<part>.js` (+ `sections/<part>/`, `assets/sections/<part>/`), **one line** of `sections/index.js`, **your id moved** in `tests/data.test.mjs`, **one block** added at the end of `docs/visual-sources.md`, **your rows** in the table below.
- Merges of two builders' branches then conflict only in `tests/data.test.mjs` (the `BUILT`/`OPEN` lines) and possibly the end of `visual-sources.md`: keep both.
- A part appears as a section the moment its manifest line names a file. Set it last, when the part is finished: every `perfect` line needs a screen for the data test to pass.
- If the kit lacks something (a control, a helper), do not patch `js/kit.js` in a parallel wave: write it inside your part's folder and name it in your report, so it can be moved into the kit once.

Known gaps in the frame and kit, not blockers: the control row takes one main control; there is no helper for a link from one section to another (Extra senses' last line names Ears and Skin); shader demos redraw every frame even when the picture is static unless given `{ still: true }`; `ctx.three` is tested by the example above but used by no built section yet.

## 9. Every part, every change

Status: **built** or **open**. The idea column is a starting point, not an order; the rules of section 5 are. "Caption" means a line that is shown as a caption rather than given its own screen.

### Eyes (built, `sections/eyes.js`)

Rebuilt as stories on 2026-11-30 (scripts in [story-plan.md](story-plan.md)); Lungs too. The Visual column describes the first versions.

| Line | Kind | Visual | Status |
|---|---|---|---|
| Octopus-style retina with no blind spot. | change | A dot crossing the field vanishes at the blind spot; the eye from above shows the nerve leaving through the retina, or from behind it. Draggable dot. | built (`blind-spot`) |
| Raptor-density fovea and double foveas: ~2–3x human acuity. | change | A landscape photo sampled once per receptor; zoom to see the mosaic. | built (`acuity`) |
| Flicker detection >100 Hz, like flies and birds. | change | A lamp in a room in slow motion with "Light" and "Seen" traces; speed slider. | built (`flicker`) |
| Flexible lens: no reading glasses with age. | change | Eye in side view focusing on a page; drag the page, slide the age; what is seen blurs or stays sharp. | built (`lens`) |
| A fourth (UV) cone with oil droplets, plus polarization vision. | change | A flower with its UV pattern in false colour; glare on water removed. | built (`uv`) |
| Night vision: tapetum lucidum, rod-heavy retina, color at night. | change | A woodland at night as each eye sees it; light slider. | built (`night`) |
| Underwater focus. | change | A reef with a waterline to drag down: blurred below it, or sharp. | built (`underwater`) |
| Options: a ~340° field, independent eyes, or split air/water eyes. | change | Field-of-view map from above for each option; a split eye at the waterline. | built (`options`) |
| The mantis shrimp has ~12 receptor types but is worse at telling similar colors apart. | trade-off | Two colours on a rainbow dragged together; each eye says "Same" or "Different". | built (`mantis`) |
| So brain processing matters more than receptor count. | trade-off | Caption of `mantis`. | built |
| A ~340° field or independent eyes cost depth perception. | trade-off | Caption of `options` (the map shows the shared area shrinking). | built |
| Bottleneck: brain processing. ~1/3 of cortex already does vision. | trade-off | Caption of `acuity`. | built |
| The brain adapts well: mice given a human color receptor gene learned new colors. | trade-off | Caption of `uv`. | built |

### Lungs (built, `sections/lungs.js`)

| Line | Kind | Visual | Status |
|---|---|---|---|
| One-way bird lungs. | change | A chest breathing: air in and out the same way with used air left behind, or one-way through a rigid lung driven by air sacs. Particles coloured fresh/used; breathing slider. | built (`one-way`) |
| Oxygen and blood delivery must scale too. | trade-off | Caption of `one-way`. | built |

### Brain (built 2026-11-30: `sections/brain.js`, `sections/brain/*.js`; every screen is a story)

"Today" lines as captions: "~1,350 cc, with 86 billion neurons." (`skull`) · "Neanderthals had ~1,500 cc." (`grow`) · "~1/3 of the cortex already does vision." (`organs`) · "Neurons fail around 40°C." (`cooling`). Animals: Parrots and crows (`density`), Shrimp (`myelin`), Octopus (`organs`), Dolphins and whales (`skull`), Gazelle (`cooling`). The head, skull and brain are the real model in 3D (`sections/brain/model.js`).

| Line | Kind | Visual idea | Status |
|---|---|---|---|
| Slightly larger skull, while still looking human. | change | `skull`: the real head turns, its skin goes to glass, the skull opens on the brain (deeper folds on the Perfect side), then the head closes again with the other body's outline laid over it. | built |
| Crow-density neurons: ~2x our 86 billion in the same space. | change | `density`: the camera flies from the real brain into one cube of cortex; a plane sweeps it and counts the cells (twice the dots on the Perfect side); then they fire. | built |
| Shrimp-style myelin: fast signals through thin fibers. | change | `myelin`: the same thin fiber inside the real arm, from the shoulder to the palm; into the fiber to see how it is built (layers and gaps, or one sleeve with windows round a thin axon in gel), then a flame under the hand sends one signal on the same clock, the camera rides beside it, and the arm pulls away when it arrives. "Fire" sends it again. | built |
| Processing in the sense organs. | change | `organs`: a sight, a sound and a smell reach the real head; raw streams flood the nerves and the cortex, or nerve cells at each organ sort them and a few pulses go up. | built |
| A brain cooling system. | change | `cooling`: a hard run heats the blood, drawn as vessels with the flow inside; the camera goes under the brain where the Perfect artery fans into a net of fine arteries lying on the cold vein from the nose; back out, the Original brain passes 40°C and its cells stop. | built |
| Roughly 2–3x processing power. | change | `power`: the same jigsaw in front of both brains; activity runs over the real cortex for every piece; the Perfect one finishes while the Original is still at it. | built |
| Adding major senses means ~30–50% more cortex: about 1,800–2,000 cc. | trade-off | `grow`: today's senses light their areas, each new sense lights one more and the cortex swells against the skull until the skull gives; the old outline stays. `sides: false`. | built |
| Wiring grows faster than neurons, so big brains get slower and less connected. | trade-off | `wiring`: a message crosses a small network; neurons are added (wiring bar outruns the neuron bar, the two-step neighbourhood shrinks); the same message now arrives late. `sides: false`. | built |
| Hard limit: ion channel noise below ~0.1 µm fiber diameter. | trade-off | `noise`: a fiber as a cut-open tube with its channels thins through the story, the camera going in, until one channel opening by chance starts a spike nobody sent; it shows on the "Arrives" trace only. `sides: false`. | built |
| Hard limit: heat density. A compact brain needs dedicated cooling. | trade-off | `heat`: the real brain with twice the cells firing heats past 40°C and its cells go quiet, until cool blood runs over it. `sides: false`. | built |
| Hard limit: head size at birth (wider pelvis, or babies born less developed). | trade-off | Caption of `skull` on the Perfect side (do not draw a redesigned pelvis: rule 5). | built |

### Extra senses (built, id `senses`)

Animals: Pit viper, Birds, Sharks and platypus, Seals, Desert ant, Cat.

| Line | Kind | Visual idea | Status |
|---|---|---|---|
| Infrared through the TRPA1 channel. | change | Story: a mouse runs across a moonlit clearing, the moon clouds over, the real arm reaches for it: to where it was last seen, or to its heat picture. | built (`infrared`) |
| Magnetoreception. | change | Story: a first-person walk toward a lit hut due north; fog closes in; the walker drifts into a curve, or feels the planet's field, holds the line and arrives at the hut. | built (`magnetic`) |
| Electroreception. | change | Story: the real arm sweeps over a sea floor from above; it passes over the buried flatfish, or feels its field, stops and flushes it out. | built (`electric`) |
| Whiskers that track wakes. | change | Story in 3D with the real body swimming, the camera following: a fish passes and is lost in the murk; the swimmer guesses, or follows the swirls it left to the fish. | built (`whiskers`) |
| Desert ant navigation. | change | Story in 3D with the real body walking on dunes, the camera low behind: a long wandering walk out from a tent; at the turn, off the wrong way, or one straight line home. | built (`ant`) |
| Cat righting reflex. | change | Story in 3D with the real skeleton and skin: one slip in slow motion; lands on the back, or turns the shoulders, then the hips, and lands on hands and feet. | built (`righting`) |
| Also echolocation (Ears) and flow sensing (Skin). | change | Story in 3D with the real body swimming in dark water: each click's shell lights the rocks as it reaches them, then a passing fish is felt along the flank. Its own screen (decided; the Ears and Skin parts are built by others). | built (`also`) |
| Bottleneck: brain processing. | trade-off | Caption of the cortex screen. | built (`cortex`, caption) |
| Adding major senses means ~30–50% more cortex. | trade-off | Story on the real brain in its real skull: regions light up one by one, the cortex swells with each, until the skull has no room and glows with the strain. `sides: false`. | built (`cortex`) |
| The brain adapts well to new inputs. | trade-off | Caption of the infrared screen (the notes name no mechanism to draw). | built (`infrared`, caption) |

### Ears (built, `sections/ears.js`)

"Today" line: "Blind humans already echolocate by clicking." Animals: Bats and dolphins, Elephant.

| Line | Kind | Visual idea | Status |
|---|---|---|---|
| Echolocation, like bats and dolphins. | change | Story, seen through the listener's own head in a dark courtyard: a click, the echoes paint the place in as they return, a walk, a wire fence across the way. The Original hears only coarse shapes and walks into it; the Perfect hears the wires and stops short. One experiment: tap to click. | built (`echo`) |
| Elephant-ear radiators for heat. | change | Story, the real head and shoulders as a heat camera sees them, running: heat climbs, the big ears flush with hot blood and send it back cooled, the camera moves in on an ear; the Original goes white-hot and slows. | built (`radiator`) |
| Bottleneck: brain processing. | trade-off | Caption of the echolocation screen (Perfect side); the two ear traces under the picture show how little the brain is given to work from. | built (caption of `echo`) |
| Why radiators: the real limits are heat and throughput. | trade-off | Caption of the radiator screen, which shows exactly that limit. | built (caption of `radiator`) |

### Throat (built, `sections/throat.js`, `sections/throat/model.js`)

"Today" line: "Airway and food pipe are not separate." Animal: Whales.

| Line | Kind | Visual idea | Status |
|---|---|---|---|
| Airway separate from the food pipe, as in whales. | change | Story, a lit side cut of head and neck: a breath, a mouthful, the camera moves into the crossing, a hurried mouthful sends a crumb down the windpipe and the cough throws it out; on the Perfect side the food passes its own tube and the air never stops. | built (`airway`) |
| Recurrent laryngeal nerve rerouted. | change | Story, neck and chest in 3D on the real model: one command to speak leaves the brain stem, the camera follows it down under the great artery and back up; the Perfect's short branch arrives first, the voice box moves and sound leaves the mouth. Drag turns the view. | built (`nerve`) |

### Gut (built, `sections/gut.js`)

"Today" lines: "The gut caps sustained intake at about 2.5x resting metabolism (ultra-endurance studies)." · "Vitamin C synthesis is broken (GULO gene)." No animals.

| Line | Kind | Visual idea | Status |
|---|---|---|---|
| Bigger and more efficient gut. | change | Story, the real body as a glass tank with its real stomach and intestines inside: a day of hard work, meal after meal, the camera moves in on the gut; the Original takes in less than it spends and its stores drain, the larger gut keeps pace. | built (`bigger`) |
| Fat as dense fuel. | change | Story, the real body climbing stairs with the same energy stored two ways: bulky and heavy as carbohydrate, small and light as fat; the heavy one slows and the light one reaches the top. | built (`fat`) |
| Vitamin C synthesis restored. | change | Story, a production line of enzymes inside a liver cell: the camera follows a piece to the last machine (GULO), missing so pieces drift off and the collagen rope frays, or working so vitamin C reaches the rope and ties it. | built (`vitamin-c`) |
| Food isn't the limit: the real limits are heat and throughput. | trade-off | Caption of the power screen, which shows exactly that limit. | built (caption of `power`) |
| 10x resting metabolism (~1,000 W) equals an elite cyclist at full effort, constantly. | trade-off | Story, one real body as a heat camera sees it, from rest to full effort: heat made climbs to ten pieces of ten, heat shed cannot follow, the body goes white-hot. `sides: false`. | built (`power`) |
| New risk: dependence on a steady food supply. | trade-off | Story, the same glass tank: both are fed, then the food stops; the body that spends ten times as much empties its stores first. | built (`supply`) |

### Spine, Pelvis, Knees (open, and blocked by rule 5)

| Line | Kind | Visual idea | Status |
|---|---|---|---|
| Redesigned spine. | change | None: the notes do not say what the redesign is. Text panel stays. | open, needs Tim |
| Redesigned pelvis. | change | None, for the same reason. | open, needs Tim |
| A conflict between birth and upright walking. | today (pelvis) | Could be shown without inventing anything (a wide birth canal against a narrow walking pelvis), only if Tim wants today's problem shown alone. | open, needs Tim |
| Head size at birth is a hard limit: wider pelvis, or babies born less developed. | trade-off (pelvis) | Same. | open, needs Tim |
| Redesigned knees. | change | None. | open, needs Tim |

### Arms and legs (built, `sections/limbs.js`)

Animals: Axolotl, Eel.

| Line | Kind | Visual | Status |
|---|---|---|---|
| Axolotl-style regeneration. | change | Story on the real hand: the index fingertip is lost and clots; a scar closes it for good, or a bud of dividing cells grows bone, tendon, skin and nail back; the hand reaches for a pane of glass and touches it, or stops short. | built (`regen`) |
| Eel-style electrocytes. | change | Story on the real arm: one nerve signal reaches the forearm; muscle twitches, or stacked flat cells switch together and add their voltage; the lamp at the fingertips lights. Experiment: "Fire". | built (`electro`) |
| Regeneration vs. cancer risk. | trade-off | Story: the fingertip regrows from dividing cells; one of them does not stop, and its clump outgrows the finished finger. `sides: false`. | built (`risk`) |

### Skin (built, `sections/skin.js`)

Animal: Octopus.

| Line | Kind | Visual | Status |
|---|---|---|---|
| Octopus-style color-changing skin. | change | Story: an arm crosses rock, sand and coral; pigment sacs close up; a shark passes it by, or strikes. | built (`color`) |
| Better sweating. | change | Story: a runner; a block cut from their skin sheds sweat as wasted drops, or as a thin film that leaves as vapor; the runner stops, or runs on. | built (`sweat`) |
| Lateral line flow sensing. | change | Story: a fish's wake reaches an arm in dark water; one sense organ close up; the hand stays, or turns to the fish. | built (`lateral`) |
| Photosynthetic skin is ruled out: not enough surface area for the power needed. | trade-off | Story, to scale: the skin unrolled beside its body, the little it powers, and the leaf field that rest and hard work would take. `sides: false`. | built (`photosynthesis`) |

### Every cell (built, `sections/cells.js`)

Animals: Elephant, Naked mole rat, Tardigrade, Bowhead whale, Greenland shark and bats.

| Line | Kind | Visual idea | Status |
|---|---|---|---|
| Cancer resistance: elephant TP53 copies and naked mole rat hyaluronan. | change | Story in a living tissue of soft, lit cells: one cell copies itself wrongly; it divides into a lump, or many guards gather and it takes itself apart; a second damaged cell stops in a gel of long strands. | built (`cancer`) |
| Radiation: the tardigrade Dsup protein. | change | Story: tracks cross a tissue; the camera goes into one nucleus to its DNA; strands break and the helix is cut, or a coat of protein takes the hits; back outside the cell dies, or divides. | built (`radiation`) |
| Longevity like the bowhead whale, Greenland shark and bats. | change | Story: years pass over one tissue (the light circles); faults pile up past one slow repair crew and the cells dull, swell and are lost, or several fast crews keep up. No ages printed. | built (`longevity`) |
| Cancer suppression vs. aging. | trade-off | Story, two patches of one tissue with the same damage: lax guards let a lump grow; strict guards remove every damaged cell and the patch thins and dulls; the last view holds both. `sides: false`. | built (`guards`) |
| Regeneration vs. cancer risk. | trade-off | Caption of `guards` (the screen of its own belongs to Arms and legs). | built (caption) |
