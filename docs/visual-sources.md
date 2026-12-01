# Visual sources

For Claude, not Tim. One block per section: the photos (file, source, licence), the science each
visual is drawn from, and the **values used but not shown** (numbers that drive a picture but are never
printed, because they are not in Tim's notes). Contract: [sections-plan.md](sections-plan.md).

Rules this file enforces (checked by `tests/data.test.mjs`):
- every file in `assets/sections/**` is named here by its full path, with a source URL and a licence
  (public domain or CC0 only), and is 150 KB or smaller;
- no number in this file may be printed on screen unless it is also in `docs/source-notes.md`.

A builder who adds a section adds a block here, in the same shape.

---

## Eyes (`sections/eyes.js`, `sections/eyes/globe.js`, `sections/eyes/photo.js`, `sections/eyes/scenes.js`)

Rebuilt as stories on 2026-11-30. Where a block below describes an older picture (schematic eye, dragged
dot, field map, rainbow), the science and the source still hold; the picture is now the story in
[story-plan.md](story-plan.md).

### Photos

All were downloaded from Wikimedia Commons, cropped and recompressed (JPEG). No credit line is
required by any of these licences; none is shown on the site.

| File | Used in | Source | Author | Licence |
|---|---|---|---|---|
| `assets/sections/eyes/vista.jpg` | acuity, lungs (the run) | https://commons.wikimedia.org/wiki/File:View_of_Arapaho_National_Wildlife_Refuge_(5982766788).jpg | U.S. Fish and Wildlife Service | Public domain (U.S. federal work) |
| `assets/sections/eyes/hare.jpg` | acuity (the far animal) | https://commons.wikimedia.org/wiki/File:White-tailed_jackrabbit_at_Arapaho_National_Wildlife_Refuge_(48249785181).jpg | USFWS Mountain-Prairie | Public domain (U.S. federal work) |
| `assets/sections/eyes/sky.jpg` | blind-spot, underwater, options | https://commons.wikimedia.org/wiki/File:The_sky_is_beautiful_with_cumulus_clouds.jpg | Nana Hemaa N.A | CC0 |
| `assets/sections/eyes/eagle.webp` | blind-spot, options (cut out) | https://commons.wikimedia.org/wiki/File:Golden_Eagle_Soaring_on_Seedskadee_NWR_(12780167083).jpg | USFWS Mountain-Prairie | Public domain (U.S. federal work) |
| `assets/sections/eyes/flower.jpg` | uv (UV view) | https://commons.wikimedia.org/wiki/File:Black-eyed_Susan_-_DPLA_-_8745e1e892bf83ea3a16411f4d8b179f.jpg | U.S. Fish and Wildlife Service, National Conservation Training Center | Public domain (U.S. federal work) |
| `assets/sections/eyes/shallows.jpg` | uv (polarization view) | https://commons.wikimedia.org/wiki/File:Reef_fish,_trevally_at_Midway_coral_(53968211907).jpg | USFWS Pacific | Public domain (U.S. federal work) |
| `assets/sections/eyes/clearing.jpg` | night | https://commons.wikimedia.org/wiki/File:Serene_Deer_Grazing_in_a_Woodland_Clearing.jpg | Kikod91670 | CC0 |
| `assets/sections/eyes/reef.jpg` | underwater | https://commons.wikimedia.org/wiki/File:Chromis_reef_fish_and_staghorn_coral_at_Palmyra_Atoll_NWR_(5123997274).jpg | U.S. Fish and Wildlife Service Headquarters | Public domain (U.S. federal work) |

### Science per demo

Every simulation is an illustration of a mechanism, not a measurement. What is simplified is said.

- **blind-spot** — In a vertebrate eye the nerve fibres run over the front of the retina and leave
  through one hole (the optic disc), where there are no receptors; it sits about 15° to the nose side of
  the centre of gaze, so its blind patch is out to the side in the field of view. In an octopus the
  receptors face the light and the fibres leave from behind, so there is no hole. (Land & Nilsson,
  *Animal Eyes*, 2nd ed., Oxford University Press 2012; Purves et al., *Neuroscience*, the retina
  chapter.) The eye is a schematic cross-section; the brain's filling-in is not drawn (the dot is just
  missing from "Seen").
