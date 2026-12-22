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
  'mia-grandma': 'castle', 'mia-lamb': 'girl-lamb', 'lamb-fleece': 'lamb', 'grandma-teach': 'grandma-songs', 'mia-guitar': 'grandma-songs',
  'garden-sing': 'grandma-songs', 'grandma-knit': 'grandma-songs', 'grandma-birthday': 'cake', 'mia-write-note': 'girl-write',
  'mia-wrap-gift': 'gift', 'mia-give-gift': 'gift-note', 'grandma-tired': 'sleeping', 'grandma-sore-hand': 'fist', 'guitar-down': 'grandma-songs',
  'lay-table': 'plate', 'garden-lunch': 'spaghetti', 'lamb-crumbs': 'lamb', 'mia-shh': 'library', 'whistle-bush': 'leaf',
  'guinea-pig-run': 'mouse', 'guinea-pig': 'mouse', 'lamb-startled': 'lamb', 'mia-grandma-laugh': 'kid-happy',
  'mona-walk': 'girl', 'mona-hear': 'girl', 'mona-follow': 'girl', 'puppy-tree': 'puppy-lost', 'puppy-scared': 'puppy-lost',
  'mona-pick-up': 'friend-helps', 'no-collar': 'dog', 'mona-hug-puppy': 'friend-helps', 'mona-carry-home': 'house',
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

// Q5: the worksheet gives only "a lost puppy, a helpful friend, a happy ending". Mithu tells "The Lost
// Puppy" (Mona and Max, found by the parent online; a Teacher Monalisa Instructional Materials sheet),
// word for word, part by part, and after each part she tells that part back in her own words.
// Her part counts when it is about the story (one of PUPPY_WORDS); otherwise she hears the part again
// and tries once more, and the second try always counts.
const PUPPY_WORDS = ['puppy', 'dog', 'doggy', 'pup', 'max', 'lost', 'mona', 'girl', 'friend', 'park', 'tree', 'sound',
  'whimper', 'whimpering', 'cry', 'cried', 'crying', 'scared', 'afraid', 'hungry', 'sad', 'picked', 'pick', 'collar',
  'worry', 'help', 'helped', 'home', 'house', 'carried', 'carry', 'took', 'water', 'bread', 'food', 'ate', 'eat', 'eaten',
  'mom', 'mother', 'mummy', 'mama', 'poster', 'posters', 'owner', 'man', 'uncle', 'tail', 'wag', 'wagging', 'ran',
  'thank', 'thanked', 'kind', 'kindness', 'goodbye', 'bye', 'happy', 'found', 'find'];
