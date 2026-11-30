# Stories: the bar every section must meet (2026-11-30)

For Claude. Overrides section 4 (controls) and section 6 (quality bar) of [sections-plan.md](sections-plan.md) where they differ. All its other rules stand.

Tim, 2026-11-30: "work hard on the perfect human project. do what you can to improve it and the artifact-like sections throughout the whole thing. improve the animatoins or whatnot so that it's not jsut random drag things."

## What was wrong
Nearly every screen is a picture plus one slider. Nothing has a beginning, middle and end; the visitor has to drag something before anything happens, and then has to work out what it meant.

## The rule
**Every screen is a short animated story that plays by itself and proves the change.** With all text covered and no touch at all, a visitor who watches one loop knows (1) what normally happens, (2) where it fails in the Original, (3) what the Perfect part does differently, (4) what that gains. 8 to 16 seconds, 3 or 4 beats, then it loops after a short hold.

1. **Same event, both bodies, same moment.** Original and Perfect are given the same situation on the same clock (same swallow, same flash, same fish, same wound). The outcomes visibly part at one beat: the **turning point**. Slow time or push the camera in there.
2. **Cause to effect to consequence.** Never stop at the mechanism. A nerve signal arrives late -> the voice box moves late. Damage -> a clump -> the tissue changes. Let each beat cause the next; nothing just loops in place for decoration.
3. **Camera.** Establish the real thing first (body, head, organ, animal-sized scene), then move into the detail where the change lives, then back out for the consequence. Continuous eased moves, never a cut that loses the visitor. Scale changes are the best tool for anything microscopic.
4. **Motion craft.** Nothing linear: ease in and out, anticipate, overlap, settle. Living things breathe and sway; fluids flow; cells squash when they divide. Moving things cast light or shadow on what they pass. No objects popping in or out, no "teleportation", no random jitter.
5. **Depth and light.** Prefer 3D with the real anatomical model (`assets/model/*.glb`; `sections/throat` on branch sec-etg is the example), or 2D that is lit: shading, rim light, parallax layers, focus blur, shadow. No flat fills with outlines, no toy figures, no big empty black areas: the subject fills at least two thirds of the stage.
6. **Interaction is earned.** Remove every slider and drag that only moves something around. Keep (or add) an interaction only if it is **an experiment with a question**: the visitor does one thing and gets a result they could not predict from the still picture (fire a signal and watch the race; choose when to click and hear-see the echoes; hide from the snake; try to spot the flicker). At most one per screen, as one button or one tap on the picture. After a few idle seconds the story resumes. Allowed as sliders: only a quantity the change is *about* with a visible threshold (flicker speed, light level at night).
   Turning a 3D view by dragging is allowed everywhere as an extra and never needs a control.
7. **Text.** Beat names are 1 to 3 words, declared in `labels`. Everything else as before: titles and captions from `data/parts.js`, no new numbers, no claims.
8. **The first second is already good.** Both sides differ at t = 0 of the still and within the first two seconds of play.

## The kit: `ctx.story`
Built on branch `frame2` (js/kit.js, css/sections.css). Merge `frame2` into your branch when it has the commit "kit: story".

```js
const st = ctx.story([
  { label: 'Breathe', s: 3 },
  { label: 'Swallow', s: 3, turn: true },   // the turning point: marked on the bar
  { label: 'Choke', s: 4 },
], { hold: 1.2, still: 1.6 });              // still: the time shown with reduced motion (story seconds)
// in draw(g, view, t, dt) or ctx.loop:
st.t        // story seconds, 0 .. total (frozen while paused; NOT advanced per side)
st.beat     // 0,1,2
st.k        // 0..1 inside the current beat
st.at(i)    // eased 0..1 progress of beat i (0 before it, 1 after): the main tool, e.g. const push = st.at(1)
st.span(a, b, easing)  // eased 0..1 between story seconds a and b
st.seed     // loop count, to vary detail between loops
st.seek(beat); st.pause(); st.play(); st.playing;
st.hold(seconds)       // an experiment took over: the story waits, then goes on
ctx.action({ label: 'Click', onPress })   // the one experiment button; sits at the right of the control row
```
It fills the control row: a play/pause button (44 px), then one segment per beat with its name, filling as it plays; tap a segment to go to that beat (seeks keep things where they would be: drawing must be a **pure function of st.t** wherever possible, so seeking and scrubbing are exact; particle systems are seeded and computed from t). The clock advances once per frame for both sides. The story starts after `mount` has settled and restarts when a demo is opened. Flipping Original | Perfect does **not** restart it: the visitor can flip mid-story and see the other outcome.
Also `ctx.cam2d(keys)`: camera keyframes `[{ at, x, y, zoom }]` in story seconds; `.apply(g, view, t)` for 2D; `ctx.cam3(camera, keys)` for `{ at, pos, look, fov }`. `ctx.body(s3, { show, ghost })` loads the real anatomical model lit like the body page, or null.

Before `frame2` has it: write drawing as a pure function of a story time you pass in, and wire it when merged.

## Scripts per screen (turning point in bold)
A starting point: improve freely, keep the rule. "x" = the Original's fate, "+" = the Perfect's.

