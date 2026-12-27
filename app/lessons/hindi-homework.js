// Hindi homework: the school's "Hindi Grade 1, Revision 6" (December 2026), made into games. All its 35 questions
// are in here, sorted by मात्रा, one मात्रा a day: ऐ, ओ, औ, अं, अः, and the counting (गिनती, 16 to 20) at the end.
//   Q1 (अ) the right name for the picture (the options are the worksheet's own), Q1 (आ) put the letters in order,
//   Q2 (अ) match picture and word, Q2 (आ) the word that is missing in the sentence, Q3 count and pick the number.
// Each part begins like her Hindi book: a letter and its sign make a sound, the sound begins a word (क, कै, कैमरा),
// with the sign in pink. Then it is her turn (she finds the sign), and after that she sees it next to the sign she
// could take it for (के, कै): never two pages of only listening one after the other.
// She often reads the first letter and guesses the rest (चूहा: चुहा, सुराही: सूरज). So wrong answers begin like the
// right one, and she has to read to the end of the word.
// Mithu speaks Hindi here (lang: 'hi' on every page: engine.js SAYS).
const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });
const card = (id, text, x, y, w, h, fs, more = {}) => S(id, 'card', x, y, w, h, { text, fs, ...more });
const YELLOW = '#ffd23f';

// ---------- a word with its sign in pink ----------
// A letter and its sign are one drawing, so the sign cannot get its own colour: the whole syllable is pink, and
// the letter without the sign lies on it in dark (.mx in style.css).
const SYLLABLE = /[\u0904-\u0939\u0958-\u0961]\u093c?(?:\u094d[\u0915-\u0939]\u093c?)*[\u093e-\u094c]?[\u0901-\u0903]?/g;
const pink = (word, sign) => word.replace(SYLLABLE, (part) => (part.includes(sign) ? `<span class="mx" data-b="${part.replace(sign, '')}">${part}</span>` : part));

