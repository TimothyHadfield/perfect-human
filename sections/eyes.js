// Eyes: one visual per change in data/parts.js (docs/sections-plan.md is the contract).
// Titles and captions are Tim's lines, word for word. Every number that reaches the screen is in his
// notes; the values that only drive a picture are listed in docs/visual-sources.md.

const Q = new URL(import.meta.url).search;
const photo = await import('./eyes/photo.js' + Q);
const globe = await import('./eyes/globe.js' + Q);
const scenes = await import('./eyes/scenes.js' + Q);

const READ = 'Flexible lens: no reading glasses with age.';       // the page being read is Tim's own line

/* ================= the list ================= */
export const demos = [
  {
    id: 'blind-spot', title: 'Octopus-style retina with no blind spot.',
    caption: { original: 'The retina has a blind spot.' }, borrowed: ['Octopus'],
    labels: ['Look', 'Eye', 'Retina', 'Seen'],
    mount: globe.blindSpot,
  },
  {
    id: 'acuity', title: 'Raptor-density fovea and double foveas: ~2–3x human acuity.',
    caption: { perfect: 'Bottleneck: brain processing. ~1/3 of cortex already does vision.' }, borrowed: ['Raptors'],
    labels: ['Field', 'Dive', 'Cells', 'Seen'],
    mount: photo.acuity,
  },
  {
    id: 'flicker', title: 'Flicker detection >100 Hz, like flies and birds.',
    caption: { original: 'Flicker detection: ~60 Hz.' }, borrowed: ['Flies and birds'],
    labels: ['Slow', 'Faster', 'Fused', 'Ball', 'Speed', '60 Hz', '100 Hz', 'Slow motion'],
    mount: scenes.flicker,
  },
  {
    id: 'lens', title: 'Flexible lens: no reading glasses with age.',
    caption: { original: 'Reading glasses with age.' }, borrowed: ['Birds and divers'],
    labels: ['Years', 'Near', 'Focus', 'Read', READ],
    mount: globe.flexLens(READ),
  },
  {
    id: 'uv', title: 'A fourth (UV) cone with oil droplets, plus polarization vision.',
    caption: { perfect: 'The brain adapts well: mice given a human color receptor gene learned new colors.' }, borrowed: ['Birds', 'Insects', 'Octopus'],
    labels: ['Bee', 'UV', 'Water', 'Clear'],
    mount: photo.uv,
  },
  {
    id: 'night', title: 'Night vision: tapetum lucidum, rod-heavy retina, color at night.',
    borrowed: ['Cat', 'Owl', 'Gecko'],
    labels: ['Dusk', 'Dark', 'Mirror', 'Seen'],
    mount: photo.night,
  },
  {
    id: 'underwater', title: 'Underwater focus.',
    borrowed: ['Moken children and seals'],
    labels: ['Air', 'Dive', 'Focus', 'Reef'],
    mount: photo.underwater,
  },
  {
    id: 'options', title: 'Options: a ~340° field, independent eyes, or split air/water eyes.',
    caption: { perfect: 'A ~340° field or independent eyes cost depth perception.' }, borrowed: ['Pigeon', 'Chameleon', 'Anableps'],
    labels: ['Field', 'Behind', 'Throw', 'Option', '~340°', 'Independent', 'Air/water', 'One eye', 'Both eyes', 'From air', 'From water'],
    mount: scenes.options,
  },
  {
    id: 'mantis', title: 'The mantis shrimp has ~12 receptor types but is worse at telling similar colors apart.',
    caption: 'So brain processing matters more than receptor count.', sides: false,
    help: 'Which bead is the odd one? Tap it.',
    labels: ['Beads', 'Answer', 'Verdict', 'Odd one?', 'Different', 'Same', 'Human', 'Mantis shrimp'],
    mount: scenes.mantis,
  },
];
