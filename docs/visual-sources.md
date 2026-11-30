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

## Eyes (`sections/eyes.js`, `sections/eyes/eye.js`, `sections/eyes/photo.js`)

### Photos

All were downloaded from Wikimedia Commons, cropped and recompressed (JPEG). No credit line is
required by any of these licences; none is shown on the site.

| File | Used in | Source | Author | Licence |
|---|---|---|---|---|
| `assets/sections/eyes/valley.jpg` | acuity | https://commons.wikimedia.org/wiki/File:Leutasch_Kirchplatzl_pano.jpg | Dirk Schmidt | CC0 |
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
| blind-spot | optic disc at 15° from the centre of gaze, about 3° half-width | where the dot vanishes |
| acuity | 5.0 vs 2.0 photo pixels per receptor (a factor of 2.5; the notes say ~2–3x) | sharpness of each side |
| flicker | fusion at 60 Hz (in the notes) vs 140 Hz; slider range 10–160 Hz; on-screen rate 0.7–2.1 flashes a second | when the lamp looks steady |
| lens | focus needed 4.6 to 0.25 dioptres by distance; focus available 12 down to 0.7 dioptres with age (Original), 12 at every age (Perfect) | blur of the page |
| uv | bullseye radius 0.27–0.36 of the flower; glare strength 0.36–0.8 | false-colour UV pattern, glare |
| night | brightness at the darkest setting 0.17 (Original) vs 0.66 (Perfect); gamma 0.62 | how much is seen |
| underwater | blur radius 13 px below the waterline (Original) | blur |
| options | each human eye about 155° with 120° shared; side-facing eyes 182° each with a 24° overlap in front; independent eyes 160° each | the field map |
| mantis | 3 nm (human) vs 22 nm (mantis shrimp) apart before two colours look different; receptor peaks 420/534/564 nm; twelve peaks 25 nm apart | "Same" or "Different" |

---

## Lungs (`sections/lungs.js`)

No photos: everything is drawn in code.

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
| one-way | breathing rate 0.11–0.5 breaths a second | the "Breathing" slider |
| one-way | 60 particles per breath | drawing density |
| one-way | about a fifth of each air sac's air leaves per breath (Original) | how slowly used air clears |
| one-way | half of each breath goes to the rear air sac, half straight through the lung (Perfect) | the two-breath path |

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
| echo | seven clicks in the story, at 0.1, 3.2, 5, 6.9, 8.6, 10.6 and 12.2 s | the story |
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
| vitamin-c | a new piece every 1.25 s | the story |
| power | heat made: 1 piece of 10 at rest, 10 at full effort (the notes' 10x) | the "Heat made" bar |
| power | heat shed tops out at 5.5 pieces of 10 | the "Heat shed" bar. Not a measured limit: the notes say only that heat is the limit |
| power | heat scale 0–1 with no unit; breathing 0.25 a second at rest, about 1 at full effort; 1.5 leg strokes a second | the colours, the chest and the rocking trunk |