// ---------- pages ----------
const hi = (page) => ({ lang: 'hi', bg: 'paper', ...page });
// Like the book: the letter, the letter with its sign, and a word that begins with it.
// (A syllable alone never stands at the end of a spoken line: the voice says its vowel too open there, and "तो बना टो।"
// came out like टौ. docs/voice.md)
const newSign = (sign, [letter, joined, word, pic], says) => hi({
  type: 'teach',
  scene: [card('letter', letter, 24, 29, 24, 36, 25, { p: 1 }), card('joined', pink(joined, sign), 58, 29, 28, 36, 25, { hide: true, p: 1, color: '#fff4fa' }),
    E('pic', pic, 27, 75, 26, { hide: true, p: 1 }), card('word', pink(word, sign), 68, 75, 46, 24, 15, { hide: true, p: 1 })],
  beats: [
    { say: says[0], cards: [['मात्रा', 'joined']], wait: 500 },
    { say: says[1], pulses: [[letter, 'letter'], [joined, 'joined']], wait: 400 },
    { say: says[2], cards: [[word, 'pic'], [word, 'word']], wait: 300 },
  ],
});
// Two signs that look alike, side by side, each with a word that begins with it.
const alike = (two) => hi({
  type: 'teach',
  scene: two.flatMap(([sign, joined, word, pic], k) => [card(`j${k}`, sign ? pink(joined, sign) : joined, 27 + 46 * k, 22, 24, 30, 21, { p: 1 }), E(`p${k}`, pic, 27 + 46 * k, 58, 22, { p: 1 }),
    card(`w${k}`, sign ? pink(word, sign) : word, 27 + 46 * k, 88, 36, 17, 11, { p: 1 })]),
  beats: two.map(([, joined, word, , say], k) => ({ say, pulses: [[joined, `j${k}`], [word, `w${k}`]], wait: 400 })),
});
// Words and what they mean, each with its picture: [word, '#picture', what Mithu says].
const meanings = (sign, list) => hi({
  type: 'teach',
  scene: list.flatMap(([word, pic], k) => [E(`p${k}`, pic, 19 + 31 * k, 40, 25, { hide: true, p: 1 }), card(`w${k}`, pink(word, sign), 19 + 31 * k, 80, 28, 20, 11, { hide: true, p: 1 })]),
  beats: list.map(([, , say], k) => ({ say, set: { [`p${k}`]: { hide: false }, [`w${k}`]: { hide: false } }, pulse: `w${k}`, wait: 400 })),
});
const findAll = (name, letters, sign, hint) => hi({
  type: 'tap', all: true, skill: 'sign', rid: `hi-find-${name}`, label: `find every ${name} की मात्रा`, want: letters.filter((l) => l.includes(sign)).join(', '),
  say: `${name} की मात्रा वाले सब अक्षर ढूँढो!`, hint,
  scene: letters.map((l, k) => card(`f${k}`, l, 20 + 30 * (k % 3), k < 3 ? 29 : 74, 24, 34, 22)),
  answer: letters.flatMap((l, k) => (l.includes(sign) ? [`f${k}`] : [])),
});
// Q1 (अ): the name of the picture. The first option is the right one (the game mixes them).
const name = (pic, options, hint) => hi({
  type: 'choose', skill: 'word', rid: `hi-name-${options[0]}`, label: `picture: ${options[0]}`, want: options[0], say: 'इस चित्र का सही नाम क्या है?',
  scene: [E('pic', pic, 50, 47, 46, { p: 1 })], options, answer: options[0], hint, after: { say: `${options[0]}!` },
});
// She hears the word and finds how it is written, among words that look nearly the same.
const written = (pic, options, hint) => hi({
  type: 'choose', skill: 'word', rid: `hi-written-${options[0]}`, label: `which is ${options[0]}? (${options.slice(1).join(', ')})`, want: options[0],
  say: `${options[0]}! सही शब्द ढूँढो।`, show: 'सही शब्द ढूँढो! 🔊', scene: [E('pic', pic, 50, 47, 46, { p: 1 })], options, answer: options[0], hint,
});
// Q1 (आ): the letters in the right order. `extra` is the same letter with the sign she could take it for.
const join = (letters, extra, pic, hint) => hi({
  type: 'sentence', letters: true, skill: 'join', rid: `hi-join-${letters.join('')}`, label: `make ${letters.join('')}`, want: letters.join(''),
  say: 'अक्षर जोड़कर सही शब्द बनाओ!', scene: pic ? [E('pic', pic, 50, 48, 40, { p: 1 })] : [card('q', '?', 50, 48, 30, 40, 26, { p: 1, color: YELLOW })],
  answer: letters, extra: [extra], hint, sounds: {},
});
// Q2 (अ): picture and word.
const pairs = (id, ...list) => hi({
  type: 'match', skill: 'word', rid: `hi-match-${id}`, label: `match: ${list.map(([w]) => w).join(', ')}`, w: 40, fs: 11,
  pairs: list.map(([word, pic, fs = 18]) => [{ text: pic, fs, say: `${word}!` }, { text: word, say: `${word}!` }]),
});
// Q2 (आ): the missing word of a sentence; then the whole sentence is heard.
const gap = (sentence, pic, options, hint) => {
  const [before, after] = sentence.split(options[0]);
  return hi({
    type: 'choose', skill: 'gap', rid: `hi-gap-${options[0]}`, label: sentence, want: options[0], say: 'खाली जगह में कौन सा शब्द आएगा?',
    scene: [E('pic', pic, 50, 36, 36, { p: 1 }), card('line', `${before}____${after}`, 50, 83, 94, 22, 10, { p: 1 })],
    options, answer: options[0], hint, after: { set: { line: { text: sentence } }, say: sentence },
  });
};
// She reads a sentence aloud: practice, it always ends happily.
const read = (text, pic) => hi({
  type: 'speak', kind: 'echo', skill: 'speak', rid: `hi-read-${text}`, label: `read: ${text}`, text, noModel: true, say: 'अब तुम पढ़कर सुनाओ!',
  scene: [E('pic', pic, 50, 46, 42, { p: 1 })],
});

