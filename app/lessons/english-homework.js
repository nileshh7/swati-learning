// English homework: the school's "Practice Revision Worksheet", made into games with speaking.
// Q1 silent letters, Q2 describing words, Q3 opposites, Q4 questions about Mia's story, Q5 her own story from
// three prompts (ownUnits). The Lost Puppy is an extra story to listen to.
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
// How a part works (docs/teaching-method.md): Mithu reads one book sentence and explains it, never more than
// about 15 seconds of only listening (she left three times during a page of about 35), and then it is HER
// turn: she answers, builds the full answer, or says it. The worksheet's own questions (Q4) she answers by
// speaking and then builds as the full sentence the school wants ("They lived in a huge castle.").

// Tap the right picture; each picture has its word under it (a tap on the word counts too).
// opts: [id, '#picture', word]. The places
// are mixed each time the game loads, so the right one is not always in the same spot.
const mix = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
const pick = (rid, q, opts, answer, after) => {
  const xs = opts.length === 2 ? [30, 70] : [20, 50, 80];
  const size = opts.length === 2 ? 34 : 30;
  return {
    type: 'tap', skill: 'listen', rid, label: q, want: opts.find(([id]) => id === answer)[2], bg: 'paper', say: q,
    scene: mix(opts).flatMap(([id, pic, word], k) => [E(id, pic, xs[k], 43, size), S(`n-${id}`, 'card', xs[k], 82, 28, 13, { text: word, fs: Math.min(7, 64 / word.length), for: id })]),
    answer, after: { say: after },
  };
};
// A quick Yes / No about the page just heard; `after` says what really happened. As many are Yes as No: she
// soon finds a trick like "it is always No" (tools/story_check.mjs counts them).
const yesNo = (rid, q, answer, after, pic) => ({
  type: 'choose', skill: 'listen', rid, label: q, want: answer, bg: 'paper', say: q,
  scene: [E('pic', pic, 50, 45, 40, { p: 1 })], options: ['Yes', 'No'], answer, after: { say: after },
});

// The story pictures (sheets 26-30 in PICTURE_PROMPTS.md). Until they are drawn, the nearest picture the
// game already has stands in; some are put together from the parent's own drawings (art/make_combos.py).
const STORY_ART = false;
const STAND_IN = {
  'mia-grandma': 'grandma-songs', 'mia-lamb': 'girl-lamb', 'lamb-fleece': 'lamb', 'grandma-teach': 'grandma-songs', 'mia-guitar': 'girl-guitar',
  'garden-sing': 'grandma-songs', 'grandma-knit': 'grandma', 'grandma-birthday': 'grandma-cake', 'mia-write-note': 'girl-write',
  'mia-wrap-gift': 'girl-gift', 'mia-give-gift': 'gift-note', 'grandma-tired': 'grandma-bed', 'grandma-sore-hand': 'fist', 'guitar-down': 'girl-guitar',
  'lay-table': 'plate', 'garden-lunch': 'grandma-songs', 'lamb-crumbs': 'lamb', 'mia-shh': 'library', 'whistle-bush': 'bush-notes',
  'guinea-pig-run': 'bush-mouse', 'guinea-pig': 'mouse', 'lamb-startled': 'lamb', 'mia-grandma-laugh': 'grandma-songs',
  'mona-walk': 'girl', 'mona-hear': 'girl', 'mona-follow': 'girl', 'puppy-tree': 'puppy-lost', 'puppy-scared': 'puppy-lost',
  'mona-pick-up': 'friend-helps', 'no-collar': 'dog-muddy', 'mona-hug-puppy': 'friend-helps', 'mona-carry-home': 'house-dog',
  'puppy-water': 'bowl-empty', 'puppy-bread': 'bread', 'mona-tell-mom': 'girl-mom', 'mom-smile': 'woman', 'put-poster': 'poster-puppy',
  'man-door': 'door-man', 'man-worried': 'man', 'man-happy': 'man', 'man-point': 'man-dog', 'max-run': 'dog-ball', 'man-thank': 'girl-man-dog',
  'mona-wave-bye': 'girl-man-dog', 'max-home': 'house-dog',
};
const P = (name) => `#${STORY_ART ? name : STAND_IN[name] || name}`;

// The past verbs of the stories, all explained with the same simple words (the parent's wording):
//   verb: [its base, the base in Hindi, the verb in Hindi, the rest of a small example ("I help you."),
//          how the verb is written when that is not just the key]
const PAST = {
  lived: ['live', 'रहना', 'रहती थीं', 'here'], had: ['have', 'पास होना', 'पास था', 'a lamb'], called: ['call', 'बुलाना', 'बुलाया', 'you'],
  taught: ['teach', 'सिखाना', 'सिखाया', 'you'], played: ['play', 'बजाना', 'बजाया'], sat: ['sit', 'बैठना', 'बैठा'], was: ['is', 'है', 'था'],
  wrote: ['write', 'लिखना', 'लिखा'], said: ['say', 'कहना', 'कहा'], stopped: ['stop', 'बंद करना', 'बंद किया'],
  helped: ['help', 'मदद करना', 'मदद की', 'you'], heard: ['hear', 'सुनना', 'सुना', 'you'], came: ['come', 'आना', 'आया', 'home'],
  laughed: ['laugh', 'हँसना', 'हँसा'], followed: ['follow', 'पीछे जाना', 'पीछे गया', 'you'], saw: ['see', 'देखना', 'देखा', 'you'],
  looked: ['look', 'दिखना', 'दिखा', 'happy'], picked: ['pick up', 'उठाना', 'उठाया', 'a ball', 'picked up'], carried: ['carry', 'उठाकर ले जाना', 'उठाकर ले गया', 'a bag'],
  gave: ['give', 'देना', 'दिया', 'you a gift'], told: ['tell', 'बताना', 'बताया', 'you'], smiled: ['smile', 'मुस्कुराना', 'मुस्कुराया'],
  ran: ['run', 'दौड़ना', 'दौड़ा'], thanked: ['thank', 'धन्यवाद कहना', 'धन्यवाद कहा', 'you'],
};
const cap = (t) => t[0].toUpperCase() + t.slice(1);
// A tip, something explained once ever: [id, what Mithu says, the few words in his bubble].
const pastTip = (verb) => {
  const [base, baseHi, verbHi, , said = verb] = PAST[verb];
  return [verb, `${cap(said)}, ${base} का past tense है।`, `${base} → ${said}\n${baseHi} → ${verbHi}`];
};
// What "past tense" itself means is said once, before the first past verb she meets.
const PAST_TENSE = ['past tense', 'Past tense मतलब भूतकाल, जो बात हो चुकी है।', 'past tense = भूतकाल'];
const PRESENT_TENSE = ['present tense', 'Present tense मतलब वर्तमान काल, यानी अभी की बात।', 'present tense = वर्तमान काल'];

