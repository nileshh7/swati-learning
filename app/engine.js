import { pic, picsIn, mascot, MASCOT } from './pictures.js';
import { ic, starRow } from './icons.js';
import { openMic, closeMic, startRecording, check, tellVerdict, readCheck, hasAny, latin } from './listen.js';
// Lesson engine: plays one "adventure" (unit) made of steps: teach, tap, drag, order, mission.

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

// ---------- voice ----------
let voice = null;
function findVoice() {
  if (voice || !('speechSynthesis' in window)) return voice;
  const vs = speechSynthesis.getVoices();
  voice = vs.find((v) => v.lang === 'en-IN' && /female|heera|neerja/i.test(v.name))
    || vs.find((v) => v.lang === 'en-IN')
    || vs.find((v) => /^en/.test(v.lang) && /female|zira|samantha/i.test(v.name))
    || null;
  return voice;
}

// Recorded Gemini voice (app/voice/index.json maps sentence -> mp3). Sentences without a
// recording use the browser voice for now and are reported so the server records them.
let voiceMap = null;
// When the server says this device is no longer logged in, go to the login page instead of
// carrying on with the robot voice and unsaved progress.
export function sessionLost() {
  if (!location.pathname.startsWith('/login')) location.href = '/login';
}
export async function loadVoices() {
  try {
    const r = await fetch('voice/index.json', { cache: 'no-cache' }); // sent again only when it has changed
    if (r.redirected && new URL(r.url).pathname === '/login') { sessionLost(); return; }
    voiceMap = await r.json();
  } catch { voiceMap = voiceMap || {}; }
}
// Her name is never sent to Google: "Super, Swati!" is recorded as "Super!".
let privateWords = [];
export const setPrivateWords = (words) => { privateWords = words.filter(Boolean); };
export function forCloud(text) {
  let t = String(text);
  for (const w of privateWords) {
    const safe = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    t = t.replace(new RegExp(`,?\\s*\\b${safe}\\b`, 'gi'), '');
  }
  if (/[\u0904-\u0939]/.test(t)) t = t.replace(/\b\d{1,2}\b/g, (n) => inWords(+n));
  return spellLetters(t.replace(/\s+([!?.,])/g, '$1').replace(/\s+/g, ' ').trim());
}
// Numbers in a Hindi line are said in English, like at her school: "49 में से एक" is "forty nine में से एक", not
// उनचास. (Hindi numbers are written with Hindi digits: १६ is सोलह.)
const TO_19 = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const inWords = (n) => (n < 20 ? TO_19[n] : `${'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')[Math.floor(n / 10) - 2]} ${n % 10 ? TO_19[n % 10] : ''}`.trim());
// A letter on its own is easy to mishear ("d" sounds like "the"), so the voice gets its name.
const LETTER_NAMES = {
  b: 'bee', c: 'see', d: 'dee', e: 'ee', f: 'ef', g: 'jee', h: 'aych', j: 'jay', k: 'kay', l: 'el', m: 'em', n: 'en', o: 'oh',
  p: 'pee', q: 'kyoo', r: 'ar', s: 'ess', t: 'tee', u: 'you', v: 'vee', w: 'double you', x: 'ex', y: 'why', z: 'zee',
};
function spellLetters(t) {
  if (Object.values(SOUNDS).includes(t)) return t; // a letter sound like "ks" stays as it is
  return t
    .replace(/(?<![\w'’])a(?= says\b)/g, 'ay')
    .replace(/(?<![\w'’])i(?= says\b)/g, 'eye')
    .replace(/(?<![\w'’])([b-hj-tv-z])s(?![\w'’])/g, (m, ch) => `${LETTER_NAMES[ch]}s`) // not "us": that is a word
    .replace(/(?<![\w'’_])([b-hj-z])(?![\w'’_])/g, (m, ch) => LETTER_NAMES[ch]);
}
// Ask the server for sentences ahead of time (priority), so they are recorded before she needs them.
export function prefetch(texts) {
  if (!voiceMap) return;
  const want = [...new Set(texts.filter(Boolean).map(forCloud))].filter((t) => t && t.length <= 300 && !voiceMap[t]);
  if (!want.length) return;
  fetch('/api/voice-miss', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texts: want, priority: true }) }).catch(() => {});
}
// A sentence with no recording yet: the server makes it live (a few seconds) and returns the file.
async function fetchLive(key) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(`/api/tts?text=${encodeURIComponent(key)}`, { signal: ctl.signal });
    if (r.status === 401) { sessionLost(); return null; }
    const data = r.ok ? await r.json() : null;
    if (data?.file) voiceMap[key] = data.file;
    return data?.file || null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// One audio player for the whole app, unlocked by her first tap: browsers may refuse sound
// that a page starts by itself, so a fresh player for every sentence can be silently blocked.
const player = new Audio();
player.preload = 'auto';
// 0.1 s of silence as a WAV, used once to unlock the player.
function silentWav() {
  const n = 800;
  const v = new DataView(new ArrayBuffer(44 + n));
  const text = (o, str) => [...str].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  text(0, 'RIFF'); v.setUint32(4, 36 + n, true); text(8, 'WAVE'); text(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  text(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  let bin = '';
  new Uint8Array(v.buffer).forEach((b) => { bin += String.fromCharCode(b); });
  return `data:audio/wav;base64,${btoa(bin)}`;
}
let unlocked = false;
document.addEventListener('pointerdown', () => {
  if (unlocked) return;
  unlocked = true;
  if (current) return; // already playing a sentence, so it is unlocked
  player.src = silentWav();
  player.play().catch(() => {});
}, true);

let current = null; // { finish } of the sentence now playing
// When the sentence being said began to sound, and how long its recording is (0: not known), so
// pictures can change in step with it. null until it sounds (a recording may still be on its way).
let sounding = null;
export function stopSpeech() {
  letterNo++; // letter sounds still waiting are dropped too
  hush();
}
function hush() {
  sayNo++;
  if (current) { const c = current; current = null; c.finish(true); }
  player.pause();
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

// Letter sounds wait their turn instead of cutting each other off, so quick taps on m, a, n
// still let her hear every sound in full. Any other speech drops the ones still waiting.
let letterQ = Promise.resolve();
let letterNo = 0;
let letterWaiting = 0;
export function sayLetter(text, onStart) {
  const no = letterNo;
  if (letterWaiting >= 3) return letterQ; // a burst of taps on one letter does not pile up
  letterWaiting++;
  letterQ = letterQ.then(async () => {
    letterWaiting--;
    if (no !== letterNo) return;
    onStart?.();
    await say(text, true);
  }).catch(() => {});
  return letterQ;
}
// A recording is played only when all of it is here. Played while it was still coming, it stopped in the middle of a
// sentence whenever the phone's line was weak for a moment (28 Dec 2026). voicesAhead() fetches the lines of the page
// she is on and of the next ones, one after the other, so there is seldom anything to wait for.
const here = new Map(); // file: a promise of its address in memory (null: it did not come)
const KEEP_VOICES = 150; // about 15 KB each
const WAIT_VOICE = 5000; // after that it is played while it comes, as a last way
function wholeVoice(file) {
  const kept = here.get(file);
  here.delete(file); // the ones used last stay longest
  const coming = kept || fetch(`voice/${file}`).then((r) => (r.ok && !r.redirected ? r.blob() : null))
    .then((b) => (b?.size ? URL.createObjectURL(b) : null)).catch(() => null)
    .then((url) => { if (!url) here.delete(file); return url; });
  here.set(file, coming);
  if (here.size > KEEP_VOICES) {
    const [old, gone] = here.entries().next().value;
    here.delete(old);
    gone.then((url) => url && player.src !== url && URL.revokeObjectURL(url));
  }
  return coming;
}
let aheadNo = 0;
let needed = Promise.resolve(); // the line she waits for has the phone's line for itself: no other one starts meanwhile
function voicesAhead(texts) {
  if (!voiceMap || window.__fast || window.__collect) return;
  const no = ++aheadNo; // another page: its own lines come first
  const files = [...new Set(texts.map((t) => voiceMap[forCloud(t)]).filter((f) => f && !here.has(f)))];
  const next = async () => { while (files.length && no === aheadNo) { await wholeVoice(files.shift()); await needed; } };
  next();
}
const DEVA = /[\u0900-\u097F]/; // Hindi (Devanagari) text
// The speed of story sentences: 1 is as recorded (the parent found slowed-down sentences irritating).
export const STORY_RATE = 1;
function playFile(file, rate = 1, url = null) {
  return new Promise((resolve, reject) => {
    let done = false;
    const me = {
      finish: (ok) => {
        if (done) return;
        done = true;
        player.onended = player.onerror = null;
        if (current === me) current = null;
        ok ? resolve(me) : reject(me.why || 'failed');
      },
    };
    current = me;
    let started = false;
    player.onplaying = () => {
      if (started) return;
      started = true;
      me.startedAt = performance.now();
      sounding = { at: me.startedAt, ms: Number.isFinite(player.duration) && player.duration > 0 ? (player.duration * 1000) / rate : 0, rate };
    };
    player.onended = () => me.finish(true);
    player.onerror = () => {
      vlog({ ev: 'audio-error', file, code: player.error?.code });
      loadVoices(); // finds out whether the login has ended
      me.finish(false);
    };
    // A new src puts playbackRate back to defaultPlaybackRate, so both are set, around it.
    player.defaultPlaybackRate = rate;
    player.src = url || `voice/${file}`;
    player.playbackRate = rate;
    player.preservesPitch = player.webkitPreservesPitch = player.mozPreservesPitch = true;
    setTimeout(() => { if (!started && !done) { vlog({ ev: 'no-start', file }); me.finish(false); } }, 4000);
    setTimeout(() => me.finish(true), 20000 / rate);
    player.play().catch((e) => {
      if (e?.name === 'AbortError') return; // replaced by the next sentence
      vlog({ ev: 'play-refused', file, err: e?.name });
      me.why = e?.name === 'NotAllowedError' ? 'blocked' : 'failed';
      me.finish(false);
    });
  });
}

// Voice diary sent to the PC (voice_log.txt), so silent moments can be traced.
const DEVICE = /Mobi|Android|iPad|Tablet/i.test(navigator.userAgent) ? 'tablet/phone' : 'pc';
let WHO = null; // profile id of the child playing, so the diary can be read per child
export const setWho = (id) => { WHO = id; };
// A line in her diary (docs/logs.md). `at` (the time), `who` and `device` are taken: no entry may use those names.
function vlog(entry) {
  if (window.__fast || window.__collect) return; // test runs stay out of her diary
  const d = new Date();
  const at = `${d.toLocaleDateString('en-CA')} ${d.toTimeString().slice(0, 8)}.${String(d.getMilliseconds()).padStart(3, '0')}`;
  try { navigator.sendBeacon('/api/log', JSON.stringify({ at, who: WHO, device: DEVICE, ...entry })); } catch { /* optional */ }
}
export { vlog };

// Mithu's pictures, loaded once and kept: the browser drops a picture nobody holds, and then asks the server
// again at every change of pose (on a slow phone line he disappears for a moment).
let poses = null;

// When the browser refuses sound (no tap yet, e.g. after a page refresh), ask for one tap.
function tapToHear() {
  return new Promise((resolve) => {
    const b = document.createElement('button');
    b.className = 'tap-to-hear';
    b.innerHTML = `${ic('speaker')} Tap to hear`;
    b.onclick = () => { b.remove(); resolve(); };
    document.body.appendChild(b);
  });
}

let sayNo = 0;
export async function say(text, isLetter = false, rate = 1) {
  if (!text) return;
  const key = forCloud(text);
  if (window.__collect) { window.__said.add(key); return; }
  if (window.__fast) { window.__spoken?.push(text); return; }
  if (!isLetter) letterNo++;
  hush();
  sounding = null;
  const no = ++sayNo;
  const t0 = performance.now();
  let file = voiceMap?.[key];
  const source = file ? 'saved' : 'live';
  if (!file && voiceMap && key && key.length <= 300) {
    const t0 = Date.now();
    file = await fetchLive(key);
    vlog({ ev: 'live', ok: !!file, ms: Date.now() - t0, text: key.slice(0, 60) });
  }
  if (no !== sayNo) return; // something else started speaking meanwhile
  if (file) {
    let slow;
    needed = wholeVoice(file);
    let url = await Promise.race([needed, new Promise((r) => { slow = setTimeout(r, WAIT_VOICE, null); })]);
    clearTimeout(slow);
    if (no !== sayNo) return;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const info = await playFile(file, rate, url);
        const startMs = info.startedAt ? Math.round(info.startedAt - t0) : null;
        vlog({ ev: 'played', src: source, delayMs: startMs, lengthMs: info.startedAt ? Math.round(performance.now() - info.startedAt) : null, ...(rate !== 1 ? { rate } : {}), text: key.slice(0, 60) });
        return;
      } catch (why) {
        if (no !== sayNo) return;
        if (attempt) break;
        if (why !== 'blocked') {
          if (!url) break;
          url = null; // the copy in memory did not play: straight from the server
          here.delete(file);
          continue;
        }
        await tapToHear();
        if (no !== sayNo) return;
      }
    }
  }
  vlog({ ev: 'robot', delayMs: Math.round(performance.now() - t0), text: key.slice(0, 60) });
  await browserSay(text, rate);
}

function browserSay(text, rate = 1) {
  if (!('speechSynthesis' in window)) return Promise.resolve();
  return new Promise((resolve) => {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-IN';
    u.rate = 0.88 * rate;
    u.pitch = 1.15;
    const v = findVoice();
    if (v) u.voice = v;
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    u.onend = finish;
    u.onerror = finish;
    u.onstart = () => { sounding = { at: performance.now(), ms: 0, rate }; };
    setTimeout(finish, 1500 + (text.length * 80) / rate);
    speechSynthesis.speak(u);
  });
}

// Fixed phrases the voice maker records up front (praise is picked at random while playing).
export const PRAISE = ['Super!', 'Well done!', 'You got it!', 'Yay! Correct!', 'Awesome!', 'Great job!', 'Fantastic!'];
export const OOPS = ['Oops! Try again.', 'Not this one. Try again!', 'Almost! Try once more.'];
// What Mithu says by himself, in the language of the page: a page of a Hindi lesson has lang: 'hi'.
const SAYS = {
  en: {
    praise: PRAISE, oops: OOPS, look: (q) => `Look here! ${q}`, more: 'Yes! Find more!', next: 'Try this one next!',
    pairs: 'Match the pairs! Tap one, then tap its partner.', pair: ['Yes!', 'Correct!', 'Good!'], together: 'These two go together!',
    tiles: (w) => `Tap the ${w}s below`, recap: 'Last time we stopped here. Let us go on!',
    howMany: 'So, how many are there?', few: (w) => `Some ${w}s are missing. Try again!`, many: (w) => `Too many ${w}s! Take one out.`, red: (w) => `Almost! Look at the red ${w}.`,
    stars: (n) => `Hooray! You got ${n} star${n > 1 ? 's' : ''}!`,
  },
  hi: {
    praise: ['शाबाश!', 'बहुत बढ़िया!', 'अरे वाह!', 'बिल्कुल सही!', 'कमाल कर दिया!'], oops: ['अरे! फिर से कोशिश करो।', 'ये नहीं। एक बार और देखो।', 'थोड़ा और सोचो, फिर करो।'],
    look: (q) => q, more: 'हाँ! और ढूँढो!', next: 'अब इस पर tap करो!',
    pairs: 'चित्र और शब्द की जोड़ी बनाओ!', pair: ['हाँ!', 'सही!', 'वाह!'], together: 'ये दोनों साथ में हैं!',
    tiles: () => 'नीचे के अक्षर tap करो', recap: 'पिछली बार हम यहाँ रुके थे। चलो, आगे बढ़ते हैं!',
    howMany: 'तो बताओ, कुल कितने हैं?', few: () => 'कुछ अक्षर बाकी हैं। फिर से देखो!', many: () => 'एक अक्षर ज़्यादा है। उसे निकालो!', red: () => 'लाल अक्षर को फिर से देखो!',
    stars: (n) => ['', 'शाबाश! तुम्हें एक तारा मिला!', 'शाबाश! तुम्हें दो तारे मिले!', 'शाबाश! तुम्हें तीन तारे मिले!'][n],
  },
};
const saysOf = (st) => SAYS[st.lang] || SAYS.en;

// ---------- sounds (no files needed) ----------
let ac = null;
function tone(freq, dur, type = 'sine', when = 0, vol = 0.18) {
  try {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    const t = ac.currentTime + when;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + dur);
  } catch { /* sound is optional */ }
}
export const sfx = {
  good: () => { tone(660, 0.12); tone(990, 0.25, 'sine', 0.1); },
  bad: () => { tone(260, 0.18, 'triangle'); tone(200, 0.25, 'triangle', 0.12); },
  pop: () => tone(520, 0.08, 'sine', 0, 0.12),
  step: (f) => tone(420 + 520 * f, 0.06, 'sine', 0, 0.05), // rises while a letter is being traced
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'sine', i * 0.13)),
};

// Sparkles around any element on the page (used for the stars at the end).
export function burstAt(el, n = 10) {
  const r = el.getBoundingClientRect();
  const colors = ['#ffc83d', '#ff6b6b', '#4cc3ff', '#5fd38d', '#b38cff'];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const d = r.width * (0.7 + Math.random() * 0.4);
    const sp = document.createElement('span');
    sp.className = 'spark fixed';
    if (k % 2 === 0) sp.innerHTML = ic('star');
    sp.style.left = `${r.left + r.width / 2}px`;
    sp.style.top = `${r.top + r.height / 2}px`;
    sp.style.color = colors[k % colors.length];
    sp.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    sp.style.setProperty('--dy', `${Math.sin(a) * d}px`);
    document.body.appendChild(sp);
    setTimeout(() => sp.remove(), 800);
  }
}

export function confetti(host = document.body) {
  const bits = ['star', 'heart', 'dot'];
  const colors = ['#ffc83d', '#ff6b6b', '#4cc3ff', '#5fd38d', '#b38cff', '#ff9f43'];
  for (let i = 0; i < 36; i++) {
    const s = document.createElement('span');
    s.className = 'confetti';
    s.innerHTML = ic(pick(bits));
    s.style.color = pick(colors);
    s.style.left = `${Math.random() * 100}%`;
    s.style.animationDelay = `${Math.random() * 0.6}s`;
    s.style.fontSize = `${20 + Math.random() * 26}px`;
    host.appendChild(s);
    setTimeout(() => s.remove(), 3200);
  }
}

