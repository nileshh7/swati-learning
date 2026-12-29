// I read it myself: she reads a short sentence alone and says whether it fits the picture.
// Swati reads single words well (29 of 29) but full sentences were hard (18 of 31 right at once), and she said "True" to
// 4 of 5 false sentences (29 Dec 2026). In the other games Mithu says every sentence, so nobody could see whether she
// reads. Here he does not (choose with `read`, app/engine.js): a tap on a word says that word (the diary notes it:
// word-help), and after a wrong answer he reads the sentence. True and False are balanced, and a false sentence is often
// wrong only in its last word, for she likes to read the beginning and guess the rest.
//   rd-1   words she can sound out, or knows from Picture sentences
//   rd-2   he, she, and where something is
const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });
const slug = (t) => t.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');

// real: what the picture shows, when the sentence is false.
const read = (pic, text, real) => ({
  type: 'choose', ladder: true, read: text, skill: 'myself', rid: `rd-${slug(text)}`, label: `read alone: ${text}`, want: real ? 'False' : 'True', bg: 'paper',
  say: 'Read it yourself. True, or false?', sayHi: 'इसे खुद पढ़ो। Picture में यही हो रहा है, तो True। नहीं, तो False।', hint: text,
  scene: [E('pic', pic, 50, 50, 54, { p: 1 })], options: ['True', 'False'], keepOrder: true, answer: real ? 'False' : 'True', after: { say: real || text },
});
const aloud = (pic, text) => ({
  type: 'speak', kind: 'read', skill: 'speak', rid: `rd-say-${slug(text)}`, label: `read: ${text}`, text, say: 'Now read this one to me!', sayHi: 'अब ये वाला मुझे पढ़कर सुनाओ!', bg: 'paper', scene: [E('pic', pic, 50, 48, 48, { p: 1 })],
});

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
    id: 'rd-2', icon: '#puppy-lost', title: 'I read it myself 2', needs: 'rd-1',
    steps: [
      read('#dog-muddy', 'The dog is clean.', 'The dog is muddy.'),
      read('#grandma-cake', 'Grandma has a cake.'),
      read('#puppy-lost', 'The puppy is under the tree.'),
      read('#man-dog', 'The man has a cat.', 'The man has a dog.'),
      read('#girl-guitar', 'She plays the drum.', 'She plays the guitar.'),
      read('#runner', 'He runs fast.'),
      aloud('#duck', 'The duck is yellow.'),
    ],
  },
];

export default {
  id: 'english-read-myself',
  title: 'I read it myself',
  log: true, // keep each session for the parent report
  skills: { myself: 'Reading a sentence alone', speak: 'Speaking' },
  units,
};
