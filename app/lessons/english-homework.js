// English homework: the school's "Practice Revision Worksheet", made into games with speaking.
// Q1 silent letters, Q2 describing words, Q3 opposites, Q4 questions about Mia's story, Q5 a story.
// (The worksheet's "pencil" has no silent letter, so it is left out.)
const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });

// ---------- Q1: the quiet (silent) letter ----------
// The word's letters as cards; `at` lists the quiet letters' places (0 = first letter). Any of them
// counts: in "knife" the k and the e are both quiet, but in "knuckle" only the first k.
// `why` is what Mithu says after the right tap, so the quiet letter makes sense (the magic e).
const quiet = (word, pic, at, why) => {
  const gap = Math.min(14, 88 / word.length);
  const x0 = 50 - (gap * word.length) / 2;
  return {
    type: 'tap', skill: 'silent', rid: `silent-${word}`, label: `quiet letter in ${word}`, want: at.map((k) => word[k]).join(' or '),
    say: `${word}! Which letter is quiet? We write it, but we do not say it.`, show: 'Which letter is quiet? 🔊', bg: 'paper',
    scene: [E('pic', pic, 50, 28, 30, { p: 1 }),
      ...word.split('').map((ch, k) => S(`L${k}`, 'card', x0 + gap * (k + 0.5), 74, gap * 0.84, 24, { text: ch, fs: 18 }))],
    answer: at.map((k) => `L${k}`), after: { say: why },
    hint: `Say it slowly: ${word}. Which letter do you not hear?`,
  };
};
const sayWord = (word, pic) => ({
  type: 'speak', kind: 'read', skill: 'speak', rid: `say-${word}`, label: `say ${word}`, want: word, text: word,
  say: 'Now you say it! Tap the microphone and read the word.', bg: 'paper', scene: [E('pic', pic, 50, 45, 40, { p: 1 })],
});

// ---------- Q2: describing words ----------
const describe = (thing, pic, word, others) => ({
  type: 'choose', skill: 'describe', rid: `describe-${thing}`, label: `${thing} is ${word}`, bg: 'paper',
  say: `Which word fits? The ${thing} is ...`, scene: [E('pic', pic, 50, 42, 44, { p: 1 })],
  options: [word, ...others], answer: word, hint: `Look at the picture. What is the ${thing} like?`,
});
const readSentence = (text, pic) => ({
  type: 'speak', kind: 'read', skill: 'speak', rid: `read-${text}`, label: `read: ${text}`, want: text, text,
  say: 'Read the sentence to me! Tap the microphone.', bg: 'paper', scene: [E('pic', pic, 50, 45, 40, { p: 1 })],
});

// ---------- Q3: opposites ----------
const pair = (a, pa, b, pb) => [`${pa} ${a}`, `${pb} ${b}`];
const opposite = (word, pic, keys) => ({
  type: 'speak', kind: 'answer', skill: 'speak', rid: `opposite-${word}`, label: `opposite of ${word}`, want: keys[0], keys,
  answer: `The opposite of ${word} is ${keys[0]}.`, say: `What is the opposite of ${word}? Tap the microphone and tell me!`,
  bg: 'paper', scene: [E('pic', pic, 50, 45, 40, { p: 1 })],
});

// ---------- Stories (Q4 and Q5) ----------
// A story is told in very small pieces, never all at once: a page is ONE sentence (a long one is cut
// at its comma into two pieces, two very short sentences may share a page), and a question follows
// almost every page. Story pages are read slower, with a quiet moment after each piece (engine:
// step.story), and she taps Next when she is ready. The picture changes with the pieces.
// The worksheet's own questions she answers by speaking; the quick ones in between are a tap on a
// picture or Yes / No, so the story keeps moving. A wrong first answer hears the sentence again.
//   line(text, ...pics): one piece; pics are '#name' (from the start) or [words, '#name'] (shown when
//   Mithu reaches those words). A plain string keeps the picture already showing.
const line = (say, ...pics) => ({ say, pics });
const page = (...beats) => {
  const bs = beats.map((b) => (typeof b === 'string' ? { say: b } : b));
  const first = bs.find((b) => b.pics)?.pics[0];
  return { type: 'teach', story: true, bg: 'paper', scene: [E('pic', Array.isArray(first) ? first[1] : first, 50, 46, 46, { p: 1 })], beats: bs };
};
const ask = (q, pic, keys, answer, hint, rid = `mia-${keys[0]}`) => ({
  type: 'speak', kind: 'answer', skill: 'speak', rid, label: q, want: answer, keys, answer, hint, storyHint: true,
  say: q, bg: 'paper', scene: [E('pic', pic, 50, 45, 40, { p: 1 })],
});
// Tap the right picture; each picture has its word under it. opts: [id, '#picture', word]. The places
// are mixed each time the game loads, so the right one is not always in the same spot.
const mix = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const pick = (rid, q, opts, answer, after) => {
  const xs = opts.length === 2 ? [30, 70] : [20, 50, 80];
  const size = opts.length === 2 ? 34 : 30;
  return {
    type: 'tap', skill: 'listen', rid, label: q, want: opts.find(([id]) => id === answer)[2], bg: 'paper', say: q,
    scene: mix(opts).flatMap(([id, pic, word], k) => [E(id, pic, xs[k], 43, size), S(`n-${id}`, 'card', xs[k], 82, 26, 13, { text: word, fs: 7, p: 1 })]),
    answer, after: { say: after },
  };
};
// A quick Yes / No about the page just heard; `after` says what really happened.
const yesNo = (rid, q, answer, after, pic) => ({
  type: 'choose', skill: 'listen', rid, label: q, want: answer, bg: 'paper', say: q,
  scene: [E('pic', pic, 50, 45, 40, { p: 1 })], options: ['Yes', 'No'], answer, after: { say: after },
});

// The story pictures (sheets 26-30 in PICTURE_PROMPTS.md). Until they are traced, the nearest picture
// the game already has stands in, so the story can be tried before the art is ready.
const STORY_ART = false;
const STAND_IN = {
  'mia-grandma': 'grandma-songs', 'mia-lamb': 'girl-lamb', 'lamb-fleece': 'lamb', 'grandma-teach': 'grandma-songs', 'mia-guitar': 'grandma-songs',
  'garden-sing': 'grandma-songs', 'grandma-knit': 'grandma-songs', 'grandma-birthday': 'cake', 'mia-write-note': 'girl-write',
  'mia-wrap-gift': 'gift', 'mia-give-gift': 'gift-note', 'grandma-tired': 'sleeping', 'grandma-sore-hand': 'fist', 'guitar-down': 'grandma-songs',
  'lay-table': 'plate', 'garden-lunch': 'spaghetti', 'lamb-crumbs': 'lamb', 'mia-shh': 'library', 'whistle-bush': 'leaf',
  'guinea-pig-run': 'mouse', 'guinea-pig': 'mouse', 'lamb-startled': 'lamb', 'mia-grandma-laugh': 'kid-happy',
  'mona-walk': 'girl', 'mona-hear': 'girl', 'mona-follow': 'girl', 'puppy-tree': 'puppy-lost', 'puppy-scared': 'puppy-lost',
  'mona-pick-up': 'friend-helps', 'no-collar': 'dog-muddy', 'mona-hug-puppy': 'friend-helps', 'mona-carry-home': 'house',
  'puppy-water': 'bowl', 'puppy-bread': 'bread', 'mona-tell-mom': 'woman', 'mom-smile': 'woman', 'put-poster': 'house',
  'man-door': 'door', 'man-worried': 'man', 'man-happy': 'man', 'man-point': 'man', 'max-run': 'dog', 'man-thank': 'man',
  'mona-wave-bye': 'girl', 'max-home': 'happy-ending',
};
const P = (name) => `#${STORY_ART ? name : STAND_IN[name] || name}`;

// Q4: "Mia's Little Lamb" from her English book (Ride to Read 1B, chapter 7), word for word, in two
// halves. These sentences are what a wrong answer hears again.
const MIA = {
  castle: 'Mia and her grandmother lived in a huge castle.',
  knight: 'They had a little lamb and they called him Knight.',
  songs: 'Every day, Grandma taught Mia hymns and songs.',
  note: 'Mia wrote her a beautiful note, wrapped her a gift and tucked the note on the gift.',
  sore: '"My knuckles and my thumb are sore from knitting. Let us have lunch."',
  lunch: 'They sat together in the garden having spaghetti and garlic bread for lunch',
  guinea: 'Just then, a tiny guinea pig came running out of the raspberry bush.',
};

