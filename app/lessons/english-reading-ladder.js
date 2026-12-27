// English — Reading Ladder, steps 1–3: b and d, sounding out words, spelling.
// One unit = one daily session (~10 minutes). Each question has a skill and a review id (rid),
// so mistakes come back as a warm-up next time and show up in the parent report.
import { colorize, SOUNDS } from '../engine.js';

const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });
const L = (text, x, y, c = '#7c5cff') => ({ text, x, y, c });
const BLUE = '#2f6fe0';
const RED = '#e03131';

// ---------- question makers ----------
function letterCards(color) {
  const [left, right] = Math.random() < 0.5 ? ['b', 'd'] : ['d', 'b'];
  return [left, right].map((ch, k) => S(`L${ch}`, 'card', k ? 68 : 32, 76, 20, 30, { text: colorize(ch, color), fs: 24 }));
}
// When she is stuck, the speech bubble shows the helper picture: bat + ball for b, drum + stick for d.
const helper = (ch) => (ch === 'b' ? '#letter-b' : '#letter-d');
const startLetter = (word, e, color = false) => ({
  type: 'tap', skill: 'bd', rid: `bd-start-${word}`, label: `${word} starts with ${word[0]}`, want: word[0],
  say: `${word}! Does ${word} start with b, or d?`, show: 'Does it start with b or d? 🔊', bg: 'paper',
  scene: [E('pic', e, 50, 32, 30, { p: 1 }), ...letterCards(color)], answer: `L${word[0]}`,
  hint: word[0] === 'b' ? 'b is a bat, then a ball!' : 'd is a drum, then a stick!', hintPic: helper(word[0]),
  // Right answer: the picture moves aside, the word appears, and the letter flies into its place.
  fill: { word, at: 0, color, move: { pic: { x: 28 } }, x: 68, y: 32, w: 40, h: 26, fs: 15 },
});
const endLetter = (word, e, color = false) => {
  const last = word[word.length - 1];
  return {
    type: 'tap', skill: 'bd', rid: `bd-end-${word}`, label: `${word} ends with ${last}`, want: last,
    say: `${word}! Which letter is missing at the end?`, show: 'Which letter is missing at the end? 🔊', bg: 'paper',
    scene: [E('pic', e, 24, 34, 28, { p: 1 }), S('w', 'card', 68, 34, 36, 26, { text: `${colorize(word.slice(0, -1), color)}<span class="slot">_</span>`, fs: 15, p: 1 }), ...letterCards(color)],
    answer: `L${last}`, fill: { card: 'w', word, at: word.length - 1, color },
    hint: last === 'b' ? 'b is a bat, then a ball!' : 'd is a drum, then a stick!', hintPic: helper(last),
  };
};
const findAll = (letter, seq, color = false) => {
  const gap = 84 / seq.length;
  return {
    type: 'tap', skill: 'bd', rid: `bd-find-${letter}-${seq}`, label: `find every ${letter}`, want: letter,
    say: `Tap ALL the ${letter}s! ${letter} says ${SOUNDS[letter]}.`, bg: 'paper', all: true,
    scene: seq.split('').map((ch, k) => S(`F${k}`, 'card', 8 + gap * (k + 0.5), 52, gap * 0.8, 30, { text: colorize(ch, color), fs: 22 })),
    answer: seq.split('').flatMap((ch, k) => (ch === letter ? [`F${k}`] : [])),
    hint: letter === 'b' ? 'b is a bat first, then the ball!' : 'd is a drum first, then the stick!', hintPic: helper(letter),
  };
};
const read = (word, pics) => ({
  type: 'blend', skill: 'read', rid: `read-${word}`, label: word, want: word, word, pics, answer: word,
  say: 'Tap each letter and listen. Then find the picture!',
});
const spell = (word, e, extra) => ({
  type: 'sentence', letters: true, skill: 'spell', rid: `spell-${word}`, label: word,
  say: `Spell ${word}. Listen: ${word}.`, show: 'Listen, then spell the word! 🔊', scene: [E('pic', e, 50, 48, 34, { p: 1 })],
  answer: word.split(''), extra: [extra],
});
const trace = (letter, levels) => ({ type: 'trace', letter, levels, skill: 'write', rid: `write-${letter}`, label: `write ${letter}`, want: letter, say: `Write ${letter}.` });
const P = (w, e) => ({ w, e });
const mission = (emoji, text) => ({ type: 'mission', emoji, say: text });
const sideBySide = () => (Math.random() < 0.5 ? [30, 70] : [70, 30]);
// Picture + the real word + the same word with b and d swapped (dog / bog): read the b or d inside a word.
const swapBD = (w) => w.replace(/[bd]/g, (ch) => (ch === 'b' ? 'd' : 'b'));
const wordPick = (word, e) => {
  const [x1, x2] = sideBySide();
  return {
    type: 'tap', skill: 'bd', rid: `bd-word-${word}`, label: `read ${word} (not ${swapBD(word)})`, want: word,
    say: `Which word says ${word}?`, show: 'Which word is it? 🔊', bg: 'paper',
    scene: [E('pic', e, 50, 30, 28, { p: 1 }), S('Wok', 'card', x1, 74, 30, 24, { text: word, fs: 14 }), S('Wno', 'card', x2, 74, 30, 24, { text: swapBD(word), fs: 14 })],
    after: { set: { Wok: { x: 50 }, Wno: { hide: true } }, say: `${word}!` },
    answer: 'Wok', hint: word.includes('b') && word.indexOf('b') < (word.indexOf('d') + 1 || 99) ? 'b is a bat, then a ball!' : 'd is a drum, then a stick!',
    hintPic: helper(word.includes('b') && word.indexOf('b') < (word.indexOf('d') + 1 || 99) ? 'b' : 'd'),
  };
};
// The help after a wrong word: its letters, one by one.
const lookFor = (word) => (word.length === 1 ? `Look for the letter ${word.toUpperCase()}!` : `Look for the letters ${word.toUpperCase().split('').join(', ')}!`);
// Little words (sight words): tap the word you hear, among look-alikes.
const sight = (word, others) => {
  const words = [word, ...others].sort(() => Math.random() - 0.5);
  const gap = 84 / words.length;
  return {
    type: 'tap', skill: 'sight', rid: `sight-${word}-${others.join('')}`, label: `read "${word}"`, want: word,
    say: `Tap the word: ${word}.`, show: 'Tap the word you hear! 🔊', bg: 'paper',
    scene: words.map((w, k) => S(`S_${w}`, 'card', 8 + gap * (k + 0.5), 50, gap * 0.8, 30, { text: w, fs: 14 })),
    answer: `S_${word}`, hint: lookFor(word),
  };
};
// Find a little word inside a sentence (each word is a card).
const findWord = (sentence, word, e) => {
  const words = sentence.split(' ');
  // Each card as wide as its word: with equal cards "park." stuck out of its own.
  const size = words.map((w) => w.length + 1.6);
  const all = size.reduce((a, b) => a + b);
  const wide = size.map((n) => (94 * n) / all);
  const fs = Math.min(12, ...words.map((w, k) => ((wide[k] - 2) * 1.33 - 3) / (w.length * 0.58)));
  let end = 3;
  const cards = words.map((w, k) => { end += wide[k]; return S(`F${k}`, 'card', end - wide[k] / 2, 70, wide[k] - 2, 22, { text: w, fs }); });
  return {
    type: 'tap', skill: 'sight', rid: `find-${word}-${sentence}`, label: `find "${word}" in "${sentence}"`, want: word,
    say: `Find the word ${word}.`, show: 'Find the word you hear! 🔊', bg: 'paper',
    scene: [E('pic', e, 50, 26, 24, { p: 1 }), ...cards],
    answer: words.flatMap((w, k) => (w.replace(/[.!?]/g, '').toLowerCase() === word.toLowerCase() ? [`F${k}`] : [])), hint: lookFor(word),
  };
};
// Tiny sentence with a gap: pick the word that fits the picture.
const fillGap = (sentence, e, right, wrong) => {
  const [x1, x2] = sideBySide();
  return {
    type: 'tap', skill: 'sentence', rid: `gap-${sentence}-${right}`, label: `${sentence.replace('___', right)}`, want: right,
    say: 'Read the sentence. Which word goes in the gap?', bg: 'paper',
    scene: [E('pic', e, 50, 22, 22, { p: 1 }), S('sent', 'card', 50, 52, 70, 18, { text: sentence, fs: 10, p: 1 }),
      S('Gok', 'card', x1, 82, 26, 18, { text: right, fs: 11 }), S('Gno', 'card', x2, 82, 26, 18, { text: wrong, fs: 11 })],
    answer: 'Gok', hint: `${sentence.replace('___', right)} Tap the word ${right}!`,
  };
};
const build = (words, e, extra = []) => ({
  type: 'sentence', skill: 'sentence', rid: `build-${words.join(' ')}`, label: words.join(' '),
  say: 'Put the words in order to make a sentence.', scene: [E('pic', e, 50, 48, 32, { p: 1 })], answer: words, extra,
});
// Teach a few little words: each card is shown, spelled and read.
// Two or three words, then her turn; `more`: the second group of the same day.
const teachWords = (words, more = false) => ({
  type: 'teach', bg: 'paper',
  scene: [S('w', 'card', 50, 46, 40, 34, { text: words[0], fs: 24 })],
  beats: [
    ...(more ? [] : [{ say: 'Some little words come in almost every sentence. Let us learn them by heart!' }]),
    ...words.map((w) => ({ set: { w: { text: w } }, pulse: 'w', say: `This word is ${w}. ${w.split('').join(', ')}. ${w}!` })),
  ],
});

