import { say, playUnit, stopUnit, loadVoices, setPrivateWords, setWho } from './engine.js';
import { LESSONS, EXTRAS } from './lessons/index.js';

const ISLANDS = [
  { subject: 'Math', name: 'Number Mountain', emoji: '🏔️', color: '#ff8a3d' },
  { subject: 'English', name: 'Word Castle', emoji: '🏰', color: '#7c5cff' },
  { subject: 'Symphonics Ride To Read', name: 'Sound Sea', emoji: '🐬', color: '#22a6f2' },
  { subject: 'Hindi', name: 'हिंदी बगीचा', emoji: '🌺', color: '#ff5c8a' },
  { subject: 'EVS', name: 'Nature Jungle', emoji: '🌳', color: '#2fb86b' },
  { subject: 'Handwriting Helper', name: 'Writing Rainbow', emoji: '🌈', color: '#e0a800' },
  { subject: 'Computer Studies', name: 'Robot Lab', emoji: '🤖', color: '#5a6b80' },
];
const AVATARS = ['🦁', '🐼', '🐰', '🦄', '🐱', '🐶', '🦋', '🐸'];

const $ = (sel) => document.querySelector(sel);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};

let catalog = {};
// Family profiles and progress live on the PC (serve.py → data/), so every device shows the same.
// This device remembers who plays on it; a local copy is kept in case the PC is not reachable.
let profiles = [];
let profile = null;
let finished = new Set();
let lessonStars = {};
let reports = {};
let review = {};
const progressData = () => ({ finished: [...finished], lessonStars, reports, review });
function setProgress(p = {}) {
  finished = new Set(p.finished || []);
  lessonStars = p.lessonStars || {};
  reports = p.reports || {};
  review = p.review || {};
}
async function api(path, method = 'GET', body) {
  const r = await fetch(`/api/${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}
let saveTimer = null;
function saveProgress() {
  if (!profile) return;
  store.set(`progress:${profile.id}`, progressData());
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => api(`progress/${profile.id}`, 'PUT', progressData()).catch(() => {}), 400);
}
// Joins two copies of progress (used once, to move this device's old progress into the profile).
function mergeProgress(a = {}, b = {}) {
  const out = { finished: [...new Set([...(a.finished || []), ...(b.finished || [])])], lessonStars: {}, reports: {}, review: {} };
  for (const src of [a.lessonStars || {}, b.lessonStars || {}]) {
    for (const [k, units] of Object.entries(src)) {
      out.lessonStars[k] ??= {};
      for (const [u, st] of Object.entries(units)) out.lessonStars[k][u] = Math.max(st, out.lessonStars[k][u] || 0);
    }
  }
  for (const src of [a.reports || {}, b.reports || {}]) {
    for (const [k, runs] of Object.entries(src)) {
      const byDate = new Map((out.reports[k] || []).map((r) => [r.date, r]));
      runs.forEach((r) => byDate.set(r.date, r));
      out.reports[k] = [...byDate.values()].sort((x, y) => (x.date < y.date ? -1 : 1)).slice(-40);
    }
  }
  for (const src of [a.review || {}, b.review || {}]) {
    for (const [k, list] of Object.entries(src)) {
      const byRid = new Map((out.review[k] || []).map((r) => [r.rid, r]));
      list.forEach((r) => { if (!byRid.has(r.rid)) byRid.set(r.rid, r); });
      out.review[k] = [...byRid.values()].slice(-30);
    }
  }
  return out;
}
const LEGACY = ['profile', 'finished', 'lessonStars', 'reports', 'review'];
const legacyProgress = () => ({ finished: store.get('finished', []), lessonStars: store.get('lessonStars', {}), reports: store.get('reports', {}), review: store.get('review', {}) });

async function useProfile(id) {
  profile = profiles.find((p) => p.id === id) || null;
  if (!profile) return false;
  store.set('account', id);
  let data;
  try { data = await api(`progress/${id}`); } catch { data = store.get(`progress:${id}`, {}); }
  // Progress saved on this device before profiles existed is moved into the profile once.
  if (store.get('profile', null)) {
    data = mergeProgress(data, legacyProgress());
    LEGACY.forEach((k) => { localStorage.setItem(`old-${k}`, localStorage.getItem(k) ?? ''); localStorage.removeItem(k); });
  }
  setProgress(data);
  setWho(id);
  setPrivateWords(profiles.map((p) => p.name));
  saveProgress();
  return true;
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

// ---------- welcome ----------
function renderWelcome() {
  let picked = AVATARS[0];
  $('#nameInput').value = '';
  const grid = $('#avatarGrid');
  grid.innerHTML = '';
  AVATARS.forEach((a) => {
    const b = document.createElement('button');
    b.textContent = a;
    b.classList.toggle('picked', a === picked);
    b.onclick = () => {
      picked = a;
      grid.querySelectorAll('button').forEach((x) => x.classList.toggle('picked', x === b));
    };
    grid.appendChild(b);
  });
  $('#startBtn').onclick = async () => {
    const name = $('#nameInput').value.trim();
    if (!name) { $('#nameInput').focus(); return; }
    const made = await api('profiles', 'POST', { name, avatar: picked });
    profiles.push(made);
    await useProfile(made.id);
    speak(`Hi ${profile.name}! Let's learn and play!`);
    location.hash = '#/';
  };
  show('welcome');
}

