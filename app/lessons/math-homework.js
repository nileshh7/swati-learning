// Maths homework: the school's "Practice Revision Worksheet 6" (book chapters 6 Multiplication and
// 7 Shapes and Patterns), made into games. Each worksheet question is in here, with a little teaching
// before it and one or two more like it after it:
// Q1 tick the right answer (2 × 7, 3 + 3 = _ × 3, 0 sides, corners of a rectangle), Q2 objects and
// their shapes, Q3 repeated addition and the times fact, counting by 5s, what only rolls or only
// slides, Q4 what comes next in a pattern, Q5 jumps on the number line (7 × 1, 4 × 2).
// Her book (Step Up Math 1) reads "4 × 2" as 4 jumps (or groups) of 2 and starts the number line at
// 0, so the game does too.
import { numberLine } from '../engine.js';

const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });
const L = (text, x, y, c = '#ff6b6b') => ({ text, x, y, c });
const card = (id, text, x, y, w = 16, h = 22, more = {}) => S(id, 'card', x, y, w, h, { text, ...more });
const GREEN = '#2fb86b';
const PURPLE = '#7c5cff';
const ORANGE = '#ff8a3d';
const YELLOW = '#ffd23f';
const BLUE = '#3d9bff';

// The worksheet's own objects (sheet 31 in PICTURE_PROMPTS.md). Until they are traced, the nearest
// picture the game already has stands in.
const MATH_ART = false;
const STAND_IN = { 'wall-clock': 'wristwatch', carrom: 'gift', 'pizza-slice': 'watermelon', 'party-hat': 'icecream' };
const P = (name) => `#${MATH_ART ? name : STAND_IN[name] || name}`;

const TRI = '#shape-triangle';
const SQU = '#shape-square';
const CIR = '#shape-circle';
const REC = '#shape-rectangle';
const STAR = '#star';

// ---------- Q3.1: 3 boxes of 3 triangles ----------
const BOXES = [20, 50, 80];
const groups = (n = 3, each = 3, e = TRI, y = 36) => BOXES.slice(0, n).flatMap((x, b) => [
  card(`b${b + 1}`, '', x, y, 26, 30, { p: 1, color: '#fff' }),
  ...Array.from({ length: each }, (_, k) => E(`t${b}${k}`, e, x + (k - (each - 1) / 2) * 8, y, 9)),
]);
const calm = (list) => list.map((it) => ({ ...it, p: 1 }));

// ---------- Q1.2: plates of apples ----------
const plates = (n, each) => [0, 1].slice(0, n).flatMap((k) => {
  const x = n === 1 ? 50 : 30 + k * 40;
  return [S(`pl${k}`, 'plate', x, 40, 34, 24), ...Array.from({ length: each }, (_, j) => E(`a${k}${j}`, '#apple', x + (j - (each - 1) / 2) * 8, 37, 7, { p: 1 }))];
});

// ---------- Q5: Froggy on the number line ----------
const fact = (text) => card('fact', text, 50, 30, 40, 26, { color: YELLOW, fs: 12 });
// The number line as Froggy left it: the numbers he landed on are green, the last one yellow.
const jumped = (b, size, steps, text) => {
  const line = numberLine(0, b, 74);
  const end = size * steps;
  const tiles = line.map((t) => {
    const v = Number(t.id.slice(1));
    if (t.id === 'nl' || Number.isNaN(v) || v === 0 || v % size || v > end) return { ...t, p: 1 };
    return { ...t, p: 1, color: v === end ? YELLOW : '#9fe3a8' };
  });
  const last = line.find((t) => t.id === `n${end}`);
  return [fact(text), ...tiles, E('frog', '#frog', last.x, 74 - last.h / 2 - 8, 15, { p: 1 })];
};

// ---------- Q3.2: counting by 5s ----------
const fivesRow = (values) => {
  const gap = 90 / values.length;
  let first = true;
  return values.map((v, k) => {
    const blank = v === '?';
    const mark = blank && first;
    if (blank) first = false;
    return card(`f${k}`, v, 5 + gap * (k + 0.5), 42, 13, 20, { fs: 9, color: mark ? YELLOW : blank ? '#fff7d6' : '#dff1ff' });
  });
};
const fivesAsk = (values, say, options, answer, hint) => ({
  type: 'choose', skill: 'fives', rid: `mh-fives-${answer}`, label: `count by 5s: ${values.join(', ')}`, bg: 'paper',
  say, scene: fivesRow(values), options, answer, hint,
});

