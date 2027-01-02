// Checks her path (docs/path.md) without a browser, in a second:
//   node tools/path_check.mjs
// 1  the stops (app/lessons/path.js): every game is there and stands in one stop only, a story to write was made
//    before, the stickers have their pictures, about how many minutes each stop takes
// 2  every page of its games: the pictures are there, the right answer is among the answers, a hint for each
//    question, no line that is too long to record, no question id twice, no long time of only listening
// 3  the rules (app/path.js), played through: a week that goes well, one more stop a day, a game that is too hard,
//    games she closes, a quick check that finds gaps, new stops, and a thousand made-up children
// 4  the questions that come back: the warm-up and the treasure's mix
// 5  Say it with Mithu gets harder only when she is ready
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import './browser_stub.mjs';
import { stepLines, chosen, everyWay } from '../app/engine.js';
import { LESSONS } from '../app/lessons/index.js';
import { pic } from '../app/pictures.js';
import { BACK } from '../app/lessons/path.js';
import { helpFor } from '../app/lessons/english-say-it.js';
import { STOPS, STICKERS, MIX, splitGame, gamesOf, stopNow, dayState, giveStops, comeBack, tooHard, played, closed, finishStops, questionsOf, dueOf, alone, mixOf } from '../app/path.js';

const root = resolve(dirname(process.argv[1]), '..');
const bad = [];
const check = (ok, what) => { if (!ok) bad.push(what); };
const lessons = {};
for (const [key, load] of Object.entries(LESSONS)) lessons[key] = (await load()).default;
const unitOf = (g) => { const [key, id] = splitGame(g); return lessons[key]?.units.find((u) => u.id === id); };
const picture = (name) => existsSync(`${root}/app/pictures/${name.slice(1)}.svg`) || (name[0] !== '#' && pic(name).includes('<img'));

// ---------- 1: the stops ----------
const ids = STOPS.map((s) => s.id);
check(new Set(ids).size === ids.length, 'two stops have the same id');
const games = STOPS.flatMap((s) => s.games);
games.filter((g, k) => games.indexOf(g) !== k).forEach((g) => check(false, `${g} stands in two stops`));
for (const g of games) check(splitGame(g)[0] === MIX || unitOf(g), `there is no game ${g}`);
STOPS.forEach((s, k) => {
  if (s.task) check(STOPS.slice(0, k + 1).some((x) => x.games.some((g) => unitOf(g)?.steps.some((st) => st.keep === s.task.story))), `${s.id}: her story "${s.task.story}" is not made before she writes it`);
  s.games.filter((g) => splitGame(g)[0] === MIX).forEach((g) => check(s.prizes && splitGame(g)[1] === s.id, `${s.id}: the mix is for a treasure stop, and has its name`));
  for (const p of s.prizes || []) check(STICKERS[p] && picture(STICKERS[p][0]), `${s.id}: no sticker ${p}`);
  // A game that needs another one comes after it.
  for (const g of s.games) {
    const need = unitOf(g)?.needs;
    if (need) check(STOPS.slice(0, k + 1).flatMap((x) => x.games).indexOf(`${splitGame(g)[0]}:${need}`) >= 0, `${s.id}: ${g} comes before ${need}`);
  }
});