// ---------- who is playing ----------
async function renderWho() {
  try { profiles = await api('profiles'); } catch { /* keep the list we have */ }
  const list = $('#whoList');
  list.innerHTML = '';
  profiles.forEach((p) => {
    const b = document.createElement('button');
    b.className = 'who-btn';
    b.innerHTML = `<span>${p.avatar}</span><b>${esc(p.name)}</b>`;
    b.onclick = async () => { await useProfile(p.id); speak(`Hi ${p.name}!`); location.hash = '#/'; };
    list.appendChild(b);
  });
  show('who');
}

// ---------- map ----------
function renderMap() {
  $('#chipAvatar').textContent = profile.avatar;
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
      <span class="emoji">${isl.emoji}</span>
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
  $('#islandEmoji').textContent = isl.emoji;

  const extras = $('#extras');
  extras.innerHTML = '';
  (EXTRAS[isl.subject] || []).forEach((x) => {
    const el = document.createElement('button');
    el.className = 'extra-card';
    el.innerHTML = `<span class="x-icon">${x.icon}</span><span class="x-text"><b>${x.title}</b><small>${x.sub}</small></span><span class="x-go">▶</span>`;
    el.onclick = () => { location.hash = `#/x/${i}/${x.id}`; };
    extras.appendChild(el);
  });

  const tabs = $('#bookTabs');
  tabs.innerHTML = '';
  if (list.length > 1) {
    list.forEach((bk, j) => {
      const t = document.createElement('button');
      t.textContent = `📘 ${bookTitle(bk.topic)}`;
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
    el.className = 'level' + (done ? ' done' : '') + (game ? ' game' : '');
    el.innerHTML = `<span class="num">${chapterNum(f) || c + 1}</span>
      <span class="label">${chapterTitle(f)}<small>${game ? '🎮 Adventure' : '🔜 Coming soon'}</small></span>
      <span class="tick">${done ? '⭐' : ''}</span>`;
    if (!game) el.classList.add('soon');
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
const unitOpen = (lesson, key, u) => u === 0 || !!lessonStars[key]?.[lesson.units[u - 1].id];

async function renderChapter(ref) {
  const lesson = ref && await loadLesson(ref.key);
  if (!lesson) { location.hash = '#/'; return; }
  $('#chapter').style.setProperty('--island', ref.isl.color);
  $('#chapterTitle').textContent = lesson.title;
  $('#chapterEmoji').textContent = ref.isl.emoji;

  const list = $('#units');
  list.innerHTML = '';
  const got = lessonStars[ref.key] || {};
  let next = null;
  lesson.units.forEach((unit, u) => {
    const open = unitOpen(lesson, ref.key, u);
    const stars = got[unit.id] || 0;
    if (open && !stars && next === null) next = u;
    const el = document.createElement('button');
    el.className = 'level unit' + (stars ? ' done' : '') + (open ? '' : ' locked') + (next === u ? ' next' : '');
    el.innerHTML = `<span class="num">${open ? unit.icon : '🔒'}</span>
      <span class="label">${unit.title}<small>${'⭐'.repeat(stars)}${'☆'.repeat(3 - stars)}</small></span>
      <span class="tick">${next === u ? '▶' : ''}</span>`;
    el.onclick = () => {
      if (!open) { speak('Finish the adventure before this one to open it!'); return; }
      location.hash = ref.play(u);
    };
    list.appendChild(el);
  });
  show('chapter');
  speak(next === null ? `${lesson.title}. You finished every adventure! Play again for more stars.` : `${lesson.title}. Let's play: ${lesson.units[next].title}!`);
  list.querySelector('.next')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

// Tracked lessons start each session with up to 3 questions she got wrong before.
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
      { type: 'teach', bg: 'mission', scene: [{ id: 'r', e: '🔁', x: 50, y: 48, s: 34, p: 1 }], beats: [{ say: due.length ? "Warm up! Let's try a few tricky ones from before." : "Warm up! Quick, b or d?" }] },
      ...due.map((r) => ({ ...(current.get(r.rid) || r.step), review: true })),
      ...drill.map((st) => ({ ...st, review: true })),
      ...unit.steps,
    ],
  };
}
// A miss goes on the practice list; a first-try success takes it off.
function updateReview(key, played, log) {
  const list = review[key] || [];
  for (const entry of log) {
    if (!entry.rid) continue;
    const at = list.findIndex((r) => r.rid === entry.rid);
    if (entry.ok) { if (at >= 0) list.splice(at, 1); }
    else if (at < 0) list.push({ rid: entry.rid, label: entry.label, skill: entry.skill, step: played.steps.find((st) => st.rid === entry.rid) });
  }
  review[key] = list.slice(-30);
  saveProgress();
}

async function renderPlay(ref, u) {
  const lesson = ref && await loadLesson(ref.key);
  const unit = lesson?.units[u];
  if (!unit || !unitOpen(lesson, ref.key, u)) { location.replace(ref ? ref.home : '#/'); return; }
  show('play');
  const played = withReview(ref.key, lesson, unit);
  const result = await playUnit($('#play'), played, {
    name: profile.name,
    avatar: profile.avatar,
    hasNext: u + 1 < lesson.units.length,
    onExit: () => history.back(),
  });
  if (!result) return;
  lessonStars[ref.key] ??= {};
  lessonStars[ref.key][unit.id] = Math.max(result.stars, lessonStars[ref.key][unit.id] || 0);
  saveProgress();
  if (lesson.track) updateReview(ref.key, played, result.log);
  if ((lesson.levels || lesson.track) && result.log.length) {
    const run = { date: new Date().toISOString(), unit: unit.title, log: result.log, tooHard: result.tooHard };
    reports[ref.key] = [...(reports[ref.key] || []), run].slice(lesson.track ? -40 : -10);
    saveProgress();
  }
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
  const days = lesson.units.map((un) => `<li class="${got[un.id] ? 'done' : ''}">${got[un.id] ? '✅' : '⬜'} ${esc(un.title)} ${got[un.id] ? '⭐'.repeat(got[un.id]) : ''}</li>`).join('');
  const skillRows = Object.entries(lesson.skills).map(([sk, name]) => {
    const items = all.filter((x) => x.skill === sk);
    const ok = items.filter((x) => x.ok).length;
    const p = pct(ok, items.length);
    const [cls, status] = !items.length ? ['skip', '⏭️ Not started'] : p >= 90 ? ['good', '✅ Strong'] : p >= 60 ? ['mid', '🟡 Getting there'] : ['bad', '❌ Needs practice'];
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
    <h2>🪜 ${esc(lesson.title)}</h2>
    <p class="r-date">${runs.length ? `Last session: ${esc(last.unit)}, ${new Date(last.date).toLocaleString()} · ${runs.length} session${runs.length > 1 ? 's' : ''} so far` : 'Not started yet'}</p>
    <h3>Skills (first try right)</h3>
    <table class="r-table"><tr><th>Skill</th><th>Right first time</th><th>Result</th></tr>${skillRows}</table>
    <p class="r-bd">b and d: ${esc(bd('b'))} · ${esc(bd('d'))}</p>
    <h3>Days</h3><ul class="r-days">${days}</ul>
    <h3>On her practice list (comes back as warm-up)</h3>${practice ? `<ul class="r-miss">${practice}</ul>` : '<p>Nothing! 🎉</p>'}
    ${last ? `<h3>Mistakes in the last session</h3>${misses ? `<ul class="r-miss">${misses}</ul>` : '<p>No mistakes! 🎉</p>'}` : ''}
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
  const nav = `<div class="r-daynav"><a href="#/report/${who.id}/${step(-1)}">◀</a>
    <b>${d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}</b>
    ${day < today ? `<a href="#/report/${who.id}/${step(1)}">▶</a>` : '<span></span>'}</div>`;
  if (!a.questions && !a.sessions.length) return `<div class="r-card"><h2>📅 Activity</h2>${nav}<p>No games played on this day.</p></div>`;
  const sessions = a.sessions.map((s) => `<li><b>${s.start}</b> · ${esc(unitTitle(s.unit))} · ${s.questions} question${s.questions === 1 ? '' : 's'}${s.wrong ? `, ${s.wrong} needed another try` : ''}
    ${s.stars ? ` · ${'⭐'.repeat(s.stars)}` : s.quit ? ' · left early' : ''} · ${s.minutes} min</li>`).join('');
  const mistakes = a.mistakes.map((m) => `<li>${m.time} · ${esc(m.label)} <span class="r-q">(${m.tries} wrong, ${m.seconds} s)</span></li>`).join('');
  const slow = a.slowest.map((m) => `<li>${m.seconds} s · ${esc(m.label)}</li>`).join('');
  return `<div class="r-card">
    <h2>📅 Activity</h2>${nav}
    <p class="r-stats"><span>🎮 ${a.questions} question${a.questions === 1 ? '' : 's'}</span><span>✅ ${pct(a.firstTry, a.questions)}% right first time</span>
      <span>⏱️ ${a.medianSeconds ?? '–'} s per question (typical)</span></p>
    <h3>Sessions</h3>${sessions ? `<ul class="r-miss">${sessions}</ul>` : '<p>Only quick peeks, no questions answered.</p>'}
    <h3>Needed another try</h3>${mistakes ? `<ul class="r-miss">${mistakes}</ul>` : '<p>None! 🎉</p>'}
    <h3>Slowest questions</h3><ul class="r-miss">${slow}</ul>
    <p class="r-q">Voice: ${a.voice.gemini} Gemini lines, ${a.voice.robot} robot voice${a.voice.problems ? `, ${a.voice.problems} sound problems` : ''} · ${a.devices.join(', ')}</p>
  </div>`;
}

async function renderReport(pid, day) {
  const body = $('#reportBody');
  try { profiles = await api('profiles'); } catch { /* keep the list we have */ }
  const who = profiles.find((p) => p.id === pid) || profile || profiles[0];
  const tabs = `<div class="r-tabs">${profiles.map((p) => `<a class="${p.id === who?.id ? 'on' : ''}" href="#/report/${p.id}${day ? `/${day}` : ''}">${p.avatar} ${esc(p.name)}</a>`).join('')}</div>`;
  let d = {};
  try { d = who ? await api(`progress/${who.id}`) : {}; } catch { d = who ? store.get(`progress:${who.id}`, {}) : {}; }
  const { reports = {}, lessonStars = {} } = d;
  const starsTotal = Object.values(lessonStars).reduce((sum, units) => sum + Object.values(units).reduce((a, b) => a + b, 0), 0);
  const activity = who ? await activityCard(who, day || isoDay(new Date())) : '';
  const head = `${tabs}<div class="r-card r-who"><h2>${who ? `${who.avatar} ${esc(who.name)}` : 'No players yet'}</h2><p>⭐ ${starsTotal} stars · progress saved on the server, the same on every device</p></div>`;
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
    if (!lesson?.levels) continue;
    const runs = reports[key];
    const last = runs[runs.length - 1];
    const rows = Object.entries(lesson.levels).map(([lv, name]) => {
      const items = last.log.filter((x) => String(x.level) === lv);
      const ok = items.filter((x) => x.ok).length;
      let status = '⏭️ Not reached';
      let cls = 'skip';
      if (last.tooHard.map(String).includes(lv)) { status = '❌ Too hard for now'; cls = 'bad'; }
      else if (items.length && ok === items.length) { status = '✅ Can do'; cls = 'good'; }
      else if (items.length) { status = '🟡 Learning'; cls = 'mid'; }
      return `<tr class="${cls}"><td>${lv}</td><td>${esc(name)}</td><td>${items.length ? `${ok} / ${items.length}` : '–'}</td><td>${status}</td></tr>`;
    }).join('');
    const misses = last.log.filter((x) => !x.ok).map((x) => `<li><span class="r-q">L${x.level}: ${esc(x.prompt)}</span><br>
      She said: <b class="r-bad">${esc(x.first ?? '(order mistake)')}</b><br>Correct: <b class="r-good">${esc(x.want ?? '')}</b></li>`).join('');
    cards.push(`<div class="r-card">
      <h2>${esc(lesson.title)}</h2>
      <p class="r-date">Played ${new Date(last.date).toLocaleString()} · ${runs.length} time${runs.length > 1 ? 's' : ''} in total</p>
      <table class="r-table"><tr><th>Level</th><th>Skill</th><th>First try right</th><th>Result</th></tr>${rows}</table>
      ${misses ? `<h3>Her mistakes</h3><ul class="r-miss">${misses}</ul>` : '<p>No mistakes! 🎉</p>'}
    </div>`);
  }
  body.innerHTML = head + activity + cards.join('');
  show('report');
}

$('#profileBtn').onclick = () => { location.hash = '#/who'; };
$('#newPlayerBtn').onclick = () => { location.hash = '#/welcome'; };
$('#whoReportBtn').onclick = () => { location.hash = '#/report'; };
$('#reportBtn').onclick = () => { location.hash = '#/report'; };
$('#todayBtn').onclick = () => { location.hash = '#/x/1/reading-ladder'; };
document.querySelectorAll('[data-back]').forEach((b) => { b.onclick = () => history.back(); });

// ---------- routing (hash, so the phone's back button works) ----------
function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  stopUnit();
  if (parts[0] === 'welcome') return renderWelcome();
  if (parts[0] === 'report') return renderReport(parts[1], parts[2]);
  if (!profile || parts[0] === 'who') return renderWho();
  if (parts[0] === 'island') return renderIsland(+parts[1], +(parts[2] || 0));
  if (parts[0] === 'chapter') return renderChapter(chapterRef(+parts[1], +parts[2], +parts[3]));
  if (parts[0] === 'play') return renderPlay(chapterRef(+parts[1], +parts[2], +parts[3]), +parts[4]);
  if (parts[0] === 'x') return renderChapter(extraRef(+parts[1], parts[2]));
  if (parts[0] === 'xplay') return renderPlay(extraRef(+parts[1], parts[2]), +parts[3]);
  renderMap();
}

async function init() {
  try {
    catalog = await (await fetch('catalog.json')).json();
  } catch (e) {
    document.body.innerHTML = '<h1 style="padding:24px">😕 Could not load the books. Is serve.py running?</h1>';
    return;
  }
  await Promise.all(Object.keys(LESSONS).map(loadLesson));
  try { profiles = await api('profiles'); } catch { profiles = []; }
  const old = store.get('profile', null);
  let id = store.get('account', null);
  if (!profiles.some((p) => p.id === id) && old) {
    // First time on this device since profiles: continue as the same child (matched by name).
    const same = profiles.find((p) => p.name.toLowerCase() === String(old.name || '').toLowerCase());
    const made = same || await api('profiles', 'POST', { name: old.name || 'Swati', avatar: old.avatar }).catch(() => null);
    if (made && !same) profiles.push(made);
    id = made?.id;
  }
  if (id) await useProfile(id);
  await loadVoices();
  setInterval(loadVoices, 120000);
  window.addEventListener('hashchange', route);
  route();
}

init();
