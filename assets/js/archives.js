// Illustrated examples from pp. 4–6 of the TOK essay. The two readings
// describe what survives and what comparing it with other evidence allows.
// Each stop is [x %, y %, name, reading, comparison, optional fragment].
export const sources = {
  history: {
    name: 'Torn ledger', print: 'ledger', action: ['Trace entries', 'Hide traces'],
    overview: 'A ledger records someone’s priorities. Drag the lens to a number or scroll through the details.',
    details: [
      [46, 48, 'The gap',
        'A bill of sale could record a transaction and leave out the enslaved person’s own account.',
        'A second record might fill in a missing price. Could it restore a missing voice?'],
      [16, 32, 'Handwriting',
        'Follow the handwriting across the row. Whose job was it to keep this record?',
        'I would look for an account by the person described here. The clerk’s version has a different purpose.'],
      [71, 61, 'A second entry',
        'Another line of handwriting looks like more evidence. Could both entries come from the same record?',
        'I would trace each entry back to its source before treating one as confirmation of the other.'],
      [24, 64, 'The columns',
        'The ruled columns tell us what the writer made room to count. Which experiences had no column?',
        'Auction papers and bills of sale can agree on a price while leaving the same experience out.'],
      [80, 30, 'The seal',
        'Look inside the wax wreath. What else would you need to identify who sealed this record?',
        'Even if I verified who issued a record, I would still ask whose interests it served.'],
    ],
  },
  stone: {
    name: 'Rosetta Stone', print: 'stone', action: ['Link scripts', 'Hide guides'],
    overview: 'Three scripts preserve a decree from 196 BC. Look for the boundaries where the writing changes.',
    details: [
      [51, 51, 'Demotic',
        'Compare the flowing strokes in the middle with the signs above. Do they record different languages?',
        'Both upper bands record Egyptian. The difference you can see is a change of script.'],
      [39, 21, 'Hieroglyphs',
        'Birds and reeds stand out in the upper band. How could a reader work out what the signs meant?',
        'Scholars could compare these signs with a version of the same decree they could already read in Greek.'],
      [30, 69, 'Ancient Greek',
        'The letters at the bottom gave scholars a way into the other two versions of the decree.',
        'The three bands offer different ways to read one decree. How many independent accounts is that?'],
      [79, 17, 'The cartouche',
        'An oval encloses a royal name. A name can be easier to recognise across scripts than a whole sentence.',
        'A name such as Ptolemy gave scholars a clue. Other inscriptions helped test how the signs sounded.'],
      [15, 22, 'Broken edge',
        'The stone breaks through the upper inscription. Part of the hieroglyphic text is missing.',
        'A parallel text may preserve the meaning of a lost passage. Can it tell us the exact signs?'],
    ],
  },
  scrolls: {
    name: 'Dead Sea Scrolls', print: 'scrolls', action: ['Fit pieces', 'Separate'],
    overview: 'These illustrated fragments model how a possible join can be tested. Try fitting them together.',
    details: [
      [55, 49, 'Torn edges',
        'Could these pieces belong together? Look at the two edges, then try fitting them.',
        'The edges fit in this illustration. Check whether the writing lines up across the join as well.'],
      [30, 37, 'The ink',
        'The ink has faded unevenly. Where could a faint stroke change the way a reader sees a letter?',
        'A sharper image may recover a faint stroke. A comparison with another copy can test a proposed reading.', 'left'],
      [70.5, 31, 'Missing text',
        'The parchment has worn through. Look at what happens to the hole when the pieces come together.',
        'The hole survives the join. A word borrowed from another copy would still be a reconstruction.', 'right'],
      [74, 63, 'Line spacing',
        'Trace a row towards the torn edge. Does the other piece sit at the same height?',
        'Now the rows meet. Matching lines strengthen the case for a join, alongside the shape of the edges.', 'right'],
      [14, 70, 'Parchment',
        'The writing carries one kind of evidence. What can the surface itself tell us?',
        'Radiocarbon dating can help place the material in time. Comparing texts answers a different question.', 'left'],
    ],
  },
};

export const isArchive = name => Object.hasOwn(sources, name);

// Fragments move in opposite directions. Use the same offset for the actual
// parchment, its numbered targets, and the two magnified copies.
export function offsetFor(piece, joined) {
  if (joined || !piece) return [0, 0];
  return piece === 'left' ? [-4.5, -4] : [4.5, 4];
}

export function spotFor(name, index, joined = false) {
  const [x, y, , , , piece] = sources[name].details[index];
  const [dx, dy] = offsetFor(piece, joined);
  return [x + dx, y + dy];
}

export function archiveFocus(name, x, y, joined = false) {
  // Positions are percentages in a 3:2 field. Outside the targets the
  // visitor can still examine the paper without jumping to a distant note.
  let closest = -1, radius = 12;
  sources[name].details.forEach((_, index) => {
    const [left, top] = spotFor(name, index, joined);
    const distance = Math.hypot(left - x, (top - y) * 2 / 3);
    if (distance < radius) {
      closest = index;
      radius = distance;
    }
  });
  if (name === 'history' && Math.abs(x - (53 - .14 * y)) < 9) return 0;
  return closest;
}

// Deliberately uneven, complementary edges. The image stays intact on disk.
const tear = [[56,0],[54,6],[56,11],[54,14],[55,18],[52,24],[53,26],[51,28],
  [53,31],[52,34],[56,41],[55,44],[56,48],[54,51],[57,54],[58,59],
  [56,63],[57,64],[53,72],[54,74],[52,75],[54,79],[51,87],[53,89],[50,100]];

export function prepareFragments(container) {
  const edge = tear.map(([x,y]) => x + '% ' + y + '%').join(',');
  for (const side of ['left', 'right']) {
    const fragment = container.querySelector('.fragment-' + side);
    const boundary = side === 'left' ? '0%' : '100%';
    fragment.style.clipPath = 'polygon(' + boundary + ' 0%,' + edge + ',' + boundary + ' 100%)';
    const [dx, dy] = offsetFor(side, false);
    fragment.style.setProperty('--dx', dx + '%');
    fragment.style.setProperty('--dy', dy + '%');
  }
}

// A short wheel gesture moves a single stop. Let the page keep scrolling
// at either end, outside the active plate, or during browser zoom.
export function wheelStep(event, current, count, previous) {
  const { deltaX, deltaY, deltaMode, timeStamp } = event;
  if (event.ctrlKey || event.metaKey || event.shiftKey ||
      !deltaY || Math.abs(deltaX) > Math.abs(deltaY)) return null;
  const direction = Math.sign(deltaY);
  const held = previous && direction === previous.direction &&
    timeStamp - previous.time < 155 && timeStamp - previous.start < 380;
  // Absorb inertial ticks from the same gesture, including on arrival at
  // the last stop. A sustained wheel motion can continue after 380 ms.
  if (held && previous.advanced) return { ...previous, index: current, time: timeStamp };
  const amount = (held ? previous.amount : 0) + Math.abs(deltaY) * [1, 18, 100][deltaMode];
  const index = current < 0 ? (direction > 0 ? 0 : count - 1) : current + direction;
  if (index < 0 || index >= count) return null;
  const advanced = amount >= 34;
  return { index: advanced ? index : current, amount, direction, time: timeStamp,
    start: held ? previous.start : timeStamp, advanced };
}
