// Listening to Swati speak.
// She holds the microphone button while she talks (or taps once to start and once to stop). The phone
// records only then, and sends the clip once to our server (speech_check.py), where Gemini writes down
// what it hears, without being told what she should say. The server keeps the clip for 7 days so the
// listening can be reviewed (the parent can play it in the report), then deletes it.
// Then the words are compared here, loosely (sounds-alike): readCheck (did she read these words),
// hasAny (does her answer have a key word).
// (The browser's own speech recognition was tried first: in Indian English it wrote "lamb" as Hindi words.)

export const canListen = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

// The microphone is opened when a speaking question appears, so her first sound is not cut off when
// she presses, and closed when the question ends. Rejects Error('mic') when it is not allowed; its
// .why says why for the diary: not-secure (a plain http address, where the browser has no microphone
// at all), NotAllowedError (said no, or closed the question), NotFoundError, NotReadableError (busy)...
let mic = null;
export async function openMic() {
  if (mic) return mic;
  let stream;
  try {
    // No echo cancelling: Mithu is always quiet while she records (pressing stops him), and on Android
    // it puts the phone in "phone call" sound mode, which held up Mithu's next line by 2-2.5 s (24 Dec).
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
  } catch (e) {
    const err = new Error('mic');
    err.why = window.isSecureContext ? (e?.name || 'unknown') : 'not-secure';
    throw err;
  }
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const an = ctx.createAnalyser();
  an.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(an);
  if (mic) { stream.getTracks().forEach((t) => t.stop()); ctx.close(); return mic; } // opened twice at once
  mic = { stream, ctx, an, buf: new Float32Array(an.fftSize) };
  return mic;
}
export function closeMic() {
  if (!mic) return;
  mic.stream.getTracks().forEach((t) => t.stop());
  mic.ctx.close().catch(() => {});
  mic = null;
}

// Records until stop() (or maxMs). onLevel(0..1) follows her voice.
// stop() resolves { blob, spoke } (spoke: some voice was heard at all).
export function startRecording({ onLevel = () => {}, maxMs = 15000 } = {}) {
  const { stream, an, buf } = mic;
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 32000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  let spoke = false;
  const t0 = performance.now();
  const done = new Promise((resolve) => {
    rec.onstop = () => { clearInterval(timer); onLevel(0); resolve({ blob: new Blob(chunks, { type: rec.mimeType || type }), spoke }); };
  });
  const stop = () => { if (rec.state !== 'inactive') rec.stop(); return done; };
  const timer = setInterval(() => {
    an.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += v * v;
    const level = Math.sqrt(sum / buf.length);
    onLevel(Math.min(1, level * 8));
    if (level > 0.02) spoke = true;
    if (performance.now() - t0 > maxMs) stop();
  }, 60);
  rec.start();
  return { stop };
}

// What she said in the clip. `ask` (what she was asked) is kept with the clip for the review.
// Resolves { texts: [ways of hearing it], spoke, clip (its id) }; rejects Error('offline') with .why:
// 'network' (no answer at all) or 'http <status>' (the server or Nginx refused it; 24 Dec: http 500).
export async function check(blob, ask = {}) {
  const audio = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.readAsDataURL(blob); });
  let r;
  try {
    r = await fetch('/api/listen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ audio, ask }) });
  } catch {
    throw Object.assign(new Error('offline'), { why: 'network' });
  }
  if (!r.ok) throw Object.assign(new Error('offline'), { why: `http ${r.status}` });
  const d = await r.json();
  return { texts: d.texts || [], spoke: !d.silence, clip: d.clip };
}

// What the game decided about a clip (right or not), kept with it for the review.
export function tellVerdict(clip, verdict) {
  if (!clip) return;
  fetch('/api/listen/verdict', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clip, ...verdict }) }).catch(() => {});
}

