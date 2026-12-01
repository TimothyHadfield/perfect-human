// Knees. Sources, whose line is whose, and what is speculation: docs/pelvis-knees-plan.md.
const Q = new URL(import.meta.url).search;
const from = (file, name) => async (ctx) => (await import('./knees/' + file + Q))[name](ctx);

export const demos = [
  {
    id: 'redesigned', title: 'Redesigned knees.',
    caption: { original: 'A knee carries about 2.6 times body weight walking, and 3.5 going down stairs.', perfect: 'Redesigned knees.' },
    labels: ['Walk', 'Stairs', 'Years', 'Bend', '2.6 ×', '3.5 ×', 'Worn to bone', 'Torn meniscus', 'Cartilage regrows', 'Fed meniscus', 'Speculative', 'Exaggerated', 'Speculative · exaggerated'],
    help: 'Loads were measured in five artificial knees. The redesign is our guess.',
    mount: from('load.js', 'redesigned'),
  },
  {
    id: 'cartilage', title: 'Cartilage that grows back, as in lizards and axolotls.',
    caption: { original: 'Worn cartilage does not come back.', perfect: 'Unproven under our weight: the knee of the axolotl is filled with tissue, ours slides.' },
    borrowed: ['Lizard', 'Axolotl'],
    labels: ['Worn', 'Wake', 'Regrow', 'Axolotl', 'Bare bone', 'New cells', 'New cartilage', 'Filled, not open', 'Open, it slides', 'Speculative', 'Exaggerated', 'Speculative · exaggerated'],
    help: 'Adult lizards and axolotls regrow the ends of their knee bones.',
    mount: from('load.js', 'cartilage'),
  },
  {
    id: 'meniscus', title: 'Meniscus with a blood supply all the way in.',
    caption: { original: 'Only the outer 10–25% of the meniscus has blood vessels.', perfect: 'New vessels bring nerves, and nerves may bring pain.' },
    labels: ['Blood supply', 'Tear', 'Heal', 'Nerves', 'Outer 10–25%', 'All the way', 'Torn', 'Still torn', 'Healed', 'Maybe pain', 'Speculative', 'Exaggerated', 'Speculative · exaggerated'],
    help: 'The knee from above, with the thigh bone lifted off.',
    mount: from('heal.js', 'meniscus'),
  },
  {
    id: 'ligament', title: 'Cruciate ligament that clots and knits.',
    caption: { original: 'A torn cruciate ligament holds no clot, so its ends do not join.', perfect: 'Extra scar can stiffen the knee.' },
    labels: ['Twist', 'Tear', 'Heal', 'Move', 'Cruciate ligament', 'Side ligament', 'Torn', 'Clot holds', 'Knitted', 'Stiffer', 'Clot washed out', 'Never joins', 'Gives way', 'Side knits', 'Speculative', 'Exaggerated', 'Speculative · exaggerated'],
    help: 'The ligament beside it, outside the joint, clots and heals today.',
    mount: from('heal.js', 'ligament'),
  },
];
