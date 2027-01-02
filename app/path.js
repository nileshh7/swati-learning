// The rules of her path (the stops: lessons/path.js; the screens: app.js). No page and no server in here, so
// tools/path_check.mjs can play whole weeks in a second.
//
// path, kept with her progress (accounts.py joins it when she played on two devices):
//   done    { stop: the day she finished it }
//   again   [{ g, from, at, ok }]  games that were too hard and come back: from: the stop where it was too hard, at: the
//           stop where it comes back (null: no stop yet, it waits for new ones), ok: played again there
//   times   { game: how often it has come back }
//   stuck   { game: the stop }  still too hard after it came back two times: the report tells the parent
//   left    { game: how often she closed it after a real try }
//   over    { game: the stop that goes on without it }
//   prizes  { treasure stop: her sticker }
//   wrote   { stop: the day she wrote its story in her notebook }
//   more    the day she asked for one more stop (gone when that stop is finished)
import { STOPS, STICKERS, BACK } from './lessons/path.js';
import { everyWay } from './engine.js';

export { STOPS, STICKERS };
export const MIX = 'path|mix'; // the mixed game of a treasure stop: it is made when she plays it (mixOf)
export const PATH_SAY = {
  done: 'Well done! You finished your stop!', open: 'Hooray! Now the treasure is open!', treasure: 'You found the treasure! Pick a box!', inBook: 'It is in your book!',
  warm: "Warm up! Let's try a few tricky ones from before.", letters: 'Warm up! Quick, b or d?',
  first: 'पहले वो स्टॉप पूरा करो जो अभी खुला है!', soon: 'New stops are coming soon!', wrote: 'Wow! You wrote your own story!',
  enough: 'Well done! Let us rest.', // the same game a second time on one day
};

// 'English|homework:hw-my-story' → ['English|homework', 'hw-my-story']
export const splitGame = (g) => { const k = g.lastIndexOf(':'); return [g.slice(0, k), g.slice(k + 1)]; };
const starsOf = (stars, g) => { const [key, unit] = splitGame(g); return stars[key]?.[unit] || 0; };

// Has this game come back more often than it may (BACK)? Then its place on the path is empty.
const mayBack = (g) => BACK[g] ?? 2;
const enough = (path, a) => !a.ok && (path.times?.[a.g] || 0) > mayBack(a.g);
// The games of a stop in the order she plays them: one that comes back goes first, while she is fresh.
export const gamesOf = (path, stop, stars) => [
  ...(path.again || []).filter((a) => a.at === stop.id && !enough(path, a)).map((a) => ({ g: a.g, back: true, done: !!a.ok })),
  ...stop.games.map((g) => ({ g, back: false, done: starsOf(stars, g) > 0 || path.over?.[g] === stop.id })),
];
// The stop she is on: the first one that is not finished (undefined after the last one).
export const stopNow = (path, stops = STOPS) => stops.find((s) => !path.done?.[s.id]);

// One stop a day, and one more each time she asks for it: 'play', or 'more' (a stop is done today, she may ask). There
// is no wall after two stops, and a treasure (now: the stop she is on) is open as soon as she gets to it: she has
// worked for it (the parent, 2 Jan).
export const dayState = (path, day, now) => (now?.prizes || path.more === day || !Object.values(path.done || {}).includes(day) ? 'play' : 'more');

// Each game that comes back gets its stop: the second one after the stop where it was too hard, one for each stop, and
// none for a treasure stop.
export function giveStops(path, stops = STOPS) {
  const now = stops.indexOf(stopNow(path, stops));
  for (const a of path.again || []) {
    if (stops.some((s) => s.id === a.at)) continue;
    const from = Math.max(stops.findIndex((s) => s.id === a.from) + 2, now + 1);
    a.at = (now < 0 ? undefined : stops.slice(from).find((s) => !s.prizes && !path.done?.[s.id] && !path.again.some((b) => b.at === s.id && !enough(path, b))))?.id ?? null;
  }
}
// At most two times (or BACK): after that the report tells the parent (stuck).
export function comeBack(path, g, from, stops = STOPS) {
  path.again ||= [];
  path.times ||= {};
  if (path.again.some((a) => a.g === g && !a.ok)) return;
  if ((path.times[g] || 0) >= mayBack(g)) { if (path.times[g]) (path.stuck ||= {})[g] = from; return; }
  path.times[g] = (path.times[g] || 0) + 1;
  path.again.push({ g, from, at: null });
  giveStops(path, stops);
}

