// EVS homework: the school's "Revision, Grade 1 EVS, Animals and Weather" (30 Dec 2026), made into games. All its 33
// questions are in here, sorted by what they are about:
//   ew-animals   A 1-3, 6, 7 (fill in the blank) · B 1-3, 6, 8 (true or false) · D 1, 2 · E (match)
//   ew-weather   A 4, 5, 8 · B 4, 5, 7 · D 3, 4
//   ew-letters   C (the missing letter)
// On the paper the first answer is always the right one, and nearly every sentence is true. She finds such patterns
// (30 Dec), so here the answers are mixed, a third one stands beside the worksheet's two, and chance chooses at each
// start whether a sentence is the true or the false one (unit.draw).
// She reads the sentences herself, as on the paper: a tap on a word says it. The question about a blank Mithu asks aloud.
import { drawTruth } from './english-read-myself.js';

const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });
const slug = (t) => t.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const mix = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);

// A fact in English, then what it means. pics: the first one stands there at once, [word, picture] comes with its word.
const show = (en, hi, ...pics) => ({ type: 'teach', bg: 'paper', scene: [E('pic', pics[0], 50, 46, 46, { p: 1 })], beats: [{ say: en, pics, wait: 300 }, { say: hi, show: en, wait: 400 }] });
// A: the sentence with a word missing. others: the worksheet's other word first.
const blank = (skill, pic, text, word, others, say, sayHi, hint) => ({
  type: 'choose', ladder: true, skill, rid: `ew-blank-${slug(text)}`, label: `missing word: ${text}`, want: word, bg: 'paper', scene: [E('pic', pic, 50, 48, 46, { p: 1 })],
  read: text.replace(new RegExp(`\\b${word}\\b`), '____'), say, sayHi, hint, options: [word, ...others], answer: word, after: { say: text },
});
// B: she reads the sentence alone. yes, no: [the sentence, its Hindi]
const fact = (name, skill, pic, yes, no) => {
  const page = ([text, hi], ok) => ({
    type: 'choose', ladder: true, read: text, skill, rid: `ew-tf-${slug(text)}`, label: `true or false: ${text}`, want: ok ? 'True' : 'False', bg: 'paper',
    say: 'Read it yourself. True, or false?', sayHi: `${hi} सही, या गलत?`, hint: text, scene: [E('pic', pic, 50, 48, 46, { p: 1 })],
    options: ['True', 'False'], keepOrder: true, answer: ok ? 'True' : 'False', after: { say: yes[0] },
  });
  return { by: name, of: { yes: page(yes, true), no: page(no, false) } };
};
// D: three pictures with their words. The first one is right.
const which = (rid, skill, q, hi, hint, opts) => ({
  type: 'tap', ladder: true, skill, rid: `ew-${rid}`, label: q, want: opts[0][1], bg: 'paper', say: q, sayHi: hi, hint,
  scene: mix(opts).flatMap(([pic, word], k) => [E(word, pic, 20 + 30 * k, 42, 28), S(`n-${word}`, 'card', 20 + 30 * k, 80, 29, 14, { text: word, fs: Math.min(7.5, 58 / word.length), for: word })]),
  answer: opts[0][1], after: { say: `${opts[0][1]}!` },
});
// C: the word with an empty place, and three letters.
const missing = (word, at, others, pic) => ({
  type: 'tap', ladder: true, skill: 'letters', rid: `ew-letter-${word}`, label: `missing letter in ${word}`, want: word[at], bg: 'paper',
  say: `${word[0].toUpperCase()}${word.slice(1)}! Which letter is missing?`, show: 'Which letter is missing? 🔊', sayHi: 'कौन सा अक्षर छूट गया है? शब्द को धीरे धीरे बोलो।', hint: `Say it slowly: ${word}. Which letter fits?`,
  scene: [E('pic', pic, 21, 32, 30, { p: 1 }), S('w', 'card', 68, 32, 56, 26, { text: `${word.slice(0, at)}<span class="slot">_</span>${word.slice(at + 1)}`, fs: Math.min(15, 88 / word.length), p: 1 }),
    ...mix([word[at], ...others]).map((l, k) => S(`L${l}`, 'card', 20 + 30 * k, 77, 21, 27, { text: l, fs: 18 }))],
  answer: `L${word[at]}`, fill: { card: 'w', word, at },
});

