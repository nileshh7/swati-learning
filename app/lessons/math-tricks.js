// Maths tricks: the few things Swati got wrong in her school worksheets, each made clear with one picture and then
// tried a few times. She is quick at the rest of Maths, so a part is short (2 to 3 minutes).
//   mt-check   seven quick questions about numbers up to 20 (book chapter 2). One she misses brings that game of
//              chapter 2 to her path (`leads`, app/app.js); the games she does not need are left out.
//   mt-sign    49 - 1 = 50: she looked at the numbers, not at the sign
//   mt-swap    34 + 25 = 25 + __: she wrote 25, the number next to the gap
//   mt-equal   3 + 2 = 2 + ?: she said 5, the answer of the sum. '=' means both sides are the same: a balance shows it
//   mt-bundle  8 + 5 with sticks: ten ones are tied into one ten (the start of carrying)
import { numberLine } from '../engine.js';

const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });
const card = (id, text, x, y, w = 16, h = 22, more = {}) => S(id, 'card', x, y, w, h, { text, ...more });
const YELLOW = '#ffd23f';
const RED = '#e03131';
const BLUE = '#2f6fe0';
const calm = (list) => list.map((it) => ({ ...it, p: 1 }));
const sticks = (prefix, n, x0, gap = 4.4, y = 42) => Array.from({ length: n }, (_, k) => S(`${prefix}${k}`, 'stick', x0 + gap * k, y, 2.8, 36, { p: 1 }));

// ---------- the quick check ----------
const lead = (unit) => `Math|2_Numbers_up_to_20.pdf:${unit}`;
const row = (values) => values.map((v, k) => card(`c${k}`, v, 8 + (84 / values.length) * (k + 0.5), 46, 17, 24, { p: 1, ...(v === '?' && { color: YELLOW }) }));
const TEN = numberLine(0, 10, 74); // the line, then its tiles 0 to 10
const quick = (id, unit, say, sayHi, more) => ({ skill: 'numbers', rid: `mt-check-${id}`, label: say, bg: 'paper', say, sayHi, leads: lead(unit), ...more });

// ---------- plus or minus ----------
const LINE = numberLine(45, 53, 74);
const at = (n) => LINE.find((t) => t.id === `n${n}`).x;
const frogOn = (n) => E('frog', '#frog', at(n), 74 - LINE[1].h / 2 - 8, 15, { p: 1 });
const sum = (text, y = 45, w = 60, fs = 17) => card('sum', text, 50, y, w, 32, { p: 1, fs, color: YELLOW });
const plusMinus = (a, sign, options, hint) => {
  const answer = String(sign === '+' ? a + 1 : a - 1);
  const word = sign === '+' ? 'plus' : 'minus';
  return {
    type: 'choose', skill: 'sign', rid: `mt-sign-${a}${sign}1`, label: `${a} ${sign} 1`, want: answer, bg: 'paper', scene: [sum(`${a} ${sign} 1 = ?`)],
    say: `What is ${a} ${word} 1?`, sayHi: sign === '+' ? `${a} में एक और जोड़ो, तो कितना?` : `${a} में से एक निकालो, तो कितना?`, options, answer, hint, after: { say: `${a} ${word} 1 is ${answer}!`, set: { sum: { text: `${a} ${sign} 1 = ${answer}` } } },
  };
};
const whichSign = (a, b, answer, hint) => ({
  type: 'choose', skill: 'sign', rid: `mt-which-${a}-${b}`, label: `${a} ? 1 = ${b}`, want: answer, bg: 'paper', scene: [sum(`${a} <span class="gap-box">?</span> 1 = ${b}`, 45, 78)],
  say: `Which sign goes here, plus or minus?`, sayHi: 'यहाँ कौन सा निशान आएगा, plus या minus?', options: ['+', '−'], keepOrder: true, answer, hint, after: { say: `${a} ${answer === '+' ? 'plus' : 'minus'} 1 is ${b}!` },
});

