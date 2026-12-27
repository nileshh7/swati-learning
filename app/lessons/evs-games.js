// EVS games from Swati's old worksheets and her EVS book: the questions she mixed up, with a little teaching first.
//   evs-air      clean and dirty air (she ticked "burning garbage" and crossed out "walking")
//   evs-message  letter, telephone, radio, newspaper (she had the true / false questions the wrong way round)
// The facts are her book's: air is all around us, it cannot be seen but we can feel it; smoke and dust make it dirty;
// plants, walking and bicycles keep it clean. A letter is the oldest way to send a message, a telephone the quickest.
// After each fact comes its question: never two pages of only listening one after the other.
// Mithu asks in English; the Hindi button and the second wrong answer give the question in Hindi.
const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });
const mix = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

const show = (...beats) => ({ type: 'teach', bg: 'paper', scene: [E('pic', beats[0].pics[0], 50, 46, 46, { p: 1 })], beats });
const say = (en, hi, ...pics) => [{ say: en, pics, wait: 300 }, { say: hi, show: en, wait: 400 }];
// Four pictures with their words; more than one can be right.
const tapAll = (rid, skill, q, hi, hint, opts, right) => ({
  type: 'tap', ladder: true, all: right.length > 1, skill, rid, label: q, want: opts.filter(([id]) => right.includes(id)).map(([, , w]) => w).join(', '), bg: 'paper', say: q, sayHi: hi, hint,
  scene: mix(opts).flatMap(([id, pic, word], k) => {
    const [x, y] = opts.length === 4 ? [27 + 46 * (k % 2), k < 2 ? 19 : 67] : [20 + 30 * k, 42];
    return [E(id, pic, x, y, opts.length === 4 ? 23 : 29), S(`n-${id}`, 'card', x, y + (opts.length === 4 ? 22 : 38), opts.length === 4 ? 43 : 29, 12, { text: word, fs: Math.min(7, (opts.length === 4 ? 92 : 62) / word.length), for: id })];
  }),
  answer: right.length > 1 ? right : right[0],
});
const trueFalse = (rid, skill, text, hi, answer, pic, after) => ({
  type: 'choose', ladder: true, skill, rid, label: text, want: answer, bg: 'paper', say: `${text} True, or false?`, show: text, sayHi: hi, options: ['True', 'False'], keepOrder: true, answer,
  scene: [E('pic', pic, 50, 46, 44, { p: 1 })], hint: `Think again! ${after}`, after: { say: after },
});
const sayIt = (text, pic) => ({
  type: 'speak', kind: 'echo', skill: 'speak', rid: `echo-${text.toLowerCase().replace(/[^a-z]+/g, '-')}`, label: `say: ${text}`, text, say: 'Say it with me!', bg: 'paper', scene: [E('pic', pic, 50, 45, 42, { p: 1 })],
});