// ---------- shapes drawn with HTML/CSS ----------
const BLOCK_COLORS = ['#ff6b6b', '#ffc83d', '#4cc3ff', '#5fd38d', '#b38cff', '#ff9f43'];
const SHAPES = {
  box: () => '<i class="rim"></i>',
  table: () => '<i class="t-top"></i><i class="t-leg l"></i><i class="t-leg r"></i>',
  shelf: () => '<i class="sh-side l"></i><i class="sh-side r"></i>'
    + '<i class="sh-plank" style="top:31%"></i><i class="sh-plank" style="top:64%"></i><i class="sh-plank" style="top:97%"></i>',
  book: () => '<i class="spine" style="top:15%"></i><i class="spine" style="top:78%"></i>',
  pencil: () => '<i class="eraser"></i><i class="body"></i><i class="tip"></i>',
  ribbon: () => '',
  tower: (it) => Array.from({ length: it.n }, (_, k) => `<i style="--c:${BLOCK_COLORS[k % BLOCK_COLORS.length]}"></i>`).join(''),
  scoop: () => '',
  cone: () => '',
  bogie: () => '<i class="car"></i><i class="wheel l"></i><i class="wheel r"></i>',
  scale: () => '<i class="base"></i><i class="post"></i><div class="beam"><i class="bar"></i>'
    + '<i class="str l"></i><i class="str r"></i><i class="pan l"></i><i class="pan r"></i></div><i class="pivot"></i>',
  card: (it) => `<b${it.fold ? ' class="fold"' : ''}>${picsIn(it.text)}</b>${it.sub ? `<small>${it.sub}</small>` : ''}`,
  stick: () => '',
  bundle: () => `${'<i></i>'.repeat(10)}<em></em>`,
  plate: () => '<img class="shape-img" src="pictures/plate-empty.svg" alt="" draggable="false">',
  bowl: () => '<img class="shape-img" src="pictures/bowl-empty.svg" alt="" draggable="false">',
  bead: () => '',
  abacus: (it) => {
    const beads = (n, x, c) => Array.from({ length: n }, (_, k) => `<i class="ab-bead" style="left:${x}%;bottom:${12 + k * 8.6}%;--c:${c}"></i>`).join('');
    return '<i class="ab-rod" style="left:30%"></i><i class="ab-rod" style="left:70%"></i><i class="ab-base"></i>'
      + `${beads(it.t || 0, 30, '#3d8bff')}${beads(it.o || 0, 70, '#ff4d4d')}`
      + '<span class="ab-l" style="left:30%">T</span><span class="ab-l" style="left:70%">O</span>';
  },
};
const PROP_SHAPES = new Set(['box', 'table', 'shelf', 'scale', 'cone', 'plate']);
const isProp = (it) => it.p || PROP_SHAPES.has(it.shape);
const RERENDER_KEYS = ['text', 'sub', 't', 'o'];

// Number line tiles a..b (plus the line behind them), shared by lessons and the hop step.
export function numberLine(a, b, y = 72) {
  const n = b - a + 1;
  const w = Math.min(10, 92 / n);
  const h = w * 1.5;
  const x0 = 50 - (w * n) / 2;
  return [
    { id: 'nl', shape: 'ribbon', x: 50, y, w: w * n + 2, h: 1.4, color: '#4a5568', p: 1, z: 1 },
    ...Array.from({ length: n }, (_, k) => ({
      id: `n${a + k}`, shape: 'card', text: String(a + k), x: x0 + w * (k + 0.5), y, w: w * 0.86, h, fs: h * (b > 9 ? 0.4 : 0.5), color: '#dff1ff',
    })),
  ];
}

// Letter sounds for the voice (phonics, not letter names).
export const SOUNDS = {
  a: 'aa', b: 'buh', c: 'kuh', d: 'duh', e: 'eh', f: 'fuh', g: 'guh', h: 'huh', i: 'ih', j: 'juh', k: 'kuh', l: 'luh', m: 'muh',
  n: 'nuh', o: 'aw', p: 'puh', q: 'kwuh', r: 'ruh', s: 'suh', t: 'tuh', u: 'uh', v: 'vuh', w: 'wuh', x: 'ks', y: 'yuh', z: 'zuh',
};
// While she is learning b and d, b is always blue and d always red.
export const colorize = (text, on) => (on
  ? String(text).replace(/[bd]/g, (ch) => `<span class="${ch === 'b' ? 'c-b' : 'c-d'}">${ch}</span>`)
  : String(text));

const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---------- the player ----------
let run = null; // current unit run; set to null when stopped

// ----- letter tracing ("ghuntvu") -----
// Strokes on a 400 × 300 page with four writing lines (top 45, middle 130, base 228, bottom 275).
const TRACE = {
  b: { color: '#2f6fe0', strokes: ['M175 45 L175 228', 'M175 174 C188 138 256 128 258 180 C260 232 200 240 175 212'],
    how: 'Down the stick, then up and around!' },
  d: { color: '#e03131', strokes: ['M240 152 C222 126 146 128 144 180 C142 232 214 240 240 212', 'M240 45 L240 228'],
    how: 'Around like a c, then down the stick!' },
};
// Every round has a line to trace (a blank page is too hard at this age), with less help each time:
// a wide band with arrows, then dots with arrows, then a thin line.
const TRACE_SAY = {
  full: 'Now you! Start at the green dot.',
  dotted: 'Again! Follow the dots.',
  thin: 'Now on the thin line. Start at the green dot!',
  dot: 'Start at the green dot!',
  resume: 'Keep going from the green dot!',
  slide: 'Now slide your finger along the line!',
  watch: 'Watch the green dot. Then you try!',
};
export const TRACE_LEVELS = ['full', 'full', 'dotted', 'dotted', 'thin'];
// What Mithu says while she speaks (recorded ahead, like all fixed lines).
const SPEAK_SAY = {
  nothing: 'I could not hear you. Hold the red button and talk louder!',
  mic: 'Ask a grown-up to allow the microphone.',
  offline: 'I cannot listen right now. Let us go on!',
  again: 'Almost! Listen, then say it again.',
  againAnswer: 'Good try! Think about the story and try again.',
  hearAgain: 'Good try! Listen to that part again.',
  listen: 'Listen!',
  goOn: 'Good try! Let us go on.',
  idea: 'What a lovely idea!',
  more: 'Tell me a little more!',
  stuck: 'Here is a little help. Listen.',
  holdMic: 'Hold the red button and tell me!',
  tapIt: 'Tap the right picture!',
  thisOne: 'Look! This one. Tap it!',
  okay: "That's okay!",
  together: 'Let us say it together!',
};
// Her words are right, only the capital letter or the full stop is not (sentence). Until 31 Dec Mithu said "Some words are missing".
const MARK_SAY = {
  dot: 'Your words are right! Now put the full stop at the end.', capital: 'Your words are right! Now start with the capital letter.',
  both: 'Your words are right! Now a capital letter first, and a full stop at the end.',
};
// "Say it with me" (a speak step of kind 'echo'): practice, not a test. Two tries at most, and it
// always ends happily (PLAN_teaching_method.html, part 4e).
const ECHO_SAY = { super: 'Super!', some: 'Good! Listen.', again: 'One more time!', english: 'In English!', listen: 'Listen.', turn: 'Your turn!', done: 'Well done!', goOn: 'Let us go on!' };
// The same in a Hindi lesson (lang: 'hi'), where she reads a Hindi sentence aloud.
const ECHO_HI = { super: 'शाबाश!', some: 'अच्छा! फिर से सुनो।', again: 'एक बार और!', english: 'फिर से सुनो।', listen: 'सुनो।', turn: 'अब तुम बोलो!', done: 'बहुत बढ़िया!', goOn: 'चलो, आगे चलते हैं!' };
// "Make the sentence" (a make step). CAPITAL is said once, after the first sentence she ever makes.
const LIKE_SHOW = 'Listen, and make the sentence! 🔊';
const MAKE_SAY = { dot: 'Now the full stop!', dotLast: 'The full stop comes at the end!' };
const CAPITAL = ['capital letter', 'हर sentence capital letter से शुरू होता है, और full stop पर ख़त्म होता है।', 'A capital letter first, a full stop at the end.'];
// "I don't know" is not a wrong answer: Mithu shows the answer and she says it after him.
const DONT_KNOW = ["don't know", 'dont know', 'do not know', 'no idea', 'i forgot', 'पता नहीं', 'नहीं पता', 'मालूम नहीं', 'pata nahi', 'nahi pata', 'pata nahin'];

// ---------- every line a step says ----------
// One list, used twice: when a part begins the server is asked for the lines that have no recording yet, and
// tools/voice_lines.mjs lists the lines of all lessons, to be recorded before she gets there. (Left out: a few
// messages that depend on what she did wrong, like "Word number 3 is runs.".)
const finalSay = (words) => { const t = words.join(' ').replace(/ ([.,!?])/g, '$1'); return /[.!?]$/.test(t) ? t : `${t}!`; };
const upTo = (n) => Array.from({ length: n }, (_, k) => String(k + 1));
const inTens = (n) => { const t = Math.floor(n / 10), o = n % 10; return `${t} ten${t === 1 ? '' : 's'} and ${o} one${o === 1 ? '' : 's'}.`; };
const tensAndOnes = (n) => `${n}! ${inTens(n)}`;
// After a wrong build: more or fewer sticks (always recorded lines, so without the number she made), then the tens and ones.
const BUILD_HELP = { more: (n) => `We need ${n}. Add more!`, less: (n) => `We need ${n}. Take some away!`, tens: (n) => `${n} is ${inTens(n)} Try again!` };
// A sentence she reads alone (choose with step.read): its words, and how Mithu says one of them when she taps it. A little word
// (the, a, an) comes with the next one: alone "a" sounded like "hey". Before an empty place (____) it comes with the one before it.
const readWords = (text) => text.split(' ');
const oneWord = (w, k, all) => `${(!/^(the|an?)$/i.test(w) || !all[k + 1] ? w : all[k + 1][0] !== '_' ? `${w} ${all[k + 1]}` : `${all[k - 1] || ''} ${w}`).trim().replace(/[.,!?]/g, '').toLowerCase()}!`;
const TYPE_LINES = {
  speak: (st) => [st.text, st.begin, st.longer, ...(st.kind === 'frame' ? [ECHO_SAY.done, ECHO_SAY.turn] : []), ...(st.plain ? readWords(st.text).map(oneWord) : []), st.answer, ...Object.values(SPEAK_SAY), ...(st.kind === 'echo' ? Object.values(st.lang === 'hi' ? ECHO_HI : ECHO_SAY) : [])],
  pick: (st) => Object.values(st.lines || {}),
  make: (st) => [st.text, ...st.parts.flatMap((p) => (p.given ? [] : [p.ask, p.askHi, p.text])), ...Object.values(MAKE_SAY), CAPITAL[1]],
  match: (st) => [st.tip?.[1], ...st.pairs.flatMap((p) => p.map((side) => side?.say)), !st.say && saysOf(st).pairs, ...saysOf(st).pair, saysOf(st).together],
  story: (st) => [...st.parts.flatMap((p) => p.lines || [])],
  trace: (st) => [`Let's write ${st.letter}! Watch me first.`, TRACE[st.letter].how, ...Object.values(TRACE_SAY)],
  blend: (st) => [...[...st.word].map((l) => SOUNDS[l] || l), `${st.answer}!`, !st.say && 'Tap each letter and listen. Then find the picture!', 'Which picture is it? Tap it!', 'Not this one. Tap the letters again and listen!'],
  sentence: (st) => (st.letters
    ? [...st.answer, ...(st.extra || [])].map((l) => (st.sounds ? st.sounds[l] : SOUNDS[l] || l)).concat(`${st.answer.join('')}!`, ...['few', 'many', 'red'].map((k) => saysOf(st)[k]('letter')))
    : [...st.answer, ...(st.extra || [])].filter((w) => /\w/.test(w)).concat((st.answers || [st.answer]).map(finalSay), 'Some words are missing. Try again!', 'Too many words! Take one out.', 'Almost! Look at the red word.', ...Object.values(MARK_SAY), 'Almost! Where does the full stop go?')),
  count: (st) => { const n = st.scene.filter((it) => !isProp(it)).length; return [...(st.nums ? Object.values(st.nums) : upTo(n)), st.ask || saysOf(st).howMany]; },
  hop: (st) => {
    const size = st.size || 1;
    const at = (k) => st.from + (st.dir || 1) * size * k;
    return [...upTo(st.steps).map((k) => (size > 1 ? String(at(+k)) : k)), `Froggy is on ${at(st.steps)}!`, st.fact];
  },
  build: (st) => [!st.say && `Make ${st.target}!`, tensAndOnes(st.target), ...upTo(Math.max(st.target, 20)), ...Object.values(BUILD_HELP).map((help) => help(st.target)),
    '10 ones! Let us tie them into 1 ten!', 'That is enough tens for now!', 'Only 9 beads fit on the ones rod. 10 ones make 1 ten!'],
  drag: (st) => [!st.hint && 'Put it here, in the glowing place!'],
  choose: (st) => (st.read ? [st.read, ...readWords(st.read).map(oneWord)].filter((t) => !t.includes('_')) : []), // (a sentence with a gap is never said)
  order: (st) => [!st.hint && saysOf(st).next],
  tap: (st) => [!st.hint && saysOf(st).look(st.say), st.all && saysOf(st).more, ...TYPE_LINES.choose(st)],
  mission: () => ['Wow! Mission complete!'],
};
// A page (or a part of one) that follows her own choice: { by: 'where', of: { park: ..., shop: ... } }. The choice was
// made on a pick page and is kept in picks.where. chosen() gives the page as it is for her; everyWay() all of them.
const isBy = (v) => !!v && typeof v === 'object' && 'by' in v && 'of' in v;
export function chosen(v, picks) {
  if (isBy(v)) return chosen(v.of[picks[v.by]] ?? Object.values(v.of)[0], picks);
  if (Array.isArray(v)) return v.map((x) => chosen(x, picks));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, chosen(x, picks)]));
  return v;
}
export const everyWay = (v) => (isBy(v) ? Object.values(v.of).flatMap(everyWay) : [v]);
export const stepLines = (st) => (isBy(st) ? everyWay(st).flatMap(stepLines) : [
  st.say, st.sayHi, st.enHint, st.recast, st.recastWord, st.tellAnswer, st.after?.say, st.mission, st.hiHelp?.hi, st.hiHelp?.en,
  ...[].concat(st.hint || [], st.hiHint || [], st.hiReply || []),
  ...(st.beats || []).flatMap((b) => [b.say, b.hiBtn?.hi, b.hiBtn?.en]),
  st.fill && `${st.fill.word}!`,
  ...(TYPE_LINES[st.type]?.(st) || []),
  ...(st.lang ? [...saysOf(st).praise, ...saysOf(st).oops] : []),
].flatMap(everyWay).filter((t) => t && typeof t === 'string'));
// Lines that belong to no step.
export const ALWAYS = [...PRAISE, ...OOPS, SAYS.en.recap, SAYS.hi.recap, ...[1, 2, 3].flatMap((n) => [SAYS.en.stars(n), SAYS.hi.stars(n)])];

// She leaves the app in the middle of a lesson (the phone is locked, another app), or comes back to it: for her
// diary. A closed app leaves no other trace, and the page she stopped on tells what was too long or too hard.
document.addEventListener('visibilitychange', () => {
  if (run?.page) vlog({ ev: document.visibilityState === 'hidden' ? 'away' : 'back', ...run.page() });
});

export function stopUnit() {
  if (!run) return;
  run.stopped = true;
  run.leave?.();
  run.wake?.('stop');
  run.ro?.disconnect();
  stopSpeech();
  closeMic();
  run = null;
}