// ---------- the swap trick ----------
const swap = (a, b, options, { colour = false, first = false } = {}) => {
  const paint = (n, c) => (colour ? `<span style="color:${c}">${n}</span>` : n);
  const gap = '<span class="gap-box">?</span>';
  const text = first ? `${gap} + ${paint(a, RED)} = ${paint(a, RED)} + ${paint(b, BLUE)}` : `${paint(a, RED)} + ${paint(b, BLUE)} = ${paint(b, BLUE)} + ${gap}`;
  const answer = String(first ? b : a);
  return {
    type: 'choose', skill: 'swap', rid: `mt-swap-${a}-${b}`, label: first ? `? + ${a} = ${a} + ${b}` : `${a} + ${b} = ${b} + ?`, want: answer, bg: 'paper',
    scene: [card('sum', text, 50, 45, 92, 32, { p: 1, fs: 14, color: YELLOW })], say: 'Which number is missing?', sayHi: 'दोनों तरफ़ वही दो numbers हैं, बस जगह बदली है। कौन सा number बाकी है?',
    options: options.map(String), answer, hint: `The same two numbers change places. ${answer} is missing!`, after: { say: `${a} plus ${b} is the same as ${b} plus ${a}!` },
  };
};

// ---------- both sides equal ----------
// A balance with balls on its pans. A side with less goes up; the right answer brings the missing balls and it is straight.
const TILT = 8;
const DOWN = (33.6 * Math.sin((TILT * Math.PI) / 180)) / 0.75; // how far a pan moves then
const PAN = { l: 16.4, r: 83.6 };
const beam = (tilt) => S('scale', 'scale', 50, 55, 84, 70, { tilt });
const spot = (side, k, n, dy) => { const row = Math.floor(k / 3); const inRow = Math.min(3, n - 3 * row); return { x: PAN[side] + 7.2 * ((k % 3) - (inRow - 1) / 2), y: 49.5 - 9 * row + dy }; };
// groups: [how many, picture] one after the other; hide: the balls from this one on are not there yet
const balls = (side, groups, dy, hide = 99) => {
  const all = groups.flatMap(([n, e]) => Array(n).fill(e));
  return all.map((e, k) => { const { x, y } = spot(side, k, all.length, dy); return E(`${side}${k}`, e, x, y, 9, { p: 1, calm: true, ...(k >= hide && { hide: true }) }); });
};
const RB = '#ball-red';
const MB = '#marble';
const top = (text, more = {}) => card('sum', text, 50, 12, 76, 20, { p: 1, fs: 11, color: YELLOW, ...more });
const GAP = '<span class="gap-box">?</span>';
// a + b = c + ?   (b 0: a = c + ?). seen: with balls on the pans, otherwise the numbers lie on them.
const equal = (a, b, c, options, { seen = false } = {}) => {
  const all = a + b;
  const d = all - c;
  const left = b ? `${a} + ${b}` : `${a}`;
  const right = seen ? balls('r', [[c, b === c || !b ? MB : RB], [d, b === c || !b ? RB : MB]], -DOWN, c) : [card('R', `${c} + ?`, PAN.r, 45 - DOWN, 30, 15, { p: 1, fs: 8 })];
  const leftSide = seen ? balls('l', b ? [[a, RB], [b, MB]] : [[a, RB]], DOWN) : [card('L', left, PAN.l, 45 + DOWN, 30, 15, { p: 1, fs: 8 })];
  const level = Object.fromEntries([...leftSide.map((it) => [it.id, { y: it.y - DOWN }]), ...right.map((it) => [it.id, { y: it.y + DOWN, hide: false }])]);
  if (!seen) level.R.text = `${c} + ${d}`;
  return {
    type: 'choose', ladder: true, skill: 'equal', rid: `mt-equal-${a}-${b}-${c}`, label: `${left} = ${c} + ?`, want: String(d), bg: 'paper',
    scene: [beam(-TILT), top(`${left} = ${c} + ${GAP}`), ...leftSide, ...right],
    say: 'Make both sides equal! Which number is missing?', sayHi: 'दोनों तरफ़ बराबर करना है। दूसरी तरफ़ कितने और चाहिए?', options: options.map(String), answer: String(d),
    hint: b ? `${a} plus ${b} is ${all}. ${c} plus what is ${all}?` : `This side has ${a}. ${c} plus what is ${a}?`,
    after: { say: `${c} plus ${d} is ${all} too. Both sides are equal!`, set: { ...level, scale: { tilt: 0 }, sum: { text: `${left} = ${c} + ${d}` } } },
  };
};
const isEqual = (rid, text, scene, yes, hint, after, say = 'Are both sides equal?', sayHi = 'क्या दोनों तरफ़ बराबर हैं?') => ({
  type: 'choose', ladder: true, skill: 'equal', rid: `mt-equal-${rid}`, label: `${text}: equal?`, want: yes ? 'Yes' : 'No', bg: 'paper', scene, say, sayHi, options: ['Yes', 'No'], answer: yes ? 'Yes' : 'No', hint, after: { say: after },
});

