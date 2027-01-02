// Say it with Mithu: her first own sentences, in small steps (PLAN_small_steps.html, 31 Dec 2026).
// Swati reads a sentence and says a short one after Mithu, but asked for her whole story she said only the words on the page
// ("One day, a puppy"). Her recordings show that 3 to 5 words are comfortable. So here: a picture, a tap on one of two
// answers, then she says that sentence herself. Mithu gives its beginning (speak kind 'frame', app/engine.js), and
// afterwards he says it a little longer (longer): that one she only hears. Nothing she says, or does not say, costs a star:
// after a wrong or a quiet try they say it together. Three pictures, about 2 minutes, never more.
//   say-1   3 words (The cat sleeps.)            Mithu says the sentence first
//   say-2   4 words with "is"                    Mithu says the sentence first
//   say-3   4 or 5 words                         he says only the end (An apple!), she makes the sentence: when she is ready
//   say-4   5 words with "has a" ("a" gets lost when she speaks): the same
// Harder, but step by step (the parent, 1 Jan 2027): say-3 and say-4 look at how she did (helpFor). Not ready yet: Mithu says the
// whole sentence first, as in say-1 and say-2. The next step (a sentence with no beginning from Mithu) goes by the same rule.
const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });
// How much Mithu helps now: 'less' when she said 4 of 5 sentences by herself (right on the first try) on the last two days she
// played this, else 'more'. runs: the kept sessions of this lesson (the report), the oldest first. Of a day the newest game counts
// (after two stops on one day: the harder one), and only its first time: the second time she has just heard it. A page where the microphone did not work says nothing about her
// (no mistake, and nothing heard).
export function helpFor(runs = []) {
  const days = new Map();
  for (const r of runs.filter((x) => !x.quit)) {
    const day = new Date(r.date).toDateString();
    const own = r.log.filter((e) => e.skill === 'speak' && !(e.ok && e.first == null));
    if (!days.has(day)) days.set(day, { games: new Set(), said: [] });
    const now = days.get(day);
    if (own.length && !now.games.has(r.unit)) { now.games.add(r.unit); now.said = own; }
  }
  const said = [...days.values()].map((d) => d.said).filter((list) => list.length).slice(-2);
  const all = said.flat();
  return said.length === 2 && all.length >= 5 && all.filter((e) => e.ok).length >= 0.8 * all.length ? 'less' : 'more';
}
const slug = (t) => t.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');

// q, hi: the question; ways: [[words, picture], [the other words, picture]], the right one first; text: her sentence;
// begin: what Mithu says of it; end: what he says after the tap when she needs less help (else the whole sentence);
// longer: the same, a little longer.
const page = (n, { scene, q, hi, ways, text, begin, end, longer }) => {
  const ask = (say) => ({
    type: 'choose', ladder: true, skill: 'answer', rid: `sy-${slug(text)}`, label: `chooses: ${q} ${ways[0][0]}`, bg: 'paper', scene, say: q, sayHi: hi,
    options: ways.map(([w]) => w), pics: Object.fromEntries(ways), answer: ways[0][0], hint: text, after: { say },
  });
  return [end ? { by: 'help', of: { more: ask(text), less: ask(end) } } : ask(text), {
    type: 'speak', kind: 'frame', skill: 'speak', rid: `sy-say-${slug(text)}`, label: `finishes: ${text}`, bg: 'paper', scene, text, begin, longer, part: [n, 3],
    say: 'Now you say it!', sayHi: 'अब तुम बोलो! पूरा वाक्य बोलो।',
  }];
};
const pic = (name) => [E('pic', name, 50, 48, 62, { p: 1 })];

