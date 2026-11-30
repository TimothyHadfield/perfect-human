# The 3D model: where it comes from and how to rebuild it

Tim, 2026-11-30: "i really don't like the 3D design of the human. Is there a way to make it look much much better? I suspect just putting more effore into making it entirely custome by hand won't be enough to satisfy me."

So the hand-made mannequin is gone. The figure is a real anatomical model, shown by `js/scene.js` from two files in `assets/model/`. The contract between the scene and the page is unchanged (see `docs/v1-plan.md`), plus one addition: `scene.ready`, a promise that is true once the model is on screen and false if it could not be loaded (then `ok` is false too and the page shows its "3D view isn't available" note).

## Source and licence

**BodyParts3D**, The Database Center for Life Science (DBCLS), Japan. Free download, no account. Meshes made from medical scans of one adult man, one file per anatomical part, each named with its anatomy term.

| File | Made from | Licence | What it obliges |
|---|---|---|---|
| `assets/model/human.glb` | release 4.0 element files | CC BY 4.0 | Show the credit, link the licence, say it was changed |
| `assets/model/lungs.glb` | the five lung lobes of release 3.0 (4.0 has no lung lobes) | CC BY-SA 2.1 Japan | Same, and this file itself stays under that share-alike licence |

The lungs are a separate file so the share-alike terms cover that file alone. The credit line is in the `?` help sheet (`index.html`), the full text in `assets/model/LICENSE.txt`. Licence page: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html

Z-Anatomy (the second choice) was not needed: BodyParts3D had every part.

## Rebuild steps (dev-time only; the site has no build step)

Raw data stays out of the repo and out of OneDrive (it is large). `<raw>` below is any temp folder.

1. Download and unzip into `<raw>`:
   - https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/partof_BP3D_4.0_obj_99.zip → `<raw>/partof/`
   - https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/isa_BP3D_4.0_obj_99.zip → `<raw>/isa/`
   - https://dbarchive.biosciencedbc.jp/data/bodyparts3d/20110915/BodyParts3D_3.0_obj_99.zip → copy only `FMA7333, FMA7337, FMA7370, FMA7371, FMA7383` (.obj) to `<raw>/v3/lungs/`
2. `cd tools/model` then `npm install` (only here; `node_modules/` is git-ignored).
3. `node index-parts.mjs <raw>/partof/partof_BP3D_4.0_obj_99 <raw>/partof-index.tsv` and the same for `isa`.
4. `node build-model.mjs --raw <raw>` writes `assets/model/human.glb`, `lungs.glb` and `report.json` (what went into every group). `--list` only prints which source files each group picks.
5. `node tests/scene-ui.mjs` (and `--engine chrome`), then look at the page.

What the build does per group: pick the source files by anatomy name, convert millimetres to metres standing upright, weld, simplify to the group's triangle budget (meshoptimizer), bake a shade value per vertex (ambient occlusion, per unit), then store positions as 14-bit integers with meshopt compression. Each glTF node carries `extras { role, id, sub }`; `scene.js` reads only those. Colours, materials and lighting live in `scene.js` (table `LOOK`), not in the files.

## Which anatomy belongs to which part id

| id | Anatomy in the model | Triangles |
|---|---|---|
| `brain` | cerebral cortex (every gyrus), cerebellum, brain stem | 40,000 |
| `eyes` | both eyeballs: sclera, iris, cornea | 4,000 |
| `senses` | the outer nose: nasal cartilages and nasal bones | 2,600 |
| `ears` | both outer ears | 2,900 |
| `throat` | voice box cartilages and hyoid, windpipe, food pipe | 8,000 |
| `lungs` | five lobes (`lungs.glb`), bronchial tree | 27,000 |
| `gut` | stomach, small intestine, large intestine | 29,800 |
| `spine` | 24 vertebrae and the discs between them | 37,000 |
| `pelvis` | both hip bones, sacrum, tailbone | 11,000 |
| `knees` | kneecaps and the ends of thigh and shin bones, 0.375 to 0.545 m above the floor | 5,000 |
| `limbs` | arm and leg long bones (outside the knee band), hand and foot bones | 33,000 |
| `skin` | the whole body surface, drawn as a glass shell | 40,000 |
| `cells` | not in the data set: a single cell built in `scene.js`, floating beside the body | (code) |
| context, not selectable | skull and teeth, ribs and breastbone, collarbones and shoulder blades, heart, liver | 83,000 |

Choices made here that Tim did not specify: hand and foot bones count as `limbs`; the sacrum goes with `pelvis`; the airways go with `lungs`; heart and liver are shown as quiet context so the trunk is not empty; the groin of the skin is smoothed flat (the source body is a nude man); `senses` is the real nose only.

Taps: every part has a very low-detail hit mesh in the file (8,518 triangles in all, never drawn), plus generous invisible targets for eyes, nose, ears, throat, knees and the limbs. Inner parts win over the skin; the eyes and nose cannot be tapped from behind.

## Budgets, measured 2026-11-30

| Budget | Limit | Measured |
|---|---|---|
| Model files | about 6 MB | 1.35 MB (`human.glb` 1,283,884 bytes + `lungs.glb` 68,292 bytes) |
| Decoder and loader code added to `vendor/` | no CDN | 171 KB before gzip: GLTFLoader, BufferGeometryUtils, meshopt_decoder, RoomEnvironment from three 0.170.0 |
| Triangles in the model | about 350,000 | 323,175 |
| Triangles sent to the graphics chip per frame | about 350,000 | 109,000 (knees) to 451,000 (whole figure). Over the guide at the whole-figure view: see-through pieces (skin, skull, ribs) are drawn twice, the first time depth-only, so they do not show their own insides |
| First paint | not blocked | page and list show at once, a quiet ring turns in the 3D area, the figure fades in |
| Load, local server, headless | | download and unpack 0.1 to 0.3 s, build 0.3 to 0.5 s, model on screen 1.0 to 4.1 s after opening the page (first frame compiles the shaders: 0.2 to 1.9 s) |
| Frame time while the camera eases, headless | | 1 to 5 ms of drawing work per frame; Chrome kept 60 frames a second, the headless Safari engine about 17 to 24 |

To get under the per-frame guide, lower the `tris` numbers in `GROUPS` (`tools/model/build-model.mjs`) and rebuild; cutting the model by about a quarter does it.

NOT verified: speed and memory on a real iPhone (the headless Safari engine on this laptop draws without a graphics card, so its frame times say little about a phone).