// What Mithu says: without speech marks when only one of the two is on this page.
const clean = (t) => ((t.match(/"/g) || []).length % 2 ? t.replace(/"/g, '') : t);
const cardFs = ([en, hi]) => Math.min(9, Math.floor(92 / Math.max(en.length, hi.length * 0.62, 6)));
const QW = { who: 'Who = कौन', whose: 'Whose = किसका', where: 'Where = कहाँ', what: 'What = क्या', why: 'Why = क्यों', how: 'How = कैसे', did: 'Did…? = क्या…?', was: 'Was…? = क्या…?', is: 'Is…? = क्या…?' };
const qwOf = (q) => QW[q.split(/[^A-Za-z]/)[0].toLowerCase()];
// The words as they are written in the text ("Huge" for "huge"), or null.
const inText = (text, words) => { const k = text.toLowerCase().indexOf(words.toLowerCase()); return k < 0 ? null : text.slice(k, k + words.length); };

// ---- A listening page: the book's words in English, then what they mean.
//   listen(english, pictures, { hi, words, cards, tip, first, bg })
//   english:  a book sentence (or a list of two short ones), word for word. Long sentences take two pages:
//             the second says the rest, or the whole sentence when that is short enough.
//   pictures: '#name', or a list with [words, '#name'] to change when the voice reaches those words.
//   cards:    at most 2: [english, hindi, words in the sentence when they are other ones]; each pops up when
//             Mithu says it, and pulses when he explains it.
//   tip:      one past verb of the page (PAST), said the first time she ever meets it.
//   hi:       short Hindi: the new words ("Huge मतलब बहुत बड़ा", only on the first page that has them), then
//             a question with its answer in English. Left out once she knows all of `words`.
//   first:    false on the second page of a sentence: an adventure left there starts again at the first.
// English and Hindi are always separate lines (the voice drops an English sentence put before a Hindi one).
const listen = (en, pictures, { hi, words = [], cards = [], tip, first = true, bg = 'paper' }) => {
  const lines = [].concat(en);
  const all = lines.map(clean).join(' ');
  const written = lines.join(' '); // with the book's speech marks, also when what someone says takes two pages
  const pics = [].concat(pictures);
  if (cards.length > 2) console.warn('only 2 word cards fit on a page:', all);
  const lineOf = (w) => Math.max(0, lines.findIndex((l) => inText(l, w)));
  const hiBtn = { hi, en: all, show: written, story: true };
  const beats = lines.map((l, i) => {
    const say = clean(l);
    return {
      say, show: l, hiBtn, wait: i < lines.length - 1 ? 700 : 500,
      pics: pics.filter((p) => (Array.isArray(p) ? lineOf(p[0]) === i : i === 0)),
      cards: cards.flatMap(([w, , cue = w], k) => (lineOf(cue) === i ? [[inText(say, cue) || '', `wc${k}`]] : [])),
    };
  });
  for (const [id, say, show] of tip ? [PAST_TENSE, pastTip(tip)] : []) beats.push({ say, show, tip: id, hiBtn, wait: 400 });
  beats.push({ say: hi, show: written, hiFor: words, hiBtn, wait: 500, pulses: cards.flatMap(([w, , cue = w], k) => (inText(hi, w) || inText(hi, cue) ? [[inText(hi, w) || inText(hi, cue), `wc${k}`]] : [])) });
  const start = Array.isArray(pics[0]) ? pics[0][1] : pics[0];
  return {
    type: 'teach', story: true, bg, startHere: first, book: lines, beats,
    scene: [E('pic', start, cards.length ? 30 : 50, 46, cards.length ? 42 : 46, { p: 1 }),
      ...cards.map((c, k) => S(`wc${k}`, 'card', 76, cards.length === 1 ? 48 : k ? 68 : 30, 44, 30, { text: `${c[0]}<span class="hi-line">${c[1]}</span>`, fs: cardFs(c), hide: true, p: 1 }))],
  };
};

// ---- Her turn.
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
// A tap or Yes / No question with the ladder: wrong once, `hint` (the sentence again); twice, the Hindi question.
const tapQ = (q, { hint, hi, words = [] }) => ({ ...q, ladder: true, hint, words, qw: qwOf(q.say), sayHi: hi });
// Say it: after building it (Mithu has just read it), or like someone in the story (he says it first).
const slug = (t) => t.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const sayIt = (text, pic, like = '') => ({
  type: 'speak', kind: 'echo', skill: 'speak', rid: `echo-${slug(text)}`, label: `say: ${text}`, text, noModel: !like,
  say: like ? `Say it like ${like}!` : 'Now you say it!', bg: 'paper', scene: [E('pic', pic, 50, 45, 40, { p: 1 })],
});
// Build the sentence piece by piece (engine: make): the same questions Mithu explains with.
//   parts: [role, words, '#picture', small Hindi, [the question, in Hindi]]; role '' = these words are already in place.
//   The question is always a full one about this sentence ("Who saw the puppy?"), never the bare word "Who?" or
//   "Whom?": Swati did not understand those, so she could not begin (28 Dec 2026). The role only gives the colour
//   and the name of her mistake in the report.
//   answer: it is the full answer to the question she has just answered, so Mithu does not say it first.
//   mine:   her own story: she has just chosen what happens, so Mithu does not say the sentence first either.
//   pic may also be a list of things for the scene (two pictures side by side: duo).
const ASK = {
  who: 'Who?', did: 'Did what?', what: 'What?', where: 'Where?', whom: 'Whom?', helped: 'Whom?', how: 'How?', name: 'Whose name?', with: 'With what?',
};
const build = (pic, parts, { answer = false, mine = false } = {}) => {
  const text = `${parts.map(([, w]) => w).join(' ')}.`;
  return {
    type: 'make', skill: 'sentence', rid: `make-${slug(text)}`, label: `make: ${text}`, want: text, text, model: !answer && !mine,
    say: mine ? 'Now make your sentence!' : answer ? 'Now make the full answer!' : 'Make this sentence!', bg: 'paper', scene: Array.isArray(pic) ? pic : [E('pic', pic, 50, 48, 44, { p: 1 })],
    parts: parts.map(([q, words, picture, sub, [ask, askHi] = []]) => (q ? { q: ASK[q], ask, askHi, text: words, pic: picture, sub } : { given: true, text: words })),
  };
};
// The past tense as a game: play - played. Each card says its word in a small sentence when tapped.
const tenseGame = (id, verbs) => ({
  type: 'match', skill: 'tense', rid: `tense-${id}`, label: `past tense: ${verbs.join(', ')}`, w: 44, fs: 10, tip: PAST_TENSE, marks: verbs,
  say: 'Match each word with its past tense!',
  pairs: verbs.map((v) => {
    const [base, baseHi, verbHi, more = '', said = v] = PAST[v];
    return [[base, baseHi], [said, verbHi]].map(([word, hi]) => ({ text: `${word}<span class="hi-line">${hi}</span>`, say: `I ${word} ${more}`.trim() + '.' }));
  }),
});
// Past tense or present tense? One sentence of each, from the story.
const nowOrPast = (id, now, past) => ({
  type: 'match', skill: 'tense', rid: `now-or-past-${id}`, label: `present tense: ${now} past tense: ${past}`, w: 44, fs: 8, tip: PRESENT_TENSE,
  say: 'Is it past tense, or present tense? Match them!',
  pairs: [[now, 'present tense', 'अभी की बात'], [past, 'past tense', 'हो चुकी बात']].map(([line, tense, hi]) => [{ text: line, fold: true, say: line }, { text: `${tense}<span class="hi-line">${hi}</span>`, say: `${cap(tense)}!` }]),
});
// Read the words: a picture and its written word. Both say the word when tapped.
const wordGame = (id, ...pairs) => ({
  type: 'match', skill: 'words', rid: `words-${id}`, label: `read: ${pairs.map(([w]) => w).join(', ')}`, w: 44, fs: 10,
  say: 'Match the picture with its word!', pairs: pairs.map(([w, pic]) => [{ text: pic, fs: 17, say: `${cap(w)}!` }, { text: w, say: `${cap(w)}!` }]),
});
// The start of a part: what it is about, then a line of Hindi. She taps Next to begin.
const preview = (pic, en, ...hi) => ({
  type: 'teach', story: true, bg: 'paper', scene: [E('pic', pic, 50, 46, 44, { p: 1 })],
  beats: [{ say: en, wait: 500 }, ...hi.map((say) => ({ say, show: en.split('. ').pop(), wait: 400 }))],
});
const nextPart = (pic, title) => ({ type: 'teach', auto: true, bg: 'paper', scene: [E('pic', pic, 50, 46, 40, { p: 1 })], beats: [{ say: `What happens next? Play ${title} to find out!` }] });

// ---- Words that come back: before a part, up to 3 quick "Tap the castle!" questions about words of the
// parts she has finished: first the ones she got wrong, then the ones she has got right on one day only. Two
// right days and a word is known (its Hindi stops, and it does not come back).
//   word: [picture, Hindi, how it is called when that is not just the word]
const WORDS = {
  castle: ['#castle', 'महल'], lamb: ['#lamb', 'मेमना'], guitar: ['#girl-guitar', 'गिटार'], gift: ['#gift', 'तोहफ़ा'],
  birthday: ['#cake', 'जन्मदिन का केक', 'birthday cake'], knuckles: ['#fist', 'उंगलियों के जोड़'], spaghetti: ['#spaghetti', 'पास्ता'],
  bush: ['#bush', 'झाड़ी'], park: ['#family-park', 'बगीचा'], puppy: ['#dog', 'छोटा कुत्ता'], tree: ['#tree', 'पेड़'],
  bread: ['#bread', 'ब्रेड'], home: ['#house', 'घर'], posters: ['#poster-puppy', 'पोस्टर', 'poster'], man: ['#man', 'आदमी'],
};
// Never side by side in one question: a park has trees, a castle is somebody's home.
const ALIKE = [['castle', 'home'], ['park', 'tree', 'bush'], ['puppy', 'posters'], ['guitar', 'man']];
const wordTap = (w) => {
  const name = (x) => WORDS[x][2] || x;
  const others = mix(Object.keys(WORDS).filter((x) => x !== w && !ALIKE.some((g) => g.includes(x) && g.includes(w)))).slice(0, 2);
  const ask = `Tap the ${name(w)}!`;
  return { ...tapQ(pick(`word-${w}`, ask, [w, ...others].map((x) => [x, WORDS[x][0], name(x)]), w, `Yes! ${cap(name(w))}!`), { hint: ask, hi: `${WORDS[w][1]}! उस पर tap करो!`, words: [w] }), skill: 'words', review: true };
};
// The questions to put after a part's first page (app.js). done(id): this part has stars; memory: her words.
const warmUp = (unit, { done, memory }) => {
  if (!unit.learn) return [];
  const met = storyUnits.filter((u) => u.learn && u !== unit && done(u.id)).flatMap((u) => u.learn);
  const turn = (w) => (memory.again(w) ? 0 : memory.once(w) ? 1 : 2);
  return met.filter((w) => memory.due(w)).sort((x, y) => turn(x) - turn(y)).slice(0, 3).map(wordTap);
};

// ---------- Q4: "Mia's Little Lamb" from her English book (Ride to Read 1B, chapter 7), word for word ----------
// learn: the words that come back later (warmUp).
const miaUnits = [
  {
    id: 'hw-mia', icon: '#castle', title: "Mia's Little Lamb 1", learn: ['castle', 'lamb'],
    steps: [
      preview(P('mia-lamb'), "This story is from your English book. It is called Mia's Little Lamb.",
        'आज की कहानी में मिया है, उसकी दादी हैं, और एक छोटा सा मेमना है।'),
      listen('Mia and her grandmother lived in a huge castle.', [P('mia-grandma'), ['castle', '#castle']], {
        hi: 'Huge मतलब बहुत बड़ा, castle मतलब महल। मिया और दादी कहाँ रहती थीं? In a huge castle!',
        words: ['castle'], cards: [['huge', 'बहुत बड़ा'], ['castle', 'महल']] }),
      askQ({ rid: 'mia-castle', q: 'Where did Mia and her grandmother live?', pic: '#castle', keys: ['castle', 'palace'],
        hi: 'मिया और दादी कहाँ रहती थीं?', hiKeys: ['महल', 'किला', 'mahal', 'mahel', 'kila'], answer: 'They lived in a huge castle.',
        enHint: 'Look at the picture! A very big house for a king.', hiHint: 'याद करो, वो एक बहुत बड़े महल में रहती थीं। अब English में बोलो!',
        recast: 'Right! In English we say castle. Can you say castle?', recastKeys: ['castle'], recastWord: 'Castle!', tellAnswer: 'They lived in a castle. Can you say castle?',
        tapBackup: [['castle', '#castle'], ['small house', '#house']], words: ['castle'] }),
      build('#castle', [['who', 'They', P('mia-grandma'), 'वो दोनों', ['Who lived in the castle?', 'महल में कौन रहता था?']], ['did', 'lived', '', 'रहती थीं', ['What did they do?', 'वो दोनों क्या करती थीं?']], ['where', 'in a huge castle', '#castle', 'एक बड़े महल में', ['Where did they live?', 'वो दोनों कहाँ रहती थीं?']]], { answer: true }),
      sayIt('They lived in a huge castle.', '#castle'),
      listen('They had a little lamb and they called him Knight.', P('mia-lamb'), {
        hi: 'Lamb मतलब मेमना, भेड़ का बच्चा। उन्होंने उसका नाम क्या रखा? Knight!',
        words: ['lamb'], cards: [['lamb', 'मेमना'], ['called', 'नाम रखा']] }),
      askQ({ rid: 'mia-knight', q: "What was the name of Mia's little lamb?", pic: P('mia-lamb'), keys: ['knight', 'night', 'nite'],
        hi: 'मिया के little lamb का नाम क्या था?', hiKeys: ['नाइट'], answer: "The lamb's name was Knight.",
        enHint: 'Listen! They called him Knight.', hiHint: 'याद करो, उन्होंने मेमने का नाम Knight रखा था। अब English में बोलो!',
        recastWord: 'Knight!', tellAnswer: 'His name was Knight. Can you say Knight?', tapBackup: [['Knight', '#lamb'], ['Max', '#dog']] }),
      build('#lamb', [['name', "The lamb's name", '#lamb', 'मेमने का नाम', ['Whose name was Knight?', 'Knight किसका नाम था?']], ['', 'was'], ['what', 'Knight', '', '', ["What was the lamb's name?", 'मेमने का नाम क्या था?']]], { answer: true }),
      listen('Knight had a beautiful white fleece.', P('lamb-fleece'), {
        hi: 'Fleece मतलब भेड़ की मुलायम ऊन। Knight की ऊन कैसी थी? Beautiful and white, सुंदर और सफ़ेद।',
        words: ['fleece'], cards: [['fleece', 'मुलायम ऊन'], ['beautiful', 'सुंदर']] }),
      tapQ(pick('mia-fleece', 'Who had a beautiful white fleece? Tap him!', [['lamb', '#lamb', 'Knight'], ['dog', '#dog', 'a dog'], ['cat', '#cat', 'a cat']], 'lamb', 'Yes! Knight the lamb had a white fleece.'),
        { hint: 'Look! Who is white and soft?', hi: 'सुंदर सफ़ेद ऊन किसकी थी? उस पर tap करो!', words: ['fleece'] }),
      build('#lamb', [['who', 'He', '#lamb', 'Knight', ['Who had a white fleece?', 'सफ़ेद ऊन किसकी थी?']], ['', 'had'], ['what', 'a beautiful white fleece', '', 'सुंदर सफ़ेद ऊन', ['What did he have?', 'उसके पास क्या था?']]]),
      listen('Every day, Grandma taught Mia hymns and songs.', P('grandma-teach'), {
        hi: 'Every day मतलब रोज़, hymns मतलब भजन। दादी मिया को रोज़ क्या सिखाती थीं? Hymns and songs, भजन और गाने।',
        words: ['songs'], cards: [['every day', 'रोज़'], ['hymns', 'भजन']] }),
      askQ({ rid: 'mia-song', q: 'What did Grandma teach Mia every day?', pic: P('grandma-teach'), keys: ['song', 'songs', 'hymn', 'hymns', 'sing', 'singing', 'music'],
        hi: 'दादी मिया को रोज़ क्या सिखाती थीं?', hiKeys: ['गाने', 'गाना', 'भजन', 'गीत', 'gaane', 'gane', 'bhajan'], answer: 'Grandma taught Mia hymns and songs.',
        enHint: 'Look at the picture! Grandma and Mia are singing.', hiHint: 'याद करो, दादी रोज़ मिया को भजन और गाने सिखाती थीं। अब English में बोलो!',
        recast: 'Right! In English we say songs. Can you say songs?', recastKeys: ['song', 'songs', 'hymn', 'hymns'], recastWord: 'Songs!', tellAnswer: 'Grandma taught Mia songs. Can you say songs?',
        tapBackup: [['songs', P('grandma-teach')], ['cake', '#cake']], words: ['songs'] }),
      build(P('grandma-teach'), [['who', 'Grandma', '#grandma', 'दादी ने', ['Who taught Mia?', 'मिया को किसने सिखाया?']], ['did', 'taught', '', 'सिखाया', ['What did Grandma do?', 'दादी ने क्या किया?']], ['whom', 'Mia', '#girl-guitar', 'मिया को', ['Who did Grandma teach?', 'दादी ने किसको सिखाया?']], ['what', 'hymns and songs', '', 'भजन और गाने', ['What did Grandma teach?', 'दादी ने क्या सिखाया?']]], { answer: true }),
      sayIt('Grandma taught Mia hymns and songs.', P('grandma-teach')),
      tenseGame('mia-1', ['lived', 'called', 'taught']),
      tapQ(pick('review-pet', 'What pet does Mia have? Tap it!', [['lamb', '#lamb', 'a lamb'], ['dog', '#dog', 'a dog'], ['cat', '#cat', 'a cat']], 'lamb', 'Yes! Mia has a little lamb.'),
        { hint: 'Think! His name is Knight.', hi: 'मिया के पास कौन सा जानवर है? उस पर tap करो!', words: ['lamb'] }),
      tapQ(pick('review-grandma', 'Who lives with Mia? Tap!', [['grandma', '#grandma', 'Grandma'], ['man', '#man', 'a man'], ['boy', '#boy', 'a boy']], 'grandma', 'Yes! Grandma lives with Mia.'),
        { hint: 'Think! She teaches Mia songs.', hi: 'मिया के साथ कौन रहता है? Tap करो!' }),
      nextPart('#lamb', "Mia's Little Lamb 2"),
    ],
  },
  {
    id: 'hw-mia-b', icon: '#gift', title: "Mia's Little Lamb 2", learn: ['guitar', 'gift', 'birthday'],
    steps: [
      preview(P('grandma-birthday'), "Let us hear more of Mia's Little Lamb.", 'पिछली बार हमने मिया, दादी और मेमने Knight के बारे में सुना।', 'आज सुनो, दादी के birthday पर क्या हुआ।'),
      listen('Mia played the guitar.', P('mia-guitar'), {
        tip: 'played', hi: 'मिया ने क्या बजाया? The guitar, गिटार।', words: ['guitar'], cards: [['played', 'बजाया'], ['guitar', 'गिटार']] }),
      tapQ(pick('mia-guitar', 'What did Mia play? Tap it!', [['guitar', P('mia-guitar'), 'the guitar'], ['drum', '#drum', 'the drum'], ['bell', '#bell', 'the bell']], 'guitar', 'Yes! Mia played the guitar.'),
        { hint: 'Listen! Mia played the guitar.', hi: 'मिया ने क्या बजाया? उस पर tap करो!', words: ['guitar'] }),
      build(P('mia-guitar'), [['who', 'Mia', P('mia-guitar'), 'मिया ने', ['Who played the guitar?', 'गिटार किसने बजाया?']], ['did', 'played', '', 'बजाया', ['What did Mia do?', 'मिया ने क्या किया?']], ['what', 'the guitar', '', 'गिटार', ['What did Mia play?', 'मिया ने क्या बजाया?']]]),
      sayIt('Mia played the guitar.', P('mia-guitar')),
      listen("They sat together in the garden singing songs to the rhythm of Mia's guitar,", P('garden-sing'), {
        bg: 'park', hi: 'Together मतलब साथ में। दोनों garden में साथ बैठकर क्या करती थीं? Singing songs, गाने गाती थीं।',
        words: ['singing'], cards: [['together', 'साथ में'], ['rhythm', 'ताल']] }),
      tapQ(pick('mia-garden', 'What did they do in the garden? Tap it!', [['sing', P('garden-sing'), 'sing songs'], ['sleep', '#sleeping', 'sleep'], ['write', '#girl-write', 'write']], 'sing', 'Yes! They sang songs together.'),
        { hint: "Listen! Singing songs to the rhythm of Mia's guitar.", hi: 'दोनों garden में क्या करती थीं? उस पर tap करो!', words: ['singing'] }),
      listen('while grandma knitted.', P('grandma-knit'), {
        first: false, hi: 'While मतलब उसी समय। उस समय दादी क्या करती थीं? Grandma knitted, दादी ऊन से बुनाई करती थीं।',
        words: ['knitted'], cards: [['while', 'उसी समय'], ['knitted', 'बुनाई की']] }),
      tapQ(yesNo('mia-knit', 'Did Grandma play the guitar?', 'No', 'No! Mia played the guitar. Grandma knitted.', P('grandma-knit')),
        { hint: 'Think! Who played the guitar, Mia or Grandma?', hi: 'क्या दादी ने guitar बजाया?', words: ['knitted'] }),
      listen("It was Grandma's birthday.", P('grandma-birthday'), {
        tip: 'was', hi: "Birthday मतलब जन्मदिन। किसका जन्मदिन था? Grandma's, दादी का।", words: ['birthday'], cards: [['birthday', 'जन्मदिन']] }),
      tapQ(pick('mia-birthday', 'Whose birthday was it? Tap!', [['grandma', '#grandma', 'Grandma'], ['mia', '#girl-guitar', 'Mia'], ['boy', '#boy', 'a boy']], 'grandma', "Yes! It was Grandma's birthday."),
        { hint: "Listen! It was Grandma's birthday.", hi: 'किसका जन्मदिन था? Tap करो!', words: ['birthday'] }),
      listen('Mia wrote her a beautiful note, wrapped her a gift', [P('mia-write-note'), ['wrapped', P('mia-wrap-gift')]], {
        hi: 'मिया ने दादी के लिए क्या लिखा? A beautiful note, एक सुंदर सी छोटी चिट्ठी। और क्या पैक किया? A gift, एक तोहफ़ा।',
        words: ['gift'], cards: [['note', 'छोटी चिट्ठी'], ['gift', 'तोहफ़ा']] }),
      tapQ(pick('mia-wrap', 'What did Mia wrap? Tap it!', [['gift', '#gift', 'a gift'], ['cake', '#cake', 'a cake'], ['ball', '#ball-red', 'a ball']], 'gift', 'Yes! Mia wrapped a gift for Grandma.'),
        { hint: 'Listen! Mia wrapped her a gift.', hi: 'मिया ने क्या पैक किया? उस पर tap करो!', words: ['gift'] }),
      listen('Mia wrote her a beautiful note, wrapped her a gift and tucked the note on the gift.', [P('mia-write-note'), ['wrapped', P('mia-wrap-gift')], ['tucked', P('mia-give-gift')]], {
        first: false, hi: 'Tucked मतलब लगा दिया। चिट्ठी कहाँ लगाई? On the gift, gift के ऊपर।', words: ['gift'], cards: [['tucked', 'लगा दिया']] }),
      askQ({ rid: 'mia-note', q: "What did Mia do for Grandma's birthday?", pic: P('mia-give-gift'), keys: ['note', 'gift', 'card', 'present', 'letter', 'wrote', 'wrapped'],
        hi: 'दादी के birthday पर मिया ने क्या किया?', hiKeys: ['चिट्ठी', 'तोहफ़ा', 'तोहफा', 'उपहार', 'लिखा', 'chitthi', 'tohfa'], answer: 'Mia wrote Grandma a note and gave her a gift.',
        enHint: "Look at the picture! What is in Mia's hands?", hiHint: 'याद करो, मिया ने एक note लिखा और एक gift पैक किया। अब English में बोलो!',
        recast: 'Right! In English we say gift. Can you say gift?', recastKeys: ['gift', 'note', 'present'], recastWord: 'Gift!', tellAnswer: 'Mia gave Grandma a gift. Can you say gift?',
        tapBackup: [['a gift', '#gift'], ['a ball', '#ball-red']], words: ['gift'] }),
      build(P('mia-write-note'), [['who', 'Mia', '#girl-guitar', 'मिया ने', ['Who wrote a note?', 'चिट्ठी किसने लिखी?']], ['did', 'wrote', '', 'लिखी', ['What did Mia do?', 'मिया ने क्या किया?']], ['whom', 'Grandma', '#grandma', 'दादी को', ['Who did Mia write to?', 'मिया ने चिट्ठी किसको लिखी?']], ['what', 'a beautiful note', '', 'एक सुंदर चिट्ठी', ['What did Mia write?', 'मिया ने क्या लिखा?']]]),
      sayIt('Mia wrote Grandma a beautiful note.', P('mia-write-note')),
      tenseGame('mia-2', ['played', 'sat', 'wrote']),
      wordGame('mia-2', ['guitar', '#girl-guitar'], ['gift', '#gift'], ['birthday', '#cake']),
      nextPart('#lamb', "Mia's Little Lamb 3"),
    ],
  },
  {
    id: 'hw-mia-2', icon: '#plate', title: "Mia's Little Lamb 3", learn: ['knuckles'],
    steps: [
      preview(P('grandma-knit'), "Let us hear more of Mia's Little Lamb.", 'पिछली बार दादी का birthday था, और मिया ने उन्हें एक gift दिया।', 'आज सुनो, दादी ने बुनाई क्यों रोक दी।'),
      listen('After spending hours in the garden, Grandma said, "I am tired now."', [P('grandma-knit'), ['I am tired', P('grandma-tired')]], {
        hi: 'Hours मतलब घंटे। कई घंटे garden में बिताने के बाद दादी ने क्या कहा? I am tired now, अब मैं थक गई हूँ।', cards: [['hours', 'घंटे'], ['tired', 'थका हुआ']] }),
      sayIt('I am tired now.', P('grandma-tired'), 'Grandma'),
      listen('"My knuckles and my thumb are sore from knitting.', P('grandma-sore-hand'), {
        hi: 'Knuckles मतलब उंगलियों के जोड़, thumb मतलब अंगूठा, sore मतलब दुखना। दादी के हाथ क्यों दुख रहे थे? From knitting, बुनाई करते-करते।',
        words: ['sore'], cards: [['knuckles', 'उंगलियों के जोड़'], ['sore', 'दुखना']] }),
      askQ({ rid: 'mia-tired', q: 'Why did Grandma stop knitting?', pic: P('grandma-sore-hand'),
        keys: ['tired', 'sore', 'knuckles', 'knuckle', 'thumb', 'hurt', 'hurting', 'pain', 'paining'],
        hi: 'दादी ने बुनाई क्यों रोक दी?', hiKeys: ['दुख', 'दुखना', 'दुख रहे', 'दर्द', 'थक', 'थकी', 'थक गई', 'dard', 'dukh', 'thak'], answer: 'Her knuckles and her thumb were sore.',
        enHint: 'Look at her hand! Does it hurt?', hiHint: 'याद करो, बुनाई करते-करते दादी के हाथ दुख रहे थे। अब English में बोलो!',
        recast: 'Right! In English we say sore. Can you say sore?', recastKeys: ['sore'], recastWord: 'Sore!', tellAnswer: 'Her hand was sore. Can you say sore?',
        tapBackup: [['sore hand', '#fist'], ['happy', '#kid-happy']], words: ['sore'] }),
      build(P('grandma-sore-hand'), [['what', 'Her knuckles and her thumb', '#fist', 'उनके जोड़ और अंगूठा', ['What was sore?', 'दादी को कहाँ दर्द था?']], ['', 'were'], ['how', 'sore', '', 'दुख रहे', ['How were they?', 'जोड़ और अंगूठा कैसे थे?']]], { answer: true }),
      listen('Let us have lunch."', P('lay-table'), {
        first: false, hi: 'Lunch मतलब दोपहर का खाना। दादी ने क्या कहा? Let us have lunch, चलो, lunch करते हैं!', words: ['lunch'], cards: [['let us', 'चलो'], ['lunch', 'दोपहर का खाना']] }),
      tapQ(pick('mia-want', 'What did Grandma want? Tap it!', [['lunch', '#spaghetti', 'lunch'], ['guitar', '#girl-guitar', 'a guitar'], ['bed', '#bed', 'a bed']], 'lunch', 'Yes! Grandma said, let us have lunch.'),
        { hint: 'Listen! Let us have lunch.', hi: 'दादी को क्या चाहिए था? उस पर tap करो!', words: ['lunch'] }),
      listen('Mia stopped playing the guitar.', P('guitar-down'), {
        tip: 'stopped', hi: 'मिया ने क्या बंद किया? Playing the guitar, guitar बजाना।', words: ['stopped'], cards: [['stopped', 'बंद किया']] }),
      tapQ(yesNo('mia-stop', 'Did Mia stop playing the guitar?', 'Yes', 'Yes! Mia stopped playing the guitar.', P('guitar-down')),
        { hint: 'Listen! Mia stopped playing the guitar.', hi: 'क्या मिया ने guitar बजाना बंद किया?', words: ['stopped'] }),
      listen('Mia helped grandma lay the lunch table.', P('lay-table'), {
        tip: 'helped', hi: 'Lay the table मतलब table पर plates और खाना लगाना। इसमें मिया ने किसकी मदद की? दादी की।',
        words: ['helped'], cards: [['helped', 'मदद की'], ['lay the table', 'table लगाना', 'lay the']] }),
      tapQ(pick('mia-help', 'Who did Mia help? Tap!', [['grandma', '#grandma', 'Grandma'], ['lamb', '#lamb', 'Knight'], ['boy', '#boy', 'a boy']], 'grandma', 'Yes! Mia helped Grandma.'),
        { hint: 'Think! They laid the lunch table.', hi: 'मिया ने किसकी मदद की? Tap करो!', words: ['helped'] }),
      build(P('lay-table'), [['who', 'Mia', '#girl-guitar', 'मिया ने', ['Who helped Grandma?', 'दादी की मदद किसने की?']], ['did', 'helped', '', 'मदद की', ['What did Mia do?', 'मिया ने क्या किया?']], ['helped', 'Grandma', '#grandma', 'दादी की', ['Who did Mia help?', 'मिया ने किसकी मदद की?']]]),
      sayIt('Mia helped Grandma.', P('lay-table')),
      tenseGame('mia-3', ['said', 'stopped', 'helped']),
      nowOrPast('mia-3', 'I am tired now.', 'Mia helped Grandma.'),
      nextPart('#lamb', "Mia's Little Lamb 4"),
    ],
  },
  {
    id: 'hw-mia-2b', icon: '#spaghetti', title: "Mia's Little Lamb 4", learn: ['spaghetti', 'bush'],
    steps: [
      preview(P('garden-lunch'), "Let us hear the end of Mia's Little Lamb.", 'पिछली बार मिया और दादी ने lunch की table लगाई।', 'आज सुनो, झाड़ी में से कौन निकला।'),
      listen('They sat together in the garden having spaghetti and garlic bread for lunch', [P('garden-lunch'), ['spaghetti', '#spaghetti'], ['garlic bread', '#garlic-bread']], {
        hi: 'Spaghetti मतलब लंबा पतला पास्ता, garlic मतलब लहसुन। Lunch में क्या था? Spaghetti and garlic bread!',
        words: ['spaghetti'], cards: [['spaghetti', 'लंबा पतला पास्ता'], ['garlic', 'लहसुन']] }),
      askQ({ rid: 'mia-spaghetti', q: 'What did Mia and Grandma have for lunch?', pic: '#spaghetti', keys: ['spaghetti', 'pasta', 'noodles', 'garlic bread', 'bread'],
        hi: 'मिया और दादी ने lunch में क्या खाया?', hiKeys: ['पास्ता', 'नूडल्स', 'ब्रेड'], answer: 'They had spaghetti and garlic bread.',
        enHint: 'Look at the plate! Long, thin noodles.', hiHint: 'याद करो, दोनों ने spaghetti और garlic bread खाया। अब English में बोलो!',
        recast: 'Right! In English we say spaghetti. Can you say spaghetti?', recastKeys: ['spaghetti', 'spagetti', 'bread'], recastWord: 'Spaghetti!',
        tellAnswer: 'They had spaghetti. Can you say spaghetti?', tapBackup: [['spaghetti', '#spaghetti'], ['cake', '#cake']], words: ['spaghetti'] }),
      build('#spaghetti', [['who', 'They', P('mia-grandma'), 'दोनों ने', ['Who had lunch?', 'दोपहर का खाना किसने खाया?']], ['did', 'had', '', 'खाया', ['What did they do?', 'उन दोनों ने क्या किया?']], ['what', 'spaghetti and garlic bread', '#spaghetti', '', ['What did they have?', 'उन्होंने क्या खाया?']], ['where', 'in the garden', '#tree', 'बगीचे में', ['Where did they have it?', 'उन्होंने कहाँ खाया?']]], { answer: true }),
      sayIt('They had spaghetti and garlic bread.', '#spaghetti'),
      listen('while Knight sat next to them feeding on the crumbs that fell on the grass.', P('lamb-crumbs'), {
        bg: 'park', first: false, hi: 'Next to मतलब पास में। Knight उनके पास में बैठा था। वो क्या खा रहा था? Crumbs, खाने के छोटे टुकड़े।',
        words: ['crumbs'], cards: [['next to', 'पास में'], ['crumbs', 'छोटे टुकड़े']] }),
      tapQ(pick('mia-crumbs', 'Who ate the crumbs on the grass? Tap him!', [['lamb', '#lamb', 'Knight'], ['dog', '#dog', 'a dog'], ['cat', '#cat', 'a cat']], 'lamb', 'Yes! Knight the lamb ate the crumbs.'),
        { hint: 'Think! Who sat next to Mia and Grandma?', hi: 'घास पर गिरे टुकड़े किसने खाए? उस पर tap करो!', words: ['crumbs'] }),
      listen('She said, "Shh, listen, Grandma, what\'s that sound?"', P('mia-shh'), {
        hi: 'Listen मतलब ध्यान से सुनो, sound मतलब आवाज़। मिया बोली, श्श्श! सुनो दादी, ये कैसी आवाज़ है?', cards: [['listen', 'ध्यान से सुनो'], ['sound', 'आवाज़']] }),
      sayIt("What's that sound?", P('mia-shh'), 'Mia'),
      listen('They heard a tiny whistle.', P('whistle-bush'), {
        tip: 'heard', hi: 'उन्होंने क्या सुना? A tiny whistle। Tiny मतलब बहुत छोटा, whistle मतलब सीटी। उन्होंने एक छोटी सी सीटी सुनी।',
        words: ['whistle'], cards: [['tiny', 'बहुत छोटा'], ['whistle', 'सीटी']] }),
      tapQ(yesNo('mia-whistle', 'Did they hear a big drum?', 'No', 'No! They heard a tiny whistle.', P('whistle-bush')),
        { hint: 'Think! Was the sound big, or tiny?', hi: 'क्या उन्होंने बड़े drum की आवाज़ सुनी?', words: ['whistle'] }),
      listen('Just then, a tiny guinea pig came running out of the raspberry bush.', ['#bush', ['guinea pig', P('guinea-pig-run')]], {
        hi: 'Just then मतलब तभी, bush मतलब झाड़ी। झाड़ी में से कौन निकला? A tiny guinea pig, चूहे जैसा एक छोटा जानवर।',
        words: ['guinea pig'], cards: [['guinea pig', 'छोटा पालतू जानवर'], ['bush', 'झाड़ी']] }),
      askQ({ rid: 'mia-guinea pig', q: 'What came running out of the raspberry bush?', pic: P('guinea-pig-run'), keys: ['guinea pig', 'guinea', 'pig'],
        hi: 'झाड़ी में से दौड़कर क्या बाहर आया?', hiKeys: ['गिनी पिग', 'गिनी'], answer: 'A tiny guinea pig came running out of the bush.',
        enHint: 'Look at the picture! A small, soft animal.', hiHint: 'याद करो, झाड़ी में से एक छोटा सा guinea pig निकला। अब English में बोलो!',
        recastWord: 'Guinea pig!', tellAnswer: 'A guinea pig. Can you say guinea pig?', tapBackup: [['guinea pig', P('guinea-pig')], ['big dog', '#dog']], words: ['guinea pig'] }),
      listen(['Knight was startled.', 'Mia and Grandma laughed.'], [P('lamb-startled'), ['Mia and Grandma', P('mia-grandma-laugh')]], {
        hi: 'Startled मतलब अचानक चौंक गया। Guinea pig को देखकर कौन चौंक गया? Knight! और मिया और दादी हँस पड़ीं।',
        words: ['startled'], cards: [['startled', 'चौंक गया'], ['laughed', 'हँसीं']] }),
      tapQ(pick('mia-startled', 'Who was startled? Tap him!', [['lamb', '#lamb', 'Knight'], ['man', '#man', 'a man'], ['dog', '#dog', 'a dog']], 'lamb', 'Yes! Knight was startled.'),
        { hint: 'Think! He is a little lamb.', hi: 'कौन चौंक गया? उस पर tap करो!', words: ['startled'] }),
      tenseGame('mia-4', ['had', 'heard', 'came']),
      wordGame('mia-4', ['spaghetti', '#spaghetti'], ['bush', '#bush'], ['lamb', '#lamb']),
      { type: 'mission', emoji: '#book-open', say: "Mission! Tell Papa or Mummy the story of Mia's Little Lamb.", sayHi: 'पापा या मम्मी को कहानी सुनाओ। पहले Hindi में, फिर English में कोशिश करो!', alsoHi: true },
    ],
  },
];

// ---------- "The Lost Puppy": a story to listen to ----------
// Not the answer to Q5 (that is her own story, below), but one more story with the same three things in it: a
// lost puppy, a helpful friend, a happy ending. Mithu tells The Lost Puppy (Mona and Max, found by the parent
// online; a Teacher Monalisa Instructional Materials sheet), word for word, in four parts. She tells the
// beginning, the middle and the end back.
// What she tells counts when it is about the story (one of PUPPY_WORDS); otherwise she hears the part again
// and tries once more, and the second try always counts.
const PUPPY_WORDS = ['puppy', 'dog', 'doggy', 'pup', 'max', 'lost', 'mona', 'girl', 'friend', 'park', 'tree', 'sound',
  'whimper', 'whimpering', 'cry', 'cried', 'crying', 'scared', 'afraid', 'hungry', 'sad', 'picked', 'pick', 'collar',
  'worry', 'help', 'helped', 'home', 'house', 'carried', 'carry', 'took', 'water', 'bread', 'food', 'ate', 'eat', 'eaten',
  'mom', 'mother', 'mummy', 'mama', 'poster', 'posters', 'owner', 'man', 'uncle', 'tail', 'wag', 'wagging', 'ran',
  'thank', 'thanked', 'kind', 'kindness', 'goodbye', 'bye', 'happy', 'found', 'find'];
// starter: the first words of a sentence, on the screen while she speaks.
const tell = (part, say, pic, starter, hint, sayHi, keys = PUPPY_WORDS) => ({
  type: 'speak', kind: 'tell', skill: 'story', rid: `story-${part}`, label: `story: ${part}`, part, keys, starter, hint, storyHint: true,
  say, sayHi, bg: 'paper', scene: Array.isArray(pic) ? pic : [E('pic', pic, 50, 45, 42, { p: 1 })],
});
const puppyUnits = [
  {
    id: 'hw-story', icon: '#puppy-lost', title: 'The Lost Puppy 1', learn: ['park', 'puppy', 'tree'],
    steps: [
      preview('#puppy-lost', 'Let us hear a story. It is called The Lost Puppy.', 'Lost मतलब खोया हुआ। Mona नाम की एक लड़की को एक खोया हुआ puppy मिलता है।'),
      listen('One sunny morning, Mona was walking to the park', [P('mona-walk'), ['the park', '#family-park']], {
        hi: 'Sunny morning मतलब धूप वाली सुबह। Was walking मतलब चल रही थी। Mona कहाँ जा रही थी? To the park, park की तरफ़।',
        words: ['park'], cards: [['sunny', 'धूप वाली'], ['walking', 'चल रही थी']] }),
      askQ({ rid: 'puppy-park', q: 'Where was Mona going?', pic: '#family-park', keys: ['park', 'garden', 'पार्क'],
        hi: 'Mona कहाँ जा रही थी?', hiKeys: ['बगीचा', 'बगीचे', 'bagicha', 'bageecha'], answer: 'Mona was walking to the park.',
        enHint: 'Look at the picture! It has trees, grass and swings.', hiHint: 'याद करो, Mona park जा रही थी। अब English में बोलो!',
        recast: 'Right! In English we say park. Can you say park?', recastKeys: ['park'], recastWord: 'Park!', tellAnswer: 'She was going to the park. Can you say park?',
        tapBackup: [['park', '#family-park'], ['shop', '#shop']], words: ['park'] }),
      listen('when she heard a soft whimpering sound.', P('mona-hear'), {
        bg: 'park', first: false, hi: 'When मतलब तब। तब क्या हुआ? She heard, उसने सुना। क्या सुना? A soft whimpering sound, किसी के धीरे-धीरे रोने की आवाज़।',
        words: ['soft'], cards: [['heard', 'सुना'], ['whimpering', 'धीरे-धीरे रोना']] }),
      tapQ(yesNo('puppy-sound', 'Was it a soft sound?', 'Yes', 'Yes! It was a soft whimpering sound.', P('mona-hear')),
        { hint: 'Listen! A soft whimpering sound.', hi: 'क्या वो धीमी आवाज़ थी?', words: ['soft'] }),
      listen('She followed the sound and saw a small brown puppy', [P('mona-follow'), ['saw', P('puppy-tree')]], {
        hi: 'Followed the sound मतलब आवाज़ के पीछे-पीछे गई। वहाँ Mona ने क्या देखा? A small brown puppy, एक छोटा भूरा puppy।',
        words: ['puppy'], cards: [['followed', 'पीछे-पीछे गई'], ['brown', 'भूरा']] }),
      askQ({ rid: 'puppy-saw', q: 'What did Mona see?', pic: P('puppy-tree'), keys: ['puppy', 'pup', 'dog', 'doggy', 'पपी'],
        hi: 'Mona ने क्या देखा?', hiKeys: ['कुत्ता', 'कुत्ते', 'पिल्ला', 'पिल्ले', 'kutta', 'pilla'], answer: 'She saw a small brown puppy.',
        enHint: 'Look at the picture! A baby dog.', hiHint: 'याद करो, Mona ने एक छोटा सा भूरा puppy देखा। अब English में बोलो!',
        recast: 'Right! In English we say puppy. Can you say puppy?', recastKeys: ['puppy', 'pup', 'dog'], recastWord: 'Puppy!', tellAnswer: 'She saw a small brown puppy. Can you say puppy?',
        tapBackup: [['a puppy', P('puppy-tree')], ['a cat', '#cat']], words: ['puppy'] }),
      listen('She followed the sound and saw a small brown puppy sitting under a tree.', [P('mona-follow'), ['saw', P('puppy-tree')]], {
        first: false, tip: 'saw', hi: 'Puppy कहाँ बैठा था? Under a tree, एक पेड़ के नीचे।', words: ['tree'], cards: [['under', 'नीचे'], ['tree', 'पेड़']] }),
      tapQ(pick('puppy-tree', 'Where was the puppy sitting? Tap it!', [['tree', '#tree', 'under a tree'], ['car', '#car', 'in a car'], ['bed', '#bed', 'on a bed']], 'tree', 'Yes! The puppy was sitting under a tree.'),
        { hint: 'Listen! Sitting under a tree.', hi: 'Puppy कहाँ बैठा था? उस पर tap करो!', words: ['tree'] }),
      build(P('puppy-tree'), [['who', 'Mona', '#girl', 'Mona ने', ['Who saw a puppy?', 'Puppy को किसने देखा?']], ['did', 'saw', '', 'देखा', ['What did Mona do?', 'Mona ने क्या किया?']], ['what', 'a puppy', '#dog', 'एक puppy', ['What did Mona see?', 'Mona ने क्या देखा?']], ['where', 'under a tree', '#tree', 'पेड़ के नीचे', ['Where was the puppy?', 'Puppy कहाँ था?']]]),
      sayIt('Mona saw a puppy under a tree.', P('puppy-tree')),
      listen('The puppy looked scared and hungry.', P('puppy-scared'), {
        tip: 'looked', hi: 'Puppy कैसा दिख रहा था? Scared, डरा हुआ, and hungry, भूखा।', words: ['scared'], cards: [['scared', 'डरा हुआ'], ['hungry', 'भूखा']] }),
      tapQ(pick('puppy-scared', 'How did the puppy look? Tap it!', [['scared', '#puppy-lost', 'scared'], ['happy', '#dog-ball', 'happy']], 'scared', 'Yes! The puppy looked scared and hungry.'),
        { hint: 'Think! Was the puppy happy, or scared?', hi: 'Puppy कैसा लग रहा था? उस पर tap करो!', words: ['scared'] }),
      build(P('puppy-scared'), [['who', 'The puppy', '#dog', '', ['Who was scared?', 'कौन डरा हुआ था?']], ['', 'was'], ['how', 'scared', '', 'डरा हुआ', ['How was the puppy?', 'Puppy कैसा था?']]]),
      tenseGame('puppy-1', ['saw', 'looked', 'followed']),
      tell('beginning', 'Your turn! Tell me the beginning. What did Mona see?', P('puppy-tree'), 'Mona saw …',
        'Mona saw a puppy under a tree. The puppy was scared.', 'अब तुम बताओ! कहानी की शुरुआत में Mona ने क्या देखा? English में बोलो।'),
      nextPart('#puppy-lost', 'The Lost Puppy 2'),
    ],
  },
  {
    id: 'hw-story-2', icon: '#friend-helps', title: 'The Lost Puppy 2', learn: ['bread', 'home'],
    steps: [
      preview('#puppy-lost', 'Let us hear more of The Lost Puppy.', 'पिछली बार Mona को पेड़ के नीचे एक डरा हुआ, भूखा puppy मिला।', 'आज सुनो, Mona ने उसकी मदद कैसे की।'),
      listen('Mona gently picked it up and saw that it had no collar.', [P('mona-pick-up'), ['saw', P('no-collar')]], {
        hi: 'Gently picked it up मतलब प्यार से उठाया। Collar मतलब गले का पट्टा। Mona ने क्या देखा? No collar, गले में पट्टा नहीं था।',
        words: ['collar'], cards: [['picked up', 'उठाया', 'picked it up'], ['collar', 'गले का पट्टा']] }),
      tapQ(yesNo('puppy-collar', 'Did the puppy have a collar?', 'No', 'No! The puppy had no collar.', P('no-collar')),
        { hint: 'Think! Mona saw that it had no collar.', hi: 'क्या puppy के गले में collar था?', words: ['collar'] }),
      listen('"Don\'t worry, little one. I\'ll help you," she said.', P('mona-hug-puppy'), {
        tip: 'said', hi: "Don't worry मतलब चिंता मत करो। Mona ने क्या कहा? I'll help you, मैं तुम्हारी मदद करूँगी।", cards: [["don't worry", 'चिंता मत करो'], ['help', 'मदद']] }),
      sayIt("I'll help you.", P('mona-hug-puppy'), 'Mona'),
      build(P('mona-hug-puppy'), [['who', 'Mona', '#girl', 'Mona ने', ['Who helped the puppy?', 'Puppy की मदद किसने की?']], ['did', 'helped', '', 'मदद की', ['What did Mona do?', 'Mona ने क्या किया?']], ['helped', 'the puppy', '#dog', 'Puppy की', ['Who did Mona help?', 'Mona ने किसकी मदद की?']]]),
      listen('She carried the puppy home and gave it some water and bread.', [P('mona-carry-home'), ['water', P('puppy-water')], ['bread', P('puppy-bread')]], {
        hi: 'Carried मतलब उठाकर ले गई। Mona puppy को कहाँ ले गई? Home, घर। और उसे क्या दिया? Some water and bread, पानी और bread।',
        words: ['home', 'bread'], cards: [['carried', 'उठाकर ले गई'], ['gave', 'दिया']] }),
      tapQ(pick('puppy-carry', 'Where did Mona carry the puppy? Tap it!', [['home', '#house', 'home'], ['park', '#family-park', 'to the park'], ['shop', '#shop', 'to a shop']], 'home', 'Yes! Mona carried the puppy home.'),
        { hint: 'Listen! She carried the puppy home.', hi: 'Mona puppy को कहाँ ले गई? उस पर tap करो!', words: ['home'] }),
      askQ({ rid: 'puppy-bread', q: 'What did Mona give the puppy?', pic: P('puppy-bread'), keys: ['water', 'bread', 'food', 'ब्रेड'],
        hi: 'Mona ने puppy को क्या दिया?', hiKeys: ['पानी', 'रोटी', 'खाना', 'pani', 'paani', 'roti', 'khana'], answer: 'She gave it some water and bread.',
        enHint: 'Look at the picture! Something to drink, and something to eat.', hiHint: 'याद करो, Mona ने puppy को पानी और bread दी। अब English में बोलो!',
        recast: 'Right! In English we say water and bread. Can you say bread?', recastKeys: ['bread', 'water'], recastWord: 'Bread!', tellAnswer: 'She gave it water and bread. Can you say bread?',
        tapBackup: [['water and bread', P('puppy-bread')], ['a ball', '#ball-red']], words: ['bread'] }),
      build(P('puppy-bread'), [['who', 'She', '#girl', 'Mona ने', ['Who gave the food?', 'खाना किसने दिया?']], ['did', 'gave', '', 'दिया', ['What did she do?', 'उसने क्या किया?']], ['whom', 'it', '#dog', 'Puppy को', ['Who got the food?', 'खाना किसको मिला?']], ['what', 'some water and bread', '#bread', 'पानी और bread', ['What did she give?', 'उसने क्या दिया?']]], { answer: true }),
      sayIt('She gave it some water and bread.', P('puppy-bread')),
      tenseGame('puppy-2', ['picked', 'carried', 'gave']),
      wordGame('puppy-2', ['bread', '#bread'], ['home', '#house'], ['puppy', '#dog']),
      nextPart('#puppy-lost', 'The Lost Puppy 3'),
    ],
  },
  {
    id: 'hw-story-3', icon: '#poster-puppy', title: 'The Lost Puppy 3', learn: ['posters'],
    steps: [
      preview(P('mona-carry-home'), 'Let us hear more of The Lost Puppy.', 'पिछली बार Mona puppy को घर ले गई, और उसे पानी और bread दी।', 'आज सुनो, Mona की मम्मी ने क्या कहा।'),
      listen('After the puppy had eaten, Mona told her mom what happened.', [P('puppy-bread'), ['Mona told', P('mona-tell-mom')]], {
        hi: 'After मतलब के बाद। Puppy ने खाना खाया, उसके बाद Mona ने किसको सब बताया? Her mom, अपनी मम्मी को।',
        words: ['mom'], cards: [['after', 'के बाद'], ['told', 'बताया']] }),
      askQ({ rid: 'puppy-mom', q: 'Who did Mona tell?', pic: P('mona-tell-mom'), keys: ['mom', 'mother', 'mummy', 'mum', 'mama', 'mommy', 'मम्मी', 'मॉम'],
        hi: 'Mona ने किसको बताया?', hiKeys: ['माँ', 'मां', 'माता', 'maa'], answer: 'Mona told her mom.',
        enHint: 'Look at the picture! Who is with Mona?', hiHint: 'याद करो, Mona ने अपनी मम्मी को बताया। अब English में बोलो!',
        recast: 'Right! In English we say mom. Can you say mom?', recastKeys: ['mom', 'mother', 'mummy', 'mum', 'mama', 'mommy'], recastWord: 'Mom!',
        tellAnswer: 'She told her mom. Can you say mom?', tapBackup: [['her mom', '#woman'], ['a man', '#man']], words: ['mom'] }),
      build(P('mona-tell-mom'), [['who', 'Mona', '#girl', 'Mona ने', ['Who told Mom?', 'मम्मी को किसने बताया?']], ['did', 'told', '', 'बताया', ['What did Mona do?', 'Mona ने क्या किया?']], ['whom', 'her mom', '#woman', 'अपनी मम्मी को', ['Who did Mona tell?', 'Mona ने किसको बताया?']]], { answer: true }),
      sayIt('Mona told her mom.', P('mona-tell-mom')),
      listen('Her mom smiled and said, "Let\'s put up posters in the neighborhood', [P('mom-smile'), ["Let's", P('put-poster')]], {
        hi: "Neighborhood मतलब आस-पास के घर। मम्मी ने क्या कहा? Let's put up posters, चलो, posters लगाते हैं।",
        words: ['posters'], cards: [['smiled', 'मुस्कुराईं'], ['neighborhood', 'आस-पास के घर']] }),
      tapQ(pick('puppy-posters', 'What did Mom want to put up? Tap it!', [['posters', '#poster-puppy', 'posters'], ['balloon', '#balloon', 'a balloon'], ['door', '#door', 'a door']], 'posters', 'Yes! Mom wanted to put up posters.'),
        { hint: "Listen! Let's put up posters.", hi: 'मम्मी क्या लगाना चाहती थीं? उस पर tap करो!', words: ['posters'] }),
      listen('so we can find its owner."', [P('put-poster'), ['owner', '#man']], {
        first: false, hi: 'Owner मतलब मालिक। Posters क्यों? To find its owner, puppy का मालिक ढूँढने के लिए।', words: ['owner'], cards: [['find', 'ढूँढना'], ['owner', 'मालिक']] }),
      tapQ(yesNo('puppy-owner', "Did Mom want to find the puppy's owner?", 'Yes', 'Yes! The owner is the person the puppy lives with.', P('put-poster')),
        { hint: 'Think! Why did they put up posters?', hi: 'क्या मम्मी puppy के मालिक को ढूँढना चाहती थीं?', words: ['owner'] }),
      tenseGame('puppy-3', ['told', 'smiled', 'said']),
      wordGame('puppy-3', ['mom', '#woman'], ['poster', '#poster-puppy'], ['owner', '#man']),
      tell('middle', 'Your turn! Tell me the middle. How did Mona help the puppy?', P('mona-carry-home'), 'She gave it …',
        'Mona helped the puppy. She gave it some water and bread.', 'अब तुम बताओ! Mona ने puppy की मदद कैसे की? English में बोलो।'),
      nextPart('#puppy-lost', 'The Lost Puppy 4'),
    ],
  },
  {
    id: 'hw-story-4', icon: '#happy-ending', title: 'The Lost Puppy 4', learn: ['man'],
    steps: [
      preview(P('put-poster'), 'Let us hear the end of The Lost Puppy.', 'पिछली बार मम्मी ने posters लगाने के लिए कहा, ताकि puppy का मालिक मिल जाए।', 'आज सुनो, कहानी का अंत।'),
      listen('The next day, a man came to their house.', ['#door', ['a man', P('man-door')]], {
        tip: 'came', hi: 'The next day मतलब अगले दिन। अगले दिन उनके घर कौन आया? A man, एक आदमी।', words: ['man'], cards: [['next day', 'अगले दिन'], ['man', 'आदमी', 'a man']] }),
      askQ({ rid: 'puppy-man', q: 'Who came to the house?', pic: P('man-door'), keys: ['man', 'uncle', 'owner', 'मैन', 'अंकल'],
        hi: 'घर पर कौन आया?', hiKeys: ['आदमी', 'aadmi', 'admi'], answer: 'A man came to the house.',
        enHint: 'Look at the picture! Who is at the door?', hiHint: 'याद करो, एक आदमी उनके घर आया। अब English में बोलो!',
        recast: 'Right! In English we say man. Can you say man?', recastKeys: ['man'], recastWord: 'Man!', tellAnswer: 'A man came. Can you say man?',
        tapBackup: [['a man', '#man'], ['a clown', '#clown']], words: ['man'] }),
      build(P('man-door'), [['who', 'A man', '#man', 'एक आदमी', ['Who came to the house?', 'घर पर कौन आया?']], ['did', 'came', '', 'आया', ['What did the man do?', 'आदमी ने क्या किया?']], ['where', 'to the house', '#house', 'घर पर', ['Where did the man come?', 'आदमी कहाँ आया?']]], { answer: true }),
      sayIt('A man came to the house.', P('man-door')),
      listen(['He looked worried but happy.', '"That\'s my puppy, Max!" he said.'], [P('man-worried'), ["That's", P('man-point')]], {
        hi: 'Worried मतलब परेशान, but मतलब लेकिन। वो आदमी कौन था? Max का मालिक! उसने कहा, ये मेरा puppy है।', cards: [['worried', 'परेशान'], ['my', 'मेरा', 'my puppy']] }),
      askQ({ rid: 'puppy-max', q: "What was the puppy's name?", pic: P('man-point'), keys: ['max', 'macs', 'mac', 'maks', 'mex', 'मैक्स'],
        hi: 'Puppy का नाम क्या था?', answer: "The puppy's name was Max.",
        enHint: 'Listen! The man said, my puppy, Max!', hiHint: 'याद करो, आदमी ने कहा, ये मेरा puppy है, Max। अब English में बोलो!',
        recastWord: 'Max!', tellAnswer: 'His name was Max. Can you say Max?', tapBackup: [['Max', '#dog'], ['Knight', '#lamb']] }),
      listen('Max ran to him, wagging his tail.', P('max-run'), {
        tip: 'ran', hi: 'Tail मतलब पूँछ। Max कैसे दौड़ा? Wagging his tail, पूँछ हिलाते हुए।', words: ['wagging'], cards: [['wagging', 'हिलाते हुए'], ['tail', 'पूँछ']] }),
      tapQ(pick('puppy-wag', 'How did Max feel? Tap!', [['happy', '#dog-ball', 'happy'], ['sad', '#puppy-lost', 'sad']], 'happy', 'Yes! Max wagged his tail. He was happy.'),
        { hint: 'Think! Max wagged his tail. Was he happy, or sad?', hi: 'Max को कैसा लगा? Tap करो!', words: ['wagging'] }),
      listen('The man thanked Mona for her kindness.', P('man-thank'), {
        tip: 'thanked', hi: 'आदमी ने Mona को धन्यवाद क्यों कहा? For her kindness, उसकी भलाई के लिए।', words: ['kindness'], cards: [['thanked', 'धन्यवाद कहा'], ['kindness', 'भलाई']] }),
      tapQ(pick('puppy-thank', 'Who did the man thank? Tap!', [['mona', '#girl', 'Mona'], ['boy', '#boy', 'a boy'], ['clown', '#clown', 'a clown']], 'mona', 'Yes! The man thanked Mona for her kindness.'),
        { hint: 'Think! Who helped the puppy?', hi: 'आदमी ने किसको धन्यवाद कहा? Tap करो!', words: ['kindness'] }),
      listen('Mona was sad to say goodbye, but she was happy Max was home again.', [P('mona-wave-bye'), ['Max was home', P('max-home')]], {
        hi: 'Goodbye कहते हुए Mona दुखी थी, पर वो खुश भी थी। खुश क्यों? Again मतलब फिर से। Max फिर से अपने घर पहुँच गया।',
        words: ['home'], cards: [['sad', 'दुखी'], ['again', 'फिर से']] }),
      askQ({ rid: 'puppy-home', q: 'Where is Max now?', pic: P('max-home'), keys: ['home', 'house', 'होम', 'हाउस'],
        hi: 'Max अब कहाँ है?', hiKeys: ['घर', 'ghar'], answer: 'Max is home again.',
        enHint: 'Think! Max went back with the man. Where?', hiHint: 'याद करो, Max फिर से अपने घर पहुँच गया। अब English में बोलो!',
        recast: 'Right! In English we say home. Can you say home?', recastKeys: ['home', 'house'], recastWord: 'Home!', tellAnswer: 'Max is home again. Can you say home?',
        tapBackup: [['home', '#house'], ['tree', '#tree']], words: ['home'] }),
      build(P('max-home'), [['who', 'Max', '#dog', '', ['Who is home again?', 'फिर से घर पर कौन है?']], ['', 'is'], ['where', 'home again', '#house', 'फिर से घर पर', ['Where is Max now?', 'Max अब कहाँ है?']]], { answer: true }),
      tenseGame('puppy-4', ['came', 'ran', 'thanked']),
      tell('end', 'Your turn! Tell me the end. Who came for Max?', P('max-home'), 'A man …', 'A man came to the house. Max was home again.',
        'अब तुम बताओ! कहानी के अंत में Max के लिए कौन आया? English में बोलो।'),
      { type: 'story', bg: 'paper', tall: true, title: 'The Lost Puppy', say: 'Now you know the whole story! Let us read it.',
        parts: [
          { label: 'Beginning', pic: '#puppy-lost', lines: ['Mona saw a puppy under a tree.', 'The puppy was scared.'] },
          { label: 'Middle', pic: '#friend-helps', lines: ['Mona helped the puppy.', 'She gave it some water and bread.'] },
          { label: 'End', pic: '#happy-ending', lines: ['A man came to the house.', 'Max was home again.'] },
        ] },
    ],
  },
];
// ---------- Q5: her own story ----------
// The worksheet: "Write a short story using the given prompts: a lost puppy, a helpful friend, a happy ending",
// in three boxes, Beginning, Middle and End. So SHE makes it: six times she chooses what happens (a pick page:
// no answer is wrong) and builds that sentence herself. The next pages follow her choices (by, see chosen() in
// engine.js), and the finished story is kept in My book under the unit's `story` name. On another day she puts
// the same story in order, writes three of its sentences with the capital letter and the full stop, and tells
// it (the choices come back with the kept story). Every story here works the same way: new prompts, new choices.
const by = (key, of) => ({ by: key, of });
// One page (or one line) for each choice of a pick page: each('where', WHERE, (id, choice) => page).
const each = (key, choices, make) => by(key, Object.fromEntries(Object.entries(choices).map(([id, c]) => [id, make(id, c)])));
const mapBy = (v, f) => (v?.by ? by(v.by, Object.fromEntries(Object.entries(v.of).map(([id, x]) => [id, mapBy(x, f)]))) : f(v));
const lineOf = (page) => mapBy(page, (st) => st.text);
const duo = (a, b) => [E('one', a, 30, 46, 36, { p: 1 }), E('two', b, 72, 54, 32, { p: 1 })];
const PLACES = ['Beginning', 'Middle', 'End'];
const strip = (now) => PLACES.map((t, k) => S(`part${k}`, 'card', 18 + 32 * k, 8, 29, 11, { text: t, fs: 6.2, p: 1, color: k === now ? '#ffd23f' : '#e6ecf8' }));
// choices: id: ['#picture', the words of the sentence, their Hindi, what is under the picture when shorter]
const choose = (key, part, qw, say, sayHi, choices, more = {}) => ({
  type: 'pick', key, label: `she chooses: ${key}`, bg: 'paper', say, sayHi, qw: QW[qw], ...more,
  scene: [...strip(part), ...Object.entries(choices).flatMap(([id, [pic, words, , short = words]], k) => [E(id, pic, 20 + 30 * k, 46, 27), S(`n-${id}`, 'card', 20 + 30 * k, 83, 29, 14, { text: short, fs: Math.min(7, 62 / short.length), for: id })])],
  lines: Object.fromEntries(Object.entries(choices).map(([id, [, words]]) => [id, `${cap(words)}!`])),
});
const mine = (pic, parts) => build(pic, parts, { mine: true });
// Her sentence from word tiles: the capital letter and the full stop are her work. said: Mithu says the sentence
// first (she writes what she hears); without it she makes the sentence up from what she has just chosen.
const tiles = (text, pic, decoy, said = true) => ({
  type: 'sentence', skill: 'sentence', rid: `tiles-${slug(text)}`, label: `write: ${text}`, want: text, text, bg: 'paper', scene: Array.isArray(pic) ? pic : [E('pic', pic, 50, 48, 40, { p: 1 })],
  say: 'Now make your sentence!', ...(said && { model: true, show: 'Now make your sentence! 🔊' }),
  answer: text.replace(/\.$/, ' .').split(' '), extra: [decoy], hint: 'A capital letter first, and a full stop at the end!',
});
// The three prompts of a story, as on the worksheet, each in its place. (No say: she knows them already, from promptGame.)
const prompts = (say, hi, list) => ({
  type: 'teach', bg: 'paper',
  scene: list.flatMap(([words, pic], k) => [
    E(`p${k}`, pic, 18 + 32 * k, 26, 25, { p: 1, hide: !!say }), S(`w${k}`, 'card', 18 + 32 * k, 59, 28, 22, { text: words, fold: true, fs: 7, p: 1, hide: !!say }),
    S(`part${k}`, 'card', 18 + 32 * k, 85, 26, 12, { text: PLACES[k], fs: 5.8, p: 1, hide: true, color: '#ffd23f' })]),
  beats: [...(say ? [{ say, cards: list.flatMap(([words], k) => [[words, `p${k}`], [words, `w${k}`]]), wait: 400 }] : []),
    { say: hi, show: 'Beginning, middle, end', cards: PLACES.map((t, k) => [t.toLowerCase(), `part${k}`]), wait: 400 }],
});
// The prompts as a game: she reads the words that stand on her worksheet, each with its picture.
const promptGame = (id, say, sayHi, list) => {
  const game = wordGame(`prompts-${id}`, ...list);
  return { ...game, say, show: 'Match them! 🔊', sayHi, fs: 8, pairs: game.pairs.map(([pic, words]) => [pic, { ...words, fold: true }]) };
};
const youMake = (pic, en, hi) => ({ type: 'teach', bg: 'paper', scene: [E('pic', pic, 50, 46, 44, { p: 1 })], beats: [{ say: en, wait: 400 }, { say: hi, show: en, wait: 300 }] });
const storyPage = (id, title, say, parts) => ({ type: 'story', bg: 'paper', tall: true, title, say, keep: id, parts });

// ---- 1: a lost puppy, a helpful friend, a happy ending (the worksheet's own prompts)
const PUPPY_PROMPTS = [['a lost puppy', '#puppy-lost'], ['a helpful friend', '#friend-helps'], ['a happy ending', '#happy-ending']];
const WHERE = { park: ['#family-park', 'in the park', 'park में'], shop: ['#shop', 'near a shop', 'दुकान के पास'], rain: ['#rain', 'in the rain', 'बारिश में'] };
const WHERE_PIC = { park: '#puppy-lost', shop: ['#shop', '#dog'], rain: ['#rain', '#dog'] };
// (Better drawings for these are on sheet 35 of PICTURE_PROMPTS.md: puppy-sad, puppy-hungry, bird-wet, bird-cold.)
const FELT = { hungry: ['#bowl-empty', 'hungry', 'भूखा'], sad: ['#kid-sad', 'sad', 'दुखी'], dirty: ['#dog-muddy', 'dirty', 'गंदा'] };
const FRIEND = {
  boy: ['#boy', 'a helpful boy', 'मदद करने वाला लड़का', 'a boy'], girl: ['#girl', 'a helpful girl', 'मदद करने वाली लड़की', 'a girl'],
  grandma: ['#grandma', 'a helpful grandma', 'मदद करने वाली दादी', 'a grandma'],
};
// in the questions: 'the girl', 'लड़की ने'
const WHAT_DID = (en, hi) => [`What did ${en} do?`, `${hi} क्या किया?`];
const NAME = (id) => (id === 'grandma' ? 'Grandma' : `the ${id}`);
const PUPPY_DID = WHAT_DID('the puppy', 'Puppy ने');
const BIRD_DID = WHAT_DID('the bird', 'चिड़िया ने');
const HE = { boy: ['He', 'लड़के ने'], girl: ['She', 'लड़की ने'], grandma: ['She', 'दादी ने'] };
const GAVE = { milk: ['#milk', 'some milk', 'दूध'], bread: ['#bread', 'some bread', 'ब्रेड'], bath: ['#bathtub', 'a bath', 'नहलाया'] };
const GAVE_ASK = { // who gave it, who got it
  milk: [['Who gave the milk?', 'दूध किसने दिया?'], ['Who got the milk?', 'दूध किसको मिला?']], bread: [['Who gave the bread?', 'ब्रेड किसने दी?'], ['Who got the bread?', 'ब्रेड किसको मिली?']],
  bath: [['Who gave the bath?', 'किसने नहलाया?'], ['Who got the bath?', 'किसको नहलाया?']],
};
const FOUND_ASK = { // who found it, what it found
  mother: [['Who found its mother?', 'अपनी मम्मी किसको मिली?'], ['Who did the puppy find?', 'Puppy को कौन मिला?']], owner: [['Who found its owner?', 'अपना मालिक किसको मिला?'], ['Who did the puppy find?', 'Puppy को कौन मिला?']],
  home: [['Who found its home?', 'अपना घर किसको मिला?'], ['What did the puppy find?', 'Puppy को क्या मिला?']],
};
const FOUND = { mother: ['#dog', 'its mother', 'अपनी मम्मी'], owner: ['#man', 'its owner', 'अपना मालिक'], home: ['#house', 'its home', 'अपना घर'] };
const FOUND_PIC = { mother: [E('one', '#dog', 34, 44, 40, { p: 1 }), E('two', '#dog', 72, 60, 24, { p: 1, flip: 1 })], owner: '#man-dog', home: '#house-dog' };
const JOY = { ball: ['#dog-ball', 'it played with a ball', '', 'played'], cake: ['#cake', 'it ate some cake', '', 'ate cake'], bed: ['#bed', 'it slept in a soft bed', '', 'slept'] };
const JOY_PIC = { ball: '#dog-ball', cake: ['#dog', '#cake'], bed: ['#dog', '#bed'] };
const page = (pic) => (Array.isArray(pic) && typeof pic[0] === 'string' ? duo(...pic) : pic);
const PUPPY = [
  each('where', WHERE, (id, [pic, words, hi]) => mine(page(WHERE_PIC[id]), [['', 'One day,'], ['who', 'a puppy', '#dog', 'एक puppy', ['Who was lost?', 'कौन खो गया था?']], ['', 'was lost'], ['where', words, pic, hi, ['Where was the puppy lost?', 'Puppy कहाँ खो गया था?']]])),
  each('felt', FELT, (id, [pic, words, hi]) => mine(pic === '#dog-muddy' ? pic : duo('#dog', pic), [['who', 'The puppy', '#dog', '', [`Who was ${words}?`, `कौन ${hi} था?`]], ['', 'was'], ['how', words, pic, hi, ['How was the puppy?', 'Puppy कैसा था?']]])),
  each('friend', FRIEND, (id, [pic, words, hi]) => mine(duo(pic, '#dog'), [['who', cap(words), pic, hi, ['Who saw the puppy?', 'Puppy को किसने देखा?']], ['did', 'saw', '', 'देखा', WHAT_DID(NAME(id), HE[id][1])],
    ['whom', 'the puppy', '#dog', 'puppy को', [`Who did ${NAME(id)} see?`, `${HE[id][1]} किसको देखा?`]]])),
  each('gave', GAVE, (g, [pic, words, hi]) => each('friend', FRIEND, (f, [who]) => mine(duo(who, pic), [['who', HE[f][0], who, HE[f][1], GAVE_ASK[g][0]], ['did', 'gave', '', 'दिया', WHAT_DID(HE[f][0].toLowerCase(), 'उसने')],
    ['whom', 'it', '#dog', 'puppy को', GAVE_ASK[g][1]], ['what', words, pic, hi, [`What did ${HE[f][0].toLowerCase()} give?`, 'उसने क्या दिया?']]]))),
  each('found', FOUND, (id, [pic, words, hi]) => mine(FOUND_PIC[id], [['who', 'The puppy', '#dog', 'puppy को', FOUND_ASK[id][0]], ['did', 'found', '', 'मिला', PUPPY_DID], [id === 'home' ? 'what' : 'whom', words, pic, hi, FOUND_ASK[id][1]]])),
  by('joy', {
    ball: mine('#dog-ball', [['who', 'The happy puppy', '#dog', 'खुश puppy', ['Who played with a ball?', 'गेंद से कौन खेला?']], ['did', 'played', '', 'खेला', PUPPY_DID], ['with', 'with a ball', '#ball-red', 'गेंद से', ['What did the puppy play with?', 'Puppy किससे खेला?']]]),
    cake: mine(duo('#dog', '#cake'), [['who', 'The happy puppy', '#dog', 'खुश puppy', ['Who ate some cake?', 'केक किसने खाया?']], ['did', 'ate', '', 'खाया', PUPPY_DID], ['what', 'some cake', '#cake', 'केक', ['What did the puppy eat?', 'Puppy ने क्या खाया?']]]),
    bed: mine(duo('#dog', '#bed'), [['who', 'The happy puppy', '#dog', 'खुश puppy', ['Who slept in a soft bed?', 'नरम बिस्तर में कौन सोया?']], ['did', 'slept', '', 'सोया', PUPPY_DID], ['where', 'in a soft bed', '#bed', 'नरम बिस्तर में', ['Where did the puppy sleep?', 'Puppy कहाँ सोया?']]]),
  }),
];
const PUPPY_PARTS = [
  { label: 'Beginning', pic: each('where', WHERE, (id) => WHERE_PIC[id]), lines: PUPPY.slice(0, 2).map(lineOf) },
  { label: 'Middle', pic: each('friend', FRIEND, (id, [pic]) => [pic, '#dog']), lines: PUPPY.slice(2, 4).map(lineOf) },
  { label: 'End', pic: each('joy', JOY, (id) => JOY_PIC[id]), lines: PUPPY.slice(4).map(lineOf) },
];
const sayMine = (sentence, key, choices, pic) => mapBy(sentence, (st) => sayIt(st.text, pic || st.scene[0].e));

// ---- 2: new prompts, the same way
const PERCH = { tree: ['#tree', 'in a tree', 'पेड़ पर'], car: ['#car', 'on a car', 'कार पर'], house: ['#house', 'on a house', 'घर पर'] };
const BIRD_WAS = { wet: ['#rain', 'wet', 'भीगी हुई'], cold: ['#snowman', 'cold', 'ठंड लगी'], hungry: ['#bowl-empty', 'hungry', 'भूखी'] };
const KIND = {
  elephant: ['#elephant', 'a kind elephant', 'दयालु हाथी', 'an elephant'], rabbit: ['#rabbit', 'a kind rabbit', 'दयालु खरगोश', 'a rabbit'], girl: ['#girl', 'a kind girl', 'दयालु लड़की', 'a girl'],
};
const BIRD_GOT = { umbrella: ['#umbrella', 'an umbrella', 'छाता'], nuts: ['#peanut', 'some nuts', 'मूँगफली'], tea: ['#tea', 'some hot tea', 'गरम चाय'] };
const GOT_ASK = { // who gave it, who got it
  umbrella: [['Who gave the umbrella?', 'छाता किसने दिया?'], ['Who got the umbrella?', 'छाता किसको मिला?']], nuts: [['Who gave the nuts?', 'मूँगफली किसने दी?'], ['Who got the nuts?', 'मूँगफली किसको मिली?']],
  tea: [['Who gave the tea?', 'चाय किसने दी?'], ['Who got the tea?', 'चाय किसको मिली?']],
};
const KIND_HI = { elephant: 'हाथी ने', rabbit: 'खरगोश ने', girl: 'लड़की ने' };
const SKY = { sun: ['#sun', 'the sun', 'सूरज'], rainbow: ['#rainbow', 'a rainbow', 'इंद्रधनुष'], moon: ['#night', 'the moon', 'चाँद'] };
const BIRD_JOY = { sang: ['#bush-notes', 'it sang a song', '', 'sang'], flew: ['#nest', 'it flew home', '', 'flew home'], thanked: ['#namaste', 'it said thank you', '', 'thank you'] };
const BIRD = [
  each('perch', PERCH, (id, [pic, words, hi]) => mine(duo(pic, '#bird'), [['', 'One rainy day,'], ['who', 'a little bird', '#bird', 'छोटी चिड़िया', [`Who sat ${words}?`, `${hi} कौन बैठा?`]], ['did', 'sat', '', 'बैठी', BIRD_DID],
    ['where', words, pic, hi, ['Where did the bird sit?', 'चिड़िया कहाँ बैठी?']]])),
  each('was', BIRD_WAS, (id, [pic, words]) => tiles(`The bird was ${words}.`, duo('#bird', pic), 'the', false)),
  each('kind', KIND, (id, [pic, words, hi]) => mine(duo(pic, '#bird'), [['who', cap(words), pic, hi, ['Who saw the bird?', 'चिड़िया को किसने देखा?']], ['did', 'saw', '', 'देखा', WHAT_DID(`the ${id}`, KIND_HI[id])],
    ['whom', 'the bird', '#bird', 'चिड़िया को', [`Who did the ${id} see?`, `${KIND_HI[id]} किसको देखा?`]]])),
  each('got', BIRD_GOT, (g, [pic, words, hi]) => each('kind', KIND, (f, [who, , , short]) => mine(duo(who, pic), [['who', `The ${short.split(' ')[1]}`, who, '', GOT_ASK[g][0]], ['did', 'gave', '', 'दिया', WHAT_DID(`the ${f}`, KIND_HI[f])],
    ['whom', 'it', '#bird', 'चिड़िया को', GOT_ASK[g][1]], ['what', words, pic, hi, [`What did the ${f} give?`, `${KIND_HI[f]} क्या दिया?`]]]))),
  each('sky', SKY, (id, [pic, words]) => tiles(`Then ${words} came out.`, pic, 'then', false)),
  by('joy', {
    sang: mine(duo('#bird', '#bush-notes'), [['who', 'The happy bird', '#bird', 'खुश चिड़िया', ['Who sang a song?', 'गाना किसने गाया?']], ['did', 'sang', '', 'गाया', BIRD_DID], ['what', 'a song', '#bush-notes', 'गाना', ['What did the bird sing?', 'चिड़िया ने क्या गाया?']]]),
    flew: mine(duo('#bird', '#nest'), [['who', 'The happy bird', '#bird', 'खुश चिड़िया', ['Who flew home?', 'उड़कर घर कौन गया?']], ['did', 'flew', '', 'उड़ी', BIRD_DID], ['where', 'home', '#nest', 'घर', ['Where did the bird fly?', 'चिड़िया उड़कर कहाँ गई?']]]),
    thanked: mine(duo('#bird', '#namaste'), [['who', 'The happy bird', '#bird', 'खुश चिड़िया', ['Who said thank you?', 'धन्यवाद किसने कहा?']], ['did', 'said', '', 'कहा', BIRD_DID], ['what', 'thank you', '#namaste', 'धन्यवाद', ['What did the bird say?', 'चिड़िया ने क्या कहा?']]]),
  }),
];
const BIRD_PARTS = [
  { label: 'Beginning', pic: each('perch', PERCH, (id, [pic]) => [pic, '#bird']), lines: BIRD.slice(0, 2).map(lineOf) },
  { label: 'Middle', pic: each('kind', KIND, (id, [pic]) => [pic, '#bird']), lines: BIRD.slice(2, 4).map(lineOf) },
  { label: 'End', pic: each('sky', SKY, (id, [pic]) => ['#bird', pic]), lines: BIRD.slice(4).map(lineOf) },
];
const BIRD_WORDS = ['bird', 'little', 'rainy', 'rain', 'day', 'sat', 'tree', 'car', 'house', 'wet', 'cold', 'hungry', 'kind', 'friend', 'elephant', 'rabbit', 'girl', 'saw', 'gave',
  'umbrella', 'nuts', 'nut', 'tea', 'sun', 'rainbow', 'moon', 'happy', 'sang', 'song', 'flew', 'fly', 'home', 'thank', 'helped', 'help'];

// ---- Two sentences about one thing, for the treasure stop: she chooses the thing.
const THING = {
  ball: ['#ball-red', 'my ball', 'red'], bag: ['#schoolbag', 'my bag', 'blue'], cat: ['#cat', 'my cat', 'soft'],
};
// story: its name in My book; needs: this one opens them (app.js unitOpen), so The Lost Puppy never waits for them.
const ownUnits = [
  {
    id: 'hw-my-story', icon: '#puppy-lost', title: 'My own story', story: 'puppy', needs: null,
    steps: [
      youMake('#girl-write', 'Today you will make a story. Your own story!', 'आज कहानी मैं नहीं सुनाऊँगा। आज कहानी तुम बनाओगी!'),
      promptGame('puppy', 'Your story has a lost puppy, a helpful friend, and a happy ending. Match them!', 'कहानी में एक खोया हुआ puppy है, एक मदद करने वाला दोस्त है, और अंत में सब खुश हैं। जोड़ी बनाओ!', PUPPY_PROMPTS),
      prompts(null, 'पहले beginning, यानी शुरुआत। फिर middle, यानी बीच। और आख़िर में end, यानी अंत।', PUPPY_PROMPTS),
      choose('where', 0, 'where', 'Where was the puppy lost?', 'Puppy कहाँ खो गया था? जो तुम्हें अच्छा लगे, वही चुनो!', WHERE, { alsoHi: true }),
      PUPPY[0],
      choose('felt', 0, 'how', 'How was the puppy?', 'Puppy कैसा था? तुम चुनो!', FELT),
      PUPPY[1],
      mapBy(PUPPY[1], (st) => sayIt(st.text, '#dog')),
      choose('friend', 1, 'who', 'Now the middle. Who helped the puppy?', 'Puppy की मदद किसने की? तुम चुनो!', FRIEND, { show: 'Who helped the puppy?' }),
      PUPPY[2],
      each('friend', FRIEND, (id) => choose('gave', 1, 'what', `What did ${HE[id][0].toLowerCase()} give the puppy?`, 'उसने puppy को क्या दिया? तुम चुनो!', GAVE)),
      PUPPY[3],
      mapBy(PUPPY[3], (st) => sayIt(st.text, st.scene[1].e)),
      choose('found', 2, 'what', 'Now the end. What did the puppy find?', 'आख़िर में puppy को क्या मिला? तुम चुनो!', FOUND, { show: 'What did the puppy find?' }),
      PUPPY[4],
      choose('joy', 2, 'what', 'What did the happy puppy do?', 'खुश puppy ने क्या किया? तुम चुनो!', JOY),
      PUPPY[5],
      mapBy(PUPPY[5], (st) => sayIt(st.text, '#happy-ending')),
      storyPage('puppy', 'My story: A Lost Puppy', 'You made this story! Let us read it.', PUPPY_PARTS),
    ],
  },
  {
    id: 'hw-my-story-2', icon: '#notebook', title: 'Write and tell my story', story: 'puppy', needs: 'hw-my-story',
    steps: [
      { type: 'story', bg: 'paper', tall: true, title: 'My story: A Lost Puppy', say: 'Here is the story you made. Let us read it again!', parts: PUPPY_PARTS },
      { type: 'match', skill: 'words', rid: 'my-story-places', alone: false, label: 'beginning, middle, end of her story', w: 44, fs: 9.5, say: 'Which picture is the beginning, the middle, and the end?',
        sayHi: 'कौन सा चित्र शुरुआत का है, कौन सा बीच का, और कौन सा अंत का?',
        pairs: [
          [each('where', WHERE, (id) => ({ text: [].concat(WHERE_PIC[id]).join(' '), fs: id === 'park' ? 18 : 15 })), { text: 'Beginning<span class="hi-line">शुरुआत</span>', say: 'The beginning!' }],
          [each('friend', FRIEND, (id, [pic]) => ({ text: `${pic} #dog`, fs: 15 })), { text: 'Middle<span class="hi-line">बीच</span>', say: 'The middle!' }],
          [each('joy', JOY, (id) => ({ text: [].concat(JOY_PIC[id]).join(' '), fs: id === 'ball' ? 18 : 15 })), { text: 'End<span class="hi-line">अंत</span>', say: 'The end!' }],
        ] },
      youMake('#notebook', 'Now make your sentences, word by word.', 'याद रखो, पहला letter capital, और आख़िर में full stop।'),
      mapBy(PUPPY[1], (st) => tiles(st.text, st.scene, 'the')),
      mapBy(PUPPY[2], (st) => tiles(st.text, st.scene, 'a')),
      mapBy(PUPPY[4], (st) => tiles(st.text, st.scene, 'the')),
      tell('my puppy story', 'Now tell me your whole story!', '#puppy-lost', 'One day, a puppy …', [PUPPY[0], PUPPY[3], PUPPY[5]].map(lineOf),
        'अब अपनी पूरी कहानी सुनाओ! English में बोलो।'),
    ],
  },
  {
    id: 'hw-my-story-3', icon: '#bird', title: 'My second story', story: 'bird', needs: 'hw-my-story',
    steps: [
      prompts('A new story! It has a little bird, a rainy day, and a kind friend.', 'पहले beginning में चिड़िया, फिर middle में दोस्त, और end में खुशी।',
        [['a little bird', '#bird'], ['a rainy day', '#rain'], ['a kind friend', '#friend-helps']]),
      choose('perch', 0, 'where', 'Where did the little bird sit?', 'छोटी चिड़िया कहाँ बैठी? तुम चुनो!', PERCH),
      BIRD[0],
      choose('was', 0, 'how', 'How was the bird?', 'चिड़िया कैसी थी? तुम चुनो!', BIRD_WAS),
      BIRD[1],
      choose('kind', 1, 'who', 'Now the middle. Who saw the bird?', 'चिड़िया को किसने देखा? तुम चुनो!', KIND, { show: 'Who saw the bird?' }),
      BIRD[2],
      each('kind', KIND, (id, [, , , short]) => choose('got', 1, 'what', `What did the ${short.split(' ')[1]} give the bird?`, 'उसने चिड़िया को क्या दिया? तुम चुनो!', BIRD_GOT)),
      BIRD[3],
      choose('sky', 2, 'what', 'The rain stopped. What came out in the sky?', 'बारिश रुक गई। आसमान में क्या निकला? तुम चुनो!', SKY),
      BIRD[4],
      choose('joy', 2, 'what', 'What did the happy bird do?', 'खुश चिड़िया ने क्या किया? तुम चुनो!', BIRD_JOY),
      BIRD[5],
      storyPage('bird', 'My story: A Little Bird', 'You made a new story! Let us read it.', BIRD_PARTS),
      tell('my bird story', 'Now you tell me the story!', duo('#bird', '#rain'), 'One rainy day, a little bird …', [BIRD[0], BIRD[3], BIRD[5]].map(lineOf),
        'अब ये कहानी तुम सुनाओ! English में बोलो।', BIRD_WORDS),
    ],
  },
  {
    id: 'hw-two-lines', icon: '#pencil', title: 'My own sentences', needs: 'hw-my-story',
    steps: [
      { type: 'pick', key: 'thing', label: 'she chooses: thing', bg: 'paper', say: 'Choose one. Then make two sentences about it!', sayHi: 'एक चीज़ चुनो। फिर उसके बारे में दो sentences बनाओ!',
        scene: Object.entries(THING).flatMap(([id, [pic, words]], k) => [E(id, pic, 20 + 30 * k, 43, 30), S(`n-${id}`, 'card', 20 + 30 * k, 82, 28, 14, { text: words, fs: 7, for: id })]),
        lines: Object.fromEntries(Object.entries(THING).map(([id, [, words]]) => [id, `${cap(words)}!`])) },
      each('thing', THING, (id, [pic, words]) => tiles(`This is ${words}.`, pic, 'this', false)),
      each('thing', THING, (id, [pic, , like]) => tiles(`It is ${like}.`, pic, 'it', false)),
      each('thing', THING, (id, [pic, words]) => ({ ...tell(`about ${words}`, `Now tell me one more thing about ${words.replace('my', 'your')}!`, pic, `I like ${words} …`, `I like ${words}. It is nice.`,
        'उसके बारे में एक बात और बताओ! English में बोलो।'), keys: undefined })),
      { type: 'story', bg: 'paper', tall: true, title: 'My sentences', say: 'You made these sentences! Let us read them.', keep: 'sentences', mission: 'Mission! Write your two sentences in your notebook.',
        parts: [{ label: '', pic: each('thing', THING, (id, [pic]) => pic), lines: [each('thing', THING, (id, [, words]) => `This is ${words}.`), each('thing', THING, (id, [, , like]) => `It is ${like}.`)] }] },
    ],
  },
];
const storyUnits = [...miaUnits, ...ownUnits, ...puppyUnits];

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
    ...storyUnits,
];

export default {
  id: 'english-homework',
  title: 'Homework',
  log: true, // keep each session for the parent report (what she said, her stories)
  skills: { silent: 'Quiet (silent) letters', describe: 'Describing words', opposite: 'Opposites', speak: 'Speaking', listen: 'Listening to a story',
    words: 'Words', sentence: 'Making sentences', tense: 'Past tense', story: 'Telling a story' },
  units: [talkUnit, ...(ART_READY ? worksheet : [])],
  warmUp,
};