const units = [
  {
    id: 'say-1', icon: '#mithu-talk', title: 'Say it with Mithu',
    steps: [
      {
        type: 'teach', bg: 'paper', scene: [E('pic', '#mithu-talk', 50, 38, 46, { p: 1 }), S('c', 'card', 50, 85, 64, 18, { p: 1, text: 'The cat …', fs: 9, color: '#fff0a3' })],
        beats: [{ say: 'चलो, picture के बारे में बोलते हैं! मैं शुरू करूँगा, तुम पूरा करना।', show: 'I begin. You finish!', pulse: 'c', wait: 300 }],
      },
      ...page(1, {
        scene: [E('bed', '#bed', 50, 56, 74, { p: 1 }), E('pic', '#cat-sleep', 52, 47, 34, { p: 1 })], q: 'What does the cat do?', hi: 'बिल्ली क्या करती है?',
        ways: [['sleeps', '#cat-sleep'], ['runs', '#cat-run']], text: 'The cat sleeps.', begin: 'The cat …', longer: 'Yes! The cat sleeps on the bed.',
      }),
      ...page(2, {
        scene: pic('#runner'), q: 'What does the boy do?', hi: 'लड़का क्या करता है?',
        ways: [['runs', '#runner'], ['sleeps', '#sleeping']], text: 'The boy runs.', begin: 'The boy …', longer: 'Yes! The boy runs fast.',
      }),
      ...page(3, {
        scene: pic('#girl-read'), q: 'What does the girl do?', hi: 'लड़की क्या करती है?',
        ways: [['reads', '#girl-read'], ['eats', '#girl-apple']], text: 'The girl reads.', begin: 'The girl …', longer: 'Yes! The girl reads a book.',
      }),
    ],
  },
  {
    id: 'say-2', icon: '#dog-muddy', title: 'Say it with Mithu 2', needs: 'say-1',
    steps: [
      ...page(1, {
        scene: pic('#dog-muddy'), q: 'How is the puppy?', hi: 'Puppy कैसा है?',
        ways: [['dirty', '#dog-muddy'], ['clean', '#dog']], text: 'The puppy is dirty.', begin: 'The puppy is …', longer: 'Yes! The little puppy is dirty.',
      }),
      ...page(2, {
        scene: pic('#kid-sad'), q: 'How is the boy?', hi: 'लड़का कैसा है?',
        ways: [['sad', '#kid-sad'], ['happy', '#kid-happy']], text: 'The boy is sad.', begin: 'The boy is …', longer: 'Yes! The little boy is sad.',
      }),
      ...page(3, {
        scene: pic('#sun'), q: 'How is the sun?', hi: 'सूरज कैसा है?',
        ways: [['hot', '#hot'], ['cold', '#icecream']], text: 'The sun is hot.', begin: 'The sun is …', longer: 'Yes! The yellow sun is hot.',
      }),
    ],
  },
  {
    id: 'say-3', icon: '#girl-apple', title: 'Say it with Mithu 3', needs: 'say-2', draw: (runs) => ({ help: helpFor(runs) }),
    steps: [
      ...page(1, {
        scene: pic('#girl-apple'), q: 'What does the girl eat?', hi: 'लड़की क्या खाती है?',
        ways: [['an apple', '#apple'], ['a banana', '#banana']], text: 'The girl eats an apple.', begin: 'The girl eats …', end: 'An apple!', longer: 'Yes! The girl eats a red apple.',
      }),
      ...page(2, {
        scene: pic('#boy-kick'), q: 'What does the boy kick?', hi: 'लड़का किसे kick करता है?',
        ways: [['the ball', '#football'], ['the box', '#box']], text: 'The boy kicks the ball.', begin: 'The boy kicks …', end: 'The ball!', longer: 'Yes! The boy runs and kicks the ball.',
      }),
      ...page(3, {
        scene: pic('#girl-guitar'), q: 'What does she play?', hi: 'वो क्या बजाती है?',
        ways: [['the guitar', '#girl-guitar'], ['the drum', '#drum']], text: 'She plays the guitar.', begin: 'She plays …', end: 'The guitar!', longer: 'Yes! She sits and plays the guitar.',
      }),
    ],
  },
  {
    id: 'say-4', icon: '#man-dog', title: 'Say it with Mithu 4', needs: 'say-3', draw: (runs) => ({ help: helpFor(runs) }),
    steps: [
      ...page(1, {
        scene: pic('#man-dog'), q: 'What does the man have?', hi: 'आदमी के पास क्या है?',
        ways: [['a dog', '#dog'], ['a cat', '#cat']], text: 'The man has a dog.', begin: 'The man has …', end: 'A dog!', longer: 'Yes! The man has a little dog.',
      }),
      ...page(2, {
        scene: pic('#girl-gift'), q: 'What does the girl have?', hi: 'लड़की के पास क्या है?',
        ways: [['a gift', '#gift'], ['a kite', '#kite']], text: 'The girl has a gift.', begin: 'The girl has …', end: 'A gift!', longer: 'Yes! The girl has a big gift.',
      }),
      ...page(3, {
        scene: pic('#dog-ball'), q: 'What does the dog have?', hi: 'कुत्ते के पास क्या है?',
        ways: [['a ball', '#ball-red'], ['a hat', '#cap']], text: 'The dog has a ball.', begin: 'The dog has …', end: 'A ball!', longer: 'Yes! The dog has a big ball.',
      }),
    ],
  },
];

export default {
  id: 'english-say-it',
  title: 'Say it with Mithu',
  log: true, // keep each session for the parent report
  skills: { speak: 'Says a sentence that Mithu begins', answer: 'Answers about a picture' },
  units,
};
