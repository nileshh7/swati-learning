import { say, playUnit, stopUnit, stopSpeech, loadVoices, setPrivateWords, setWho, sessionLost, prefetch, vlog, sfx, confetti } from './engine.js';
import { LESSONS, EXTRAS, screenLine } from './lessons/index.js';
import { STOPS, STICKERS, MIX, PATH_SAY, splitGame, gamesOf, stopNow, dayState, comeBack, giveStops, tooHard, played as gamePlayed, closed as gameClosed, finishStops, questionsOf, dueOf, alone, mixOf } from './path.js';
import { pic, face, mascot } from './pictures.js';
import { ic, starRow } from './icons.js';

const ISLANDS = [
  { subject: 'Math', art: '#isle-math', name: 'Number Mountain', emoji: '🏔️', color: '#ff8a3d' },
  { subject: 'English', art: '#isle-english', name: 'Word Castle', emoji: '🏰', color: '#7c5cff' },
  { subject: 'Symphonics Ride To Read', art: '#isle-phonics', name: 'Sound Sea', emoji: '🐬', color: '#22a6f2' },
  { subject: 'Hindi', art: '#isle-hindi', name: 'हिंदी बगीचा', emoji: '🌺', color: '#ff5c8a' },
  { subject: 'EVS', art: '#isle-evs', name: 'Nature Jungle', emoji: '🌳', color: '#2fb86b' },
  { subject: 'Handwriting Helper', art: '#isle-writing', name: 'Writing Rainbow', emoji: '🌈', color: '#e0a800' },
  { subject: 'Computer Studies', art: '#isle-computer', name: 'Robot Lab', emoji: '🤖', color: '#5a6b80' },
];
const AVATARS = ['🦁', '🐼', '🐰', '🦄', '🐱', '🐶', '🦋', '🐸'];

const $ = (sel) => document.querySelector(sel);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* the phone's storage is full: the server still gets it */ } },
};

