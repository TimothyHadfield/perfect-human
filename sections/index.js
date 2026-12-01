// Which body parts have a section of visuals, and the file that holds it (docs/sections-plan.md).
// A part with null keeps the text panel, so the site is never broken while sections are being built.
//
// Building a part's section: write sections/<id>.js, then change that part's line here from null to
// the file name. Change only your own line and leave the "//" lines between entries alone: they keep
// two builders' edits from colliding when their branches are merged.
export const SECTIONS = {
  brain: 'brain.js',
  //
  eyes: 'eyes.js',
  //
  senses: 'senses.js',
  //
  ears: 'ears.js',
  //
  throat: 'throat.js',
  //
  lungs: 'lungs.js',
  //
  gut: 'gut.js',
  //
  spine: 'spine.js',
  //
  pelvis: 'pelvis.js',
  //
  knees: 'knees.js',
  //
  limbs: 'limbs.js',
  //
  skin: 'skin.js',
  //
  cells: 'cells.js',
};