// ---------- Q4: patterns ----------
// The row is the pattern so far; the blanks are '?' cards. Under it she picks the next shape.
const SLOT_X = [11, 26, 41, 56, 71, 86];
const patternRow = (shapes, filled = []) => SLOT_X.map((x, k) => (k < shapes.length
  ? E(`s${k}`, shapes[k], x, 30, 10, { p: 1 })
  : card(`q${k}`, filled[k - shapes.length] ?? '?', x, 30, 11, 17, { p: 1, fs: 11, color: filled[k - shapes.length] ? '#fff' : YELLOW })));
const choices = (list) => list.map(([id, e], k) => E(id, e, 25 + k * 25, 74, 13));
const next = (rid, say, shapes, filled, opts, answer, after, hint) => ({
  type: 'tap', skill: 'pattern', rid, label: say, want: answer, bg: 'paper', say, alone: !filled.length, // ("And then?" needs the page before it)
  scene: [...patternRow(shapes, filled), ...choices(opts)], answer, hint,
  after: { set: { [`q${shapes.length + filled.length}`]: { text: opts.find(([id]) => id === answer)[1], color: '#fff' } }, say: after },
});

// ---------- Q2: things and their shapes ----------
const named = (shape, name) => ({ text: shape, sub: name });
const pairUp = (thing, shape) => [E('thing', thing, 28, 44, 26, { p: 1 }), E('shape', shape, 72, 44, 22, { p: 1 })];

// ---------- Q1.4: the corners of a rectangle ----------
// The rectangle picture (440 × 280) sits in a square box 1.2 × 50 = 60 units tall, centred at (50, 45);
// a star sits on each corner.
const RECT_CORNERS = [[29.5, 28.6], [70.5, 28.6], [70.5, 61.4], [29.5, 61.4]];