let catalog = {};
// The logged-in player (from the server) and their progress, saved on the server so every
// device shows the same. A local copy is kept in case the server is briefly unreachable.
let profile = null;
let finished = new Set();
let lessonStars = {};
let reports = {};
let review = {}; // her practice list: { lesson: [{ rid, label, skill, day }] }, the questions she got wrong (updateReview)
// The words she has met in the new way of teaching: { word: { ok: [days answered right in English], told: the day it was explained, again: day } }
// (tip: the day of its explanation in the old wording, before 25 Dec 2026).
// Two right days and the word is known: Mithu leaves out its Hindi. resume: adventures left half-way (leftAt).
let words = {};
let resume = {};
let path = {}; // where she is on her path (path.js)
let stories = []; // the stories she made: [{ id, at, title, parts, picks }], the newest last (My book)
const progressData = () => ({ finished: [...finished], lessonStars, reports, review, words, resume, path, stories });
function setProgress(p = {}) {
  finished = new Set(p.finished || []);
  lessonStars = p.lessonStars || {};
  for (const units of Object.values(lessonStars)) for (const u in units) if (units[u] === 1) units[u] = 2; // from before 31 Dec: no finished game has one star now
  reports = p.reports || {};
  review = p.review || {};
  words = p.words || {};
  resume = p.resume || {};
  path = p.path || {};
  stories = p.stories || [];
  giveStops(path); // a game that waited for new stops may have one now
}
const today = () => new Date().toLocaleDateString('en-CA');
const memory = {
  known: (w) => (words[w]?.ok?.length || 0) >= 2,
  seenBefore: (w) => [words[w]?.tip, words[w]?.told, ...(words[w]?.ok || [])].some((d) => d && d !== today()),
  tipHeard: (w) => !!words[w]?.told,
  // Words that come back (a lesson's warmUp): not known yet and not answered right today; got wrong; right once.
  due: (w) => !memory.known(w) && !(words[w]?.ok || []).includes(today()),
  again: (w) => !!words[w]?.again && !words[w].ok?.length,
  once: (w) => words[w]?.ok?.length === 1,
  markTip: (w) => { (words[w] ||= {}).told ||= today(); saveProgress(); },
  right: (list) => {
    for (const w of list) { const e = (words[w] ||= {}); e.ok = [...new Set([...(e.ok || []), today()])].slice(-4); }
    if (list.length) saveProgress();
  },
  wrong: (list) => {
    for (const w of list) { const e = (words[w] ||= {}); e.ok = []; e.again = today(); }
    if (list.length) saveProgress();
  },
};
async function api(path, method = 'GET', body, leaving = false) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000); // on a weak line a request can hang for minutes
  const text = body && JSON.stringify(body);
  const r = await fetch(`/api/${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: text,
    signal: ctl.signal,
    keepalive: leaving && new Blob([text]).size < 60000, // still sent when the page is closed (browsers allow 64 kB)
  }).finally(() => clearTimeout(timer));
  const data = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== 'me') sessionLost();
  if (!r.ok) throw Object.assign(new Error(data.error || `${path}: ${r.status}`), { status: r.status });
  return data;
}
// Her progress is kept on this device first, then sent to the server. A save that does not get
// through stays marked "unsent" here and is sent again (5 s, 10 s, 20 s ... then every minute) until
// it does: on 24 Dec Nginx refused 13 of her saves in a row and only the last one got through.
// base: the server's save count this copy was built on. When she played on another device since, the
// server joins the two copies (accounts.py) and sends back the joined one.
let saveTimer = null;
let retryTimer = null;
let retryMs = 5000;
let saveNo = 0;
let base = 0;
let failing = false;
let sending = false;
const unsentKey = () => `unsent:${profile.id}`;
// On this device only: goes to the server with the next save, when she leaves the app, or at the next start.
function keepHere() {
  if (!profile) return;
  saveNo++;
  store.set(`progress:${profile.id}`, progressData());
  store.set(unsentKey(), { base });
}
function saveProgress() {
  if (!profile) return;
  keepHere();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(sendProgress, 400);
}
async function sendProgress(leaving) {
  if (!profile || sending) return; // one at a time: its answer tells what the next one is built on
  clearTimeout(saveTimer);
  clearTimeout(retryTimer);
  const n = saveNo;
  sending = true;
  try {
    const r = await api(`progress/${profile.id}`, 'PUT', { ...progressData(), saves: base }, leaving === true);
    if (!r.joined) base = r.saves;
    else if (n === saveNo) { // (else: the next send is joined too)
      base = r.saves;
      setProgress(r.joined);
      store.set(`progress:${profile.id}`, progressData());
      vlog({ ev: 'save-joined' });
    }
    store.set(unsentKey(), n === saveNo ? null : { base });
    retryMs = 5000;
    if (n !== saveNo) saveTimer = setTimeout(sendProgress, 400); // she went on while this one was on its way
    if (failing) { failing = false; vlog({ ev: 'save-ok-again' }); }
  } catch (e) {
    if (e.status === 401) return; // logged out: the login page takes over
    store.set(unsentKey(), { base });
    if (!failing) { failing = true; vlog({ ev: 'save-failed', status: e.status || 'network' }); }
    retryTimer = setTimeout(sendProgress, retryMs);
    retryMs = Math.min(retryMs * 2, 60000);
  } finally {
    sending = false;
  }
}
window.addEventListener('online', () => { if (profile && store.get(unsentKey(), null)) sendProgress(); });
async function logout() {
  if (!confirm('Log out on this device? The username and PIN are needed to log in again.')) return;
  await api('logout', 'POST').catch(() => {});
  location.href = '/login';
}

// ---------- helpers ----------
const chapterTitle = (f) => f.replace(/\.pdf$/i, '').replace(/^\d+_/, '').replace(/_+/g, ' ').replace(/\s+-\s+/g, ' – ').trim();
const chapterNum = (f) => parseInt(f, 10) || 0;
const bookTitle = (t) => t.replace(/_/g, ' ').replace(/\bWB\b/, 'Workbook').replace(/^Symphonics\s*/i, '').trim();

function books(subject) {
  const topics = catalog[subject] || {};
  return Object.keys(topics).map((t) => ({
    topic: t,
    chapters: [...topics[t]].map((x) => x.file_name).sort((a, b) => chapterNum(a) - chapterNum(b)),
  }));
}

const speak = say;
const lessonKey = (subject, file) => `${subject}|${file}`;
const totalStars = () => Object.values(lessonStars).reduce((sum, units) => sum + Object.values(units).reduce((a, b) => a + b, 0), 0);
// The mix of a treasure stop is a lesson too, with one part for each treasure stop; its questions are chosen when she
// plays it (renderPlay).
const lessonCache = { [MIX]: { id: 'mix', title: "Mithu's mix", log: true, units: STOPS.filter((s) => s.prizes).map((s) => ({ id: s.id, title: "Mithu's mix", icon: '#star', steps: [] })) } };
async function loadLesson(key) {
  if (LESSONS[key]) lessonCache[key] ??= (await LESSONS[key]()).default;
  return lessonCache[key] || null;
}
// A chapter is done when every adventure in it has stars.
function chapterDone(subject, topic, file) {
  const key = lessonKey(subject, file);
  const lesson = lessonCache[key];
  return !!lesson && lesson.units.every((u) => lessonStars[key]?.[u.id]);
}

function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  window.scrollTo(0, 0);
}

// ---------- me: who is logged in on this device ----------
function renderMe() {
  $('#meAvatar').innerHTML = face(profile.avatar);
  $('#meName').textContent = profile.name;
  $('#meAdmin').classList.toggle('hidden', profile.role !== 'admin');
  show('me');
}

// ---------- admin panel (parents only) ----------
const roleName = (r) => ({ admin: 'Parent (admin)', child: 'Child', guest: 'Guest' }[r] || r);
async function renderAdmin() {
  if (profile.role !== 'admin') { location.hash = '#/'; return; }
  const [users, settings] = await Promise.all([api('users'), api('settings')]);
  const body = $('#adminBody');
  const rows = users.map((u) => `<tr class="${u.disabled ? 'off' : ''}">
      <td class="a-av">${face(u.avatar)}</td>
      <td><b>${esc(u.name)}</b><br><span class="r-q">@${esc(u.id)} · ${roleName(u.role)}${u.disabled ? ' · switched off' : ''}${u.role !== 'guest' && !u.hasPin ? ' · no PIN yet' : ''}</span></td>
      <td class="a-btns">
        <a class="a-btn" href="#/report/${u.id}">${ic('chart')} Report</a>
        ${u.role !== 'guest' ? `<button class="a-btn" data-act="pin" data-id="${u.id}">${ic('key')} PIN</button>` : `<button class="a-btn" data-act="clear" data-id="guest">${ic('x')} Clear</button>`}
        ${u.id !== profile.id ? `<button class="a-btn" data-act="${u.disabled ? 'on' : 'off'}" data-id="${u.id}">${ic('power')} ${u.disabled ? 'Switch on' : 'Switch off'}</button>` : ''}
        ${u.id !== profile.id && u.role !== 'guest' ? `<button class="a-btn" data-act="del" data-id="${u.id}" aria-label="Delete">${ic('x')}</button>` : ''}
      </td></tr>`).join('');
  body.innerHTML = `
    <div class="r-card"><h2>Players</h2><table class="r-table a-table">${rows}</table></div>
    <div class="r-card"><h2>${ic('plus')} Add a player</h2>
      <div class="a-form">
        <label>Name <input id="aName" maxlength="20" placeholder="e.g. Riya"></label>
        <label>Username (for logging in) <input id="aId" maxlength="20" placeholder="e.g. riya" autocapitalize="none"></label>
        <label>PIN (4+ characters; parents 8+) <input id="aPin" type="password" autocomplete="new-password"></label>
        <label>Type <select id="aRole"><option value="child">Child</option><option value="admin">Parent (admin)</option></select></label>
        <div class="a-avatars">${AVATARS.map((a, k) => `<button data-av="${a}" class="${k ? '' : 'picked'}">${face(a)}</button>`).join('')}</div>
        <button id="aAdd" class="btn btn-go btn-small">Add player</button>
        <p id="aMsg" class="r-bad"></p>
      </div></div>
    <div class="r-card"><h2>${ic('smile')} Guest</h2>
      <label class="a-toggle"><input type="checkbox" id="aGuest" ${settings.guest ? 'checked' : ''}> Show "Play as Guest" on the login page</label>
      <p class="r-q">Guests share one Guest profile, cannot see anyone else, and only hear voice that is already recorded.</p></div>
    <div class="r-card"><button id="aLogout" class="btn btn-soft btn-small">${ic('power')} Log out</button></div>`;

  let avatar = AVATARS[0];
  body.querySelectorAll('[data-av]').forEach((b) => {
    b.onclick = () => { avatar = b.dataset.av; body.querySelectorAll('[data-av]').forEach((x) => x.classList.toggle('picked', x === b)); };
  });
  $('#aAdd').onclick = async () => {
    try {
      await api('users', 'POST', { name: $('#aName').value.trim(), id: $('#aId').value.trim().toLowerCase(), secret: $('#aPin').value, role: $('#aRole').value, avatar });
      renderAdmin();
    } catch (e) { $('#aMsg').textContent = e.message; }
  };
  body.querySelectorAll('[data-act]').forEach((b) => {
    b.onclick = async () => {
      const { id, act } = b.dataset;
      const user = users.find((u) => u.id === id);
      try {
        if (act === 'pin') {
          const secret = prompt(`New ${user.role === 'admin' ? 'password' : 'PIN'} for ${user.name}:`);
          if (!secret) return;
          await api(`users/${id}`, 'PUT', { secret });
          alert(`Done. ${user.name} must log in again with the new ${user.role === 'admin' ? 'password' : 'PIN'}.`);
        } else if (act === 'off' || act === 'on') {
          await api(`users/${id}`, 'PUT', { disabled: act === 'off' });
        } else if (act === 'del') {
          if (!confirm(`Delete ${user.name} and ALL their progress? This cannot be undone.`)) return;
          await api(`users/${id}`, 'DELETE');
        } else if (act === 'clear') {
          if (!confirm('Clear all Guest progress?')) return;
          await api('progress/guest', 'PUT', {});
        }
        renderAdmin();
      } catch (e) { alert(e.message); }
    };
  });
  $('#aGuest').onchange = (e) => api('settings', 'PUT', { guest: e.target.checked }).catch((err) => alert(err.message));
  $('#aLogout').onclick = logout;
  show('admin');
}

// ---------- home: her path ----------
// Mithu stands at today's stop, and one big button plays its games one after another (the rules: path.js). The road
// goes up to the horizon, so the first stop is at the bottom. The parent's login opens every stop.
const subjectOf = (g) => ISLANDS.find((x) => g.startsWith(`${x.subject}|`)) || { art: '#star', color: '#e0a800' }; // (the mix has none)
const gameAt = (g) => { const [key, id] = splitGame(g); const u = (lessonCache[key]?.units || []).findIndex((x) => x.id === id); return { key, u, unit: lessonCache[key]?.units[u] }; };
const nameOf = (stop) => (stop.prizes ? 'Treasure' : `Stop ${STOPS.filter((s) => !s.prizes).indexOf(stop) + 1}`);
const stopOpen = (stop) => profile.role === 'admin' || !!path.done?.[stop.id] || (stop === stopNow(path) && dayState(path, today(), stop) === 'play');
// Her last finished stop, when it has something for her notebook that she has not written yet.
const toWrite = () => {
  const last = [...STOPS].reverse().find((s) => path.done?.[s.id]);
  return last?.task && !path.wrote?.[last.id] && stories.some((s) => s.id === last.task.story) ? last : null;
};
let news = null; // the stop she has just finished: Mithu says so when she comes back to the path
const ROAD_X = [50, 76, 50, 24];
const GAP = 172; // from one stop to the next, px
const BESIDE = ['#tree', '#sunflower', '#bush', '#house', '#pine', '#hibiscus', '#rabbit', '#butterfly'];

function renderHome() {
  $('#home .overlay')?.remove();
  $('#chipAvatar').innerHTML = face(profile.avatar);
  $('#hello').textContent = `Hi ${profile.name}!`;
  $('#starCount').textContent = totalStars();
  if (finishStops(path, lessonStars, today()).length) saveProgress(); // the last game of a stop was played on the map
  const now = stopNow(path);
  const state = !now ? 'end' : profile.role === 'admin' ? 'play' : dayState(path, today(), now);
  const last = [...STOPS].reverse().find((s) => path.done?.[s.id]);
  const here = state === 'play' ? now : last;
  const chest = STOPS.find((s) => s.prizes && path.done?.[s.id] && !path.prizes?.[s.id]);
  const todo = toWrite();
  $('#bookBtn').classList.toggle('todo', !!todo);

  // ----- the road -----
  const H = 130 + GAP * (STOPS.length - 1) + 130;
  const x = (k) => ROAD_X[k % 4];
  const y = (k) => H - 130 - GAP * k;
  const bend = (x1, y1, x2, y2) => ` C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}`;
  const way = (to) => `M50 ${H} L50 ${y(0)}${STOPS.slice(1, to + 1).map((s, k) => bend(x(k), y(k), x(k + 1), y(k + 1))).join('')}`;
  const all = way(STOPS.length - 1) + bend(x(STOPS.length - 1), y(STOPS.length - 1), 50, 0);
  const road = $('#road');
  road.innerHTML = `<img class="road-sky" src="backgrounds/park.webp" alt="">
    <div class="road-way" style="height:${H}px">
      <svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="r-edge" d="${all}"/><path class="r-sand" d="${all}"/>${here ? `<path class="r-done" d="${way(STOPS.indexOf(here))}"/>` : ''}<path class="r-dash" d="${all}"/></svg>
      ${STOPS.slice(1).map((s, k) => `<span class="r-by" style="left:${Math.max(x(k), x(k + 1)) > 50 ? 15 : 85}%;top:${(y(k) + y(k + 1)) / 2}px">${pic(BESIDE[k % BESIDE.length])}</span>`).join('')}
      ${STOPS.map((s, k) => {
    const done = path.done?.[s.id];
    const sticker = STICKERS[path.prizes?.[s.id]]?.[0];
    return `<button class="stop ${done ? 'done' : s === now && state === 'play' ? 'now' : 'later'}${s.prizes ? ' chest' : ''}" data-stop="${s.id}" style="left:${x(k)}%;top:${y(k)}px" aria-label="${nameOf(s)}">
          <span class="s-dot">${s.prizes ? pic(sticker || '#isle-treasure') : nameOf(s).slice(5)}${done ? ic('star', 'lit') : s !== now && !stopOpen(s) ? ic('lock') : ''}</span>
          <span class="s-games">${gamesOf(path, s, lessonStars).map(({ g }) => pic(subjectOf(g).art)).join('')}</span></button>`;
  }).join('')}
      ${here ? `<span class="r-mithu ${x(STOPS.indexOf(here)) > 50 ? 'left' : ''}" style="left:${x(STOPS.indexOf(here))}%;top:${y(STOPS.indexOf(here))}px">${mascot(state === 'play' ? 'point' : 'cheer')}</span>` : ''}
    </div>`;
  road.querySelectorAll('.stop').forEach((b) => {
    const stop = STOPS.find((s) => s.id === b.dataset.stop);
    b.onclick = () => {
      if (stop === now && stopOpen(stop) && profile.role !== 'admin') { $('#today .t-play').click(); return; }
      if (stopOpen(stop)) { location.hash = `#/stop/${stop.id}`; return; }
      if (stop === now && state === 'more') { acts.more(); return; } // she asks for one more by tapping it
      b.classList.remove('shake');
      void b.offsetWidth;
      b.classList.add('shake');
      speak(PATH_SAY.first);
    };
  });

  // ----- today -----
  const card = $('#today');
  const button = (act, html, cls = 'btn-soft') => `<button class="btn ${cls} ${act === 'play' ? 't-play' : ''}" data-act="${act}">${html}</button>`;
  const games = state === 'play' ? gamesOf(path, now, lessonStars) : [];
  const k = games.findIndex((x) => !x.done);
  const begun = k > 0 || (k === 0 && !!resume[games[0].g.replace(/:([^:]*)$/, '|$1')]);
  card.innerHTML = chest ? `<b class="t-name">You found the treasure!</b>${button('chest', 'Open it!', 'btn-go')}`
    : state === 'play' ? `<b class="t-name">${nameOf(now)}</b>
      <div class="t-games">${games.map(({ g, done }, j) => `<span class="t-game${done ? ' done' : j === k ? ' now' : ''}" style="--c:${subjectOf(g).color}">${pic(gameAt(g).unit?.icon || '#star')}<small>${gameAt(g).unit?.title || ''}</small>${done ? `<i>${ic('check')}</i>` : ''}</span>`).join('')}</div>
      ${button('play', `${begun ? 'Go on' : 'Play'} ${ic('play')}`, 'btn-go')}`
      : `<b class="t-name">${state === 'end' ? 'New stops are coming soon!' : 'Well done!'}</b>
      <div class="t-more">${todo ? button('book', `${pic('#notebook')} Write my story`, 'btn-go') : button('book', `${pic('#book-open')} My book`)}
      ${state === 'more' ? button('more', `One more stop ${ic('play')}`) : button('map', `${ic('map')} All games`)}</div>`;
  const acts = {
    chest: () => openChest(chest),
    play: () => { location.hash = `#/go/${now.id}/${k}`; },
    more: () => { path.more = today(); saveProgress(); renderHome(); },
    book: () => { location.hash = '#/book'; },
    map: () => { location.hash = '#/map'; },
  };
  card.querySelectorAll('[data-act]').forEach((b) => { b.onclick = acts[b.dataset.act]; });

  show('home');
  prefetch(Object.values(PATH_SAY));
  road.querySelector('.r-mithu')?.scrollIntoView({ block: 'center' });
  if (news) { // (at any other time he is quiet here: a browser may refuse sound before her first tap)
    news = null;
    sfx.win();
    confetti();
    if (!chest) speak(now?.prizes ? PATH_SAY.open : PATH_SAY.done);
  }
}