// Picture groups for reading (each word with two look-alike words).
const CAT = P('cat', '🐈'); const HAT = P('hat', '🎩'); const BAT = P('bat', '🦇'); const RAT = P('rat', '🐀');
const VAN = P('van', '🚐'); const MAN = P('man', '👨'); const CAN = P('can', '🥫'); const MAP = P('map', '🗺️'); const PAN = P('pan', '🍳');
const DOG = P('dog', '🐕'); const FOX = P('fox', '🦊'); const BOX = P('box', '📦'); const LOG = P('log', '🪵');
const PIG = P('pig', '🐖'); const PIN = P('pin', '📌'); const BIN = P('bin', '🗑️'); const SIX = P('six', '6️⃣');
const BED = P('bed', '#bed-side'); const HEN = P('hen', '🐔'); const PEN = P('pen', '🖊️'); const NET = P('net', '🥅');
const BUS = P('bus', '🚌'); const SUN = P('sun', '☀️'); const CUP = P('cup', '☕'); const BUG = P('bug', '🐛');

export default {
  id: 'english-reading-ladder',
  title: 'Reading Ladder',
  track: true,
  skills: { bd: 'b and d', read: 'Reading 3-letter words', spell: 'Spelling 3-letter words', sight: 'Little words (the, is, a…)', sentence: 'Tiny sentences', write: 'Writing b and d' },
  // Two of these (no colours) start every session from Day 2, so b and d keep coming back.
  drill: {
    perSession: 2,
    from: 1,
    steps: [
      startLetter('bag', '🎒'), startLetter('duck', '🦆'), startLetter('bell', '🔔'), startLetter('door', '🚪'), startLetter('bus', '🚌'),
      startLetter('dog', '🐕'), startLetter('bat', '🏏'), startLetter('dice', '🎲'), startLetter('book', '📖'), startLetter('drum', '🥁'),
      startLetter('bird', '🐦'), startLetter('deer', '🦌'), startLetter('boat', '⛵'), startLetter('doll', '🪆'), startLetter('bee', '🐝'),
      endLetter('bed', '#bed-side'), endLetter('web', '🕸️'), endLetter('crab', '🦀'), endLetter('hand', '✋'), endLetter('tub', '🛁'), endLetter('bread', '🍞'),
      wordPick('dog', '🐕'), wordPick('bed', '#bed-side'), wordPick('bus', '🚌'), wordPick('duck', '🦆'), wordPick('ball', '🏀'),
      wordPick('drum', '🥁'), wordPick('door', '🚪'), wordPick('book', '📖'), wordPick('bat', '🦇'), wordPick('dice', '🎲'),
      findAll('b', 'dbdbbd'), findAll('d', 'bdbddb'),
    ],
  },
  units: [
    // ── Step 1: b and d ─────────────────────────────
    {
      id: 'bd-1', icon: '🏏', title: 'Day 1 · Meet b and d',
      steps: [
        {
          // One thing at a time, centred. b = bat, then ball. d = drum, then stick. bed looks like a bed.
          type: 'teach', bg: 'paper',
          scene: [S('b', 'card', 32, 46, 26, 40, { text: colorize('b', true), fs: 30 }), E('ball', '🏀', 70, 46, 30)],
          beats: [
            { say: 'This is b. b says buh. Ball starts with b!', pulse: 'b' },
            { scene: [E('bat', '#bat-up', 44, 46, 46), E('ball', '#ball-red', 90, 62.6, 18, { hide: true })], say: 'Look! b starts with a bat, standing up.', pulse: 'bat' },
            { set: { ball: { x: 55.5, hide: false } }, say: 'Then the ball rolls next to it. Bat, then ball!', wait: 900 },
            { scene: [E('lb', '#letter-b', 32, 46, 46), S('b', 'card', 70, 46, 26, 40, { text: colorize('b', true), fs: 30 })], say: 'Bat, then ball. That is b!', pulse: 'b' },
            { scene: [S('d', 'card', 32, 46, 26, 40, { text: colorize('d', true), fs: 30 }), E('dog', '🐕', 70, 46, 30)], say: 'This is d. d says duh. Dog starts with d!', pulse: 'd' },
            { scene: [E('drum', '#drum-front', 45.5, 59.6, 24), E('stk', '#drumstick', 57.5, 20, 46, { hide: true })], say: 'd starts with a round drum.', pulse: 'drum' },
            { set: { stk: { y: 46, hide: false } }, say: 'Then the stick comes down next to it. Drum, then stick!', wait: 900 },
            { scene: [E('ld', '#letter-d', 32, 46, 46), S('d', 'card', 70, 46, 26, 40, { text: colorize('d', true), fs: 30 })], say: 'Drum, then stick. That is d!', pulse: 'd' },
            { scene: [E('bw', '#bed-word', 50, 46, 56)], say: 'Remember the word bed. b at the start, d at the end.' },
            { scene: [E('bw', '#bed-word', 29, 48, 38), E('bs', '#bed-side', 72, 48, 38)], say: 'It looks like a bed! b is the head of the bed, d is the foot.' },
            { scene: [E('th', '#thumbs-bed', 50, 46, 50)], say: 'Make two fists with thumbs up, like this. The left hand makes b, the right hand makes d. Bed!' },
          ],
        },
        startLetter('ball', '🏀', true), startLetter('dog', '🐕', true), startLetter('bus', '🚌', true), startLetter('duck', '🦆', true),
        findAll('b', 'bdbbdb', true),
        endLetter('web', '🕸️', true), endLetter('red', '🟥', true),
        startLetter('book', '📖', true), startLetter('drum', '🥁', true),
        mission('✏️', 'Mission! Write b and d five times each in your notebook. For b, say bat and ball. For d, say drum and stick!'),
      ],
    },
    {
      id: 'bd-2', icon: '🥁', title: 'Day 2 · b or d?',
      steps: [
        startLetter('bat', '🏏', true), startLetter('door', '🚪', true), startLetter('bee', '🐝', true), startLetter('deer', '🦌', true),
        endLetter('crab', '🦀', true), endLetter('hand', '✋', true),
        findAll('d', 'dbddbd', true),
        startLetter('boat', '⛵', true), startLetter('donut', '🍩', true),
      ],
    },
    {
      id: 'bd-3', icon: '🎓', title: 'Day 3 · b or d without colours',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [E('lb', '#letter-b', 30, 46, 46), E('ld', '#letter-d', 70, 46, 46)],
          beats: [
            { say: 'No more colours today! Remember: b is a bat, then a ball.', pulse: 'lb' },
            { say: 'd is a drum, then a stick.', pulse: 'ld' },
            { scene: [E('bw', '#bed-word', 29, 48, 38), E('bs', '#bed-side', 72, 48, 38)], say: 'And the word bed looks like a bed! b is the head, d is the foot.' },
          ],
        },
        startLetter('bear', '🐻'), startLetter('doll', '🪆'), startLetter('box', '📦'), startLetter('dice', '🎲'),
        endLetter('tub', '🛁'), endLetter('bird', '🐦'), endLetter('bread', '🍞'),
        findAll('b', 'dbbdbd'), findAll('d', 'bddbdb'),
      ],
    },

    // ── Step 2: sounding out words ───────────────────
    {
      id: 'read-a', icon: '🐈', title: 'Day 4 · Read words with a',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [S('c', 'card', 31, 34, 16, 30, { text: 'c', fs: 22 }), S('a', 'card', 50, 34, 16, 30, { text: 'a', fs: 22 }), S('t', 'card', 69, 34, 16, 30, { text: 't', fs: 22 }), E('pic', '🐈', 50, 78, 20, { hide: true })],
          beats: [
            { say: "Let's read words! Every letter has a sound." },
            { say: 'c says kuh.', pulse: 'c' },
            { say: 'a says aa.', pulse: 'a' },
            { say: 't says tuh.', pulse: 't' },
            { say: 'Now say them fast. kuh, aa, tuh. Cat!', set: { pic: { hide: false } } },
          ],
        },
        read('cat', [CAT, HAT, BAT]), read('hat', [HAT, CAT, RAT]), read('bat', [BAT, RAT, HAT]),
        read('van', [VAN, MAN, CAN]), read('man', [MAN, VAN, PAN]), read('map', [MAP, PAN, CAN]),
        startLetter('bus', '🚌'), startLetter('dog', '🐕'),
      ],
    },
    {
      id: 'read-oi', icon: '🦊', title: 'Day 5 · Read words with o and i',
      steps: [
        read('dog', [DOG, FOX, BOX]), read('box', [BOX, DOG, LOG]), read('fox', [FOX, BOX, DOG]), read('log', [LOG, DOG, FOX]),
        read('pig', [PIG, PIN, BIN]), read('pin', [PIN, BIN, PIG]), read('bin', [BIN, PIN, SIX]), read('six', [SIX, PIG, PIN]),
      ],
    },
    {
      id: 'read-eu', icon: '🐔', title: 'Day 6 · Read words with e and u',
      steps: [
        read('bed', [BED, HEN, PEN]), read('hen', [HEN, PEN, NET]), read('pen', [PEN, BED, HEN]), read('net', [NET, PEN, BED]),
        read('bus', [BUS, SUN, CUP]), read('sun', [SUN, BUS, BUG]), read('cup', [CUP, BUG, SUN]), read('bug', [BUG, CUP, BUS]),
      ],
    },

    {
      id: 'bd-4', icon: '🔍', title: 'Day 7 · b and d inside words',
      steps: [
        trace('b', ['full', 'dotted']), trace('d', ['full', 'dotted']),
        {
          type: 'teach', bg: 'paper',
          scene: [S('dog', 'card', 32, 46, 30, 30, { text: 'dog', fs: 18 }), S('bog', 'card', 68, 46, 30, 30, { text: 'bog', fs: 18 }), E('pic', '🐕', 50, 79, 22, { p: 1 })],
          beats: [
            { say: 'Today b and d hide inside words! Look carefully.' },
            { scene: [S('dog', 'card', 32, 46, 30, 30, { text: 'dog', fs: 18 }), E('ld', '#letter-d', 70, 46, 40)], say: 'This one says dog. It starts with d: a drum, then a stick.', pulse: 'dog' },
            { scene: [S('bog', 'card', 32, 46, 30, 30, { text: 'bog', fs: 18 }), E('lb', '#letter-b', 70, 46, 40)], say: 'This one starts with b: a bat, then a ball. It says bog. That is not a real word!', pulse: 'bog' },
            { scene: [S('dog', 'card', 32, 46, 30, 30, { text: 'dog', fs: 18 }), S('bog', 'card', 68, 46, 30, 30, { text: 'bog', fs: 18 }), E('pic', '🐕', 50, 79, 22, { p: 1 })], say: 'So the dog picture goes with dog!', pulse: 'dog' },
          ],
        },
        wordPick('dog', '🐕'), wordPick('bed', '#bed-side'), wordPick('bus', '🚌'), wordPick('duck', '🦆'), wordPick('ball', '🏀'),
        startLetter('bat', '🏏'), startLetter('dice', '🎲'), findAll('d', 'dbbdbd'), endLetter('bird', '🐦'),
      ],
    },

    // ── Step 3: spelling ─────────────────────────────
    {
      id: 'spell-a', icon: '🧩', title: 'Day 8 · Spell words with a',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [E('pic', '🐈', 50, 40, 34, { p: 1 })],
          beats: [{ say: 'Now YOU make the words! Listen to the word, then tap the letters in order. Cat: kuh, aa, tuh.' }],
        },
        spell('cat', '🐈', 'k'), spell('hat', '🎩', 'n'), spell('bat', '🦇', 'd'), spell('van', '🚐', 'f'),
        spell('man', '👨', 'n'), spell('map', '🗺️', 'b'),
        read('rat', [RAT, CAT, HAT]), read('can', [CAN, VAN, MAN]),
      ],
    },
    {
      id: 'spell-oi', icon: '🐖', title: 'Day 9 · Spell words with o and i',
      steps: [
        spell('dog', '🐕', 'b'), spell('box', '📦', 'd'), spell('fox', '🦊', 'v'), spell('pig', '🐖', 'b'),
        spell('pin', '📌', 'm'), spell('bin', '🗑️', 'd'), spell('six', '6️⃣', 'z'),
        read('log', [LOG, DOG, BOX]),
      ],
    },
    {
      id: 'spell-eu', icon: '☀️', title: 'Day 10 · Spell words with e and u',
      steps: [
        spell('bed', '#bed-side', 'b'), spell('hen', '🐔', 'm'), spell('pen', '🖊️', 'b'), spell('net', '🥅', 'm'),
        spell('bus', '🚌', 'd'), spell('sun', '☀️', 'm'), spell('cup', '☕', 'k'), spell('bug', '🐛', 'd'),
      ],
    },
    {
      id: 'bd-5', icon: '🦸', title: 'Day 11 · b and d super challenge',
      steps: [
        trace('b', ['dotted', 'thin']), trace('d', ['dotted', 'thin']),
        wordPick('drum', '🥁'), wordPick('door', '🚪'), wordPick('book', '📖'), wordPick('bat', '🦇'),
        startLetter('bell', '🔔'), startLetter('deer', '🦌'), startLetter('bag', '🎒'),
        endLetter('crab', '🦀'), endLetter('bread', '🍞'), findAll('b', 'bddbdb'),
      ],
    },
    {
      id: 'ladder-champ', icon: '👑', title: 'Day 12 · Champion Day',
      steps: [
        {
          type: 'teach', bg: 'mission',
          scene: [E('crown', '👑', 50, 48, 36, { p: 1 })],
          beats: [{ say: 'Champion day! Letters, reading and spelling. You can do it!', pulse: 'crown' }],
        },
        startLetter('dolphin', '🐬'), startLetter('banana', '🍌'), endLetter('web', '🕸️'), findAll('b', 'bddbbd'),
        read('fox', [FOX, BOX, DOG]), read('sun', [SUN, BUS, CUP]),
        spell('cat', '🐈', 'd'), spell('dog', '🐕', 'b'), spell('bus', '🚌', 'd'),
        mission('📖', 'Mission! Find 3 words with b and 3 words with d in your English book. Show Papa!'),
      ],
    },

    // ── Step 4: little words ─────────────────────────
    {
      id: 'sight-1', icon: '👀', title: 'Day 13 · Little words: the, is, a, I, can',
      steps: [
        teachWords(['the', 'is']), sight('the', ['is', 'can']), sight('is', ['it', 'the']),
        teachWords(['a', 'I', 'can'], true), sight('can', ['cat', 'is']), sight('I', ['a', 'is']),
        findWord('The cat is big.', 'is', '🐈'), findWord('I can run.', 'can', '🏃'), findWord('I see the sun.', 'the', '☀️'),
        sight('a', ['I', 'at']),
      ],
    },
    {
      id: 'sight-2', icon: '🔎', title: 'Day 14 · Little words: my, see, go, we, like',
      steps: [
        teachWords(['my', 'see']), sight('my', ['me', 'we']), sight('see', ['she', 'the']),
        teachWords(['go', 'we', 'like'], true), sight('go', ['to', 'no']), sight('we', ['me', 'my']), sight('like', ['look', 'lake']),
        findWord('I like my dog.', 'like', '🐕'), findWord('We go to the park.', 'go', '🛝'), findWord('I see a bee.', 'see', '🐝'),
      ],
    },

    // ── Step 5: tiny sentences ───────────────────────
    {
      id: 'tiny-1', icon: '🧱', title: 'Day 15 · Tiny sentences',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [E('pic', '🐈', 50, 30, 26, { p: 1 }), S('sent', 'card', 50, 70, 60, 20, { text: 'I see a cat.', fs: 12 })],
          beats: [{ say: 'Words make sentences! I, see, a, cat. I see a cat!', pulse: 'sent' }],
        },
        fillGap('I see a ___.', '🐕', 'dog', 'bog'), fillGap('The ___ is hot.', '☀️', 'sun', 'bus'), fillGap('I can ___.', '🏃', 'run', 'sun'),
        fillGap('My ___ is red.', '🚌', 'bus', 'bed'),
        build(['I', 'see', 'a', 'cat'], '🐈'), build(['I', 'can', 'run'], '🏃'), build(['I', 'like', 'my', 'dog'], '🐕'),
      ],
    },
    {
      id: 'tiny-2', icon: '🏗️', title: 'Day 16 · Sentences with a full stop',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [S('sent', 'card', 50, 46, 64, 22, { text: 'The bus is big.', fs: 13 }), E('pic', '🚌', 50, 82, 16, { p: 1 })],
          beats: [{ say: 'A sentence starts with a capital letter, and ends with a full stop. The bus is big.', pulse: 'sent' }],
        },
        fillGap('The ___ is on the bed.', '🐈', 'cat', 'hat'), fillGap('We ___ to the park.', '🛝', 'go', 'no'),
        build(['The', 'bus', 'is', 'big', '.'], '🚌'), build(['I', 'see', 'the', 'sun', '.'], '☀️'),
        build(['We', 'like', 'the', 'dog', '.'], '🐕', ['bog']), build(['The', 'duck', 'can', 'swim', '.'], '🦆', ['buck']),
        mission('🗣️', 'Mission! Say a tiny sentence about your toy to Mumma, like: I like my teddy!'),
      ],
    },
  ],
};
