// Brain: one visual per change in data/parts.js, then its trade-offs (docs/sections-plan.md is the contract).
// Titles and captions are Tim's lines, word for word. Every number that reaches the screen is in his
// notes; the values that only drive a picture are listed in docs/visual-sources.md.

const Q = new URL(import.meta.url).search;
const flow = await import('./brain/flow.js' + Q);
const micro = await import('./brain/micro.js' + Q);
const think = await import('./brain/think.js' + Q);

export const demos = [
  {
    id: 'density', title: 'Crow-density neurons: ~2x our 86 billion in the same space.',
    borrowed: ['Parrots and crows'],
    help: 'Drag to move the slide. Focus deeper to see the cells behind.',
    labels: ['Focus', 'Shallow', 'Deep', '86 billion', '~2x'],
    mount: micro.density,
  },
  {
    id: 'myelin', title: 'Shrimp-style myelin: fast signals through thin fibers.',
    borrowed: ['Shrimp'],
    labels: ['Fiber', 'Thick', 'Thin', 'Axon', 'Myelin', 'Same space', 'Signal speed'],
    mount: micro.myelin,
  },
  {
    id: 'organs', title: 'Processing in the sense organs.',
    caption: { original: '~1/3 of the cortex already does vision.' }, borrowed: ['Octopus'],
    help: 'Tap the eye, the ear or the nose.',
    labels: ['Input', 'Quiet', 'Busy', 'Raw signal', 'Processed'],
    mount: flow.organs,
  },
  {
    id: 'cooling', title: 'A brain cooling system.',
    caption: { original: 'Neurons fail around 40°C.' }, borrowed: ['Gazelle'],
    labels: ['Effort', 'Rest', 'Hard run', 'Body', 'Brain', '40°C', 'Carotid rete'],
    mount: flow.cooling,
  },
  {
    id: 'power', title: 'Roughly 2–3x processing power.',
    help: 'Both brains search the same maze. Tap the maze to move the goal.',
    labels: ['Original', 'Perfect'],
    mount: think.power,
  },
  {
    id: 'wiring', title: 'Wiring grows faster than neurons, so big brains get slower and less connected.',
    sides: false,
    labels: ['Neurons', 'Few', 'Many', 'Wiring', 'Two steps away'],
    mount: think.wiring,
  },
  {
    id: 'noise', title: 'Hard limit: ion channel noise below ~0.1 µm fiber diameter.',
    sides: false,
    labels: ['Fiber', 'Thick', 'Thin', '~0.1 µm', 'Signal', 'Noise', 'Ion channels', 'Sent', 'Arrives'],
    mount: micro.noise,
  },
  {
    id: 'heat', title: 'Hard limit: heat density. A compact brain needs dedicated cooling.',
    sides: false,
    labels: ['Neurons', '86 billion', '~2x', 'Cooling', 'Brain', '40°C'],
    mount: flow.heat,
  },
];