// ---------- 2: the pages of its games ----------
const DEVA = /[\u0900-\u097F]/;
const seconds = (t) => (DEVA.test(t) ? 0.6 + 0.078 * t.length : 1 + 0.066 * t.length); // as in story_check.mjs
const HERS = { tap: 5, pick: 6, choose: 6, count: 12, drag: 15, order: 12, match: 24, make: 20, build: 16, sentence: 22, speak: 13, trace: 25, hop: 10, blend: 12, story: 4, mission: 5 }; // her own time on a page
const first = (page) => everyWay(page)[0];
const known = new Map();
const minutes = (unit) => unit.steps.map(first).reduce((sum, st) => sum + 1.2 + (HERS[st.type] || 0) + [
  ...(st.beats || []).map((b) => b.say), st.say, st.alsoHi && st.sayHi, st.after?.say,
  ...(st.parts || []).flatMap((p) => (st.type === 'story' ? everyWay(p)[0].lines || [] : p.given ? [] : [p.ask, p.askHi, p.text])),
  ...(st.pairs || []).flatMap((p) => p.map((side) => side.say)),
].filter((t) => typeof t === 'string' && t).reduce((s, t) => s + seconds(t) + 0.4, 0), 0) / 60;
// The longest time of only listening: teaching pages one after the other, and the question that follows (docs/teaching-method.md).
const listening = (unit) => {
  let longest = [0];
  let now = 0;
  unit.steps.map(first).forEach((st, k) => {
    if (st.type === 'teach') { now += 1.2 + (st.beats || []).reduce((s, b) => s + (b.say ? seconds(b.say) : 0) + (b.wait ?? 450) / 1000, 0); return; }
    const all = now + [st.say, st.alsoHi && st.sayHi].reduce((s, t) => s + (typeof t === 'string' ? seconds(t) + 0.4 : 0), 0);
    if (all > longest[0]) longest = [all, k + 1];
    now = 0;
  });
  return longest;
};
for (const g of new Set(games)) {
  const unit = unitOf(g);
  if (!unit) continue;
  check(picture(unit.icon), `${g}: no picture ${unit.icon}`);
  const [long, page] = listening(unit);
  check(long <= 20, `${g}: about ${long.toFixed(0)} s of only listening until page ${page} is her turn. Put a small game in between`);
  // True or false: no order she can learn by heart (rd-1 had one; she has finished it, so it stays).
  const tf = unit.steps.flatMap(everyWay).filter((st) => st.options?.join() === 'True,False');
  if (tf.length >= 4 && g !== 'English|read-myself:rd-1') {
    check(unit.draw, `${g}: ${tf.length} true-or-false questions always in the same order. Let chance choose (unit.draw)`);
    for (let n = 0; unit.draw && n < 300; n++) {
      const picks = unit.draw();
      const row = unit.steps.map((page) => chosen(page, picks)).filter((st) => st.options?.join() === 'True,False').map((st) => st.answer[0]).join('');
      check(!/TTT|FFF|TFTF|FTFT/.test(row), `${g}: true and false make a pattern: ${row}`);
    }
  }
  unit.steps.forEach((page, k) => {
    const at = `${g} page ${k + 1}`;
    for (const st of everyWay(page)) {
      for (const [, name] of JSON.stringify([st.scene, st.pairs, st.parts, st.beats, st.after]).matchAll(/"(#[a-z][a-z0-9-]*)"/g)) check(picture(name) || /^#[0-9a-f]{3,6}$/.test(name), `${at}: no picture ${name}`);
      for (const t of stepLines(st)) check(t.length <= 300, `${at}: too long to record: ${t}`);
      if (st.options && st.answer !== undefined && st.type === 'choose') check(st.options.map((o) => o.value ?? o).includes(st.answer), `${at}: the right answer ${st.answer} is not among ${st.options}`);
      if (st.type === 'tap') for (const a of [].concat(st.answer)) check((st.scene || []).some((x) => x.id === a), `${at}: nothing on the page is ${a}`);
      if (['tap', 'choose'].includes(st.type) && st.skill) check(st.hint, `${at}: a question without a hint`);
      if (st.leads) check(unitOf(st.leads), `${at}: leads to ${st.leads}, which is no game`);
      if (st.rid) {
        const where = `${g}`;
        check(!known.has(st.rid) || known.get(st.rid) === where, `the question id ${st.rid} is in ${known.get(st.rid)} and in ${where}`);
        known.set(st.rid, where);
      }
    }
  });
}
console.log('about minutes (a child who is right at once; without the warm-up of about 1 minute):');
for (const s of STOPS) {
  const each = s.games.map((g) => [splitGame(g)[1], unitOf(g) ? minutes(unitOf(g)) : 2]);
  const sum = each.reduce((a, [, m]) => a + m, 0);
  console.log(`  ${s.id}  ${sum.toFixed(1).padStart(4)}   ${each.map(([n, m]) => `${n} ${m.toFixed(1)}`).join(' · ')}`);
  check(sum <= 13, `${s.id} takes about ${sum.toFixed(0)} minutes`);
}

// ---------- 3: the rules ----------
// Plays day by day as app.js does. how(game, stop, path): her stars, or 'close'. asks: she asks for one more stop.
const DAY = (n) => new Date(Date.UTC(2027, 0, 1 + n)).toISOString().slice(0, 10);
function weeks(how, { days = 40, asks = false, stops = STOPS, path = {}, stars = {}, from = 0 } = {}) {
  const log = [];
  for (let d = from; d < from + days; d++) {
    const day = DAY(d);
    giveStops(path, stops);
    for (let tries = 0; tries < 60; tries++) {
      const stop = stopNow(path, stops);
      if (!stop) return { path, stars, log, days: log.length ? log[log.length - 1].day - from + 1 : 0 };
      const state = dayState(path, day, stop);
      if (state === 'more' && !asks) break;
      if (state === 'more') { path.more = day; continue; }
      const list = gamesOf(path, stop, stars);
      check(list.filter((x) => x.back).length <= 1, `two games come back on ${stop.id}`);
      const game = list.find((x) => !x.done);
      const r = how(game, stop, path);
      log.push({ day: d, stop: stop.id, g: game.g, back: game.back, r });
      if (r === 'close') closed(path, game, stop, stops);
      else {
        const [key, id] = splitGame(game.g);
        (stars[key] ||= {})[id] = Math.max(stars[key]?.[id] || 0, r);
        played(path, game, stop, r === 1, stops);
      }
      finishStops(path, stars, day, stops);
      if (r === 'close' && Math.random() < 0.5) break; // she stops for today
    }
  }
  return { path, stars, log, days: null };
}
const good = weeks(() => 3);
const DAYS = STOPS.filter((s) => !s.prizes).length; // a treasure is open on the day she gets to it
check(good.days === DAYS && good.log.length === games.length, `a good week took ${good.days} days and ${good.log.length} games`);
check(STOPS.every((s, k) => !s.prizes || good.path.done[s.id] === good.path.done[ids[k - 1]]), 'a treasure opens on the same day as the stop before it');
check(weeks(() => 3, { asks: true }).days === 1, 'she may ask for one more stop as often as she likes');
const two = { done: { d4: DAY(0), d4b: DAY(0) } };
check(dayState(two, DAY(0), STOPS.find((s) => s.prizes)) === 'play' && dayState(two, DAY(0), { id: 'x' }) === 'more' && dayState({ ...two, more: DAY(0) }, DAY(0), { id: 'x' }) === 'play' && dayState(two, DAY(1), { id: 'x' }) === 'play', 'two stops on one day: the treasure is open, and she may ask for more');
const HARD = STOPS[0].games[1];
const hard = weeks((x) => (x.g === HARD ? 1 : 3));
const plays = hard.log.filter((x) => x.g === HARD);
check(plays.length === 3 && plays.slice(1).every((x) => x.back), `a game that stays too hard was played ${plays.length} times`);
check(plays.map((x) => ids.indexOf(x.stop)).join() === '0,2,4', `it came back on the stops ${plays.map((x) => x.stop)}`);
check(hard.days === DAYS, 'a hard game must not hold her up');
for (const [g, n] of Object.entries(BACK)) { const k = weeks((x) => (x.g === g ? 1 : 3)).log.filter((x) => x.g === g).length; check(k <= n + 1, `${g} may come back ${n} times, she played it ${k} times`); }
check(Object.keys(hard.path.stuck || {}).join() === HARD && !weeks((x) => (x.g === HARD && !x.back ? 1 : 3)).path.stuck, 'still too hard after two more tries: the parent is told, and only then');
check(plays.slice(1).every((x) => hard.log.find((y) => y.stop === x.stop) === x), 'a game that comes back is the first one of its stop');
const shut = weeks((x) => (x.g === HARD ? 'close' : 3));
check(shut.log.filter((x) => x.g === HARD && x.stop === 'd1').length === 2, 'closed twice: the path goes on');
check(!stopNow(shut.path), 'a game she always closes must not hold her up');
const right = (ok, all, extra = 0) => ({ stars: all - ok === 0 ? 3 : all - ok <= 3 ? 2 : 1, log: [...Array(extra).fill({ ok: false }), ...Array.from({ length: all }, (_, n) => ({ n, ok: n < ok }))] });
check(!tooHard(right(11, 15)) && !tooHard(right(7, 7, 4)) && !tooHard(right(6, 9)) && tooHard(right(5, 9)) && tooHard(right(2, 4)) && tooHard({ low: true }) && !tooHard({ low: false }), 'which game was too hard');
// The quick check: seven gaps. Each comes on its own stop, none on the treasure; the rest wait for new stops.
const path = {};
const stars = {};
const week = [...STOPS.slice(0, 5), STOPS.find((s) => s.prizes)]; // a short week, so that some of them have to wait
const leads = unitOf('Math|tricks:mt-check').steps.map((st) => st.leads);
leads.forEach((g) => comeBack(path, g, STOPS[0].id, week));
const gaps = new Set(leads).size;
check(path.again.length === gaps, 'one game for each gap');
const places = path.again.map((a) => a.at).filter(Boolean);
check(new Set(places).size === places.length && places[0] === STOPS[2].id && !places.some((id) => STOPS.find((s) => s.id === id).prizes), `the gaps come on ${places}`);
const end = weeks(() => 3, { path, stars, stops: week });
check(!stopNow(path, week) && path.again.length === gaps - places.length && path.again.every((a) => a.at === null), 'what found no stop waits');
const next = [...week, { id: 'n1', games: ['Math|1_My_World_and_Numbers_up_to_9.pdf:x1'] }, { id: 'n2', games: ['Math|1_My_World_and_Numbers_up_to_9.pdf:x2'] }];
const later = weeks(() => 3, { path, stars, stops: next, from: end.days });
check(later.log.filter((x) => x.back).map((x) => x.stop).join() === 'n2', 'new stops take what waited (not the first one: she may be in the middle of it)');
// New homework goes in front of the stops she has not finished.
const half = {};
finishStops(half, Object.fromEntries(STOPS[0].games.map((g) => [splitGame(g)[0], { [splitGame(g)[1]]: 3 }])), DAY(0));
const urgent = [STOPS[0], { id: 'new', games: ['English|homework:hw-new'] }, ...STOPS.slice(1)];
check(stopNow(half, urgent).id === 'new', 'new homework goes first');
// A thousand children who win, lose and close as it comes: nobody gets stuck, nothing comes back more than twice.
for (let n = 0; n < 1000; n++) {
  const p = [Math.random(), Math.random()];
  const r = weeks(() => (Math.random() < p[0] * 0.5 ? 'close' : Math.random() < p[1] * 0.6 ? 1 : 2 + (Math.random() < 0.5)), { days: 200, asks: n % 2 === 0 });
  check(r.days !== null, 'a made-up child did not get to the end');
  check(Object.values(r.path.times || {}).every((x) => x <= 2), 'a game came back three times');
  check(ids.filter((id) => r.path.done[id]).join() === ids.join() && ids.every((id, k) => !k || r.path.done[id] >= r.path.done[ids[k - 1]]), 'the stops were not finished in order');
  const perDay = {};
  STOPS.filter((s) => !s.prizes).forEach((s) => { const d = r.path.done[s.id]; perDay[d] = (perDay[d] || 0) + 1; });
  check(n % 2 === 0 || Math.max(...Object.values(perDay)) === 1, 'two stops on one day, and she did not ask');
  if (bad.length > 20) break;
}

// ---------- 4: the questions that come back ----------
const questions = questionsOf(lessons);
const count = {};
for (const { key } of questions.values()) count[key] = (count[key] || 0) + 1;
console.log('\nquestions that can come back:', Object.entries(count).map(([k, n]) => `${k.split('|').pop().replace(/\.pdf$/, '')} ${n}`).join(' · '));
for (const [rid, q] of questions) {
  const st = alone(q);
  check(!JSON.stringify(st).includes('"by":'), `${rid} depends on what she chose`);
  check(st.say || st.type === 'match' || st.type === 'blend', `${rid}: Mithu says nothing before this question`);
}
const all = [...questions.values()];
for (let n = 0; n < 300; n++) {
  const wrong = all.map((q) => [Math.random(), q]).sort((a, b) => a[0] - b[0]).slice(0, n % 9).map(([, q]) => q);
  const review = {};
  wrong.forEach((q, k) => (review[q.key] ||= []).push({ rid: q.step.rid, day: DAY(k) }));
  for (const stop of STOPS.filter((s) => s.prizes)) {
    const mix = mixOf(stop, { review, questions });
    const rids = mix.map((st) => st.rid);
    check(mix.length === 8 && new Set(rids).size === 8, `the mix has ${mix.length} questions`);
    check(wrong.slice(0, 5).every((q) => rids.includes(q.step.rid)), 'her oldest mistakes are in the mix');
    const again = mixOf(stop, { review, questions, without: new Set(rids.slice(0, 4)) });
    check(!again.some((st) => rids.slice(0, 4).includes(st.rid)), 'the mix asks something she has just answered');
  }
}
const due = dueOf({ 'Hindi|homework': [{ rid: all.find((q) => q.key === 'Hindi|homework').step.rid, day: '2027-01-02' }], 'English|homework': [{ rid: all.find((q) => q.key === 'English|homework').step.rid, day: '2027-01-01' }, { rid: 'gone' }] }, questions);
check(due.length === 2 && due[0].key === 'English|homework', 'the oldest mistake comes first, and a question that is gone is left out');

// ---------- 5: harder only when she is ready ----------
// A session: the day, the game, and a letter for each sentence: y by herself, n with Mithu, q quiet, m the microphone did not work.
const sat = (day, unit, row, more = {}) => ({ date: `${DAY(day)}T12:00:00.000Z`, unit, ...more, log: [{ skill: 'answer', ok: false, first: 'x' }, ...[...row].map((c) => ({ skill: 'speak', ok: 'ym'.includes(c), first: 'yn'.includes(c) ? 'the cat sleeps' : null }))] });
for (const [want, why, ...runs] of [
  ['more', 'nothing played yet'],
  ['more', 'one good day is not enough', sat(0, '1', 'yyy')],
  ['less', 'two good days', sat(0, '1', 'yyy'), sat(1, '2', 'yyy')],
  ['less', '5 of 6', sat(0, '1', 'yny'), sat(3, '2', 'yyy')],
  ['more', '4 of 6', sat(0, '1', 'yny'), sat(1, '2', 'yqy')],
  ['more', 'two games on one day are one day', sat(0, '1', 'yyy'), sat(0, '2', 'yyy')],
  ['more', 'the second time on a day does not count', sat(0, '1', 'nnn'), sat(0, '1', 'yyy'), sat(1, '2', 'yyy')],
  ['more', 'a game she left does not count', sat(0, '1', 'yyy'), sat(1, '2', 'yyy', { quit: true })],
  ['more', 'a day without a microphone is no good day', sat(0, '1', 'yyy'), sat(1, '2', 'mmm')],
  ['less', 'and no bad day', sat(0, '1', 'yyy'), sat(1, '2', 'mmm'), sat(2, '2', 'yyy')],
  ['more', 'the harder step was too hard: more help again', sat(0, '1', 'yyy'), sat(1, '2', 'yyy'), sat(2, '3', 'nny')],
  ['less', 'two stops on one day: the newest game counts', sat(0, '1', 'nyn'), sat(0, '2', 'yyy'), sat(0, '2', 'yyy'), sat(1, '3', 'yyy')],
  ['more', 'after two stops on one day there is still one day', sat(0, '1', 'nyn'), sat(0, '2', 'yyy'), sat(0, '2', 'yyy')],
  ['less', 'only the last two days count', sat(0, '1', 'nnn'), sat(1, '2', 'yyy'), sat(2, '3', 'yyy')],
]) check(helpFor(runs) === want, `Say it with Mithu, ${why}: ${helpFor(runs)} help, not ${want}`);
for (const id of ['say-3', 'say-4']) {
  const u = unitOf(`English|say-it:${id}`);
  const says = (help) => u.steps.map((st) => chosen(st, { help })).filter((st) => st.type === 'choose').map((st) => st.after.say);
  const whole = u.steps.filter((st) => st.kind === 'frame').map((st) => st.text);
  check(u.draw([]).help === 'more' && says('more').join() === whole.join() && says('less').every((t, k) => t !== whole[k] && whole[k].toLowerCase().endsWith(t.toLowerCase().replace('!', '.'))), `${id}: Mithu says the whole sentence, or only its end`);
}

console.log(bad.length ? `\n${bad.length} to fix:\n- ${[...new Set(bad)].slice(0, 40).join('\n- ')}` : '\nnothing to fix');
process.exitCode = bad.length ? 1 : 0;