// ---------- comparing words ----------
// Hindi letters are kept (a Hindi-bridge answer like महल); the danda (।) is not.
const norm = (s) => String(s).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z'\u0900-\u0963\u0966-\u097F ]+/g, ' ').replace(/\s+/g, ' ').trim();
// Words a listener often writes another way for the same sound.
const SAME = {
  comb: ['come', 'combe', 'coom'], knight: ['night'], write: ['right', 'rite'], lamb: ['lam'], knot: ['not'],
  colorful: ['colourful'], colourful: ['colorful'], grey: ['gray'], two: ['to', 'too'], one: ['won'], four: ['for'],
};
function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); // swapped letters
    }
  }
  return d[a.length][b.length];
}
// How a word sounds, roughly, from its spelling: quiet letters and spellings of the same sound are
// taken out, so "lam" = lamb, "nife" = knife, "rite" = write, "come" = comb, "fone" = phone.
function sound(w) {
  return w.replace(/'/g, '')
    .replace(/^kn/, 'n').replace(/^wr/, 'r').replace(/^gn/, 'n').replace(/^wh/, 'w').replace(/^ps/, 's')
    .replace(/mb$/, 'm').replace(/mn$/, 'm').replace(/gh/g, '').replace(/ph/g, 'f').replace(/ck/g, 'k')
    .replace(/c(?=[eiy])/g, 's').replace(/c/g, 'k').replace(/q/g, 'k').replace(/x/g, 'ks')
    .replace(/(.)\1/g, '$1').replace(/(?<=[^aeiou])e$/, '');
}
// The word's first sound and its later consonants, a voiced one counted like its quiet partner
// (d like t, b like p: an ending d and t are often heard the other way): "cold" klt, "cord" krt,
// "sad" st, "knife" nf, "night" nt. The first sound is kept as it is, so b is never d.
const PAIR = { b: 'p', d: 't', g: 'k', v: 'f', z: 's' };
const bones = (w) => { const s = sound(w); return s[0] + s.slice(1).replace(/[aeiouy]/g, '').replace(/[bdgvz]/g, (c) => PAIR[c]); };
// Close enough for a child's speech: the same first sound and at most one other consonant different,
// so cord = cold and calm = comb; but bird is not cold and bog is not dog. A long word may also be one
// letter off (a child's "poisnous"). `reading` (she reads a word we showed her) also lets very short
// words pass with one sound different (night = knife); in an answer of her own that would be too loose.
const sameWord = (want, got, reading = false) => want === got || SAME[want]?.includes(got) || sound(want) === sound(got)
  || (want.length >= 6 && lev(want, got) <= 1) || (sound(want).length >= 5 && lev(sound(want), sound(got)) <= 1)
  || (!!got && bones(want) === bones(got))
  || (!!got && bones(want)[0] === bones(got)[0] && lev(bones(want), bones(got)) <= 1 && (reading || bones(want).length >= 3)
    && got.length >= 0.6 * want.length); // a much shorter word is another word: "said" is not spaghetti

// The word a page is about (a page with only a sentence, step.keys): box is not bus, big or bed there. The same consonants
// (bed = bad, books = box), or one letter off in a long word; never another word of that page (step.others: ball is not bell).
const keyWord = (want, got, others) => want === got || (!others.includes(got) && (SAME[want]?.includes(got) || sound(want) === sound(got)
  || bones(want) === bones(got) || (want.length >= 5 && lev(want, got) <= 1)));

// A listener sometimes writes a child's English in another script (Korean, Hindi): that can never be
// her answer, so only writing in Latin letters is compared or shown.
const OTHER_SCRIPT = /(?=\p{L})\P{Script=Latin}/u;
export const latin = (texts) => texts.filter((t) => t && !OTHER_SCRIPT.test(t));

// Little words are said fast and the listeners drop them ("Torainbow is colourful").
const LITTLE = new Set(['the', 'a', 'an', 'is', 'to', 'of', 'it', 'and', 'in', 'on']);
// A Hindi word, roughly as it sounds: long and short i and u, the dots (ं ँ ः), the nukta and half letters do not count.
const hindiSound = (w) => w.normalize('NFD').replace(/[\u093C\u0901-\u0903\u094D]/g, '').replace(/ी/g, 'ि').replace(/ू/g, 'ु').replace(/ै/g, 'े').replace(/ौ/g, 'ो');
const sameHindi = (want, got) => { const a = hindiSound(want), b = hindiSound(got); return a === b || (a.length >= 4 && lev(a, b) <= 1); };
// Did she read `text`? Uses whichever guess of the listener fits best. One little word not heard is fine
// when every other word was. hindi: a Hindi sentence. keys, others: see keyWord. slack: this many other words may be misheard. small: any of the little words may be missing ("cat sleep": she says it, she does not read it).
// Returns { words: [{ word, ok }], ok, heard }.
export function readCheck(text, texts, hindi = false, { keys = [], others = [], slack = 0, small = false } = {}) {
  const shown = String(text).split(/\s+/).filter(Boolean);
  const want = shown.map(norm);
  texts = hindi ? texts.filter(Boolean) : latin(texts);
  let best = { marks: want.map(() => false), score: -1, heard: texts[0] || '' };
  for (const t of texts) {
    const got = norm(t).split(' ').filter(Boolean);
    const marks = want.map((w) => !w || got.some((g) => (hindi ? sameHindi(w, g) : keys.includes(w) ? keyWord(w, g, others) : sameWord(w, g, true))));
    const score = marks.filter(Boolean).length;
    if (score > best.score) best = { marks, score, heard: t };
  }
  const missed = want.filter((w, i) => !best.marks[i]);
  const ok = !missed.length || (missed.length === 1 && LITTLE.has(missed[0]) && want.length >= 3) || (missed.length <= slack && !missed.some((w) => keys.includes(w)))
    || (small && missed.every((w) => LITTLE.has(w)));
  return { words: shown.map((word, i) => ({ word, ok: ok || best.marks[i] })), ok, heard: best.heard };
}

// Does her answer contain one of the key words (or key phrases)?
// `heard` is the way of hearing it that has the key word (else the first), as the report shows it;
// `key` is the key word found. `hindi`: the question may be answered in Hindi, so Hindi writing counts.
export function hasAny(keys, texts, hindi = false) {
  texts = hindi ? texts.filter(Boolean) : latin(texts);
  const fits = (t, k) => { const s = ` ${norm(t)} `; return s.includes(` ${k} `) || (!k.includes(' ') && s.split(' ').some((w) => sameWord(k, w))); };
  for (const k of keys.map(norm)) {
    const t = texts.find((x) => fits(x, k));
    if (t) return { ok: true, heard: t, key: k };
  }
  return { ok: false, heard: texts[0] || '' };
}
