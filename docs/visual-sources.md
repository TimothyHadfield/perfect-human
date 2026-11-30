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
  3:141–150).
- **organs** — About two thirds of an octopus's neurons are in its arms, which work out much of their
  own movement and touch (Hochner 2012, "An embodied view of octopus neurobiology", *Current Biology*
  22:R887–R892). The human routes drawn are the textbook ones: eye to the back of the cortex, ear to
  its side, nose to its underside in front (Kandel et al., *Principles of Neural Science*).
- **cooling** — Gazelles and other antelopes keep the brain cooler than the body on a run: the arteries
  to the brain break up into a net (the carotid rete) lying in venous blood that was cooled in the nose
  (Taylor & Lyman 1972, "Heat storage in running antelopes: independence of brain and body
  temperatures", *American Journal of Physiology* 222:114–117; Mitchell et al. 2002, *Comparative
  Biochemistry and Physiology B* 131:571–585). Humans have no such net. The 40°C line is Tim's.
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
  of the brain's wiring", *Current Biology* 15:1143–1149).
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
| myelin | the signal crosses in 5.4 s (Original, 18 jumps) and 1.5 s (Perfect, 5 jumps); both fibers the same width | the race; drawing values |
| organs | one sorted pulse goes up for every nine raw ones; the lit cortex area is 0.42 times as wide | how little the Perfect brain has to take in |
| cooling | body 37 to 40.6 °C on the run; the net takes up to 2.7 °C off; brain 37.2 to 40.8 (Original) or 38.1 (Perfect) | the thermometers and the colour of the blood |
| cooling | seven strands in the net | drawing |
| power | 24 pieces; Original places 1.13 a second, Perfect 2.82 (2.5 times) | "Roughly 2–3x" |
| grow | four new senses, each +1.65% width of cortex; the skull ends 1.121 times as wide (1,900 / 1,350 cc) | when the skull gives |
| wiring | 24 to 420 neurons, each with its 2 nearest neighbours and one far link; wiring volume as (neurons)^(4/3); message time = path length x brain width + 0.07 s a hop | the bars and the late message |
| noise | the 0.1 µm mark is reached 76% of the way through the thinning; chance openings every 0.37 s | when false spikes begin |
| heat | 37.3 °C at rest, 40.6 with twice the cells, back to 37.6 with cool blood | the thermometer |
