// Checks a lesson file's story parts (the new way of teaching: docs/making-stories.md).
//   node tools/story_check.mjs app/lessons/english-homework.js [lines.txt]
// Prints: bites that do not join to the book text (warnings from sentence()), ladder questions missing
// their help, duplicate question ids, and per part the steps and Mithu's Hindi share on story pages.
// With a second argument, writes every line the parts can say (one per line).
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';

const warn = [];
console.warn = (...a) => warn.push(a.join(' '));
const mod = (await import(pathToFileURL(resolve(process.argv[2])).href)).default;
const DEVA = /[\u0900-\u097F]/;
const rids = new Map();
for (const u of mod.units) for (const st of u.steps) if (st.rid) { if (rids.has(st.rid)) console.log('duplicate question id', st.rid, 'in', u.id, 'and', rids.get(st.rid)); rids.set(st.rid, u.id); }
const parts = mod.units.filter((u) => u.steps.some((s) => s.ladder || s.startHere));
const lines = new Set();
for (const u of parts) {
  let en = 0, hi = 0;
  for (const st of u.steps) {
    for (const t of [st.say, st.sayHi, st.enHint, ...[].concat(st.hiHint || []), st.recast, st.recastWord, st.tellAnswer, st.answer, st.after?.say,
      st.kind === 'echo' ? st.text : null, ...[].concat(st.hint || []), ...(st.beats || []).map((b) => b.say)].filter((x) => typeof x === 'string')) lines.add(t);
    for (const b of st.beats || []) (DEVA.test(b.say) ? (hi += b.say.length) : (en += b.say.length));
    if (st.type === 'speak' && st.ladder && (!st.tapBackup || !st.enHint || !st.hiHint || !st.tellAnswer)) console.log('speaking question missing help', u.id, st.rid);
    if ((st.type === 'tap' || st.type === 'choose') && st.ladder && !st.hint) console.log('tap question without a hint', u.id, st.rid);
    for (const t of [st.say, ...(st.beats || []).map((b) => b.say)]) if (typeof t === 'string' && /\bSay: /.test(t)) console.log('"Say: X!" is recorded wrong, write "Can you say X?":', t);
  }
  console.log(u.id.padEnd(12), u.title.padEnd(24), '| steps', String(u.steps.length).padStart(2), `| story pages ${Math.round((100 * hi) / (en + hi || 1))}% Hindi (first time)`);
}
console.log('bite warnings:', warn.length ? warn : 'none');
if (process.argv[3]) { writeFileSync(process.argv[3], [...lines].join('\n') + '\n'); console.log('lines written:', lines.size); }