// ---------- Q3: counting on from ten ----------
const NUMBERS = { 11: 'ग्यारह', 12: 'बारह', 13: 'तेरह', 14: 'चौदह', 15: 'पंद्रह', 16: 'सोलह', 17: 'सत्रह', 18: 'अठारह', 19: 'उन्नीस', 20: 'बीस' };
const digits = (n) => String(n).replace(/\d/g, (d) => '०१२३४५६७८९'[d]);
const countOn = (n, pic, options, say) => hi({
  type: 'count', skill: 'count', rid: `hi-count-${n}`, label: `count ${n}`, from: 10, nums: Object.fromEntries(Object.entries(NUMBERS).filter(([k]) => k <= n)), say,
  scene: [
    card('ten', '', 50, 17, 96, 24, 8, { p: 1, z: 1, color: '#eaf3ff' }),
    ...Array.from({ length: 10 }, (_, k) => E(`t${k}`, pic, 8.5 + 7.7 * k, 17, 7, { p: 1, calm: true })), card('tenN', digits(10), 90, 17, 12, 16, 9, { p: 1, z: 6, color: YELLOW }),
    ...Array.from({ length: n - 10 }, (_, k) => E(`a${k}`, pic, 14 + 18 * (k % 5), k < 5 ? 47 : 78, 13)),
  ],
  options: options.map(digits), answer: digits(n),
});