- **acuity** — Sharpness is limited by how closely the receptors are packed in the fovea; raptors pack
  them more densely and have two foveas per eye. (Reymond 1985, "Spatial visual acuity of the eagle
  *Aquila audax*", *Vision Research* 25:1477–1491.) The shader samples the photo once per receptor, so
  the picture is as sharp as the mosaic allows; zooming in shows the mosaic itself. Optics and the
  brain are left out.
- **flicker** — A light that flickers faster than an eye's fusion rate looks steady. People fuse at
  about 60 Hz; small birds and flies resolve well over 100 Hz. (Boström et al. 2016, "Ultra-rapid
  vision in birds", *PLoS ONE* 11:e0151099; Healy et al. 2013, *Animal Behaviour* 86:685–696.) The lamp
  is shown slowed down (tagged "Slow motion"), since a screen cannot flicker that fast.
- **lens** — Focusing close needs the lens to round up; a human lens stiffens with age until near
  print cannot be brought into focus (Duane 1912, "Normal values of the accommodation at all ages",
  *JAMA* 59:1010–1013). Diving birds keep a soft lens with a very large focusing range (Katzir &
  Howland 2003, *Journal of Experimental Biology* 206:833–841). Thin-lens picture: the blur on the
  page grows with the focus the lens cannot supply.
- **uv** — Birds have a fourth cone type reaching into the ultraviolet, with coloured oil droplets
  that sharpen each cone's range (Hart 2001, "The visual ecology of avian photoreceptors", *Progress in
  Retinal and Eye Research* 20:675–703). Black-eyed Susan petals carry a UV-absorbing "bullseye" that
  people cannot see (Thompson et al. 1972, *Science* 177:528–530). The bullseye is **drawn by the
  shader in false colour** over an ordinary photo; it is not a UV photograph. Polarization: reflected
  glare from water is strongly polarized, and an eye that can sort light by polarization can see
  through it (Horváth & Varjú, *Polarized Light in Animal Vision*, Springer 2004; Cronin & Marshall
  2011, *Phil. Trans. R. Soc. B* 366:619–626). The glare layer is generated; the caption about mice is
  Tim's line (Jacobs et al. 2007, *Science* 315:1723–1725).
- **night** — A tapetum lucidum is a mirror behind the retina that sends light through the receptors
  a second time (Ollivier et al. 2004, *Veterinary Ophthalmology* 7:11–22); geckos keep colour vision
  in dim light (Roth & Kelber 2004, *Proc. R. Soc. Lond. B* 271:S485–S487). The Original side loses
  brightness, colour and detail and gains noise; the Perfect side keeps colour and is brighter. The
  amounts are picked for the picture.
- **underwater** — In air most of the eye's focusing is done by the curved cornea; under water that
  is lost and everything blurs. Moken children see sharply under water by narrowing the pupil and
  focusing hard (Gislén et al. 2003, *Current Biology* 13:833–836); seals have a round lens for it.
  The blur below the waterline is a fixed-radius blur, not a ray-traced one.
- **options** — A pigeon's eyes on the sides of its head cover almost all the way round with a narrow
  overlap in front (Martin 2007, "Visual fields and their functions in birds", *Journal of Ornithology*
  148:S547–S562); a chameleon moves each eye on its own (Ott 2001, *Experimental Brain Research*
  139:173–179); *Anableps* has an eye divided at the waterline with separate optics for air and water
  (Sivak 1976, *Vision Research* 16:531–534). Depth from two eyes needs the two fields to overlap, so
  the overlap area is what the map colours.
- **mantis** (trade-off) — Mantis shrimp have about 12 receptor types, but tell similar colours apart
  much worse than people do, because they do not compare neighbouring receptors the way our brain does
  (Thoen et al. 2014, "A different form of color vision in mantis shrimp", *Science* 343:411–413).
  Receptor curves are schematic bell curves; the rainbow is the usual wavelength-to-screen
  approximation (after Bruton).

### Values used but not shown

| Demo | Value | Used for |
|---|---|---|
| blind-spot | optic disc drawn about 24° round the back, larger than life; the blind patch in the sky is drawn many times its real size (about 5° across) so that a bird fits inside it | where the bird vanishes |
| acuity | 2.1 vs 0.84 photo pixels per receptor (a factor of 2.5; the notes say ~2–3x); the animal is about 80 photo pixels long, larger than at its real distance | sharpness of each side |
| flicker | fusion at 60 Hz (in the notes) vs 140 Hz; slider range 10–160 Hz; the light on screen swells about once a second and never flashes | when the blades fuse |
| lens | the old lens keeps about an eighth of its bulge (Original); the focus then falls about one eye radius behind the retina | focus point, blur of the page |
| uv | bullseye radius 0.27–0.36 of the flower | false-colour UV pattern |
| night | brightness in the dark 0.6 (Original) vs 0.86 (Perfect); a sixth of the light caught on the first pass | how much is seen |
| underwater | blur radius 26 px (Original); before the lens squeezes, the Perfect side has about half of it | blur |
| options | each human eye about 155° with 120° shared; side-facing eyes 182° each with a 24° overlap in front; independent eyes 160° each | the sheets of light |
| mantis | the beads are 568 and 588 nm, the experiment's odd one 7 nm off; receptor peaks 420/534/564 nm; twelve peaks 25 nm apart | the tubes' fill |

---

## Lungs (`sections/lungs.js`)

No photos of its own: the real anatomical model, plus `vista.jpg` (listed under Eyes) behind the runner.

### Science

- **one-way** — Human lungs are tidal: air goes in and out by the same airways, so each breath mixes
  fresh air into the used air left in the dead-end air sacs (West, *Respiratory Physiology: The
  Essentials*). Bird lungs are rigid and flow-through: air sacs in front of and behind the lung work as
  bellows, and air crosses the lung's fine tubes in the same direction on the breath in and on the
  breath out, taking two breaths to pass through (Bretz & Schmidt-Nielsen 1971, "Bird respiration: flow
  patterns in the duck lung", *Journal of Experimental Biology* 54:103–118; Maina, *The Lung-Air Sac
  System of Birds*, Springer 2005). The Perfect side puts that plan in a human chest: a rear and a front
  air sac per side and a lung that does not change size. It is a diagram of the flow, not a design.

### Values used but not shown

| Demo | Value | Used for |
|---|---|---|
| one-way | one breath every 6.4 s; 560 grains of air | the pace and density of the drawing |
| one-way | about 60% of the new air leaves again on the same breath (Original) | used air left behind |
| one-way | the blood reddens to about a third of the Perfect side's change (Original) | the exchange surface |
| one-way | the runner's stride slows by about a third over five seconds (Original) | the run |

---

## Extra senses (`sections/senses.js` and `sections/senses/`: `views.js`, `arm.js`, `dive.js`, `trek.js`, `fall.js`, `mind.js`, `rig.js`, `cam.js`, `draw.js`)

No photos and no new assets. Every person on these screens is the site's own body, `assets/model/human.glb`
(BodyParts3D, already credited above); nothing human is drawn by hand.

- **The moving body** (`rig.js`): the model's skin, and for the fall its skeleton too, cut into 22 bones
  at the joints when a screen opens, then posed in code. It swims (whiskers, also), walks (ant) and falls
  (righting). The skin has no clothes, hair or face detail: it is the anatomical model as it is.
- **The reaching arm** (`arm.js`): the same skin cut down to the left arm, seen from the back of the
  hand and drawn over the two flat shader scenes (infrared, electric). The forearm is drawn three times
  its length so the cut at the shoulder stays outside the picture. The fingers do not bend.
- **The brain and skull** (cortex): the model's own brain and skull through the kit's `ctx.body`.
- **The places** (sea floor, rocks, fish, dunes, tent, room, clearing, heath and hut) are built in code:
  3D scenes in `dive.js`, `trek.js`, `fall.js`, `mind.js`; flat shader scenes in `views.js`.

Each screen is a story on one clock for both bodies (docs/story-plan.md). When frames come slowly (no
graphics chip), the 3D screens draw fewer pixels (`thrift` in `cam.js`).

### Science

- **infrared** — Pit vipers, pythons and boas sense radiant heat with a thin membrane in a facial pit;
  its nerve endings carry the TRPA1 channel, which opens when the membrane warms (Gracheva et al. 2010,
  "Molecular basis of infrared detection by snakes", *Nature* 464:1006–1011). The pit works as a pinhole
  camera with few receptors, so the heat picture is soft and coarse (Bakken & Krochmal 2007, *Journal of
  Experimental Biology* 210:2801–2810). Shown: the same night, mouse and reach (the real arm) for both; the Perfect
  side lays a false-colour heat picture over the view, and the inset shows channels opening as the warm
  animal comes near. Simplified: where on the body the organ sits is not shown; the colours are the usual
  thermal-camera palette, not what a snake experiences.
- **magnetic** — Birds read the direction of the planet's field, most likely through a light-driven
  radical-pair reaction in the eye that would lay a pattern over the view, the same at both ends of a
  field line (Ritz, Adem & Schulten 2000, "A model for photoreceptor-based magnetoreception in birds",
  *Biophysical Journal* 78:707–718; Wiltschko & Wiltschko 1972, *Science* 176:62–64). People walking
  with no sun or landmark drift into curves and circles without noticing (Souman et al. 2009, "Walking
  straight into circles", *Current Biology* 19:1538–1542). Shown: a walk toward a hut due north, fog
  closing in; the Original drifts round, the Perfect sees the field's pattern through the fog, keeps
  the line and arrives at the lit hut. The pattern's look is a guess based on the Ritz model; nobody knows what a bird sees.
- **electric** — Every animal in water gives off a weak electric field, strongest around the gills and
  mouth and beating with its breathing; sharks, rays and the platypus find buried prey by it alone
  (Kalmijn 1971, "The electric sense of sharks and rays", *Journal of Experimental Biology* 55:371–383;
  Bedore & Kajiura 2013, *Physiological and Biochemical Zoology* 86:298–311; Scheich et al. 1986,
  *Nature* 319:401–402 for the platypus). Shown: the same sweep of the real arm over sand with a buried
  flatfish; the Perfect hand feels the field (a glow on the skin), stops and flushes the fish out. Simplified: the field is drawn as a dipole and reaches much farther than in life
  (real detection range is a few tens of centimetres).
- **whiskers** — Harbor seals follow the trail of swirling water a fish leaves, with their whiskers
  alone, tens of seconds after it has passed (Dehnhardt, Mauck, Hanke & Bleckmann 2001, "Hydrodynamic
  trail-following in harbor seals", *Science* 293:102–104; Hanke et al. 2010, *Journal of Experimental
  Biology* 213:2665–2672 for the whisker's wavy shape). Shown in 3D, the camera following the swimmer: a fish passes in murky water
  and is lost from sight; the Original guesses a direction, the Perfect (whiskers on the face) follows
  the swirls to the fish. Simplified: the wake is a row of swirls that slowly widen and fade, and each
  lights up as the whiskers reach it; the fish is a generic reef fish built in code.
- **ant** — The desert ant *Cataglyphis* keeps a running sum of every turn and step (it counts steps)
  and so can run straight home from the far end of a winding search (Wehner & Wehner 1990, *Ethology
  Ecology & Evolution* 2:27–48; Wittlinger, Wehner & Wolf 2006, "The ant odometer: stepping on stilts
  and stumps", *Science* 312:1965–1967). Shown in 3D on dunes, the camera low behind the walker: the same wandering walk out from a tent; at
  the turn the Perfect holds the line home (the glowing line on the sand is the running sum, always
  pointing at the tent) while the Original walks off the wrong way and ends lost among the dunes.
- **righting** — A falling cat turns over with no push from outside: it bends in the middle and turns
  the front and rear halves about their own axes, so the whole body turns while its total spin stays
  zero (Kane & Scher 1969, "A dynamical explanation of the falling cat phenomenon", *International
  Journal of Solids and Structures* 5:663–670; Marey 1894 for the first photographs). Shown: one slip
  from the same height in slow motion; the Original lands on the back, the Perfect bends, turns the
  shoulders first and the hips after them (the two beats of the story), and lands on hands and feet.
  Simplified: the poses are keyed by hand to follow the bend-and-twist description; they are not a
  physics simulation, and a human spine bends far less than a cat's.
- **also** — Echolocation: a click's echoes give the distance and outline of the near side of things
  (Thaler & Goodale 2016, "Echolocation in humans: an overview", *WIREs Cognitive Science* 7:382–393).
  Flow sensing: the lateral line of fish feels the water a moving animal pushes aside (Bleckmann &
  Zelick 2009, "Lateral line system of fish", *Integrative Zoology* 4:13–25). Shown in 3D as one swim through dark water: each
  click sends out a shell that lights the rocks as it reaches them, then a passing fish is felt as
  pressure rings along the flank. The Original swims with a hand out, stops short of a rock and never
  notices the fish. The shell is drawn far slower than sound so the eye can follow it. The full
  treatments belong to the Ears and Skin parts.
- **cortex** — Each sense has its own stretch of cortex; the picture lights a region for each new sense
  on the model's own brain and swells the cortex until it presses on the model's own skull, which glows
  red. The regions' places are invented: no human has them. The percentage is from the notes.

### Values used but not shown

| Demo | Value | Used for |
|---|---|---|
| infrared | rocks at 0.44, grass about 0.2, the mouse 0.6–1.0 and the hand about 0.7 on a 0–1 heat scale | the heat picture's colours |
| infrared | the moon is hidden from 3.0 s and back from 8.9 s of the story | when the eye loses, and gets back, the scene |
| magnetic | field dip 65° into the ground; the Original's heading drifts 146° over 6.4 s; the Perfect wobbles by 6° at most | the band in the sky, the curved walk |
| magnetic | walking pace 2.6 units a second; field of view 54° | how fast the ground slides by |
| electric | field strength falls with the cube of distance beyond 0.21 view heights; it pulses 0.73 times a second | where the lines show, the "breathing" beat |
| infrared, electric | the forearm is drawn 3 times its length; the hand does not close | the arm reaching in from the picture's edge |
| whiskers | the water hides things beyond about 6 m (fog density 0.165); the swimmer is 1.3 m above the sea floor and swims 0.45–1.7 m/s; the fish leaves at 2.6 m/s and slows to rest | the murk, the chase |
| ant | 6 s out, 1.6 s turning, 6.2 s back; a footprint every 0.72 m; dunes up to about 1.5 m high | the lengths of the beats, the tracks, the land |
| righting | start height of the hips 2.25 m; gravity shown at 0.4 m/s² of screen time, then the story at half speed; the turn takes 2.3 s of fall and starts 0.2 s in; the shoulders lead the hips by about 0.15 of the turn | the fall and the reflex |
| also | three clicks at 1.5, 3.3 and 5.1 s; the drawn shell grows 2.6 m a second (sound in water: about 1,500) and lasts 3 s; swim speed 1.25 m/s | click shells, glowing rocks |
| cortex | the cortex grows 12% across, which is 40% in volume, over six new regions (the notes say ~30–50%) | how hard the brain presses on the skull |
| every 3D screen | a small test drawing (512 pixels square) that takes over 14 ms means "no graphics chip": one pixel per point of the page; six frames more than 70 ms apart: fewer pixels again (to 0.75) | the cheap path for slow devices |
