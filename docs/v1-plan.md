# v1 plan — 3D human, pick a part, read about it

_Written 2026-11-29 by the portfolio manager. Tim: "Just build the repository with the simple 3D human design that you can select the specific parts of the body and it will talk to you about it." Status: **BUILDING** (two builders: `scene` and `ui`). This file is the contract both builders code against._

## What v1 is
One page. A simple 3D human you can turn with a finger or the mouse. Tap a body part (or its name in the list) and a panel explains it: human today, the perfect human, which animals it's borrowed from, the trade-off. Nothing else.

## Stack
Plain HTML/CSS/JS, ES modules, no build step, GitHub Pages. three.js **0.170.0 vendored** in `vendor/` (already on main; no CDN at runtime). No service worker. No accounts, no Firebase.

## Files and owners
| Path | Owner | What |
|---|---|---|
| `vendor/three.module.min.js`, `vendor/OrbitControls.js` | manager (done) | pinned three.js 0.170.0; `index.html` maps the bare name `three` to it with an import map |
| `js/scene.js`, `dev/scene-test.html`, `tests/scene-*.mjs` | **scene builder** | the 3D figure, picking, highlight, camera |
| `index.html`, `css/style.css`, `js/app.js`, `data/parts.js`, `version.json`, `tests/data.test.mjs`, `tests/ui-*.mjs` | **ui builder** | page, layouts, panel, list, help, content |
| `README.md`, `progress.md`, `chat.md`, `direction.md`, `docs/` | manager | don't touch |

## Part ids (fixed; both builders use exactly these, in this order)
| id | Name shown | Where on the 3D figure | Notes topic it covers |
|---|---|---|---|
| `brain` | Brain | inside the head (visible through the see-through body) | Topic 2 brain design, brain cooling |
| `eyes` | Eyes | both eyes | Topic 1: sharpness, colour, night, field of view, octopus retina |
| `senses` | Extra senses | nose / cheek area of the face | Topic 1 "Beyond sight" + pit viper infrared |
| `ears` | Ears | both ears | echolocation hearing; elephant-ear radiators |
| `throat` | Throat | neck: windpipe + food pipe | separate airway from food pipe; recurrent laryngeal nerve |
| `lungs` | Lungs | both lungs in the chest | one-way bird lungs; oxygen delivery must scale |
| `gut` | Gut | belly | 2.5x intake cap, bigger gut, fat as fuel, vitamin C (GULO) |
| `spine` | Spine | the back, neck to pelvis | redesign spine |
| `pelvis` | Pelvis | hips | birth vs upright walking; head size at birth |
| `knees` | Knees | both knees | redesign knees |
| `limbs` | Arms and legs | arms (hands to shoulders) | axolotl regeneration; eel electrocytes |
| `skin` | Skin | the outer body surface | colour-changing skin, better sweating, lateral line, photosynthesis ruled out |
| `cells` | Every cell | a small "cell" bubble floating beside the figure at chest height | cancer resistance, radiation (Dsup), longevity |

## Scene module contract (`js/scene.js`)
```js
import { createScene, PART_IDS } from './js/scene.js';
const scene = createScene(containerEl, {
  onSelect(id) {}        // user tapped a part in 3D; id is one of PART_IDS
});
scene.select(id);        // highlight that part and ease the camera to it; null = clear, whole figure view
scene.selected();        // current id or null
scene.resize();          // call when the container changes size (the module also watches it itself)
scene.screenPos(id);     // {x, y} of the part's centre in CSS px relative to the container (for tests)
scene.dispose();
scene.ok;                // false when WebGL is unavailable (then the module draws nothing and never throws)
```
- `PART_IDS` is exported as an array in the table's order.
- `createScene` fills the container with its canvas (100% × 100% of the container; the container's size is set by the page's CSS).
- `scene.select(id)` does **not** call `onSelect` (no loops). A tap on a part calls `onSelect(id)` and also highlights it.
- A tap on empty space does nothing (selection stays); two in a row return to the whole figure. A drag never selects.
- Since 2026-12-01: left drag / one finger turns about the point grabbed, right drag / two fingers move, wheel / pinch zooms towards the pointer, any angle, never inside the skin (`tests/controls-ui.mjs`).
- The page sets `window.__scene = scene` so headless tests can reach it.

## Data contract (`data/parts.js`)
```js
export const TIERS = { 1: 'Fix a design flaw', 2: 'Borrowed from animals', 3: 'Pushed to the physical limit' };
export const PARTS = [{
  id: 'eyes', name: 'Eyes',
  tiers: [1, 2],                       // which of the 3 tiers this part's changes belong to
  summary: 'one short line',
  today: ['bullet', ...],              // human today
  perfect: ['bullet', ...],            // the perfect human
  borrowed: [{ animal: 'Octopus', what: 'retina with no blind spot' }, ...],
  tradeoffs: ['bullet', ...]           // costs, limits, caveats; may be []
}, ...];                               // one entry per part id, in the table's order
```
Every fact and number comes from [source-notes.md](source-notes.md). No new science claims. Where the notes say nothing for a field (for example what the human knee is like today), leave the list short or empty rather than inventing.

## Page shape (design-taste skill applies)
- **No page scroll** at 393×659 (iPhone Safari) or laptop. Only the panel's inside scrolls.
- **Phone:** slim header (title + `?`), 3D view on top (about half the height), panel below. The panel shows the **list of parts** when nothing is picked and the **part's detail** when one is; a back arrow in the detail returns to the list and clears the selection.
- **Laptop (≥ 900 px):** parts list as a left sidebar (always visible, picked one highlighted), 3D view in the middle (biggest), detail panel on the right.
- Detail: name, tier tag(s), "Human today" next to "Perfect human", "Borrowed from" animal chips, "Trade-offs". Short bullets.
- Dark theme, one accent colour, system font, 44 px tap targets, no emoji, no browser dialogs. Motion on selection (camera eases, panel slides), nothing jumps or resizes on tap.
- `?` opens a short help sheet (drag to turn, pinch/scroll to zoom, tap a part) that also shows the build stamp from `version.json`.
- `localStorage` key `perfect-human:v1` remembers the last picked part (wrapped in try/catch).
- If WebGL is missing (`scene.ok === false`) the 3D area shows one quiet line and the list + detail still work.

## Done gate
Node data test + headless UI tests pass (each seen failing first), pushed, live file curled with the new build stamp, screenshots looked at for 393 px and 1440 px with a part picked.
