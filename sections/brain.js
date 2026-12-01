// Brain: one animated story per change in data/parts.js, then its trade-offs (docs/story-plan.md and
// docs/sections-plan.md are the contract). Titles and captions are Tim's lines, word for word. Every
// number that reaches the screen is in his notes; the values that only drive a picture are listed in
// docs/visual-sources.md.

const Q = new URL(import.meta.url).search;
const head = await import('./brain/head.js' + Q);
const flow = await import('./brain/flow.js' + Q);
const micro = await import('./brain/micro.js' + Q);
const nerve = await import('./brain/nerve.js' + Q);
const think = await import('./brain/think.js' + Q);

export const demos = [
  {
    id: 'skull', title: 'Slightly larger skull, while still looking human.',
    caption: { original: '~1,350 cc, with 86 billion neurons.', perfect: 'Hard limit: head size at birth (wider pelvis, or babies born less developed).' },
    borrowed: ['Dolphins and whales'],
    help: 'Drag to turn the head.',
    labels: ['Head', 'Skull', 'Brain', 'Outline'],
    mount: head.skull,
  },
  {
    id: 'density', title: 'Crow-density neurons: ~2x our 86 billion in the same space.',
    borrowed: ['Parrots and crows'],
    labels: ['Brain', 'One cube', 'Count', 'Firing', '86 billion', '~2x'],
    mount: micro.density,
  },
  {
    id: 'myelin', title: 'Shrimp-style myelin: fast signals through thin fibers.',
    borrowed: ['Shrimp'],
    help: 'Fire sends the signal down both fibers again.',
    labels: ['Thin fiber', 'Race', 'Muscle', 'Fire', 'Axon', 'Myelin'],
    mount: nerve.myelin,
  },
  {
    id: 'organs', title: 'Processing in the sense organs.',
    caption: { original: '~1/3 of the cortex already does vision.' }, borrowed: ['Octopus'],
    labels: ['Senses', 'Signals', 'Load', 'Raw signal', 'Processed'],
    mount: flow.organs,
  },
  {
    id: 'cooling', title: 'A brain cooling system.',
    caption: { original: 'Neurons fail around 40°C.' }, borrowed: ['Gazelle'],
    labels: ['Rest', 'Hard run', 'Hot blood', '40°C', 'Body', 'Brain', 'Carotid rete'],
    mount: flow.cooling,
  },
  {
    id: 'power', title: 'Roughly 2–3x processing power.',
    help: 'Both brains do the same jigsaw. Drag to turn the brain.',
    labels: ['Puzzle', 'Search', 'Solved'],
    mount: think.power,
  },
  {
    id: 'grow', title: 'Adding major senses means ~30–50% more cortex: about 1,800–2,000 cc.',
    caption: 'Neanderthals had ~1,500 cc.',
    sides: false,
    labels: ['Senses today', 'New senses', 'Skull gives', '~1,350 cc', '1,800–2,000 cc'],
    mount: head.grow,
  },
  {
    id: 'wiring', title: 'Wiring grows faster than neurons, so big brains get slower and less connected.',
    sides: false,
    labels: ['Small brain', 'More neurons', 'Late', 'Neurons', 'Wiring', 'Two steps away'],
    mount: think.wiring,
  },
  {
    id: 'noise', title: 'Hard limit: ion channel noise below ~0.1 µm fiber diameter.',
    sides: false,
    labels: ['Thick fiber', 'Thinner', 'Fires alone', '~0.1 µm', 'Signal', 'Noise', 'Ion channels', 'Sent', 'Arrives'],
    mount: nerve.noise,
  },
  {
    id: 'heat', title: 'Hard limit: heat density. A compact brain needs dedicated cooling.',
    sides: false,
    labels: ['Normal', 'Doubled', 'Too hot', 'Cooled', 'Brain', '40°C'],
    mount: head.heat,
  },
];
