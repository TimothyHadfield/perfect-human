// Extra senses: one animated story per change in data/parts.js (docs/story-plan.md and docs/sections-plan.md).
// Titles and captions are Tim's lines, word for word. Every number that reaches the screen is in his
// notes; the values that only drive a picture are listed in docs/visual-sources.md.
// Each story is the same event for both bodies on one clock, and every drawing is a pure function of that clock.

const Q = new URL(import.meta.url).search;
const views = await import('./senses/views.js' + Q);
const { righting } = await import('./senses/fall.js' + Q);
const { cortex } = await import('./senses/mind.js' + Q);
const { wake, also } = await import('./senses/dive.js' + Q);
const { ant } = await import('./senses/trek.js' + Q);

/* ================= the list ================= */
export const demos = [
  {
    id: 'infrared', title: 'Infrared through the TRPA1 channel.',
    caption: { perfect: 'The brain adapts well to new inputs.' }, borrowed: ['Pit viper'],
    labels: ['Night', 'Dark', 'Strike', 'Caught', 'Heat', 'TRPA1 channel'],
    mount: views.infrared,
  },
  {
    id: 'magnetic', title: 'Magnetoreception.',
    borrowed: ['Birds'],
    labels: ['Set out', 'Fog', 'Blind', 'Clear', 'North'],
    mount: views.magnetic,
  },
  {
    id: 'electric', title: 'Electroreception.',
    borrowed: ['Sharks and platypus'],
    labels: ['Search', 'Found', 'Flushed out'],
    mount: views.electric,
  },
  {
    id: 'whiskers', title: 'Whiskers that track wakes.',
    borrowed: ['Seals'],
    help: 'Drag to look from another side.',
    labels: ['Fish', 'Lost', 'Trail', 'Found'],
    mount: wake,
  },
  {
    id: 'ant', title: 'Desert ant navigation.',
    borrowed: ['Desert ant'],
    help: 'Drag to look from another side.',
    labels: ['Wander', 'Turn', 'Way home'],
    mount: ant,
  },
  {
    id: 'righting', title: 'Cat righting reflex.',
    borrowed: ['Cat'],
    help: 'Drag to look from another side.',
    labels: ['Slip', 'Shoulders', 'Hips', 'Landing', 'Slow motion'],
    mount: righting,
  },
  {
    id: 'also', title: 'Also echolocation (Ears) and flow sensing (Skin).',
    help: 'Drag to look from another side.',
    labels: ['Dark', 'Echolocation', 'Flow sensing'],
    mount: also,
  },
  {
    id: 'cortex', title: 'Adding major senses means ~30–50% more cortex.',
    caption: 'Bottleneck: brain processing.', sides: false,
    help: 'Drag to look from another side.',
    labels: ['Today', 'New senses', 'No room'],
    mount: cortex,
  },
];