**Eyes**
- blind-spot: eye from the side in 3D, push through the pupil to the retina; nerve fibers gather and dive through (x) or behind it (+). Cut-free pull back to what is seen: a bird crosses a sky photo and **vanishes inside the hole** (x), crosses whole (+). Experiment: none or "Find it": the visitor's own blind spot test (stare at the cross).
- acuity: a hawk's-eye view of a real field photo; the camera drops toward a far tiny animal; **the mosaic resolves it** (+) or leaves it a smear (x); push in until single receptors show.
- flicker: replace the lamp and flat mug. A fan / hummingbird wing / fast ball in a lit room in slow motion; the light's pulses speed up over the story until **the Original fuses** to a steady blur while the Perfect still sees each frame. Keep the speed slider (a threshold the change is about).
- lens: one person's face and hand with a page, ages pass; page comes near, lens muscle pulls, lens **cannot bulge** (x) / bulges (+), the focus point slides behind the retina or lands; the page as seen fills a real part of the stage.
- uv: a meadow; a bee comes in; the flower's hidden guide **lights up** (+). Then the glare on the pond clears.
- night: dusk falls over the wood through the story; colors drain (x) / stay (+); **an animal steps out** and its eyes shine; light goes through the retina, bounces on the tapetum and is caught the second time.
- underwater: a dive: the camera sinks through the surface; **the reef goes soft** (x) / the lens squeezes round and it snaps sharp (+). Fix the wide dark band at the waterline. No drag.
- options: not a pie chart. A realistic head from above in 3D/lit; a bird of prey circles and **comes from behind**: unseen (x), seen (+); then something is thrown and the catch misses for lack of depth (+). Repeat for each option (stepper stays: they are Tim's options).
- mantis: two beads of nearly the same color roll together; each eye's receptors answer; **"Same"/"Different"**. Experiment: which is the odd one out (a 3-tap self-test).

**Lungs**
- one-way: real lungs and ribs in 3D; one breath of marked air followed in (x: it meets used air, mixes, leaves the way it came; + it goes through in one direction, **fresh air on both in- and out-breath**), push into the exchange surface where blood cells redden, pull out to a runner who **tires** (x) or keeps going. Left column must not look empty.

**Brain**: skull (the real head turns, skull peels, outlines overlay); density (fly from brain into one cube of cortex, same cube, twice the cells); myelin (two fibers, one signal, **the race**, a muscle reacts); senses (a hand touches something: raw stream floods the line / sorted at the source, the brain glows with load); cooling (work rises, blood through the net, **neurons fail** at the hot end (x)); power (replace the bare maze with the same real puzzle seen by two brains, activity spreading over the real cortex as each searches; + finishes while x is still at it). Trade-offs: cortex grows as each sense lights up until **the skull must give**; network grows until a message across it arrives late; a fiber thins until **it fires by itself**.

**Extra senses**: infrared (night, a warm mouse moves behind leaves, **strike**); magnetoreception (flight over clouds, sun goes, x circles / + holds the line); electroreception (hand over sand, buried flatfish's heartbeat field, **found**); whiskers (fish passes, murk, the trail followed to it); ant (long wandering path, then **the straight line home** against the search); righting (slow-motion fall, real body model, the two halves twist in turn, lands). No "move this around with your finger" screens.

**Ears**: echolocation (dark room, a click, the wavefront sweeps and paints surfaces as it returns; walking figure **stops short of the obstacle** (+) / hits it (x); experiment: "Click"). Radiators (run starts, heat rises, ears flush with warm blood, cool blood returns, **x overheats and slows**).

**Throat**: airway (breath, swallow, **a crumb goes the wrong way**, cough / + breath never stops; remove the Eating slider; light the drawing, move the whole camera in at the crossing). nerve (one command leaves the brain stem, camera follows it down under the aorta and back up; + is there already and **the voice box speaks first**; remove the Turn slider).

**Gut**: bigger gut (a day's work, meal after meal: x's stores drain, + keeps pace); fat (two equal energy loads, one balloons and slows the climber); vitamin C (production line in the liver cell, **the last machine is missing**, collagen frays / holds); constant full power (body heats, throughput pipes saturate); steady supply (**the food stops**: who runs out first).

**Arms and legs**: regeneration (injury, clot, x scar closes / + bud forms, bone then muscle then skin grow back in order, fingers move); electrocytes (nerve signal, rows of cells switch together, voltage adds cell by cell, **discharge**; experiment: "Fire"). Trade-off: regrowth racing a rogue cell.

**Skin**: color change (an arm passes over rock, sand, coral; zoom to sacs opening; **a predator passes by** and sees (x) or not); sweating (effort, droplets bead, film evaporates and carries heat off; x runs dripping and hot); lateral line (a hidden thing swims past in the dark; hairs bend in sequence, **the arm turns toward it**); photosynthesis (skin unrolls like a sheet in the sun, power needed is a field that keeps growing).

**Every cell**: cancer (one cell's copying goes wrong: x divides, divides, clump / + guards, **it takes itself apart**; second mechanism: cells stop when crowded); radiation (a particle storm, DNA coiled, breaks / coat takes the hits, then **the cell divides or dies**); longevity (years pass over one cell inside a tissue; repair falls behind (x)); trade-off: both outcomes of strict and lax guards shown one after the other. Replace cartoon rounded-rectangle cells with lit, soft, translucent ones.

## Done gate for a screen
Film strip: `SHOTS` at the start, the middle of each beat and the end, both sides, 393 px and 1440 px. Look at every strip and answer: does it tell the story with no text? Would it look at home in a good science documentary? If not, redo it. Then all tests, as before. Say plainly in the report which screens are weakest.