const units = [
  {
    id: 'ew-animals', icon: '#tiger', title: 'Animals', draw: () => drawTruth(['fish', 'lion', 'camel', 'cow', 'bird']),
    steps: [
      show('A lion lives in a den. A bird lives in a nest.', 'Den मतलब शेर की गुफा। Nest मतलब चिड़िया का घोंसला।', '#den', ['nest', '#nest']),
      blank('animals', '#lion', 'A lion lives in a den.', 'den', ['nest', 'box'], 'Where does a lion live?', 'शेर कहाँ रहता है?', 'It is dark, and made of stone!'),
      blank('animals', '#bird', 'A bird lives in a nest.', 'nest', ['den', 'net'], 'Where does a bird live?', 'चिड़िया कहाँ रहती है?', 'It is in the tree, and the eggs are in it!'),
      blank('animals', '#fish', 'A fish lives in water.', 'water', ['tree', 'nest'], 'Where does a fish live?', 'मछली कहाँ रहती है?', 'A fish can swim!'),
      show('A dog is a pet. A tiger is a wild animal.', 'Pet मतलब पालतू, जो हमारे साथ रहता है। Wild मतलब जंगली, जो जंगल में रहता है।', '#dog', ['tiger', '#tiger']),
      fact('fish', 'animals', '#fish', ['A fish lives in water.', 'मछली पानी में रहती है।'], ['A fish lives on land.', 'मछली ज़मीन पर रहती है।']),
      blank('animals', '#dog', 'A dog is a pet animal.', 'pet', ['wild', 'big'], 'Is a dog a pet, or a wild animal?', 'कुत्ता कैसा जानवर है? पालतू, या जंगली?', 'A dog lives with us!'),
      fact('lion', 'animals', '#lion', ['A lion is a wild animal.', 'शेर जंगली जानवर है।'], ['A lion is a pet animal.', 'शेर पालतू जानवर है।']),
      show('A camel lives in the desert.', 'Desert मतलब रेगिस्तान। वहाँ बहुत रेत होती है, और पानी बहुत कम।', '#camel'),
      fact('camel', 'animals', '#camel', ['A camel lives in the desert.', 'ऊँट रेगिस्तान में रहता है।'], ['A camel lives in water.', 'ऊँट पानी में रहता है।']),
      blank('animals', '#cow', 'A cow gives us milk.', 'milk', ['juice', 'water'], 'What does a cow give us?', 'गाय हमें क्या देती है?', 'It is white, and we drink it!'),
      which('wool', 'animals', 'Which animal gives us wool?', 'ऊन कौन सा जानवर देता है? ऊन से स्वेटर बनता है।', 'Look for the soft white coat!', [['#lamb', 'sheep'], ['#dog', 'dog'], ['#cow', 'cow']]),
      which('trunk', 'animals', 'Which animal has a long trunk?', 'लंबी सूँड किस जानवर की है?', 'It is very big!', [['#elephant', 'elephant'], ['#cat', 'cat'], ['#camel', 'camel']]),
      fact('cow', 'animals', '#cow', ['A cow gives us milk.', 'गाय हमें दूध देती है।'], ['A cow gives us juice.', 'गाय हमें juice देती है।']),
      fact('bird', 'animals', '#bird', ['Birds have wings.', 'चिड़ियों के पंख होते हैं।'], ['Birds have a trunk.', 'चिड़ियों की सूँड होती है।']),
      {
        type: 'match', skill: 'animals', rid: 'ew-match', label: 'match: cow, lion, fish, bird, camel', w: 43, fs: 7, say: 'Match them! Tap an animal, then tap its words.', show: 'Match them! 🔊', sayHi: 'हर जानवर के लिए सही वाक्य ढूँढो!',
        pairs: [['#cow', 'cow', 'gives us milk'], ['#lion', 'lion', 'a wild animal'], ['#fish', 'fish', 'lives in water'], ['#bird', 'bird', 'lives in a nest'], ['#camel', 'camel', 'lives in desert', 'Lives in the desert!']]
          .map(([pic, word, line, aloud = `${line[0].toUpperCase()}${line.slice(1)}!`]) => [{ text: `${pic} ${word}`, fs: 9, say: `${word}!` }, { text: line, say: aloud }]),
      },
    ],
  },
  {
    id: 'ew-weather', icon: '#umbrella', title: 'Weather', draw: () => drawTruth(['raincoat', 'sun', 'cold']),
    steps: [
      show('On a rainy day we use an umbrella, or a raincoat.', 'Rainy day मतलब बारिश का दिन।', '#umbrella', ['raincoat', '#raincoat']),
      blank('weather', '#umbrella', 'We use an umbrella on a rainy day.', 'rainy', ['sunny', 'windy'], 'When do we use an umbrella?', 'हम छाता कब लेते हैं?', 'It keeps the water away!'),
      fact('raincoat', 'weather', '#raincoat', ['We use a raincoat on a rainy day.', 'बारिश के दिन हम raincoat पहनते हैं।'], ['We use a raincoat on a sunny day.', 'धूप के दिन हम raincoat पहनते हैं।']),
      blank('weather', '#sun', 'The sun shines brightly on a sunny day.', 'sunny', ['cloudy', 'rainy'], 'When does the sun shine brightly?', 'सूरज तेज़ कब चमकता है?', 'You can see the sun in this word!'),
      show('Winter is cold. We wear woollen clothes. Summer is very hot.', 'Winter मतलब सर्दी, और summer मतलब गर्मी। Woollen clothes मतलब ऊनी कपड़े।', '#snowman', ['Summer', '#sun']),
      blank('weather', '#snowman', 'We wear woollen clothes in winter season.', 'winter', ['summer', 'rainy'], 'When do we wear woollen clothes?', 'हम ऊनी कपड़े कब पहनते हैं?', 'It is very cold then!'),
      which('hot', 'weather', 'Which weather is very hot?', 'बहुत गर्मी कब होती है?', 'We want to eat ice cream then!', [['#sun', 'summer'], ['#snowman', 'winter'], ['#rain', 'rainy']]),
      fact('sun', 'weather', '#sun', ['The sun shines brightly on a sunny day.', 'धूप के दिन सूरज तेज़ चमकता है।'], ['The sun shines brightly on a rainy day.', 'बारिश के दिन सूरज तेज़ चमकता है।']),
      which('dark-clouds', 'weather', 'Which weather has dark clouds and rain?', 'काले बादल और बारिश कब होती है?', 'We need an umbrella then!', [['#rain', 'rainy'], ['#sun', 'sunny'], ['#snowman', 'winter']]),
      fact('cold', 'weather', '#snowman', ['We feel cold in winter.', 'सर्दी में हमें ठंड लगती है।'], ['We feel cold in summer.', 'गर्मी में हमें ठंड लगती है।']),
      { type: 'speak', kind: 'read', skill: 'speak', rid: 'ew-say-rainy', label: 'read: It is a rainy day.', text: 'It is a rainy day.', say: 'Now read this one to me!', sayHi: 'अब ये वाला मुझे पढ़कर सुनाओ!', bg: 'paper', scene: [E('pic', '#rain', 50, 48, 44, { p: 1 })] },
    ],
  },
  {
    id: 'ew-letters', icon: '#raincoat', title: 'Missing letters',
    steps: [
      missing('lion', 1, ['e', 'a'], '#lion'),
      missing('tiger', 3, ['a', 'i'], '#tiger'),
      missing('rain', 2, ['e', 'y'], '#rain'),
      missing('monkey', 4, ['i', 'a'], '#monkey'),
      missing('sunny', 2, ['m', 'u'], '#sun'),
      missing('winter', 4, ['a', 'i'], '#snowman'),
      missing('cloudy', 4, ['b', 'p'], '#cloud'),
      missing('raincoat', 5, ['a', 'u'], '#raincoat'),
    ],
  },
];

export default {
  id: 'evs-homework',
  title: 'EVS Homework',
  log: true, // keep each session for the parent report
  skills: { animals: 'Animals', weather: 'Weather', letters: 'Missing letters', speak: 'Speaking' },
  units,
};
