// Checks the story parts of the homework (how a part is made: docs/making-stories.md).
//   node tools/story_check.mjs          (node tools/story_check.mjs pages: also each story page with its seconds)
// It prints what is wrong, then a table with one row for each part:
//   listen   seconds of listening on the longest story page (a child who plays the parts in order for the
//            first time: a thing explained once is counted once). LIMIT is the most a page may take.
//   turns    how many times it is her turn (tap, speak, build, match) for the story pages of the part
//   hindi    the share of Hindi in what Mithu says in the whole part, when she is right each time
//   minutes  about how long the part takes
// Checked: the pages say the book's words, all of them, in order; a page is followed by her turn; the word
// cards and pictures of a page are there; a word is explained once; every word of a page is asked in a
// question (or its Hindi would never stop); help for each question; lines the voice cannot record.
import { pathToFileURL } from 'node:url';
import { resolve, dirname } from 'node:path';
import { existsSync } from 'node:fs';
import './browser_stub.mjs';
import { stepLines } from '../app/engine.js';

const root = resolve(dirname(process.argv[1]), '..');
const LIMIT = 16;

// The stories, word for word. Mia's Little Lamb: Ride to Read 1B, pages 65 and 66 (the book writes "my
// knuckles" with a small m). The Lost Puppy: Teacher Monalisa Instructional Materials.
const BOOK = {
  'hw-mia': ['Mia and her grandmother lived in a huge castle.', 'They had a little lamb and they called him Knight.', 'Knight had a beautiful white fleece.',
    'Every day, Grandma taught Mia hymns and songs.'],
  'hw-mia-b': ['Mia played the guitar.', "They sat together in the garden singing songs to the rhythm of Mia's guitar, while grandma knitted.", "It was Grandma's birthday.",
    'Mia wrote her a beautiful note, wrapped her a gift and tucked the note on the gift.'],
  'hw-mia-2': ['After spending hours in the garden, Grandma said, "I am tired now."', '"My knuckles and my thumb are sore from knitting. Let us have lunch."',
    'Mia stopped playing the guitar.', 'Mia helped grandma lay the lunch table.'],
  'hw-mia-2b': ['They sat together in the garden having spaghetti and garlic bread for lunch while Knight sat next to them feeding on the crumbs that fell on the grass.',
    'She said, "Shh, listen, Grandma, what\'s that sound?"', 'They heard a tiny whistle.', 'Just then, a tiny guinea pig came running out of the raspberry bush.',
    'Knight was startled.', 'Mia and Grandma laughed.'],
  'hw-story': ['One sunny morning, Mona was walking to the park when she heard a soft whimpering sound.',
    'She followed the sound and saw a small brown puppy sitting under a tree.', 'The puppy looked scared and hungry.'],
  'hw-story-2': ['Mona gently picked it up and saw that it had no collar.', '"Don\'t worry, little one. I\'ll help you," she said.',
    'She carried the puppy home and gave it some water and bread.'],
  'hw-story-3': ['After the puppy had eaten, Mona told her mom what happened.',
    'Her mom smiled and said, "Let\'s put up posters in the neighborhood so we can find its owner."'],
  'hw-story-4': ['The next day, a man came to their house.', 'He looked worried but happy.', '"That\'s my puppy, Max!" he said.', 'Max ran to him, wagging his tail.',
    'The man thanked Mona for her kindness.', 'Mona was sad to say goodbye, but she was happy Max was home again.'],
};

const bad = [];
console.warn = (...a) => bad.push(a.join(' '));
const mod = (await import(pathToFileURL(`${root}/app/lessons/english-homework.js`).href)).default;
const DEVA = /[\u0900-\u097F]/;
// Measured from Mithu's recordings: a line takes about a second to start and end, then so long per letter.
const seconds = (t) => (DEVA.test(t) ? 0.6 + 0.078 * t.length : 1 + 0.066 * t.length);
const picture = (name) => existsSync(`${root}/app/pictures/${name.slice(1)}.svg`);

const parts = mod.units.filter((u) => u.steps.some((st) => st.book));
const rids = new Map();
for (const u of parts) for (const st of u.steps) if (st.rid) {
  if (rids.has(st.rid)) bad.push(`two questions have the id ${st.rid}: ${u.id} and ${rids.get(st.rid)}`);
  rids.set(st.rid, u.id);
}
for (const id of Object.keys(BOOK)) if (!parts.some((u) => u.id === id)) bad.push(`part ${id} is missing`);
// The words that come back: every one a part teaches has its question.
const all = { done: () => true, memory: { due: () => true, again: () => false, once: () => false } };
const warm = [...parts, { id: 'none', learn: [] }].flatMap((u) => { try { return mod.warmUp(u, all); } catch (e) { bad.push(`${u.id}: a word in learn is not in WORDS (${e.message})`); return []; } });