const units = [
  {
    id: 'hi-ai', lang: 'hi', icon: '#camera', title: 'ऐ की मात्रा',
    steps: [
      newSign('ै', ['क', 'कै', 'कैमरा', '#camera'], ['ये है ऐ की मात्रा। अक्षर के ऊपर दो लाइनें!', 'क में ऐ की मात्रा लगी, तो कै बन गया!', 'कै से कैमरा!']),
      findAll('ऐ', ['बे', 'बै', 'मै', 'मे', 'थै', 'थे'], 'ै', 'ऊपर दो लाइनें देखो!'),
      alike([['े', 'के', 'केला', '#banana', 'एक लाइन हो, तो के से केला।'], ['ै', 'कै', 'कैमरा', '#camera', 'दो लाइनें हों, तो कै से कैमरा।']]),
      name('#camera', ['कैमरा', 'बैग', 'मैना'], 'पहला अक्षर कै है!'),
      name('#bull', ['बैल', 'थैला', 'तैराक'], 'ये खेत में काम करता है। पहला अक्षर बै है!'),
      written('#bull', ['बैल', 'बेल', 'बाल'], 'बैल में ब के ऊपर दो लाइनें हैं!'),
      pairs('ai', ['मैना', '#myna'], ['बैग', '#schoolbag'], ['थैला', '#cloth-bag']),
      gap('वैभव थैला लाया।', '#cloth-bag', ['थैला', 'थाली', 'ठेला'], 'शब्द को पूरा पढ़ो। थ के ऊपर दो लाइनें!'),
      gap('कैलाश पैसा लाया।', '#coin', ['पैसा', 'पैर', 'पेड़'], 'शब्द को आख़िर तक पढ़ो!'),
      read('कैलाश पैसा लाया।', '#coin'),
    ],
  },
  {
    id: 'hi-o', lang: 'hi', icon: '#peacock', title: 'ओ की मात्रा',
    steps: [
      newSign('ो', ['ट', 'टो', 'टोपी', '#cap'], ['ये है ओ की मात्रा। एक डंडा, और ऊपर एक लाइन!', 'ट में ओ की मात्रा लगी, तो टो बन गया!', 'टो से टोपी!']),
      findAll('ओ', ['बो', 'बे', 'ले', 'लो', 'टो', 'टे'], 'ो', 'एक डंडा, और ऊपर एक लाइन देखो!'),
      alike([['े', 'मे', 'मेमना', '#lamb', 'सिर्फ़ ऊपर लाइन हो, तो मे से मेमना।'], ['ो', 'मो', 'मोर', '#peacock', 'डंडा भी हो, तो मो से मोर।']]),
      join(['टो', 'पी'], 'टे', '#cap', 'पहला अक्षर टो है। एक डंडा, और ऊपर एक लाइन!'),
      join(['भो', 'ज', 'न'], 'भे', '#thali', 'भोजन मतलब खाना। पहला अक्षर भो है!'),
      pairs('o', ['लोमड़ी', '#fox'], ['बोतल', '#bottle'], ['खरगोश', '#rabbit']),
      written('#bottle', ['बोतल', 'बोरी', 'बोली'], 'शब्द को आख़िर तक पढ़ो। बोतल में आख़िरी अक्षर ल है!'),
      gap('राज खरगोश देख।', '#rabbit', ['खरगोश', 'खरबूजा', 'खटिया'], 'सबका पहला अक्षर ख है। आख़िर तक पढ़ो!'),
      gap('मोर नाच रहा है।', '#peacock', ['मोर', 'मोती', 'मोजा'], 'सबका पहला अक्षर मो है। आख़िर तक पढ़ो!'),
      read('मोर नाच रहा है।', '#peacock'),
    ],
  },
  {
    id: 'hi-au', lang: 'hi', icon: '#crow', title: 'औ की मात्रा',
    steps: [
      newSign('ौ', ['ल', 'लौ', 'लौकी', '#gourd'], ['ये है औ की मात्रा। एक डंडा, और ऊपर दो लाइनें!', 'ल में औ की मात्रा लगी, तो लौ बन गया!', 'लौ से लौकी!']),
      findAll('औ', ['को', 'कौ', 'पौ', 'पो', 'चो', 'चौ'], 'ौ', 'डंडे के ऊपर दो लाइनें देखो!'),
      alike([['ो', 'लो', 'लोमड़ी', '#fox', 'ऊपर एक लाइन हो, तो लो से लोमड़ी।'], ['ौ', 'लौ', 'लौकी', '#gourd', 'ऊपर दो लाइनें हों, तो लौ से लौकी।']]),
      name('#gourd', ['लौकी', 'चौकी', 'मौसम'], 'ये एक सब्ज़ी है। पहला अक्षर लौ है!'),
      name('#crow', ['कौआ', 'हथौड़ा', 'सरौता'], 'ये काँव काँव करता है। पहला अक्षर कौ है!'),
      join(['चौ', 'ख', 'ट'], 'चो', '#door', 'चौखट दरवाज़े की होती है। पहला अक्षर चौ है!'),
      join(['कौ', 'आ'], 'को', '#crow', 'पहला अक्षर कौ है। ऊपर दो लाइनें!'),
      gap('राम ने पौधा उगाया।', '#pot-plant', ['पौधा', 'पंखा', 'पैसा'], 'सब प से शुरू होते हैं। शब्द को पूरा पढ़ो!'),
      gap('मैंने खिलौना खरीदा।', '#teddy', ['खिलौना', 'खिड़की', 'खिचड़ी'], 'सबका पहला अक्षर खि है। आख़िर तक पढ़ो!'),
      read('राम ने पौधा उगाया।', '#pot-plant'),
    ],
  },
  {
    id: 'hi-an', lang: 'hi', icon: '#kite', title: 'अं की मात्रा',
    steps: [
      newSign('ं', ['प', 'पं', 'पंखा', '#fan'], ['ये है अं की मात्रा। अक्षर के ऊपर एक बिंदी!', 'प के ऊपर बिंदी लगी, तो पं बन गया!', 'पं से पंखा!']),
      findAll('अं', ['झं', 'झ', 'त', 'तं', 'सं', 'स'], 'ं', 'ऊपर बिंदी देखो!'),
      alike([['', 'प', 'पहिया', '#wheel', 'बिंदी नहीं है, तो प से पहिया।'], ['ं', 'पं', 'पंखा', '#fan', 'बिंदी लगी है, तो पं से पंखा।']]),
      name('#flag', ['झंडा', 'घंटी', 'संदूक'], 'ये हमारे देश का है। पहला अक्षर झं है!'),
      name('#kite', ['पतंग', 'शंख', 'पंख'], 'ये आसमान में उड़ती है। इसमें तीन अक्षर हैं!'),
      pairs('an', ['पंखा', '#fan'], ['संदूक', '#trunk'], ['पतंग', '#kite']),
      gap('पलंग पर आराम फ़रमाया।', '#bed', ['पलंग', 'पतंग', 'पालक'], 'शब्द को पूरा पढ़ो। बीच में ल है!'),
      gap('हम दोनों ने शतरंज खेला।', '#chess', ['शतरंज', 'शलजम', 'शंख'], 'सबका पहला अक्षर श है। आख़िर तक पढ़ो!'),
      read('हम दोनों ने शतरंज खेला।', '#chess'),
    ],
  },
  {
    id: 'hi-ah', lang: 'hi', icon: '#namaste', title: 'अः की मात्रा',
    steps: [
      newSign('ः', ['म', 'मः', 'नमः', '#namaste'], ['ये है अः की मात्रा। अक्षर के बाद दो बिंदियाँ!', 'म के बाद दो बिंदियाँ लगीं, तो मः बन गया!', 'नमः! नमः मतलब नमस्कार।']),
      name('#namaste', ['नमः', 'जपः', 'दुःख'], 'नमस्कार करते समय बोलते हैं। पहला अक्षर न है!'),
      meanings('ः', [['प्रातः', '#sunrise', 'प्रातः मतलब सुबह।'], ['दुःख', '#kid-sad', 'दुःख मतलब दुखी होना।'], ['तपः', '#sage', 'तपः मतलब तपस्या।']]),
      name('#sunrise', ['प्रातः', 'अतः', 'तपः'], 'सूरज निकल रहा है। सुबह को क्या कहते हैं?'),
      join(['अ', 'तः'], 'त', null, 'अतः मतलब इसलिए। पहला अक्षर अ है, और आख़िर में दो बिंदियाँ!'),
      join(['दुः', 'ख'], 'दु', '#kid-sad', 'दुःख में बीच में दो बिंदियाँ हैं!'),
      pairs('ah', ['छः', '६', 15], ['तपः', '#sage'], ['प्रातः', '#sunrise']),
      read('मैं प्रातः जल्दी उठती हूँ।', '#sunrise'),
    ],
  },
  {
    id: 'hi-ginti', lang: 'hi', icon: '#abacus', title: 'गिनती १६ से २०',
    steps: [
      hi({
        type: 'teach', scene: [16, 17, 18, 19, 20].map((n, k) => card(`n${n}`, digits(n), 11 + 19.5 * k, 46, 17.5, 42, 15, { sub: String(n), hide: true, p: 1 })),
        beats: [{ say: 'चलो, सोलह से बीस तक गिनते हैं!', wait: 200 }, ...[16, 17, 18, 19, 20].map((n) => ({ say: `${NUMBERS[n]}!`, set: { [`n${n}`]: { hide: false } }, pulse: `n${n}`, wait: 200 })),
          { say: 'सोलह में छह है, और उन्नीस में नौ।', pulses: [['सोलह', 'n16'], ['उन्नीस', 'n19']], wait: 400 }],
      }),
      hi({ type: 'match', skill: 'count', rid: 'hi-digits', label: 'match १६, १८, १९ with 16, 18, 19', w: 36, fs: 14, say: 'एक जैसी संख्या की जोड़ी बनाओ!',
        pairs: [16, 18, 19].map((n) => [{ text: digits(n), say: `${NUMBERS[n]}!` }, { text: String(n), say: `${NUMBERS[n]}!` }]) }),
      countOn(16, '#hibiscus', [19, 20, 16], 'ऊपर दस फूल हैं। आगे गिनो, हर फूल पर tap करो!'),
      countOn(18, '#star', [16, 18, 19], 'ऊपर दस तारे हैं। आगे गिनो!'),
      countOn(20, '#apple', [19, 20, 16], 'ऊपर दस सेब हैं। आगे गिनो!'),
      countOn(19, '#sun', [18, 19, 17], 'ऊपर दस सूरज हैं। आगे गिनो!'),
      countOn(17, '#leaf', [20, 19, 17], 'ऊपर दस पत्ते हैं। आगे गिनो!'),
    ],
  },
];

export default {
  id: 'hindi-homework',
  title: 'हिंदी Homework',
  log: true, // keep each session for the parent report
  skills: { sign: 'Finding the मात्रा', word: 'The right word', join: 'Joining letters', gap: 'The missing word', count: 'गिनती 16 to 20', speak: 'Reading aloud' },
  units,
};
