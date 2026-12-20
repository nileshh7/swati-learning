// Step Up Math 1 — Chapter 2: Numbers up to 20
import { numberLine } from '../engine.js';

const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });
const L = (text, x, y, c = '#ff6b6b') => ({ text, x, y, c });
const card = (id, text, x, y, w = 16, h = 22, more = {}) => S(id, 'card', x, y, w, h, { text, ...more });
const GREEN = '#2fb86b';
const PURPLE = '#7c5cff';
const ORANGE = '#ff8a3d';
const YELLOW = '#ffd23f';
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

// n emoji laid out in centred rows.
function grid(prefix, n, e, s = 12, cols = 5, { cx = 50, w = 76, y1 = 16, y2 = 84, hide = false } = {}) {
  const rows = Math.ceil(n / cols);
  const cw = w / cols;
  return Array.from({ length: n }, (_, k) => {
    const r = Math.floor(k / cols);
    const inRow = Math.min(cols, n - r * cols);
    return E(`${prefix}${k + 1}`, e, cx - (inRow * cw) / 2 + cw * ((k % cols) + 0.5), y1 + ((y2 - y1) / rows) * (r + 0.5), s, { hide });
  });
}
const bundle = (id, x, y = 48, more = {}) => S(id, 'bundle', x, y, 10, 40, more);
const stick = (id, x, y = 48, more = {}) => S(id, 'stick', x, y, 2.6, 36, more);
const tensOnes = (ones, tens = 1) => [
  ...Array.from({ length: tens }, (_, k) => bundle(`T${k}`, 18 + k * 13)),
  ...Array.from({ length: ones }, (_, k) => stick(`O${k}`, 18 + tens * 13 + k * 5)),
];
const abacus = (t, o, x = 50) => S('ab', 'abacus', x, 46, 52, 74, { t, o });
const compare = (a, b) => [card('a', a, 24, 48, 22, 30), card('sign', '?', 50, 48, 16, 22, { color: YELLOW }), card('b', b, 76, 48, 22, 30)];
const row = (values, y = 48, w = 15, h = 21) => {
  const gap = 84 / values.length;
  return values.map((v, k) => card(`c${k}`, v, 8 + gap * (k + 0.5), y, w, h, v === '?' ? { color: YELLOW } : {}));
};
const cardsOf = (values, prefix = 'v') => {
  const gap = 84 / values.length;
  return values.map((v, k) => card(`${prefix}${v}`, String(v), 8 + gap * (k + 0.5), 48, 16, 22));
};

// Number line 0..10 with Mr Froggy.
const NL10 = numberLine(0, 10, 74);
const tx = (v, line = NL10) => line.find((t) => t.id === `n${v}`).x;
const frog = (v) => E('frog', '🐸', tx(v), 74 - NL10[1].h / 2 - 8, 15, { p: 1 });
const yellow = { color: YELLOW };

// A bowl with n marbles sitting in it.
function bowl(id, x, n) {
  const spots = [-6, 6, 0, -12, 12];
  return [
    S(id, 'bowl', x, 64, 22, 16),
    ...Array.from({ length: n }, (_, k) => S(`${id}m${k}`, 'bead', x + spots[k], k < 2 ? 56 : 54, 5, 6.6, { color: ['#3d8bff', '#ff4d4d', '#2fb86b', '#ffc83d', '#b38cff'][k], p: 1, z: 1 })),
  ];
}