const HER_TURN = ['tap', 'choose', 'speak', 'make', 'match'];
const told = new Set();      // things explained once: already said
const explained = new Map(); // word: the Hindi line that explains it
const yesNo = { Yes: 0, No: 0 };
const rows = [];
for (const u of parts) {
  const at = (st) => `${u.id} step ${u.steps.indexOf(st) + 1}`;
  let en = 0, hi = 0, longest = 0, total = 0, turns = 0, pages = 0;
  // --- the book's words, in order; a second page may start the sentence again
  const book = BOOK[u.id] || [];
  let s = 0, done = 0; // the sentence, and how much of it has been read
  for (const st of u.steps.filter((x) => x.book)) {
    for (const line of st.book) {
      const whole = book[s] || '';
      if (line === whole) done = whole.length;
      else if (whole.slice(done).trimStart().startsWith(line)) done = whole.indexOf(line, done) + line.length;
      else bad.push(`${at(st)}: these are not the next words of the book: ${line}`);
      if (whole && done >= whole.length) { s++; done = 0; }
    }
  }
  if (s < book.length) bad.push(`${u.id}: not told: ${book[s].slice(done)} ${book.slice(s + 1).join(' ')}`);
  // --- the steps
  const asked = new Set(u.steps.filter((st) => st.ladder).flatMap((st) => st.words || []));
  u.steps.forEach((st, k) => {
    for (const e of (st.scene || []).map((x) => x.e).filter(Boolean)) if (e[0] === '#' && !picture(e)) bad.push(`${at(st)}: no picture ${e}`);
    if (st.options?.join() === 'Yes,No') yesNo[st.answer]++;
    if (HER_TURN.includes(st.type)) { turns++; total += { speak: 14, make: 20, match: 22 }[st.type] || 9; }
    const sound = (st.beats || []).filter((b) => !b.tip || !told.has(b.tip));
    sound.forEach((b) => b.tip && told.add(b.tip));
    const page = sound.reduce((sum, b) => sum + seconds(b.say) + (b.wait ?? 1000) / 1000, 0);
    // What Mithu says on this step when she is right at once.
    for (const t of [...sound.map((b) => b.say), st.say, st.after?.say, ...(st.type === 'make' ? [...st.parts.flatMap((p) => (p.given ? [] : [p.ask, p.text])), st.text, ...(st.model ? [st.text] : [])] : []),
      ...(st.type === 'match' ? st.pairs.flatMap((p) => p.map((side) => side.say)) : []), ...(st.type === 'speak' ? [st.answer] : [])].filter(Boolean)) {
      if (DEVA.test(t)) hi += seconds(t); else en += seconds(t);
    }
    total += page + 1;
    if (st.book) {
      pages++;
      if (process.argv.includes('pages')) console.log(page.toFixed(1).padStart(5), u.id, sound.map((b) => `${seconds(b.say).toFixed(1)} ${b.say}`).join('  |  '));
      longest = Math.max(longest, page);
      if (page > LIMIT) bad.push(`${at(st)}: ${page.toFixed(1)} s of only listening: ${st.book[0]}`);
      if (!HER_TURN.includes(u.steps[k + 1]?.type)) bad.push(`${at(st)}: her turn does not follow this page`);
      const cards = st.scene.filter((x) => x.shape === 'card').length;
      const cues = st.beats.flatMap((b) => b.cards || []);
      if (cues.length !== cards || cues.some(([words]) => !words)) bad.push(`${at(st)}: a word card's words are not in the sentence`);
      for (const b of st.beats) {
        for (const p of b.pics || []) {
          if (!picture(Array.isArray(p) ? p[1] : p)) bad.push(`${at(st)}: no picture ${p}`);
          if (Array.isArray(p) && !b.say.includes(p[0])) bad.push(`${at(st)}: "${p[0]}" (when the picture changes) is not in the line`);
        }
        for (const w of b.hiFor || []) if (!asked.has(w)) bad.push(`${at(st)}: "${w}" is never asked, so the Hindi never stops`);
        if (b.hiFor) for (const [, w] of b.say.matchAll(/([A-Za-z][A-Za-z' ]*) मतलब/g)) {
          const word = w.trim().toLowerCase();
          if (explained.has(word)) bad.push(`"${word}" is explained twice: ${explained.get(word)} | ${b.say}`);
          explained.set(word, b.say);
        }
      }
    }
    if (st.type === 'make') for (const p of st.parts) if (p.pic && !picture(p.pic)) bad.push(`${at(st)}: no picture ${p.pic}`);
    if (st.type === 'speak' && st.ladder && (!st.tapBackup || !st.enHint || !st.hiHint || !st.tellAnswer)) bad.push(`${at(st)}: a speaking question without all its help`);
    if ((st.type === 'tap' || st.type === 'choose') && st.ladder && !st.hint) bad.push(`${at(st)}: a question without a hint`);
  });
  rows.push([u.id, u.title, String(u.steps.length), String(pages), String(turns), `${longest.toFixed(0)} s`, `${Math.round((100 * hi) / (en + hi))}%`, (total / 60).toFixed(1)]);
}
for (const st of [...parts.flatMap((u) => u.steps), ...warm]) for (const t of stepLines(st)) {
  if (t.length > 300) bad.push(`too long to record (300 letters at most): ${t}`);
  if (/\b(Say|Listen again): /.test(t)) bad.push(`the voice takes this as an order (write "Can you say X?" or "Listen! ..."): ${t}`);
}

const head = ['part', 'title', 'steps', 'pages', 'turns', 'listen', 'hindi', 'minutes'];
const w = head.map((h, k) => Math.max(h.length, ...rows.map((r) => r[k].length)));
for (const r of [head, ...rows]) console.log(r.map((c, k) => (k < 2 ? c.padEnd(w[k]) : c.padStart(w[k]))).join('  '));
console.log(`Yes / No questions: ${yesNo.Yes} are Yes, ${yesNo.No} are No`);
console.log(bad.length ? `\n${bad.length} to fix:\n- ${bad.join('\n- ')}` : 'nothing to fix');
process.exitCode = bad.length ? 1 : 0;
