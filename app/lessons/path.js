// Swati's path: what she plays, day by day (app/path.js has the rules, docs/path.md how to make a new week).
// One stop is one day, about 10 minutes: English first and longest, then Hindi or EVS, and Maths last (she is quick
// at it, so she stops with a smile). After five stops a treasure stop: a mix of the week, two sentences of her own
// for her notebook, and a prize.
//   id      permanent: her progress is kept under it. A new stop gets a new id and goes anywhere after the stops she
//           has finished; new homework from school goes first of all.
//   games   '<lesson>:<part>' (lessons/index.js). A game stands in one stop only: with stars it counts as played.
//   task    something for her notebook after the stop: story is its name in My book.
//   prizes  a treasure stop: one of these stickers is in each box.
export const STOPS = [
  { id: 'd1', games: ['English|homework:hw-my-story', 'Hindi|homework:hi-ai', 'Math|tricks:mt-check'] },
  { id: 'd2', games: ['English|reading-ladder:ladder-champ', 'Hindi|homework:hi-o', 'EVS|games:evs-air', 'Math|tricks:mt-sign'] },
  { id: 'd2b', games: ['English|picture-sentences:ps-1', 'EVS|games:evs-message', 'Math|tricks:mt-swap'] }, // before her story comes back: how a sentence is put together
  { id: 'd2c', games: ['English|read-myself:rd-1', 'Hindi|homework:hi-au', 'Math|tricks:mt-equal'] }, // she said True to false sentences, and 3 + 2 = 2 + 5
  { id: 'd3', games: ['English|read-myself:rf-1', 'English|homework:hw-my-story-2'], task: { story: 'puppy', text: 'Write your story on your worksheet!' } },
  // The EVS worksheet of 30 Dec first of all, together with the rest of the Hindi one: both are done with d5.
  // From here one hard game a day at most, between easy ones, and speaking in small steps (31 Dec: the whole story was too much for her).
  { id: 'd4', games: ['EVS|homework:ew-animals', 'English|say-it:say-1', 'Hindi|homework:hi-an'] },
  { id: 'd4b', games: ['EVS|homework:ew-weather', 'English|say-it:say-2', 'Hindi|homework:hi-ah'] },
  { id: 't1', games: ['path|mix:t1', 'English|homework:hw-two-lines'], prizes: ['rocket', 'crown', 'teddy'] }, // after stop 7: the parent, 30 Dec
  { id: 'd5', games: ['EVS|homework:ew-letters', 'English|read-myself:rf-2', 'Hindi|homework:hi-ginti'] },
  { id: 'd6', games: ['English|say-it:say-3', 'English|picture-sentences:ps-2', 'Math|tricks:mt-bundle'] },
  { id: 'd7', games: ['English|reading-ladder:sight-1', 'English|say-it:say-4', 'English|read-myself:rd-2'] },
  // Later, when she says small sentences of her own with ease: 'English|homework:hw-my-story-3' (her second story).
];
// How often a game that was too hard may come back (path.js; all others: two times). A long story once is enough, and
// "Say it with Mithu" goes on with new pictures instead.
export const BACK = {
  'English|homework:hw-my-story': 1, 'English|homework:hw-my-story-2': 0,
  'English|say-it:say-1': 0, 'English|say-it:say-2': 0, 'English|say-it:say-3': 0, 'English|say-it:say-4': 0,
};
// The stickers: '#picture', and what Mithu says when she finds it.
export const STICKERS = {
  rocket: ['#rocket', 'You got a rocket!'], crown: ['#crown', 'You got a crown!'], teddy: ['#teddy', 'You got a teddy!'],
};
