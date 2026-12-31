// I read it myself: she reads a short sentence alone and says whether it fits the picture.
// Swati reads single words well (29 of 29) but full sentences were hard (18 of 31 right at once), and she said "True" to
// 4 of 5 false sentences (29 Dec 2026). In the other games Mithu says every sentence, so nobody could see whether she
// reads. Here he does not (choose with `read`, app/engine.js): a tap on a word says that word (the diary notes it:
// word-help), and after a wrong answer he reads the sentence. True and False are balanced, and a false sentence is often
// wrong only in its last word, for she likes to read the beginning and guess the rest.
//   rf-1, rf-2   read and find: a sentence on a blank page, then a question about it
//   rd-1   words she can sound out, or knows from Picture sentences
//   rd-2   he, she, and where something is; true or false by chance
const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });
const slug = (t) => t.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');

// real: what the picture shows, when the sentence is false.
const read = (pic, text, real) => ({
  type: 'choose', ladder: true, read: text, skill: 'myself', rid: `rd-${slug(text)}`, label: `read alone: ${text}`, want: real ? 'False' : 'True', bg: 'paper',
  say: 'Read it yourself. True, or false?', sayHi: 'इसे खुद पढ़ो। Picture में यही हो रहा है, तो True। नहीं, तो False।', hint: text,
  scene: [E('pic', pic, 50, 50, 54, { p: 1 })], options: ['True', 'False'], keepOrder: true, answer: real ? 'False' : 'True', after: { say: real || text },
});
// The same picture with its true or its false sentence: which one is drawn anew each time she plays (drawTruth), so
// neither the order nor her memory of the last time gives the answer away. On 30 Dec 2026 she saw that rd-1 begins
// False, True, False, True. (rd-1 stays as it is: she has finished it.)
const either = (name, pic, yes, no) => ({ by: name, of: { yes: read(pic, yes), no: read(pic, no, yes) } });
// 2 to 4 of the 6 are true, never three alike in a row, and never four that take turns.
export function drawTruth(names, random = Math.random) {
  for (;;) {
    const t = names.map(() => (random() < 0.5 ? 'yes' : 'no'));
    const yes = t.filter((x) => x === 'yes').length;
    const row = t.map((x) => x[0]).join('');
    if (Math.abs(yes - names.length / 2) <= 1 && !/yyy|nnn|ynyn|nyny/.test(row)) return Object.fromEntries(names.map((n, k) => [n, t[k]]));
  }
}
const aloud = (pic, text) => ({
  type: 'speak', kind: 'read', skill: 'speak', rid: `rd-say-${slug(text)}`, label: `read: ${text}`, text, say: 'Now read this one to me!', sayHi: 'अब ये वाला मुझे पढ़कर सुनाओ!', bg: 'paper', scene: [E('pic', pic, 50, 48, 48, { p: 1 })],
});

// Read and find (the parent's idea, 30 Dec 2026), like a sentence on blank paper: first a page with nothing but the sentence,
// which she reads aloud (does she read it?). Then the sentence is gone, and she answers a question about it with a tap on one
// of three pictures (does she understand it?): a guess is right only once in three. Chance chooses the sentence at each start, so it can be played
// again and again as a small test. The three answers look alike where they can (bed, box, bus): she has to read to the end.
// ways: [id, picture, sentence]
// keys: the words of this sentence that are not in all three; others: the words that stand there in the other two.
const LITTLE = ['a', 'an', 'the'];
const wordsOf = (text) => text.toLowerCase().replace(/[^a-z ]/g, '').split(' ').filter((w) => !LITTLE.includes(w));
const keysOf = (text, ways) => {
  const all = ways.map(([, , t]) => wordsOf(t));
  const keys = [...new Set(wordsOf(text))].filter((w) => !all.every((x) => x.includes(w)));
  return { keys, others: [...new Set(all.flat())].filter((w) => !wordsOf(text).includes(w)) };
};
// more: more for the question page (askHi: the Hindi too, before the pictures wake up: on 31 Dec she tapped at once at "Who has a cat?").
const find = (name, q, hi, ways, more = {}) => ['page', 'question'].map((part) => ({ by: name, of: Object.fromEntries(ways.map(([id, , text]) => [id, part === 'page' ? {
  type: 'speak', kind: 'read', plain: true, skill: 'speak', rid: `rf-page-${slug(text)}`, label: `blank page: ${text}`, text, ...keysOf(text, ways), say: 'Now read this one to me!', sayHi: 'अब ये वाला मुझे पढ़कर सुनाओ!', bg: 'paper', scene: [],
} : {
  type: 'tap', ladder: true, aloneRead: text, skill: 'find', rid: `rf-${slug(text)}`, label: `understands: ${text} ${q}`, want: id, bg: 'paper',
  say: q, sayHi: hi, hint: text, after: { say: text },
  scene: ways.map(([w, pic], k) => E(w, pic, 19 + 31 * k, 50, 27)), answer: id, ...more,
}])) }));
// Which answers are right this time: never the same place for all of them.
const drawFind = (asks) => {
  for (;;) {
    const at = asks.map(([a]) => Math.floor(Math.random() * Object.keys(a.of).length));
    if (new Set(at).size > 1) return Object.fromEntries(asks.map(([a], k) => [a.by, Object.keys(a.of)[at[k]]]));
  }
};
const FIND_1 = [
  find('where-dog', 'Where is the dog?', 'कुत्ता कहाँ है?', [['bed', '#bed', 'The dog is in the bed.'], ['box', '#box', 'The dog is in the box.'], ['bus', '#bus', 'The dog is in the bus.']]),
  find('what-eats', 'What does the girl eat?', 'लड़की क्या खाती है?', [['apple', '#apple', 'The girl eats an apple.'], ['banana', '#banana', 'The girl eats a banana.'], ['cake', '#cake', 'The girl eats a cake.']]),
  find('who-sleeps', 'Who sleeps on the bed?', 'Bed पर कौन सोता है?', [['cat', '#cat', 'The cat sleeps on the bed.'], ['dog', '#dog', 'The dog sleeps on the bed.'], ['boy', '#boy', 'The boy sleeps on the bed.']]),
  find('who-has', 'Who has a cat?', 'बिल्ली किसके पास है?', [['man', '#man', 'The boy has a dog. The man has a cat.'], ['boy', '#boy', 'The man has a dog. The boy has a cat.'], ['girl', '#girl', 'The boy has a dog. The girl has a cat.']]),
];
const FIND_2 = [
  find('where-hen', 'Where is the hen?', 'मुर्गी कहाँ है?', [['nest', '#nest', 'The hen is in the nest.'], ['net', '#net', 'The hen is in the net.'], ['box', '#box', 'The hen is in the box.']], { askHi: true }),
  find('what-has', 'What does the boy have?', 'लड़के के पास क्या है?', [['ball', '#ball-red', 'The boy has a ball.'], ['bell', '#bell', 'The boy has a bell.'], ['book', '#book-closed', 'The boy has a book.']], { askHi: true }),
  find('who-under', 'Who is under the tree?', 'पेड़ के नीचे कौन है?', [['man', '#man', 'The man is under the tree.'], ['monkey', '#monkey', 'The monkey is under the tree.'], ['mouse', '#mouse', 'The mouse is under the tree.']], { askHi: true }),
  find('who-naps', 'Who sleeps?', 'कौन सोता है?', [['pig', '#pig', 'The dog runs. The pig sleeps.'], ['dog', '#dog', 'The pig runs. The dog sleeps.'], ['cat', '#cat', 'The dog runs. The cat sleeps.']], { askHi: true }),
];

