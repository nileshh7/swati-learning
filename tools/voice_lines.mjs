// Every line the homework parts and the engine's fixed lines can say, to queue on a server (docs/voice.md).
//   node tools/voice_lines.mjs <project folder> lines.txt
// Covers each unit of english-homework.js (math-homework.js too, when it loads without a browser), the chapter-screen line
// "<lesson>. Let's play: <unit>!", and the engine's SPEAK_SAY / ECHO_SAY / RECAP lines.
import { pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const app = process.argv[2];
const lines = new Set();
const add = (t) => { if (t && typeof t === 'string') lines.add(t); };
for (const file of ['english-homework.js', 'math-homework.js']) {
  const path = `${app}/app/lessons/${file}`;
  if (!existsSync(path)) continue;
  let mod;
  try { mod = (await import(pathToFileURL(path).href)).default; } catch (e) { console.log(`skipped ${file} (needs the browser: ${e.message})`); continue; }
  for (const u of mod.units) {
    add(`${mod.title}. Let's play: ${u.title}!`);
    for (const st of u.steps) {
      [st.say, st.sayHi, st.enHint, st.recast, st.recastWord, st.tellAnswer, st.answer, st.after?.say].forEach(add);
      [].concat(st.hint || []).forEach(add);
      [].concat(st.hiHint || []).forEach(add);
      if (st.kind === 'echo' || st.kind === 'read') add(st.text);
      if (st.hiHelp) { add(st.hiHelp.hi); add(st.hiHelp.en); }
      for (const b of st.beats || []) { add(b.say); if (b.hiBtn) { add(b.hiBtn.hi); add(b.hiBtn.en); } }
    }
  }
}
const src = readFileSync(`${app}/app/engine.js`, 'utf8');
const block = (name) => src.slice(src.indexOf(`const ${name} = {`), src.indexOf('};', src.indexOf(`const ${name} = {`)));
for (const name of ['SPEAK_SAY', 'ECHO_SAY']) for (const m of block(name).matchAll(/:\s*(['"])(.*?)\1/g)) add(m[2].replace(/\\'/g, "'"));
add(src.match(/const RECAP = '([^']+)'/)[1]);
writeFileSync(process.argv[3], [...lines].join('\n') + '\n');
console.log('lines:', lines.size);
