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
