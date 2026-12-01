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

## Brain (`sections/brain.js`, `sections/brain/*.js`)

No photos and no picture files. The head, skull and brain are the site's own body model
(`assets/model/human.glb`: BodyParts3D, CC BY 4.0, credited in the "?" sheet and
`assets/model/LICENSE.txt`), read by `sections/brain/model.js`. Neurons, fibers, the network and the
jigsaw picture are drawn in code.

### Science per demo

- **skull** — Human brain volume and neuron count are Tim's lines (the count is Azevedo et al. 2009,
  *Journal of Comparative Neurology* 513:532–541). Whales and dolphins have the most folded cortex of
  any mammal (Hofman 1985, "Size and shape of the cerebral cortex in mammals", *Brain, Behavior and
  Evolution* 27:28–40); the Perfect cortex is drawn with deeper folds for that reason. The limit on head
  size at birth is the obstetric one (Rosenberg & Trevathan 2002, *BJOG* 109:1199–1206).
- **density** — Parrots and songbirds (crows among them) pack about twice as many neurons into a gram
  of forebrain as primates do, with smaller cells (Olkowicz et al. 2016, "Birds have primate-like
  numbers of neurons in the forebrain", *PNAS* 113:7255–7260). The cells are drawn as cortical pyramidal
  neurons under a fluorescence microscope; the cube is a sample, not to scale.
- **myelin** — Shrimp axons conduct faster than any other known fiber: a thin axon lies in a wide
  gel-filled space inside one tight sheath, and the signal jumps between small windows in it (Xu &
  Terakawa 1999, "Fenestration nodes and the wide submyelinic space form the basis for the unusually
  fast impulse conduction of shrimp myelinated axons", *Journal of Experimental Biology* 202:1979–1989;
  Hartline & Colman 2007, *Current Biology* 17:R29–R35). In ordinary vertebrate myelin the distance
  between nodes shrinks with the fiber's width, so a thin fiber is slow (Waxman 1980, *Muscle & Nerve*
  3:141–150). The fiber is drawn inside the real arm, from the shoulder to the palm; a flame is
  lit under the hand, the signal to pull away runs down the fiber, and the arm moves when it arrives
  (the withdrawal reflex, Kandel et al.; only its last leg, to the muscle, is drawn, and the bend is
  drawn at the elbow).
- **organs** — About two thirds of an octopus's neurons are in its arms, which work out much of their
  own movement and touch (Hochner 2012, "An embodied view of octopus neurobiology", *Current Biology*
  22:R887–R892). The human routes drawn are the textbook ones: eye to the back of the cortex, ear to
  its side, nose to its underside in front (Kandel et al., *Principles of Neural Science*).
- **cooling** — Gazelles and other antelopes keep the brain cooler than the body on a run: the arteries
  to the brain break up into a net (the carotid rete) lying in venous blood that was cooled in the nose
  (Taylor & Lyman 1972, "Heat storage in running antelopes: independence of brain and body
  temperatures", *American Journal of Physiology* 222:114–117; Mitchell et al. 2002, *Comparative
  Biochemistry and Physiology B* 131:571–585). Humans have no such net. The 40°C line is Tim's.
  The vessels are drawn as tubes with the blood moving inside; a vessel's colour is its blood's
  temperature.
- **power** — A picture of Tim's line, not a measurement: both brains repeat the same loop per jigsaw
  piece (see at the back of the cortex, compare at the top and side, decide in front, move the hand),
  the Perfect one 2.5 times as often. Where those jobs sit is textbook (Kandel et al.).
- **grow** — Tim's numbers. Each sense has its own areas of cortex (Kandel et al.); the new areas are
  placed freely, since no such senses exist in a human brain.
- **wiring** — White matter (the wiring) grows as the 4/3 power of gray matter across mammals (Zhang &
  Sejnowski 2000, "A universal scaling law between gray matter and white matter of cerebral cortex",
  *PNAS* 97:5621–5626); bigger brains have longer paths and a smaller share of direct links (Ringo et
  al. 1994, *Cerebral Cortex* 4:331–343).
