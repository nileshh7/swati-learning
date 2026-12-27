// English — Sentence Detective: a level check for sentence building (not from the book).
// Every question has a level; the parent report shows which levels she can already do.

const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });
// One to three emoji side by side as the picture.
const pic = (...emoji) => emoji.map((e, k) => E(`p${k}`, e, 50 + (k - (emoji.length - 1) / 2) * 30, 50, emoji.length > 2 ? 26 : 34, { p: 1 }));
// One drawing that shows the whole action of the sentence.
const act = (e) => [E('p0', e, 50, 50, 44, { p: 1 })];
// Four cards, two and two: in one row their words ran into each other on a phone.
const card = (id, text, k, sub) => S(id, 'card', k % 2 ? 74 : 26, k < 2 ? 26 : 74, 44, 43, { text, sub, fs: 20 });

export const LEVELS = {
  1: 'Put 3–4 words in order',
  2: 'Pick the sentence that matches a picture (reading)',
  3: 'Spot the capital letter and full stop',
  4: 'Longer sentences, ending with a full stop',
  5: 'Picture sentence: choose the right words',
  6: 'Story order: what happens first, next, last',
  7: 'Story sentences with First / Then / After that / Finally',
};

export default {
  id: 'english-sentence-check',
  title: 'Sentence Detective',
  levels: LEVELS,
  units: [
    {
      id: 'check-1', icon: '🕵️', title: 'Sentence Detective',
      adaptive: { maxFails: 2, stopAfter: 2 },
      steps: [
        {
          type: 'teach', bg: 'mission',
          scene: [E('det', '🕵️', 50, 48, 38, { p: 1 })],
          beats: [
            { say: "Hi detective! Let's build sentences. Tap the words in the right order.", pulse: 'det' },
            { say: 'Tap a word again to take it back. Press Read to hear your sentence. Then press Check!' },
          ],
        },

        // Level 1 — short word order
        { type: 'sentence', level: 1, say: 'Put the words in the right order.', scene: [E('p0', '#cat-run', 50, 50, 44, { p: 1 })], answer: ['The', 'cat', 'runs'] },
        { type: 'sentence', level: 1, say: 'Make a sentence!', scene: pic('😋', '🥭'), answer: ['I', 'like', 'mangoes'] },
        { type: 'sentence', level: 1, say: 'Make a sentence about the dog.', scene: pic('🐕'), answer: ['The', 'dog', 'is', 'big'] },

        // Level 2 — reading: which sentence matches the picture
        {
          type: 'choose', level: 2, say: 'Which sentence tells about the picture? Read and tap.', scene: act('#dog-ball'),
          options: ['The dog is sleeping.', 'The dog is playing with a ball.', 'The cat is eating.'], answer: 'The dog is playing with a ball.',
        },
        {
          type: 'choose', level: 2, say: 'Which sentence matches this picture?', scene: act('#girl-read'),
          options: ['The boy is reading.', 'The girl is singing.', 'The girl is reading a book.'], answer: 'The girl is reading a book.',
        },

        // Level 3 — capital letter and full stop
        {
          type: 'choose', level: 3, say: 'Only one sentence is written correctly. Which one?', scene: pic('☀️'),
          options: ['the sun is hot.', 'The sun is hot.', 'The sun is hot'], answer: 'The sun is hot.',
          hint: 'A sentence starts with a capital letter and ends with a full stop.',
        },
        {
          type: 'choose', level: 3, say: 'Which one is written correctly?', scene: [E('p0', '🗣️', 50, 50, 40, { p: 1 })],
          options: ['my name is Riya.', 'My name is Riya', 'My name is Riya.'], answer: 'My name is Riya.',
          hint: 'Capital letter at the start, full stop at the end!',
        },

        // Level 4 — longer sentences with a full stop tile
        { type: 'sentence', level: 4, say: 'Make a sentence. Do not forget the full stop!', scene: act('#girl-read'), answer: ['The', 'girl', 'is', 'reading', 'a', 'book', '.'] },
        { type: 'sentence', level: 4, say: 'Make a sentence about the park.', scene: act('#family-park'), answer: ['We', 'went', 'to', 'the', 'park', '.'] },
        { type: 'sentence', level: 4, say: 'Make a sentence about the sun.', scene: pic('☀️', '🥵'), answer: ['The', 'sun', 'is', 'very', 'hot', '.'] },

        // Level 5 — picture sentence with extra words that do not belong
        {
          type: 'sentence', level: 5, say: 'Look at the picture. Some words do not belong. Make the right sentence.', scene: act('#girl-apple'),
          answer: ['The', 'girl', 'is', 'eating', 'an', 'apple', '.'], extra: ['boy', 'sleeping'],
        },
        {
          type: 'sentence', level: 5, say: 'Make a sentence about the picture.', scene: act('#boy-kick'),
          answer: ['The', 'boy', 'is', 'kicking', 'a', 'ball', '.'], extra: ['girl', 'eating'],
        },
        {
          type: 'sentence', level: 5, say: 'One more! What is the cat doing?', scene: [E('p0', '#cat-sleep', 50, 52, 44, { p: 1, anim: 'sleep' })],
          answer: ['The', 'cat', 'is', 'sleeping', '.'], extra: ['dog', 'running'],
        },

        // Level 6 — story order
        {
          type: 'order', level: 6, bg: 'paper', say: 'Tap the pictures in order. What happens first in the morning?',
          scene: [card('bus', '🚌', 0, 'go to school'), card('wake', '😴', 1, 'wake up'), card('eat', '🥣', 2, 'breakfast'), card('brush', '🪥', 3, 'brush teeth')],
          order: ['wake', 'brush', 'eat', 'bus'], hint: 'First you wake up!',
        },
        {
          type: 'order', level: 6, bg: 'paper', say: 'How does a plant grow? Tap from first to last.',
          scene: [card('big', '🌿', 0, 'plant'), card('flower', '🌻', 1, 'flower'), card('seed', '🌰', 2, 'seed'), card('sprout', '🌱', 3, 'sprout')],
          order: ['seed', 'sprout', 'big', 'flower'], hint: 'It starts with a seed!',
        },

        // Level 7 — the flat tyre story from her worksheet, one sentence per picture
        {
          type: 'sentence', level: 7, say: 'Story time! Picture 1. Make the first sentence of the story.', scene: act('#woman-drive'),
          answer: ['First', 'she', 'drove', 'the', 'car', '.'], extra: ['Then', 'Finally'],
        },
        {
          type: 'sentence', level: 7, say: 'Picture 2. A nail went into the tyre! What happened next?', scene: pic('📌', '🛞'),
          answer: ['Then', 'the', 'tyre', 'went', 'flat', '.'], extra: ['First', 'Finally'],
        },
        {
          type: 'sentence', level: 7, say: 'Picture 3. Look at what she has. What did she do after that?', scene: pic('👩', '🧰'),
          answer: ['After', 'that', 'she', 'took', 'out', 'her', 'tools', '.'], extra: ['First', 'Finally'],
        },
        {
          type: 'sentence', level: 7, say: 'Picture 4. The end of the story!', scene: act('#woman-fix'),
          answer: ['Finally', 'she', 'fixed', 'the', 'tyre', '.'], extra: ['First', 'Then'],
        },
        { type: 'mission', emoji: '🗣️', say: 'Mission! Tell Mumma the flat tyre story in your own words. First, then, after that, finally!' },
      ],
    },
  ],
};