// ---------- The new way of teaching (PLAN_teaching_method.html): Mia's Little Lamb ----------
// The aim is strong English; simple Hindi is only a bridge, and it fades. A book sentence is cut into
// small bites (3 to 5 words), each with its picture. A hard bite is an English sandwich: English, its
// short Hindi meaning, English again; an easy bite is English only. Its new words pop up as cards on
// the picture, and a grammar tip (live -> lived, have/has -> had, as the parent asked) is said the first
// time only. Then she says one short bite herself ("Say it with me!"), Mithu says the whole sentence in
// English, and a question follows, asked in English: the question word shows its Hindi, and the whole
// Hindi question is only help (after two wrong answers, when she is quiet, or the Hindi button).
// The app remembers each word (bite.words): two right English answers on two days, and its Hindi stops.
// Gemini reads a Hindi line with English words in it word for word, but dropped an English sentence put
// before a Hindi one: so English and Hindi are always separate lines.
//   bite(english, picture(s), { hi, words, cards: [[english, hindi]] (2 at most), tip: [id, hindi] })
// A bite keeps the book's words; a quote mark left without its partner (the quote goes on in the next
// bite) is not shown or said in the bite, only in the whole sentence.
const bite = (en, pic, more = {}) => ({ en, pic, ...more });
const clean = (t) => ((t.match(/"/g) || []).length % 2 ? t.replace(/"/g, '') : t);
const cardFs = ([en, hi]) => Math.min(9, Math.floor(100 / Math.max(en.length, hi.length * 0.62, 6)));
const QW = { who: 'Who = कौन', where: 'Where = कहाँ', what: 'What = क्या', why: 'Why = क्यों', how: 'How = कैसे', did: 'Did…? = क्या…?', was: 'Was…? = क्या…?', is: 'Is…? = क्या…?' };
const qwOf = (q) => (/^how many\b/i.test(q) ? 'How many = कितने' : QW[q.split(/[^A-Za-z]/)[0].toLowerCase()]);
const firstPic = (b) => [].concat(b.pic)[0];
// One book sentence (text: its sentences, word for word; the bites joined give exactly this) as four
// pages: the bites, "say it with me", the whole sentence, the question. An adventure left on one of
// these pages starts again at its bites (startHere).
const sentence = ({ text, bites, echo, echoSay = 'Say it with me!', question }) => {
  const joined = bites.map((b) => b.en).join(' ');
  if (joined !== [].concat(text).join(' ')) console.warn('Mia: the bites are not the book sentence:', joined);
  const hasCards = bites.some((b) => b.cards?.length);
  const beats = bites.flatMap((b) => {
    const cards = b.cards || [];
    const set = hasCards ? Object.fromEntries([0, 1].map((k) => [`wc${k}`, cards[k]
      ? { text: `${cards[k][0]}<span class="hi-line">${cards[k][1]}</span>`, fs: cardFs(cards[k]), hide: false } : { hide: true }])) : null;
    const en = clean(b.en);
    const hiBtn = b.hi ? { hi: b.hi, en, story: true } : null;
    const out = [{ say: en, pics: [].concat(b.pic), ...(set && { set }), ...(cards.length && { pulse: 'wc0' }), hiBtn, wait: b.hi ? 500 : 900 }];
    if (b.hi) out.push({ say: b.hi, hiFor: b.words || [], hiBtn, wait: 600 }, { say: en, withHi: true, hiBtn, wait: 900 });
    if (b.tip) out.push({ say: b.tip[1], tip: b.tip[0], hiBtn, wait: 800 });
    return out;
  });
  const eb = bites.find((b) => b.en.includes(echo)) || bites[bites.length - 1];
  return [
    { type: 'teach', story: true, bg: 'paper', startHere: true, beats,
      scene: [E('pic', firstPic(bites[0]), hasCards ? 33 : 50, 46, hasCards ? 42 : 46, { p: 1 }),
        ...(hasCards ? [0, 1].map((k) => S(`wc${k}`, 'card', 77, k ? 68 : 30, 42, 30, { text: '', hide: true, p: 1 })) : [])] },
    { type: 'speak', kind: 'echo', skill: 'speak', rid: `echo-${echo.toLowerCase().replace(/[^a-z]+/g, '-')}`, label: `say: ${echo}`, text: echo, say: echoSay,
      words: eb.words || [], hiHelp: eb.hi ? { hi: eb.hi, en: clean(eb.en), story: true } : null, bg: 'paper', scene: [E('pic', firstPic(eb), 50, 45, 40, { p: 1 })] },
    { type: 'teach', story: true, auto: true, bg: 'paper', scene: [E('pic', firstPic(bites[0]), 50, 46, 46, { p: 1 })],
      beats: [].concat(text).map((t) => ({ say: t, pics: bites.filter((b) => t.includes(b.en)).map((b, k) => (k ? [b.en.split(' ').slice(0, 3).join(' '), firstPic(b)] : firstPic(b))) })) },
    question,
  ];
};
// A speaking question with the whole help ladder (engine: speak, step.ladder). tapBackup: the picture
// buttons used instead of speaking, the right one first. (The voice maker reads "Say: songs!" as an order
// and records only "songs!"; "Can you say songs?" is read in full.)
const askQ = (o) => ({
  type: 'speak', kind: 'answer', skill: 'speak', ladder: true, rid: o.rid, label: o.q, want: o.answer, answer: o.answer,
  say: o.q, qw: qwOf(o.q), sayHi: o.hi, hindi: true, keys: [...o.keys, ...(o.hiKeys || [])], hiKeys: o.hiKeys || [],
  recast: o.recast, recastKeys: o.recastKeys || o.keys, recastWord: o.recastWord, tellAnswer: o.tellAnswer,
  enHint: o.enHint, hiHint: o.hiHint, tapBackup: o.tapBackup, words: o.words || [],
  bg: 'paper', scene: [E('pic', o.pic, 50, 45, 40, { p: 1 })],
});
// A tap or Yes / No question with the ladder. noHi: the review at the end, English only.
const tapQ = (q, { hint, hi, words = [], noHi = false }) => ({ ...q, ladder: true, hint, words, ...(noHi ? { noHi } : { qw: qwOf(q.say), sayHi: hi }) });
// The start: what today's part is about, in two short Hindi lines, then "listen to the English".
const preview = (en, ...hi) => ({ type: 'teach', story: true, auto: true, bg: 'paper', scene: [E('pic', '#book-open', 50, 46, 40, { p: 1 })], beats: [{ say: en }, ...hi.map((say) => ({ say }))] });
const nextPart = (n) => ({ type: 'teach', auto: true, bg: 'paper', scene: [E('pic', '#lamb', 50, 46, 40, { p: 1 })], beats: [{ say: `What happens next? Play Mia's Little Lamb ${n} to find out!` }] });
const LAMB3 = [['lamb', '#lamb', 'lamb'], ['dog', '#dog', 'dog'], ['cat', '#cat', 'cat']];

const miaUnits = [
  {
    id: 'hw-mia', icon: '#castle', title: "Mia's Little Lamb 1",
    steps: [
      preview("This story is from your English book. It is called Mia's Little Lamb.",
        'आज की कहानी में मिया है, उसकी दादी हैं, और एक छोटा सा मेमना है।', 'ध्यान से English सुनो!'),
      ...sentence({
        text: MIA.castle,
        bites: [
          bite('Mia and her grandmother', P('mia-grandma')),
          bite('lived in a huge castle.', '#castle', { hi: 'एक बहुत बड़े महल में रहती थीं।', words: ['lived', 'huge', 'castle'],
            cards: [['lived', 'रहती थीं'], ['castle', 'महल']], tip: ['lived', 'Live मतलब रहना। ये पहले की बात है, इसलिए lived।'] }),
        ],
        echo: 'a huge castle',
        question: askQ({ rid: 'mia-castle', q: 'Where did Mia and her grandmother live?', pic: '#castle', keys: ['castle', 'palace'],
          hi: 'मिया और दादी कहाँ रहती थीं?', hiKeys: ['महल', 'किला', 'mahal', 'mahel', 'kila'], answer: 'They lived in a huge castle.',
          enHint: 'Look at the picture! A very big house for a king.', hiHint: 'याद करो, वो एक बहुत बड़े महल में रहती थीं। अब English में बोलो!',
          recast: 'Right! In English we say castle. Can you say castle?', recastKeys: ['castle'], recastWord: 'Castle!', tellAnswer: 'They lived in a castle. Can you say castle?',
          tapBackup: [['castle', '#castle'], ['small house', '#house']], words: ['castle', 'lived'] }),
      }),
      ...sentence({
        text: MIA.knight,
        bites: [
          bite('They had a little lamb', P('mia-lamb'), { hi: 'उनके पास एक छोटा सा मेमना था,', words: ['had', 'lamb'], cards: [['had', 'था, पास था'], ['lamb', 'मेमना']],
            tip: ['had', 'Had मतलब था, या पास था। अभी की बात हो तो I have, they have, और he has, she has। पहले की बात हो तो सब के लिए had।'] }),
          bite('and they called him Knight.', P('mia-lamb'), { hi: 'और उन्होंने उसका नाम रखा Knight।', words: ['called'], cards: [['called', 'नाम रखा']],
            tip: ['called', 'Call मतलब बुलाना। Called मतलब बुलाया, या नाम रखा।'] }),
        ],
        echo: 'a little lamb',
        question: askQ({ rid: 'mia-knight', q: "What was the name of Mia's little lamb?", pic: P('mia-lamb'), keys: ['knight', 'night', 'nite'],
          hi: 'मिया के little lamb का नाम क्या था?', hiKeys: ['नाइट'], answer: "The lamb's name was Knight.",
          enHint: 'Listen again: They had a little lamb and they called him Knight.', hiHint: 'याद करो, उन्होंने मेमने का नाम Knight रखा था। अब English में बोलो!',
          recastWord: 'Knight!', tellAnswer: 'His name was Knight. Can you say Knight?', tapBackup: [['Knight', '#lamb'], ['Max', '#dog']], words: ['called'] }),
      }),
      ...sentence({
        text: 'Knight had a beautiful white fleece.',
        bites: [
          bite('Knight had a beautiful white fleece.', P('lamb-fleece'), { hi: 'Knight के शरीर पर सुंदर सफ़ेद ऊन थी।', words: ['fleece', 'beautiful', 'white'],
            cards: [['fleece', 'मुलायम ऊन'], ['beautiful', 'सुंदर']], tip: ['fleece', 'Fleece मतलब भेड़ के शरीर की मुलायम ऊन।'] }),
        ],
        echo: 'a beautiful white fleece',
        question: tapQ(pick('mia-fleece', 'Who had a beautiful white fleece? Tap him!', LAMB3, 'lamb', 'Yes! Knight the lamb had a white fleece.'),
          { hint: 'Look! Who is white and soft?', hi: 'सुंदर सफ़ेद ऊन किसकी थी? उस पर tap करो!', words: ['fleece'] }),
      }),
      ...sentence({
        text: MIA.songs,
        bites: [
          bite('Every day, Grandma taught Mia', P('grandma-teach'), { hi: 'दादी रोज़ मिया को सिखाती थीं', words: ['taught', 'every day'],
            cards: [['taught', 'सिखाया'], ['every day', 'रोज़']], tip: ['taught', 'Teach मतलब सिखाना। पहले की बात में teach बन जाता है taught।'] }),
          bite('hymns and songs.', P('grandma-teach'), { hi: 'भजन और गाने।', words: ['hymns', 'songs'], cards: [['hymns', 'भजन'], ['songs', 'गाने']] }),
        ],
        echo: 'hymns and songs',
        question: askQ({ rid: 'mia-song', q: 'What did Grandma teach Mia every day?', pic: P('grandma-teach'), keys: ['song', 'songs', 'hymn', 'hymns', 'sing', 'singing', 'music'],
          hi: 'दादी मिया को रोज़ क्या सिखाती थीं?', hiKeys: ['गाने', 'गाना', 'भजन', 'गीत', 'gaane', 'gane', 'bhajan'], answer: 'Grandma taught Mia hymns and songs.',
          enHint: 'Look at the picture! Grandma and Mia are singing.', hiHint: 'याद करो, दादी रोज़ मिया को भजन और गाने सिखाती थीं। अब English में बोलो!',
          recast: 'Right! In English we say songs. Can you say songs?', recastKeys: ['song', 'songs', 'hymn', 'hymns'], recastWord: 'Songs!', tellAnswer: 'Grandma taught Mia songs. Can you say songs?',
          tapBackup: [['songs', P('grandma-teach')], ['cake', '#cake']], words: ['songs', 'hymns', 'taught'] }),
      }),
      tapQ(yesNo('review-castle', 'Did Mia live in a castle?', 'Yes', 'Yes! Mia lived in a huge castle.', '#castle'), { hint: 'Look at the picture! Is it a castle?', noHi: true }),
      tapQ(pick('review-knight', 'Who is Knight? Tap him!', LAMB3, 'lamb', 'Yes! Knight is the little lamb.'), { hint: 'Knight is white and soft. Who is it?', noHi: true }),
      tapQ(yesNo('review-songs', 'Did Grandma teach Mia songs?', 'Yes', 'Yes! Grandma taught Mia songs.', P('grandma-teach')), { hint: 'Look! Grandma and Mia are singing.', noHi: true }),
      nextPart(2),
    ],
  },
  {
    id: 'hw-mia-b', icon: '#gift', title: "Mia's Little Lamb 2",
    steps: [
      preview("Let us hear more of Mia's Little Lamb.", 'पिछली बार हमने मिया, दादी और मेमने Knight के बारे में सुना।', 'आज सुनो, दादी के birthday पर क्या हुआ। ध्यान से English सुनो!'),
      ...sentence({
        text: 'Mia played the guitar.',
        bites: [
          bite('Mia played the guitar.', P('mia-guitar'), { hi: 'मिया guitar बजाती थी।', words: ['played', 'guitar'], cards: [['played', 'बजाया'], ['guitar', 'गिटार']],
            tip: ['played', 'Play मतलब खेलना या बजाना। पहले की बात में आख़िर में ed जुड़ जाता है: played।'] }),
        ],
        echo: 'Mia played the guitar',
        question: tapQ(yesNo('mia-guitar', 'Did Mia play the drum?', 'No', 'No! Mia played the guitar.', P('mia-guitar')),
          { hint: 'Think! Did Mia play the guitar, or the drum?', hi: 'क्या मिया ने drum बजाया?', words: ['guitar'] }),
      }),
      ...sentence({
        text: "They sat together in the garden singing songs to the rhythm of Mia's guitar, while grandma knitted.",
        bites: [
          bite('They sat together in the garden', P('garden-sing'), { hi: 'वो दोनों साथ में garden में बैठती थीं,', words: ['sat', 'together'],
            cards: [['sat', 'बैठी'], ['together', 'साथ में']], tip: ['sat', 'Sit मतलब बैठना। पहले की बात: sat।'] }),
          bite("singing songs to the rhythm of Mia's guitar,", P('garden-sing'), { hi: 'और मिया की guitar की धुन पर गाने गाती थीं,', words: ['rhythm'], cards: [['rhythm', 'धुन']] }),
          bite('while grandma knitted.', P('grandma-knit'), { hi: 'और उसी समय दादी बुनाई करती थीं।', words: ['knitted', 'while'],
            cards: [['knitted', 'बुनाई की'], ['while', 'उसी समय']], tip: ['knitted', 'Knit मतलब ऊन से बुनना, जैसे स्वेटर। पहले की बात: knitted।'] }),
        ],
        echo: 'while grandma knitted',
        question: tapQ(yesNo('mia-knit', 'Did Grandma knit while they sang?', 'Yes', 'Yes! Grandma knitted while they sang.', P('grandma-knit')),
          { hint: 'Think! What did Grandma do while they sang?', hi: 'जब वो गा रही थीं, क्या दादी बुनाई कर रही थीं?', words: ['knitted'] }),
      }),
      ...sentence({
        text: "It was Grandma's birthday.",
        bites: [
          bite("It was Grandma's birthday.", P('grandma-birthday'), { hi: 'उस दिन दादी का birthday था।', words: ['was', 'birthday'], cards: [['was', 'था'], ['birthday', 'जन्मदिन']],
            tip: ['was', 'Was मतलब था। अभी की बात के लिए am, is, are, और पहले की बात के लिए was, were।'] }),
        ],
        echo: "Grandma's birthday",
        question: tapQ(yesNo('mia-birthday', "Was it Mia's birthday?", 'No', "No! It was Grandma's birthday.", P('grandma-birthday')),
          { hint: "Think! Whose birthday was it? Mia's, or Grandma's?", hi: 'क्या वो मिया का birthday था?', words: ['birthday'] }),
      }),
      ...sentence({
        text: MIA.note,
        bites: [
          bite('Mia wrote her a beautiful note,', P('mia-write-note'), { hi: 'मिया ने दादी के लिए एक सुंदर note लिखा,', words: ['wrote', 'note'],
            cards: [['wrote', 'लिखा'], ['note', 'छोटी चिट्ठी']], tip: ['wrote', 'Write मतलब लिखना। पहले की बात: wrote।'] }),
          bite('wrapped her a gift', P('mia-wrap-gift'), { hi: 'एक gift पैक किया,', words: ['wrapped', 'gift'], cards: [['wrapped', 'पैक किया'], ['gift', 'तोहफ़ा']],
            tip: ['wrapped', 'Wrap मतलब लपेटना या पैक करना। पहले की बात: wrapped।'] }),
          bite('and tucked the note on the gift.', '#gift-note', { hi: 'और note को gift पर लगा दिया।', words: ['tucked'], cards: [['tucked', 'लगा दिया']] }),
        ],
        echo: 'wrapped her a gift',
        question: askQ({ rid: 'mia-note', q: "What did Mia do for Grandma's birthday?", pic: P('mia-give-gift'), keys: ['note', 'gift', 'card', 'present', 'letter', 'wrote', 'wrapped'],
          hi: 'दादी के birthday पर मिया ने क्या किया?', hiKeys: ['चिट्ठी', 'तोहफ़ा', 'तोहफा', 'उपहार', 'लिखा', 'chitthi', 'tohfa'], answer: 'Mia wrote Grandma a note and gave her a gift.',
          enHint: "Look at the picture! What is in Mia's hands?", hiHint: 'याद करो, मिया ने एक note लिखा और एक gift पैक किया। अब English में बोलो!',
          recast: 'Right! In English we say gift. Can you say gift?', recastKeys: ['gift', 'note', 'present'], recastWord: 'Gift!', tellAnswer: 'Mia gave Grandma a gift. Can you say gift?',
          tapBackup: [['a gift', '#gift'], ['a ball', '#ball-red']], words: ['gift', 'note', 'wrote'] }),
      }),
      tapQ(yesNo('review-guitar', 'Did Mia play the guitar?', 'Yes', 'Yes! Mia played the guitar.', P('mia-guitar')), { hint: 'Think! What did Mia play?', noHi: true }),
      tapQ(yesNo('review-birthday', "Was it Grandma's birthday?", 'Yes', "Yes! It was Grandma's birthday.", P('grandma-birthday')), { hint: 'Look at the cake! Whose birthday was it?', noHi: true }),
      tapQ(pick('review-gift', 'What did Mia give Grandma? Tap it!', [['gift', '#gift', 'gift'], ['cake', '#cake', 'cake'], ['ball', '#ball-red', 'ball']], 'gift', 'Yes! Mia gave Grandma a gift.'),
        { hint: 'Think! Mia wrapped it.', noHi: true }),
      nextPart(3),
    ],
  },
  {
    id: 'hw-mia-2', icon: '#spaghetti', title: "Mia's Little Lamb 3",
    steps: [
      preview("Let us hear more of Mia's Little Lamb.", 'पिछली बार दादी का birthday था, और मिया ने उन्हें एक gift दिया।', 'आज सुनो, garden में आगे क्या हुआ। ध्यान से English सुनो!'),
      ...sentence({
        text: 'After spending hours in the garden, Grandma said, "I am tired now."',
        bites: [
          bite('After spending hours in the garden,', P('grandma-knit'), { hi: 'बगीचे में कई घंटे बिताने के बाद,', words: ['hours', 'after'], cards: [['hours', 'घंटे'], ['after', 'के बाद']] }),
          bite('Grandma said,', P('grandma-knit'), { words: ['said'], cards: [['said', 'कहा']], tip: ['said', 'Said मतलब कहा। Say यानी कहना, पहले की बात में said बन जाता है।'] }),
          bite('"I am tired now."', P('grandma-tired'), { hi: 'अब मैं थक गई हूँ।', words: ['tired'], cards: [['tired', 'थका हुआ'], ['I am', 'मैं हूँ']],
            tip: ['i am', 'I के साथ am आता है: I am tired, मैं थकी हूँ।'] }),
        ],
        echo: 'I am tired now',
        echoSay: 'Say it like Grandma!',
        question: tapQ(yesNo('mia-was-tired', 'Was Grandma tired?', 'Yes', 'Yes! Grandma was tired.', P('grandma-tired')),
          { hint: 'Look at Grandma! She wants to sleep.', hi: 'क्या दादी थक गई थीं?', words: ['tired'] }),
      }),
      ...sentence({
        text: MIA.sore,
        bites: [
          bite('"My knuckles and my thumb', P('grandma-sore-hand'), { hi: 'मेरी उंगलियों के जोड़ और मेरा अंगूठा', words: ['knuckles', 'thumb'],
            cards: [['knuckles', 'उंगलियों के जोड़'], ['thumb', 'अंगूठा']] }),
          bite('are sore from knitting.', P('grandma-sore-hand'), { hi: 'बुनाई करते-करते दुख रहे हैं।', words: ['sore', 'are'], cards: [['sore', 'दुखना'], ['are', 'हैं']],
            tip: ['are', 'Are मतलब हैं, एक से ज़्यादा चीज़ों के लिए। एक चीज़ हो तो is: my thumb is sore।'] }),
          bite('Let us have lunch."', P('lay-table'), { hi: 'चलो, खाना खाते हैं।', words: ['lunch'], cards: [['lunch', 'दोपहर का खाना']] }),
        ],
        echo: 'Let us have lunch',
        question: askQ({ rid: 'mia-tired', q: 'Why did Grandma stop knitting?', pic: P('grandma-sore-hand'),
          keys: ['tired', 'sore', 'knuckles', 'knuckle', 'thumb', 'hurt', 'hurting', 'pain', 'paining', 'lunch'],
          hi: 'दादी ने बुनाई क्यों रोक दी?', hiKeys: ['दुख', 'दुखना', 'दुख रहे', 'दर्द', 'थक', 'थकी', 'थक गई', 'dard', 'dukh', 'thak'], answer: 'Her knuckles and her thumb were sore.',
          enHint: 'Look at her hand! Does it hurt?', hiHint: 'याद करो, बुनाई करते-करते दादी के हाथ दुख रहे थे। अब English में बोलो!',
          recast: 'Right! In English we say sore. Can you say sore?', recastKeys: ['sore'], recastWord: 'Sore!', tellAnswer: 'Her hand was sore. Can you say sore?',
          tapBackup: [['sore hand', '#fist'], ['happy', '#kid-happy']], words: ['sore', 'knuckles', 'thumb'] }),
      }),
      ...sentence({
        text: ['Mia stopped playing the guitar.', 'Mia helped grandma lay the lunch table.'],
        bites: [
          bite('Mia stopped playing the guitar.', P('guitar-down'), { hi: 'मिया ने guitar बजाना बंद किया।', words: ['stopped'], cards: [['stopped', 'बंद किया']],
            tip: ['stopped', 'Stop मतलब रुकना या बंद करना। पहले की बात: stopped।'] }),
          bite('Mia helped grandma', P('lay-table'), { hi: 'मिया ने दादी की मदद की,', words: ['helped'], cards: [['helped', 'मदद की']],
            tip: ['helped', 'Help मतलब मदद करना। पहले की बात: helped।'] }),
          bite('lay the lunch table.', P('lay-table'), { hi: 'खाने की table लगाने में।', words: ['lay the table'], cards: [['lay the table', 'table लगाना']] }),
        ],
        echo: 'Mia helped grandma',
        question: tapQ(yesNo('mia-help', 'Did Mia help Grandma?', 'Yes', 'Yes! Mia helped Grandma lay the lunch table.', P('lay-table')),
          { hint: 'Think! Who laid the lunch table with Grandma?', hi: 'क्या मिया ने दादी की मदद की?', words: ['helped'] }),
      }),
      ...sentence({
        text: MIA.lunch,
        bites: [
          bite('They sat together in the garden', P('garden-lunch'), { hi: 'वो दोनों साथ में garden में बैठी थीं,', words: ['sat', 'together'],
            cards: [['sat', 'बैठी'], ['together', 'साथ में']], tip: ['sat', 'Sit मतलब बैठना। पहले की बात: sat।'] }),
          bite('having spaghetti and garlic bread for lunch', ['#spaghetti', ['garlic bread', '#garlic-bread']], { hi: 'और lunch में spaghetti और garlic bread खा रही थीं।',
            words: ['having', 'spaghetti', 'garlic'], cards: [['spaghetti', 'लंबा पतला पास्ता'], ['garlic', 'लहसुन']],
            tip: ['having', 'Have का एक और मतलब है खाना: having lunch, यानी lunch खा रही थीं।'] }),
        ],
        echo: 'spaghetti and garlic bread',
        question: askQ({ rid: 'mia-spaghetti', q: 'What did Mia and Grandma have for lunch?', pic: '#spaghetti', keys: ['spaghetti', 'pasta', 'noodles', 'garlic bread', 'bread'],
          hi: 'मिया और दादी ने lunch में क्या खाया?', hiKeys: ['पास्ता', 'नूडल्स', 'ब्रेड'], answer: 'They had spaghetti and garlic bread.',
          enHint: 'Look at the plate! Long, thin noodles.', hiHint: 'याद करो, दोनों ने spaghetti और garlic bread खाया। अब English में बोलो!',
          recast: 'Right! In English we say spaghetti. Can you say spaghetti?', recastKeys: ['spaghetti', 'spagetti', 'bread'], recastWord: 'Spaghetti!',
          tellAnswer: 'They had spaghetti. Can you say spaghetti?', tapBackup: [['spaghetti', '#spaghetti'], ['cake', '#cake']], words: ['spaghetti'] }),
      }),
      tapQ(yesNo('review-tired', 'Was Grandma tired?', 'Yes', 'Yes! Grandma was tired.', P('grandma-tired')), { hint: 'Look at Grandma! She wants to sleep.', noHi: true }),
      tapQ(yesNo('review-help', 'Did Mia help Grandma?', 'Yes', 'Yes! Mia helped Grandma.', P('lay-table')), { hint: 'Think! Who laid the table with Grandma?', noHi: true }),
      tapQ(pick('review-lunch', 'What did they have for lunch? Tap it!', [['spaghetti', '#spaghetti', 'spaghetti'], ['cake', '#cake', 'cake'], ['icecream', '#icecream', 'ice cream']], 'spaghetti',
        'Yes! They had spaghetti.'), { hint: 'Long, thin noodles! Which one?', noHi: true }),
      nextPart(4),
    ],
  },
  {
    id: 'hw-mia-2b', icon: '#lamb', title: "Mia's Little Lamb 4",
    steps: [
      preview("Let us hear more of Mia's Little Lamb.", 'पिछली बार मिया और दादी garden में lunch खा रही थीं।', 'आज सुनो, झाड़ी में से कौन निकलता है। ध्यान से English सुनो!'),
      ...sentence({
        text: 'while Knight sat next to them feeding on the crumbs that fell on the grass.',
        bites: [
          bite('while Knight sat next to them', P('lamb-crumbs'), { hi: 'और Knight उनके पास बैठा था,', words: ['next to'], cards: [['next to', 'पास में']] }),
          bite('feeding on the crumbs', P('lamb-crumbs'), { hi: 'खाने के छोटे-छोटे टुकड़े खा रहा था,', words: ['crumbs', 'feeding'], cards: [['crumbs', 'छोटे टुकड़े'], ['feeding', 'खाना']] }),
          bite('that fell on the grass.', P('lamb-crumbs'), { hi: 'जो घास पर गिरे थे।', words: ['fell', 'grass'], cards: [['fell', 'गिरे'], ['grass', 'घास']],
            tip: ['fell', 'Fall मतलब गिरना। पहले की बात: fell।'] }),
        ],
        echo: 'feeding on the crumbs',
        question: tapQ(pick('mia-crumbs', 'Who ate the crumbs on the grass? Tap him!', [['lamb', '#lamb', 'Knight'], ['dog', '#dog', 'dog'], ['cat', '#cat', 'cat']], 'lamb',
          'Yes! Knight the lamb ate the crumbs.'), { hint: 'Think! Who sat next to Mia and Grandma?', hi: 'घास पर गिरे टुकड़े किसने खाए? उस पर tap करो!', words: ['crumbs'] }),
      }),
      ...sentence({
        text: ['She said, "Shh, listen, Grandma, what\'s that sound?"', 'They heard a tiny whistle.'],
        bites: [
          bite('She said, "Shh, listen, Grandma,', P('mia-shh'), { hi: 'मिया बोली, श्श्श! सुनो दादी,', words: ['listen'], cards: [['listen', 'ध्यान से सुनो']] }),
          bite('what\'s that sound?"', P('mia-shh'), { hi: 'यह कैसी आवाज़ है?', words: ['sound'], cards: [['sound', 'आवाज़']] }),
          bite('They heard a tiny whistle.', P('whistle-bush'), { hi: 'उन्हें एक बहुत छोटी सी सीटी जैसी आवाज़ सुनाई दी।', words: ['heard', 'tiny', 'whistle'],
            cards: [['heard', 'सुनी'], ['whistle', 'सीटी']], tip: ['heard', 'Hear मतलब सुनना। पहले की बात: heard।'] }),
        ],
        echo: 'a tiny whistle',
        question: tapQ(yesNo('mia-whistle', 'Did they hear a big drum?', 'No', 'No! They heard a tiny whistle.', P('whistle-bush')),
          { hint: 'Think! Was the sound big, or tiny?', hi: 'क्या उन्होंने बड़े drum की आवाज़ सुनी?', words: ['whistle'] }),
      }),
      ...sentence({
        text: MIA.guinea,
        bites: [
          bite('Just then, a tiny guinea pig', P('guinea-pig-run'), { hi: 'तभी, एक छोटा सा guinea pig', words: ['just then', 'guinea pig'],
            cards: [['guinea pig', 'छोटा पालतू जानवर'], ['just then', 'तभी']] }),
          bite('came running out', P('guinea-pig-run'), { hi: 'दौड़ता हुआ बाहर आया,', words: ['came'], cards: [['came', 'आया']], tip: ['came', 'Come मतलब आना। पहले की बात: came।'] }),
          bite('of the raspberry bush.', P('whistle-bush'), { hi: 'raspberry की झाड़ी में से।', words: ['bush'], cards: [['bush', 'झाड़ी']] }),
        ],
        echo: 'a tiny guinea pig',
        question: askQ({ rid: 'mia-guinea pig', q: 'What came running out of the raspberry bush?', pic: P('guinea-pig'), keys: ['guinea pig', 'guinea', 'pig'],
          hi: 'झाड़ी में से दौड़कर क्या बाहर आया?', hiKeys: ['गिनी पिग', 'गिनी'], answer: 'A tiny guinea pig came running out of the bush.',
          enHint: 'Look at the picture! A small, soft animal.', hiHint: 'याद करो, झाड़ी में से एक छोटा सा guinea pig निकला। अब English में बोलो!',
          recastWord: 'Guinea pig!', tellAnswer: 'A guinea pig. Can you say guinea pig?', tapBackup: [['guinea pig', P('guinea-pig')], ['big dog', '#dog']], words: ['guinea pig'] }),
      }),
      ...sentence({
        text: ['Knight was startled.', 'Mia and Grandma laughed.'],
        bites: [
          bite('Knight was startled.', P('lamb-startled'), { hi: 'Knight अचानक डरकर चौंक गया।', words: ['startled'], cards: [['startled', 'चौंक गया']] }),
          bite('Mia and Grandma laughed.', P('mia-grandma-laugh'), { hi: 'मिया और दादी हँस पड़ीं।', words: ['laughed'], cards: [['laughed', 'हँसीं']],
            tip: ['laughed', 'Laugh मतलब हँसना। पहले की बात: laughed।'] }),
        ],
        echo: 'Mia and Grandma laughed',
        question: tapQ(pick('mia-laugh', 'How did Mia and Grandma feel? Tap!', [['happy', '#kid-happy', 'happy'], ['sad', '#kid-sad', 'sad']], 'happy', 'Yes! They laughed. They were happy.'),
          { hint: 'Think! They laughed. Ha ha ha!', hi: 'मिया और दादी को कैसा लगा? Tap करो!', words: ['laughed'] }),
      }),
      tapQ(pick('review-crumbs', 'Who ate the crumbs? Tap him!', [['lamb', '#lamb', 'Knight'], ['dog', '#dog', 'dog'], ['cat', '#cat', 'cat']], 'lamb', 'Yes! Knight ate the crumbs.'),
        { hint: 'Think! Knight is a little lamb.', noHi: true }),
      tapQ(yesNo('review-whistle', 'Did they hear a tiny whistle?', 'Yes', 'Yes! They heard a tiny whistle.', P('whistle-bush')), { hint: 'Think! Was the sound big, or tiny?', noHi: true }),
      tapQ(pick('review-guinea', 'What came out of the bush? Tap it!', [['guinea', P('guinea-pig'), 'guinea pig'], ['dog', '#dog', 'dog'], ['cat', '#cat', 'cat']], 'guinea',
        'Yes! A tiny guinea pig.'), { hint: 'A small, soft animal! Which one?', noHi: true }),
      { type: 'mission', emoji: '#book-open', say: "Mission! Tell Papa or Mummy the story of Mia's Little Lamb.", sayHi: 'पापा या मम्मी को कहानी सुनाओ। पहले Hindi में, फिर English में कोशिश करो!', alsoHi: true },
    ],
  },
];

// Q5: the worksheet gives only "a lost puppy, a helpful friend, a happy ending". Mithu tells "The Lost
// Puppy" (Mona and Max, found by the parent online; a Teacher Monalisa Instructional Materials sheet),
// word for word, in four parts (puppyUnits below), and she tells the beginning, middle and end back.
// Her part counts when it is about the story (one of PUPPY_WORDS); otherwise she hears the part again
// and tries once more, and the second try always counts.
const PUPPY_WORDS = ['puppy', 'dog', 'doggy', 'pup', 'max', 'lost', 'mona', 'girl', 'friend', 'park', 'tree', 'sound',
  'whimper', 'whimpering', 'cry', 'cried', 'crying', 'scared', 'afraid', 'hungry', 'sad', 'picked', 'pick', 'collar',
  'worry', 'help', 'helped', 'home', 'house', 'carried', 'carry', 'took', 'water', 'bread', 'food', 'ate', 'eat', 'eaten',
  'mom', 'mother', 'mummy', 'mama', 'poster', 'posters', 'owner', 'man', 'uncle', 'tail', 'wag', 'wagging', 'ran',
  'thank', 'thanked', 'kind', 'kindness', 'goodbye', 'bye', 'happy', 'found', 'find'];
const tell = (part, say, pic, hint, sayHi) => ({
  type: 'speak', kind: 'tell', skill: 'story', rid: `story-${part}`, label: `story: ${part}`, part, keys: PUPPY_WORDS, hint, storyHint: true,
  say, ...(sayHi && { sayHi }), bg: 'paper', scene: [E('pic', pic, 50, 45, 42, { p: 1 })],
});
// ---------- The Lost Puppy in the new way (like Mia's Little Lamb): four short parts ----------
// The same story, word for word, cut into bites with simple Hindi that fades; each part ends with a
// short English-only review, and parts 1, 3 and 4 with her telling that part back (the worksheet's Q5:
// beginning, middle, end). Her told parts are in the report.
const puppyNext = (n) => ({ type: 'teach', auto: true, bg: 'paper', scene: [E('pic', '#puppy-lost', 50, 46, 40, { p: 1 })], beats: [{ say: `What happens next? Play The Lost Puppy ${n} to find out!` }] });
const puppyUnits = [
  {
    id: 'hw-story', icon: '#puppy-lost', title: 'The Lost Puppy 1',
    steps: [
      preview('Let us hear a story. It is called The Lost Puppy.',
        'आज की कहानी में Mona नाम की एक लड़की है, और एक छोटा सा puppy है, जो खो गया है।', 'ध्यान से English सुनो!'),
      ...sentence({
        text: 'A story has a beginning, a middle and an end.',
        bites: [
          bite('A story has', '#book-open', { words: ['story'], cards: [['story', 'कहानी']] }),
          bite('a beginning, a middle and an end.', '#book-open', { hi: 'एक शुरुआत, एक बीच का हिस्सा, और एक अंत।', words: ['beginning', 'middle', 'end'],
            cards: [['beginning', 'शुरुआत'], ['end', 'अंत']] }),
        ],
        echo: 'a beginning, a middle and an end',
        question: tapQ({
          type: 'choose', skill: 'listen', rid: 'story-parts', label: 'how many parts a story has', want: '3', bg: 'paper',
          say: 'How many parts does a story have?', scene: [E('pic', '#book-open', 50, 45, 40, { p: 1 })],
          options: ['2', '3', '4'], answer: '3', after: { say: 'Yes! A beginning, a middle and an end.' },
        }, { hint: 'Count them! A beginning, a middle and an end.', hi: 'एक कहानी के कितने हिस्से होते हैं?', words: ['beginning', 'end'] }),
      }),
      { type: 'teach', story: true, auto: true, bg: 'paper', scene: [E('pic', P('mona-walk'), 50, 46, 46, { p: 1 })], beats: [{ say: 'Here is the beginning of the story.' }] },
      ...sentence({
        text: 'One sunny morning, Mona was walking to the park when she heard a soft whimpering sound.',
        bites: [
          bite('One sunny morning,', P('mona-walk'), { hi: 'एक धूप वाली सुबह,', words: ['sunny', 'morning'], cards: [['sunny', 'धूप वाला'], ['morning', 'सुबह']] }),
          bite('Mona was walking to the park', '#family-park', { hi: 'Mona park की तरफ़ चल रही थी,', words: ['walking', 'park'],
            cards: [['walking', 'चल रही थी'], ['park', 'पार्क, बगीचा']], tip: ['walking', 'Walk मतलब चलना। Was walking मतलब चल रही थी।'] }),
          bite('when she heard a soft whimpering sound.', P('mona-hear'), { hi: 'तभी उसे एक धीमी सी रोने की आवाज़ सुनाई दी।', words: ['heard', 'sound', 'whimpering'],
            cards: [['heard', 'सुना'], ['whimpering', 'धीरे-धीरे रोना']], tip: ['heard', 'Hear मतलब सुनना। पहले की बात: heard।'] }),
        ],
        echo: 'walking to the park',
        question: askQ({ rid: 'puppy-park', q: 'Where was Mona going?', pic: '#family-park', keys: ['park', 'garden', 'पार्क'],
          hi: 'Mona कहाँ जा रही थी?', hiKeys: ['बगीचा', 'बगीचे', 'bagicha', 'bageecha'], answer: 'Mona was walking to the park.',
          enHint: 'Look at the picture! It has trees, grass and swings.', hiHint: 'याद करो, Mona park जा रही थी। अब English में बोलो!',
          recast: 'Right! In English we say park. Can you say park?', recastKeys: ['park'], recastWord: 'Park!', tellAnswer: 'She was going to the park. Can you say park?',
          tapBackup: [['park', '#family-park'], ['shop', '#shop']], words: ['park', 'walking'] }),
      }),
      ...sentence({
        text: 'She followed the sound and saw a small brown puppy sitting under a tree.',
        bites: [
          bite('She followed the sound', P('mona-follow'), { hi: 'वो आवाज़ के पीछे-पीछे गई,', words: ['followed'], cards: [['followed', 'पीछे-पीछे गई']],
            tip: ['followed', 'Follow मतलब पीछे-पीछे जाना। पहले की बात: followed।'] }),
          bite('and saw a small brown puppy', P('puppy-tree'), { hi: 'और उसने एक छोटा सा भूरा puppy देखा,', words: ['saw', 'brown', 'puppy'],
            cards: [['saw', 'देखा'], ['brown', 'भूरा']], tip: ['saw', 'See मतलब देखना। पहले की बात: saw।'] }),
          bite('sitting under a tree.', '#tree', { hi: 'जो एक पेड़ के नीचे बैठा था।', words: ['under', 'tree'], cards: [['under', 'नीचे'], ['tree', 'पेड़']] }),
        ],
        echo: 'a small brown puppy',
        question: askQ({ rid: 'puppy-saw', q: 'What did Mona see under the tree?', pic: P('puppy-tree'), keys: ['puppy', 'pup', 'dog', 'doggy', 'पपी'],
          hi: 'Mona ने पेड़ के नीचे क्या देखा?', hiKeys: ['कुत्ता', 'कुत्ते', 'पिल्ला', 'पिल्ले', 'kutta', 'pilla'], answer: 'She saw a small brown puppy.',
          enHint: 'Look at the picture! A baby dog.', hiHint: 'याद करो, Mona ने एक छोटा सा भूरा puppy देखा। अब English में बोलो!',
          recast: 'Right! In English we say puppy. Can you say puppy?', recastKeys: ['puppy', 'pup', 'dog'], recastWord: 'Puppy!', tellAnswer: 'She saw a small brown puppy. Can you say puppy?',
          tapBackup: [['a puppy', P('puppy-tree')], ['a cat', '#cat']], words: ['puppy', 'saw'] }),
      }),
      ...sentence({
        text: 'The puppy looked scared and hungry.',
        bites: [
          bite('The puppy looked scared and hungry.', P('puppy-scared'), { hi: 'Puppy डरा हुआ और भूखा लग रहा था।', words: ['scared', 'hungry', 'looked'],
            cards: [['scared', 'डरा हुआ'], ['hungry', 'भूखा']], tip: ['looked', 'Look मतलब देखना, या लगना। Looked scared मतलब डरा हुआ लग रहा था।'] }),
        ],
        echo: 'scared and hungry',
        question: tapQ(pick('puppy-scared', 'How did the puppy look? Tap it!', [['scared', '#puppy-lost', 'scared'], ['happy', '#dog-ball', 'happy']], 'scared',
          'Yes! The puppy looked scared and hungry.'), { hint: 'Think! Was the puppy happy, or scared?', hi: 'Puppy कैसा लग रहा था? उस पर tap करो!', words: ['scared'] }),
      }),
      tapQ(yesNo('review-park', 'Was Mona walking to the park?', 'Yes', 'Yes! Mona was walking to the park.', '#family-park'), { hint: 'Look at the picture! Where was she going?', noHi: true }),
      tapQ(pick('review-tree', 'Where was the puppy sitting? Tap it!', [['tree', '#tree', 'tree'], ['car', '#car', 'car'], ['bed', '#bed', 'bed']], 'tree',
        'Yes! The puppy was sitting under a tree.'), { hint: 'Think! It was big and green.', noHi: true }),
      tapQ(yesNo('review-happy', 'Was the puppy happy?', 'No', 'No! The puppy looked scared and hungry.', P('puppy-scared')), { hint: 'Look at the puppy! Is it smiling?', noHi: true }),
      tell('beginning', 'Your turn! Tell me the beginning. What did Mona find?', P('puppy-tree'),
        'Mona heard a soft sound. She found a small brown puppy under a tree. It was scared and hungry.', 'अब तुम बताओ! कहानी की शुरुआत में Mona को क्या मिला? English में बोलो।'),
      puppyNext(2),
    ],
  },
  {
    id: 'hw-story-2', icon: '#friend-helps', title: 'The Lost Puppy 2',
    steps: [
      preview('Let us hear more of The Lost Puppy.', 'पिछली बार Mona को पेड़ के नीचे एक डरा हुआ, भूखा puppy मिला।', 'आज सुनो, Mona ने उसकी मदद कैसे की। ध्यान से English सुनो!'),
      ...sentence({
        text: 'Mona gently picked it up and saw that it had no collar.',
        bites: [
          bite('Mona gently picked it up', P('mona-pick-up'), { hi: 'Mona ने उसे प्यार से, धीरे से उठाया,', words: ['picked up', 'gently'],
            cards: [['picked up', 'उठाया'], ['gently', 'धीरे से']], tip: ['picked', 'Pick up मतलब उठाना। पहले की बात: picked up।'] }),
          bite('and saw that it had no collar.', P('no-collar'), { hi: 'और देखा कि उसके गले में कोई collar नहीं था।', words: ['collar'], cards: [['collar', 'गले का पट्टा'], ['no', 'नहीं']] }),
        ],
        echo: 'it had no collar',
        question: tapQ(yesNo('puppy-collar', 'Did the puppy have a collar?', 'No', 'No! The puppy had no collar.', P('no-collar')),
          { hint: 'Think! Mona saw that it had no collar.', hi: 'क्या puppy के गले में collar था?', words: ['collar'] }),
      }),
      ...sentence({
        text: '"Don\'t worry, little one. I\'ll help you," she said.',
        bites: [
          bite('"Don\'t worry, little one.', P('mona-hug-puppy'), { hi: 'डरो मत, छोटू।', words: ['worry'], cards: [["don't worry", 'डरो मत']] }),
          bite('I\'ll help you," she said.', P('mona-hug-puppy'), { hi: 'मैं तुम्हारी मदद करूँगी, उसने कहा।', words: ['help'],
            cards: [['help', 'मदद'], ["I'll", 'मैं करूँगी']], tip: ["i'll", "I'll मतलब I will, मैं करूँगी। आगे की बात के लिए will।"] }),
        ],
        echo: "I'll help you",
        echoSay: 'Say it like Mona!',
        question: tapQ(yesNo('puppy-help', 'Did Mona want to help the puppy?', 'Yes', 'Yes! Mona said, I will help you.', P('mona-hug-puppy')),
          { hint: 'Think! What did Mona say to the puppy?', hi: 'क्या Mona puppy की मदद करना चाहती थी?', words: ['help'] }),
      }),
      ...sentence({
        text: 'She carried the puppy home and gave it some water and bread.',
        bites: [
          bite('She carried the puppy home', P('mona-carry-home'), { hi: 'वो puppy को उठाकर घर ले गई,', words: ['carried', 'home'],
            cards: [['carried', 'उठाकर ले गई'], ['home', 'घर']], tip: ['carried', 'Carry मतलब उठाकर ले जाना। पहले की बात: carried।'] }),
          bite('and gave it some water and bread.', [P('puppy-water'), ['bread', P('puppy-bread')]], { hi: 'और उसे थोड़ा पानी और bread दी।', words: ['gave', 'water', 'bread'],
            cards: [['gave', 'दिया'], ['water', 'पानी']], tip: ['gave', 'Give मतलब देना। पहले की बात: gave।'] }),
        ],
        echo: 'some water and bread',
        question: askQ({ rid: 'puppy-bread', q: 'What did Mona give the puppy?', pic: P('puppy-bread'), keys: ['water', 'bread', 'food', 'ब्रेड'],
          hi: 'Mona ने puppy को क्या दिया?', hiKeys: ['पानी', 'रोटी', 'खाना', 'pani', 'paani', 'roti', 'khana'], answer: 'She gave it some water and bread.',
          enHint: 'Look at the picture! Something to drink, and something to eat.', hiHint: 'याद करो, Mona ने puppy को पानी और bread दी। अब English में बोलो!',
          recast: 'Right! In English we say water and bread. Can you say bread?', recastKeys: ['bread', 'water'], recastWord: 'Bread!', tellAnswer: 'She gave it water and bread. Can you say bread?',
          tapBackup: [['water and bread', P('puppy-bread')], ['a ball', '#ball-red']], words: ['bread', 'water', 'gave'] }),
      }),
      tapQ(yesNo('review-collar', 'Did the puppy have a collar?', 'No', 'No! The puppy had no collar.', P('no-collar')), { hint: 'Look at its neck! Is there a collar?', noHi: true }),
      tapQ(yesNo('review-carry', 'Did Mona carry the puppy home?', 'Yes', 'Yes! Mona carried the puppy home.', P('mona-carry-home')), { hint: 'Think! Where did Mona take the puppy?', noHi: true }),
      tapQ(pick('review-bread', 'What did Mona give the puppy to eat? Tap it!', [['bread', '#bread', 'bread'], ['cake', '#cake', 'cake'], ['candy', '#candy', 'sweets']], 'bread',
        'Yes! Mona gave the puppy water and bread.'), { hint: 'Think! Water and something to eat.', noHi: true }),
      puppyNext(3),
    ],
  },
  {
    id: 'hw-story-3', icon: '#woman', title: 'The Lost Puppy 3',
    steps: [
      preview('Let us hear more of The Lost Puppy.', 'पिछली बार Mona puppy को घर ले गई, और उसे पानी और bread दी।', 'आज सुनो, Mona की मम्मी ने क्या कहा। ध्यान से English सुनो!'),
      ...sentence({
        text: 'After the puppy had eaten, Mona told her mom what happened.',
        bites: [
          bite('After the puppy had eaten,', P('puppy-bread'), { hi: 'जब puppy ने खाना खा लिया,', words: ['after', 'eaten'],
            cards: [['after', 'के बाद'], ['eaten', 'खा लिया']], tip: ['eaten', 'Eat मतलब खाना। Had eaten मतलब खा चुका था।'] }),
          bite('Mona told her mom what happened.', P('mona-tell-mom'), { hi: 'तब Mona ने अपनी मम्मी को सब बताया, जो हुआ था।', words: ['told', 'mom', 'happened'],
            cards: [['told', 'बताया'], ['happened', 'हुआ']], tip: ['told', 'Tell मतलब बताना। पहले की बात: told।'] }),
        ],
        echo: 'Mona told her mom',
        question: askQ({ rid: 'puppy-mom', q: 'Who did Mona tell?', pic: P('mona-tell-mom'), keys: ['mom', 'mother', 'mummy', 'mum', 'mama', 'mommy', 'मम्मी', 'मॉम'],
          hi: 'Mona ने किसको बताया?', hiKeys: ['माँ', 'मां', 'माता', 'maa'], answer: 'Mona told her mom.',
          enHint: 'Look at the picture! Who is with Mona?', hiHint: 'याद करो, Mona ने अपनी मम्मी को बताया। अब English में बोलो!',
          recast: 'Right! In English we say mom. Can you say mom?', recastKeys: ['mom', 'mother', 'mummy', 'mum', 'mama', 'mommy'], recastWord: 'Mom!',
          tellAnswer: 'She told her mom. Can you say mom?', tapBackup: [['her mom', '#woman'], ['a man', '#man']], words: ['told', 'mom'] }),
      }),
      ...sentence({
        text: 'Her mom smiled and said, "Let\'s put up posters in the neighborhood so we can find its owner."',
        bites: [
          bite('Her mom smiled and said,', P('mom-smile'), { hi: 'उसकी मम्मी मुस्कुराईं और बोलीं,', words: ['smiled'], cards: [['smiled', 'मुस्कुराई']],
            tip: ['smiled', 'Smile मतलब मुस्कुराना। पहले की बात: smiled।'] }),
          bite('"Let\'s put up posters in the neighborhood', P('put-poster'), { hi: 'चलो, आस-पास के मोहल्ले में posters लगाते हैं,', words: ['posters', 'neighborhood'],
            cards: [['put up', 'लगाना'], ['neighborhood', 'आस-पास']] }),
          bite('so we can find its owner."', P('put-poster'), { hi: 'ताकि हम इसके मालिक को ढूँढ सकें।', words: ['owner', 'find'], cards: [['owner', 'मालिक'], ['find', 'ढूँढना']] }),
        ],
        echo: 'find its owner',
        question: tapQ(yesNo('puppy-owner', "Did Mom want to find the puppy's owner?", 'Yes', 'Yes! The owner is the person the puppy lives with.', P('put-poster')),
          { hint: 'Think! Why did they put up posters?', hi: 'क्या मम्मी puppy के मालिक को ढूँढना चाहती थीं?', words: ['owner'] }),
      }),
      tapQ(pick('review-mom', 'Who did Mona tell? Tap!', [['mom', '#woman', 'Mom'], ['man', '#man', 'a man'], ['boy', '#boy', 'a boy']], 'mom', 'Yes! Mona told her mom.'),
        { hint: 'Think! Mona went home. Who was there?', noHi: true }),
      tapQ(yesNo('review-posters', 'Did Mom want to put up posters?', 'Yes', 'Yes! Posters, to find the owner.', P('put-poster')), { hint: 'Think! What did Mom say?', noHi: true }),
      tell('middle', 'Your turn! Tell me the middle. How did Mona help the puppy?', P('mona-carry-home'),
        'Mona took the puppy home. She gave it water and bread. Mom said, let us put up posters.', 'अब तुम बताओ! Mona ने puppy की मदद कैसे की? English में बोलो।'),
      puppyNext(4),
    ],
  },
  {
    id: 'hw-story-4', icon: '#happy-ending', title: 'The Lost Puppy 4',
    steps: [
      preview('Let us hear the end of The Lost Puppy.', 'पिछली बार Mona और मम्मी ने puppy के मालिक को ढूँढने के लिए posters लगाने की सोची।', 'आज सुनो, कहानी का अंत। ध्यान से English सुनो!'),
      ...sentence({
        text: 'The next day, a man came to their house.',
        bites: [
          bite('The next day,', P('man-door'), { hi: 'अगले दिन,', words: ['next day'], cards: [['next day', 'अगला दिन']] }),
          bite('a man came to their house.', P('man-door'), { hi: 'एक आदमी उनके घर आया।', words: ['man', 'came'], cards: [['came', 'आया'], ['man', 'आदमी']],
            tip: ['came', 'Come मतलब आना। पहले की बात: came।'] }),
        ],
        echo: 'a man came to their house',
        question: askQ({ rid: 'puppy-man', q: 'Who came to the house?', pic: P('man-door'), keys: ['man', 'uncle', 'owner', 'मैन', 'अंकल'],
          hi: 'घर पर कौन आया?', hiKeys: ['आदमी', 'aadmi', 'admi'], answer: 'A man came to the house.',
          enHint: 'Look at the picture! Who is at the door?', hiHint: 'याद करो, एक आदमी उनके घर आया। अब English में बोलो!',
          recast: 'Right! In English we say man. Can you say man?', recastKeys: ['man'], recastWord: 'Man!', tellAnswer: 'A man came. Can you say man?',
          tapBackup: [['a man', '#man'], ['a clown', '#clown']], words: ['man', 'came'] }),
      }),
      ...sentence({
        text: ['He looked worried but happy.', '"That\'s my puppy, Max!" he said.'],
        bites: [
          bite('He looked worried but happy.', [P('man-worried'), ['but happy', P('man-happy')]], { hi: 'वो परेशान भी लग रहा था, और खुश भी।', words: ['worried', 'happy'],
            cards: [['worried', 'परेशान'], ['happy', 'खुश']] }),
          bite('"That\'s my puppy, Max!" he said.', P('man-point'), { hi: 'ये तो मेरा puppy है, Max! उसने कहा।', words: ['my'], cards: [["that's", 'ये है']] }),
        ],
        echo: "That's my puppy, Max!",
        echoSay: 'Say it like the man!',
        question: askQ({ rid: 'puppy-max', q: "What was the puppy's name?", pic: P('man-point'), keys: ['max', 'macs', 'mac', 'maks', 'mex', 'मैक्स'],
          hi: 'Puppy का नाम क्या था?', answer: "The puppy's name was Max.",
          enHint: "Listen again: That's my puppy, Max!", hiHint: 'याद करो, आदमी ने कहा, ये मेरा puppy है, Max। अब English में बोलो!',
          recastWord: 'Max!', tellAnswer: 'His name was Max. Can you say Max?', tapBackup: [['Max', '#dog'], ['Knight', '#lamb']], words: [] }),
      }),
      ...sentence({
        text: 'Max ran to him, wagging his tail.',
        bites: [
          bite('Max ran to him,', P('max-run'), { hi: 'Max दौड़कर उसके पास गया,', words: ['ran'], cards: [['ran', 'दौड़ा']], tip: ['ran', 'Run मतलब दौड़ना। पहले की बात: ran।'] }),
          bite('wagging his tail.', P('max-run'), { hi: 'अपनी पूँछ हिलाते हुए।', words: ['tail', 'wagging'], cards: [['tail', 'पूँछ'], ['wagging', 'हिलाना']] }),
        ],
        echo: 'wagging his tail',
        question: tapQ(pick('puppy-wag', 'How did Max feel? Tap!', [['happy', '#dog-ball', 'happy'], ['sad', '#puppy-lost', 'sad']], 'happy', 'Yes! Max wagged his tail. He was happy.'),
          { hint: 'Think! Max wagged his tail. Was he happy, or sad?', hi: 'Max को कैसा लगा? Tap करो!', words: ['happy'] }),
      }),
      ...sentence({
        text: ['The man thanked Mona for her kindness.', 'Mona was sad to say goodbye, but she was happy Max was home again.'],
        bites: [
          bite('The man thanked Mona for her kindness.', P('man-thank'), { hi: 'उस आदमी ने Mona की भलाई के लिए उसे thank you कहा।', words: ['thanked', 'kindness'],
            cards: [['thanked', 'धन्यवाद कहा'], ['kindness', 'भलाई']] }),
          bite('Mona was sad to say goodbye,', P('mona-wave-bye'), { hi: 'Mona को goodbye कहते हुए दुख हुआ,', words: ['sad', 'goodbye'], cards: [['sad', 'दुखी'], ['goodbye', 'अलविदा']] }),
          bite('but she was happy Max was home again.', P('max-home'), { hi: 'पर वो खुश थी कि Max फिर से अपने घर पहुँच गया।', words: ['again', 'home'],
            cards: [['again', 'फिर से'], ['home', 'घर']] }),
        ],
        echo: 'Max was home again',
        question: askQ({ rid: 'puppy-home', q: 'Where is Max now?', pic: P('max-home'), keys: ['home', 'house', 'होम', 'हाउस'],
          hi: 'Max अब कहाँ है?', hiKeys: ['घर', 'ghar'], answer: 'Max is home again.',
          enHint: 'Think! Max went back with the man. Where?', hiHint: 'याद करो, Max फिर से अपने घर पहुँच गया। अब English में बोलो!',
          recast: 'Right! In English we say home. Can you say home?', recastKeys: ['home', 'house'], recastWord: 'Home!', tellAnswer: 'Max is home again. Can you say home?',
          tapBackup: [['home', '#house'], ['tree', '#tree']], words: ['home'] }),
      }),
      tapQ(yesNo('review-man', 'Did a man come to the house?', 'Yes', 'Yes! A man came to the house.', P('man-door')), { hint: 'Think! Who came the next day?', noHi: true }),
      tapQ(pick('review-max', 'Who is Max? Tap him!', [['dog', '#dog', 'puppy'], ['cat', '#cat', 'cat'], ['lamb', '#lamb', 'lamb']], 'dog', 'Yes! Max is the puppy.'),
        { hint: 'Max wags his tail. Who is it?', noHi: true }),
      tapQ(yesNo('review-thank', 'Did the man thank Mona?', 'Yes', 'Yes! The man thanked Mona for her kindness.', P('man-thank')), { hint: 'Think! Mona helped his puppy.', noHi: true }),
      tell('end', 'Your turn! Tell me the end. Who came for Max?', P('max-home'), 'A man came. It was his puppy, Max! Max went home again.',
        'अब तुम बताओ! कहानी के अंत में Max के लिए कौन आया? English में बोलो।'),
      { type: 'mission', emoji: '#book-open', say: 'Mission! Tell Papa or Mummy the whole story of The Lost Puppy.',
        sayHi: 'पापा या मम्मी को पूरी कहानी सुनाओ: शुरुआत, बीच और अंत। पहले Hindi में, फिर English में कोशिश करो!', alsoHi: true },
      { type: 'mission', emoji: '#girl-write', say: 'Mission! Write the first sentence of your story in your notebook.' },
    ],
  },
];


// Speaking practice with pictures the game already has; it can be played before the worksheet's own
// pictures (sheets 22-25) are made.
const talkUnit = {
  id: 'hw-talk', icon: '#mithu-talk', title: 'Talk to Mithu',
  steps: [
    {
      type: 'teach', bg: 'paper', scene: [E('pic', '#mithu-talk', 50, 46, 40, { p: 1 })],
      beats: [{ say: 'Let us talk! When you see the red microphone, tap it and speak.' }, { say: 'Speak loudly and clearly. I will listen!' }],
    },
    sayWord('knife', '#knife'),
    readSentence('The tree is tall.', '#tree'),
    readSentence('The ice cream is cold.', '#icecream'),
    readSentence('The rainbow is colorful.', '#rainbow'),
    opposite('big', '#elephant', ['small', 'little', 'tiny']),
    opposite('hot', '#hot', ['cold']),
    opposite('day', '#sun', ['night']),
  ],
};
// True once the worksheet's pictures are traced into app/pictures (sheets 22-25).
const ART_READY = true;

const worksheet = [
    {
      id: 'hw-silent-1', icon: '#lamb', title: 'Shh! Quiet letters',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [E('pic', '#lamb', 30, 46, 34, { p: 1 }), S('w', 'card', 70, 46, 36, 26, { text: 'lam<span class="quiet">b</span>', fs: 22 })],
          beats: [
            { say: 'Shh! Some letters are quiet.' },
            { pulse: 'w', say: 'Look: lamb. We write a b at the end, but we do not say it. Lamb!' },
            { say: 'Let us find the quiet letters!' },
          ],
        },
        quiet('lamb', '#lamb', [3], 'Yes! The b is quiet. We write it, but we only say lamb.'),
        quiet('knife', '#knife', [0, 4], 'Yes! The k is quiet, and the e at the end is quiet too. Knife starts with the n sound.'),
        quiet('comb', '#comb', [3], 'Yes! The b at the end is quiet. Comb!'),
        quiet('wrist', '#wristwatch', [0], 'Yes! The w is quiet. Wrist starts with the r sound.'),
        quiet('knuckle', '#fist', [0], 'Yes! The k at the start is quiet. Knuckle starts with the n sound.'),
        sayWord('lamb', '#lamb'), sayWord('knife', '#knife'), sayWord('comb', '#comb'),
      ],
    },
    {
      id: 'hw-silent-2', icon: '#island', title: 'More quiet letters',
      steps: [
        quiet('write', '#girl-write', [0, 4], 'Yes! The w is quiet, and the e at the end is quiet too. Write starts with the r sound.'),
        quiet('island', '#island', [1], 'Yes! The s is quiet. Island sounds like eye-land.'),
        quiet('autumn', '#leaf', [5], 'Yes! The n at the end is quiet. Autumn ends with the m sound.'),
        quiet('grave', '#grave', [4], 'Yes! The e at the end is quiet. It is a magic e: it makes the a say its name. Grave!'),
        sayWord('write', '#girl-write'), sayWord('island', '#island'), sayWord('autumn', '#leaf'),
      ],
    },
    {
      id: 'hw-describe', icon: '#rainbow', title: 'Describing words',
      steps: [
        describe('ice cream', '#icecream', 'cold', ['spicy', 'narrow']),
        describe('library', '#library', 'quiet', ['funny', 'poisonous']),
        describe('door', '#door-narrow', 'narrow', ['sweet', 'colorful']),
        describe('floor', '#floor-clean', 'clean', ['spicy', 'tall']),
        describe('clown', '#clown', 'funny', ['narrow', 'cold']),
        describe('red pepper', '#chilli', 'spicy', ['quiet', 'clean']),
        describe('tree', '#tree', 'tall', ['funny', 'sweet']),
        describe('rainbow', '#rainbow', 'colorful', ['spicy', 'quiet']),
        describe('snake', '#snake', 'poisonous', ['clean', 'funny']),
        readSentence('The rainbow is colorful.', '#rainbow'),
        readSentence('The clown is funny.', '#clown'),
      ],
    },
    {
      id: 'hw-opposites', icon: '#snowman', title: 'Opposites',
      steps: [
        { type: 'match', skill: 'opposite', w: 40, fs: 9, say: 'Match the opposites! Tap one, then tap its opposite.', pairs: [pair('hot', '#hot', 'cold', '#snowman'), pair('big', '#elephant', 'small', '#ant'), pair('fast', '#rocket', 'slow', '#snail')] },
        { type: 'match', skill: 'opposite', w: 40, fs: 9, say: 'Match these opposites too!', pairs: [pair('happy', '#kid-happy', 'sad', '#kid-sad'), pair('day', '#sun', 'night', '#night'), pair('up', '#arrow-up', 'down', '#arrow-down')] },
        { type: 'match', skill: 'opposite', w: 40, fs: 9, say: 'More opposites! Match them.', pairs: [pair('wet', '#rain', 'dry', '#dry-land'), pair('clean', '#car', 'dirty', '#dog-muddy')] },
        { type: 'match', skill: 'opposite', w: 40, fs: 9, say: 'Last ones! Match the opposites.', pairs: [pair('short', '#grass-short', 'tall', '#giraffe'), pair('open', '#book-open', 'closed', '#book-closed')] },
        opposite('big', '#elephant', ['small', 'little', 'tiny']),
        opposite('hot', '#hot', ['cold']),
        opposite('day', '#sun', ['night']),
        opposite('happy', '#kid-happy', ['sad', 'unhappy']),
      ],
    },
    ...miaUnits,
    ...puppyUnits,
];

export default {
  id: 'english-homework',
  title: 'Homework',
  log: true, // keep each session for the parent report (what she said, her stories)
  skills: { silent: 'Quiet (silent) letters', describe: 'Describing words', opposite: 'Opposites', speak: 'Speaking', listen: 'Listening to a story', story: 'Telling a story' },
  units: [talkUnit, ...(ART_READY ? worksheet : [])],
};