// The games of one stop: to play them once more, and for the parent to look at any stop.
function renderStop(id) {
  const stop = STOPS.find((s) => s.id === id);
  if (!stop || !stopOpen(stop)) { location.replace('#/'); return; }
  $('#chapter').style.setProperty('--island', '#e0a800');
  $('#chapterTitle').textContent = nameOf(stop);
  $('#chapterEmoji').innerHTML = pic(stop.prizes ? '#isle-treasure' : '#isle-ladder');
  const list = $('#units');
  list.innerHTML = '';
  gamesOf(path, stop, lessonStars).forEach(({ g, back, done }, k) => {
    const { key, unit } = gameAt(g);
    const el = document.createElement('button');
    el.className = `node unit${done ? ' done' : ''}`;
    el.style.setProperty('--k', k);
    el.innerHTML = `<span class="dot">${pic(unit?.icon || '#star')}</span><span class="card">${unit?.title || g}${back ? ' <small class="note">Once more</small>' : ''}<small>${starRow(lessonStars[key]?.[unit?.id] || 0)}</small></span>`;
    el.onclick = () => { location.hash = `#/go/${stop.id}/${k}`; };
    list.appendChild(el);
  });
  show('chapter');
}

function renderGo(id, k) {
  const stop = STOPS.find((s) => s.id === id);
  const games = stop && stopOpen(stop) ? gamesOf(path, stop, lessonStars) : [];
  if (!games[k]) { location.replace('#/'); return; }
  const { key, u } = gameAt(games[k].g);
  const again = !!path.done?.[id];
  return renderPlay({ key, home: again || stop !== stopNow(path) ? `#/stop/${id}` : '#/' }, u, { stop, game: games[k], again, first: !again && games.every((x) => !x.done) });
}