- **noise** — Below about 0.1 µm across, the chance opening of a single sodium channel is enough to
  start a spike (Faisal, White & Laughlin 2005, "Ion-channel noise places limits on the miniaturization
  of the brain's wiring", *Current Biology* 15:1143–1149). The fiber is drawn as a cut-open tube with
  its channels as rings through the membrane, each with a plug that lifts when it opens; a thinner
  fiber has fewer channels, so one opening counts for more.
- **heat** — The heat a brain makes goes with its number of working cells while its ability to lose it
  goes with its blood flow (Karbowski 2009, "Thermodynamic constraints on neural dimensions, firing
  rates, brain temperature and size", *Journal of Computational Neuroscience* 27:415–436). The picture
  is the plain consequence for twice the cells in one volume.

### Values used but not shown

| Demo | Value | Used for |
|---|---|---|
| every 3D screen | the Perfect braincase is 1.04 times as wide (about +12% volume, a Neanderthal's size); its folds are 2.2 mm deeper | "slightly larger", and the look of the Perfect brain everywhere |
| skull | the face below the brow does not grow | "still looking human" |
| density | 15 cells in the Original cube and 30 in the Perfect one; cell bodies 27% smaller | the count and the tally of dots |
| myelin | the signal crosses in 5.4 s (Original, 18 jumps) and 1.5 s (Perfect, 5 jumps); both fibers the same outer width | the race; drawing values |
| myelin | the fiber is drawn 11 mm across so it can be seen in the arm; the axon is 0.34 of that (Original) or 0.2 (Perfect, in its gel) | drawing |
| myelin | the elbow is held bent 1.35 rad and bends 0.5 rad more in the flinch | the hand over the flame, and pulling away |
| organs | one sorted pulse goes up for every nine raw ones; the lit cortex area is 0.42 times as wide | how little the Perfect brain has to take in |
| cooling | body 37 to 40.6 °C on the run; the net takes up to 2.7 °C off; brain 37.2 to 40.8 (Original) or 38.1 (Perfect) | the thermometers and the colour of the blood |
| cooling | seven strands in the net, each 1.7 mm across; the artery 5.6 mm and the cold vein 10.4 mm; the blood runs up to twice as fast on the run | drawing |
| power | 24 pieces; Original places 1.13 a second, Perfect 2.82 (2.5 times) | "Roughly 2–3x" |
| grow | four new senses, each +1.65% width of cortex; the skull ends 1.121 times as wide (1,900 / 1,350 cc) | when the skull gives |
| wiring | 24 to 420 neurons, each with its 2 nearest neighbours and one far link; wiring volume as (neurons)^(4/3); message time = path length x brain width + 0.07 s a hop | the bars and the late message |
| noise | the 0.1 µm mark is reached 76% of the way through the thinning; chance openings every 0.37 s | when false spikes begin |
| noise | 110 channels on the thick fiber, 30% of them left on the thin one; the fiber is drawn 3.4 times thinner while each channel is drawn 3.6 times bigger (the camera going in) | drawing |
| heat | 37.3 °C at rest, 40.6 with twice the cells, back to 37.6 with cool blood | the thermometer |

---

## Throat (`sections/throat.js`, `sections/throat/model.js`)

No photos. The airway screen is drawn in code. The nerve screen shows pieces of the site's own body
model (`assets/model/human.glb`, BodyParts3D, CC BY 4.0, already credited in the "?" sheet and
`assets/model/LICENSE.txt`): voice box, windpipe, food pipe, airways, heart, spine, brain stem, skull
and skin. The arteries and nerves are tubes drawn in code along the courses the anatomy books give.

### Science per demo

- **airway** — In humans the path of air (nose to windpipe) and the path of food (mouth to food pipe)
  cross in the throat. During a swallow the soft palate lifts to close the nose, the voice box rises,
  the epiglottis folds over its entrance, the vocal folds close and breathing stops for about a second
  (Matsuo & Palmer 2008, "Anatomy and physiology of feeding and swallowing: normal and abnormal",
  *Physical Medicine and Rehabilitation Clinics of North America* 19:691–707). Food that enters the
  windpipe sets off a cough. In toothed whales the voice box is drawn out into a tube ("goose-beak")
  that reaches up into the nasal passage and is held there by a ring of muscle, so air and food never
  share a space; food passes on both sides of it (Reidenberg & Laitman 1987, "Position of the larynx
  in Odontoceti (toothed whales)", *The Anatomical Record* 218:98–106). The Perfect side puts that plan
  in a human head. It is a diagram of the plan, not a design; the tube would also end speech as we
  make it, which the notes do not discuss (not shown).
- **nerve** — The nerve to the voice box's muscles is a branch of the vagus. It leaves the vagus in the
  chest, hooks under the aortic arch on the left and under the subclavian artery on the right, and
  climbs back up the groove between windpipe and food pipe to the voice box (Gray's Anatomy, 41st ed.,
  ch. 28 and 56). The detour is a leftover of the fish body plan, where the nerve ran straight past
  the gill-arch arteries (Dawkins, *The Greatest Show on Earth*, 2009, ch. 11, for the plain account).
  The Perfect side branches beside the voice box, the way the superior laryngeal nerve already does.

### Values used but not shown

| Demo | Value | Used for |
|---|---|---|
| airway | a swallow lasts 2.2 s on screen (slowed down; a real one takes about 1 s) | the story |
| airway | two mouthfuls in the story, at 2.6 s and 6.1 s; the second, hurried one sends a crumb into the windpipe and the cough comes at 9 s | the story. Not a measured rate: eating fast raises the risk, the notes give no number |
| airway | breathing 0.27 breaths a second; the Original's air stops for each swallow, the Perfect's never does | the air dots |
| nerve | the command takes 7.4 s to travel the Original's long route, about 0.05 m/s on screen (a real nerve: tens of m/s) | slow motion, so the two paths can be followed; the Perfect's arrives first at the same speed |
| nerve | the voice box rocks and brightens and rings of sound leave the mouth when the command arrives | the end of the story. Not a measurement |
| nerve | path from brain stem to voice box about 0.37 m (left, Original) and about 0.11 m (Perfect), measured on the model | the "Nerve length" bars, drawn to scale with no number |
| nerve | artery radii 4–12.5 mm, nerve radius 2 mm (thicker than life) | visibility |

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

---

## Ears (`sections/ears.js`)

No photos. The echolocation screen is a scene drawn in code (a courtyard: columns, a tree, a bench, a
ball, a person, a wire fence, a moth). The radiator screen shows the head and shoulders of the site's
own body model (`assets/model/human.glb`, BodyParts3D, CC BY 4.0, already credited) coloured as a heat
camera would show it; the large ears are sheets drawn in code, rooted where the model's ears sit.

### Science per demo

- **echo** — Some blind people find their way by clicking the tongue and listening to the echoes; the
  clicks are a few thousandths of a second long with most energy at 2–4 kHz, and tell them the place,
  size and rough shape of things within a few metres (Thaler & Goodale 2016, "Echolocation in humans:
  an overview", *WIREs Cognitive Science* 7:382–393; Thaler et al. 2017, "Mouth-clicks used by human
  expert echolocators", *PLoS Computational Biology* 13:e1005670). Bats call far above our hearing,
  with short falling chirps, and can avoid wires thinner than a millimetre in the dark (Griffin 1958,
  *Listening in the Dark*); dolphins tell targets apart by fine detail of the echo (Au 1993, *The Sonar
  of Dolphins*). All of it has to be worked out from two pressure traces, one per ear: in blind
  expert echolocators that work is done partly in the visual part of the brain (Thaler, Arnott &
  Goodale 2011, *PLoS ONE* 6:e20162), which is the notes' "Bottleneck: brain processing". The picture
  is what a brain could build from the echoes, not something an ear sees: coarse shapes for the
  Original, fine detail for the Perfect. An echo from a thing d away returns after 2d / 343 m/s.
- **radiator** — An elephant's ears are thin, wide and full of vessels; it sends more blood through
  them when hot and flaps them, and the ears can carry off a large part of its heat (Phillips & Heath
  1992, "Heat exchange by the pinna of the African elephant", *Comparative Biochemistry and Physiology
  A* 101:693–699; Wright 1984, "Why do elephants flap their ears?", *South African Journal of Zoology*
  19:266–269). In people, hard work in the heat ends when the body's core gets too hot, whatever fuel
  is left (González-Alonso et al. 1999, "Influence of body temperature on the development of fatigue
  during prolonged exercise in the heat", *Journal of Applied Physiology* 86:1032–1039): the notes'
  "the real limits are heat and throughput". The colours are a heat-camera palette (dark = cool,
  white = hottest).

### Values used but not shown

| Demo | Value | Used for |
|---|---|---|
| echo | sound slowed about 43 times: 4 m of the scene is heard per second | so the returning echoes can be watched painting the scene |
| echo | walking speed 1.1 m/s; the fence 7 m ahead; the Perfect stops about 0.9 m short of it | the story |
| echo | the Original's picture reaches about 8 m and is blurred to blobs; the fence wires (3 cm thick as drawn) and the moth are missing from it | "coarse" hearing. Not a measured limit of human echolocation |
| echo | click sound: a 2.6 kHz tick of 12 ms (Original); a chirp falling from 9 to 4 kHz (Perfect). Real bat calls are 20 kHz and up, far too high to hear, so the chirp is moved down | the sound of the "Click" button (no sound plays by itself) |
| echo | seven clicks in the story, at 0.1, 3.2, 5, 6.9, 8.6, 10.6 and 12.2 s, and one 1.6 s before it opens | the story; the earlier click's echo is still going out, so the screen does not open black |
| radiator | ear sheet about 10–15 cm from root to rim | the notes give no size |
| radiator | heat scale 0–1 with no unit: the Original climbs to 1, the Perfect levels off near 0.35 | the "Body heat" gauge and the colours. Not measured temperatures |
| radiator | the Original's pace falls by four fifths from 8.4 s; 2.8 steps a second at full pace | the story, the "Pace" gauge |

---

## Gut (`sections/gut.js`)

No photos. Four screens show pieces of the site's own body model (`assets/model/human.glb`,
BodyParts3D, CC BY 4.0, already credited): skin, stomach, small and large intestine, food pipe. The
liver-cell screen is drawn in code.

### Science per demo

- **bigger** — Over weeks of hard effort, people cannot spend more than about 2.5 times their resting
  rate without losing weight, and the limit is how much the gut can take up, not the muscles (Thurber
  et al. 2019, "Extreme events reveal an alimentary limit on sustained maximal human energy
  expenditure", *Science Advances* 5:eaaw0341): the notes' "ultra-endurance studies". The body is drawn
  as a glass tank whose fill is its stores of energy; that is a picture, not anatomy.
- **fat** — Fat holds about 9 kcal a gram, carbohydrate about 4, and the body's carbohydrate store
  (glycogen) is kept with about three times its weight in water (Olsson & Saltin 1970, "Variation in
  total body water with muscle glycogen changes in man", *Acta Physiologica Scandinavica* 80:11–18).
  The same energy therefore weighs about eight times as much stored as carbohydrate. People already
  keep most of their reserve as fat; the Original side shows the store this change moves away from.
- **vitamin-c** — Most mammals make vitamin C from glucose in the liver. In people the gene for the
  last enzyme, L-gulonolactone oxidase (GULO), is broken (Nishikimi et al. 1994, "Cloning and
  chromosomal mapping of the human nonfunctional gene for L-gulono-gamma-lactone oxidase", *Journal of
  Biological Chemistry* 269:13685–13688). Vitamin C is needed to cross-link collagen; without it
  collagen is weak, which is scurvy (Peterkofsky 1991, "Ascorbate requirement for hydroxylation and
  secretion of procollagen", *American Journal of Clinical Nutrition* 54:1135S–1140S).
- **power** — Working muscle turns only about a fifth to a quarter of its energy into movement; the
  rest is heat (Coyle et al. 1992, "Cycling efficiency is related to the percentage of type I muscle
  fibers", *Medicine & Science in Sports & Exercise* 24:782–788), and hard work ends when the core gets
  too hot (González-Alonso et al. 1999, *Journal of Applied Physiology* 86:1032–1039; Wendt, van Loon &
  van Marken Lichtenbelt 2007, "Thermoregulation during exercise in the heat", *Sports Medicine*
  37:669–682). The colours are a heat-camera palette (dark = cool, white = hottest).
- **supply** — Arithmetic from the notes: the same stores, spent ten times as fast, last a tenth as
  long.

### Values used but not shown

| Demo | Value | Used for |
|---|---|---|
| bigger, supply | the bars have ten pieces; one piece is the resting rate, ten is the notes' 10x | "Energy spent" and "Taken in" |
| bigger | the Original takes in 2.5 pieces of the 10 it spends (both numbers are the notes'); the Perfect takes in all 10 | the story |
| bigger | the Perfect's stomach and intestines are drawn 1.2 times as large | the notes give no size |
| bigger | four meals, at 0.9, 3.6, 6.3 and 9 s; the Original's stores fall from about four fifths to an eighth | the story |
| supply | two meals, then the food stops at 4.2 s; the Perfect's stores are gone by 11.6 s, the Original's have lost a tenth as much | the story |
| fat | weight carried for the same energy: 0.95 of the bar as carbohydrate, 0.11 as fat (about 8 to 1) | the "Weight carried" bar and the swollen body |
| fat | the belly, hips and thighs swell by up to 5 cm (carbohydrate) or 4 mm (fat) | the picture of bulk. Not a measured body shape |
| fat | eleven stairs of 17 cm; the heavy climber's pace falls by about three quarters from 6.4 s | the story |
| vitamin-c | the line is drawn with four enzymes; the real pathway has more steps | the picture |
| vitamin-c | a new piece every 1 s | the story |
| power | heat made: 1 piece of 10 at rest, 10 at full effort (the notes' 10x) | the "Heat made" bar |
| power | heat shed tops out at 5.5 pieces of 10 | the "Heat shed" bar. Not a measured limit: the notes say only that heat is the limit |
| power | heat scale 0–1 with no unit; breathing 0.25 a second at rest, about 1 at full effort; 1.5 leg strokes a second | the colours, the chest and the rocking trunk |

---

## Skin (`sections/skin.js`, `sections/skin/*.js`)

The body is the site's own anatomical model (its skin surface, given a skeleton). All else is drawn in code.

### Photos

Cropped to a square and recompressed (JPEG). No credit line is required; none is shown.

| File | Used in | Source | Author | Licence |
|---|---|---|---|---|
| `assets/sections/skin/rock.jpg` | color | https://polyhaven.com/a/aerial_rocks_02 | Rob Tuytel (Poly Haven) | CC0 |
| `assets/sections/skin/sand.jpg` | color | https://commons.wikimedia.org/wiki/File:Rippled_wavy_beach_sand_seamless_ground_texture.jpg | Sisters.seamless | CC0 |
| `assets/sections/skin/coral.jpg` | color | https://commons.wikimedia.org/wiki/File:Galaxea_coral_Saipan_2022.png | NOAA Fisheries / Raymond Boland | Public domain (U.S. federal work) |

### Science

- **color** — Octopus and other cephalopods change color with elastic pigment sacs (yellow, red, brown to
  black), each pulled open by a ring of tiny muscles, over layers that reflect light (Messenger 2001,
  "Cephalopod chromatophores", *Biological Reviews* 76:473–528; Hanlon 2007, "Cephalopod dynamic
  camouflage", *Current Biology* 17:R400–R404). Simplified: the skin copies the photo under it point by
  point, while a real animal picks one of a few pattern types; how it would know the colors is left out.
- **sweat** — Sweat cools only where it evaporates; what drips off is wasted, and a wetter, more evenly
  covered skin loses more heat (Candas, Libert & Vogt 1979, "Human skin wettedness and evaporative
  efficiency of sweating", *Journal of Applied Physiology* 46:522–528). The notes only say "better", so
  the Perfect side is one reading: more, smaller glands and a thin even film. Block not to scale.
- **lateral** — Fish feel water flow with organs on the skin: hair cells of two opposite directions
  under a jelly cap that the flow bends (Bleckmann & Zelick 2009, "Lateral line system of fish",
  *Integrative Zoology* 4:13–25; Coombs & van Netten 2005, in *Fish Physiology* vol. 23). The wake is a
  flat field of spreading (Lamb–Oseen) vortices; its drift to the arm and its slow fade are staged.
  Original shows no reaction; ordinary skin does feel strong water movement.
- **photosynthesis** (trade-off) — Plants store at most about five percent of sunlight (Zhu, Long & Ort
  2008, *Current Opinion in Biotechnology* 19:153–159, give a 4.6 percent limit for C3 and 6 percent for
  C4 crops). Areas and the level in the body are computed from the values below. The field is counted as
  fully lit; leaves have their own height only to look like leaves.

### Values used but not shown

| Demo | Value | Used for |
|---|---|---|
| color | sacs 1.4–2.2 mm apart, opening from 9 to 56 percent of that; skin follows the floor with half a second's delay | close-up, color change |
| sweat | 3 large glands against 8 smaller ones across the cut | how much skin is wetted |
| sweat | a stride rate of 1.32 a second; the Original runner slows and stops | the runner |
| lateral | 13 swirls, one every 0.3 s; core 3 cm, growing 0.7 cm a second; 9 organs on the forearm and hand | wake, sense organs |
| photosynthesis | skin 1.8 square meters (1.0 by 1.8), half of it lit; sunlight 200 W a square meter (day and night averaged); 5 percent kept: 9 W | sheet, level in the body |
| photosynthesis | rest 100 W (10 square meters of lit leaf); hard work 1000 W (100 square meters) | leaf field |

---

## Arms and legs (`sections/limbs.js`, `sections/limbs/kit.js`, `sections/limbs/regen.js`, `sections/limbs/electro.js`)

The arm and hand are the site's own anatomical model (skin, arm bones, hand bones), read through the
Brain section's stage and helpers (`sections/brain/model.js`, `tube.js`, `anat.js`). No photos. What
grows or is added (clot, scar, bud, new bone, tendon, nail, muscle, cell stacks, nerve, lamp) is drawn in
code as lit round bodies placed on the model's measured bones.

### Science

- **regen** — An axolotl closes a limb wound with skin within hours, forms a bud of dividing cells (the
  blastema) under it, and rebuilds the missing part from the stump outward; the new skeleton is laid down
  as cartilage and then turns to bone, and the bud's cells mostly keep to their own tissue type (Kragl et
  al. 2009, "Cells keep a memory of their tissue origin during axolotl limb regeneration", *Nature*
  460:60–65; Tanaka 2016, "The molecular and cellular choreography of appendage regeneration", *Cell*
  165:1598–1608). A human finger cut through its middle bone heals with a scar. Simplified: weeks pass in
  seconds; cells are drawn far larger than life and as one kind; nerves and blood vessels are left out;
  the order shown is bone (as cartilage first), tendon, skin, nail. A finger has tendons and no muscle of
  its own, so no muscle is drawn. The pane of glass is a staging device for "the finger is whole again".
- **electro** — The electric eel's organ is built from electrocytes, flat cells that developed from
  muscle and lie stacked in long rows. Each has a nerve on one face only; when the nerve fires, that face
  switches while the other does not, so the cell becomes a small battery, and the cells of a row add up
  in series (Keynes & Martins-Ferreira 1953, "Membrane potentials in the electroplates of the electric
  eel", *Journal of Physiology* 119:315–351; Gallant et al. 2014, "Genomic basis for the convergent
  evolution of electric organs", *Science* 344:1522–1525). Simplified: 30 thick cells a stack where an
  eel has thousands of thin ones; the first discharge is drawn out over seconds (a real one lasts a few
  thousandths of a second); the lamp is a sign that current flows, with the return path left out; where
  in a human forearm such an organ would sit is a guess. The screen makes no claim about what the
  discharge is for. Muscle (Original) only contracts: its fibers lie side by side, so nothing adds up.
- **risk** (trade-off) — Regrowing a part means letting grown cells divide again, and the same brakes
  that stop that also stop tumors (Pomerantz & Blau 2013, "Tumor suppressors: enhancers or suppressors of
  regeneration?", *Development* 140:2502–2512). Salamanders themselves get few tumors (Oviedo & Beane
  2009, "Regeneration: the origin of cancer or a possible cure?", *Seminars in Cell & Developmental
  Biology* 20:557–564), so the screen shows the risk the notes name, not a measured rate. Simplified:
  one cell, doubling about twice a second, with a clump as wide as the finger within the story; cells
  and clump are not to scale.

### Values used but not shown

| Demo | Value | Used for |
|---|---|---|
| regen, risk | left index finger, cut through the middle of its middle bone; 34 mm lost and regrown; finger 7.8 mm in radius | the cut, the new part |
| regen | cut at 1.1 s; clot by 4.7 s; scar 5.4 to 8.8 s; regrowth 5.3 to 9.3 s; elbow from 0.12 to 1.0 rad; touch at 12.2 s | story clock |
| regen, risk | 170 cells in the bud, each 0.4 mm in radius | dividing cells |
| electro | elbow bent 1.9 rad; three muscle bellies or three stacks of 30 cells, 16.5 cm long | forearm |
| electro | cells switch at 3.6 s; the sum runs up the stacks from 4 to 6.6 s; discharges at 7.8, 9.3 and 10.6 s | story clock |
| electro | the Original voltage bar reaches one thirtieth of full | voltage bar |
| risk | the cell turns at 4.7 s; its line doubles every 0.52 s up to 150 cells; clump up to 7.5 mm in radius | the clump |

---

## Every cell (`sections/cells.js`, `sections/cells/soft.js`, `sheet.js`, `cancer.js`, `radiation.js`, `longevity.js`, `guards.js`)

Everything is drawn in code; no photos and no model files. A cell is a ball pressed flat where it meets
its neighbors, lit through, with a nucleus hanging inside (`soft.js`); a tissue is a sheet of them that
is simulated once per screen and played back, so a seek always gives the same picture. Guards, repair
crews, damage and waste are points of light inside the cells.

### Science

- **cancer** — Elephants carry 20 copies of TP53 where people carry one, and their cells answer DNA
  damage by killing themselves far more readily (Abegglen et al. 2015, "Potential mechanisms for cancer
  resistance in elephants and comparative cellular response to DNA damage in humans", *JAMA*
  314:1850–1860; Sulak et al. 2016, "TP53 copy number expansion is associated with the evolution of
  increased body size and an enhanced DNA damage response in elephants", *eLife* 5:e11994). Naked mole
  rat cells make very long hyaluronan that fills the space between them, and stop dividing at a much
  lower density than mouse or human cells (Tian et al. 2013, "High-molecular-mass hyaluronan mediates the
  cancer resistance of the naked mole rat", *Nature* 499:346–349; Seluanov et al. 2009,
  "Hypersensitivity to contact inhibition provides a clue to cancer resistance of naked mole-rat", *PNAS*
  106:19352–19357). Simplified: a guard is one point of light, where p53 is a protein present in
  thousands of copies whose amount rises after damage; months of growth pass in seconds; the lump is a
  few dozen cells; the gel is drawn as separate strands.
- **radiation** — Most of the harm radiation does to DNA comes through reactive particles (hydroxyl
  radicals) it makes from the water around the DNA; two strand breaks close together cut the helix, the
  break a cell most often fails to mend. Dsup, a protein found in the tardigrade *Ramazzottius
  varieornatus*, binds along chromatin and shields the DNA; human cells made to produce it took about
  half the X-ray damage and kept dividing (Hashimoto et al. 2016, "Extremotolerant tardigrade genome and
  improved radiotolerance of human cultured cells by tardigrade-unique protein", *Nature Communications*
  7:12808; Chavez et al. 2019, "The tardigrade damage suppressor protein binds to nucleosomes and
  protects DNA from hydroxyl radicals", *eLife* 8:e47682). Simplified: bare DNA is shown, without the
  spools it is wound on; the helix has the right turn and grooves but each piece is one ball or rod; a
  bead is one stretch of protein; the coat stops every particle in view; one cut helix stands for the
  whole dose a cell takes before it kills itself. No dose is named.
- **longevity** — The long-lived animals in the notes share better upkeep rather than one trick: the
  bowhead whale has changes in genes for DNA repair and the cell cycle (Keane et al. 2015, "Insights
  into the evolution of longevity from the bowhead whale genome", *Cell Reports* 10:112–122); the
  Greenland shark is the longest-lived vertebrate known (Nielsen et al. 2016, "Eye lens radiocarbon
  reveals centuries of longevity in the Greenland shark", *Science* 353:702–704); long-lived bats keep
  their chromosome ends and repair genes working into old age (Foley et al. 2018, "Growing old, yet
  staying young: the role of telomeres in bats' exceptional longevity", *Science Advances* 4:eaao0926).
  Simplified: "damage" is a break in the DNA and "waste" a clump of spoiled protein, each one point of
  light; a "repair crew" stands for every repair and clean-up system at once; how much better the
  Perfect's upkeep is (six fast crews for one slow one) is a staging choice, not a measured figure. No
  ages or lifespans are shown.
- **guards** (trade-off) — Mice with an over-active p53 get far fewer tumors and age early: thin skin,
  lost muscle and bone, slow healing, a shorter life (Tyner et al. 2002, "p53 mutant mice that display
  early ageing-associated phenotypes", *Nature* 415:45–53; Campisi 2003, "Cancer and ageing: rival
  demons?", *Nature Reviews Cancer* 3:339–349). Later work found that extra p53 under its normal control
  need not age an animal, so the screen shows the trade-off the notes name, not a law. Simplified: the
  two patches are one tissue with the guards set to two extremes; "strict" removes every damaged cell
  and replaces none; aging is drawn as cells that dull, shrink and sink.

### Values used but not shown

| Demo | Value | Used for |
|---|---|---|
| cancer | 1 guard in a nucleus, or 20 | Original, Perfect |
| cancer | first error at 1.5 s, guards gather at 3.6 s, the cell is gone by 7.6 s; second error at 8.1 s; lumps of 34 and 20 cells, or the second line stops at 4 | story clock |
| radiation | 56 steps of helix, 34.3 degrees a step; hits at 6.6, 7.0, 7.4, 8.3, 8.9 and 9.5 s; the cut opens from 7.4 s between steps 22 and 23 | the DNA |
| radiation | four nuclei struck outside, at 0.6, 1.25, 1.9 and 2.7 s; the camera is inside from 4.7 to 11.0 s; the cell dies from 11.7 s, or divides at 12.2 s | story clock |
| longevity | 9 to 14 faults a cell between 2.5 and 13.1 s, half in the DNA; 1 crew taking 3.4 s a repair, or 6 taking 0.8 s; about a quarter of the Original cells are lost from 9.8 s | faults and repair |
| longevity | the light goes round twice between 2.6 and 13.8 s | the years |
| guards | 1 guard in a cell, or 12; lax damage at 0.9 and 1.6 s, lumps of 22 and 9 cells; strict damage at eight cells from 7.9 to 12.0 s, each gone 2.7 s later | story clock |
