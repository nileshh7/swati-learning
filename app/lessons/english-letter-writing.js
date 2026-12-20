// English — Letter writing ("ghuntvu"): trace a letter with a finger again and again,
// with less help each time: full letter with arrows → dots → only the start dot → on her own.
const trace = (letter, levels) => ({
  type: 'trace', letter, levels, skill: 'write', rid: `write-${letter}`, label: `write ${letter}`, want: letter,
  say: `Write ${letter}.`,
});

export default {
  id: 'english-letter-writing',
  title: 'Letter Writing',
  units: [
    { id: 'write-b', icon: '✏️', title: 'Write b', steps: [trace('b')] },
    { id: 'write-d', icon: '✏️', title: 'Write d', steps: [trace('d')] },
    {
      id: 'write-bd', icon: '✏️', title: 'Write b and d',
      steps: [trace('b', ['dotted', 'free']), trace('d', ['dotted', 'free']), trace('b', ['start', 'free']), trace('d', ['start', 'free'])],
    },
  ],
};