// The treasure: three boxes with a sticker in each; the one she picks is hers.
function openChest(stop) {
  const over = document.createElement('div');
  over.className = 'overlay done';
  over.innerHTML = `<div class="done-card"><div class="done-buddy">${mascot('clap')}</div><h2>Pick a box!</h2>
    <div class="boxes">${[...stop.prizes].sort(() => Math.random() - 0.5).map((s) => `<button data-prize="${s}" aria-label="Box">${pic('#gift')}</button>`).join('')}</div>
    <div class="done-actions"></div></div>`;
  $('#home').appendChild(over);
  speak(PATH_SAY.treasure);
  const boxes = over.querySelectorAll('.boxes button');
  boxes.forEach((b) => {
    b.onclick = async () => {
      if (path.prizes?.[stop.id]) return;
      const [picture, line] = STICKERS[b.dataset.prize];
      (path.prizes ||= {})[stop.id] = b.dataset.prize;
      saveProgress();
      boxes.forEach((o) => o.classList.add(o === b ? 'open' : 'faded'));
      b.innerHTML = pic(picture);
      over.querySelector('h2').textContent = line;
      sfx.win();
      confetti();
      over.querySelector('.done-actions').innerHTML = `<button class="btn btn-go">My book ${ic('play')}</button>`;
      over.querySelector('.done-actions button').onclick = () => { location.hash = '#/book'; };
      await speak(line);
      if (over.isConnected) speak(PATH_SAY.inBook);
    };
  });
}

// ---------- my book: her stickers and her stories in big letters, to read, hear and copy ----------
let reading = 0;
function renderBook() {
  const todo = toWrite();
  const text = (t) => esc(t);
  const shelf = STOPS.filter((s) => s.prizes).map((s) => STICKERS[path.prizes?.[s.id]]?.[0]);
  const mine = [...stories].reverse();
  const task = todo && mine.find((s) => s.id === todo.task.story);
  const body = $('#bookBody');
  body.innerHTML = `<div class="b-stickers">${[...shelf, ...Array(Math.max(0, 4 - shelf.length)).fill(null)].map((s) => `<span class="b-sticker${s ? ' got' : ''}">${s ? pic(s) : '?'}</span>`).join('')}</div>
    ${mine.map((s) => `<article class="b-story" data-at="${esc(s.at)}">
      ${s === task ? `<p class="b-task">${pic('#notebook')} ${text(todo.task.text)}</p>` : ''}
      <h2>${text(s.title)}</h2>
      ${s.parts.map((p) => `<div class="b-part"><span class="b-pics">${[].concat(p.pic || []).map((x) => pic(x)).join('')}</span><div>${p.label ? `<b>${text(p.label)}</b>` : ''}${p.lines.map((l) => `<p class="b-line">${text(l)}</p>`).join('')}</div></div>`).join('')}
      <div class="done-actions"><button class="btn btn-soft b-read">${ic('speaker')} Read to me</button>${s === task ? `<button class="btn btn-go b-wrote">I wrote it! ${ic('check')}</button>` : ''}</div>
    </article>`).join('') || `<div class="b-story b-empty">${pic('#book-open')}<p>Your stories will be here!</p></div>`}`;
  body.querySelectorAll('.b-story').forEach((card) => {
    const read = card.querySelector('.b-read');
    if (read) {
      read.onclick = async () => {
        const my = ++reading;
        body.querySelectorAll('.b-line.now').forEach((el) => el.classList.remove('now'));
        for (const el of card.querySelectorAll('.b-line')) {
          el.classList.add('now');
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          await speak(el.textContent);
          el.classList.remove('now');
          if (my !== reading) return;
        }
      };
    }
    const wrote = card.querySelector('.b-wrote');
    if (wrote) {
      wrote.onclick = () => {
        (path.wrote ||= {})[todo.id] = today();
        saveProgress();
        reading++;
        renderBook();
        sfx.win();
        confetti();
        speak(PATH_SAY.wrote);
      };
    }
  });
  show('book');
}

// ---------- map: all games ----------
function renderMap() {
  const wrap = $('#islands');
  wrap.innerHTML = '';
  ISLANDS.forEach((isl, i) => {
    const all = books(isl.subject).flatMap((b) => b.chapters.map((c) => [isl.subject, b.topic, c]));
    if (!all.length) return;
    const done = all.filter((a) => chapterDone(...a)).length;
    const el = document.createElement('button');
    el.className = 'island';
    el.style.background = isl.color;
    el.innerHTML = `
      <span class="emoji">${pic(isl.art || isl.emoji, 'pic isle')}</span>
      <span class="name">${isl.name}</span>
      <span class="sub">${isl.subject === 'Symphonics Ride To Read' ? 'Phonics' : isl.subject}</span>
      <div class="progress"><i style="width:${(done / all.length) * 100}%"></i></div>`;
    el.onclick = () => { location.hash = `#/island/${i}`; };
    wrap.appendChild(el);
  });
  show('map');
}

// ---------- island ----------
function renderIsland(i, b = 0) {
  const isl = ISLANDS[i];
  if (!isl) { location.hash = '#/'; return; }
  const list = books(isl.subject);
  const book = list[b] || list[0];
  b = list.indexOf(book);
  const screen = $('#island');
  screen.style.setProperty('--island', isl.color);
  $('#islandTitle').textContent = isl.name;
  $('#islandEmoji').innerHTML = pic(isl.art || isl.emoji);

  const extras = $('#extras');
  extras.innerHTML = '';
  (EXTRAS[isl.subject] || []).forEach((x) => {
    const el = document.createElement('button');
    el.className = 'extra-card';
    el.innerHTML = `<span class="x-icon">${pic(x.icon)}</span><span class="x-text"><b>${x.title}</b><small>${x.sub}</small></span><span class="x-go">${ic('play')}</span>`;
    el.onclick = () => { location.hash = `#/x/${i}/${x.id}`; };
    extras.appendChild(el);
  });

  const tabs = $('#bookTabs');
  tabs.innerHTML = '';
  if (list.length > 1) {
    list.forEach((bk, j) => {
      const t = document.createElement('button');
      t.innerHTML = `${pic('📘')} ${bookTitle(bk.topic)}`;
      t.classList.toggle('on', j === b);
      t.onclick = () => { location.replace(`#/island/${i}/${j}`); };
      tabs.appendChild(t);
    });
  }

  const levels = $('#levels');
  levels.innerHTML = '';
  book.chapters.forEach((f, c) => {
    const done = chapterDone(isl.subject, book.topic, f);
    const game = !!LESSONS[lessonKey(isl.subject, f)];
    const el = document.createElement('button');
    el.className = 'node' + (done ? ' done' : '') + (game ? ' game' : ' soon');
    el.style.setProperty('--k', c);
    el.innerHTML = `<span class="dot">${chapterNum(f) || c + 1}</span>
      <span class="card">${chapterTitle(f)}<small class="note">${game ? `${ic('game')} Adventure` : `${ic('soon')} Coming soon`}${done ? ` · ${ic('star', 'lit')}` : ''}</small></span>`;
    el.onclick = () => {
      if (game) location.hash = `#/chapter/${i}/${b}/${c}`;
      else speak('This adventure is coming soon!');
    };
    levels.appendChild(el);
  });
  show('island');
}

// ---------- chapter: adventure path ----------
// A lesson is either a book chapter (#/chapter/i/b/c) or an island extra (#/x/i/id).
function chapterRef(i, b, c) {
  const isl = ISLANDS[i];
  const book = isl && books(isl.subject)[b];
  const file = book && book.chapters[c];
  if (!file) return null;
  const path = `${i}/${b}/${c}`;
  return { isl, key: lessonKey(isl.subject, file), home: `#/chapter/${path}`, play: (u) => `#/play/${path}/${u}` };
}
function extraRef(i, id) {
  const isl = ISLANDS[i];
  if (!isl || !(EXTRAS[isl.subject] || []).some((x) => x.id === id)) return null;
  return { isl, key: lessonKey(isl.subject, id), home: `#/x/${i}/${id}`, play: (u) => `#/xplay/${i}/${id}/${u}` };
}
// Children open the adventures one after another; the parent (admin) can open every one to check it. A part with
// needs opens when that part is done (null: at once), and the parts after it do not wait for it.
const unitOpen = (lesson, key, u) => {
  const got = lessonStars[key] || {};
  const { id, needs } = lesson.units[u];
  if (profile?.role === 'admin' || got[id]) return true;
  if (needs !== undefined) return !needs || !!got[needs];
  const before = lesson.units.slice(0, u).reverse().find((x) => x.needs === undefined);
  return !before || !!got[before.id];
};

