// Picture sentences: how an English sentence is put together, without question words (docs/teaching-method.md).
// Swati got 13 of 25 sentences wrong at first, most of them at the bare "Who?": the question words stopped her, not
// the story (28 Dec 2026). So here the sentence comes first. She hears it, the empty places show little pictures, and
// she finds the words by reading them. One part changes from sentence to sentence, so she feels the order: the name,
// what it does, then the thing or the place. In the last sentences the places are empty. Only at the end comes one
// question word, in a full question with its Hindi.
//   ps-1   who and what they do; then with a thing (Hindi says the thing first, English says it last)
//   ps-2   with a place; She and He for the girl and the boy
const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });
const mix = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const slug = (t) => t.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');

// The colours of the places on the sentence page (style.css .m-slot).
const COLOR = { who: '#ffe0b8', did: '#fff0a3', what: '#c5f2cf', where: '#c4e3ff' };
const ROLE = { who: 'Who?', did: 'Did what?', what: 'What?', where: 'Where?' };

// parts: [role, words, '#picture', small Hindi]. bare: no pictures in the empty places.
const listen = (pic, parts, { bare = false } = {}) => {
  const text = `${parts.map(([, words]) => words).join(' ')}.`;
  return {
    type: 'make', like: true, bare, model: true, skill: 'sentence', rid: `ps-${slug(text)}`, label: `make: ${text}`, want: text, text,
    say: 'Listen, and make the sentence!', bg: 'paper', scene: [E('pic', pic, 50, 48, 46, { p: 1 })],
    parts: parts.map(([role, words, picture, sub]) => ({ q: ROLE[role], text: words, pic: picture, sub })),
  };
};
const sayIt = (text, pic) => ({
  type: 'speak', kind: 'echo', skill: 'speak', rid: `ps-say-${slug(text)}`, label: `say: ${text}`, text, noModel: true,
  say: 'Now you say it!', bg: 'paper', scene: [E('pic', pic, 50, 45, 40, { p: 1 })],
});
// Mithu says the sentence, then each part lights up on its card; the last line is the rule in Hindi.
const show = (pic, parts, rule) => {
  const text = `${parts.map(([, words]) => words).join(' ')}.`;
  const xs = parts.length === 2 ? [30, 70] : [18, 50, 82];
  return {
    type: 'teach', bg: 'paper',
    scene: [E('pic', pic, 50, 36, 38, { p: 1 }), ...parts.map(([role, words], k) => S(`c${k}`, 'card', xs[k], 83, parts.length === 2 ? 36 : 30, 18, { p: 1, text: words, fs: parts.length === 2 ? 9 : 7, color: COLOR[role] }))],
    beats: [{ say: text, wait: 400 }, ...parts.map(([, words], k) => ({ pulse: `c${k}`, say: words, wait: 200 })), { say: rule, show: text, wait: 300 }],
  };
};
// One question word at a time, in a full question, and Mithu says its Hindi at once. opts: [id, '#picture', word]
const question = (id, say, sayHi, hint, opts, answer, after) => ({
  type: 'tap', skill: 'question', rid: `ps-q-${id}`, label: say, want: opts.find(([o]) => o === answer)[2], bg: 'paper', say, sayHi, alsoHi: true, hint,
  scene: mix(opts).flatMap(([o, pic, word], k) => [E(o, pic, [20, 50, 80][k], 43, 28), S(`n-${o}`, 'card', [20, 50, 80][k], 82, 28, 13, { text: word, fs: Math.min(7, 64 / word.length), for: o })]),
  answer, after: { say: after },
});

const CAT = ['who', 'The cat', '#cat', 'बिल्ली'];
const DOG = ['who', 'The dog', '#dog', 'कुत्ता'];
const GIRL = ['who', 'The girl', '#girl', 'लड़की'];
const BOY = ['who', 'The boy', '#boy', 'लड़का'];
const EATS = [GIRL, ['did', 'eats', '#yummy', 'खाती है'], ['what', 'an apple', '#apple', 'सेब']];
const READS = [['did', 'reads', '#girl-read', 'पढ़ती है'], ['what', 'a book', '#book', 'किताब']];
const KICKS = [['did', 'kicks', '#boy-kick', 'kick करता है'], ['what', 'the ball', '#football', 'गेंद']];
const IN_PARK = [DOG, ['did', 'plays', '#dog-ball', 'खेलता है'], ['where', 'in the park', '#family-park', 'park में']];

