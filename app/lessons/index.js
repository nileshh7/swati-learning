// Which chapters have an interactive adventure. Key: "<subject>|<pdf file name>".
export const LESSONS = {
  'Math|1_Pre-number_Concepts.pdf': () => import('./math-1.js'),
  'Math|2_Numbers_up_to_20.pdf': () => import('./math-2.js'),
  'English|sentence-check': () => import('./english-sentence-check.js'),
  'English|reading-ladder': () => import('./english-reading-ladder.js'),
};

// Extra adventures not tied to a book chapter, shown at the top of an island. Key: "<subject>|<id>".
export const EXTRAS = {
  English: [
    { id: 'reading-ladder', title: 'Reading Ladder', icon: '🪜', sub: '10 minutes a day: b and d, reading, spelling' },
    { id: 'sentence-check', title: 'Sentence Detective', icon: '🕵️', sub: 'How well can you build sentences?' },
  ],
};
