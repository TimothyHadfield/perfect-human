// All of the site's content. One entry per body part, in the order of docs/v1-plan.md.
//
// 2026-11-29: every fact, number and animal here comes from Tim's notes (docs/source-notes.md):
// "Facts and wording come from Tim's notes. Don't add science claims he hasn't written or approved."
// Where the notes say nothing for a field (what the knee is like today, how the spine is redesigned)
// the list is left short or empty and the page hides the empty section. tests/data.test.mjs checks
// that every number and every animal below is in the notes.

// From the notes' CONTEXT line. Shown when nothing is picked and in the help sheet.
export const INTRO = 'An ideal human body, designed from abilities that exist elsewhere in biology. The real limits come from physics and chemistry, not from what evolution happened to produce.';

// The notes' FRAMEWORK (3 tiers).
export const TIERS = { 1: 'Fix a design flaw', 2: 'Borrowed from animals', 3: 'Pushed to the physical limit' };

export const PARTS = [
  {
    id: 'brain', name: 'Brain',
    tiers: [2, 3],
    summary: 'A compact, cooled brain with roughly 2–3x processing power.',
    today: [
      '~1,350 cc, with 86 billion neurons.',
      'Neanderthals had ~1,500 cc.',
      '~1/3 of the cortex already does vision.',
      'Neurons fail around 40°C.',
    ],
    perfect: [
      'Slightly larger skull, while still looking human.',
      'Crow-density neurons: ~2x our 86 billion in the same space.',
      'Shrimp-style myelin: fast signals through thin fibers.',
      'Processing in the sense organs.',
      'A brain cooling system.',
      'Roughly 2–3x processing power.',
    ],
    borrowed: [
      { animal: 'Parrots and crows', what: '~2x primate neuron density' },
      { animal: 'Shrimp', what: 'myelin: fast signals through thin fibers' },
      { animal: 'Octopus', what: 'processing in the sense organs (2/3 of its neurons are in the arms)' },
      { animal: 'Dolphins and whales', what: 'deeper folding' },
      { animal: 'Gazelle', what: 'carotid rete (brain cooling)' },
    ],
    tradeoffs: [
      'Adding major senses means ~30–50% more cortex: about 1,800–2,000 cc.',
      'Wiring grows faster than neurons, so big brains get slower and less connected.',
      'Hard limit: ion channel noise below ~0.1 µm fiber diameter.',
      'Hard limit: heat density. A compact brain needs dedicated cooling.',
      'Hard limit: head size at birth (wider pelvis, or babies born less developed).',
    ],
  },
  {
    id: 'eyes', name: 'Eyes',
    tiers: [1, 2],
    summary: 'Sharper, faster vision with no blind spot.',
    today: [
      'The retina has a blind spot.',
      'Flicker detection: ~60 Hz.',
      'Reading glasses with age.',
    ],
    perfect: [
      'Octopus-style retina with no blind spot.',
      'Raptor-density fovea and double foveas: ~2–3x human acuity.',
      'Flicker detection >100 Hz, like flies and birds.',
      'Flexible lens: no reading glasses with age.',
      'A fourth (UV) cone with oil droplets, plus polarization vision.',
      'Night vision: tapetum lucidum, rod-heavy retina, color at night.',
      'Underwater focus.',
      'Options: a ~340° field, independent eyes, or split air/water eyes.',
    ],
    borrowed: [
      { animal: 'Octopus', what: 'retina with no blind spot; polarization vision' },
      { animal: 'Raptors', what: 'dense fovea and double foveas' },
      { animal: 'Flies and birds', what: 'high flicker detection' },
      { animal: 'Birds and divers', what: 'lens flexibility' },
      { animal: 'Birds', what: 'fourth (UV) cone with oil droplets' },
      { animal: 'Insects', what: 'polarization vision' },
      { animal: 'Cat', what: 'tapetum lucidum' },
      { animal: 'Owl', what: 'rod-heavy retina' },
      { animal: 'Gecko', what: 'color night vision' },
      { animal: 'Pigeon', what: '~340° field' },
      { animal: 'Chameleon', what: 'independent eyes' },
      { animal: 'Anableps', what: 'split air/water eyes' },
      { animal: 'Moken children and seals', what: 'underwater focus' },
    ],
    tradeoffs: [
      'The mantis shrimp has ~12 receptor types but is worse at telling similar colors apart.',
      'So brain processing matters more than receptor count.',
      'A ~340° field or independent eyes cost depth perception.',
      'Bottleneck: brain processing. ~1/3 of cortex already does vision.',
      'The brain adapts well: mice given a human color receptor gene learned new colors.',
    ],
  },
  {
    id: 'senses', name: 'Extra senses',
    tiers: [2],
    summary: 'Senses beyond sight, borrowed from animals.',
    today: [],
    perfect: [
      'Infrared through the TRPA1 channel.',
      'Magnetoreception.',
      'Electroreception.',
      'Whiskers that track wakes.',
      'Desert ant navigation.',
      'Cat righting reflex.',
      'Also echolocation (Ears) and flow sensing (Skin).',
    ],
    borrowed: [
      { animal: 'Pit viper', what: 'infrared via TRPA1 channel' },
      { animal: 'Birds', what: 'magnetoreception (cryptochrome)' },
      { animal: 'Sharks and platypus', what: 'electroreception' },
      { animal: 'Seals', what: 'whiskers tracking wakes' },
      { animal: 'Desert ant', what: 'navigation' },
      { animal: 'Cat', what: 'righting reflex' },
    ],
    tradeoffs: [
      'Bottleneck: brain processing.',
      'Adding major senses means ~30–50% more cortex.',
      'The brain adapts well to new inputs.',
    ],
  },
  {
    id: 'ears', name: 'Ears',
    tiers: [2],
    summary: 'Echolocation hearing, and ears that work as radiators.',
    today: [
      'Blind humans already echolocate by clicking.',
    ],
    perfect: [
      'Echolocation, like bats and dolphins.',
      'Elephant-ear radiators for heat.',
    ],
    borrowed: [
      { animal: 'Bats and dolphins', what: 'echolocation' },
      { animal: 'Elephant', what: 'ear radiators' },
    ],
    tradeoffs: [
      'Bottleneck: brain processing.',
      'Why radiators: the real limits are heat and throughput.',
    ],
  },
  {
    id: 'throat', name: 'Throat',
    tiers: [1],
    summary: 'Two design flaws in the neck, fixed.',
    today: [
      'Airway and food pipe are not separate.',
    ],
    perfect: [
      'Airway separate from the food pipe, as in whales.',
      'Recurrent laryngeal nerve rerouted.',
    ],
    borrowed: [
      { animal: 'Whales', what: 'separate airway and food pipe' },
    ],
    tradeoffs: [],
  },
  {
    id: 'lungs', name: 'Lungs',
    tiers: [2],
    summary: 'One-way lungs, like a bird\'s.',
    today: [],
    perfect: [
      'One-way bird lungs.',
    ],
    borrowed: [
      { animal: 'Birds', what: 'one-way lungs' },
    ],
    tradeoffs: [
      'Oxygen and blood delivery must scale too.',
    ],
  },
  {
    id: 'gut', name: 'Gut',
    tiers: [1, 3],
    summary: 'More fuel in, and vitamin C synthesis restored.',
    today: [
      'The gut caps sustained intake at about 2.5x resting metabolism (ultra-endurance studies).',
      'Vitamin C synthesis is broken (GULO gene).',
    ],
    perfect: [
      'Bigger and more efficient gut.',
      'Fat as dense fuel.',
      'Vitamin C synthesis restored.',
    ],
    borrowed: [],
    tradeoffs: [
      'Food isn\'t the limit: the real limits are heat and throughput.',
      '10x resting metabolism (~1,000 W) equals an elite cyclist at full effort, constantly.',
      'New risk: dependence on a steady food supply.',
    ],
  },
  {
    id: 'spine', name: 'Spine',
    tiers: [1],
    summary: 'One of the human design flaws to fix.',
    // The redesign is ours, from papers, awaiting Tim's OK: docs/spine-plan.md.
    today: [
      'The lower back\'s curve makes its vertebrae slide on each other.',
      'A bent-over lift squeezes a disc to 2.3 MPa, against 0.5 MPa standing.',
      'Discs have no blood supply; their cells live on what seeps in.',
      'Arching far back can crack the lowest vertebra\'s arch.',
    ],
    perfect: [
      'Redesigned spine.',
      'Wider discs, the same height.',
      'More blood vessels at each disc.',
      'Wider-set joints that also interlock.',
    ],
    borrowed: [
      { animal: 'Cow', what: 'more blood vessels behind bigger discs' },
      { animal: 'Armadillo', what: 'extra interlocking joints' },
    ],
    tradeoffs: [
      'The curve stays: it holds the trunk over the hips.',
      'Wider discs bend less.',
      'Bone open to more vessels is weaker.',
      'Interlocking joints make the back stiffer.',
      'Vertebra shape is a balance: ape-like ones herniate more, overshot ones crack more.',
    ],
  },
  {
    id: 'pelvis', name: 'Pelvis',
    tiers: [1],
    summary: 'Where birth and upright walking conflict.',
    today: [
      'A conflict between birth and upright walking.',
      'The front joint opens only about 3 mm.',
      'The pelvic floor holds up the organs, and has to let a head through.',
    ],
    perfect: [
      'Redesigned pelvis.',
      'Front joint that opens at birth, as in guinea pigs: up to 23 mm.',
      'Thicker pelvic floor.',
    ],
    borrowed: [{ animal: 'Guinea pig', what: 'front pelvic joint that opens for birth' }],
    tradeoffs: [
      'Head size at birth is a hard limit: wider pelvis, or babies born less developed.',
      'While the joint is open, walking hurts, and the pelvic floor is easier to injure.',
      'A thicker floor sags less, but birth needs a harder push.',
      'Disputed: energy supply in pregnancy, not the pelvis, may set when birth comes.',
      'Disputed: a wider pelvis may not make walking harder.',
    ],
  },
  {
    id: 'knees', name: 'Knees',
    tiers: [1],
    summary: 'One of the human design flaws to fix.',
    today: [
      'A knee carries about 2.6 times body weight walking, and 3.5 going down stairs.',
      'Worn cartilage does not come back.',
      'Only the outer 10–25% of the meniscus has blood vessels.',
      'A torn cruciate ligament holds no clot, so its ends do not join.',
    ],
    perfect: [
      'Redesigned knees.',
      'Cartilage that grows back, as in lizards and axolotls.',
      'Meniscus with a blood supply all the way in.',
      'Cruciate ligament that clots and knits.',
    ],
    borrowed: [
      { animal: 'Lizard', what: 'joint ends that grow back' },
      { animal: 'Axolotl', what: 'knee joint that grows back' },
    ],
    tradeoffs: [
      'Unproven under our weight: the knee of the axolotl is filled with tissue, ours slides.',
      'New vessels bring nerves, and nerves may bring pain.',
      'Extra scar can stiffen the knee.',
    ],
  },
  {
    id: 'limbs', name: 'Arms and legs',
    tiers: [2, 3],
    summary: 'Axolotl regeneration and eel electrocytes.',
    today: [],
    perfect: [
      'Axolotl-style regeneration.',
      'Eel-style electrocytes.',
    ],
    borrowed: [
      { animal: 'Axolotl', what: 'regeneration' },
      { animal: 'Eel', what: 'electrocytes' },
    ],
    tradeoffs: [
      'Regeneration vs. cancer risk.',
    ],
  },
  {
    id: 'skin', name: 'Skin',
    tiers: [2, 3],
    summary: 'Color-changing skin that sweats better and senses flow.',
    today: [],
    perfect: [
      'Octopus-style color-changing skin.',
      'Better sweating.',
      'Lateral line flow sensing.',
    ],
    borrowed: [
      { animal: 'Octopus', what: 'color-changing skin' },
    ],
    tradeoffs: [
      'Photosynthetic skin is ruled out: not enough surface area for the power needed.',
    ],
  },
  {
    id: 'cells', name: 'Every cell',
    tiers: [2],
    summary: 'Cancer resistance, radiation protection and longevity.',
    today: [],
    perfect: [
      'Cancer resistance: elephant TP53 copies and naked mole rat hyaluronan.',
      'Radiation: the tardigrade Dsup protein.',
      'Longevity like the bowhead whale, Greenland shark and bats.',
    ],
    borrowed: [
      { animal: 'Elephant', what: 'TP53 copies (cancer resistance)' },
      { animal: 'Naked mole rat', what: 'hyaluronan (cancer resistance)' },
      { animal: 'Tardigrade', what: 'Dsup protein (radiation)' },
      { animal: 'Bowhead whale, Greenland shark and bats', what: 'longevity' },
    ],
    tradeoffs: [
      'Cancer suppression vs. aging.',
      'Regeneration vs. cancer risk.',
    ],
  },
];