// ---------- ten ones make a ten ----------
const addSticks = (have, more, say, sayHi) => ({
  type: 'build', skill: 'bundle', rid: `mt-build-${have}-${more}`, label: `${have} + ${more} with sticks`, want: String(have + more), start: [Math.floor(have / 10), have % 10], target: have + more, say, sayHi, bg: 'paper',
});
const howMuch = (a, b, options, hint) => ({
  type: 'choose', skill: 'bundle', rid: `mt-add-${a}-${b}`, label: `${a} + ${b}`, want: String(a + b), bg: 'paper', scene: [sum(`${a} + ${b} = ?`)],
  say: `What is ${a} plus ${b}?`, sayHi: `${a} और ${b} मिलाकर कितने होते हैं?`, options: options.map(String), answer: String(a + b), hint, after: { say: `${a} plus ${b} is ${a + b}!`, set: { sum: { text: `${a} + ${b} = ${a + b}` } } },
});

const units = [
  {
    id: 'mt-check', icon: '#magnifier', title: 'Quick number check',
    steps: [
      quick('after', 'before-after-between', 'What comes just after 14?', '14 के ठीक बाद कौन सा number आता है?', { type: 'choose', scene: row(['12', '13', '14', '?']), options: ['15', '13', '16'], answer: '15', hint: 'Count: 12, 13, 14, 15!' }),
      quick('before', 'before-after-between', 'What comes just before 10?', '10 से ठीक पहले कौन सा number आता है?', { type: 'choose', scene: row(['?', '10', '11', '12']), options: ['9', '11', '8'], answer: '9', hint: 'Count: 8, 9, 10!' }),
      quick('bigger', 'compare', 'Which number is bigger? Tap it!', 'कौन सा number बड़ा है? उस पर tap करो!', { type: 'tap', scene: [card('v12', '12', 30, 48, 26, 36), card('v17', '17', 70, 48, 26, 36)], answer: 'v17', want: '17', hint: 'Both have 1 ten. Look at the ones: 7 is more than 2!' }),
      quick('sticks', 'eleven-twenty', 'The bundle has 10 sticks. How many sticks in all?', 'Bundle में 10 तीलियाँ हैं। कुल कितनी तीलियाँ हैं?', { type: 'choose', scene: [S('T', 'bundle', 28, 48, 13, 44, { p: 1 }), ...sticks('o', 6, 48, 6, 48)], options: ['16', '15', '61'], answer: '16', hint: 'Start at 10, and count on: 11, 12, 13, 14, 15, 16!' }),
      quick('name', 'number-names', 'How do we write the name of 8?', '8 का नाम कैसे लिखते हैं?', { type: 'choose', scene: [card('n', '8', 50, 46, 30, 42, { p: 1 })], options: ['eight', 'eigt', 'eghit'], answer: 'eight', hint: 'E, I, G, H, T!' }),
      quick('order', 'ordering', 'Tap the numbers in order. Start with the smallest!', 'सबसे छोटे number से शुरू करो, फिर उससे बड़ा!', { type: 'order', scene: [19, 11, 15, 8].map((v, k) => card(`v${v}`, String(v), 17 + 22 * k, k % 2 ? 60 : 38, 19, 28)), order: ['v8', 'v11', 'v15', 'v19'], want: '8, 11, 15, 19', hint: 'Which one is the smallest now?' }),
      quick('back', 'hop-backward', 'Froggy is on 8. He hops back 3 times. Where is he now?', 'मेंढक 8 पर है। वो तीन बार पीछे कूदता है। अब वो कहाँ है?', { type: 'choose', scene: [...calm(TEN), E('frog', '#frog', TEN[9].x, 74 - TEN[1].h / 2 - 8, 15, { p: 1 })], options: ['5', '6', '11'], answer: '5', hint: 'Count back from 8: 7, 6, 5!' }),
    ],
  },
  {
    id: 'mt-sign', icon: '#frog', title: 'Plus or minus?',
    steps: [
      {
        type: 'teach', bg: 'park', scene: [...calm(LINE), frogOn(49), card('sum', '49 + 1', 50, 20, 40, 24, { p: 1, fs: 14, color: YELLOW })],
        beats: [
          { say: 'Look at the sign first! Plus means go forward.', wait: 200 },
          { say: '49 plus 1 is 50.', set: { frog: { x: at(50) }, sum: { text: '49 + 1 = 50' } }, wait: 400 },
        ],
      },
      { type: 'hop', skill: 'sign', rid: 'mt-hop-49+1', label: '49 + 1 on the number line', range: [45, 53], from: 49, steps: 1, say: '49 plus 1. Which way does Froggy hop? Tap Hop!', sayHi: '49 में 1 जोड़ो। मेंढक को आगे कुदाओ!', fact: '49 plus 1 is 50!' },
      {
        type: 'teach', bg: 'park', scene: [...calm(LINE), frogOn(49), card('sum', '49 − 1', 50, 20, 40, 24, { p: 1, fs: 14, color: YELLOW })],
        beats: [
          { say: 'Minus means go back.', wait: 200 },
          { say: '49 minus 1 is 48.', set: { frog: { x: at(48) }, sum: { text: '49 − 1 = 48' } }, wait: 500 },
          { say: 'Plus मतलब आगे, minus मतलब पीछे!', show: '+ forward   − back', wait: 300 },
        ],
      },
      { type: 'hop', skill: 'sign', rid: 'mt-hop-49-1', label: '49 − 1 on the number line', range: [45, 53], from: 49, steps: 1, dir: -1, say: '49 minus 1. Which way does Froggy hop? Tap Hop!', sayHi: '49 में से 1 निकालो। मेंढक को पीछे कुदाओ!', fact: '49 minus 1 is 48!' },
      plusMinus(49, '−', ['48', '50', '49'], 'Minus means go back. One step back from 49 is 48!'),
      plusMinus(49, '+', ['50', '48', '59'], 'Plus means go forward. One step after 49 is 50!'),
      plusMinus(30, '−', ['29', '31', '20'], 'One step back from 30 is 29!'),
      plusMinus(19, '+', ['20', '18', '29'], 'One step after 19 is 20!'),
      whichSign(25, 24, '−', '24 is less than 25. So it is minus!'),
      whichSign(39, 40, '+', '40 is more than 39. So it is plus!'),
    ],
  },
  {
    id: 'mt-swap', icon: '#ball-red', title: 'The swap trick',
    steps: [
      {
        type: 'teach', bg: 'paper',
        scene: [...[0, 1, 2].map((k) => E(`r${k}`, '#ball-red', 12 + 13 * k, 36, 11, { p: 1, calm: true })), ...[0, 1].map((k) => E(`m${k}`, '#marble', 66 + 13 * k, 36, 11, { p: 1, calm: true })), card('sum', '3 + 2 = 5', 50, 78, 62, 26, { p: 1, fs: 15, color: YELLOW })],
        beats: [
          { say: '3 red balls and 2 blue balls make 5.', wait: 500 },
          { say: 'Now they change places. 2 blue balls and 3 red balls. It is still 5!', set: { r0: { x: 48 }, r1: { x: 61 }, r2: { x: 74 }, m0: { x: 12 }, m1: { x: 25 }, sum: { text: '2 + 3 = 5' } }, wait: 500 },
          { say: 'जगह बदलने से जोड़ नहीं बदलता!', show: '3 + 2 = 2 + 3', set: { sum: { text: '3 + 2 = 2 + 3' } }, wait: 400 },
        ],
      },
      swap(3, 2, [3, 2, 5], { colour: true }),
      swap(4, 1, [4, 1, 5], { colour: true }),
      swap(10, 5, [10, 5, 15]),
      swap(34, 25, [34, 25, 59], { colour: true }),
      swap(62, 13, [13, 62, 75], { first: true }),
      swap(47, 21, [47, 21, 68]),
    ],
  },
  {
    id: 'mt-equal', icon: '#scales', title: 'Both sides equal',
    steps: [
      {
        type: 'teach', bg: 'paper', scene: [beam(0), ...balls('l', [[3, RB]], 0, 2), ...balls('r', [[2, MB]], 0), top('2 = 2')],
        beats: [
          { say: 'Look! 2 balls here, and 2 balls here. Both sides are equal!', wait: 300 },
          { say: 'One more ball. This side goes down. Not equal!', set: { scale: { tilt: -TILT }, l0: { y: 49.5 + DOWN }, l1: { y: 49.5 + DOWN }, l2: { y: 49.5 + DOWN, hide: false }, r0: { y: 49.5 - DOWN }, r1: { y: 49.5 - DOWN }, sum: { text: '3 and 2' } }, wait: 400 },
        ],
      },
      isEqual('4-2', '4 and 2', [beam(-TILT), ...balls('l', [[4, RB]], DOWN), ...balls('r', [[2, MB]], -DOWN)], false, 'Look! One side is down.', '4 is more than 2. Not equal!'),
      isEqual('3-21', '3 and 2 + 1', [beam(0), top('3 = 2 + 1'), ...balls('l', [[3, RB]], 0), ...balls('r', [[2, RB], [1, MB]], 0)], true, 'Count the balls on each side!', '3 here, and 2 plus 1 is 3. Both sides are equal!'),
      {
        type: 'teach', bg: 'paper', scene: [beam(0), top('3 = 2 + 1', { fs: 13 }), ...balls('l', [[3, RB]], 0), ...balls('r', [[2, RB], [1, MB]], 0)],
        beats: [
          { say: 'This sign means equal.', pulse: 'sum', set: { sum: { text: '3 <span style="color:#e03131">=</span> 2 + 1' } }, wait: 200 },
          { say: 'इस निशान का मतलब है, दोनों तरफ़ बराबर, जैसे सीधा तराजू।', show: '=  both sides are equal', wait: 300 },
        ],
      },
      equal(4, 0, 3, [1, 4, 7], { seen: true }),
      equal(3, 2, 2, [3, 5, 2], { seen: true }),
      equal(4, 1, 3, [2, 5, 1], { seen: true }),
      isEqual('23-4', '2 + 3 = 4', [sum('2 + 3 = 4')], false, 'Count it! What is 2 plus 3?', '2 plus 3 is 5, not 4!', 'Is this right?', 'क्या ये सही है?'),
      equal(10, 5, 5, [10, 15, 5]),
      equal(47, 21, 21, [47, 68, 21]),
      isEqual('51-15', '5 + 1 = 1 + 5', [sum('5 + 1 = 1 + 5', 45, 84, 14)], true, '5 plus 1 is 6. What is 1 plus 5?', 'Both sides are 6!', 'Is this right?', 'क्या ये सही है?'),
    ],
  },
  {
    id: 'mt-bundle', icon: '#stick-bundle', title: 'Ten ones make a ten',
    steps: [
      {
        type: 'teach', bg: 'paper',
        scene: [...sticks('s', 10, 30, 4.4), S('B', 'bundle', 50, 42, 15, 48, { hide: true, p: 1 }), card('sum', '10 ones', 50, 84, 50, 20, { p: 1, fs: 11, color: YELLOW })],
        beats: [
          { say: 'Here are 10 sticks. 10 ones.', wait: 400 },
          { say: 'We tie them together. Now it is 1 ten!', set: { ...Object.fromEntries(Array.from({ length: 10 }, (_, k) => [`s${k}`, { hide: true }])), B: { hide: false }, sum: { text: '10 ones = 1 ten' } }, wait: 400 },
          { say: 'दस तीलियाँ हो जाएँ, तो उनका एक bundle बना दो!', show: '10 ones = 1 ten', wait: 300 },
        ],
      },
      addSticks(8, 5, '8 plus 5. Here are 8 sticks. Add 5 more!', 'यहाँ 8 तीलियाँ हैं। 5 और डालो!'),
      howMuch(8, 5, [13, 12, 3], '8 and 2 make a ten. Then 3 more: 13!'),
      addSticks(9, 4, '9 plus 4. Here are 9 sticks. Add 4 more!', 'यहाँ 9 तीलियाँ हैं। 4 और डालो!'),
      howMuch(9, 4, [13, 14, 5], '9 and 1 make a ten. Then 3 more: 13!'),
      addSticks(18, 4, '18 plus 4. Here is 1 ten and 8 ones. Add 4 more!', 'यहाँ एक bundle और 8 तीलियाँ हैं। 4 और डालो!'),
      howMuch(18, 4, [22, 12, 24], '18 and 2 make 20. Then 2 more: 22!'),
    ],
  },
];

export default {
  id: 'math-tricks',
  title: 'Maths tricks',
  log: true, // keep each session for the parent report
  skills: { numbers: 'Numbers up to 20', sign: 'Plus or minus', swap: 'The swap trick', equal: 'Both sides equal', bundle: 'Ten ones make a ten' },
  units,
};
