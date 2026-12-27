// Every line Mithu can say in the lessons, to be recorded before she gets there (docs/voice.md).
//   node tools/voice_lines.mjs lines.txt [index.json]
// All lessons, each story part with the questions about words that come back, the questions that come back on her
// path, the lines of the path and the chapter screens, and the engine's own lines. With a server's app/voice/index.json only the lines without a recording there are listed.
import './browser_stub.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { stepLines, forCloud, ALWAYS } from '../app/engine.js';
import { LESSONS, screenLine } from '../app/lessons/index.js';
import { PATH_SAY, STICKERS, questionsOf, alone } from '../app/path.js';

const [, , out, index] = process.argv;
const lines = new Set([...ALWAYS, ...Object.values(PATH_SAY), ...Object.values(STICKERS).map(([, line]) => line), 'This adventure is coming soon!', 'Finish the adventure before this one to open it!'].map(forCloud));
const count = {};
const lessons = {};
for (const [key, load] of Object.entries(LESSONS)) {
  const lesson = lessons[key] = (await load()).default;
  const before = lines.size;
  const add = (t) => lines.add(forCloud(t));
  add(screenLine(lesson));
  for (const u of lesson.units) {
    add(screenLine(lesson, u));
    u.steps.flatMap(stepLines).forEach(add);
    // Every word that can come back, asked one at a time.
    for (const word of u.learn || []) {
      const memory = { again: () => false, once: () => false, due: (w) => w === word };
      lesson.warmUp({ learn: [] }, { done: () => true, memory }).flatMap(stepLines).forEach(add);
    }
  }
  count[key] = lines.size - before;
}
for (const q of questionsOf(lessons).values()) stepLines(alone(q)).forEach((t) => lines.add(forCloud(t)));
const have = index ? JSON.parse(readFileSync(index, 'utf8')) : {};
const list = [...lines].filter((t) => t && !have[t]);
writeFileSync(out, `${list.join('\n')}\n`);
console.log(count);
console.log('lines:', lines.size, index ? `| without a recording: ${list.length}` : '');