const units = [
  {
    id: 'rd-1', icon: '#girl-read', title: 'I read it myself',
    steps: [
      {
        type: 'teach', bg: 'paper', scene: [E('pic', '#cat-run', 50, 38, 44, { p: 1 }), S('c', 'card', 50, 85, 64, 18, { p: 1, text: 'The cat runs.', fs: 9, color: '#fff0a3' })],
        beats: [
          { say: 'पहले पूरा वाक्य पढ़ो, फिर picture देखो। एक जैसा है, तो True। अलग है, तो False।', show: 'Read. Look. True, or false?', pulse: 'c', wait: 300 },
          { say: 'कोई शब्द मुश्किल लगे, तो उस पर tap करो।', show: 'A hard word? Tap it!', wait: 200 },
        ],
      },
      read('#cat-sleep', 'The cat runs.', 'The cat sleeps.'),
      read('#girl-apple', 'The girl eats an apple.'),
      read('#dog-ball', 'The dog has a hat.', 'The dog has a ball.'),
      read('#boy-kick', 'The boy kicks the ball.'),
      read('#girl-read', 'The girl reads a book.'),
      read('#sleeping', 'The boy is in the bus.', 'The boy is in the bed.'),
      aloud('#pig', 'The pig is big.'),
    ],
  },
  {
    id: 'rd-2', icon: '#puppy-lost', title: 'I read it myself 2', needs: 'rd-1', draw: () => drawTruth(['dog', 'grandma', 'puppy', 'man', 'she', 'he']),
    steps: [
      either('dog', '#dog-muddy', 'The dog is dirty.', 'The dog is clean.'),
      either('grandma', '#grandma-cake', 'Grandma has a cake.', 'Grandma has a dog.'),
      either('puppy', '#puppy-lost', 'The puppy is under the tree.', 'The puppy is in the bus.'),
      either('man', '#man-dog', 'The man has a dog.', 'The man has a cat.'),
      either('she', '#girl-guitar', 'She plays the guitar.', 'She plays the drum.'),
      either('he', '#runner', 'He runs fast.', 'He reads a book.'),
      aloud('#duck', 'The duck is yellow.'),
    ],
  },
  {
    id: 'rf-1', icon: '#detective', title: 'Read and find', draw: () => drawFind(FIND_1),
    steps: [
      {
        type: 'teach', bg: 'paper', scene: [E('pic', '#detective', 50, 38, 46, { p: 1 }), S('c', 'card', 50, 85, 74, 18, { p: 1, text: 'The pig is in the van.', fs: 7.5, color: '#fff0a3' })],
        beats: [{ say: 'कागज़ पर सिर्फ़ एक वाक्य है, कोई picture नहीं। उसे ज़ोर से पढ़ो, और याद रखो। फिर मेरे सवाल का जवाब ढूँढो!', show: 'Read it aloud. Then find the answer!', pulse: 'c', wait: 300 }],
      },
      ...FIND_1.flat(),
    ],
  },
  { id: 'rf-2', icon: '#magnifier', title: 'Read and find 2', needs: 'rf-1', draw: () => drawFind(FIND_2), steps: FIND_2.flat() },
];

export default {
  id: 'english-read-myself',
  title: 'I read it myself',
  log: true, // keep each session for the parent report
  skills: { myself: 'Reading a sentence alone', find: 'Understands what she reads', speak: 'Reads aloud alone' },
  units,
};