const tell = (part, say, pic, hint) => ({
  type: 'speak', kind: 'tell', skill: 'story', rid: `story-${part}`, label: `story: ${part}`, part, keys: PUPPY_WORDS, hint, storyHint: true,
  say, bg: 'paper', scene: [E('pic', pic, 50, 45, 42, { p: 1 })],
});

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
    {
      id: 'hw-mia', icon: '#castle', title: "Mia's Little Lamb 1",
      steps: [
        page(line('This story is from your English book. It is called Mia\'s Little Lamb.', '#book-open'),
          line(MIA.castle, P('mia-grandma'), ['a huge castle', '#castle'])),
        ask('Where did Mia and her grandmother live?', '#castle', ['castle', 'palace'], 'They lived in a huge castle.', MIA.castle),

        page(line(MIA.knight, '#lamb', ['called him Knight', P('mia-lamb')])),
        ask("What was the name of Mia's little lamb?", P('mia-lamb'), ['knight', 'night', 'nite'], "The lamb's name was Knight.", MIA.knight),

        page(line('Knight had a beautiful white fleece.', P('lamb-fleece')), line('Fleece is the soft wool on a lamb.', '#lamb')),
        pick('mia-fleece', 'Who had a beautiful white fleece? Tap him!', [['lamb', '#lamb', 'lamb'], ['dog', '#dog', 'dog'], ['cat', '#cat', 'cat']], 'lamb',
          'Yes! Knight the lamb had a white fleece.'),

        page(line(MIA.songs, P('grandma-teach'))),
        ask('What did Grandma teach Mia every day?', P('grandma-teach'), ['song', 'songs', 'hymn', 'hymns', 'sing', 'singing', 'music', 'guitar'], 'Grandma taught Mia hymns and songs.', MIA.songs),

        page(line('Mia played the guitar.', P('mia-guitar'))),
        yesNo('mia-guitar', 'Did Mia play the drum?', 'No', 'No! Mia played the guitar.', P('mia-guitar')),

        page(line("They sat together in the garden singing songs to the rhythm of Mia's guitar,", P('garden-sing')),
          line('while grandma knitted.', P('grandma-knit'))),
        yesNo('mia-knit', 'Did Grandma knit while they sang?', 'Yes', 'Yes! Grandma knitted while they sang.', P('grandma-knit')),

        page(line("It was Grandma's birthday.", P('grandma-birthday'))),
        yesNo('mia-birthday', "Was it Mia's birthday?", 'No', "No! It was Grandma's birthday.", P('grandma-birthday')),

        page(line('Mia wrote her a beautiful note,', P('mia-write-note')),
          line('wrapped her a gift and tucked the note on the gift.', P('mia-wrap-gift'), ['tucked the note', '#gift-note'])),
        ask("What did Mia do for Grandma's birthday?", P('mia-give-gift'), ['note', 'gift', 'card', 'present', 'letter', 'wrote', 'wrapped'], 'Mia wrote Grandma a note and gave her a gift.', MIA.note),
        { type: 'teach', auto: true, bg: 'paper', scene: [E('pic', '#lamb', 50, 46, 40, { p: 1 })], beats: [{ say: "What happens next? Play Mia's Little Lamb 2 to find out!" }] },
      ],
    },
    {
      id: 'hw-mia-2', icon: '#lamb', title: "Mia's Little Lamb 2",
      steps: [
        page(line("Let us hear more of Mia's Little Lamb.", '#book-open'),
          line('After spending hours in the garden, Grandma said, "I am tired now."', P('grandma-knit'), ['I am tired', P('grandma-tired')])),
        yesNo('mia-tired', 'Was Grandma tired?', 'Yes', 'Yes! Grandma was tired.', P('grandma-tired')),

        page(line('"My knuckles and my thumb are sore from knitting."', P('grandma-sore-hand')),
          line('Knuckles are the bumps where your fingers bend.', '#fist'),
          line('"Let us have lunch."', P('lay-table'))),
        ask('Why did Grandma stop knitting?', P('grandma-sore-hand'), ['tired', 'sore', 'knuckles', 'knuckle', 'thumb', 'hurt', 'hurting', 'pain', 'paining', 'lunch'],
          'Grandma was tired. Her knuckles and her thumb were sore.', MIA.sore),

        page(line('Mia stopped playing the guitar.', P('guitar-down')), line('Mia helped grandma lay the lunch table.', P('lay-table'))),
        yesNo('mia-help', 'Did Mia help Grandma?', 'Yes', 'Yes! Mia helped Grandma lay the lunch table.', P('lay-table')),

        // The book's longest sentence, in two pieces with a question in between.
        page(line(MIA.lunch, P('garden-lunch'), ['spaghetti', '#spaghetti'], ['garlic bread', '#garlic-bread'])),
        ask('What did Mia and Grandma have for lunch?', '#spaghetti', ['spaghetti', 'pasta', 'noodles', 'garlic bread', 'bread'], 'They had spaghetti and garlic bread.', MIA.lunch),
        page(line('while Knight sat next to them feeding on the crumbs that fell on the grass.', P('lamb-crumbs'))),
        pick('mia-crumbs', 'Who ate the crumbs on the grass? Tap him!', [['lamb', '#lamb', 'Knight'], ['dog', '#dog', 'dog'], ['cat', '#cat', 'cat']], 'lamb',
          'Yes! Knight the lamb ate the crumbs.'),

        page(line('She said, "Shh, listen, Grandma, what\'s that sound?"', P('mia-shh')), line('They heard a tiny whistle.', P('whistle-bush'))),
        yesNo('mia-whistle', 'Did they hear a big drum?', 'No', 'No! They heard a tiny whistle.', P('whistle-bush')),

        page(line(MIA.guinea, P('guinea-pig-run'))),
        ask('What came running out of the raspberry bush?', P('guinea-pig'), ['guinea pig', 'guinea', 'pig'], 'A tiny guinea pig came running out of the bush.', MIA.guinea),

        page(line('Knight was startled.', P('lamb-startled')), line('Startled means he got a sudden fright.', P('lamb-startled')),
          line('Mia and Grandma laughed.', P('mia-grandma-laugh'))),
        pick('mia-laugh', 'How did Mia and Grandma feel? Tap!', [['happy', '#kid-happy', 'happy'], ['sad', '#kid-sad', 'sad']], 'happy', 'Yes! They laughed. They were happy.'),
        { type: 'mission', emoji: '#book-open', say: "Mission! Tell Papa or Mummy the story of Mia's Little Lamb." },
      ],
    },
    {
      id: 'hw-story', icon: '#puppy-lost', title: 'Tell a story',
      steps: [
        // Mithu tells the story one small piece at a time, with a quick question after almost every
        // piece; after each part (beginning, middle, end) she tells that part back.
        page(line('Listen to my story. It is called The Lost Puppy.', '#puppy-lost'), line('A story has a beginning, a middle and an end.', '#puppy-lost')),
        {
          type: 'choose', skill: 'listen', rid: 'story-parts', label: 'how many parts a story has', want: '3', bg: 'paper',
          say: 'How many parts does a story have?', scene: [E('pic', '#puppy-lost', 50, 45, 40, { p: 1 })],
          options: ['2', '3', '4'], answer: '3', after: { say: 'Yes! A beginning, a middle and an end.' },
        },

        page(line('Part one: the beginning.', P('mona-walk')),
          line('One sunny morning, Mona was walking to the park', P('mona-walk')),
          line('when she heard a soft whimpering sound.', P('mona-hear'))),
        pick('puppy-park', 'Where was Mona going? Tap it!', [['park', '#family-park', 'park'], ['shop', '#shop', 'shop'], ['home', '#house', 'home']], 'park',
          'Yes! Mona was walking to the park.'),

        page(line('She followed the sound and saw a small brown puppy sitting under a tree.', P('mona-follow'), ['saw a small brown puppy', P('puppy-tree')])),
        pick('puppy-tree', 'Where was the puppy sitting? Tap it!', [['tree', '#tree', 'tree'], ['car', '#car', 'car'], ['bed', '#bed', 'bed']], 'tree',
          'Yes! The puppy was sitting under a tree.'),

        page(line('The puppy looked scared and hungry.', P('puppy-scared'))),
        pick('puppy-scared', 'How did the puppy look? Tap it!', [['scared', '#puppy-lost', 'scared'], ['happy', '#dog-ball', 'happy']], 'scared',
          'Yes! The puppy looked scared and hungry.'),
        tell('beginning', 'Your turn! Tell me the beginning. What did Mona find?', P('puppy-tree'), 'Mona heard a soft sound. She found a small brown puppy under a tree. It was scared and hungry.'),

        page(line('Part two: the middle.', P('mona-pick-up')),
          line('Mona gently picked it up and saw that it had no collar.', P('mona-pick-up'), ['no collar', P('no-collar')]),
          line("A collar is a band around a dog's neck.", '#dog')),
        yesNo('puppy-collar', 'Did the puppy have a collar?', 'No', 'No! The puppy had no collar.', P('no-collar')),

        page(line('"Don\'t worry, little one. I\'ll help you," she said.', P('mona-hug-puppy'))),
        page(line('She carried the puppy home and gave it some water and bread.', P('mona-carry-home'), ['some water', P('puppy-water')], ['bread', P('puppy-bread')])),
        pick('puppy-bread', 'What did Mona give the puppy to eat? Tap it!', [['bread', '#bread', 'bread'], ['cake', '#cake', 'cake'], ['candy', '#candy', 'sweets']], 'bread',
          'Yes! Mona gave the puppy water and bread.'),

        page(line('After the puppy had eaten, Mona told her mom what happened.', P('puppy-bread'), ['Mona told', P('mona-tell-mom')])),
        pick('puppy-mom', 'Who did Mona tell? Tap!', [['mom', '#woman', 'Mom'], ['man', '#man', 'a man'], ['boy', '#boy', 'a boy']], 'mom', 'Yes! Mona told her mom.'),

        page(line('Her mom smiled and said,', P('mom-smile')),
          line('"Let\'s put up posters in the neighborhood so we can find its owner."', P('put-poster'))),
        yesNo('puppy-owner', "Did Mom want to find the puppy's owner?", 'Yes', 'Yes! The owner is the person the puppy lives with.', P('put-poster')),
        tell('middle', 'Your turn! Tell me the middle. How did Mona help the puppy?', P('mona-carry-home'), 'Mona took the puppy home. She gave it water and bread. Mom said, let us put up posters.'),

        page(line('Part three: the end.', P('man-door')), line('The next day, a man came to their house.', P('man-door'))),
        pick('puppy-man', 'Who came to the house? Tap!', [['man', '#man', 'a man'], ['boy', '#boy', 'a boy'], ['clown', '#clown', 'a clown']], 'man',
          'Yes! A man came to the house.'),

        page(line('He looked worried but happy.', P('man-worried'), ['but happy', P('man-happy')]), line('"That\'s my puppy, Max!" he said.', P('man-point'))),
        ask("What was the puppy's name?", P('man-point'), ['max', 'macs', 'mac', 'maks', 'mex'], "The puppy's name was Max.", '"That\'s my puppy, Max!" he said.', 'puppy-max'),

        page(line('Max ran to him, wagging his tail.', P('max-run'))),
        pick('puppy-wag', 'How did Max feel? Tap!', [['happy', '#dog-ball', 'happy'], ['sad', '#puppy-lost', 'sad']], 'happy', 'Yes! Max wagged his tail. He was happy.'),

        page(line('The man thanked Mona for her kindness.', P('man-thank'))),
        page(line('Mona was sad to say goodbye,', P('mona-wave-bye')), line('but she was happy Max was home again.', P('max-home'))),
        pick('puppy-home', 'Where is Max now? Tap it!', [['home', '#house', 'home'], ['tree', '#tree', 'tree'], ['park', '#family-park', 'park']], 'home',
          'Yes! Max is home again.'),
        tell('end', 'Your turn! Tell me the end. Who came for Max?', P('max-home'), 'A man came. It was his puppy, Max! Max went home again.'),
        {
          type: 'story', title: 'The lost puppy', say: 'Here is your story! Papa and Mummy can read it too.',
          parts: [{ key: 'beginning', label: 'Beginning:', pic: P('puppy-tree') }, { key: 'middle', label: 'Middle:', pic: P('mona-carry-home') }, { key: 'end', label: 'End:', pic: P('max-home') }],
        },
        { type: 'mission', emoji: '📝', say: 'Mission! Write the first sentence of your story in your notebook.' },
      ],
    },
];

export default {
  id: 'english-homework',
  title: 'Homework',
  log: true, // keep each session for the parent report (what she said, her stories)
  skills: { silent: 'Quiet (silent) letters', describe: 'Describing words', opposite: 'Opposites', speak: 'Speaking', listen: 'Listening to a story', story: 'Telling a story' },
  units: [talkUnit, ...(ART_READY ? worksheet : [])],
};