const over = (path, game, stop) => {
  if (game.back) { const a = path.again.find((x) => x.g === game.g && x.at === stop.id); if (a) a.ok = true; } else (path.over ||= {})[game.g] = stop.id;
};
// Too hard: she got less than 6 in 10 right at once (n: a question of the game itself, not of the warm-up). A game
// that keeps no answers: more than three mistakes (low).
export const tooHard = ({ low, log = [] }) => {
  const own = log.filter((e) => e.n !== undefined);
  return own.length < 3 ? !!low : own.filter((e) => e.ok).length / own.length < 0.6;
};
// She has finished a game of this stop. One that was too hard comes back.
export function played(path, game, stop, hard, stops = STOPS) {
  if (path.left) delete path.left[game.g];
  if (path.stuck) delete path.stuck[game.g];
  if (game.back) over(path, game, stop);
  if (hard && splitGame(game.g)[0] !== MIX) comeBack(path, game.g, stop.id, stops);
}
// She closed a game (after a real try). The second time the path goes on without it, and it comes back later.
export function closed(path, game, stop, stops = STOPS) {
  path.left ||= {};
  path.left[game.g] = (path.left[game.g] || 0) + 1;
  if (path.left[game.g] < 2) return;
  delete path.left[game.g];
  over(path, game, stop);
  comeBack(path, game.g, stop.id, stops);
}
// Stops of which every game is done are finished today. Returns them.
export function finishStops(path, stars, day, stops = STOPS) {
  const now = stops.filter((s) => !path.done?.[s.id] && gamesOf(path, s, stars).every((x) => x.done));
  for (const s of now) {
    (path.done ||= {})[s.id] = day;
    path.again = (path.again || []).filter((a) => a.at !== s.id);
  }
  if (now.length) { delete path.more; giveStops(path, stops); }
  return now;
}

// ---------- questions that come back ----------
// Her mistakes of all lessons come back at the start of a stop and in the mix. Not the questions about a story
// she has just heard, long tellings and tracing: those make no sense, or take too long, on their own (nor a page
// with alone: false).
const INSIDE = ['listen', 'speak', 'story', 'write'];
// Every question that can stand alone: its id → { key: the lesson, unit, step }, as it is written today.
export function questionsOf(lessons) {
  const all = new Map();
  for (const [key, lesson] of Object.entries(lessons)) {
    for (const [unit, steps] of [...(lesson?.units || []).map((u) => [u.id, u.steps]), ['drill', lesson?.drill?.steps || []]]) {
      for (const page of steps) for (const step of everyWay(page)) {
        if (step.rid && step.skill && !INSIDE.includes(step.skill) && step.alone !== false && !all.has(step.rid)) all.set(step.rid, { key, unit, step, own: page !== step });
      }
    }
  }
  return all;
}
// The question outside its game: Mithu says her sentence first, for she has not just heard or chosen it.
export const alone = ({ key, step }) => ({
  ...step, home: key,
  ...(step.aloneRead && { read: step.aloneRead }), // the sentence stood on the page before it
  ...(['make', 'sentence'].includes(step.type) && step.text && { say: 'Make this sentence!', model: true }),
  ...(step.type === 'sentence' && step.text && { show: 'Make this sentence! 🔊' }),
});
// Her practice list (review: { lesson: [{ rid, day }] }), the oldest mistake first.
export const dueOf = (review, questions, without = new Set()) => Object.entries(review).flatMap(([key, list]) => list.map((r) => ({ ...r, key })))
  .filter((r) => questions.has(r.rid) && !without.has(r.rid)).sort((a, b) => (a.day || '').localeCompare(b.day || '')).map((r) => questions.get(r.rid));

const mixed = (list) => list.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
// The mix of a treasure stop: at most 5 of her mistakes, then quick questions of this week's games, so every subject
// is in it, and never two of one subject in a row when it can be helped.
export function mixOf(stop, { review, questions, without = new Set(), n = 8, stops = STOPS }) {
  const before = stops.slice(0, stops.indexOf(stop));
  const week = before.slice(before.map((s) => !!s.prizes).lastIndexOf(true) + 1).flatMap((s) => s.games);
  const wrong = dueOf(review, questions, without).slice(0, 5);
  const more = mixed([...questions.values()].filter((q) => !q.own && ['tap', 'choose', 'match'].includes(q.step.type) && week.includes(`${q.key}:${q.unit}`)
    && !without.has(q.step.rid) && !wrong.includes(q)));
  const subject = (q) => q.key.split('|')[0];
  const list = [...wrong];
  while (list.length < n && more.length) {
    const count = (q) => list.filter((x) => subject(x) === subject(q)).length;
    const least = Math.min(...more.map(count));
    list.push(...more.splice(more.findIndex((q) => count(q) === least), 1));
  }
  const out = [];
  while (list.length) {
    const k = list.findIndex((q) => subject(q) !== (out.length ? subject(out[out.length - 1]) : ''));
    out.push(...list.splice(Math.max(k, 0), 1));
  }
  return out.map(alone);
}