const units = [
  {
    id: 'evs-air', icon: '#tree', title: 'Clean air, dirty air',
    steps: [
      show(...say('Air is all around us. We cannot see it, but we can feel it.', 'हवा हमारे चारों तरफ़ है। वो दिखती नहीं, पर महसूस होती है।', '#cloud', ['feel', '#fan'])),
      trueFalse('evs-tf-feel', 'air', 'We can feel the air.', 'हम हवा को महसूस कर सकते हैं। सही, या गलत?', 'True', '#fan', 'We cannot see the air, but we can feel it.'),
      show(...say('Smoke makes the air dirty.', 'Smoke मतलब धुआँ। धुआँ हवा को गंदा करता है।', '#factory'), ...say('Trees keep the air clean.', 'पेड़ हवा को साफ़ रखते हैं।', '#tree')),
      tapAll('evs-dirty', 'air', 'What makes the air dirty? Tap them all!', 'हवा को क्या गंदा करता है? उन सब पर tap करो!', 'Look for the smoke!',
        [['fire', '#garbage-fire', 'burning garbage'], ['crackers', '#crackers', 'crackers'], ['walk', '#runner', 'walking'], ['tree', '#sprout', 'planting trees']], ['fire', 'crackers']),
      tapAll('evs-clean', 'air', 'What keeps the air clean? Tap them all!', 'हवा को क्या साफ़ रखता है? उन सब पर tap करो!', 'Look! Which ones make no smoke?',
        [['cycle', '#bicycle', 'riding a bicycle'], ['tree', '#sprout', 'planting trees'], ['factory', '#factory', 'factory smoke'], ['fire', '#garbage-fire', 'burning garbage']], ['cycle', 'tree']),
      trueFalse('evs-tf-burning', 'air', 'Burning garbage keeps the air clean.', 'कचरा जलाने से हवा साफ़ रहती है। सही, या गलत?', 'False', '#garbage-fire', 'Burning garbage makes smoke. Smoke makes the air dirty.'),
      trueFalse('evs-tf-walking', 'air', 'Walking to school keeps the air clean.', 'पैदल स्कूल जाने से हवा साफ़ रहती है। सही, या गलत?', 'True', '#runner', 'Walking makes no smoke. It keeps the air clean.'),
      sayIt('Trees keep the air clean.', '#tree'),
    ],
  },
  {
    id: 'evs-message', icon: '#telephone', title: 'Letter or telephone?',
    steps: [
      show(...say('A letter is the oldest way to send a message. It takes many days.', 'चिट्ठी सबसे पुराना तरीका है। उसे पहुँचने में कई दिन लगते हैं।', '#letter')),
      tapAll('evs-oldest', 'message', 'Which one is the oldest way? Tap it!', 'सबसे पुराना तरीका कौन सा है? उस पर tap करो!', 'The postman brings it!',
        [['computer', '#computer', 'computer'], ['letter', '#letter', 'letter'], ['telephone', '#telephone', 'telephone']], ['letter']),
      show(...say('A telephone is the quickest way. We can talk at once!', 'Telephone सबसे तेज़ है। तुरंत बात हो जाती है!', '#telephone')),
      tapAll('evs-quickest', 'message', 'Which one is the quickest way? Tap it!', 'सबसे तेज़ तरीका कौन सा है? उस पर tap करो!', 'We can talk at once with it!',
        [['letter', '#letter', 'letter'], ['telephone', '#telephone', 'telephone'], ['newspaper', '#newspaper', 'newspaper']], ['telephone']),
      {
        type: 'match', skill: 'message', rid: 'evs-what-we-do', label: 'TV, radio, newspaper: watch, listen, read', w: 42, fs: 10, say: 'What do we do with each one? Match them!', sayHi: 'किसको देखते हैं, किसको सुनते हैं, और किसको पढ़ते हैं?',
        pairs: [['#tv', 'We watch TV.', 'We watch it.'], ['#radio', 'We listen to the radio.', 'We listen to it.'], ['#newspaper', 'We read the newspaper.', 'We read it.']]
          .map(([pic, line, word]) => [{ text: pic, fs: 18, say: line }, { text: word.replace('.', ''), fs: 8, say: line }]),
      },
      trueFalse('evs-tf-letter', 'message', 'A letter is the quickest way.', 'चिट्ठी सबसे तेज़ तरीका है। सही, या गलत?', 'False', '#letter', 'A letter takes many days. A telephone is the quickest.'),
      trueFalse('evs-tf-email', 'message', 'We can send an email from a computer.', 'Computer से email भेज सकते हैं। सही, या गलत?', 'True', '#computer', 'We can send an email from a computer.'),
      trueFalse('evs-tf-radio', 'message', 'We read the radio.', 'हम radio पढ़ते हैं। सही, या गलत?', 'False', '#radio', 'We listen to the radio. We read the newspaper.'),
      sayIt('We listen to the radio.', '#radio'),
    ],
  },
];

export default {
  id: 'evs-games',
  title: 'EVS games',
  log: true, // keep each session for the parent report
  skills: { air: 'Clean and dirty air', message: 'Sending messages', speak: 'Speaking' },
  units,
};