export default {
  id: 'math-2',
  title: 'Numbers up to 20',
  units: [
    // 1 ─────────────────────────────────────────────
    {
      id: 'count-1-9', icon: '🍎', title: 'Count 1 to 9',
      steps: [
        {
          type: 'teach', bg: 'park',
          scene: [...grid('a', 9, '🍎', 12, 5, { cx: 38, w: 60, y1: 22, y2: 78, hide: true }), card('num', '', 84, 44, 22, 30, { hide: true })],
          beats: [
            { say: "Let's count apples together!" },
            ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => ({
              say: `${WORDS[k]}!`, wait: 200,
              set: { [`a${k}`]: { hide: false }, num: { text: String(k), sub: WORDS[k], hide: false } },
            })),
            { say: 'Nine apples! Now you can count up to nine!', pulse: 'num' },
          ],
        },
        { type: 'count', bg: 'sky', say: 'How many stars? Tap each star to count!', scene: grid('s', 7, '⭐', 13, 4), options: ['6', '7', '8'], answer: '7' },
        { type: 'count', bg: 'park', say: 'Count the balloons! Tap each one.', scene: grid('b', 9, '🎈', 12, 5), options: ['7', '9', '8'], answer: '9' },
        { type: 'count', bg: 'park', say: 'How many ladybugs? Tap and count!', scene: grid('l', 4, '🐞', 15, 4), options: ['3', '5', '4'], answer: '4' },
        { type: 'tap', bg: 'paper', say: 'Tap the number EIGHT.', scene: cardsOf([6, 8, 3, 9]), answer: 'v8' },
        { type: 'tap', bg: 'paper', say: 'Tap the number FIVE.', scene: cardsOf([2, 7, 5, 1]), answer: 'v5' },
        { type: 'mission', emoji: '🦶', say: 'Mission! Count your toes. Then count the spoons in the kitchen. Tell Mumma the numbers!' },
      ],
    },

    // 2 ─────────────────────────────────────────────
    {
      id: 'number-names', icon: '🔤', title: 'Number Names',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [1, 2, 3].map((n, k) => card(`w${n}`, String(n), 20 + k * 30, 50, 24, 34, { sub: WORDS[n] })),
          beats: [
            { say: 'Every number has a name. Let us read them!' },
            { say: 'One. O, N, E. One!', pulse: 'w1' },
            { say: 'Two. T, W, O. Two!', pulse: 'w2' },
            { say: 'Three. T, H, R, E, E. Three!', pulse: 'w3' },
            { scene: [4, 5, 6].map((n, k) => card(`w${n}`, String(n), 20 + k * 30, 50, 24, 34, { sub: WORDS[n] })), say: 'Four. F, O, U, R. Four!', pulse: 'w4' },
            { say: 'Five. F, I, V, E. Five!', pulse: 'w5' },
            { say: 'Six. S, I, X. Six!', pulse: 'w6' },
            { scene: [7, 8, 9].map((n, k) => card(`w${n}`, String(n), 20 + k * 30, 50, 24, 34, { sub: WORDS[n] })), say: 'Seven. S, E, V, E, N. Seven!', pulse: 'w7' },
            { say: 'Eight. E, I, G, H, T. Eight!', pulse: 'w8' },
            { say: 'Nine. N, I, N, E. Nine!', pulse: 'w9' },
          ],
        },
        { type: 'match', say: 'Match each number with its name.', pairs: [['3', 'three'], ['4', 'four'], ['7', 'seven']] },
        { type: 'match', say: 'Match these too!', pairs: [['1', 'one'], ['5', 'five'], ['9', 'nine'], ['6', 'six']] },
        { type: 'choose', bg: 'paper', say: 'Which is the correct spelling of 4?', scene: [card('n', '4', 50, 45, 24, 34)], options: ['for', 'four', 'fore'], answer: 'four', hint: 'F, O, U, R!' },
        { type: 'choose', bg: 'paper', say: 'Which is the correct spelling of 9?', scene: [card('n', '9', 50, 45, 24, 34)], options: ['nin', 'nien', 'nine'], answer: 'nine', hint: 'N, I, N, E!' },
        { type: 'choose', bg: 'paper', say: 'Which is the correct spelling of 3?', scene: [card('n', '3', 50, 45, 24, 34)], options: ['thrie', 'three', 'thre'], answer: 'three', hint: 'T, H, R, E, E!' },
        { type: 'mission', emoji: '📝', say: 'Mission! Write the number names one to nine in your notebook. Say each one out loud!' },
      ],
    },

    // 3 ─────────────────────────────────────────────
    {
      id: 'zero', icon: '🍽️', title: 'Zero',
      steps: [
        {
          type: 'teach', bg: 'room',
          scene: [
            S('plate', 'plate', 46, 60, 56, 40),
            ...[[34, 55], [46, 55], [58, 55], [34, 66], [46, 66], [58, 66]].map(([x, y], k) => S(`b${k + 1}`, 'bead', x, y, 7, 9.3, { color: ['#ff4d4d', '#3d8bff', '#2fb86b', '#ffc83d', '#b38cff', '#ff9f43'][k] })),
            card('num', '6', 87, 26, 18, 26, { sub: 'six' }),
          ],
          beats: [
            { say: 'There are 6 beads on the plate.' },
            { say: 'Take away 2 beads. 4 are left.', set: { b1: { hide: true }, b4: { hide: true }, num: { text: '4', sub: 'four' } } },
            { say: 'Take away 2 more. 2 are left.', set: { b2: { hide: true }, b5: { hide: true }, num: { text: '2', sub: 'two' } } },
            { say: 'Take away the last 2. Now the plate is empty. No beads at all!', set: { b3: { hide: true }, b6: { hide: true }, num: { text: '0', sub: 'zero' } } },
            { say: 'Nothing means ZERO. We write it as 0.', pulse: 'num', label: L('ZERO = 0', 46, 22, PURPLE) },
            { say: 'Zero comes just before one.' },
          ],
        },
        { type: 'tap', bg: 'room', say: 'Tap the bowl with ZERO marbles.', scene: [...bowl('bw1', 20, 3), ...bowl('bw2', 50, 0), ...bowl('bw3', 80, 2)], answer: 'bw2', hint: 'Find the empty bowl!' },
        { type: 'choose', bg: 'room', say: 'How many fish are in the bowl?', scene: [S('bw', 'bowl', 50, 58, 34, 26)], options: ['1', '0', '2'], answer: '0', hint: 'The bowl is empty!' },
        { type: 'choose', bg: 'paper', say: 'Which number comes just before 1?', scene: row(['?', '1', '2', '3']), options: ['2', '0', '4'], answer: '0' },
        { type: 'mission', emoji: '🍽️', say: 'Mission! When your plate is empty after dinner, say: Zero! Nothing left!' },
      ],
    },

    // 4 ─────────────────────────────────────────────
    {
      id: 'make-ten', icon: '🥢', title: 'Making Ten',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [
            ...Array.from({ length: 10 }, (_, k) => stick(`s${k + 1}`, 14 + k * 8, 56, { hide: k === 9 })),
            card('num', '9', 50, 14, 18, 20, { sub: 'nine' }),
          ],
          beats: [
            { say: 'Here are 9 sticks.' },
            { say: 'Add one more stick. Now we have TEN sticks!', set: { s10: { hide: false }, num: { text: '10', sub: 'ten' } } },
            {
              scene: [bundle('bd', 50, 52, { w: 14, h: 46 }), card('num', '10', 50, 14, 18, 20, { sub: 'ten' })],
              say: "Let's tie them with a rubber band. 10 ones make 1 TEN!", label: L('10 ones = 1 ten', 50, 88, GREEN),
            },
            {
              scene: [card('t', '1', 38, 50, 22, 32, { sub: 'tens' }), card('o', '0', 62, 50, 22, 32, { sub: 'ones' })],
              say: 'Ten has two digits.',
            },
            { say: '1 is in the TENS place.', pulse: 't' },
            { say: '0 is in the ONES place.', pulse: 'o' },
            { say: '9 is the biggest one-digit number. 10 is the smallest two-digit number.' },
          ],
        },
        { type: 'count', bg: 'park', say: 'Count the ice creams!', scene: grid('i', 10, '🍦', 12, 5), options: ['9', '11', '10'], answer: '10' },
        { type: 'choose', bg: 'paper', say: '10 ones make how many tens?', scene: [bundle('bd', 50, 48, { w: 14, h: 46 })], options: ['1 ten', '10 tens', '0 tens'], answer: '1 ten' },
        { type: 'choose', bg: 'paper', say: 'Which is the biggest one-digit number?', scene: row(['1', '5', '9', '10']), options: ['9', '10', '1'], answer: '9', hint: 'One-digit numbers have only one digit. The biggest is 9!' },
        { type: 'choose', bg: 'paper', say: 'Which is the smallest two-digit number?', scene: row(['10', '12', '20']), options: ['12', '10', '20'], answer: '10' },
        { type: 'mission', emoji: '✏️', say: 'Mission! Take 10 pencils or spoons and tie them with a rubber band. That is 1 ten!' },
      ],
    },

    // 5 ─────────────────────────────────────────────
    {
      id: 'eleven-twenty', icon: '🎋', title: '11 to 20',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [
            bundle('B', 16),
            ...Array.from({ length: 9 }, (_, k) => stick(`o${k + 1}`, 30 + k * 5, 48, { hide: true })),
            card('num', '10', 87, 46, 20, 28, { sub: 'ten' }),
          ],
          beats: [
            { say: 'This bundle has 10 sticks. 1 ten.', pulse: 'B' },
            ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => ({
              say: k === 1 ? '1 ten and 1 one make 11. Eleven!' : `${10 + k}. ${WORDS[10 + k]}!`,
              wait: 250,
              set: { [`o${k}`]: { hide: false }, num: { text: String(10 + k), sub: WORDS[10 + k] } },
            })),
            {
              scene: [bundle('B', 22), bundle('B2', 38), card('num', '20', 80, 46, 20, 28, { sub: 'twenty' })],
              say: 'One more stick makes another bundle. 2 tens make 20. Twenty!', label: L('2 tens = 20', 30, 86, GREEN),
            },
          ],
        },
        { type: 'choose', bg: 'paper', say: 'What number is this?', scene: tensOnes(3), options: ['31', '13', '3'], answer: '13', hint: '1 ten and 3 ones!' },
        { type: 'choose', bg: 'paper', say: 'What number is this?', scene: tensOnes(7), options: ['17', '71', '7'], answer: '17', hint: '1 ten and 7 ones!' },
        { type: 'build', say: 'Make 15! Tap the bundle to add a ten. Tap the stick to add a one.', target: 15 },
        { type: 'build', say: 'Now make 19!', target: 19 },
        { type: 'match', say: 'Match the numbers with their names.', pairs: [['11', 'eleven'], ['15', 'fifteen'], ['20', 'twenty']] },
        { type: 'match', say: 'Match these too!', pairs: [['12', 'twelve'], ['16', 'sixteen'], ['13', 'thirteen'], ['18', 'eighteen']] },
        { type: 'mission', emoji: '🥤', say: 'Mission! Make 2 bundles of 10 sticks or straws. How many in all? Twenty!' },
      ],
    },

    // 6 ─────────────────────────────────────────────
    {
      id: 'abacus', icon: '🧮', title: 'Abacus',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [abacus(1, 3, 38), card('num', '13', 85, 40, 20, 28, { sub: 'thirteen', hide: true })],
          beats: [
            { say: 'This is an abacus. It helps us show numbers with beads.' },
            { say: 'The rod on the right is the ONES rod. The red beads are ones.', label: L('ONES', 48.4, 6, '#ff4d4d') },
            { say: 'The rod on the left is the TENS rod. The blue bead is a ten.', label: L('TENS', 27.6, 6, '#3d8bff') },
            { say: '1 ten and 3 ones. That makes 13!', set: { num: { hide: false } } },
          ],
        },
        { type: 'choose', bg: 'paper', say: 'What number is on the abacus?', scene: [abacus(1, 6)], options: ['61', '16', '7'], answer: '16', hint: '1 blue bead is 1 ten. 6 red beads are 6 ones.' },
        { type: 'choose', bg: 'paper', say: 'What number is on this abacus?', scene: [abacus(2, 0)], options: ['2', '20', '11'], answer: '20', hint: '2 blue beads are 2 tens!' },
        { type: 'build', mode: 'abacus', say: 'Show 12 on the abacus! Tap the left rod for tens and the right rod for ones.', target: 12 },
        { type: 'build', mode: 'abacus', say: 'Now show 17!', target: 17 },
        { type: 'mission', emoji: '🧮', say: 'Mission! Use your abacus kit. Put 1 bead on the tens rod and 3 beads on the ones rod. Which number is it?' },
      ],
    },

    // 7 ─────────────────────────────────────────────
    {
      id: 'tens-plus-ones', icon: '➕', title: 'Tens + Ones',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [
            bundle('T', 16), stick('a', 30), stick('b', 35),
            card('std', '12', 70, 22, 20, 26, { hide: true }),
            card('exp', '1 ten + 2 ones', 68, 56, 44, 16, { hide: true }),
            card('sum', '10 + 2', 68, 82, 30, 16, { hide: true }),
          ],
          beats: [
            { say: '1 bundle and 2 sticks.' },
            { say: 'That is 12. This is the standard form.', set: { std: { hide: false } } },
            { say: 'We can also say: 1 ten plus 2 ones.', set: { exp: { hide: false } } },
            { say: 'Or 10 plus 2. This is the expanded form.', set: { sum: { hide: false } } },
          ],
        },
        { type: 'choose', bg: 'paper', say: '1 ten plus 4 ones makes which number?', scene: [card('q', '1 ten + 4 ones', 50, 45, 52, 20)], options: ['41', '14', '5'], answer: '14' },
        { type: 'choose', bg: 'paper', say: 'Which is the expanded form of 16?', scene: [card('q', '16', 50, 45, 24, 32)], options: ['1 ten + 6 ones', '6 tens + 1 one', '1 ten + 5 ones'], answer: '1 ten + 6 ones' },
        { type: 'choose', bg: 'paper', say: '10 plus 7 makes?', scene: [card('q', '10 + 7', 50, 45, 36, 26)], options: ['17', '107', '71'], answer: '17' },
        { type: 'build', say: 'Show 1 ten and 8 ones with sticks.', target: 18 },
        {
          type: 'choose', bg: 'park', say: 'Brain teaser! My ones are the wheels of a car. My tens are the noses on your face. Which number am I?',
          scene: [E('car', '🚗', 30, 50, 26), E('nose', '👃', 72, 50, 22)], options: ['41', '14', '5'], answer: '14',
          hint: 'A car has 4 wheels. You have 1 nose. 1 ten and 4 ones!',
        },
      ],
    },

    // 8 ─────────────────────────────────────────────
    {
      id: 'hop-forward', icon: '🐸', title: 'Hop Forward',
      steps: [
        {
          type: 'teach', bg: 'park',
          scene: [...NL10, frog(2)],
          beats: [
            { say: 'This is a number line. Mr Froggy is on 2.', set: { n2: yellow } },
            { say: 'One!', wait: 150, set: { frog: { x: tx(3) } } },
            { say: 'Two!', wait: 150, set: { frog: { x: tx(4) } } },
            { say: 'Three!', wait: 150, set: { frog: { x: tx(5) } } },
            { say: 'Four!', wait: 150, set: { frog: { x: tx(6) } } },
            { say: 'Froggy hopped 4 steps forward and reached 6! Going forward, the numbers get bigger.', set: { n6: yellow }, pulse: 'n6' },
          ],
        },
        { type: 'hop', say: 'Froggy is on 4. Make Froggy hop 3 steps forward! Tap Hop and count.', from: 4, steps: 3 },
        { type: 'hop', say: 'Froggy is on 2. Hop 5 steps forward!', from: 2, steps: 5 },
        {
          type: 'tap', bg: 'park', say: 'Froggy is on 5. If Froggy hops 3 steps forward, where will it land? Tap the number.',
          scene: [...NL10.map((t) => (t.id === 'n5' ? { ...t, ...yellow } : t)), frog(5)], answer: 'n8',
          hint: 'Count with your finger: 6, 7, 8!',
        },
        { type: 'choose', bg: 'paper', say: 'Which number is missing?', scene: row(['5', '6', '?', '8']), options: ['9', '7', '4'], answer: '7' },
        { type: 'choose', bg: 'paper', say: 'Count forward. Which number comes next?', scene: row(['11', '12', '13', '?']), options: ['14', '15', '10'], answer: '14' },
        { type: 'mission', emoji: '🔘', say: 'Mission! Draw a number line from 0 to 10. Put a button on 4 and move it 3 steps ahead. Where are you?' },
      ],
    },

    // 9 ─────────────────────────────────────────────
    {
      id: 'hop-backward', icon: '🔙', title: 'Hop Backward',
      steps: [
        {
          type: 'teach', bg: 'park',
          scene: [...NL10, frog(7)],
          beats: [
            { say: 'Now Froggy hops backward. Froggy is on 7.', set: { n7: yellow } },
            { say: 'One!', wait: 150, set: { frog: { x: tx(6) } } },
            { say: 'Two!', wait: 150, set: { frog: { x: tx(5) } } },
            { say: 'Three!', wait: 150, set: { frog: { x: tx(4) } } },
            { say: 'Froggy hopped 3 steps back and reached 4! Going backward, the numbers get smaller.', set: { n4: yellow }, pulse: 'n4' },
          ],
        },
        { type: 'hop', say: 'Froggy is on 6. Hop 2 steps backward!', from: 6, steps: 2, dir: -1 },
        { type: 'hop', say: 'Froggy is on 9. Hop 4 steps backward!', from: 9, steps: 4, dir: -1 },
        { type: 'choose', bg: 'paper', say: 'Count backward. Which number comes next?', scene: row(['20', '19', '18', '?']), options: ['17', '16', '19'], answer: '17' },
        { type: 'choose', bg: 'paper', say: 'Which number is missing?', scene: row(['10', '9', '?', '7']), options: ['6', '8', '11'], answer: '8' },
        { type: 'mission', emoji: '🔘', say: 'Mission! Put a button on 6 on your number line and move it 2 steps back. Where are you now?' },
      ],
    },

    // 10 ────────────────────────────────────────────
    {
      id: 'compare', icon: '🐊', title: 'Bigger or Smaller',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [...numberLine(0, 10, 62)],
          beats: [
            { say: 'Look at 5 and 8 on the number line.', set: { n5: yellow, n8: { color: '#9fe3a8' } } },
            { say: '5 is closer to zero. So 5 is SMALLER.', pulse: 'n5', label: L('SMALLER', tx(5), 38, PURPLE) },
            { say: '8 is farther from zero. So 8 is BIGGER.', pulse: 'n8', label: L('BIGGER', tx(8), 38, ORANGE) },
            {
              scene: [card('a', '4', 24, 52, 22, 30), card('sign', '<', 50, 52, 16, 22, { color: YELLOW }), card('b', '6', 76, 52, 22, 30), E('croc', '🐊', 50, 18, 18, { p: 1 })],
              say: 'Meet Hungry Croc! The open mouth always faces the BIGGER number. 4 is less than 6.', pulse: 'sign',
            },
            { say: '6 is greater than 4.', set: { a: { text: '6' }, b: { text: '4' }, sign: { text: '>' } }, pulse: 'sign' },
            { say: '5 and 5 are the same. 5 is equal to 5!', set: { a: { text: '5' }, b: { text: '5' }, sign: { text: '=' } }, pulse: 'sign' },
          ],
        },
        { type: 'tap', bg: 'paper', say: 'Tap the GREATER number.', scene: [card('a', '6', 32, 48, 24, 32), card('b', '7', 68, 48, 24, 32)], answer: 'b' },
        { type: 'tap', bg: 'paper', say: 'Tap the SMALLER number.', scene: [card('a', '18', 32, 48, 24, 32), card('b', '12', 68, 48, 24, 32)], answer: 'b', hint: 'Both have 1 ten. Look at the ones: 2 is smaller than 8.' },
        { type: 'choose', bg: 'paper', say: 'Which sign goes in the middle?', scene: compare('7', '9'), options: ['<', '>', '='], answer: '<', hint: 'The open mouth faces the bigger number, 9!' },
        { type: 'choose', bg: 'paper', say: 'Which sign goes here?', scene: compare('18', '14'), options: ['<', '>', '='], answer: '>', hint: 'The open mouth faces the bigger number, 18!' },
        { type: 'choose', bg: 'paper', say: 'And here?', scene: compare('8', '8'), options: ['<', '>', '='], answer: '=', hint: 'They are the same!' },
        { type: 'choose', bg: 'paper', say: 'One more! Which sign?', scene: compare('16', '6'), options: ['<', '>', '='], answer: '>', hint: 'A two-digit number is always bigger than a one-digit number!' },
        { type: 'mission', emoji: '🃏', say: 'Mission! Write two numbers on paper. Ask Papa which one is greater, and check if he is right!' },
      ],
    },

    // 11 ────────────────────────────────────────────
    {
      id: 'before-after-between', icon: '↔️', title: 'Before, After, Between',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [...numberLine(0, 10, 60), E('btn', '🔘', tx(4), 46, 10, { p: 1 })],
          beats: [
            { say: 'The button is on 4.', set: { n4: yellow } },
            { say: 'Just BEFORE 4 comes 3.', set: { n3: { color: '#9fe3a8' } }, pulse: 'n3', label: L('BEFORE', tx(3), 84, GREEN) },
            { say: 'Just AFTER 4 comes 5.', clear: 1, set: { n5: { color: '#ffb3c7' } }, pulse: 'n5', label: L('AFTER', tx(5), 84, '#ff5c8a') },
            { say: '4 is IN-BETWEEN 3 and 5!', clear: 1, pulse: 'n4', label: L('BETWEEN', tx(4), 84, ORANGE) },
          ],
        },
        { type: 'tap', bg: 'paper', say: 'Which number comes just BEFORE 11? Tap it.', scene: numberLine(10, 20, 55), answer: 'n10' },
        { type: 'tap', bg: 'paper', say: 'Which number comes just AFTER 14? Tap it.', scene: numberLine(10, 20, 55), answer: 'n15' },
        { type: 'tap', bg: 'paper', say: 'Which number is IN-BETWEEN 16 and 18? Tap it.', scene: numberLine(10, 20, 55), answer: 'n17' },
        { type: 'choose', bg: 'park', say: 'The ants are in a line. Which number is in-between?', scene: [E('x1', '🐜', 22, 40, 14, { p: 1 }), E('x2', '🐜', 50, 40, 14, { p: 1 }), E('x3', '🐜', 78, 40, 14, { p: 1 }), ...row(['4', '?', '6'], 66, 14, 18)], options: ['8', '5', '7'], answer: '5' },
        { type: 'choose', bg: 'park', say: 'Which number is in-between these two?', scene: [E('x1', '🐜', 22, 40, 14, { p: 1 }), E('x2', '🐜', 50, 40, 14, { p: 1 }), E('x3', '🐜', 78, 40, 14, { p: 1 }), ...row(['18', '?', '20'], 66, 14, 18)], options: ['17', '19', '15'], answer: '19' },
        { type: 'mission', emoji: '🗣️', say: 'Mission! Play a game with Papa. He says a number, and you say the number just after it!' },
      ],
    },

    // 12 ────────────────────────────────────────────
    {
      id: 'ordering', icon: '📶', title: 'Putting in Order',
      steps: [
        {
          type: 'teach', bg: 'room',
          scene: [...bowl('x', 20, 3), ...bowl('y', 50, 5), ...bowl('z', 80, 2)],
          beats: [
            { say: 'Three bowls of marbles: 3, 5 and 2.' },
            {
              scene: [...bowl('z', 20, 2), ...bowl('x', 50, 3), ...bowl('y', 80, 5), card('k1', '2', 20, 86, 10, 13), card('k2', '3', 50, 86, 10, 13), card('k3', '5', 80, 86, 10, 13)],
              say: 'Let us put them in order: 2, 3, 5. From smallest to greatest!',
            },
            {
              bg: 'paper',
              scene: [card('a', '9', 22, 70, 18, 24), card('b', '12', 50, 50, 18, 24), card('c', '16', 78, 30, 18, 24)],
              say: 'Ascending order means smallest to greatest. Like climbing UP the stairs!', label: L('ASCENDING ⬆', 50, 90, GREEN),
            },
            {
              bg: 'paper',
              scene: [card('a', '18', 22, 30, 18, 24), card('b', '15', 50, 50, 18, 24), card('c', '7', 78, 70, 18, 24)],
              say: 'Descending order means greatest to smallest. Like going DOWN a slide!', label: L('DESCENDING ⬇', 50, 90, ORANGE),
            },
          ],
        },
        { type: 'order', bg: 'paper', say: 'Tap from SMALLEST to GREATEST.', scene: cardsOf([11, 8, 10, 9]), order: ['v8', 'v9', 'v10', 'v11'], hint: 'Start with the smallest number!' },
        { type: 'order', bg: 'paper', say: 'Now tap from GREATEST to SMALLEST.', scene: cardsOf([16, 20, 12, 17]), order: ['v20', 'v17', 'v16', 'v12'], hint: 'Start with the greatest number!' },
        { type: 'order', bg: 'paper', say: 'Ascending order: smallest to greatest!', scene: cardsOf([14, 9, 2, 17]), order: ['v2', 'v9', 'v14', 'v17'] },
        { type: 'order', bg: 'paper', say: 'Descending order: greatest to smallest!', scene: cardsOf([4, 10, 3, 6]), order: ['v10', 'v6', 'v4', 'v3'] },
        { type: 'mission', emoji: '🍬', say: 'Mission! Put 3, 5 and 2 toffees in three bowls. Arrange the bowls from smallest to greatest!' },
      ],
    },

    // 13 ────────────────────────────────────────────
    {
      id: 'boss', icon: '👑', title: 'Champion Challenge',
      steps: [
        {
          type: 'teach', bg: 'mission',
          scene: [E('crown', '👑', 50, 48, 36, { p: 1 })],
          beats: [{ say: 'Champion Challenge! Show everything you learned about numbers!', pulse: 'crown' }],
        },
        { type: 'count', bg: 'park', say: 'Count the flowers!', scene: grid('f', 12, '🌼', 11, 6), options: ['11', '13', '12'], answer: '12' },
        { type: 'choose', bg: 'paper', say: 'What number is on the abacus?', scene: [abacus(1, 5)], options: ['15', '51', '6'], answer: '15' },
        { type: 'choose', bg: 'paper', say: 'Which sign goes here?', scene: compare('6', '10'), options: ['<', '>', '='], answer: '<' },
        { type: 'choose', bg: 'paper', say: 'Which sign goes here?', scene: compare('12', '12'), options: ['<', '>', '='], answer: '=' },
        { type: 'build', say: 'Make 17 with sticks!', target: 17 },
        { type: 'hop', say: 'Froggy is on 3. Hop 4 steps forward!', from: 3, steps: 4 },
        { type: 'order', bg: 'paper', say: 'Tap from SMALLEST to GREATEST.', scene: cardsOf([5, 1, 7, 2]), order: ['v1', 'v2', 'v5', 'v7'] },
        { type: 'match', say: 'Last one! Match the numbers with their names.', pairs: [['14', 'fourteen'], ['8', 'eight'], ['17', 'seventeen']] },
      ],
    },
  ],
};
