import { say, playUnit, stopUnit, loadVoices, setPrivateWords, setWho, sessionLost, prefetch, vlog } from './engine.js';
import { LESSONS, EXTRAS } from './lessons/index.js';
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
let review = {};
// The words she has met in the new way of teaching: { word: { ok: [days answered right in English], told: the day it was explained, again: day } }
// (tip: the day of its explanation in the old wording, before 25 Dec 2026).
// Two right days and the word is known: Mithu leaves out its Hindi. resume: adventures left half-way (leftAt).
let words = {};
let resume = {};
const progressData = () => ({ finished: [...finished], lessonStars, reports, review, words, resume });
function setProgress(p = {}) {
  finished = new Set(p.finished || []);
  lessonStars = p.lessonStars || {};
  reports = p.reports || {};
  review = p.review || {};
  words = p.words || {};
  resume = p.resume || {};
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
const lessonCache = {};
async function loadLesson(key) {
  if (!LESSONS[key]) return null;
  lessonCache[key] ??= (await LESSONS[key]()).default;
  return lessonCache[key];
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

// ---------- map ----------
function renderMap() {
  $('#chipAvatar').innerHTML = face(profile.avatar);
  $('#hello').textContent = `Hi ${profile.name}!`;
  $('#starCount').textContent = totalStars();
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
// Children open the adventures one after another; the parent (admin) can open every one to check it.
const unitOpen = (lesson, key, u) => profile?.role === 'admin' || u === 0 || !!lessonStars[key]?.[lesson.units[u - 1].id];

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
  prefetch([...lesson.units.map((un) => `${lesson.title}. Let's play: ${un.title}!`), `${lesson.title}. You finished every adventure! Play again for more stars.`]);
  speak(next === null ? `${lesson.title}. You finished every adventure! Play again for more stars.` : `${lesson.title}. Let's play: ${lesson.units[next].title}!`);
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

// Tracked lessons start each session with up to 3 questions she got wrong before. (extra: not a page of the lesson.)
function withReview(key, lesson, unit) {
  if (!lesson.track) return unit;
  const inUnit = new Set(unit.steps.map((st) => st.rid));
  // Saved warm-up questions use today's wording of the same question when it still exists.
  const current = new Map([...lesson.units.flatMap((u) => u.steps), ...(lesson.drill?.steps || [])].filter((st) => st.rid).map((st) => [st.rid, st]));
  const due = (review[key] || []).filter((r) => r.step && !inUnit.has(r.rid)).slice(0, 3);
  // A daily drill (e.g. b and d) from a pool, skipping questions already in today's session.
  const drill = [];
  const pool = lesson.drill;
  if (pool && lesson.units.indexOf(unit) >= pool.from) {
    const used = new Set([...inUnit, ...due.map((r) => r.rid)]);
    const options = pool.steps.filter((st) => !used.has(st.rid)).sort(() => Math.random() - 0.5);
    drill.push(...options.slice(0, pool.perSession));
  }
  if (!due.length && !drill.length) return unit;
  return {
    ...unit,
    steps: [
      {
        // Warm-up: the boy runs on a moving track while clouds drift past, then the questions start by themselves.
        type: 'teach', bg: 'run', auto: true, extra: true,
        scene: [
          { id: 'c1', e: '☁️', x: 78, y: 16, s: 13, p: 1, anim: 'drift' },
          { id: 'c2', e: '☁️', x: 24, y: 11, s: 9, p: 1, anim: 'drift-slow' },
          { id: 'r', e: '🏃', x: 50, y: 50, s: 42, p: 1, anim: 'run' },
        ],
        beats: [{ say: due.length ? "Warm up! Let's try a few tricky ones from before." : 'Warm up! Quick, b or d?', wait: 1200 }],
      },
      ...due.map((r) => ({ ...(current.get(r.rid) || r.step), review: true, extra: true })),
      ...drill.map((st) => ({ ...st, review: true, extra: true })),
      ...unit.steps,
    ],
  };
}
// A miss goes on the practice list; a first-try success takes it off.
function updateReview(key, played, entry) {
  if (!entry.rid) return;
  const list = review[key] || [];
  const at = list.findIndex((r) => r.rid === entry.rid);
  if (entry.ok) { if (at >= 0) list.splice(at, 1); }
  else if (at < 0) list.push({ rid: entry.rid, label: entry.label, skill: entry.skill, step: played.steps.find((st) => st.rid === entry.rid) });
  review[key] = list.slice(-30);
}

async function renderPlay(ref, u) {
  const lesson = ref && await loadLesson(ref.key);
  const unit = lesson?.units[u];
  if (!unit || !unitOpen(lesson, ref.key, u)) { location.replace(ref ? ref.home : '#/'); return; }
  show('play');
  const resumeKey = `${ref.key}|${unit.id}`;
  const left = leftAt(ref.key, unit);
  // A new start of a story part first asks a few words of the parts before it, after its first page.
  const warm = left || !lesson.warmUp ? [] : lesson.warmUp(unit, { done: (id) => !!lessonStars[ref.key]?.[id], memory }).map((st) => ({ ...st, extra: true }));
  const played = left ? unit : warm.length ? { ...unit, steps: [unit.steps[0], ...warm, ...unit.steps.slice(1)] } : withReview(ref.key, lesson, unit);
  // Her place, and the report of this session: one entry, kept up to date page by page, also when she goes on
  // another day. (Lessons without skills or levels have stars only.)
  const start = left?.start || new Date().toISOString();
  const keep = ({ at = 0, stars, log, tooHard, hiShare, hiPress, free, talkMs }) => {
    if (at > 0) resume[resumeKey] = { at, of: unit.steps.length, start, log, free, talkMs, hiPress }; else delete resume[resumeKey];
    if (!(lesson.levels || lesson.track || lesson.log) || !log.length) return;
    const run = { start, date: new Date().toISOString(), unit: unit.title, log, tooHard, ...(!stars && { quit: true }), ...(hiShare && { hiShare, hiPress }) };
    reports[ref.key] = [...(reports[ref.key] || []).filter((r) => r.start !== start), run].slice(lesson.track ? -40 : -10);
  };
  const result = await playUnit($('#play'), played, {
    name: profile.name,
    avatar: face(profile.avatar),
    hasNext: u + 1 < lesson.units.length,
    onExit: () => history.back(),
    memory,
    left,
    onAnswer: (entry) => { if (lesson.track) updateReview(ref.key, played, entry); },
    onPlace: (now) => { keep(now); keepHere(); },
    onQuit: (now) => { keep(now); saveProgress(); },
    // Stars and the report are kept the moment the adventure ends (before Map / Next), so closing the
    // lesson on the "Adventure complete" screen does not lose them.
    onDone: (all) => {
      lessonStars[ref.key] ??= {};
      lessonStars[ref.key][unit.id] = Math.max(all.stars, lessonStars[ref.key][unit.id] || 0);
      keep(all);
      saveProgress();
    },
  });
  if (!result) return;
  location.replace(result.choice === 'next' ? ref.play(u + 1) : ref.home);
}

// ---------- parent report ----------
const esc = (t) => String(t ?? '').replace(/ ([.,!?])/g, '$1').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const pct = (ok, n) => (n ? Math.round((ok / n) * 100) : 0);
function trackCard(key, lesson, d) {
  const { reports = {}, review = {}, lessonStars = {} } = d;
  const runs = reports[key] || [];
  const all = runs.flatMap((r) => r.log);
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
  const practice = (review[key] || []).map((r) => `<li>${esc(r.label)}</li>`).join('');
  const last = runs[runs.length - 1];
  const misses = last ? last.log.filter((x) => !x.ok).map((x) => `<li><span class="r-q">${esc(x.label || x.prompt)}</span><br>
    She chose: <b class="r-bad">${esc(x.first ?? '?')}</b> · Correct: <b class="r-good">${esc(x.want ?? '')}</b></li>`).join('') : '';
  return `<div class="r-card">
    <h2>${pic('🪜')} ${esc(lesson.title)}</h2>
    <p class="r-date">${runs.length ? `Last session: ${esc(last.unit)}, ${new Date(last.date).toLocaleString()} · ${runs.length} session${runs.length > 1 ? 's' : ''} so far` : 'Not started yet'}</p>
    <h3>Skills (first try right)</h3>
    <table class="r-table"><tr><th>Skill</th><th>Right first time</th><th>Result</th></tr>${skillRows}</table>
    <p class="r-bd">b and d: ${esc(bd('b'))} · ${esc(bd('d'))}</p>
    <h3>Days</h3><ul class="r-days">${days}</ul>
    <h3>On her practice list (comes back as warm-up)</h3>${practice ? `<ul class="r-miss">${practice}</ul>` : `<p>Nothing! ${ic('star', 'lit')}</p>`}
    ${last ? `<h3>Mistakes in the last session</h3>${misses ? `<ul class="r-miss">${misses}</ul>` : `<p>No mistakes! ${ic('star', 'lit')}</p>`}` : ''}
  </div>`;
}

// Homework: the units, skills, what she said when speaking, and the stories she told.
function homeworkCard(key, lesson, d) {
  const runs = (d.reports || {})[key] || [];
  const all = runs.flatMap((r) => r.log);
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
    const lesson = await loadLesson(key);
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
  body.innerHTML = head + activity + cards.join('');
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
$('#todayBtn').onclick = () => { location.hash = '#/x/1/reading-ladder'; };
document.querySelectorAll('[data-back]').forEach((b) => { b.onclick = () => history.back(); });

// ---------- routing (hash, so the phone's back button works) ----------
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  stopUnit();
  if (parts[0] === 'me') return renderMe();
  if (parts[0] === 'admin') return renderAdmin();
  if (parts[0] === 'report') return renderReport(parts[1], parts[2]);
  if (parts[0] === 'island') return renderIsland(+parts[1], +(parts[2] || 0));
  if (parts[0] === 'chapter') return renderChapter(chapterRef(+parts[1], +parts[2], +parts[3]));
  if (parts[0] === 'play') return renderPlay(chapterRef(+parts[1], +parts[2], +parts[3]), +parts[4]);
  if (parts[0] === 'x') return renderChapter(extraRef(+parts[1], parts[2]));
  if (parts[0] === 'xplay') return renderPlay(extraRef(+parts[1], parts[2]), +parts[3]);
  renderMap();
  checkUpdate();
}

// After an update on the server, or when she played on another device since, the app reloads itself the
// next time she is on the map or comes back to the app (never in the middle of a lesson), so she always
// plays the new version with all her stars.
const VERSION = document.querySelector('meta[name="app-version"]')?.content;
let lastCheck = 0;
function checkUpdate() {
  if (!VERSION || /^#\/?x?play\//.test(location.hash) || Date.now() - lastCheck < 30000) return;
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
  $('#adminBtn').classList.toggle('hidden', profile.role !== 'admin');
  setInterval(loadVoices, 120000);
  window.addEventListener('hashchange', route);
  route();
  const tries = window.gameOn();
  if (tries) vlog({ ev: 'start-retry', tries });
}

init();