export async function playUnit(root, unit, ctx) {
  stopUnit();
  // free: mistakes that cost no star ("I don't know"). talkMs: how long Mithu spoke English and Hindi
  // (the report shows the Hindi share). easy / hard: the adventure got easier or harder (see the main loop).
  // ctx.left: she left this lesson half-way, and goes on. What ctx.onPlace told last: her page and all she had done.
  const left = ctx.left || {};
  // picks: what she chose for her own story (pick pages), also from an earlier part of it (ctx.picks).
  // unit.draw: what chance chooses instead, anew at each start (which sentence is true), or how she did before (ctx.runs: the kept
  // sessions of this lesson; help: how much Mithu helps, lessons/english-say-it.js). Kept when she goes on.
  const me = { picks: { ...ctx.picks, ...unit.draw?.(ctx.runs), ...left.picks }, stopped: false, mistakes: 0, free: left.free || 0, talkMs: { en: 0, hi: 0, ...left.talkMs }, hiPress: left.hiPress || 0, wrongRow: 0, rightRow: 0, easy: false, hard: false };
  run = me;
  // Which words she already knows in English (ctx.memory, kept with her progress): their Hindi is left out.
  const mem = ctx.memory || null;
  prefetch([...ALWAYS, ...unit.steps.flatMap(stepLines)]);

  // Its pictures too: one that changes in the middle of a sentence must be there in time, also on a slow phone
  // line. Page by page from where she starts, two at a time, so the first picture never waits behind the others.
  const begin = left.at || 0;
  const drawn = (steps) => picsIn(JSON.stringify(steps, (k, v) => (k === 'color' || k === 'c' ? undefined : v))).match(/pictures\/[a-z0-9-]+\.svg/g) || [];
  const toLoad = [...new Set([...drawn(unit.steps.slice(begin)), ...drawn(unit.steps.slice(0, begin))])];
  me.pictures = []; // kept, so the browser shows them again without asking the server
  const loadNext = () => {
    if (!toLoad.length || me.stopped) return;
    const im = new Image();
    im.onload = im.onerror = () => needed.then(loadNext); // the line she waits for comes first
    im.src = toLoad.shift();
    me.pictures.push(im);
  };
  loadNext();
  loadNext();

  root.innerHTML = `
    <header class="topbar play-bar">
      <button class="btn-round" data-exit aria-label="Close">${ic('x')}</button>
      <button class="btn-round nav-btn" data-back aria-label="Previous question">${ic('back')}</button>
      <div class="progress"><i class="fill"></i><span class="tip">${ic('star', 'lit')}</span></div>
      <button class="btn-round nav-btn" data-pause aria-label="Pause" hidden>${ic('pause')}</button>
      <button class="btn-round nav-btn" data-skip aria-label="Skip">${ic('skip')}</button>
    </header>
    <div class="play-main">
      <div class="stage"></div>
      <div class="panel">
        <div class="talk">
          <div class="buddy">${mascot('idle')}</div>
          <div class="bubble"><span class="prompt"></span></div>
          <div class="talk-btns">
            <button class="btn-round replay" aria-label="Say again">${ic('speaker')}</button>
            <button class="btn-round hindi-btn" aria-label="Hindi help" hidden>हिंदी</button>
          </div>
        </div>
        <div class="actions"></div>
      </div>
    </div>`;

  const $ = (s) => root.querySelector(s);
  const stage = $('.stage');
  const main = $('.play-main');
  const panel = $('.panel');
  const actions = $('.actions');
  root.querySelector('[data-exit]').onclick = ctx.onExit;
  const pauseBtn = $('[data-pause]');
  me.pauses = 0;
  const setPaused = (on) => {
    me.paused = on;
    pauseBtn.innerHTML = ic(on ? 'play' : 'pause');
    pauseBtn.setAttribute('aria-label', on ? 'Play' : 'Pause');
  };
  setPaused(false);
  pauseBtn.onclick = () => {
    setPaused(!me.paused);
    if (me.paused) { me.pauses++; stopSpeech(); } else me.unpause?.();
  };

  // The picture (stage, 4:3) gets as big as it can. On a wide screen the buddy and the
  // buttons sit beside it, otherwise under it. me.reserve keeps room for the answer buttons.
  // me.tall: a page to read (step.tall). On a phone it is as high as there is room (me.high times its width, at most
  // me.tall times), so its letters are big and a whole story fits; beside the buddy it is as wide as any picture.
  // A matching game is higher too: nothing stands under it, and its cards and pictures are easier to see and to tap.
  // me.making: she builds a sentence. On a wide screen the picture and the buddy go on top, and the sentence
  // gets the whole width: beside the picture it was broken over two lines and ran off the bottom.
  me.reserve = 90;
  me.tall = 0;
  me.high = 1;
  // me.plain: a page with only a sentence on it. On a small phone it gets less high, never narrower: its letters stay big.
  me.making = false;
  me.plain = false;
  const shape = () => (me.tall ? me.high : 0.75);
  const setStage = (w) => {
    stage.style.width = `${w}px`;
    stage.style.height = `${w * shape()}px`;
    // --u: the size of the letters and pictures on it. In a matching game they grow just as much as their cards.
    stage.style.setProperty('--u', `${(w * (shape() < 1 ? 0.75 : me.tall < 1.6 ? shape() : 1.2)) / 100}px`);
  };
  const fit = () => {
    const W = main.clientWidth;
    const H = main.clientHeight;
    if (!W || !H) return;
    const left = H - 100 - me.reserve - 28;
    const high = Math.max(1, Math.min(me.tall || 1.6, left / W));
    const stackW = Math.min(W, left / (me.tall ? high : 0.75), 1100);
    const sideW = Math.round(Math.min(400, Math.max(270, W * 0.3)));
    const sideStage = Math.min(W - sideW - 24, (H - 8) / 0.75, 1100);
    const side = W >= 720 && sideStage > stackW * 1.12;
    me.high = side ? 0.75 : high;
    const build = side && me.making;
    const above = H - 262; // room for the picture above the sentence and its pieces
    main.classList.toggle('side', side && !build);
    main.classList.toggle('build', build);
    main.classList.toggle('low', build && above < 130);
    const paper = me.plain && !side;
    const w = Math.floor(Math.max(180, build ? Math.min(W - 444, above / 0.75, 700) : side ? sideStage : paper ? Math.max(stackW, Math.min(W, 480)) : stackW));
    setStage(w);
    if (paper) stage.style.height = `${Math.floor(Math.min(w * 0.75, Math.max(110, left)))}px`;
    // Under a picture made small to save height, the words and buttons still get the whole phone's width.
    // Beside the picture they get what is left of the width.
    panel.style.width = build ? '' : `${side ? Math.max(sideW, Math.min(480, W - w - 24)) : Math.max(w, Math.min(W, 640))}px`;
    main.classList.remove('scroll', 'tight', 'snug', 'compact', 'no-scene');
    me.squeezed = false;
  };
  // The words and the buttons come first. When they need more room than was kept (a small phone, a long
  // sentence), the picture gets smaller: only smaller within a page, so it does not jump while Mithu talks.
  // Beside the picture (a phone held sideways, a tablet with much on the page) Mithu gets small first, and if
  // that is not enough the picture gives some of its width to the words.
  // Each page starts from the full size again (me.squeezed).
  const squeeze = () => {
    const H = main.clientHeight;
    if (!H || main.classList.contains('build')) return;
    if (main.classList.contains('side')) {
      const over = () => panel.offsetHeight > H;
      if (!over()) return;
      main.classList.add('snug');
      me.squeezed = true;
      for (let w = stage.offsetWidth - 30; over() && w >= 170; w -= 30) {
        setStage(w);
        panel.style.width = `${main.clientWidth - w - 24}px`;
      }
      main.classList.toggle('scroll', over());
      return;
    }
    const room = () => H - 14 - panel.offsetHeight; // the height left for the picture
    if (stage.offsetHeight <= room() + 1) return;
    if (me.tall && me.high > 1) { // a page to read gets less high first
      me.high = Math.max(1, room() / stage.offsetWidth);
      setStage(stage.offsetWidth);
      me.squeezed = true;
      if (stage.offsetHeight <= room() + 1) return;
    }
    // She builds a sentence: the little pictures on the pieces tell her what they mean, and the picture on top
    // shows the same things. So the question gets smaller first, then the top picture goes, and the pieces
    // lose their pictures last.
    if (me.making && room() < 130) {
      main.classList.add('compact');
      me.squeezed = true;
      if (room() < 110 && panel.querySelector('.m-tile img.pic')) {
        main.classList.add('no-scene');
        if (panel.offsetHeight > H) main.classList.add('tight');
        main.classList.toggle('scroll', panel.offsetHeight > H);
        return;
      }
    }
    if (me.plain && room() >= 110) {
      stage.style.height = `${Math.floor(room())}px`;
      me.squeezed = true;
      return;
    }
    const w = Math.max(120, Math.min(stage.offsetWidth, Math.floor(room() / shape())));
    setStage(w);
    me.squeezed = true;
    main.classList.toggle('scroll', w * shape() > room() + 1);
  };
  me.fit = fit;
  me.ro = new ResizeObserver((seen) => {
    if (seen.some((e) => e.target === main)) fit();
    squeeze();
  });
  me.ro.observe(main);
  me.ro.observe(panel);
  fit(); // at once: the words of the first page are fitted to their cards (keepIn), and those need the stage's width

  // Every wait in a step goes through this, so closing the lesson stops it at once.
  const waitFor = (promise) => new Promise((resolve) => {
    me.wake = resolve;
    promise.then(resolve);
  });

  let prompt = '';
  // A step can show different words than it speaks (step.show), so the bubble never gives the answer away.
  let hidden = null;
  // A help line can show a small picture in the bubble (step.hintPic, like bat + ball for b).
  // Mithu's pose follows what is happening: talking, pointing while explaining, jumping for a right
  // answer, scratching his head for a wrong one, standing still otherwise.
  poses ||= Object.values(MASCOT).map((n) => Object.assign(new Image(), { src: `pictures/${n}.svg` }));
  let speaking = false;
  let talkNo = 0;
  let reactPose = null;
  let reactUntil = 0;
  const showPose = () => {
    const pose = Date.now() < reactUntil ? reactPose : speaking ? (me.teaching ? 'point' : 'talk') : 'idle';
    const im = $('.buddy img');
    if (im && im.dataset.pose !== pose) { im.src = `pictures/${MASCOT[pose]}.svg`; im.dataset.pose = pose; }
  };
  // rate: STORY_RATE for a story sentence (the replay button says it again at the same pace).
  let promptRate = 1;
  let promptShown = null;
  // A question shows its question word with the Hindi (Where = कहाँ), so the English question is
  // understood without a whole Hindi sentence (step.qw).
  let chip = null;
  // shownText: other words in the bubble than the spoken ones. Hindi is heard, English is read: while
  // Mithu explains in Hindi the bubble shows the short English it belongs to, never the Hindi text.
  const talk = async (text, withPic, rate = 1, shownText = null) => {
    prompt = text;
    promptRate = rate;
    promptShown = shownText;
    const words = shownText ?? text;
    const shown = hidden && words === hidden.say ? hidden.show : words;
    $('.prompt').innerHTML = (withPic ? pic(withPic, 'pic hint-pic') : '') + (chip && words === chip.say ? `<span class="qw-chip">${chip.html}</span> ` : '') + shown.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]).replace(/\n/g, '<br>').replace(/\s*🔊\s*$/, ` ${ic('speaker', 'hint')}`);
    $('.buddy').classList.add('speaking');
    speaking = true;
    showPose();
    const no = ++talkNo;
    const t0 = performance.now();
    await say(text, false, rate);
    me.talkMs[DEVA.test(text) ? 'hi' : 'en'] += performance.now() - t0;
    if (no !== talkNo) return; // cut off by the next line, which is being said now
    speaking = false;
    showPose();
    $('.buddy').classList.remove('speaking');
  };
  // A question is asked in English. Its Hindi (step.sayHi) is help: after a second wrong answer, when
  // she stays quiet, or from the Hindi button. With step.alsoHi the Hindi follows at once; it is skipped when something else has started talking meanwhile.
  const sayStep = async (step) => {
    await talk(step.say);
    if (!step.sayHi || !step.alsoHi || run !== me || me.stopped || prompt !== step.say) return;
    await talk(step.sayHi, null, 1, step.say);
  };
  // Two buttons beside the bubble. The Hindi button (हिंदी) says the Hindi of what is happening now, once: the
  // English is not said again after it (English - Hindi - English irritated her), unless the button cut the
  // English off. The speaker says the English words that are written in the bubble.
  // A story page waits for either (hold), and does not say the same Hindi a second time (teach, me.hiSaid).
  let hiNow = null; // { hi, en, show: the English as it is written, when that is not just en, story }
  let hold = null;
  const holding = (p) => { hold = p; p.finally(() => { if (hold === p) hold = null; }); };
  const setHi = (h) => { hiNow = h || null; $('.hindi-btn').hidden = !hiNow; };
  const sayEnglish = (h) => talk(h.en, null, h.story ? STORY_RATE : 1, h.show);
  $('.hindi-btn').onclick = () => {
    if (!hiNow) return;
    const h = hiNow;
    me.hiPress++;
    vlog({ ev: 'hindi-button', unit: unit.id, text: h.hi.slice(0, 60) });
    holding((async () => {
      const pauses = me.pauses;
      const cut = speaking && prompt === h.en;
      await talk(h.hi, null, 1, h.show || h.en);
      if (prompt !== h.hi || me.stopped || pauses !== me.pauses) return;
      me.hiSaid = h.hi;
      if (cut && !h.story) await sayEnglish(h); // a story page says a line that was cut off again itself
    })());
  };
  $('.replay').onclick = () => holding(hiNow && prompt === hiNow.hi ? sayEnglish(hiNow) : talk(prompt, null, promptRate, promptShown));
  // The buddy jumps for a right answer and tilts its head for a wrong one.
  const buddyDo = (cls) => {
    reactPose = cls === 'cheer' ? 'cheer' : 'oops';
    reactUntil = Date.now() + 1300;
    showPose();
    setTimeout(showPose, 1350);
    const b = $('.buddy');
    b.classList.remove('cheer', 'hmm');
    void b.offsetWidth;
    b.classList.add(cls);
    setTimeout(() => b.classList.remove(cls), 900);
  };
  let own = SAYS.en; // his own lines, in the language of this page
  const praise = () => pick(own.praise);
  const oops = () => pick(own.oops);

  // ----- scene -----
  let items = {};
  let sceneNo = 0;
  let labelNo = 0;
  function place(id) {
    const { it, el, front } = items[id];
    for (const node of [el, front].filter(Boolean)) {
      node.style.left = `${it.x}%`;
      node.style.top = `${it.y}%`;
      if (it.e) node.style.fontSize = `calc(var(--u) * ${it.s})`;
      else { node.style.width = `${it.w}%`; node.style.height = `${it.h}%`; }
      node.style.setProperty('--tilt', `${it.tilt || 0}deg`);
      node.style.transform = `translate(-50%, -50%)${it.flip ? ' scaleX(-1)' : ''}`;
      node.style.opacity = it.hide ? 0 : '';
      if (it.color) node.style.setProperty('--c', it.color);
    }
    if (it.shape === 'card') {
      const long = String(it.text ?? '').length > 3;
      el.style.fontSize = `calc(var(--u) * ${it.fs ?? it.h * (long ? 0.34 : 0.55)})`;
      keepIn(el, (stage.clientWidth * it.w) / 100);
    }
    el.style.zIndex = it.z ?? (it.e ? 5 : 2);
    if (front) front.style.zIndex = 8;
  }
  // Words never stick out of their card: when they are too wide for it, they get smaller.
  function keepIn(card, width) {
    if (!width) return;
    for (const t of card.querySelectorAll('b, small')) {
      t.style.fontSize = '';
      const over = t.offsetWidth / (width * 0.93);
      if (over > 1) t.style.fontSize = `${parseFloat(getComputedStyle(t).fontSize) / parseFloat(getComputedStyle(card).fontSize) / over}em`;
    }
  }
  function scene(list = [], bg = 'park') {
    stage.className = `stage bg-${bg}`;
    stage.innerHTML = '';
    items = {};
    sceneNo++;
    list.forEach((src, k) => addItem(src, k));
  }
  // Each new thing pops in (a little after the one before); main pictures float gently.
  function addItem(src, k = 0) {
    {
      const it = { ...src };
      const el = document.createElement('div');
      el.className = it.e ? 'item emoji' : `item shape ${it.shape}`;
      if (it.p && it.e && !it.calm) el.classList.add('main');
      if (it.anim) el.classList.add(`anim-${it.anim}`);
      el.classList.add('enter');
      el.style.animationDelay = `${Math.min(k, 8) * 60}ms`;
      el.addEventListener('animationend', (ev) => {
        if (ev.target !== el || !el.classList.contains('enter')) return;
        el.classList.remove('enter');
        el.style.animationDelay = '';
      });
      el.dataset.id = it.id;
      if (it.e) el.innerHTML = pic(it.e);
      else el.innerHTML = SHAPES[it.shape]?.(it) ?? '';
      if (it.color) el.style.setProperty('--c', it.color);
      stage.appendChild(el);
      let front = null;
      if (it.shape === 'box') {
        front = document.createElement('div');
        front.className = 'item shape box-front';
        if (it.color) front.style.setProperty('--c', it.color);
        front.innerHTML = '<i></i>';
        stage.appendChild(front);
      }
      items[it.id] = { it, el, front };
      place(it.id);
      return items[it.id];
    }
  }
  const update = (id, change) => {
    const entry = items[id];
    if (!entry) return;
    const newPic = entry.it.e && change.e && change.e !== entry.it.e;
    Object.assign(entry.it, change);
    if (newPic) { // a new picture (a story turning its page) pops in like a new thing
      entry.el.innerHTML = pic(entry.it.e);
      entry.el.classList.remove('enter');
      void entry.el.offsetWidth;
      entry.el.classList.add('enter');
    }
    if (!entry.it.e && RERENDER_KEYS.some((k) => k in change)) entry.el.innerHTML = SHAPES[entry.it.shape]?.(entry.it) ?? '';
    place(id);
  };
  // Props never take taps, so a tap on a marble in a bowl reaches the bowl.
  const calmProps = () => Object.values(items).forEach(({ it, el }) => { if (isProp(it)) el.style.pointerEvents = 'none'; });

  function label(l) {
    for (const one of [].concat(l)) {
      const d = document.createElement('div');
      d.className = 'word';
      d.innerHTML = picsIn(one.text);
      d.style.left = `${one.x}%`;
      d.style.top = `${one.y}%`;
      if (one.c) d.style.background = one.c;
      stage.appendChild(d);
      const halfW = (d.offsetWidth / stage.clientWidth) * 50 + 1;
      const halfH = (d.offsetHeight / stage.clientHeight) * 50 + 1;
      d.style.left = `${Math.min(100 - halfW, Math.max(halfW, one.x))}%`;
      d.style.top = `${Math.min(100 - halfH, Math.max(halfH, one.y))}%`;
    }
    sfx.pop();
  }
  const clearLabels = () => { labelNo++; stage.querySelectorAll('.word, .zone').forEach((n) => n.remove()); };
  function flash(id, cls, ms = 900) {
    const el = items[id]?.el;
    if (!el) return;
    el.classList.remove('enter');
    el.style.animationDelay = '';
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    // An earlier flash must not end this one early (the right answer's long pulse after a short one).
    el.flashT ||= {};
    clearTimeout(el.flashT[cls]);
    el.flashT[cls] = setTimeout(() => el.classList.remove(cls), ms);
  }
  function badge(id, text, cls = '') {
    const b = document.createElement('span');
    b.className = `badge ${cls}`;
    b.innerHTML = text;
    items[id].el.appendChild(b);
  }

  // A little burst of stars and dots from a thing she got right.
  function burst(el, n = 12) {
    if (!el?.isConnected) return;
    const r = el.getBoundingClientRect();
    const s = stage.getBoundingClientRect();
    const cx = r.left - s.left + r.width / 2;
    const cy = r.top - s.top + r.height / 2;
    const reach = Math.max(r.width, r.height) * 0.75 + 20;
    const colors = ['#ffc83d', '#ff6b6b', '#4cc3ff', '#5fd38d', '#b38cff', '#ff9f43'];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.4;
      const d = reach * (0.6 + Math.random() * 0.5);
      const sp = document.createElement('span');
      sp.className = 'spark';
      if (k % 3 === 0) sp.innerHTML = ic('star');
      sp.style.left = `${cx}px`;
      sp.style.top = `${cy}px`;
      sp.style.color = colors[k % colors.length];
      sp.style.setProperty('--dx', `${Math.cos(a) * d}px`);
      sp.style.setProperty('--dy', `${Math.sin(a) * d}px`);
      stage.appendChild(sp);
      setTimeout(() => sp.remove(), 800);
    }
  }
  // Move a letter from a tapped card into the gap in a word (or any spot), in an arc.
  async function flyLetter(fromEl, toEl, html) {
    const s = stage.getBoundingClientRect();
    const src = (fromEl.querySelector('b') || fromEl).getBoundingClientRect();
    const dst = toEl.getBoundingClientRect();
    const fromSize = parseFloat(getComputedStyle(fromEl).fontSize);
    const toSize = parseFloat(getComputedStyle(toEl).fontSize);
    const ghost = document.createElement('div');
    ghost.className = 'ghost';
    ghost.innerHTML = html;
    ghost.style.left = `${src.left - s.left + src.width / 2}px`;
    ghost.style.top = `${src.top - s.top + src.height / 2}px`;
    ghost.style.fontSize = `${fromSize}px`;
    stage.appendChild(ghost);
    fromEl.classList.add('given');
    const dx = dst.left + dst.width / 2 - (src.left + src.width / 2);
    const dy = dst.top + dst.height / 2 - (src.top + src.height / 2);
    const k = toSize / fromSize;
    const lift = Math.min(-40, dy / 2 - 60);
    await ghost.animate([
      { transform: 'translate(-50%, -50%) scale(1)' },
      { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${lift}px)) scale(${(1 + k) / 2 + 0.15})`, offset: 0.55 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${k})` },
    ], { duration: 650, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' }).finished.catch(() => {});
    ghost.remove();
  }
  // After a right letter: it flies into the word, the word is complete, and she hears it.
  // step.fill = { word, at, color, card? } — with no card id, a word card appears next to the picture.
  async function fillWord(step, fromEl) {
    const f = step.fill;
    const g = me.gen;
    let card = f.card && items[f.card];
    if (!card) {
      if (f.move) Object.entries(f.move).forEach(([id, ch]) => update(id, ch));
      const text = f.word.split('').map((ch, k) => (k === f.at ? '<span class="slot">_</span>' : colorize(ch, f.color))).join('');
      card = addItem({ id: '_word', shape: 'card', x: f.x ?? 70, y: f.y ?? 32, w: f.w ?? 40, h: f.h ?? 26, text, fs: f.fs ?? 15, p: 1 });
      await sleep(500);
    }
    const slot = card.el.querySelector('.slot');
    if (!slot || me.stopped || g !== me.gen) return;
    const letter = f.word[f.at];
    await flyLetter(fromEl, slot, colorize(letter, f.color));
    if (me.stopped || g !== me.gen) return;
    slot.outerHTML = `<span class="slot filled">${colorize(letter, f.color)}</span>`;
    card.el.classList.add('glow');
    sfx.good();
    burst(card.el, 10);
    await talk(`${f.word}!`);
  }
  // Smoothly slide elements to where a DOM change puts them (tiles moving between rows).
  function flip(nodes, change) {
    const before = new Map(nodes.map((n) => [n, n.getBoundingClientRect()]));
    change();
    for (const n of nodes) {
      const a = before.get(n);
      const b = n.getBoundingClientRect();
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      if (dx || dy) n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,1.3,.5,1)' });
    }
  }

  function buttons(list) {
    actions.innerHTML = '';
    return new Promise((resolve) => {
      for (const [text, value, cls] of list) {
        const b = document.createElement('button');
        b.className = `btn ${cls || 'btn-go'}`;
        b.innerHTML = text;
        b.onclick = () => { actions.innerHTML = ''; resolve(value); };
        actions.appendChild(b);
      }
    });
  }

  // Things that happen while a line is spoken, each when the voice reaches its words:
  //   beat.pics:   the main picture ('pic') changes: '#name' (from the start) or [words, '#name']
  //   beat.cards:  [words, card id]: a hidden word card pops in
  //   beat.pulses: [words, card id]: the card pulses
  // The moment is guessed from where the words sit in the sentence and how long the recording is,
  // counted from when the voice really starts (not while a recording is still on its way).
  function alongside(beat, gone) {
    const text = beat.say;
    const at = (words) => Math.max(0, text.indexOf(words)) / text.length;
    const cues = [
      ...(beat.pics || []).map((p) => (Array.isArray(p) ? { at: at(p[0]), run: () => update('pic', { e: p[1] }) } : { at: 0, run: () => update('pic', { e: p }) })),
      ...(beat.cards || []).map(([words, id]) => ({ at: at(words), run: () => { update(id, { hide: false }); flash(id, 'pulse', 1500); } })),
      ...(beat.pulses || []).map(([words, id]) => ({ at: at(words), run: () => flash(id, 'pulse', 1300) })),
    ].sort((x, y) => x.at - y.at);
    let k = 0;
    let stop = false;
    const show = (f) => { while (k < cues.length && f >= cues[k].at) cues[k++].run(); };
    const tick = () => {
      if (stop || gone()) return;
      const s = sounding;
      if (s) show((performance.now() - s.at) / (s.ms || (text.length * 75) / (s.rate || 1)));
      if (k < cues.length) requestAnimationFrame(tick);
    };
    show(0);
    requestAnimationFrame(tick);
    return { done: () => { stop = true; if (!gone()) show(1); } };
  }

  // ----- the new way of teaching (PLAN_teaching_method.html) -----
  // Hindi for a bite is left out when she knows all its words (two right English answers on two days);
  // in an adventure going well (me.hard) also when she met them on an earlier day; never when it got easier.
  const hiSkip = (words) => !me.easy && words.length > 0 && words.every((w) => mem?.known(w) || (me.hard && mem?.seenBefore(w)));
  const flashPics = () => Object.keys(items).filter((id) => id === 'pic' || !(isProp(items[id].it) || items[id].it.for)).slice(0, 4).forEach((id) => flash(id, 'pulse', 1600));
  // A tap question (step.ladder): wrong once, an English hint with the picture; twice, the question in
  // Hindi; three times, Mithu shows the right one.
  const ladderWrong = (step, wrong, showRight) => {
    if (wrong === 1) { flashPics(); talk(step.hint || oops()); } else if (wrong === 2 && step.sayHi && !step.noHi) talk(step.sayHi, null, 1, step.say); else { showRight(); talk(SPEAK_SAY.thisOne); }
  };
  // Nothing tapped for a while: the question again, the pictures pulse; then in Hindi.
  const idleHelp = (step, still) => {
    const gap = window.__fast ? 600 : step.read ? 20000 : 8000; // reading alone needs time
    setTimeout(async () => {
      if (!still()) return;
      flashPics();
      await talk(step.say, null, STORY_RATE);
      if (still() && step.sayHi && !step.noHi) setTimeout(() => { if (still()) talk(step.sayHi, null, 1, step.say); }, gap);
    }, gap);
  };

  // ----- step types -----
  // A story page (step.story) leaves a longer quiet moment after each sentence.
  // A long page (the older lessons have some of half a minute) stops after about 12 seconds and goes on when she taps
  // Next, or by itself after a while: she never only listens for longer.
  const LISTEN = 12000;
  const lineMs = (t) => (t ? (DEVA.test(t) ? 600 + 78 * t.length : 1000 + 66 * t.length) : 0); // about how long he needs for it
  async function teach(step) {
    const g = me.gen;
    const gone = () => me.stopped || g !== me.gen;
    const rate = step.story ? STORY_RATE : 1;
    const pause = step.story ? 1000 : 450;
    const unpaused = async () => { while (me.paused && !gone()) await waitFor(new Promise((r) => { me.unpause = r; })); };
    for (;;) {
      scene(step.scene, step.bg);
      actions.innerHTML = '';
      me.hiSaid = null;
      let since = performance.now(); // her last tap
      for (const [k, beat] of step.beats.entries()) {
        await unpaused();
        if (gone()) return;
        if (k && !step.story && !step.auto && performance.now() - since > LISTEN && step.beats.slice(k).reduce((ms, b) => ms + lineMs(b.say), 0) > 4000) {
          await waitFor(Promise.race([buttons([[`Next ${ic('play')}`, 'on']]), sleep(6000)]));
          while (hold && !gone()) await waitFor(hold); // she is hearing the line once more
          if (gone()) return;
          actions.innerHTML = '';
          since = performance.now();
        }
        // A bite's Hindi meaning (hiFor: its hard words) is left out once she knows those words, and when she
        // has just heard it from the Hindi button. A tip (a word explained) is said the first time only.
        if (beat.hiFor && (me.hiSaid === beat.say || hiSkip(beat.hiFor))) continue;
        if (beat.tip && mem?.tipHeard(beat.tip)) continue;
        if ('hiBtn' in beat) setHi(beat.hiBtn);
        if (beat.scene) scene(beat.scene, beat.bg ?? step.bg);
        if (beat.clear) clearLabels();
        if (beat.set) Object.entries(beat.set).forEach(([id, ch]) => update(id, ch));
        if (beat.pulse) flash(beat.pulse, 'pulse', 1600);
        if (beat.label) {
          const no = `${sceneNo}:${labelNo}`;
          if (beat.set) setTimeout(() => !me.stopped && no === `${sceneNo}:${labelNo}` && label(beat.label), 900);
          else label(beat.label);
        }
        const hindi = DEVA.test(beat.say || ''); // the Hindi bridge: her own language, at normal speed
        // Paused in the middle of a line: it is said again from its start when she presses play. The same for
        // a line that the Hindi button cut off, after the Hindi.
        let pauses;
        let presses;
        do {
          await unpaused();
          if (gone()) return;
          pauses = me.pauses;
          presses = me.hiPress;
          const along = beat.pics || beat.cards || beat.pulses ? alongside(beat, gone) : null;
          await waitFor(talk(beat.say, null, hindi ? 1 : rate, beat.show));
          while (hold && !gone()) await waitFor(hold);
          along?.done();
        } while ((pauses !== me.pauses || (presses !== me.hiPress && !beat.hiFor)) && !gone());
        if (gone()) return;
        if (beat.tip) mem?.markTip(beat.tip);
        await waitFor(sleep(beat.wait ?? (hindi ? 700 : pause)));
        while (hold && !gone()) await waitFor(hold);
      }
      await unpaused();
      if (gone() || step.auto) return;
      const choice = await waitFor(buttons([[`${ic('again')} Again`, 'again', 'btn-soft'], [`Next ${ic('play')}`, 'next']]));
      if (choice !== 'again') return;
    }
  }

  // The sentence she reads alone (step.read, in choose and tap). asks: may a word still be tapped?
  function readLine(step, asks) {
    const line = document.createElement('div');
    line.className = `say-line read-line${step.read.length > 28 ? ' long' : ''}`;
    readWords(step.read).forEach((w, k, all) => {
      if (w[0] === '_') { // the missing word: an empty place, filled when she has found it
        const gap = document.createElement('span');
        gap.className = 'w gap';
        gap.dataset.end = w.replace(/_/g, '');
        gap.innerHTML = `<i></i>${gap.dataset.end}`;
        line.appendChild(gap);
        return;
      }
      const b = document.createElement('button');
      b.className = 'w';
      b.textContent = w;
      b.onclick = () => {
        if (!asks()) return;
        b.classList.add('told');
        vlog({ ev: 'word-help', unit: unit.id, word: w, label: step.label });
        say(oneWord(w, k, all));
      };
      line.appendChild(b);
    });
    return line;
  }

  function tap(step) {
    return new Promise((resolve) => {
      const g = me.gen;
      const gone = () => me.stopped || g !== me.gen;
      scene(step.scene, step.bg);
      calmProps();
      actions.innerHTML = '';
      // A ladder question's pictures wake up when the question has been said: no tapping before listening.
      let awake = !step.ladder;
      let touched = false;
      const wake = () => {
        if (awake || gone()) return;
        awake = true;
        stage.classList.remove('asleep');
        idleHelp(step, () => !touched && !gone());
      };
      if (!awake) { stage.classList.add('asleep'); setTimeout(wake, 9000); }
      // step.askHi: the question in Hindi too, before they wake up.
      sayStep(step).then(() => step.askHi && !gone() && talk(step.sayHi, null, 1, step.say)).then(wake);
      const answers = new Set([].concat(step.answer));
      const need = step.all ? answers.size : 1;
      const got = new Set();
      let wrong = 0;
      if (step.read) actions.appendChild(readLine(step, () => { if (got.size < need) touched = true; return got.size < need; }));
      for (const { it, el } of Object.values(items)) {
        if (isProp(it)) continue;
        el.classList.add('tappable');
        // The word under a picture (it.for: the picture's id) is part of it: a tap on the word counts.
        if (it.for) { el.onclick = () => items[it.for].el.onclick(); continue; }
        el.onclick = async () => {
          if (!awake || got.has(it.id) || got.size >= need) return;
          touched = true;
          me.first ??= String(it.text ?? it.e ?? it.id).replace(/<[^>]+>/g, '');
          if (answers.has(it.id)) {
            got.add(it.id);
            sfx.good();
            el.classList.add('right');
            badge(it.id, ic('check'), 'ok');
            flash(it.id, 'pop');
            burst(el, need > 1 ? 6 : 12);
            if (got.size >= need) {
              buddyDo('cheer');
              Object.values(items).forEach((x) => { if (!got.has(x.it.for || x.it.id) && !isProp(x.it)) x.el.classList.add('faded'); });
              if (step.fill) await fillWord(step, el);
              if (step.after) {
                Object.entries(step.after.set || {}).forEach(([id, ch]) => update(id, ch));
                if (step.after.say) await talk(step.after.say);
              }
              await talk(praise());
              resolve();
            } else {
              talk(own.more);
            }
          } else {
            sfx.bad();
            buddyDo('hmm');
            flash(it.id, 'nope', 700);
            flash(it.id, 'shake', 600);
            me.mistakes++;
            wrong++;
            const left = [...answers].find((a) => !got.has(a));
            if (step.ladder) ladderWrong(step, wrong, () => flash(left, 'pulse', 2400));
            else if (wrong >= 2) {
              flash(left, 'pulse', 2400);
              talk(step.hint || own.look(step.say), step.hintPic);
            } else {
              talk(oops());
            }
          }
        };
      }
    });
  }

  // She chooses, and no answer is wrong: where was the puppy, who helped it? The next pages follow her choice
  // (chosen()). step.key: its name in me.picks; step.lines: what Mithu says for each picture.
  function pickOne(step) {
    return new Promise((resolve) => {
      const g = me.gen;
      const gone = () => me.stopped || g !== me.gen;
      scene(step.scene, step.bg);
      calmProps();
      actions.innerHTML = '';
      let awake = false;
      let done = false;
      const wake = () => {
        if (awake || gone()) return;
        awake = true;
        stage.classList.remove('asleep');
        idleHelp(step, () => !done && !gone());
      };
      stage.classList.add('asleep');
      setTimeout(wake, 9000);
      sayStep(step).then(wake);
      for (const { it, el } of Object.values(items)) {
        if (isProp(it)) continue;
        el.classList.add('tappable');
        if (it.for) { el.onclick = () => items[it.for].el.onclick(); continue; }
        el.onclick = async () => {
          if (!awake || done) return;
          done = true;
          me.picks[step.key] = it.id;
          sfx.good();
          el.classList.add('right');
          badge(it.id, ic('check'), 'ok');
          flash(it.id, 'pop');
          burst(el);
          buddyDo('cheer');
          Object.values(items).forEach((x) => { if ((x.it.for || x.it.id) !== it.id && !isProp(x.it)) x.el.classList.add('faded'); });
          await talk(step.lines[it.id]);
          resolve();
        };
      }
    });
  }

  function drag(step) {
    return new Promise((resolve) => {
      scene(step.scene, step.bg);
      actions.innerHTML = '';
      sayStep(step);
      const { it, el } = items[step.item];
      const start = { x: it.x, y: it.y };
      const z = step.zone;
      let wrong = 0;
      let grab = null;
      el.classList.add('draggable');
      el.style.zIndex = 9;

      const toPct = (e) => {
        const r = stage.getBoundingClientRect();
        return { x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 };
      };
      el.onpointerdown = (e) => {
        e.preventDefault();
        el.setPointerCapture(e.pointerId);
        const p = toPct(e);
        grab = { dx: it.x - p.x, dy: it.y - p.y };
        el.classList.add('dragging');
        sfx.pop();
      };
      el.onpointermove = (e) => {
        if (!grab) return;
        const p = toPct(e);
        update(it.id, {
          x: Math.max(0, Math.min(100, p.x + grab.dx)),
          y: Math.max(0, Math.min(100, p.y + grab.dy)),
        });
      };
      el.onpointerup = el.onpointercancel = async () => {
        if (!grab) return;
        grab = null;
        el.classList.remove('dragging');
        const inZone = it.x >= z.x1 && it.x <= z.x2 && it.y >= z.y1 && it.y <= z.y2;
        if (z.out ? !inZone : inZone) {
          el.onpointerdown = el.onpointermove = el.onpointerup = el.onpointercancel = null;
          el.classList.remove('draggable');
          update(it.id, { ...step.snap, z: step.snap?.z ?? 5 });
          sfx.good();
          clearLabels();
          await talk(praise());
          resolve();
          return;
        }
        sfx.bad();
        me.mistakes++;
        wrong++;
        update(it.id, start);
        if (wrong >= 2 && !z.out) {
          const box = document.createElement('div');
          box.className = 'zone';
          Object.assign(box.style, { left: `${z.x1}%`, top: `${z.y1}%`, width: `${z.x2 - z.x1}%`, height: `${z.y2 - z.y1}%` });
          stage.appendChild(box);
          talk(step.hint || 'Put it here, in the glowing place!');
        } else {
          talk(oops());
        }
      };
    });
  }

  function order(step) {
    return new Promise((resolve) => {
      scene(step.scene, step.bg);
      calmProps();
      actions.innerHTML = '';
      sayStep(step);
      let idx = 0;
      let wrong = 0;
      for (const { it, el } of Object.values(items)) {
        if (isProp(it)) continue;
        el.classList.add('tappable');
        el.onclick = async () => {
          if (idx >= step.order.length || step.order.indexOf(it.id) < idx) return;
          if (it.id === step.order[idx]) {
            idx++;
            sfx.good();
            badge(it.id, String(idx), 'num');
            flash(it.id, 'pop');
            if (idx === step.order.length) {
              await talk(praise());
              resolve();
            }
          } else {
            sfx.bad();
            flash(it.id, 'shake', 600);
            me.mistakes++;
            wrong++;
            if (wrong >= 2) {
              flash(step.order[idx], 'pulse', 2400);
              talk(step.hint || own.next);
            } else {
              talk(oops());
            }
          }
        };
      }
    });
  }

  async function mission(step) {
    scene(step.scene || [{ id: 'm', e: step.emoji || '🏠', x: 50, y: 50, s: 40, p: 1 }], step.bg || 'mission');
    label({ text: 'MISSION', x: 50, y: 10, c: '#ff8a3d' });
    sayStep(step);
    const r = await waitFor(buttons([[`Later ${ic('skip')}`, 'later', 'btn-soft'], [`I did it! ${ic('check')}`, 'done']]));
    if (r === 'done') { sfx.win(); confetti(root); await waitFor(talk(`Wow ${ctx.name}! Mission complete!`)); }
  }

  // Big answer buttons under the picture. Resolves when the right one is tapped.
  function askChoice(step, spoken = null) {
    return new Promise((resolve) => {
      const g = me.gen;
      const gone = () => me.stopped || g !== me.gen;
      actions.innerHTML = '';
      let awake = !step.ladder || !spoken;
      let touched = false;
      // The answers are mixed up each time, so the place of the right one is no clue (she found that
      // the right word was always the first button). Only Yes / No keeps its order.
      // Sentences are stacked, and their full stops and question marks are drawn bigger: on a small
      // button a full stop is easy to miss.
      const sentences = step.options.some((o) => String(o).length > 12);
      actions.classList.toggle('stack', sentences);
      // She reads the sentence alone: Mithu says a word only when she taps it, and her diary notes which one.
      if (step.read) actions.appendChild(readLine(step, () => { if (!done) touched = true; return !done; }));
      let wrong = 0;
      let done = false;
      const fixed = step.keepOrder || step.options.map(String).join() === 'Yes,No';
      const btns = (fixed ? step.options : shuffle(step.options)).map((opt) => {
        const b = document.createElement('button');
        b.className = `btn btn-choice${DEVA.test(opt) ? ' hi' : ''}`;
        b.textContent = opt;
        if (step.pics) { b.classList.add('pic-choice', 'pic-word'); b.innerHTML = `${pic(step.pics[opt])}<span>${b.innerHTML}</span>`; } // step.pics: a small picture for each answer
        else if (sentences) b.innerHTML = `<span>${b.innerHTML.replace(/[.?!,]/g, '<span class="punct">$&</span>')}</span>`;
        b.disabled = !awake;
        b.onclick = async () => {
          if (done || !awake) return;
          touched = true;
          me.first ??= String(opt);
          if (String(opt) === String(step.answer)) {
            done = true;
            sfx.good();
            b.classList.add('right');
            buddyDo('cheer');
            burstAt(b, 10);
            Object.entries(step.after?.set || {}).forEach(([id, ch]) => update(id, ch));
            const gap = actions.querySelector('.read-line .gap');
            if (gap) { gap.textContent = `${step.answer}${gap.dataset.end}`; gap.classList.add('ok'); }
            if (step.after?.say) await talk(step.after.say);
            await talk(praise());
            resolve();
            return;
          }
          sfx.bad();
          b.classList.remove('shake');
          void b.offsetWidth;
          b.classList.add('shake');
          me.mistakes++;
          wrong++;
          const showRight = () => btns.find((x) => x.textContent === String(step.answer))?.classList.add('pulse');
          if (step.ladder) ladderWrong(step, wrong, showRight);
          else if (wrong >= 2) {
            showRight();
            talk(step.hint || oops());
          } else {
            talk(oops());
          }
        };
        actions.appendChild(b);
        return b;
      });
      if (!awake) {
        const wake = () => {
          if (awake || gone()) return;
          awake = true;
          btns.forEach((b) => { b.disabled = false; });
          idleHelp(step, () => !touched && !done && !gone());
        };
        spoken.then(wake);
        setTimeout(wake, 9000);
      }
    });
  }

  async function choose(step) {
    scene(step.scene, step.bg);
    calmProps();
    const spoken = sayStep(step);
    await askChoice(step, spoken);
  }

  // Tap every object to count it (each one gets its number), then pick how many.
  function count(step) {
    return new Promise((resolve) => {
      scene(step.scene, step.bg);
      calmProps();
      actions.innerHTML = '';
      sayStep(step);
      const all = Object.values(items).filter(({ it }) => !isProp(it));
      // step.from: so many are counted already (a row of ten), she counts on. step.nums: the numbers as Mithu says them.
      const from = step.from || 0;
      const digits = (k) => (step.lang === 'hi' ? String(k).replace(/\d/g, (d) => '०१२३४५६७८९'[d]) : String(k));
      let n = 0;
      for (const { it, el } of all) {
        el.classList.add('tappable');
        el.onclick = async () => {
          if (el.dataset.counted) return;
          el.dataset.counted = '1';
          n++;
          sfx.pop();
          badge(it.id, digits(from + n), 'num');
          flash(it.id, 'pop');
          const said = say(step.nums?.[from + n] || String(from + n));
          if (n === all.length) {
            const g = me.gen;
            await (step.nums ? said : sleep(700)); // "बीस" is heard to its end
            if (me.stopped || g !== me.gen) return;
            talk(step.ask || own.howMany);
            await askChoice(step);
            resolve();
          }
        };
      }
    });
  }

  // Tap one card on the left and its partner on the right. A side can be { text, sub } to put a
  // small word under a picture (a shape and its name), { fs } its own size, { fold } for a sentence on two lines, and { say } to be read out when tapped, so she
  // hears what she reads (play: "I play.", played: "I played."). step.tip: [id, line, bubble], a thing
  // explained once, before the game (what past tense means); the cards sleep meanwhile. step.marks: the
  // tips this game makes unnecessary (its past verbs, matched with their meaning).
  function match(step) {
    return new Promise((resolve) => {
      const g = me.gen;
      const gone = () => me.stopped || g !== me.gen;
      const side = (v) => (v && typeof v === 'object' ? v : { text: v });
      const left = shuffle(step.pairs.map((p, k) => ({ k, ...side(p[0]) })));
      let right = shuffle(step.pairs.map((p, k) => ({ k, ...side(p[1]) })));
      if (right.length > 1) while (right.every((r, i) => r.k === left[i].k)) right = shuffle(right);
      const gap = 80 / step.pairs.length;
      const card = (c, i, id, x) => ({ id, shape: 'card', text: c.text, sub: c.sub, fold: c.fold, say: c.say, x, y: 18 + gap * (i + 0.5), w: step.w || 28, h: gap * 0.72, fs: c.fs || step.fs, color: '#fff' });
      const cards = [
        ...left.map((c, i) => card(c, i, `L${c.k}`, step.w ? 4 + step.w / 2 : 20)),
        ...right.map((c, i) => card(c, i, `R${c.k}`, step.w ? 96 - step.w / 2 : 80)),
      ];
      scene(cards, step.bg || 'paper');
      actions.innerHTML = '';
      const ask = () => talk(step.say || own.pairs);
      let awake = true;
      if (step.tip && !mem?.tipHeard(step.tip[0])) {
        awake = false;
        stage.classList.add('asleep');
        const wake = () => { awake = true; stage.classList.remove('asleep'); };
        talk(step.tip[1], null, 1, step.tip[2]).then(() => { if (gone()) return; mem?.markTip(step.tip[0]); wake(); ask(); });
        setTimeout(() => { if (!gone()) wake(); }, 9000);
      } else ask();
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.classList.add('lines');
      stage.appendChild(svg);
      let sel = null;
      let matched = 0;
      let wrong = 0;
      for (const c of cards) {
        const { el } = items[c.id];
        el.classList.add('tappable');
        el.onclick = async () => {
          if (!awake || el.classList.contains('matched')) return;
          if (!sel || sel.id[0] === c.id[0]) {
            if (sel) items[sel.id].el.classList.remove('sel');
            sel = c;
            el.classList.add('sel');
            sfx.pop();
            if (c.say) say(c.say);
            return;
          }
          const a = sel;
          sel = null;
          items[a.id].el.classList.remove('sel');
          if (a.id.slice(1) === c.id.slice(1)) {
            const [l, r] = a.id[0] === 'L' ? [a, c] : [c, a];
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            Object.entries({ x1: l.x + 14, y1: l.y, x2: r.x - 14, y2: r.y }).forEach(([k, v]) => line.setAttribute(k, v));
            svg.appendChild(line);
            items[a.id].el.classList.add('matched');
            el.classList.add('matched');
            sfx.good();
            matched++;
            const last = matched === step.pairs.length;
            if (c.say) { await say(c.say); if (gone() || (!last && sel)) return; } // she went on already
            if (last) {
              (step.marks || []).forEach((t) => mem?.markTip(t));
              await talk(praise());
              resolve();
            } else {
              talk(pick(own.pair));
            }
          } else {
            sfx.bad();
            flash(a.id, 'shake', 600);
            flash(c.id, 'shake', 600);
            me.mistakes++;
            me.first ??= `${a.text} - ${c.text}`.replace(/<[^>]+>/g, ' ');
            wrong++;
            if (wrong >= 2) {
              const k = c.id.slice(1);
              flash(`L${k}`, 'pulse', 2000);
              flash(`R${k}`, 'pulse', 2000);
              talk(own.together);
            } else {
              talk(oops());
            }
          }
        };
      }
    });
  }

  // Froggy hops along a number line; each tap is one hop and she counts out loud.
  // step.size > 1 makes jumps of that many (skip counting: 4 jumps of 2): each jump draws an arc
  // like the book's, she hears the number Froggy lands on, and step.fact is said at the end.
  function hop(step) {
    return new Promise((resolve) => {
      const [a, b] = step.range || [0, 10];
      const size = step.size || 1;
      const tiles = numberLine(a, b, 74);
      const tile = (v) => tiles.find((t) => t.id === `n${v}`);
      const frogAt = (v) => ({ x: tile(v).x, y: 74 - tile(v).h / 2 - 8 });
      let cur = step.from;
      scene([...tiles, { id: 'frog', e: '🐸', s: 15, ...frogAt(cur) }], step.bg || 'park');
      update(`n${cur}`, { color: '#ffd23f' });
      actions.innerHTML = '';
      sayStep(step);
      const dir = step.dir || 1;
      let hops = 0;
      let busy = false;
      let arcs = null;
      const arc = (from, to) => {
        if (!arcs) {
          arcs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
          arcs.setAttribute('viewBox', '0 0 100 100');
          arcs.setAttribute('preserveAspectRatio', 'none');
          arcs.classList.add('lines', 'arcs');
          stage.appendChild(arcs);
        }
        const x1 = tile(from).x;
        const x2 = tile(to).x;
        const y = 74 - tile(from).h / 2 - 1;
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', `M${x1},${y} Q${(x1 + x2) / 2},${y - 10 - Math.abs(x2 - x1) * 0.5} ${x2},${y}`);
        arcs.appendChild(p);
      };
      const doHop = async () => {
        if (busy || hops >= step.steps) return;
        busy = true;
        hops++;
        const from = cur;
        cur += dir * size;
        const frog = items.frog.el;
        frog.classList.remove('hopping');
        void frog.offsetWidth;
        frog.classList.add('hopping');
        update('frog', frogAt(cur));
        update(`n${cur}`, { color: '#9fe3a8' });
        if (step.size) arc(from, cur);
        sfx.pop();
        await say(String(size > 1 ? cur : hops));
        busy = false;
        if (hops === step.steps) {
          actions.innerHTML = '';
          update(`n${cur}`, { color: '#ffd23f' });
          flash(`n${cur}`, 'pulse', 1600);
          sfx.good();
          await talk(`Froggy is on ${cur}!`);
          if (step.fact) await talk(step.fact);
          await talk(praise());
          resolve();
        }
      };
      items.frog.el.classList.add('tappable');
      items.frog.el.onclick = doHop;
      const hopBtn = document.createElement('button');
      hopBtn.className = 'btn btn-go';
      hopBtn.innerHTML = dir > 0 ? `Hop ${ic('play')}` : `${ic('back')} Hop`;
      hopBtn.onclick = doHop;
      actions.appendChild(hopBtn);
    });
  }

  // Build a number with bundles and sticks, or with beads on an abacus.
  function build(step) {
    return new Promise((resolve) => {
      const target = step.target;
      let [t, o] = step.start || [0, 0]; // sticks that are there already
      const history = [];
      const abacus = step.mode === 'abacus';
      const base = abacus
        ? [{ id: 'ab', shape: 'abacus', x: 50, y: 42, w: 52, h: 66, t: 0, o: 0 }]
        : [
          { id: 'srcT', shape: 'bundle', x: 11, y: 30, w: 11, h: 36 },
          { id: 'srcO', shape: 'stick', x: 11, y: 74, w: 2.8, h: 30 },
          { id: 'lt', shape: 'card', text: '+ ten', x: 25, y: 30, w: 14, h: 12, fs: 6, color: '#ffd23f', p: 1 },
          { id: 'lo', shape: 'card', text: '+ one', x: 25, y: 74, w: 14, h: 12, fs: 6, color: '#ffd23f', p: 1 },
        ];
      scene([...base, { id: 'count', shape: 'card', text: '', x: abacus ? 50 : 66, y: 92, w: 40, h: 11, fs: 5.5, color: '#fff', p: 1 }], step.bg || 'paper');
      calmProps();
      actions.innerHTML = '';
      talk(step.say || `Make ${target}!`);

      const draw = () => {
        update('count', { text: `${t} ten${t === 1 ? '' : 's'}  ${o} one${o === 1 ? '' : 's'}` });
        if (abacus) { update('ab', { t, o }); return; }
        stage.querySelectorAll('.tray').forEach((n) => n.remove());
        const add = (it) => {
          const el = document.createElement('div');
          el.className = `item shape ${it.shape} tray`;
          el.innerHTML = SHAPES[it.shape](it);
          Object.assign(el.style, { left: `${it.x}%`, top: `${it.y}%`, width: `${it.w}%`, height: `${it.h}%`, transform: 'translate(-50%,-50%)', transition: 'none' });
          stage.appendChild(el);
        };
        for (let k = 0; k < t; k++) add({ shape: 'bundle', x: 42 + k * 12, y: 48, w: 10, h: 40 });
        for (let k = 0; k < o; k++) add({ shape: 'stick', x: 64 + k * 3.9, y: 48, w: 2.6, h: 36 });
      };
      const change = (dt, dOne) => {
        if (dOne > 0 && o === 9) {
          if (abacus) { sfx.bad(); talk('Only 9 beads fit on the ones rod. 10 ones make 1 ten!'); return; }
          if (t >= 2) { sfx.bad(); return; }
          t++; o = 0; history.push([1, -9]);
          sfx.win();
          draw();
          talk('10 ones! Let us tie them into 1 ten!');
          return;
        }
        if (dt > 0 && t >= 2) { sfx.bad(); talk('That is enough tens for now!'); return; }
        t += dt; o += dOne; history.push([dt, dOne]);
        sfx.pop();
        draw();
        say(String(t * 10 + o));
      };
      if (abacus) {
        items.ab.el.classList.add('tappable');
        items.ab.el.style.pointerEvents = 'auto';
        items.ab.el.onclick = (e) => {
          const r = items.ab.el.getBoundingClientRect();
          if (e.clientX < r.left + r.width / 2) change(1, 0); else change(0, 1);
        };
      } else {
        for (const [id, dt, dOne] of [['srcT', 1, 0], ['srcO', 0, 1]]) {
          items[id].el.classList.add('tappable');
          items[id].el.onclick = () => change(dt, dOne);
        }
      }
      draw();
      let wrong = 0;
      const btn = (text, cls, fn) => {
        const b = document.createElement('button');
        b.className = `btn ${cls}`;
        b.innerHTML = text;
        b.onclick = fn;
        actions.appendChild(b);
      };
      btn(`${ic('undo')} Undo`, 'btn-soft', () => {
        const last = history.pop();
        if (!last) return;
        t -= last[0]; o -= last[1];
        sfx.pop();
        draw();
      });
      btn(`${ic('check')} Check`, 'btn-go', async () => {
        const n = t * 10 + o;
        if (n === target) {
          actions.innerHTML = '';
          sfx.good();
          await talk(tensAndOnes(n));
          await talk(praise());
          resolve();
          return;
        }
        sfx.bad();
        me.mistakes++;
        wrong++;
        talk(BUILD_HELP[wrong >= 2 ? 'tens' : n < target ? 'more' : 'less'](target));
      });
    });
  }

  // Build a sentence (word tiles) or spell a word (letter tiles, step.letters) by tapping
  // tiles into a line. Words are read aloud when tapped; letters say their sound.
  function sentence(step) {
    return new Promise((resolve) => {
      scene(step.scene || [], step.bg || 'paper');
      calmProps();
      actions.innerHTML = '';
      const letters = !!step.letters;
      const join = letters ? '' : ' ';
      const unitName = letters ? 'letter' : 'word';
      const answers = (step.answers || [step.answer]).map((a) => a.join(join));
      // Mixed, and never lying there in the right order already. (Two tiles may: always swapped would be a trick too.)
      let words = shuffle([...step.answer, ...(step.extra || [])]);
      const inOrder = (list) => list.reduce((k, w) => k + (w === step.answer[k]), 0) === step.answer.length;
      while (step.answer.length > 2 && inOrder(words)) words = shuffle(words);
      const box = document.createElement('div');
      box.className = `sentence-box${letters ? ' letters' : ''}`;
      box.innerHTML = '<div class="s-line"></div><div class="s-pool"></div><div class="s-btns"></div>';
      actions.appendChild(box);
      const line = box.querySelector('.s-line');
      const pool = box.querySelector('.s-pool');
      const btns = box.querySelector('.s-btns');
      line.dataset.hint = own.tiles(unitName);
      const placed = [];
      let wrong = 0;
      let marked = false; // the capital letter or the full stop was forgotten once
      let done = false;
      // step.model: she writes the sentence she hears (step.text), so Mithu says it after the question and after every
      // help, and the speaker says it again. It is never written in the bubble.
      const model = async (line) => { if (step.model && !done && run === me && !me.stopped && prompt === line) await talk(step.text, null, 1, line); };
      const help = (line) => talk(line).then(() => model(line));
      sayStep(step).then(() => model(step.say));
      const drawLine = () => {
        line.classList.toggle('empty', !placed.length);
        line.querySelectorAll('.tile').forEach((t) => t.classList.remove('bad'));
      };
      // step.sounds: what each tile says (Hindi syllables); a tile that is not in it only clicks.
      const sound = (w) => (step.sounds ? step.sounds[w] : letters ? SOUNDS[w] || w : w);
      const tiles = words.map((w) => {
        const t = document.createElement('button');
        t.className = 'tile';
        t.dataset.w = w;
        t.innerHTML = colorize(w, step.color);
        t.onclick = () => {
          if (done) return;
          const toLine = t.parentElement === pool;
          flip(tiles, () => {
            if (toLine) {
              line.appendChild(t);
              placed.push(t);
            } else {
              placed.splice(placed.indexOf(t), 1);
              pool.appendChild(t);
            }
            drawLine();
          });
          if (toLine && sound(w) && (letters || /\w/.test(w))) (letters ? sayLetter : say)(sound(w));
          sfx.pop();
        };
        pool.appendChild(t);
        return t;
      });
      drawLine();
      const read = () => placed.map((t) => t.dataset.w).join(join);
      const speakable = (txt) => txt.replace(/ ([.,!?])/g, '$1');
      const mk = (text, cls, fn) => {
        const b = document.createElement('button');
        b.className = `btn ${cls}`;
        b.innerHTML = text;
        b.onclick = fn;
        btns.appendChild(b);
      };
      if (!step.sounds) mk(`${ic('speaker')} Read`, 'btn-soft', () => placed.length && talk(speakable(read()))); // (a wrong Hindi word has no recording)
      mk(`${ic('check')} Check`, 'btn-go', async () => {
        if (done || !placed.length) return;
        const got = read();
        me.first ??= got;
        if (!answers.includes(got)) buddyDo('hmm');
        if (answers.includes(got)) {
          done = true;
          line.classList.add('right');
          sfx.good();
          buddyDo('cheer');
          burstAt(line, 14);
          const spoken = speakable(got);
          await talk(/[.!?]$/.test(spoken) ? spoken : `${spoken}!`);
          await talk(praise());
          resolve();
          return;
        }
        sfx.bad();
        const want = step.answer;
        // All words are there, in the right order: only the capital letter or the full stop is wrong. Mithu says just that,
        // and the first time it is no mistake.
        const bare = (list) => list.filter((w) => w !== '.').join(' ').toLowerCase();
        const mine = placed.map((t) => t.dataset.w);
        if (!letters && step.lang !== 'hi' && want[want.length - 1] === '.' && bare(mine) === bare(want)) {
          const dot = mine[mine.length - 1] !== '.', capital = mine[0] !== want[0];
          if (dot || capital) {
            if (marked || unit.adaptive) { me.mistakes++; wrong++; }
            marked = true;
            vlog({ ev: 'mark-help', unit: unit.id, label: step.label, capital, dot });
            if (capital) placed[0].classList.add('bad');
            tiles.forEach((t) => { t.classList.remove('pulse'); void t.offsetWidth; t.classList.toggle('pulse', (dot && t.dataset.w === '.') || (capital && t.dataset.w === want[0])); });
            help(MARK_SAY[dot && capital ? 'both' : dot ? 'dot' : 'capital']);
            return;
          }
        }
        me.mistakes++;
        wrong++;
        const firstBad = placed.findIndex((t, k) => t.dataset.w !== want[k]);
        if (firstBad >= 0) placed[firstBad].classList.add('bad');
        if (wrong >= 2) {
          const k = firstBad >= 0 ? firstBad : placed.length;
          const next = tiles.find((t) => t.dataset.w === want[k] && (t.parentElement === pool || placed.indexOf(t) >= k));
          next?.classList.add('pulse');
          const what = want[k] === '.' ? 'full stop' : letters ? `${want[k]}. It says ${sound(want[k])}` : want[k];
          help(step.hint || `${unitName === 'letter' ? 'Letter' : 'Word'} number ${k + 1} is ${what}.`);
        } else if (placed.length < want.length) {
          help(own.few(unitName));
        } else if (firstBad < 0) {
          help(own.many(unitName));
        } else {
          const noDot = (txt) => txt.replace(/ \./g, '');
          help(noDot(got) === noDot(want.join(join)) ? 'Almost! Where does the full stop go?' : own.red(unitName));
        }
      });
    });
  }

  // Make the sentence: its pieces go in one by one, each asked for with a full question about this sentence
  // ("Who saw the puppy?", its Hindi under it), and the full stop comes last. The empty places have only a
  // colour: the bare words Who? and Whom? stopped her (28 Dec). Only the right piece goes in: a wrong one shakes
  // and Mithu asks in Hindi; wrong twice, she hears the sentence and the right one pulses. One mistake at most is
  // counted. step.parts: [{ q, ask, askHi, text, pic, sub, given }] (q: the role, for the colour and the report;
  // given: already in its place), step.text: the whole sentence, step.model: Mithu says it first.
  function make(step) {
    return new Promise((resolve) => {
      const g = me.gen;
      const gone = () => me.stopped || g !== me.gen;
      scene(step.scene || [], step.bg || 'paper');
      calmProps();
      actions.innerHTML = '';
      const box = document.createElement('div');
      box.className = 'make-box asleep';
      box.innerHTML = '<div class="m-line"></div><div class="m-pool"></div>';
      actions.appendChild(box);
      const [line, pool] = box.children;
      const tile = (p) => {
        const b = document.createElement('button');
        b.className = `m-tile${p.dot ? ' dot' : ''}`;
        b.dataset.w = p.text;
        b.innerHTML = `${p.pic && !step.like ? pic(p.pic) : ''}<span>${p.text}</span>${p.sub ? `<small>${p.sub}</small>` : ''}`;
        b.onclick = () => onTap(p, b);
        return b;
      };
      const all = [...step.parts, { text: '.', dot: true }];
      const slots = new Map(all.map((p) => {
        const s = document.createElement('div');
        s.className = `m-slot q-${p.dot ? 'dot' : (p.q || 'given').split(/[^A-Za-z]/)[0].toLowerCase()}`;
        if (p.given) { s.appendChild(tile(p)); s.classList.add('done'); }
        else if (step.like && !step.bare && p.pic) s.innerHTML = `<span class="m-ghost">${pic(p.pic)}</span>`;
        line.appendChild(s);
        return [p, s];
      }));
      const queue = all.filter((p) => !p.given);
      const words = queue.filter((p) => !p.dot);
      let mixed = shuffle(words);
      if (words.length > 1) while (mixed.every((p, k) => p === words[k])) mixed = shuffle(words);
      const tiles = new Map([...mixed, queue[queue.length - 1]].map((p) => [p, tile(p)]));
      tiles.forEach((b) => pool.appendChild(b));
      let turn = 0;
      let wrong = 0;
      let missed = false;
      let done = false;
      let idleT = 0;
      let quiet = 0; // how often she waited at this place
      // like: she makes the sentence she has heard (lessons/english-picture-sentences.js). Nobody asks for a piece:
      // the empty places show little pictures, and the bubble does not show the sentence, or she would only copy it.
      const sayWhole = () => talk(step.text, null, 1, step.like && !done ? LIKE_SHOW : null);
      const still = (no) => !gone() && !done && no === turn;
      const ask = async () => {
        const p = queue[0];
        const no = turn;
        slots.forEach((s, q) => s.classList.toggle('now', q === p));
        if (p.dot) await talk(MAKE_SAY.dot);
        else if (!step.like) await talk(p.ask, null, 1, `${p.ask}\n${p.askHi}`);
        else if (quiet) await sayWhole();
        waitFor(p, no);
      };
      // Nothing tapped for a while: the right piece pulses and Mithu asks again.
      const waitFor = (p, no) => {
        clearTimeout(idleT);
        idleT = setTimeout(() => { if (still(no)) { if (++quiet > 1 || !step.like) tiles.get(p).classList.add('pulse'); ask(); } }, window.__fast ? 1500 : 9000);
      };
      const finish = async () => {
        done = true;
        slots.forEach((s) => s.classList.remove('now'));
        line.classList.add('right');
        sfx.good();
        buddyDo('cheer');
        burstAt(line, 14);
        me.first ??= step.text;
        await talk(step.text);
        if (!gone() && !mem?.tipHeard(CAPITAL[0])) {
          line.classList.add('show-rule');
          await talk(CAPITAL[1], null, 1, CAPITAL[2]);
          if (!gone()) mem?.markTip(CAPITAL[0]);
          line.classList.remove('show-rule');
        }
        if (!gone()) await talk(praise());
        resolve();
      };
      async function onTap(p, b) {
        if (done || box.classList.contains('asleep') || b.parentElement !== pool) return;
        clearTimeout(idleT);
        const no = ++turn;
        if (p !== queue[0]) {
          sfx.bad();
          buddyDo('hmm');
          b.classList.remove('shake');
          void b.offsetWidth;
          b.classList.add('shake');
          if (p.dot) await talk(MAKE_SAY.dotLast);
          else {
            me.first ??= `${queue[0].q || ''} ${p.text}`.trim();
            if (!missed) { missed = true; me.mistakes++; }
            const want = queue[0];
            if (step.like) { // he reads the word she took, then the sentence again; the second time the right one pulses
              if (++wrong > 1) tiles.get(want).classList.add('pulse');
              await talk(p.text);
              if (still(no)) await sayWhole();
              if (still(no)) waitFor(want, no);
              return;
            }
            if (++wrong === 1 && want.askHi) { // the question in Hindi, and time to think
              await talk(want.askHi, null, 1, `${want.ask}\n${want.askHi}`);
              if (still(no)) waitFor(want, no);
              return;
            }
            tiles.get(want).classList.add('pulse');
            await talk(step.text);
          }
          if (still(no)) ask();
          return;
        }
        queue.shift();
        wrong = 0;
        quiet = 0;
        b.classList.remove('pulse', 'shake');
        const s = slots.get(p);
        flip([b], () => { s.innerHTML = ''; s.appendChild(b); s.classList.add('done'); });
        sfx.pop();
        if (!queue.length) { finish(); return; }
        slots.forEach((x) => x.classList.remove('now'));
        await talk(p.text);
        if (still(no)) ask();
      }
      (async () => {
        const wake = () => box.classList.remove('asleep');
        const t = setTimeout(() => { if (!gone()) wake(); }, 9000);
        await sayStep(step);
        if (!gone() && step.model) await sayWhole();
        clearTimeout(t);
        if (gone()) return;
        wake();
        if (turn === 0) ask();
      })();
    });
  }

  // Sound out a word: tap each letter (left to right) to hear its sound, then pick the
  // matching picture. The whole word is only spoken after the right picture is chosen.
  function blend(step) {
    return new Promise((resolve) => {
      const letters = step.word.split('');
      const gap = 19;
      const x0 = 50 - (gap * (letters.length - 1)) / 2;
      const letterItems = letters.map((ch, k) => ({ id: `L${k}`, shape: 'card', text: colorize(ch, step.color), x: x0 + gap * k, y: 28, w: 16, h: 30, fs: 22 }));
      const pics = shuffle(step.pics);
      const pg = 30;
      const px0 = 50 - (pg * (pics.length - 1)) / 2;
      const picItems = pics.map((pc, k) => ({ id: `P_${pc.w}`, shape: 'card', text: pic(pc.e), x: px0 + pg * k, y: 74, w: 22, h: 32, fs: 20, hide: true }));
      scene([...letterItems, ...picItems], 'paper');
      actions.innerHTML = '';
      talk(step.say || 'Tap each letter and listen. Then find the picture!');
      let next = 0;
      let ready = false;
      let done = false;
      let wrong = 0;
      flash('L0', 'pulse', 1800);
      letterItems.forEach((it, k) => {
        const { el } = items[it.id];
        el.classList.add('tappable');
        el.onclick = () => {
          const heard = sayLetter(SOUNDS[letters[k]] || letters[k]);
          flash(it.id, 'pop');
          if (k !== next) return;
          update(it.id, { color: '#c8f7d4' });
          next++;
          if (next < letters.length) { flash(`L${next}`, 'pulse', 1800); return; }
          if (ready) return;
          ready = true;
          const g = me.gen;
          // The pictures come once the last sound has been heard in full.
          heard.then(() => setTimeout(() => {
            if (me.stopped || g !== me.gen) return;
            picItems.forEach((pc) => update(pc.id, { hide: false }));
            talk('Which picture is it? Tap it!');
          }, 350));
        };
      });
      picItems.forEach((pc) => {
        const { el } = items[pc.id];
        el.classList.add('tappable');
        el.onclick = async () => {
          if (!ready || done) return;
          const picked = pc.id.slice(2);
          me.first ??= picked;
          if (picked === step.answer) {
            done = true;
            sfx.good();
            badge(pc.id, ic('check'), 'ok');
            items[pc.id].el.classList.add('right');
            burst(items[pc.id].el);
            buddyDo('cheer');
            await talk(`${step.answer}!`);
            await talk(praise());
            resolve();
            return;
          }
          buddyDo('hmm');
          sfx.bad();
          flash(pc.id, 'shake', 600);
          me.mistakes++;
          wrong++;
          if (wrong >= 2) {
            // Play the real letter sounds again, lighting each letter as it sounds.
            flash(`P_${step.answer}`, 'pulse', 2400);
            stopSpeech();
            $('.prompt').textContent = `Listen: ${letters.join(' - ')}`;
            const g = me.gen;
            letters.forEach((l, k) => sayLetter(SOUNDS[l] || l, () => { if (g === me.gen) flash(`L${k}`, 'pop'); }));
          } else {
            talk('Not this one. Tap the letters again and listen!');
          }
        };
      });
    });
  }

  // Trace a letter with a finger, several times, with less help each round (step.levels).
  // Each stroke starts at its green dot and follows the line in writing order.
  async function trace(step) {
    const g = me.gen;
    const gone = () => me.stopped || g !== me.gen;
    const t = TRACE[step.letter];
    const levels = step.levels || TRACE_LEVELS;
    scene([], 'trace');
    actions.innerHTML = '';
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs, parent) => {
      const el = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      parent.appendChild(el);
      return el;
    };
    // Shows the middle of the page (the letter and three writing lines) so the letter is big for a finger.
    const svg = mk('svg', { viewBox: '50 20 300 225', class: 'trace' }, stage);
    for (const [y, c] of [[45, '#a9c1ff'], [130, '#ffb8b8'], [228, '#ffb8b8'], [275, '#a9c1ff']]) mk('line', { x1: 14, x2: 386, y1: y, y2: y, stroke: c, 'stroke-width': 2 }, svg);
    const layer = mk('g', {}, svg);
    // Points along each stroke, every 5 units, in writing order.
    const strokes = t.strokes.map((d) => {
      const path = mk('path', { d, fill: 'none' }, layer);
      const len = path.getTotalLength();
      const pts = [];
      for (let l = 0; l <= len; l += 5) { const q = path.getPointAtLength(l); pts.push([q.x, q.y]); }
      const end = path.getPointAtLength(len);
      pts.push([end.x, end.y]);
      return { d, pts, len };
    });
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const toSvg = (e) => {
      const m = svg.getScreenCTM().inverse();
      return [e.clientX * m.a + e.clientY * m.c + m.e, e.clientX * m.b + e.clientY * m.d + m.f];
    };
    const arrow = (s, at, parent) => {
      const k = Math.min(s.pts.length - 2, Math.round(s.pts.length * at));
      const [x1, y1] = s.pts[k]; const [x2, y2] = s.pts[k + 1];
      const deg = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
      return mk('path', { d: 'M-9 -9 L5 0 L-9 9', fill: 'none', stroke: '#7c8db5', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: `translate(${x1} ${y1}) rotate(${deg})` }, parent);
    };

    // Round 1 starts with a demo: a dot writes the letter while the voice explains.
    if (levels[0] === 'full') {
      await waitFor(talk(`Let's write ${step.letter}! Watch me first.`));
      if (gone()) return;
      const demo = mk('g', {}, layer);
      strokes.forEach((s) => mk('path', { d: s.d, fill: 'none', stroke: '#e3e8f5', 'stroke-width': 26, 'stroke-linecap': 'round' }, demo));
      const said = talk(t.how);
      for (const s of strokes) {
        const ink = mk('path', { d: s.d, fill: 'none', stroke: t.color, 'stroke-width': 14, 'stroke-linecap': 'round', 'stroke-dasharray': s.len, 'stroke-dashoffset': s.len }, demo);
        const pen = mk('circle', { r: 11, fill: '#2bb673' }, demo);
        const t0 = performance.now();
        await waitFor(new Promise((done) => {
          const tick = (now) => {
            if (gone()) return done();
            const f = Math.max(0, Math.min(1, (now - t0) / 1400));
            ink.setAttribute('stroke-dashoffset', s.len * (1 - f));
            const [x, y] = s.pts[Math.round(f * (s.pts.length - 1))];
            pen.setAttribute('cx', x); pen.setAttribute('cy', y);
            if (f < 1) requestAnimationFrame(tick); else done();
          };
          requestAnimationFrame(tick);
        }));
        pen.remove();
        if (gone()) return;
      }
      await waitFor(said);
      await waitFor(sleep(500));
      if (gone()) return;
      demo.remove();
    }

    // The green dot draws the rest of a stroke (from point `from`) while she watches.
    const showWay = (s, from) => new Promise((done) => {
      const pts = s.pts.slice(from);
      const way = mk('path', { d: `M${pts.map(([x, y]) => `${x} ${y}`).join(' L')}`, fill: 'none', stroke: t.color, 'stroke-opacity': 0.35, 'stroke-width': 14, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, layer);
      const len = way.getTotalLength();
      way.setAttribute('stroke-dasharray', len);
      way.setAttribute('stroke-dashoffset', len);
      const pen = mk('circle', { r: 11, fill: '#2bb673' }, layer);
      const ms = Math.max(600, (1400 * pts.length) / s.pts.length);
      const t0 = performance.now();
      const tick = (now) => {
        const f = gone() ? 1 : Math.max(0, Math.min(1, (now - t0) / ms));
        way.setAttribute('stroke-dashoffset', len * (1 - f));
        const [x, y] = pts[Math.round(f * (pts.length - 1))];
        pen.setAttribute('cx', x); pen.setAttribute('cy', y);
        if (f < 1) { requestAnimationFrame(tick); return; }
        pen.remove();
        setTimeout(() => way.remove(), 500);
        done();
      };
      requestAnimationFrame(tick);
    });

    // One stroke, in the way children's tracing apps do it: the colour paints along the letter itself
    // (never a shaky finger line), and a big green dot with an arrow waits where to go next; she pushes
    // it along the road. Lifting the finger is fine (the dot waits), and sliding onto the dot from
    // anywhere carries on, also straight from the last stroke without lifting. A ring under the finger
    // shows where the touch is (green on the road, grey off it). Painting makes a soft rising sound.
    // After 3 tries that go nowhere, the dot shows the way.
    let missed = false;
    const note = (e, level, si, s, k, end) => vlog({ ev: 'trace', letter: step.letter, level, stroke: si + 1, input: e?.pointerType, got: Math.round((100 * k) / (s.pts.length - 1)), end });
    const traceStroke = (s, tol, level, si) => new Promise((done) => {
      const last = s.pts.length - 1;
      const paint = mk('path', { d: s.d, fill: 'none', stroke: t.color, 'stroke-width': 18, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': s.len, 'stroke-dashoffset': s.len }, layer);
      const ring = mk('circle', { r: 30, fill: 'none', 'stroke-width': 4, 'stroke-opacity': 0.7 }, layer);
      ring.style.display = 'none';
      const dot = mk('circle', { cx: s.pts[0][0], cy: s.pts[0][1], r: 17, fill: '#2bb673', stroke: '#fff', 'stroke-width': 4, class: 'trace-dot' }, layer);
      const chev = mk('path', { d: 'M-4 -7 L4 0 L-4 7', fill: 'none', stroke: '#fff', 'stroke-width': 4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, layer);
      let k = 0;
      let tries = 0;
      let pressK = -1; // where the dot was when the finger went down (-1: finger up)
      let pressOn = false; // the finger went down on the road
      let held = false; // the finger is pushing the dot: it reached the dot and stayed on the road
      let carried = false; // the finger came on from the last stroke without lifting
      let sounded = 0;
      const place = () => {
        const [x, y] = s.pts[k];
        const [x1, y1] = s.pts[Math.max(0, Math.min(k, last - 2))];
        const [x2, y2] = s.pts[Math.min(last, Math.max(k, 0) + 2)];
        dot.setAttribute('cx', x); dot.setAttribute('cy', y);
        chev.setAttribute('transform', `translate(${x} ${y}) rotate(${(Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI})`);
        paint.setAttribute('stroke-dashoffset', Math.max(0, s.len - 5 * k));
      };
      place();
      const pulse = () => { dot.classList.remove('pulse'); void dot.getBBox(); dot.classList.add('pulse'); };
      // The point of the road just ahead of the dot that the finger is on (nearest one), or -1.
      // The finger first has to reach the dot; then it may run ahead a little (a fast swipe).
      const onRoad = (p, reach = held ? 24 : 4) => {
        let best = -1;
        let bd = tol;
        for (let j = k; j <= Math.min(last, k + reach); j++) {
          const d = dist(p, s.pts[j]);
          if (d < bd) { bd = d; best = j; }
        }
        return best;
      };
      const follow = (e, p) => {
        const j = onRoad(p);
        held = j >= 0;
        ring.setAttribute('cx', p[0]); ring.setAttribute('cy', p[1]);
        ring.setAttribute('stroke', j >= 0 ? '#2bb673' : '#9aa5c4');
        ring.style.display = '';
        if (j <= k) return;
        k = j;
        place();
        if (k / last - sounded >= 0.1) { sounded = k / last; sfx.step(sounded); }
        if (k < last - 2) return;
        k = last;
        place();
        ring.remove(); dot.remove(); chev.remove(); s.arrowEl?.remove();
        svg.onpointerdown = svg.onpointermove = svg.onpointerup = svg.onpointercancel = null;
        navigator.vibrate?.(15);
        note(e, level, si, s, k, 'done');
        done(true);
      };
      svg.onpointerdown = (e) => {
        const p = toSvg(e);
        svg.setPointerCapture?.(e.pointerId);
        pressK = k;
        carried = false;
        pressOn = onRoad(p) >= 0;
        // Starting at the end of the stroke means writing it backwards: that is the mistake that counts.
        if (k === 0 && onRoad(p) < 0 && dist(p, s.pts[last]) < tol) {
          if (!missed) { missed = true; me.mistakes++; }
          me.first ??= 'wrong start';
        }
        follow(e, p);
      };
      svg.onpointermove = (e) => {
        if (!e.buttons) return;
        if (pressK < 0) { pressK = k; carried = true; } // went on from the last stroke without lifting
        follow(e, toSvg(e));
      };
      svg.onpointerup = svg.onpointercancel = (e) => {
        ring.style.display = 'none';
        held = false;
        if (pressK < 0) return;
        const moved = k > pressK;
        note(e, level, si, s, k, e.type === 'pointercancel' ? 'cancel' : moved ? 'lift' : 'no progress');
        pressK = -1;
        if (carried && !moved) return; // lifted at the end of the last stroke: nothing went wrong
        pulse();
        if (moved && tries === 0) { tries++; talk(TRACE_SAY.resume); return; }
        if (moved) return;
        tries++;
        if (tries % 3 === 0) { talk(TRACE_SAY.watch); showWay(s, k); } else talk(pressOn ? TRACE_SAY.slide : k === 0 ? TRACE_SAY.dot : TRACE_SAY.resume);
      };
    });

    for (const [round, level] of levels.entries()) {
      if (gone()) return;
      svg.dataset.round = round;
      layer.classList.remove('letter-done');
      layer.innerHTML = '';
      const guide = mk('g', {}, layer);
      if (level === 'full') {
        strokes.forEach((s) => mk('path', { d: s.d, fill: 'none', stroke: '#e3e8f5', 'stroke-width': 26, 'stroke-linecap': 'round' }, guide));
        strokes.forEach((s) => { s.arrowEl = arrow(s, 0.3, guide); });
      } else if (level === 'dotted') {
        strokes.forEach((s) => mk('path', { d: s.d, fill: 'none', stroke: '#aab6d6', 'stroke-width': 8, 'stroke-linecap': 'round', 'stroke-dasharray': '0.1 15' }, guide));
        strokes.forEach((s) => { s.arrowEl = arrow(s, 0.3, guide); });
      } else {
        strokes.forEach((s) => { s.arrowEl = null; });
        strokes.forEach((s) => mk('path', { d: s.d, fill: 'none', stroke: '#bcc6e0', 'stroke-width': 6, 'stroke-linecap': 'round' }, guide));
      }
      talk(TRACE_SAY[level] || TRACE_SAY.full);
      const tol = level === 'full' ? 40 : 42;
      for (const [si, s] of strokes.entries()) {
        const ok = await waitFor(traceStroke(s, tol, level, si));
        if (gone() || ok !== true) return;
        me.first ??= 'traced';
        sfx.pop();
      }
      svg.onpointerdown = svg.onpointermove = svg.onpointerup = svg.onpointercancel = null;
      // The finished letter (always the neat shape) gives a little bounce and sparkles.
      layer.classList.remove('letter-done'); void layer.getBBox(); layer.classList.add('letter-done');
      burst(layer, 14);
      sfx.good();
      await waitFor(talk(praise()));
      await waitFor(sleep(400));
    }
  }

  // Speaking. She holds the microphone button while she talks and lets go when she finishes (a quick
  // tap instead means: tap to start, tap again to stop). listen.js records and asks the server.
  //   read:   she reads step.text aloud; each word turns green, or orange to try again.
  //   answer: she answers the question in step.say; right when it has one of step.keys.
  //   tell:   she tells part of a story (step.part); her words are kept for the story card.
  //           step.starter shows the first words of a sentence she can say ("Mona saw ...").
  // The button never waits for anything: pressing it while Mithu is still listening drops that check
  // and records again. After two tries the right words are shown and said, and the game goes on kindly.
  // Without a microphone, or when nobody can listen, a Next button lets her go on.
  function speak(step) {
    return new Promise((resolve) => {
      const g = me.gen;
      const gone = () => me.stopped || g !== me.gen;
      scene(step.scene || [], step.bg || 'paper');
      actions.innerHTML = '';
      // echo: "Say it with me!" (practice). ladder: a question with the full help ladder of
      // PLAN_teaching_method.html (4b-4d): English hint, Hindi hint, then the answer to say after Mithu;
      // a Hindi answer is right, and she then says the English word; when she stays quiet or the
      // microphone cannot be used, picture buttons instead (step.tapBackup: the right one first).
      const echo = step.kind === 'echo';
      const ECHO = step.lang === 'hi' ? ECHO_HI : ECHO_SAY;
      const ladder = !!step.ladder && step.kind === 'answer';
      // frame ("Say it with Mithu", lessons/english-say-it.js): he begins the sentence of the picture, she says all of it. Little
      // words may be missing. After a wrong try, or when she stays quiet, they say it together, and that always ends well.
      // Then he says it a little longer (step.longer; she only listens), and she goes on with Next.
      const frame = step.kind === 'frame';
      const box = document.createElement('div');
      box.className = `speak-box ${step.kind}`;
      // plain: a blank page with nothing but her sentence on it, no picture. A word she taps, Mithu says (diary: word-help).
      const plain = step.plain && readLine({ ...step, read: step.text }, () => { if (state === 'idle' && awake) pressed = true; return state === 'idle' && awake; });
      if (plain) { plain.classList.add('paper-line'); stage.appendChild(plain); }
      const shown = plain ? [] : frame ? step.begin.replace(' …', '').split(' ') : step.kind === 'read' || echo ? step.text.split(/\s+/) : (step.starter || '').split(/\s+/).filter(Boolean);
      const html = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
      const HOLD = 'Hold the button and talk';
      const LISTEN = 'Listen to Mithu first';
      box.innerHTML = `${shown.length ? `<div class="say-line${shown.join(' ').length > 28 ? ' long' : ''}">${shown.map((w) => `<span class="w">${html(w)}</span>`).join(' ')}${frame ? ' <span class="gap"></span>' : ''}</div>` : ''}
        <div class="heard" hidden></div>
        <button class="mic-btn" aria-label="Hold and talk">${ic('mic')}</button>
        <div class="mic-label">${HOLD}</div>`;
      actions.appendChild(box);
      const mic = box.querySelector('.mic-btn');
      const label = box.querySelector('.mic-label');
      const heardEl = box.querySelector('.heard');
      const showHeard = (t, cls = '') => { heardEl.hidden = !t; heardEl.className = `heard ${cls}`; heardEl.textContent = t; };
      // The button sleeps while Mithu says the question or the words to say (at most 9 s): on 24 Dec she
      // pressed at once and cut him off after 0.1 s, so she never heard what to say. Same as the pictures.
      let awake = true;
      let sleepT = 0;
      const wake = () => {
        clearTimeout(sleepT);
        if (awake || gone()) return;
        awake = true;
        box.classList.remove('asleep');
        if (state === 'idle') label.textContent = HOLD;
      };
      const hush = async (p) => {
        if (awake) {
          awake = false;
          box.classList.add('asleep');
          label.textContent = LISTEN;
          sleepT = setTimeout(wake, 9000);
        }
        try { return await p; } finally { wake(); }
      };
      // No try at all for a while (she is stuck, or does not know what to do): once, Mithu helps: the
      // story sentence again for a story question, then the question and how to answer.
      let pressed = false;
      const idle = () => !gone() && !pressed && state === 'idle';
      // step.hint may be a list: the story sentence (slow, for a story question), then its Hindi meaning.
      const sayHint = async (still) => {
        for (const h of [].concat(step.hint)) {
          if (!still()) return;
          await talk(h, null, step.storyHint && !DEVA.test(h) ? STORY_RATE : 1);
        }
      };
      // Quiet for a while: a ladder question is asked again, then in Hindi, then becomes picture
      // buttons; "say it with me" is said once more, then a Next button comes and the microphone keeps waiting.
      const gap = window.__fast ? 600 : 10000;
      let nudges = 0;
      const nudge = async () => {
        if (!idle()) return;
        if (frame) {
          nudges++;
          if (nudges === 1) { await hush(intro()); if (idle()) setTimeout(nudge, gap); } else if (nudges === 2) { miss(); withMithu(); } else { showNext(); talk(ECHO.turn); }
          return;
        }
        if (!ladder && !echo) {
          if (step.hint && step.storyHint) { await talk(SPEAK_SAY.stuck); if (idle()) await sayHint(idle); }
          if (idle()) await sayStep(step);
          if (idle()) talk(SPEAK_SAY.holdMic);
          return;
        }
        nudges++;
        if (echo) {
          if (nudges > 1) { talk(ECHO.turn); showNext(); return; } // still quiet: the button waits for her as long as she likes
          await talk(ECHO.listen);
          if (idle()) await hush(talk(step.text, null, STORY_RATE));
          if (idle()) await talk(ECHO.turn);
        } else if (nudges === 1) {
          flashPics();
          await talk(step.say, null, STORY_RATE);
        } else if (nudges === 2 && step.sayHi) {
          await talk(step.sayHi, null, 1, step.say);
        } else {
          if (step.tapBackup) { miss(); tapInstead('silent'); } else talk(SPEAK_SAY.holdMic);
          return;
        }
        if (idle()) setTimeout(nudge, gap);
      };
      const intro = async () => {
        await sayStep(step);
        if (frame && !gone() && state === 'idle') await talk(step.begin, null, 1, step.say);
        // step.noModel: she has just heard and built this sentence, so Mithu does not say it again first.
        if (echo && !step.noModel && !gone() && state === 'idle') await talk(step.text, null, STORY_RATE, `${step.say}\n${step.text}`);
      };
      hush(intro()).then(() => {
        if (gone()) return;
        if (ladder && me.easy && step.tapBackup) { tapInstead('easy'); return; }
        setTimeout(nudge, ladder || echo || frame ? gap : window.__fast ? 50 : plain ? 20000 : 12000); // reading alone needs time
      });
      const fake = window.__listenFake; // tests: no microphone, a made-up answer
      let ready = fake ? Promise.resolve() : openMic();
      ready.catch(() => {});
      const maxMs = step.kind === 'tell' ? 40000 : plain ? 30000 : 15000;
      let tries = 0;
      let state = 'idle'; // idle | rec | done | stuck
      let rec = null;
      let toggle = false;
      let pressAt = 0;
      let checkNo = 0;
      const finish = () => { state = 'done'; if (!fake) closeMic(); resolve(); };
      let next = null; // the Next button: only she goes on, never Mithu by himself
      const showNext = () => {
        if (next) return;
        next = document.createElement('button');
        next.className = 'btn btn-go';
        next.innerHTML = `Next ${ic('play')}`;
        next.onclick = finish;
        const row = document.createElement('div'); // side by side, so both fit on a small phone
        row.className = 'speak-btns';
        row.appendChild(next);
        box.appendChild(row);
      };
      // Ends the step after Mithu's lines ([text, rate]).
      // The microphone stays open until the next step: closing it first held up Mithu's reply on
      // Android phones by 2-2.5 s (24 Dec diary).
      const endWith = async (lines) => {
        state = 'done';
        box.classList.remove('on', 'wait');
        for (const [text, rate] of lines) if (!gone() && text) await talk(text, null, rate || 1);
        resolve();
      };
      let counted = false; // one mistake at most per question
      const miss = () => { if (!counted) { counted = true; me.mistakes++; me.free++; } }; // speaking never costs a star (the parent's plan of 31 Dec)
      // frame: her whole sentence, its words lit one after the other while Mithu says it; then it is her turn, and any try is fine.
      let together = false;
      const wholeLine = (cls) => {
        const line = box.querySelector('.say-line');
        line.className = `say-line ${cls}${step.text.length > 28 ? ' long' : ''}`;
        line.innerHTML = step.text.split(' ').map((w, k) => `<span class="w" style="--k:${k}">${html(w)}</span>`).join(' ');
      };
      const withMithu = async () => {
        together = true;
        nudges = 2;
        showHeard('');
        await hush((async () => {
          await talk(SPEAK_SAY.together);
          if (gone()) return;
          wholeLine('with');
          await talk(step.text, null, STORY_RATE, SPEAK_SAY.together);
        })());
        if (gone() || state !== 'idle') return;
        pressed = false;
        await talk(ECHO.turn);
        setTimeout(nudge, gap);
      };
      const wellSaid = async (line) => {
        state = 'done';
        box.classList.remove('on', 'wait');
        wholeLine('ok');
        sfx.good();
        buddyDo('cheer');
        burstAt(mic, 12);
        box.classList.add('said'); // the button has done its work
        if (step.part) stage.insertAdjacentHTML('beforeend', `<div class="part-dots">${Array.from({ length: step.part[1] }, (_, k) => `<i class="${k < step.part[0] ? 'on' : ''}"></i>`).join('')}</div>`);
        await talk(line);
        if (!gone()) await talk(step.longer);
        if (!gone()) showNext();
      };
      let mode = 'answer'; // answer | recast (she answered in Hindi: now the English word) | tell (Mithu told the answer)
      let wrongs = 0;
      let quiet = 0;
      const stuck = (why, detail) => {
        vlog({ ev: 'speak', unit: unit.id, kind: step.kind, err: why, ...(detail && { detail }), secure: window.isSecureContext, page: location.origin });
        if (ladder && step.tapBackup) { tapInstead(why); return; }
        // Never on without her: until 28 Dec "say it with me" went on by itself here ("Let us go on!"), and
        // Swati thought Mithu did not wait for her. Now the page says what is wrong, and she or a grown-up chooses.
        state = 'stuck';
        box.classList.remove('on', 'wait');
        const guest = detail === 'http 403'; // the server does not listen to guests: trying again cannot help
        label.textContent = why === 'mic' ? 'The microphone is off. Ask a grown-up to allow it.'
          : guest ? 'Guest cannot use the microphone. Log in with your name to talk.' : 'Mithu could not listen. Try again!';
        if (!fake) closeMic();
        mic.style.display = 'none';
        const sayWhy = () => talk(why === 'mic' ? SPEAK_SAY.mic : SPEAK_SAY.offline);
        sayWhy();
        showNext();
        if (guest) return;
        const b = document.createElement('button');
        b.className = 'btn mic-again';
        b.innerHTML = `${ic('mic')} Try again`;
        b.onclick = async () => {
          if (state !== 'stuck' || gone()) return;
          stopSpeech();
          ready = fake ? Promise.resolve() : openMic();
          try { await ready; } catch { if (!gone() && state === 'stuck') sayWhy(); return; }
          if (gone() || state !== 'stuck') return;
          b.remove();
          next?.remove();
          next = null;
          mic.style.display = '';
          label.textContent = HOLD;
          state = 'idle';
          talk(echo ? ECHO.turn : SPEAK_SAY.holdMic);
        };
        next.before(b);
      };
      const begin = async () => {
        stopSpeech();
        checkNo++; // a check still running no longer counts
        box.classList.remove('wait');
        showHeard('');
        try { await ready; } catch {
          // The browser asked "allow the microphone?" when the question came; if that was closed or
          // missed, her press asks once more before giving up.
          try { ready = openMic(); await ready; } catch (e) { stuck('mic', e?.why); return; }
        }
        if (gone() || state !== 'rec') return;
        rec = fake ? { stop: async () => ({ spoke: true }) } : startRecording({ onLevel: (v) => box.style.setProperty('--lvl', v.toFixed(2)), maxMs });
        box.classList.add('on');
        label.textContent = toggle ? 'Talk now. Tap again when you finish' : 'Talk now. Let go when you finish';
      };
      const end = async () => {
        state = 'idle';
        box.classList.remove('on');
        label.textContent = HOLD;
        const r = rec;
        rec = null;
        if (!r) return;
        const my = ++checkNo;
        const { blob, spoke } = await r.stop();
        if (gone() || my !== checkNo) return;
        if (!spoke) { heardNothing(); return; }
        box.classList.add('wait');
        label.textContent = 'Mithu is listening';
        let got;
        try {
          got = fake ? await fake() : await check(blob, { unit: unit.id, rid: step.rid, kind: step.kind, text: step.text, keys: step.keys, label: step.label, hindi: !!step.hindi || step.lang === 'hi' });
        } catch (e) {
          if (gone() || my !== checkNo) return;
          stuck(e?.message || 'offline', e?.why);
          return;
        }
        if (gone() || my !== checkNo) return;
        box.classList.remove('wait');
        label.textContent = HOLD;
        if (!got.spoke || !got.texts.length) { tellVerdict(got.clip, { ok: false, heard: '', try: tries }); heardNothing(); return; }
        judge(got.texts, got.clip);
      };
      mic.onpointerdown = (e) => {
        e.preventDefault();
        mic.setPointerCapture?.(e.pointerId);
        if (state === 'done' || state === 'stuck' || state === 'tap') return;
        if (!awake) { box.classList.remove('wait-first'); void box.offsetWidth; box.classList.add('wait-first'); return; }
        pressed = true;
        if (state === 'rec') { if (toggle) end(); return; }
        next?.remove(); // she talks after all
        next = null;
        state = 'rec';
        toggle = false;
        pressAt = performance.now();
        begin();
      };
      mic.onpointerup = mic.onpointercancel = () => {
        if (state !== 'rec' || toggle) return;
        if (performance.now() - pressAt < 350) { // a quick tap: keep listening until the next tap
          toggle = true;
          if (rec) label.textContent = 'Talk now. Tap again when you finish';
          return;
        }
        end();
      };
      mic.oncontextmenu = (e) => e.preventDefault();

      // Nothing heard (a press without talking, or too much noise). Twice in a ladder question: picture buttons.
      const heardNothing = async () => {
        if (frame) {
          if (together) wellSaid(SPEAK_SAY.goOn); else if (++quiet >= 2) { miss(); withMithu(); } else talk(SPEAK_SAY.nothing);
          return;
        }
        if (echo) {
          tries++;
          if (tries >= 2) { endWith([[ECHO.done]]); return; }
          await talk(ECHO.listen);
          if (!gone() && state === 'idle') await hush(talk(step.text, null, STORY_RATE));
          if (!gone() && state === 'idle') await talk(ECHO.turn);
          return;
        }
        if (ladder && mode !== 'answer') { ladderJudge(false); return; }
        quiet++;
        if (ladder && step.tapBackup && quiet >= 2) { miss(); tapInstead('quiet'); return; }
        talk(SPEAK_SAY.nothing);
      };
      const toMode = (m) => {
        mode = m;
        tries = 0;
        label.textContent = HOLD;
        showHeard('');
        const my = checkNo;
        // No try for a while: Mithu says the word himself and goes on (tests: a little longer than a robot's press).
        setTimeout(() => { if (!gone() && state === 'idle' && mode === m && my === checkNo) ladderJudge(false); }, window.__fast ? 3000 : 10000);
      };
      const tellNow = async () => { await hush(talk(step.tellAnswer || step.answer)); if (!gone() && state === 'idle') toMode('tell'); };
      const ladderJudge = async (ok, key = null, dk = false) => {
        if (mode !== 'answer') { // one try at the English word; it ends happily either way
          if (ok) { sfx.good(); buddyDo('cheer'); burstAt(mic, 12); }
          const full = mode === 'recast' ? [[step.answer]] : [];
          endWith(ok ? [[ECHO.super], ...full] : [[step.recastWord || step.answer], ...full]);
          return;
        }
        if (ok) {
          const inHindi = key && (step.hiKeys || []).some((k) => k.toLowerCase() === key);
          sfx.good();
          buddyDo('cheer');
          burstAt(mic, 12);
          if (inHindi) me.inHindi = true; // right, but not yet in English
          if (inHindi && step.recast) { await hush(talk(step.recast)); if (!gone() && state === 'idle') toMode('recast'); return; }
          endWith([[praise()], [step.answer]]);
          return;
        }
        wrongs++;
        buddyDo('hmm');
        miss();
        if (dk) { await talk(SPEAK_SAY.okay); if (!gone() && state === 'idle') await tellNow(); return; }
        if (wrongs === 1) { flashPics(); await talk(step.enHint || SPEAK_SAY.againAnswer); } else if (wrongs === 2) await (step.hiHint || step.sayHi ? talk(step.hiHint || step.sayHi, null, 1, step.say) : talk(SPEAK_SAY.againAnswer)); else await tellNow();
      };
      // "Say it with me": all words, super; some, Mithu says it again; Hindi, "In English!"; the second try always ends it.
      const echoJudge = async (ok, texts, r) => {
        if (ok) {
          sfx.good();
          buddyDo('cheer');
          burstAt(mic, 12);
          endWith([[ECHO.super]]);
          return;
        }
        if (tries >= 2) { buddyDo('cheer'); endWith([[ECHO.done]]); return; }
        const inHindi = step.lang !== 'hi' && !latin(texts).length;
        const some = r.words.some((w) => w.ok);
        const still = () => !gone() && state === 'idle';
        await talk(inHindi ? ECHO.english : some ? ECHO.some : ECHO.listen);
        if (still()) await hush(talk(step.text, null, STORY_RATE));
        if (still()) await talk(some ? ECHO.again : ECHO.turn);
      };
      // Picture buttons instead of speaking (step.tapBackup: [word, picture], the right one first).
      const tapInstead = async (why) => {
        if (state === 'tap' || state === 'done' || gone()) return;
        state = 'tap';
        me.tapped = true; // a right picture is not "she knows the English word" (main loop)
        wake();
        vlog({ ev: 'speak-tap', unit: unit.id, label: step.label, why });
        actions.innerHTML = '';
        const right = step.tapBackup[0][0];
        let wrongTaps = 0;
        const btns = shuffle([...step.tapBackup]).map(([word, picture]) => {
          const b = document.createElement('button');
          b.className = 'btn btn-choice pic-choice';
          b.dataset.word = word;
          b.innerHTML = `${pic(picture)}<span>${html(word)}</span>`;
          b.onclick = async () => {
            if (state !== 'tap') return;
            me.first ??= word;
            if (word === right) {
              state = 'done';
              sfx.good();
              b.classList.add('right');
              buddyDo('cheer');
              burstAt(b, 10);
              for (const line of [praise(), step.answer]) if (!gone()) await talk(line);
              resolve();
              return;
            }
            sfx.bad();
            b.classList.remove('shake');
            void b.offsetWidth;
            b.classList.add('shake');
            buddyDo('hmm');
            miss();
            wrongTaps++;
            if (wrongTaps === 1) talk(step.enHint || oops());
            else { btns.find((x) => x.dataset.word === right)?.classList.add('pulse'); talk(SPEAK_SAY.thisOne); }
          };
          actions.appendChild(b);
          return b;
        });
        await talk(SPEAK_SAY.tapIt);
        if (!gone() && state === 'tap') talk(step.say);
      };

      const judge = async (texts, clip) => {
        tries++;
        let ok;
        let heard;
        let key = null; // the key word found (a Hindi one gets the bridge reply)
        let r = null;
        const dk = ladder && mode === 'answer' && hasAny(DONT_KNOW, texts, true).ok;
        if (frame) ({ ok, heard } = readCheck(step.text, texts, false, { small: true }));
        else if (step.kind === 'read' || echo) {
          // A blank page: the words that change (step.keys) must be those very words; of two sentences one other word may be misheard.
          r = readCheck(step.text, texts, step.lang === 'hi', plain ? { keys: step.keys, others: step.others, slack: step.text.split(' ').length >= 8 ? 1 : 0 } : {});
          ({ ok, heard } = r);
          // Practice, not a test: most of the words is enough (the listeners mishear a child's small voice).
          if (echo && r.words.filter((w) => w.ok).length >= 0.6 * r.words.length) ok = true;
          (plain || box).querySelectorAll(plain ? '.w' : '.say-line .w').forEach((el, k) => { el.classList.toggle('ok', r.words[k].ok); el.classList.toggle('no', !ok && !r.words[k].ok); });
        } else if (step.kind === 'answer') {
          ({ ok, heard, key } = mode === 'answer' ? hasAny(step.keys, texts, !!step.hindi) : hasAny(step.recastKeys || step.keys, texts));
          if (dk) { ok = false; heard = hasAny(DONT_KNOW, texts, true).heard; }
        } else { // tell: a few words about the story (one of step.keys when given); the second try always counts
          const about = step.keys ? hasAny(step.keys, texts, !!step.hindi) : null; // the way of hearing it that is about the story
          heard = about?.ok ? about.heard : latin(texts)[0] || texts[0];
          ok = tries >= 2 || (heard.split(/\s+/).length >= 2 && (!step.keys || about.ok));
        }
        showHeard(heard, ok ? 'good' : 'try');
        me.first ??= heard;
        if (me.clip === undefined) me.clip = clip ?? null;
        tellVerdict(clip, { ok, heard, try: tries });
        vlog({ ev: 'speak', unit: unit.id, kind: step.kind, label: step.label, heard, ok, try: tries, ...(mode !== 'answer' && { mode }), ...(dk && { dontKnow: true }) });
        if (frame) { if (ok || together) wellSaid(ok ? praise() : ECHO.done); else { miss(); buddyDo('hmm'); withMithu(); } return; }
        if (echo) { echoJudge(ok, texts, r); return; }
        if (ladder) { ladderJudge(ok, key, dk); return; }
        if (ok) {
          state = 'done';
          if (step.kind === 'tell') (me.story ||= {})[step.part || 'story'] = heard;
          sfx.good();
          buddyDo('cheer');
          burstAt(mic, 12);
          const inHindi = step.hiReply && key && (step.hiKeys || []).some((k) => k.toLowerCase() === key);
          if (inHindi) { for (const line of [].concat(step.hiReply)) if (!gone()) await talk(line); } // in Hindi, then the English
          else await talk(step.kind === 'tell' ? SPEAK_SAY.idea : praise());
          resolve();
          return;
        }
        miss();
        buddyDo('hmm');
        if (tries >= 2) {
          state = 'done';
          if (step.kind === 'answer') { showHeard(step.answer, 'good'); await talk(step.answer); } else { await talk(SPEAK_SAY.listen); await talk(step.text); }
          if (!gone()) await talk(SPEAK_SAY.goOn);
          resolve();
          return;
        }
        // She may press again at once; Mithu's help stops when she does.
        // A story question, or her telling of a story part, with a hint hears that story page again.
        if (step.kind === 'read') { await talk(SPEAK_SAY.again); if (!gone() && state === 'idle') await talk(step.text); } else if (step.hint) { await talk(SPEAK_SAY.hearAgain); await sayHint(() => !gone() && state === 'idle'); } else talk(step.kind === 'answer' ? SPEAK_SAY.againAnswer : SPEAK_SAY.more);
      };
    });
  }

  // Her story on the big page, picture by picture, scrolling inside the page when it is long, so the
  // button always stays in view. step.parts: [{ key, label, pic }] shows what she told in the 'tell'
  // steps before; [{ label, pic, lines }] shows ready sentences (the ones she built), which Mithu reads
  // aloud one by one. step.mission: she writes it in her notebook, then taps "I did it".
  // step.keep: her own story, kept in her book under this name (ctx.onStory).
  function story(step) {
    return new Promise((resolve) => {
      const g = me.gen;
      const gone = () => me.stopped || g !== me.gen;
      scene([], step.bg || 'paper');
      const html = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
      const told = step.parts.map((p) => ({ ...p, text: (p.lines || []).join(' ') || me.story?.[p.key] || '' })).filter((p) => p.text);
      const words = (p) => (p.lines ? p.lines.map((t) => `<span class="s-say">${html(t)}</span>`).join(' ') : html(p.text));
      const part = (p) => `<p class="story-part">${p.pic ? `<span class="story-pic">${[].concat(p.pic).map((x) => pic(x)).join('')}</span>` : ''}<span><b>${html(p.label)}</b> ${words(p)}</span></p>`;
      if (step.keep) ctx.onStory?.({ id: step.keep, title: step.title, parts: step.parts, picks: { ...me.picks } });
      const book = document.createElement('div');
      book.className = `story-book${step.tall ? ' tall' : ''}${told.length === 1 ? ' few' : ''}`; // few: two or three sentences, in big letters
      book.innerHTML = `<h3>${html(step.title || 'My story')}</h3>${told.map(part).join('') || '<p>…</p>'}`;
      stage.appendChild(book);
      actions.innerHTML = '';
      if (step.parts.some((p) => p.key)) {
        me.first = told.map((p) => p.text).join(' ');
        vlog({ ev: 'story', unit: unit.id, text: me.first.slice(0, 600) });
      }
      sfx.win();
      burstAt(book.querySelector('.story-pic') || book, 16);
      // She turns the pages of her story herself: the next part shines until she taps it (when she only looks, it is
      // read after a while). So she never listens to the whole story in one go. Later a tap on a part reads it again.
      const parts = [...book.querySelectorAll('.story-part')].filter((el) => el.querySelector('.s-say'));
      let reading = 0;
      const read = async (el) => {
        const no = ++reading;
        for (const line of el.querySelectorAll('.s-say')) {
          if (gone() || no !== reading) return;
          line.classList.add('now');
          line.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          await talk(line.textContent);
          line.classList.remove('now');
        }
      };
      const tapped = (el) => waitFor(new Promise((go) => {
        el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        el.classList.add('next');
        el.onclick = () => { sfx.pop(); go(); };
        setTimeout(go, window.__fast ? 50 : 6000);
      })).then(() => { el.classList.remove('next'); el.onclick = null; });
      (async () => {
        await sayStep(step);
        for (const [k, el] of parts.entries()) {
          if (gone()) return;
          if (k) await tapped(el);
          await read(el);
        }
        if (gone()) return;
        parts.forEach((el) => { el.onclick = () => read(el); });
        book.scrollTo({ top: 0, behavior: 'smooth' }); // she copies it from the beginning
        if (step.mission) talk(step.mission);
        const r = await buttons(step.mission ? [[`Later ${ic('skip')}`, 'later', 'btn-soft'], [`I did it! ${ic('check')}`, 'done']] : [[`Next ${ic('play')}`, 'next']]);
        if (gone()) return;
        if (r === 'done') { sfx.win(); confetti(root); await talk(`Wow ${ctx.name}! Mission complete!`); }
        resolve();
      })();
    });
  }

  const RUN = { teach, tap, pick: pickOne, drag, order, mission, choose, count, match, hop, build, sentence, make, blend, trace, speak, story };

  // ----- play all steps -----
  // Each question step is logged (first try right or not) for the parent report.
  // An adaptive unit (a level check) skips a level once it is missed maxFails times,
  // and ends after stopAfter levels were too hard.
  const fill = $('.progress .fill');
  const tip = $('.progress .tip');
  const progress = (f) => {
    const pct = `${Math.round(f * 1000) / 10}%`;
    fill.style.width = pct;
    tip.style.left = pct;
    tip.classList.remove('pop');
    void tip.offsetWidth;
    tip.classList.add('pop');
  };
  const backBtn = $('[data-back]');
  const skipBtn = $('[data-skip]');
  backBtn.onclick = () => me.nav?.('back');
  skipBtn.onclick = () => me.nav?.('skip');
  // ◀ goes back one step, ⏭ skips an explanation she already knows. Questions can't be skipped.
  // A question answered again, after going back or on another day, keeps its first result, so the report stays honest.
  const results = [];
  const hiShare = () => { const { en, hi } = me.talkMs; return en + hi > 0 ? Math.round((100 * hi) / (en + hi)) : 0; };
  const fails = {};
  const tooHard = [];
  const usable = (j) => !tooHard.includes(unit.steps[j].level);
  const note = (e) => {
    if (!unit.adaptive || !e.tries) return;
    fails[e.level] = (fails[e.level] || 0) + 1;
    if (fails[e.level] === unit.adaptive.maxFails) tooHard.push(e.level);
  };
  // The pages of the lesson itself have a number; extra ones the app puts in (a warm-up, step.extra) have none.
  let pages = 0;
  const pageNo = unit.steps.map((st) => (st.extra ? undefined : pages++));
  // What she answered before she left (no extra pages are put in when she goes on, so page and place are the same).
  const early = (left.log || []).filter((e) => e.n === undefined);
  for (const e of left.log || []) { if (e.n !== undefined) results[e.n] = e; note(e); }
  let freeKept = me.free; // mistakes that cost no star (speaking), of the answers in results
  // All she did in this lesson until now, for the report and for the next start.
  const soFar = () => ({ log: [...early, ...results.filter(Boolean)], tooHard, hiShare: hiShare(), hiPress: me.hiPress, free: freeKept, talkMs: me.talkMs, picks: me.picks });
  // Where the next start begins: in a story at the first page of the sentence she is on (step.startHere).
  const isStory = unit.steps.some((st) => st.startHere);
  const firstPage = (i) => { while (isStory && i > 0 && !unit.steps[i].startHere) i--; return i; };
  const keptAt = (i) => ({ at: pageNo[firstPage(i)] || 0, ...soFar() });
  // She closes the lesson: ctx.onQuit hears it at once (from stopUnit), so the screen she comes back to knows it.
  let spot = 0;
  me.leave = () => { me.leave = null; ctx.onQuit?.(keptAt(Math.min(spot, unit.steps.length - 1))); };
  me.gen = 0;
  const startAt = firstPage(Math.min(left.at || 0, unit.steps.length - 1));
  // The size of her screen is noted, so a page can be looked at the way she sees it.
  vlog({ ev: 'unit-start', unit: unit.id, from: startAt + 1, screen: `${innerWidth}x${innerHeight}`, ...(me.picks.help && { help: me.picks.help }) });
  // An adventure left half-way starts again at the page (in a story: the sentence) where she stopped.
  spot = startAt;
  if (startAt > 0) await waitFor(talk((SAYS[unit.lang] || SAYS.en).recap));
  for (let i = startAt; i < unit.steps.length;) {
    spot = i;
    progress(i / unit.steps.length);
    const step = chosen(unit.steps[i], me.picks);
    if (!usable(i)) { i++; continue; }
    if (i !== startAt) ctx.onPlace?.(keptAt(i)); // kept page by page: a locked phone or a closed app never says goodbye
    const isTeach = step.type === 'teach' || step.type === 'mission' || step.type === 'story' || (step.type === 'speak' && step.kind === 'echo');
    const isPick = step.type === 'pick'; // no question, but not to be skipped: the next pages need it
    let prev = i - 1;
    while (prev >= 0 && !usable(prev)) prev--;
    backBtn.disabled = prev < 0;
    skipBtn.hidden = !isTeach;
    pauseBtn.hidden = step.type !== 'teach';
    setPaused(false);
    const reserve = step.type === 'sentence' ? (step.letters ? 230 : 260) : step.type === 'make' ? 300 : step.type === 'speak' ? 250 : step.read ? 190 : 90;
    const tall = step.tall ? 1.6 : step.type === 'match' ? 1.15 : 0;
    if (reserve !== me.reserve || tall !== me.tall || me.squeezed || me.plain !== !!step.plain) { me.reserve = reserve; me.tall = tall; me.making = step.type === 'make'; me.plain = !!step.plain; me.fit(); }
    me.gen++;
    closeMic(); // the microphone is only on during a speaking question
    me.teaching = step.type === 'teach';
    own = saysOf(step);
    window.__step = step;
    voicesAhead([...stepLines(step), ...own.praise, ...own.oops, ...unit.steps.slice(i + 1, i + 3).flatMap((st) => stepLines(chosen(st, me.picks))), ...ALWAYS]);
    root.dataset.step = `${i}:${step.type}`;
    actions.classList.remove('stack');
    const before = me.mistakes;
    const freeBefore = me.free;
    me.first = undefined;
    me.clip = undefined;
    hidden = step.show ? { say: step.say, show: step.show } : null;
    chip = step.qw ? { say: step.say, html: step.qw.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]) } : null;
    setHi(step.noHi ? null : step.sayHi ? { hi: step.sayHi, en: step.say } : step.hiHelp || null);
    me.inHindi = false;
    me.tapped = false;
    const stepStart = performance.now();
    me.page = () => ({ unit: unit.id, n: i + 1, of: unit.steps.length, seconds: Math.round((performance.now() - stepStart) / 100) / 10 });
    const nav = new Promise((res) => { me.nav = res; });
    const going = RUN[step.type](step);
    squeeze(); // its words and buttons are on the screen now
    const r = await waitFor(Promise.race([going, nav]));
    me.nav = null;
    const again = results[i] !== undefined;
    const moved = r === 'back' || r === 'skip' ? r : undefined;
    vlog({ ev: 'step', unit: unit.id, n: i + 1, of: unit.steps.length, type: step.type, label: step.label || (step.say || '').slice(0, 40),
      seconds: Math.round((performance.now() - stepStart) / 100) / 10, tries: me.mistakes - before, quit: r === 'stop' || me.stopped,
      ...(moved && { nav: moved }), ...(again && { again: true }) });
    if (r === 'stop' || me.stopped) return null;
    if (moved) {
      me.gen++;
      stopSpeech();
      actions.innerHTML = '';
      i = moved === 'back' ? Math.max(prev, 0) : i + 1;
      continue;
    }
    if (!isTeach && !isPick && !again) {
      const tries = me.mistakes - before;
      results[i] = { n: pageNo[i], level: step.level, skill: step.skill, rid: step.rid, label: step.label, review: !!step.review, ...(step.home && { home: step.home }),
        prompt: step.say, ok: tries === 0, tries, first: me.first ?? null, ...(me.clip && { clip: me.clip }),
        want: step.want ?? (step.answer == null ? null : [].concat(step.answer).join(step.letters ? '' : ' ')) };
      if (!step.review) freeKept += me.free - freeBefore;
      ctx.onAnswer?.(results[i]);
      // The new way: right in English first time marks the question's words; three wrong in a row makes
      // the adventure easier (picture buttons for speaking, Hindi for every bite), four right in a row harder.
      // A right picture tapped instead of speaking (no microphone, quiet, or the easy way) counts for
      // neither: on 24 Dec the server lost her voice and six words were marked known from taps alone.
      if (step.ladder) {
        if (tries === 0) { if (!me.tapped) { me.rightRow++; me.wrongRow = 0; if (!me.inHindi) mem?.right(step.words || []); } } else { me.wrongRow++; me.rightRow = 0; mem?.wrong(step.words || []); }
        if (me.wrongRow >= 3 && !me.easy) { me.easy = true; me.hard = false; vlog({ ev: 'easier', unit: unit.id }); }
        if (me.rightRow >= 4 && !me.hard) { me.hard = true; me.easy = false; vlog({ ev: 'harder', unit: unit.id }); }
      }
      note(results[i]);
      if (unit.adaptive && tooHard.length >= unit.adaptive.stopAfter) break;
    }
    if (isTeach || isPick) results[i] = results[i] || null;
    i++;
    spot = i;
    await waitFor(sleep(300));
    if (me.stopped) return null;
  }
  backBtn.disabled = true;
  skipBtn.hidden = true;
  pauseBtn.hidden = true;
  me.page = null;
  me.leave = null;
  const all = soFar();
  const mistakes = Math.max(0, all.log.reduce((n, e) => n + (e.review ? 0 : e.tries), 0) - freeKept); // the warm-up costs no star
  progress(1);

  // ----- celebration -----
  // A finished game has 2 stars or 3, never 1: one star frustrated her (the parent, 31 Dec). low: many mistakes (path.js, tooHard).
  const stars = unit.adaptive || mistakes === 0 ? 3 : 2;
  const low = !unit.adaptive && mistakes > 3;
  vlog({ ev: 'unit-done', unit: unit.id, stars, mistakes, hiShare: hiShare(), hiPress: me.hiPress });
  // Saved now, not after Map / Next: closing the lesson on this screen must not lose the stars.
  const restLine = ctx.onDone?.({ stars, low, ...all }); // the same game again today: Mithu says it is enough
  const over = document.createElement('div');
  over.className = 'overlay done';
  over.innerHTML = `<div class="done-card">
      <div class="done-buddy">${mascot('cheer')}</div>
      <h2>${unit.adaptive ? 'Super detective!' : unit.lang === 'hi' ? 'शाबाश!' : 'Adventure complete!'}</h2>
      <div class="stars">${[1, 2, 3].map((n) => `<span class="${n <= stars ? 'lit' : ''}" style="animation-delay:${n * 0.35}s">${ic('star')}</span>`).join('')}</div>
      <div class="done-actions"></div>
    </div>`;
  root.appendChild(over);
  sfx.win();
  confetti(root);
  over.querySelectorAll('.stars span.lit').forEach((st, k) => setTimeout(() => st.isConnected && burstAt(st), 450 + k * 350));
  talk((SAYS[unit.lang] || SAYS.en).stars(stars)).then(() => { if (restLine && over.isConnected && !me.stopped) talk(restLine); });
  const choice = await waitFor(new Promise((resolve) => {
    const box = over.querySelector('.done-actions');
    // ctx.endButtons: on her path the next game of the stop, or back to the path.
    const opts = ctx.endButtons?.() || [[`${ic('map')} Map`, 'map', 'btn-soft'], ...(ctx.hasNext ? [[`Next ${ic('play')}`, 'next']] : [])];
    for (const [t, v, c] of opts) {
      const b = document.createElement('button');
      b.className = `btn ${c || 'btn-go'}`;
      b.innerHTML = t;
      b.onclick = () => resolve(v);
      box.appendChild(b);
    }
  }));
  if (choice === 'stop' || me.stopped) return null;
  if (run === me) run = null;
  me.ro.disconnect();
  return { choice };
}
