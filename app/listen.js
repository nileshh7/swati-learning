// Listening to Swati speak.
// The phone records a short clip while she talks (it stops by itself when she stops) and sends it once
// to our server (speech_check.py). There Gemini writes down what it hears, without being told what she
// should say, and the clip is forgotten: nothing is kept. Then the words are compared here, loosely
// (sounds-alike): readCheck (did she read these words), hasAny (does her answer have a key word).
// (The browser's own speech recognition was tried first: in Indian English it wrote "lamb" as Hindi words.)

export const canListen = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

// Listens once. onLevel(0..1) follows her voice, onStage('check') says the clip is being checked.
// `stopper.stop()` ends it early (she taps the microphone again). `long` gives her more time (a story).
// Resolves { texts: [what she said, another way of hearing it], spoke, audio (the clip, for confirm) }. Rejects Error('mic') when the microphone is not allowed,
// Error('offline') when nobody can listen right now.
export function listen({ onLevel = () => {}, onStage = () => {}, stopper = {}, long = false } = {}) {
  if (window.__listenFake) return window.__listenFake({ onLevel, onStage, stopper, long });
  return record({ onLevel, onStage, stopper, long });
}

async function record({ onLevel, onStage, stopper, long }) {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch {
    throw new Error('mic');
  }
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
  const rec = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 32000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const an = ctx.createAnalyser();
  an.fftSize = 1024;
  ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Float32Array(an.fftSize);
  const { blob, spoke } = await new Promise((resolve) => {
    let heardVoice = false;
    let quietSince = performance.now();
    const t0 = performance.now();
    const maxMs = long ? 30000 : 10000;
    const finish = () => { clearInterval(timer); if (rec.state !== 'inactive') rec.stop(); };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
      resolve({ blob: new Blob(chunks, { type: rec.mimeType || type }), spoke: heardVoice });
    };
    stopper.stop = finish;
    // Stops by itself a moment after she stops talking (longer pauses are fine in a story).
    const timer = setInterval(() => {
      an.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      const level = Math.sqrt(sum / buf.length);
      onLevel(Math.min(1, level * 8));
      const now = performance.now();
      if (level > 0.02) { heardVoice = true; quietSince = now; }
      if ((heardVoice && now - quietSince > (long ? 2200 : 1100)) || (!heardVoice && now - t0 > 7000) || now - t0 > maxMs) finish();
    }, 60);
    rec.start();
  });
  if (!spoke) return { texts: [], spoke: false };
  onStage('check');
  const audio = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.readAsDataURL(blob); });
  let r;
  try {
    r = await fetch('/api/listen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ audio }) });
  } catch {
    throw new Error('offline');
  }
  if (!r.ok) throw new Error('offline');
  const d = await r.json();
  return { texts: [d.heard, d.also].filter(Boolean), spoke: !d.silence, audio };
}

// A second look at the same clip when the words did not match: is it closer to what she should say
// (`target`) or to what was heard? True when it is the target. Any trouble counts as no.
export async function confirm(audio, target, heard) {
  if (!audio || !target || !heard) return false;
  try {
    const r = await fetch('/api/listen', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ audio, choices: [target, heard] }) });
    return r.ok && (await r.json()).target === true;
  } catch {
    return false;
  }
}

// ---------- comparing words ----------
const norm = (s) => String(s).toLowerCase().replace(/[’']/g, "'").replace(/[^a-z' ]+/g, ' ').replace(/\s+/g, ' ').trim();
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
// Short words must sound the same (dog is not bog, dig is not dog); a long word may be one letter off
// (a child's "poisnous").
const sameWord = (want, got) => want === got || SAME[want]?.includes(got) || sound(want) === sound(got)
  || (want.length >= 6 && (lev(want, got) <= 1 || lev(sound(want), sound(got)) <= 1));

// Did she read `text`? Uses whichever guess of the listener fits best.
// Returns { words: [{ word, ok }], ok, heard }.
export function readCheck(text, texts) {
  const shown = String(text).split(/\s+/).filter(Boolean);
  const want = shown.map(norm);
  let best = { marks: want.map(() => false), score: -1, heard: texts[0] || '' };
  for (const t of texts) {
    const got = norm(t).split(' ').filter(Boolean);
    const marks = want.map((w) => !w || got.some((g) => sameWord(w, g)));
    const score = marks.filter(Boolean).length;
    if (score > best.score) best = { marks, score, heard: t };
  }
  return { words: shown.map((word, i) => ({ word, ok: best.marks[i] })), ok: best.marks.every(Boolean), heard: best.heard };
}

// Does her answer contain one of the key words (or key phrases)?
export function hasAny(keys, texts) {
  const said = texts.map((t) => ` ${norm(t)} `);
  const key = keys.map(norm).find((k) => said.some((s) => s.includes(` ${k} `) || (k.length >= 6 && s.split(' ').some((w) => lev(w, k) <= 1))));
  return { ok: !!key, heard: texts[0] || '' };
}
