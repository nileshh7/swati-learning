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
// A story is told in small pieces, never all at once. Mithu tells one part (a page), sentence by
// sentence, and the picture changes with almost every piece of a sentence. The question about that part
// comes straight after its page; a wrong first answer hears that part again as the hint.
//   line(text, ...pics): one sentence; pics are '#name' (from the start) or [words, '#name'] (shown when
//   Mithu reaches those words). A plain string keeps the picture already showing.
const line = (say, ...pics) => ({ say, pics });
const page = (...beats) => {
  const bs = beats.map((b) => (typeof b === 'string' ? { say: b } : b));
  const first = bs.find((b) => b.pics)?.pics[0];
  return { type: 'teach', bg: 'paper', scene: [E('pic', Array.isArray(first) ? first[1] : first, 50, 46, 46, { p: 1 })], beats: bs };
};
const ask = (q, pic, keys, answer, hint) => ({
  type: 'speak', kind: 'answer', skill: 'speak', rid: `mia-${keys[0]}`, label: q, want: answer, keys, answer, hint,
  say: q, bg: 'paper', scene: [E('pic', pic, 50, 45, 40, { p: 1 })],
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

// Q4: "Mia's Little Lamb" from her English book (Ride to Read 1B, chapter 7), word for word.
const MIA = {
  castle: line('Mia and her grandmother lived in a huge castle.', P('mia-grandma'), ['a huge castle', '#castle']),
  knight: line('They had a little lamb and they called him Knight.', '#lamb', ['called him Knight', P('mia-lamb')]),
  songs: line('Every day, Grandma taught Mia hymns and songs.', P('grandma-teach')),
  note: line('Mia wrote her a beautiful note, wrapped her a gift and tucked the note on the gift.',
    P('mia-write-note'), ['wrapped her a gift', P('mia-wrap-gift')], ['tucked the note', '#gift-note']),
  sore: line('"My knuckles and my thumb are sore from knitting. Let us have lunch."', P('grandma-sore-hand'), ['Let us have lunch', P('lay-table')]),
  lunch: line('They sat together in the garden having spaghetti and garlic bread for lunch while Knight sat next to them feeding on the crumbs that fell on the grass.',
    P('garden-lunch'), ['spaghetti', '#spaghetti'], ['garlic bread', '#garlic-bread'], ['while Knight', P('lamb-crumbs')]),
  guinea: line('Just then, a tiny guinea pig came running out of the raspberry bush.', P('guinea-pig-run')),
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
  type: 'speak', kind: 'tell', skill: 'story', rid: `story-${part}`, label: `story: ${part}`, part, keys: PUPPY_WORDS, hint,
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
      id: 'hw-mia', icon: '#castle', title: "Mia's Little Lamb",
      steps: [
        page(line('This story is from your English book. It is called Mia\'s Little Lamb.', '#book-open'), MIA.castle),
        ask('Where did Mia and her grandmother live?', '#castle', ['castle', 'palace'], 'They lived in a huge castle.', MIA.castle.say),

        page(MIA.knight, line('Knight had a beautiful white fleece.', P('lamb-fleece'))),
        ask("What was the name of Mia's little lamb?", P('mia-lamb'), ['knight', 'night', 'nite'], "The lamb's name was Knight.", MIA.knight.say),

        page(MIA.songs, line('Mia played the guitar.', P('mia-guitar')),
          line("They sat together in the garden singing songs to the rhythm of Mia's guitar, while grandma knitted.", P('garden-sing'), ['while grandma knitted', P('grandma-knit')])),
        ask('What did Grandma teach Mia every day?', P('grandma-teach'), ['song', 'songs', 'hymn', 'hymns', 'sing', 'singing', 'music', 'guitar'], 'Grandma taught Mia hymns and songs.', MIA.songs.say),

        page(line("It was Grandma's birthday.", P('grandma-birthday')), MIA.note),
        ask("What did Mia do for Grandma's birthday?", P('mia-give-gift'), ['note', 'gift', 'card', 'present', 'letter', 'wrote', 'wrapped'], 'Mia wrote Grandma a note and gave her a gift.', MIA.note.say),

        page(line('After spending hours in the garden, Grandma said, "I am tired now."', P('grandma-knit'), ['I am tired', P('grandma-tired')]), MIA.sore),
        ask('Why did Grandma stop knitting?', P('grandma-sore-hand'), ['tired', 'sore', 'knuckles', 'knuckle', 'thumb', 'hurt', 'hurting', 'pain', 'paining', 'lunch'],
          'Grandma was tired. Her knuckles and her thumb were sore.', MIA.sore.say),

        page(line('Mia stopped playing the guitar.', P('guitar-down')), line('Mia helped grandma lay the lunch table.', P('lay-table')), MIA.lunch),
        ask('What did Mia and Grandma have for lunch?', '#spaghetti', ['spaghetti', 'pasta', 'noodles', 'garlic bread', 'bread'], 'They had spaghetti and garlic bread.', MIA.lunch.say),

        page(line('She said, "Shh, listen, Grandma, what\'s that sound?"', P('mia-shh')), line('They heard a tiny whistle.', P('whistle-bush')),
          MIA.guinea, line('Knight was startled.', P('lamb-startled')), line('Mia and Grandma laughed.', P('mia-grandma-laugh'))),
        ask('What came running out of the raspberry bush?', P('guinea-pig'), ['guinea pig', 'guinea', 'pig'], 'A tiny guinea pig came running out of the bush.', MIA.guinea.say),
      ],
    },
    {
      id: 'hw-story', icon: '#puppy-lost', title: 'Tell a story',
      steps: [
        // Part by part: Mithu tells a part, then she tells that part back.
        page(line('Listen to my story. It is called The Lost Puppy. A story has a beginning, a middle and an end.', '#puppy-lost'),
          line('The beginning. One sunny morning, Mona was walking to the park when she heard a soft whimpering sound.', P('mona-walk'), ['she heard', P('mona-hear')]),
          line('She followed the sound and saw a small brown puppy sitting under a tree.', P('mona-follow'), ['saw a small brown puppy', P('puppy-tree')]),
          line('The puppy looked scared and hungry.', P('puppy-scared'))),
        tell('beginning', 'Now you tell me! What happened at the beginning?', P('puppy-tree'), 'Mona heard a soft sound. She found a small brown puppy under a tree. It was scared and hungry.'),

        page(line('The middle. Mona gently picked it up and saw that it had no collar.', P('mona-pick-up'), ['no collar', P('no-collar')]),
          line('"Don\'t worry, little one. I\'ll help you," she said.', P('mona-hug-puppy')),
          line('She carried the puppy home and gave it some water and bread.', P('mona-carry-home'), ['some water', P('puppy-water')], ['bread', P('puppy-bread')]),
          line('After the puppy had eaten, Mona told her mom what happened.', P('puppy-bread'), ['Mona told', P('mona-tell-mom')]),
          line('Her mom smiled and said, "Let\'s put up posters in the neighborhood so we can find its owner."', P('mom-smile'), ['put up posters', P('put-poster')])),
        tell('middle', 'Your turn! What happened in the middle? How did Mona help the puppy?', P('mona-carry-home'), 'Mona took the puppy home. She gave it water and bread. Mom said, let us put up posters.'),

        page(line('The end. The next day, a man came to their house.', P('man-door')),
          line('He looked worried but happy.', P('man-worried'), ['but happy', P('man-happy')]),
          line('"That\'s my puppy, Max!" he said.', P('man-point')),
          line('Max ran to him, wagging his tail.', P('max-run')),
          line('The man thanked Mona for her kindness.', P('man-thank')),
          line('Mona was sad to say goodbye, but she was happy Max was home again.', P('mona-wave-bye'), ['she was happy', P('max-home')])),
        tell('end', 'Your turn! How did the story end?', P('max-home'), 'A man came. It was his puppy, Max! Max went home again.'),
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
  skills: { silent: 'Quiet (silent) letters', describe: 'Describing words', opposite: 'Opposites', speak: 'Speaking', story: 'Telling a story' },
  units: [talkUnit, ...(ART_READY ? worksheet : [])],
};
