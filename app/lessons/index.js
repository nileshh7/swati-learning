// Which chapters have an interactive adventure. Key: "<subject>|<pdf file name>".
export const LESSONS = {
  'Math|1_Pre-number_Concepts.pdf': () => import('./math-1.js'),
  'Math|2_Numbers_up_to_20.pdf': () => import('./math-2.js'),
  'English|sentence-check': () => import('./english-sentence-check.js'),
  'English|picture-sentences': () => import('./english-picture-sentences.js'),
  'English|read-myself': () => import('./english-read-myself.js'),
  'English|say-it': () => import('./english-say-it.js'),
  'English|reading-ladder': () => import('./english-reading-ladder.js'),
  'English|letter-writing': () => import('./english-letter-writing.js'),
  'English|homework': () => import('./english-homework.js'),
  'Math|homework': () => import('./math-homework.js'),
  'Math|tricks': () => import('./math-tricks.js'),
  'Hindi|homework': () => import('./hindi-homework.js'),
  'EVS|homework': () => import('./evs-homework.js'),
  'EVS|games': () => import('./evs-games.js'),
};

// Extra adventures not tied to a book chapter, shown at the top of an island. Key: "<subject>|<id>".
export const EXTRAS = {
  Math: [
    { id: 'homework', title: 'Homework', icon: '📝', sub: 'Worksheet 6 as games: times, shapes and patterns' },
    { id: 'tricks', title: 'Maths tricks', icon: '#frog', sub: 'Plus or minus, the swap trick, both sides equal, ten ones make a ten' },
  ],
  Hindi: [
    { id: 'homework', title: 'हिंदी Homework', icon: '📝', sub: 'School worksheet as games: मात्रा and गिनती' },
  ],
  EVS: [
    { id: 'homework', title: 'EVS Homework', icon: '📝', sub: 'School worksheet as games: animals and weather' },
    { id: 'games', title: 'EVS games', icon: '#tree', sub: 'Clean air and dirty air, letter and telephone' },
  ],
  English: [
    { id: 'homework', title: 'Homework', icon: '📝', sub: 'School worksheet as games: read, match and speak' },
    { id: 'picture-sentences', title: 'Picture sentences', icon: '#cat-run', sub: 'Hear a sentence, then build it from its words' },
    { id: 'say-it', title: 'Say it with Mithu', icon: '#mithu-talk', sub: 'Mithu begins a sentence, she finishes it' },
    { id: 'read-myself', title: 'I read it myself', icon: '#girl-read', sub: 'Read a sentence alone: true or false?' },
    { id: 'reading-ladder', title: 'Reading Ladder', icon: '🪜', sub: '10 minutes a day: b and d, reading, spelling' },
    { id: 'letter-writing', title: 'Letter Writing', icon: '✏️', sub: 'Write b and d with your finger, again and again' },
    { id: 'sentence-check', title: 'Sentence Detective', icon: '🕵️', sub: 'How well can you build sentences?' },
  ],
};

// What Mithu says on a lesson's screen: the next part to play, or that all are done. (tools/voice_lines.mjs lists
// them too, so they are recorded before she gets there.)
const end = (title) => (/[?!.]$/.test(title) ? title : `${title}!`);
export const screenLine = (lesson, unit) => (lesson.id.startsWith('hindi')
  ? (unit ? `चलो खेलते हैं, ${end(unit.title)}` : 'तुमने सारे खेल पूरे कर लिए! और तारों के लिए फिर से खेलो।')
  : unit ? `${lesson.title}. Let's play: ${end(unit.title)}` : `${lesson.title}. You finished every adventure! Play again for more stars.`);