async function renderChapter(ref) {
  const lesson = ref && await loadLesson(ref.key);
  if (!lesson) { location.hash = '#/'; return; }
  $('#chapter').style.setProperty('--island', ref.isl.color);
  $('#chapterTitle').textContent = lesson.title;
  $('#chapterEmoji').innerHTML = pic(ref.isl.art || ref.isl.emoji);

  const list = $('#units');
  list.innerHTML = '';
  const got = lessonStars[ref.key] || {};
  let next = null;
  lesson.units.forEach((unit, u) => {
    const open = unitOpen(lesson, ref.key, u);
    const stars = got[unit.id] || 0;
    if (open && !stars && next === null) next = u;
    const go = open && leftAt(ref.key, unit) ? 'Go on' : next === u ? 'Play' : ''; // Go on: she left it half-way
    const el = document.createElement('button');
    el.className = 'node unit' + (stars ? ' done' : '') + (open ? '' : ' locked') + (next === u ? ' next' : '') + (go ? ' has-go' : '');
    el.style.setProperty('--k', u);
    el.innerHTML = `<span class="dot">${open ? pic(unit.icon) : ic('lock')}</span>
      <span class="card">${unit.title}<small>${starRow(stars)}</small></span>
      ${go ? `<span class="go">${go} ${ic('play')}</span>` : ''}`;
    el.onclick = () => {
      if (!open) { speak('Finish the adventure before this one to open it!'); return; }
      location.hash = ref.play(u);
    };
    list.appendChild(el);
  });
  show('chapter');
  // Every line this screen can say gets recorded ahead, so the next adventure's name never waits.
  prefetch([...lesson.units, null].map((un) => screenLine(lesson, un)));
  speak(screenLine(lesson, lesson.units[next]));
  list.querySelector('.next')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

// A lesson she left half-way goes on where she stopped. resume has her page and all she had done until then (keptAt()
// in engine.js), of: how many pages the lesson had, start: when she began it. (Until 25 Dec 2026 only the page number,
// and only in stories.) When the lesson has changed since, a story goes on at that sentence; another begins again.
function leftAt(key, unit) {
  const r = resume[`${key}|${unit.id}`];
  const left = typeof r === 'number' ? { at: r } : r;
  if (!left || left.of === unit.steps.length) return left || null;
  return unit.steps.some((st) => st.startHere) ? { ...left, log: (left.log || []).map(({ n, ...e }) => e) } : null;
}

// The questions before a game (extra: not a page of the lesson): up to 3 she got wrong before, the oldest first, and a
// few quick ones about b and d. A Reading Ladder day asks her ladder mistakes. The first game of a stop on her path
// (everything) asks her mistakes of all lessons; `room`: how many still fit.
let questions = null; // every question that can stand alone (path.js), made when all lessons are there
const askAlone = () => (questions ??= questionsOf(lessonCache));
function warmUp(key, lesson, unit, everything = false, room = 3) {
  if (!everything && !lesson.track) return [];
  const has = new Set(unit.steps.map((st) => st.rid));
  const due = dueOf(everything ? review : { [key]: review[key] || [] }, askAlone(), has).slice(0, room);
  const pool = lessonCache['English|reading-ladder'].drill;
  const ladderDay = lesson.drill && lesson.units.indexOf(unit) >= pool.from;
  due.forEach((q) => has.add(q.step.rid));
  const drill = pool.steps.filter((st) => !has.has(st.rid)).sort(() => Math.random() - 0.5)
    .slice(0, ladderDay ? pool.perSession : everything ? room - due.length : 0).map((step) => ({ key: 'English|reading-ladder', step }));
  if (!due.length && !drill.length) return [];
  return [
    {
      // The boy runs on a moving track while clouds drift past, then the questions start by themselves.
      type: 'teach', bg: 'run', auto: true, extra: true,
      scene: [
        { id: 'c1', e: '☁️', x: 78, y: 16, s: 13, p: 1, anim: 'drift' },
        { id: 'c2', e: '☁️', x: 24, y: 11, s: 9, p: 1, anim: 'drift-slow' },
        { id: 'r', e: '🏃', x: 50, y: 50, s: 42, p: 1, anim: 'run' },
      ],
      beats: [{ say: due.length ? PATH_SAY.warm : PATH_SAY.letters, wait: 1200 }],
    },
    ...[...due, ...drill].map((q) => ({ ...alone(q), review: true, extra: true })),
  ];
}
// A miss goes on the practice list, at its end; a first-try success takes it off.
function updateReview(key, { rid, label, skill, ok }) {
  if (!askAlone().has(rid)) return;
  const list = (review[key] || []).filter((r) => r.rid !== rid);
  if (!ok) list.push({ rid, label, skill, day: today() });
  if (list.length || review[key]) review[key] = list.slice(-30);
}
// Once, for her first stop: what she got wrong in the games before there was a path, and not right since.
function oldMistakes() {
  if (path.since) return;
  path.since = today();
  for (const [key, runs] of Object.entries(reports)) {
    const last = new Map(runs.flatMap((r) => r.log.filter((e) => e.rid).map((e) => [e.rid, { ...e, day: isoDay(new Date(r.date)) }])));
    const had = new Map((review[key] || []).map((r) => [r.rid, r]));
    const list = [...last.values()].filter((e) => !e.ok && askAlone().has(e.rid)).map(({ rid, label, skill, day }) => ({ rid, label, skill, day }));
    if (list.length || had.size) review[key] = [...[...had.values()].filter((r) => !last.has(r.rid)), ...list];
  }
}

// trip: she plays it on her path: { stop, game, first: nothing of the stop is played yet, again: the stop is done, she
// plays it once more }.
async function renderPlay(ref, u, trip = null) {
  const lesson = ref && await loadLesson(ref.key);
  let unit = lesson?.units[u];
  if (!unit || !(trip || unitOpen(lesson, ref.key, u))) { location.replace(ref ? ref.home : '#/'); return; }
  show('play');
  const resumeKey = `${ref.key}|${unit.id}`;
  if (ref.key === MIX) unit = { ...unit, steps: mixOf(trip.stop, { review, questions: askAlone(), without: new Set((resume[resumeKey]?.log || []).map((e) => e.rid)) }) };
  const left = leftAt(ref.key, unit);
  // A new start of a story part first asks a few words of the parts before it, after its first page.
  const back = left || !lesson.warmUp ? [] : lesson.warmUp(unit, { done: (id) => !!lessonStars[ref.key]?.[id], memory }).map((st) => ({ ...st, extra: true }));
  const warm = left || ref.key === MIX ? [] : warmUp(ref.key, lesson, unit, !!trip?.first, 3 - back.length);
  const played = { ...unit, steps: [...warm, ...(back.length ? [unit.steps[0], ...back, ...unit.steps.slice(1)] : unit.steps)] };
  // Her place, and the report of this session: one entry, kept up to date page by page, also when she goes on
  // another day. (Lessons without skills or levels have stars only.)
  const start = left?.start || new Date().toISOString();
  const opened = Date.now();
  let missed = 0;
  const keep = ({ at = 0, stars, log, tooHard, hiShare, hiPress, free, talkMs, picks }) => {
    if (at > 0) resume[resumeKey] = { at, of: unit.steps.length, start, log, free, talkMs, hiPress, ...(Object.keys(picks).length && { picks }) }; else delete resume[resumeKey];
    if (!(lesson.levels || lesson.track || lesson.log) || !log.length) return;
    const run = { start, date: new Date().toISOString(), unit: unit.title, log, tooHard, ...(!stars && { quit: true }), ...(hiShare && { hiShare, hiPress }) };
    reports[ref.key] = [...(reports[ref.key] || []).filter((r) => r.start !== start), run].slice(lesson.track ? -40 : -10);
  };
  const stopDone = () => { news = finishStops(path, lessonStars, today()).pop() || news; };
  // On the path: is a game of this stop still to be played?
  const more = () => (trip && !path.done?.[trip.stop.id] ? gamesOf(path, trip.stop, lessonStars).findIndex((x) => !x.done) : -1);
  const result = await playUnit($('#play'), played, {
    name: profile.name,
    avatar: face(profile.avatar),
    hasNext: u + 1 < lesson.units.length,
    onExit: () => history.back(),
    memory,
    left,
    picks: stories.filter((s) => s.id === unit.story).pop()?.picks, // what she chose for this story before
    runs: reports[ref.key], // how she did in this lesson until now (unit.draw)
    endButtons: trip && (() => (more() >= 0 ? [[`${ic('map')} Path`, 'map', 'btn-soft'], [`Next ${ic('play')}`, 'next']] : [[`${trip.again ? 'OK' : 'Finish'} ${ic('check')}`, 'map']])),
    onAnswer: (entry) => {
      if (!entry.ok) missed++;
      updateReview(entry.home || ref.key, entry);
      // A quick check: the game that teaches what she did not know comes to her path.
      const teach = !entry.ok && unit.steps.find((st) => st.rid === entry.rid)?.leads;
      if (teach) comeBack(path, teach, (trip?.stop || stopNow(path))?.id);
    },
    onPlace: (now) => { keep(now); keepHere(); },
    onQuit: (now) => {
      keep(now);
      // Closed after a real try, not at once: the second time the path goes on without this game.
      if (trip && !trip.game.done && !path.done?.[trip.stop.id] && (missed > 1 || Date.now() - opened > 45000)) { gameClosed(path, trip.game, trip.stop); stopDone(); }
      saveProgress();
    },
    onStory: (story) => { stories = [...stories.filter((s) => s.at !== start), { ...story, at: start }].slice(-12); keepHere(); },
    // Stars and the report are kept the moment the adventure ends (before Map / Next), so closing the
    // lesson on the "Adventure complete" screen does not lose them.
    onDone: (all) => {
      lessonStars[ref.key] ??= {};
      lessonStars[ref.key][unit.id] = Math.max(all.stars, lessonStars[ref.key][unit.id] || 0);
      keep(all);
      if (trip && !path.done?.[trip.stop.id]) { gamePlayed(path, trip.game, trip.stop, tooHard(all)); stopDone(); }
      saveProgress();
      const times = (reports[ref.key] || []).filter((r) => !r.quit && r.unit === unit.title && isoDay(new Date(r.date)) === today()).length;
      return times >= 2 ? PATH_SAY.enough : undefined;
    },
  });
  if (!result) return;
  if (trip) location.replace(result.choice === 'next' ? `#/go/${trip.stop.id}/${more()}` : ref.home);
  else location.replace(result.choice === 'next' ? ref.play(u + 1) : ref.home);
}

// ---------- parent report ----------
const esc = (t) => String(t ?? '').replace(/ ([.,!?])/g, '$1').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const pct = (ok, n) => (n ? Math.round((ok / n) * 100) : 0);
// All she answered of one lesson, also in the warm-up of another one (home: the lesson a question belongs to).
const answersOf = (reports, key) => Object.entries(reports).flatMap(([k, runs]) => runs.flatMap((r) => r.log.filter((x) => (x.home || k) === key).map((x) => [r.date, x])))
  .sort((a, b) => a[0].localeCompare(b[0])).map(([, x]) => x);
// Her path: where she is, what comes back, and the stories she made.
function pathCard(d) {
  const { path = {}, stories = [], review = {}, lessonStars = {} } = d;
  const now = stopNow(path);
  const date = (day) => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const title = (g) => gameAt(g).unit?.title || g;
  const rows = STOPS.map((s) => `<li class="${path.done?.[s.id] ? 'done' : ''}">${path.done?.[s.id] ? ic('check', 'good') : ic('ring', 'dim')} <b>${nameOf(s)}</b>${path.done?.[s.id] ? ` · ${date(path.done[s.id])}` : s === now ? ' · she is here' : ''}<br>
    <span class="r-q">${gamesOf(path, s, lessonStars).map(({ g, back }, k, all) => { const { key, unit } = gameAt(g); const n = lessonStars[key]?.[unit?.id]; return `<span class="r-game">${esc(title(g))}${back ? ' (once more)' : ''}${n ? ` ${starRow(n)}` : ''}${k < all.length - 1 ? ' ·' : ''}</span>`; }).join(' ')}</span></li>`).join('');
  const waits = (path.again || []).filter((a) => !a.ok).map((a) => { const at = STOPS.find((s) => s.id === a.at); return `<li>${esc(title(a.g))} · ${at ? nameOf(at) : 'waits for new stops'}</li>`; }).join('');
  const stuck = Object.keys(path.stuck || {}).map((g) => `<li>${esc(title(g))}</li>`).join('');
  const practice = Object.values(review).flat().filter((r) => askAlone().has(r.rid)).map((r) => `<li>${esc(r.label)}</li>`).join('');
  const told = [...stories].reverse().slice(0, 4).map((s) => `<h4>${esc(s.title)} <span class="r-q">${new Date(s.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</span></h4><blockquote class="r-story">${s.parts.flatMap((p) => p.lines).map(esc).join(' ')}</blockquote>`).join('');
  return `<div class="r-card">
    <h2>${pic('#isle-ladder')} Her path</h2>
    <ul class="r-days r-path">${rows}</ul>
    ${stuck ? `<h3>Still too hard: please play these together with her</h3><ul class="r-miss">${stuck}</ul>` : ''}
    ${waits ? `<h3>Games that were too hard and come back</h3><ul class="r-miss">${waits}</ul>` : ''}
    <h3>Questions that come back in the warm-up</h3>${practice ? `<ul class="r-miss">${practice}</ul>` : `<p>None! ${ic('star', 'lit')}</p>`}
    ${told ? `<h3>Stories she made</h3>${told}` : ''}
  </div>`;
}
function trackCard(key, lesson, d) {
  const { reports = {}, lessonStars = {} } = d;
  const runs = reports[key] || [];
  const all = answersOf(reports, key);
  const got = lessonStars[key] || {};
  const days = lesson.units.map((un) => `<li class="${got[un.id] ? 'done' : ''}">${got[un.id] ? ic('check', 'good') : ic('ring', 'dim')} ${esc(un.title)} ${got[un.id] ? starRow(got[un.id]) : ''}</li>`).join('');
  const skillRows = Object.entries(lesson.skills).map(([sk, name]) => {
    const items = all.filter((x) => x.skill === sk);
    const ok = items.filter((x) => x.ok).length;
    const p = pct(ok, items.length);
    const [cls, status] = !items.length ? ['skip', `${ic('ring')} Not started`] : p >= 90 ? ['good', `${ic('dot')} Strong`] : p >= 60 ? ['mid', `${ic('dot')} Getting there`] : ['bad', `${ic('dot')} Needs practice`];
    return `<tr class="${cls}"><td>${esc(name)}</td><td>${items.length ? `${ok} / ${items.length} (${p}%)` : '–'}</td><td>${status}</td></tr>`;
  }).join('');
  const bd = (ch) => {
    const items = all.filter((x) => x.skill === 'bd' && x.want === ch);
    return items.length ? `${ch}: ${items.filter((x) => x.ok).length} / ${items.length} right first time` : `${ch}: not tried yet`;
  };
  const last = runs[runs.length - 1];
  const misses = last ? last.log.filter((x) => !x.ok && (x.home || key) === key).map((x) => `<li><span class="r-q">${esc(x.label || x.prompt)}</span><br>
    She chose: <b class="r-bad">${esc(x.first ?? '?')}</b> · Correct: <b class="r-good">${esc(x.want ?? '')}</b></li>`).join('') : '';
  return `<div class="r-card">
    <h2>${pic('🪜')} ${esc(lesson.title)}</h2>
    <p class="r-date">${runs.length ? `Last session: ${esc(last.unit)}, ${new Date(last.date).toLocaleString()} · ${runs.length} session${runs.length > 1 ? 's' : ''} so far` : 'Not started yet'}</p>
    <h3>Skills (first try right)</h3>
    <table class="r-table"><tr><th>Skill</th><th>Right first time</th><th>Result</th></tr>${skillRows}</table>
    <p class="r-bd">b and d: ${esc(bd('b'))} · ${esc(bd('d'))}</p>
    <h3>Days</h3><ul class="r-days">${days}</ul>
    ${last ? `<h3>Mistakes in the last session</h3>${misses ? `<ul class="r-miss">${misses}</ul>` : `<p>No mistakes! ${ic('star', 'lit')}</p>`}` : ''}
  </div>`;
}

// Homework: the units, skills, what she said when speaking, and the stories she told.
function homeworkCard(key, lesson, d) {
  const runs = (d.reports || {})[key] || [];
  const all = answersOf(d.reports || {}, key);
  const got = (d.lessonStars || {})[key] || {};
  const units = lesson.units.map((un) => `<li class="${got[un.id] ? 'done' : ''}">${got[un.id] ? ic('check', 'good') : ic('ring', 'dim')} ${esc(un.title)} ${got[un.id] ? starRow(got[un.id]) : ''}</li>`).join('');
  const skills = Object.entries(lesson.skills).map(([sk, name]) => {
    const items = all.filter((x) => x.skill === sk);
    const ok = items.filter((x) => x.ok).length;
    return items.length ? `<tr><td>${esc(name)}</td><td>${ok} / ${items.length} (${pct(ok, items.length)}%)</td></tr>` : '';
  }).join('');
  // Each answer with a kept clip (7 days) can be played, and marked when Mithu heard it wrong.
  const said = all.filter((x) => x.skill === 'speak').slice(-20).reverse().map((x) => `<li><span class="r-q">${esc(x.label)}</span><br>
    She said: <b class="${x.ok ? 'r-good' : 'r-bad'}">${esc(x.first ?? '-')}</b>${x.ok ? '' : ` · Wanted: <b class="r-good">${esc(x.want ?? '')}</b>`}
    ${x.clip ? `<span class="r-clip" data-clip="${esc(x.clip)}"><button class="a-btn r-play">${ic('play')} Listen</button><button class="a-btn r-mark">${ic('x')} Heard wrong</button></span>` : ''}</li>`).join('');
  // The sentences she built piece by piece (full sentences are what her teacher asks for most): the latest
  // go at each. `first` holds the question and the wrong piece she put there first ("Where? a gift").
  const made = new Map();
  for (const x of all) if (x.skill === 'sentence') { made.delete(x.want); made.set(x.want, x); }
  const sentences = [...made.values()].slice(-12).reverse().map((x) => {
    const [, asked, put] = /^(.*\?) (.+)$/.exec(x.first || '') || [];
    return `<li><b>${esc(x.want)}</b><br>${x.ok ? '<span class="r-good">Right at once</span>' : `<span class="r-bad">Needed help</span>${asked ? ` · at "${esc(asked)}" she first put "${esc(put)}"` : ''}`}</li>`;
  }).join('');
  const stories = runs.map((r) => r.log.filter((x) => x.skill === 'story' && x.first)).filter((l) => l.length).slice(-3).reverse()
    .map((l) => `<blockquote class="r-story">${l.map((x) => esc(x.first)).join(' ')}</blockquote>`).join('');
  // The new way of teaching: how much of Mithu's talk was Hindi (it should go down), and her words.
  const hindi = runs.filter((r) => r.hiShare !== undefined).slice(-5).reverse().map((r) => `<li>${esc(r.unit)}, ${new Date(r.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}:
    <b>${r.hiShare}% Hindi</b>${r.hiPress ? ` · Hindi button ${r.hiPress} time${r.hiPress > 1 ? 's' : ''}` : ''}${r.quit ? ' · not finished' : ''}</li>`).join('');
  const w = d.words || {};
  const knownWords = Object.keys(w).filter((k) => (w[k].ok || []).length >= 2);
  const againWords = Object.keys(w).filter((k) => w[k].again && !(w[k].ok || []).length);
  return `<div class="r-card">
    <h2>${pic('📝')} ${esc(lesson.title)}</h2>
    <ul class="r-days">${units}</ul>
    ${skills ? `<h3>Right first time</h3><table class="r-table"><tr><th>Skill</th><th>First try right</th></tr>${skills}</table>` : ''}
    ${sentences ? `<h3>Sentences she made</h3><ul class="r-miss">${sentences}</ul>` : ''}
    ${said ? `<h3>What she said</h3><ul class="r-miss">${said}</ul>` : ''}
    ${stories ? `<h3>Her stories</h3>${stories}` : ''}
    ${hindi ? `<h3>Mithu's Hindi (should go down)</h3><ul class="r-miss">${hindi}</ul>` : ''}
    ${knownWords.length ? `<h3>English words she knows (no Hindi needed)</h3><p>${knownWords.map(esc).join(', ')}</p>` : ''}
    ${againWords.length ? `<h3>Words to practise</h3><p>${againWords.map(esc).join(', ')}</p>` : ''}
  </div>`;
}

// Day of activity from the voice diary on the server: sessions, times, mistakes, voice.
const unitTitle = (id) => {
  for (const lesson of Object.values(lessonCache)) {
    const u = lesson?.units.find((x) => x.id === id);
    if (u) return u.title;
  }
  return id;
};
const isoDay = (d) => d.toLocaleDateString('en-CA');
async function activityCard(who, day) {
  let a;
  try { a = await api(`activity?who=${who.id}&day=${day}`); } catch { return ''; }
  const d = new Date(`${day}T12:00:00`);
  const step = (n) => { const x = new Date(d); x.setDate(x.getDate() + n); return isoDay(x); };
  const today = isoDay(new Date());
  const nav = `<div class="r-daynav"><a href="#/report/${who.id}/${step(-1)}">${ic('back')}</a>
    <b>${d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</b>
    ${day < today ? `<a href="#/report/${who.id}/${step(1)}">${ic('play')}</a>` : '<span></span>'}</div>`;
  if (!a.questions && !a.sessions.length) return `<div class="r-card"><h2>${ic('calendar')} Activity</h2>${nav}<p>No games played on this day.</p></div>`;
  const sessions = a.sessions.map((s) => `<li><b>${s.start}</b> · ${esc(unitTitle(s.unit))} · ${s.questions} question${s.questions === 1 ? '' : 's'}${s.wrong ? `, ${s.wrong} needed another try` : ''}
    · ${s.stars ? starRow(s.stars) : 'not finished'} · ${s.minutes} min</li>`).join('');
  const mistakes = a.mistakes.map((m) => `<li>${m.time} · ${esc(m.label)} <span class="r-q">(${m.tries} wrong, ${m.seconds} s)</span></li>`).join('');
  const slow = a.slowest.map((m) => `<li>${m.seconds} s · ${esc(m.label)}</li>`).join('');
  return `<div class="r-card">
    <h2>${ic('calendar')} Activity</h2>${nav}
    <p class="r-stats"><span>${ic('game')} ${a.questions} question${a.questions === 1 ? '' : 's'}</span><span>${ic('check')} ${pct(a.firstTry, a.questions)}% right first time</span>
      <span>${ic('clock')} ${a.medianSeconds ?? '–'} s per question (typical)</span></p>
    <h3>Sessions</h3>${sessions ? `<ul class="r-miss">${sessions}</ul>` : '<p>Only quick peeks, no questions answered.</p>'}
    <h3>Needed another try</h3>${mistakes ? `<ul class="r-miss">${mistakes}</ul>` : `<p>None! ${ic('star', 'lit')}</p>`}
    <h3>Slowest questions</h3><ul class="r-miss">${slow}</ul>
    <p class="r-q">Voice: ${a.voice.gemini} Gemini lines, ${a.voice.robot} robot voice${a.voice.problems ? `, ${a.voice.problems} sound problems` : ''} · ${a.devices.join(', ')}</p>
  </div>`;
}

async function renderReport(pid, day) {
  if (profile.role !== 'admin') { location.hash = '#/'; return; }
  const body = $('#reportBody');
  const users = (await api('users')).filter((u) => u.role !== 'admin');
  const who = users.find((p) => p.id === pid) || users[0];
  const tabs = `<div class="r-tabs">${users.map((p) => `<a class="${p.id === who?.id ? 'on' : ''}" href="#/report/${p.id}${day ? `/${day}` : ''}">${face(p.avatar)} ${esc(p.name)}</a>`).join('')}</div>`;
  let d = {};
  try { d = who ? await api(`progress/${who.id}`) : {}; } catch { d = who ? store.get(`progress:${who.id}`, {}) : {}; }
  const { reports = {}, lessonStars = {} } = d;
  const starsTotal = Object.values(lessonStars).reduce((sum, units) => sum + Object.values(units).reduce((a, b) => a + b, 0), 0);
  const activity = who ? await activityCard(who, day || isoDay(new Date())) : '';
  const head = `${tabs}<div class="r-card r-who"><h2>${who ? `${face(who.avatar)} ${esc(who.name)}` : 'No players yet'}</h2><p>${ic('star', 'lit')} ${starsTotal} stars · progress saved on the server, the same on every device</p></div>`;
  const keys = Object.keys(reports);
  if (!keys.length) {
    body.innerHTML = `${head}${activity}<div class="r-card"><p>Nothing played yet.</p></div>`;
    show('report');
    return;
  }
  const cards = [];
  for (const key of keys) {
    const lesson = key === MIX ? null : await loadLesson(key); // (the questions of a mix are in their own lessons' cards)
    if (lesson?.track) { cards.unshift(trackCard(key, lesson, d)); continue; }
    if (lesson?.log) { cards.push(homeworkCard(key, lesson, d)); continue; }
    if (!lesson?.levels) continue;
    const runs = reports[key];
    const last = runs[runs.length - 1];
    const rows = Object.entries(lesson.levels).map(([lv, name]) => {
      const items = last.log.filter((x) => String(x.level) === lv);
      const ok = items.filter((x) => x.ok).length;
      let status = `${ic('ring')} Not reached`;
      let cls = 'skip';
      if (last.tooHard.map(String).includes(lv)) { status = `${ic('dot')} Too hard for now`; cls = 'bad'; }
      else if (items.length && ok === items.length) { status = `${ic('dot')} Can do`; cls = 'good'; }
      else if (items.length) { status = `${ic('dot')} Learning`; cls = 'mid'; }
      return `<tr class="${cls}"><td>${lv}</td><td>${esc(name)}</td><td>${items.length ? `${ok} / ${items.length}` : '–'}</td><td>${status}</td></tr>`;
    }).join('');
    const misses = last.log.filter((x) => !x.ok).map((x) => `<li><span class="r-q">L${x.level}: ${esc(x.prompt)}</span><br>
      She said: <b class="r-bad">${esc(x.first ?? '(order mistake)')}</b><br>Correct: <b class="r-good">${esc(x.want ?? '')}</b></li>`).join('');
    cards.push(`<div class="r-card">
      <h2>${esc(lesson.title)}</h2>
      <p class="r-date">Played ${new Date(last.date).toLocaleString()} · ${runs.length} time${runs.length > 1 ? 's' : ''} in total</p>
      <table class="r-table"><tr><th>Level</th><th>Skill</th><th>First try right</th><th>Result</th></tr>${rows}</table>
      ${misses ? `<h3>Her mistakes</h3><ul class="r-miss">${misses}</ul>` : `<p>No mistakes! ${ic('star', 'lit')}</p>`}
    </div>`);
  }
  body.innerHTML = head + activity + pathCard(d) + cards.join('');
  wireClips(body);
  show('report');
}

// Play a kept speaking clip; mark it when Mithu heard it wrong (tap again to undo). Clips older than
// 7 days are gone: their buttons say so.
function wireClips(root) {
  let playing = null;
  root.querySelectorAll('.r-clip').forEach((el) => {
    const id = el.dataset.clip;
    const play = el.querySelector('.r-play');
    const mark = el.querySelector('.r-mark');
    const gone = () => { el.innerHTML = '<small class="r-gone">recording deleted after 7 days</small>'; };
    play.onclick = async () => {
      playing?.pause();
      const r = await fetch(`/api/clip/${id}`, { cache: 'no-store' }).catch(() => null);
      if (!r?.ok) { gone(); return; }
      if (r.headers.get('X-Clip-Mark') === 'wrong') mark.classList.add('on');
      playing = new Audio(URL.createObjectURL(await r.blob()));
      playing.play().catch(() => {});
    };
    mark.onclick = async () => {
      const wrong = !mark.classList.contains('on');
      const r = await fetch(`/api/clip/${id}/mark`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ wrong }) }).catch(() => null);
      if (r?.status === 404) { gone(); return; }
      if (r?.ok) mark.classList.toggle('on', wrong);
    };
  });
}

$('#profileBtn').onclick = () => { location.hash = '#/me'; };
$('#adminBtn').onclick = () => { location.hash = '#/admin'; };
$('#meAdmin').onclick = () => { location.hash = '#/admin'; };
$('#logoutBtn').onclick = logout;
document.querySelectorAll('[data-ic]').forEach((el) => el.insertAdjacentHTML('afterbegin', `${ic(el.dataset.ic)} `));
document.querySelectorAll('[data-pic]').forEach((el) => { el.innerHTML = pic(el.dataset.pic); });
$('#todayBtn').onclick = () => { location.hash = '#/'; };
$('#mapBtn').onclick = () => { location.hash = '#/map'; };
$('#bookBtn').onclick = () => { location.hash = '#/book'; };
document.querySelectorAll('[data-back]').forEach((b) => { b.onclick = () => history.back(); });

// ---------- routing (hash, so the phone's back button works) ----------
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  stopUnit();
  reading++; // (she may leave her book while Mithu reads)
  stopSpeech();
  if (parts[0] === 'me') return renderMe();
  if (parts[0] === 'admin') return renderAdmin();
  if (parts[0] === 'report') return renderReport(parts[1], parts[2]);
  if (parts[0] === 'island') return renderIsland(+parts[1], +(parts[2] || 0));
  if (parts[0] === 'chapter') return renderChapter(chapterRef(+parts[1], +parts[2], +parts[3]));
  if (parts[0] === 'play') return renderPlay(chapterRef(+parts[1], +parts[2], +parts[3]), +parts[4]);
  if (parts[0] === 'x') return renderChapter(extraRef(+parts[1], parts[2]));
  if (parts[0] === 'xplay') return renderPlay(extraRef(+parts[1], parts[2]), +parts[3]);
  if (parts[0] === 'stop') return renderStop(parts[1]);
  if (parts[0] === 'go') return renderGo(parts[1], +parts[2]);
  if (parts[0] === 'book') return renderBook();
  if (parts[0] === 'map') renderMap(); else renderHome();
  checkUpdate();
}

// After an update on the server, or when she played on another device since, the app reloads itself the
// next time she is on the path or the map, or comes back to the app (never in the middle of a lesson), so she always
// plays the new version with all her stars.
const VERSION = document.querySelector('meta[name="app-version"]')?.content;
let lastCheck = 0;
function checkUpdate() {
  if (!VERSION || /^#\/?(x?play|go)\//.test(location.hash) || Date.now() - lastCheck < 30000) return;
  lastCheck = Date.now();
  fetch('/api/version', { cache: 'no-store' })
    .then((r) => r.json())
    .then((d) => { if ((d.v && d.v !== VERSION) || (d.saves > base && !store.get(unsentKey(), null))) location.reload(); })
    .catch(() => {});
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') checkUpdate();
  else if (profile && store.get(unsentKey(), null)) sendProgress(true); // she puts the phone away: her page goes too
});

// All that the first screen needs, asked for at the same time: on mobile data every answer takes a while.
async function load() {
  const hers = async () => { const who = await api('me'); return [who, await api(`progress/${who.id}`)]; };
  const books = fetch('catalog.json').then((r) => r.json());
  return Promise.all([hers(), books, loadVoices(), ...Object.keys(LESSONS).map(loadLesson)]);
}

async function init() {
  let served;
  try {
    [[profile, served], catalog] = await load();
  } catch (e) {
    // Something did not arrive (weak line): the page tries again (noGame in index.html). Her progress counts
    // too: a game begun without it would show no stars, and her next save would write that on the server.
    if (e.status === 401) sessionLost(); else window.noGame();
    return;
  }
  if (window.broken) return; // style.css is missing: the page is about to load again
  let data = served;
  base = data.saves || 0;
  const local = store.get(`progress:${profile.id}`, null);
  const unsent = store.get(unsentKey(), null);
  const late = !!(unsent && local); // what did not get through last time
  if (late) { data = local; base = unsent.base || 0; }
  const joins = late && base !== (served.saves || 0); // she played on another device since: that comes first
  setProgress(data);
  setWho(profile.id);
  setPrivateWords([profile.name]);
  const sent = late && sendProgress();
  if (joins) await sent;
  oldMistakes();
  $('#adminBtn').classList.toggle('hidden', profile.role !== 'admin');
  setInterval(loadVoices, 120000);
  window.addEventListener('hashchange', route);
  route();
  const tries = window.gameOn();
  if (tries) vlog({ ev: 'start-retry', tries });
}

init();
