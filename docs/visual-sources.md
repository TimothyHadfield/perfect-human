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

## Extra senses (`sections/senses.js`, `sections/senses/views.js`, `sections/senses/fall.js`, `sections/senses/draw.js`, `sections/senses/cam.js`)

No photos and no new assets: every scene is drawn in code. The falling body is the skeleton and the skin
of `assets/model/human.glb` (already credited above), cut into 22 bones at the joints when the screen
opens. Each screen is a story on one clock for both bodies (docs/story-plan.md).

### Science

- **infrared** — Pit vipers, pythons and boas sense radiant heat with a thin membrane in a facial pit;
  its nerve endings carry the TRPA1 channel, which opens when the membrane warms (Gracheva et al. 2010,
  "Molecular basis of infrared detection by snakes", *Nature* 464:1006–1011). The pit works as a pinhole
  camera with few receptors, so the heat picture is soft and coarse (Bakken & Krochmal 2007, *Journal of
  Experimental Biology* 210:2801–2810). Shown: the same night, mouse and reach for both; the Perfect
  side lays a false-colour heat picture over the view, and the inset shows channels opening as the warm
  animal comes near. Simplified: where on the body the organ sits is not shown; the colours are the usual
  thermal-camera palette, not what a snake experiences.
- **magnetic** — Birds read the direction of the planet's field, most likely through a light-driven
  radical-pair reaction in the eye that would lay a pattern over the view, the same at both ends of a
  field line (Ritz, Adem & Schulten 2000, "A model for photoreceptor-based magnetoreception in birds",
  *Biophysical Journal* 78:707–718; Wiltschko & Wiltschko 1972, *Science* 176:62–64). People walking
  with no sun or landmark drift into curves and circles without noticing (Souman et al. 2009, "Walking
  straight into circles", *Current Biology* 19:1538–1542). Shown: a walk toward a hut due north, fog
  closing in; the Original drifts round, the Perfect sees the field's pattern through the fog and keeps
  the line. The pattern's look is a guess based on the Ritz model; nobody knows what a bird sees.
- **electric** — Every animal in water gives off a weak electric field, strongest around the gills and
  mouth and beating with its breathing; sharks, rays and the platypus find buried prey by it alone
  (Kalmijn 1971, "The electric sense of sharks and rays", *Journal of Experimental Biology* 55:371–383;
  Bedore & Kajiura 2013, *Physiological and Biochemical Zoology* 86:298–311; Scheich et al. 1986,
  *Nature* 319:401–402 for the platypus). Shown: the same sweep of a hand over sand with a buried
  flatfish; the Perfect hand has field-sensing pores (as on a shark's snout), feels the field, stops and
  flushes the fish out. Simplified: the field is drawn as a dipole and reaches much farther than in life
  (real detection range is a few tens of centimetres).
- **whiskers** — Harbor seals follow the trail of swirling water a fish leaves, with their whiskers
  alone, tens of seconds after it has passed (Dehnhardt, Mauck, Hanke & Bleckmann 2001, "Hydrodynamic
  trail-following in harbor seals", *Science* 293:102–104; Hanke et al. 2010, *Journal of Experimental
  Biology* 213:2665–2672 for the whisker's wavy shape). Shown: a fish passes a swimmer in murky water
  and is lost from sight; the Original guesses a direction, the Perfect follows the swirls to the fish.
  Simplified: the wake is a row of alternating vortices that slowly widen and fade.
- **ant** — The desert ant *Cataglyphis* keeps a running sum of every turn and step (it counts steps)
  and so can run straight home from the far end of a winding search (Wehner & Wehner 1990, *Ethology
  Ecology & Evolution* 2:27–48; Wittlinger, Wehner & Wolf 2006, "The ant odometer: stepping on stilts
  and stumps", *Science* 312:1965–1967). Shown: the same wandering walk out from a tent; at the turn the
  Perfect holds the line home (the dashed line is the running sum) while the Original searches in loops.
- **righting** — A falling cat turns over with no push from outside: it bends in the middle and turns
  the front and rear halves about their own axes, so the whole body turns while its total spin stays
  zero (Kane & Scher 1969, "A dynamical explanation of the falling cat phenomenon", *International
  Journal of Solids and Structures* 5:663–670; Marey 1894 for the first photographs). Shown: one slip
  from the same height in slow motion; the Original lands on the back, the Perfect bends, turns and
  lands on hands and feet. Simplified: the poses are keyed by hand to follow the bend-and-twist
  description; they are not a physics simulation, and a human spine bends far less than a cat's.
- **also** — Echolocation: a click's echoes give the distance and outline of the near side of things
  (Thaler & Goodale 2016, "Echolocation in humans: an overview", *WIREs Cognitive Science* 7:382–393).
  Flow sensing: the lateral line of fish feels the water a moving animal pushes aside (Bleckmann &
  Zelick 2009, "Lateral line system of fish", *Integrative Zoology* 4:13–25). Shown as one dark pool; the
  full treatments belong to the Ears and Skin parts.
- **cortex** — Each sense has its own stretch of cortex; the picture adds a patch for each new sense and
  grows the whole sheet until it passes today's skull outline. The patches' places for the new senses
  are invented: no human has them. The percentage is from the notes.

### Values used but not shown

| Demo | Value | Used for |
|---|---|---|
| infrared | rocks at 0.44, grass about 0.2, the mouse 0.6–1.0 and the hand about 0.7 on a 0–1 heat scale | the heat picture's colours |
| infrared | the moon is hidden from 3.0 s and back from 8.9 s of the story | when the eye loses, and gets back, the scene |
| magnetic | field dip 65° into the ground; the Original's heading drifts 146° over 6.4 s; the Perfect wobbles by 6° at most | the band in the sky, the curved walk |
| magnetic | walking pace 2.6 units a second; field of view 54° | how fast the ground slides by |
| electric | field strength falls with the cube of distance beyond 0.21 view heights; it pulses 0.73 times a second | where the lines show, the "breathing" beat |
| whiskers | sight reaches 0.17 and whisker feel 0.1 view heights; a swirl fades over 14 s | the "Sight" disc, which swirls light up |
| ant | 6 s out, 1.6 s turning, 6.2 s back | the lengths of the beats |
| righting | start height of the hips 2.25 m; gravity shown at 0.4 m/s² of screen time, then the story at half speed; the turn takes 2.3 s of fall and starts 0.45 s in; spine bend up to 69° | the fall and the reflex |
| also | sound crosses half a pool height a second; an echo stays lit about 3 s; skin sensors answer within 0.1 view heights | click rings, glowing rocks, sensor dots |
| cortex | cortex grows by 40% in area with five new senses (the notes say ~30–50%) | how far the brain outgrows the skull |
