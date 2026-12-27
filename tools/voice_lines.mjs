// Every line Mithu can say in the lessons, to be recorded before she gets there (docs/voice.md).
//   node tools/voice_lines.mjs lines.txt [index.json]
// All lessons, each story part with the questions about words that come back, the chapter screens' lines and the
// engine's own lines. With a server's app/voice/index.json only the lines without a recording there are listed.
import './browser_stub.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { stepLines, forCloud, ALWAYS } from '../app/engine.js';
import { LESSONS } from '../app/lessons/index.js';

const [, , out, index] = process.argv;
const lines = new Set([...ALWAYS, 'This adventure is coming soon!', 'Finish the adventure before this one to open it!'].map(forCloud));
const count = {};
for (const [key, load] of Object.entries(LESSONS)) {
  const lesson = (await load()).default;
  const before = lines.size;
  const add = (t) => lines.add(forCloud(t));
  add(`${lesson.title}. You finished every adventure! Play again for more stars.`);
  for (const u of lesson.units) {
    add(`${lesson.title}. Let's play: ${u.title}!`);
    u.steps.flatMap(stepLines).forEach(add);
    // Every word that can come back, asked one at a time.
    for (const word of u.learn || []) {
      const memory = { again: () => false, once: () => false, due: (w) => w === word };
      lesson.warmUp({ learn: [] }, { done: () => true, memory }).flatMap(stepLines).forEach(add);
    }
  }
  count[key] = lines.size - before;
}
const have = index ? JSON.parse(readFileSync(index, 'utf8')) : {};
const list = [...lines].filter((t) => t && !have[t]);
writeFileSync(out, `${list.join('\n')}\n`);
console.log(count);
console.log('lines:', lines.size, index ? `| without a recording: ${list.length}` : '');
