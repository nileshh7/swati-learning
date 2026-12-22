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

// ---------- Q4: Mia's story ----------
// Every story is told one picture at a time, never all at once: a page shows one picture and Mithu
// tells what happens in it (Again tells it again, Next turns the page). The question about that
// picture comes straight after its page, and a wrong first answer hears that page again as the hint.
const page = (pic, ...lines) => ({
  type: 'teach', bg: 'paper', scene: [E('pic', pic, 50, 46, 44, { p: 1 })], beats: lines.map((say) => ({ say })),
});
const ask = (q, pic, keys, answer, hint) => ({
  type: 'speak', kind: 'answer', skill: 'speak', rid: `mia-${keys[0]}`, label: q, want: answer, keys, answer, hint,
  say: q, bg: 'paper', scene: [E('pic', pic, 50, 45, 40, { p: 1 })],
});
// One picture of the story: its page, then the question about it.
const storyPage = (pic, line, q, keys, answer) => [page(pic, line), ask(q, pic, keys, answer, line)];

// ---------- Q5: telling a story ----------
// Mithu first tells the whole story picture by picture (pages), then she tells it back one picture at a
// time in her own words. Her part counts when it is about the story (one of PUPPY_WORDS); otherwise she
// hears that page again and tries once more, and the second try always counts.
const PUPPY_WORDS = ['puppy', 'dog', 'doggy', 'pup', 'lost', 'cry', 'cried', 'crying', 'sad', 'park', 'tree', 'alone',
  'home', 'house', 'mia', 'girl', 'friend', 'help', 'helped', 'found', 'find', 'happy', 'hug', 'hugged', 'family',
  'tail', 'collar', 'took', 'mother', 'mummy'];
const tell = (part, say, pic, hint) => ({
  type: 'speak', kind: 'tell', skill: 'story', rid: `story-${part}`, label: `story: ${part}`, part, keys: PUPPY_WORDS, hint,
  say, bg: 'paper', scene: [E('pic', pic, 50, 45, 42, { p: 1 })],
});
const PUPPY = {
  begin: 'The beginning. One day, a little puppy got lost in the park. He sat under a big tree and cried.',
  middle: 'The middle. A kind girl called Mia saw the puppy. She patted him and read his collar. It said where he lived!',
  end: 'The end. Mia took the puppy back to his home. He wagged his tail and licked her face. Everyone was happy!',
};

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
      id: 'hw-mia', icon: '#castle', title: "Mia's story",
      steps: [
        page('#castle', 'Listen to the story of Mia and her grandmother.', 'Mia and her grandmother lived in a huge castle.'),
        ask('Where did Mia and her grandmother live?', '#castle', ['castle', 'palace'], 'They lived in a huge castle.', 'Mia and her grandmother lived in a huge castle.'),
        ...storyPage('#girl-lamb', 'Mia had a little lamb called Knight. He had a beautiful white fleece.',
          "What was the name of Mia's little lamb?", ['knight', 'night', 'nite'], "The lamb's name was Knight."),
        ...storyPage('#grandma-songs', 'Every day, Grandma taught Mia hymns and songs, and Mia played the guitar.',
          'What did Grandma teach Mia every day?', ['song', 'songs', 'hymn', 'hymns', 'sing', 'singing', 'music', 'guitar'], 'Grandma taught Mia hymns and songs.'),
        ...storyPage('#gift-note', "On Grandma's birthday, Mia wrote her a beautiful note, wrapped a gift, and tucked the note on the gift.",
          "What did Mia do for Grandma's birthday?", ['note', 'gift', 'card', 'present', 'letter', 'wrote', 'wrapped'], 'Mia wrote Grandma a note and gave her a gift.'),
        ...storyPage('#spaghetti', 'Then they had spaghetti and garlic bread for lunch, in the garden.',
          'What did Mia and Grandma have for lunch?', ['spaghetti', 'pasta', 'noodles', 'garlic bread', 'bread'], 'They had spaghetti and garlic bread.'),
      ],
    },
    {
      id: 'hw-story', icon: '#puppy-lost', title: 'Tell a story',
      steps: [
        // Mithu tells the story, one picture per page ...
        page('#puppy-lost', 'Listen to my story about a lost puppy. A story has a beginning, a middle and an end.', PUPPY.begin),
        page('#friend-helps', PUPPY.middle),
        page('#happy-ending', PUPPY.end),
        // ... then she tells it back, one picture at a time.
        tell('beginning', 'Now it is your turn! Tell me the story in your own words. What happens at the beginning?', '#puppy-lost', PUPPY.begin),
        tell('middle', 'What happens in the middle? Who helps the puppy?', '#friend-helps', PUPPY.middle),
        tell('end', 'How does the story end?', '#happy-ending', PUPPY.end),
        {
          type: 'story', title: 'The lost puppy', say: 'Here is your story! Papa and Mummy can read it too.',
          parts: [{ key: 'beginning', label: 'Beginning:', pic: '#puppy-lost' }, { key: 'middle', label: 'Middle:', pic: '#friend-helps' }, { key: 'end', label: 'End:', pic: '#happy-ending' }],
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