const units = [
  // 1 ─────────────────────────────────────────────
  {
    id: 'mh-groups', icon: TRI, title: 'Times means groups',
    steps: [
      {
        type: 'teach', bg: 'paper', scene: calm(groups()),
        beats: [
          { say: 'Look! Here are 3 boxes. Each box has 3 triangles.' },
          { say: 'The first box has 3.', pulse: 'b1', label: L('3', 20, 62, ORANGE) },
          { say: '3, and 3 more, makes 6.', pulse: 'b2', label: L('6', 50, 62, ORANGE) },
          { say: '6, and 3 more, makes 9!', pulse: 'b3', label: L('9', 80, 62, ORANGE) },
          { say: 'We added 3 again and again. 3 plus 3 plus 3 is 9. This is called repeated addition.', label: L('3 + 3 + 3 = 9', 50, 78, GREEN) },
          { say: 'There are 3 groups of 3. So we say: 3 times 3 is 9. This is the multiplication fact.', label: L('3 × 3 = 9', 50, 92, PURPLE) },
        ],
      },
      {
        type: 'count', skill: 'times', rid: 'mh-count-9', label: 'count 3 boxes of 3 triangles', bg: 'paper', scene: groups(),
        say: 'Tap every triangle to count them!', ask: 'How many triangles are there in all?', options: ['8', '9', '10'], answer: '9',
      },
      {
        type: 'choose', skill: 'times', rid: 'mh-q3-add', label: 'repeated addition for 3 boxes of 3', bg: 'paper', scene: calm(groups()),
        say: 'Which repeated addition matches the boxes?', options: ['3 + 3 + 3 = 9', '3 + 3 = 6', '3 + 9 = 12'], answer: '3 + 3 + 3 = 9',
        hint: 'There are 3 boxes. Add 3 for each box: 3 plus 3 plus 3!',
      },
      {
        type: 'choose', skill: 'times', rid: 'mh-q3-fact', label: 'times fact for 3 boxes of 3', bg: 'paper', scene: calm(groups()),
        say: 'Now the multiplication fact. Which one matches?', options: ['3 × 3 = 9', '2 × 3 = 6', '3 × 4 = 12'], answer: '3 × 3 = 9',
        hint: '3 groups of 3. 3 times 3 is 9!',
      },
      {
        type: 'choose', skill: 'times', rid: 'mh-q1-3plus3', label: '3 + 3 = ? × 3', bg: 'room',
        scene: [...plates(2, 3), card('sum', '3 + 3 = ? × 3', 50, 80, 50, 18, { color: YELLOW, fs: 9 })],
        say: '3 plus 3 is how many times 3? Count the plates!', options: ['2', '3'], answer: '2',
        hint: 'There are 2 plates of 3 apples. So 3 plus 3 is 2 times 3!',
      },
      {
        type: 'choose', skill: 'times', rid: 'mh-q1-2x7', label: '2 × 7', bg: 'sky',
        scene: [
          ...Array.from({ length: 7 }, (_, k) => E(`r1${k}`, STAR, 20 + k * 10, 22, 7, { p: 1 })),
          ...Array.from({ length: 7 }, (_, k) => E(`r2${k}`, STAR, 20 + k * 10, 48, 7, { p: 1 })),
          card('sum', '2 × 7 = ?', 50, 78, 34, 18, { color: YELLOW, fs: 10 }),
        ],
        say: '2 times 7 means 2 groups of 7. How many stars are there?', options: ['14', '16'], answer: '14',
        hint: '7 and 7 more. Count on from 7: 8, 9, 10, 11, 12, 13, 14!',
      },
      { type: 'mission', emoji: '#bowl', say: 'Mission! Put 3 spoons in each of 2 bowls. How many spoons in all? Tell Mumma the times fact!' },
    ],
  },

  // 2 ─────────────────────────────────────────────
  {
    id: 'mh-jumps', icon: '#frog', title: 'Froggy jumps',
    steps: [
      {
        type: 'hop', skill: 'jumps', rid: 'mh-q5-7x1-hop', label: '7 jumps of 1', range: [0, 10], from: 0, size: 1, steps: 7,
        say: '7 times 1 means 7 jumps of 1. Tap Hop and count each jump!', fact: '7 jumps of 1 make 7. So, 7 times 1 is 7!',
      },
      {
        type: 'choose', skill: 'jumps', rid: 'mh-q5-7x1', label: '7 × 1', bg: 'paper', scene: jumped(10, 1, 7, '7 × 1 = ?'),
        say: 'What is 7 times 1?', options: ['1', '7', '8'], answer: '7',
        hint: 'A number times 1 is the number itself. 7 times 1 is 7!',
      },
      {
        type: 'hop', skill: 'jumps', rid: 'mh-q5-4x2-hop', label: '4 jumps of 2', range: [0, 10], from: 0, size: 2, steps: 4,
        say: '4 times 2 means 4 jumps of 2. Tap Hop!', fact: '4 jumps of 2 make 8. So, 4 times 2 is 8!',
      },
      {
        type: 'choose', skill: 'jumps', rid: 'mh-q5-4x2', label: '4 × 2', bg: 'paper', scene: jumped(10, 2, 4, '4 × 2 = ?'),
        say: 'What is 4 times 2?', options: ['6', '8', '10'], answer: '8',
        hint: 'Froggy jumped 2, 4, 6, 8. So 4 times 2 is 8!',
      },
      {
        type: 'hop', skill: 'jumps', rid: 'mh-3x5-hop', label: '3 jumps of 5', range: [0, 15], from: 0, size: 5, steps: 3,
        say: 'Big jumps now! 3 times 5 means 3 jumps of 5. Tap Hop!', fact: '3 jumps of 5 make 15. So, 3 times 5 is 15!',
      },
      {
        type: 'choose', skill: 'jumps', rid: 'mh-3x5', label: '3 × 5', bg: 'paper', scene: jumped(15, 5, 3, '3 × 5 = ?'),
        say: 'What is 3 times 5?', options: ['8', '15', '20'], answer: '15',
        hint: 'Froggy jumped 5, 10, 15. So 3 times 5 is 15!',
      },
      { type: 'mission', emoji: '#notebook', say: 'Mission! Draw a number line from 0 to 10 in your notebook. Show 4 jumps of 2 with your pencil!' },
    ],
  },

  // 3 ─────────────────────────────────────────────
  {
    id: 'mh-fives', icon: '#hand', title: 'Count by 5s',
    steps: [
      {
        type: 'teach', bg: 'park',
        scene: [0, 1, 2, 3, 4, 5].flatMap((k) => {
          const x = 20 + (k % 3) * 30;
          const y = k < 3 ? 26 : 66;
          return [E(`h${k}`, '#hand', x, y, 15, { hide: true, p: 1 }), card(`n${k}`, String((k + 1) * 5), x + 11, y + 9, 11, 13, { hide: true, fs: 8, color: YELLOW })];
        }),
        beats: [
          { say: 'One hand has 5 fingers. Let us count hands by 5s!' },
          ...[0, 1, 2, 3, 4, 5].map((k) => ({ say: `${(k + 1) * 5}!`, wait: 250, set: { [`h${k}`]: { hide: false }, [`n${k}`]: { hide: false } } })),
          { say: '5, 10, 15, 20, 25, 30. This is counting by 5s. Each time we jump 5 more!' },
        ],
      },
      {
        type: 'order', skill: 'fives', rid: 'mh-fives-order', label: 'tap 5 to 30 in order', want: '5, 10, 15, 20, 25, 30', bg: 'paper',
        scene: [[15, 16, 30], [5, 50, 26], [30, 84, 32], [20, 26, 70], [10, 58, 68], [25, 86, 72]].map(([v, x, y]) => card(`v${v}`, String(v), x, y, 15, 20, { fs: 10 })),
        say: 'Tap the numbers in order, counting by 5s. Start with 5!', order: ['v5', 'v10', 'v15', 'v20', 'v25', 'v30'],
        hint: 'Count by 5s: 5, 10, 15, 20, 25, 30!',
      },
      fivesAsk(['5', '?', '?', '20', '?', '?'], 'Count by 5s and fill in the missing numbers. What comes after 5?', ['6', '10', '15'], '10', 'Jump 5 more: 5, then 10!'),
      fivesAsk(['5', '10', '?', '20', '?', '?'], 'What comes after 10?', ['11', '15', '20'], '15', '10 and 5 more is 15!'),
      fivesAsk(['5', '10', '15', '20', '?', '?'], 'What comes after 20?', ['21', '25', '30'], '25', '20 and 5 more is 25!'),
      fivesAsk(['5', '10', '15', '20', '25', '?'], 'And after 25?', ['26', '30', '35'], '30', '25 and 5 more is 30!'),
      { type: 'mission', emoji: '#hand', say: 'Mission! Count the fingers of everyone at home by 5s: 5, 10, 15, 20. How many fingers in all?' },
    ],
  },

  // 4 ─────────────────────────────────────────────
  {
    id: 'mh-sides', icon: SQU, title: 'Sides and corners',
    steps: [
      {
        type: 'teach', bg: 'paper',
        scene: [E('sh', TRI, 50, 42, 34, { p: 1 })],
        beats: [
          { say: 'This is a triangle. It has 3 straight sides and 3 corners.', label: [L('3 sides', 22, 86, ORANGE), L('3 corners', 78, 86, ORANGE)] },
          { scene: [E('sh', SQU, 50, 42, 32, { p: 1 })], say: 'This is a square. It has 4 sides and 4 corners. All 4 sides are the same.', label: [L('4 sides', 22, 86, GREEN), L('4 corners', 78, 86, GREEN)] },
          { scene: [E('sh', REC, 50, 42, 38, { p: 1 })], say: 'This is a rectangle. It has 4 sides and 4 corners too. 2 sides are long and 2 sides are short.', label: [L('4 sides', 22, 86, PURPLE), L('4 corners', 78, 86, PURPLE)] },
          { scene: [E('sh', CIR, 50, 42, 32, { p: 1 })], say: 'This is a circle. It is round. It has no sides and no corners!', label: [L('0 sides', 22, 86, BLUE), L('0 corners', 78, 86, BLUE)] },
        ],
      },
      {
        type: 'tap', skill: 'shapes', rid: 'mh-q1-0sides', label: 'which shape has 0 sides', want: 'circle', bg: 'paper',
        scene: [E('square', SQU, 30, 42, 24), E('circle', CIR, 70, 42, 24), card('ns', 'Square', 30, 82, 24, 13, { p: 1, fs: 7 }), card('nc', 'Circle', 70, 82, 24, 13, { p: 1, fs: 7 })],
        say: 'Which shape has 0 sides? Tap it!', answer: 'circle', hint: 'Find the round one. It has no straight sides!',
      },
      {
        type: 'count', skill: 'shapes', rid: 'mh-q1-corners', label: 'corners of a rectangle', bg: 'paper',
        scene: [E('rect', REC, 50, 45, 50, { p: 1 }), ...RECT_CORNERS.map(([x, y], k) => E(`c${k}`, STAR, x, y, 6))],
        say: 'How many corners does a rectangle have? Tap the star on each corner!', ask: 'So, how many corners?', options: ['4', '5'], answer: '4',
      },
      {
        type: 'choose', skill: 'shapes', rid: 'mh-tri-sides', label: 'sides of a triangle', bg: 'paper', scene: [E('sh', TRI, 50, 44, 34, { p: 1 })],
        say: 'How many sides does a triangle have?', options: ['2', '3', '4'], answer: '3', hint: 'Count the straight lines: 1, 2, 3!',
      },
      {
        type: 'tap', skill: 'shapes', rid: 'mh-find-square', label: 'find the square', want: 'square', bg: 'paper',
        scene: [E('rect', REC, 20, 45, 22), E('square', SQU, 50, 45, 18), E('tri', TRI, 80, 45, 18)],
        say: 'Tap the square. All its sides are the same!', answer: 'square', hint: 'The rectangle has long sides and short sides. The square does not!',
      },
      { type: 'mission', emoji: '#magnifier', say: 'Mission! Find a circle, a square and a rectangle at home. Show them to Mumma!' },
    ],
  },

  // 5 ─────────────────────────────────────────────
  {
    id: 'mh-around', icon: P('wall-clock'), title: 'Shapes around us',
    steps: [
      {
        type: 'teach', bg: 'room', scene: pairUp(P('wall-clock'), CIR),
        beats: [
          { say: 'Many things around us have shapes! A clock is round. It is a circle.' },
          { scene: pairUp(P('carrom'), SQU), say: 'A carrom board has 4 sides, all the same. It is a square!' },
          { scene: pairUp(P('pizza-slice'), TRI), say: 'A slice of pizza has 3 sides. It is a triangle!' },
          { scene: pairUp('#door', REC), say: 'A door has 2 long sides and 2 short sides. It is a rectangle!' },
        ],
      },
      {
        type: 'match', skill: 'shapes', rid: 'mh-q2-match', label: 'match clock, carrom board, pizza to shapes', w: 30, fs: 11,
        say: 'Match each thing with its shape! Tap a thing, then tap its shape.',
        pairs: [[P('wall-clock'), named(CIR, 'Circle')], [P('carrom'), named(SQU, 'Square')], [P('pizza-slice'), named(TRI, 'Triangle')]],
      },
      {
        type: 'match', skill: 'shapes', rid: 'mh-match-more', label: 'match plate, watermelon, door to shapes', w: 30, fs: 11,
        say: 'Match these too!',
        pairs: [['#plate', named(CIR, 'Circle')], ['#watermelon', named(TRI, 'Triangle')], ['#door', named(REC, 'Rectangle')]],
      },
      { type: 'mission', emoji: '#house', say: 'Mission! Look around your home. Find something round like a circle, and something with 4 sides. Tell Mumma their shapes!' },
    ],
  },

  // 6 ─────────────────────────────────────────────
  {
    id: 'mh-roll', icon: '#football', title: 'Roll or slide',
    steps: [
      {
        type: 'teach', bg: 'room', scene: [E('obj', '#football', 50, 56, 24, { p: 1, anim: 'roll' })],
        beats: [
          { say: 'Push a ball. It rolls! A ball is round all over. It has a curved face.' },
          { scene: [E('obj', '#dice', 50, 56, 22, { p: 1, anim: 'slide' })], say: 'Push a dice. It slides! A dice has only flat faces.' },
          { scene: [E('obj', '#tin', 50, 52, 24, { p: 1 })], say: 'A can has flat faces and a curved face. So it can roll and slide!' },
          { scene: [E('obj', P('party-hat'), 50, 52, 24, { p: 1 })], say: 'A party hat has a flat face and a curved face. It can roll and slide too!' },
        ],
      },
      {
        type: 'tap', skill: 'rollslide', rid: 'mh-q3-rolls', label: 'which only rolls', want: 'ball', bg: 'room',
        scene: [E('ball', '#football', 30, 50, 24), E('hat', P('party-hat'), 70, 50, 24)],
        say: 'Which one only rolls? Tap it!', answer: 'ball', hint: 'A ball is round all over. It only rolls!',
      },
      {
        type: 'tap', skill: 'rollslide', rid: 'mh-q3-slides', label: 'which only slides', want: 'dice', bg: 'room',
        scene: [E('can', '#tin', 30, 50, 24), E('dice', '#dice', 70, 50, 22)],
        say: 'Which one only slides? Tap it!', answer: 'dice', hint: 'A dice has only flat faces. It only slides!',
      },
      {
        type: 'tap', skill: 'rollslide', rid: 'mh-both', label: 'which rolls and slides', want: 'can', bg: 'room',
        scene: [E('ball', '#ball-red', 20, 50, 20), E('box', '#box', 50, 50, 22), E('can', '#tin', 80, 50, 22)],
        say: 'Which one can roll AND slide? Tap it!', answer: 'can', hint: 'Find the one with flat faces and a curved face!',
      },
      { type: 'mission', emoji: '#football', say: 'Mission! Push a ball, a box and a glass on the floor. Which one rolls? Which one slides?' },
    ],
  },

  // 7 ─────────────────────────────────────────────
  {
    id: 'mh-pattern', icon: STAR, title: 'What comes next?',
    steps: [
      {
        type: 'teach', bg: 'paper',
        scene: ['#apple', '#banana', '#apple', '#banana', '#apple', '#banana'].map((e, k) => E(`p${k}`, e, SLOT_X[k], 44, 11, { hide: k > 3, p: 1 })),
        beats: [
          { say: 'Apple, banana, apple, banana. It goes again and again. This is a pattern!' },
          { say: 'What comes next? Apple!', set: { p4: { hide: false } } },
          { say: 'And then? Banana!', set: { p5: { hide: false } } },
        ],
      },
      next('mh-q4a-1', 'Triangle, star, triangle, star. What comes next? Tap it!', [TRI, STAR, TRI, STAR], [],
        [['o1', CIR], ['o2', TRI], ['o3', STAR]], 'o2', 'Triangle!', 'After star comes triangle again!'),
      next('mh-q4a-2', 'And what comes after that?', [TRI, STAR, TRI, STAR], [TRI],
        [['o1', STAR], ['o2', SQU], ['o3', TRI]], 'o1', 'Triangle, star, triangle, star, triangle, star!', 'After triangle comes star!'),
      next('mh-q4b-1', 'Circle, square, circle, square. What comes next?', [CIR, SQU, CIR, SQU], [],
        [['o1', SQU], ['o2', TRI], ['o3', CIR]], 'o3', 'Circle!', 'After square comes circle again!'),
      next('mh-q4b-2', 'And then?', [CIR, SQU, CIR, SQU], [CIR],
        [['o1', CIR], ['o2', SQU], ['o3', STAR]], 'o2', 'Circle, square, circle, square, circle, square!', 'After circle comes square!'),
      { type: 'mission', emoji: '#plate', say: 'Mission! Make a pattern with spoons and forks: spoon, fork, spoon, fork. Show Mumma!' },
    ],
  },
];

export default {
  id: 'math-homework',
  title: 'Maths Homework',
  log: true, // keep each session for the parent report
  skills: { times: 'Times and groups', jumps: 'Jumps on the number line', fives: 'Counting by 5s', shapes: 'Shapes', rollslide: 'Roll or slide', pattern: 'Patterns' },
  units,
};