const units = [
  {
    id: 'ps-1', icon: '#cat-run', title: 'Picture sentences',
    steps: [
      show('#cat-run', [CAT, ['did', 'runs']], 'English में पहले नाम आता है, the cat। फिर उसका काम, runs।'),
      listen('#cat-run', [CAT, ['did', 'runs', '#cat-run', 'दौड़ती है']]),
      listen('#cat-sleep', [CAT, ['did', 'sleeps', '#cat-sleep', 'सोती है']]),
      sayIt('The cat sleeps.', '#cat-sleep'),
      show('#girl-apple', EATS, 'हिंदी में, सेब खाती है। English में उल्टा, eats an apple।'),
      listen('#girl-apple', EATS),
      listen('#girl-read', [GIRL, ...READS]),
      listen('#boy-kick', [BOY, ...KICKS], { bare: true }),
      sayIt('The boy kicks the ball.', '#boy-kick'),
      question('who-kicks', 'Who kicks the ball?', 'गेंद को kick कौन करता है?', 'Who मतलब कौन।', [['boy', '#boy', 'the boy'], ['ball', '#football', 'the ball'], ['girl', '#girl', 'the girl']], 'boy', 'Yes! The boy kicks the ball.'),
      question('who-eats', 'Who eats an apple?', 'सेब कौन खाता है?', 'Who मतलब कौन।', [['girl', '#girl-apple', 'the girl'], ['apple', '#apple', 'an apple'], ['dog', '#dog', 'the dog']], 'girl', 'Yes! The girl eats an apple.'),
    ],
  },
  {
    id: 'ps-2', icon: '#dog-ball', title: 'Longer picture sentences', needs: 'ps-1',
    steps: [
      show('#dog-ball', IN_PARK, 'जगह सबसे बाद में आती है, in the park।'),
      listen('#dog-ball', IN_PARK),
      listen('#cat-sleep', [CAT, ['did', 'sleeps', '#cat-sleep', 'सोती है'], ['where', 'on the bed', '#bed', 'bed पर']]),
      sayIt('The cat sleeps on the bed.', '#cat-sleep'),
      show('#girl-read', [['who', 'She'], ...READS], 'लड़की के लिए हम she भी कहते हैं, और लड़के के लिए he।'),
      listen('#girl-read', [['who', 'She', '#girl', 'वह (लड़की)'], ...READS]),
      listen('#boy-kick', [['who', 'He', '#boy', 'वह (लड़का)'], ...KICKS], { bare: true }),
      listen('#sleeping', [BOY, ['did', 'sleeps', '#sleeping', 'सोता है'], ['where', 'in the bed', '#bed', 'bed में']], { bare: true }),
      sayIt('He kicks the ball.', '#boy-kick'),
      question('where-dog', 'Where does the dog play?', 'कुत्ता कहाँ खेलता है?', 'Where मतलब कहाँ।', [['park', '#family-park', 'in the park'], ['bed', '#bed', 'on the bed'], ['dog', '#dog', 'the dog']], 'park', 'Yes! The dog plays in the park.'),
      question('where-cat', 'Where does the cat sleep?', 'बिल्ली कहाँ सोती है?', 'Where मतलब कहाँ।', [['bed', '#bed', 'on the bed'], ['tree', '#tree', 'in the tree'], ['cat', '#cat', 'the cat']], 'bed', 'Yes! The cat sleeps on the bed.'),
    ],
  },
];

export default {
  id: 'english-picture-sentences',
  title: 'Picture sentences',
  log: true, // keep each session for the parent report
  skills: { sentence: 'Making sentences', speak: 'Speaking', question: 'Question words' },
  units,
};
