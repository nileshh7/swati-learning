// English — Letter writing ("ghuntvu"): trace a letter with a finger again and again,
// with less help each time: wide band with arrows → dots → thin line. There is always a line to trace.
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
      steps: [trace('b', ['dotted', 'thin']), trace('d', ['dotted', 'thin']), trace('b', ['thin', 'thin']), trace('d', ['thin', 'thin'])],
    },
  ],
};
