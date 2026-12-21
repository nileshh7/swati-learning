// Drawn pictures (app/pictures/*.svg, made by art/make_pictures.py) in place of emojis.
// Lessons still write emojis; pic() turns one into its picture, or leaves it as it is when there is none.
const PICS = { "🧮": "abacus", "✈": "aeroplane", "🐜": "ant", "👟": "shoe", "🚗": "car", "🍼": "baby-bottle", "🎈": "balloon", "🍌": "banana", "🏀": "football", "🦇": "bat", "🛁": "bathtub", "🐻": "bear", "🛏": "bed", "🔔": "bell", "🐦": "bird", "🎂": "cake", "☀": "sun", "🌼": "hibiscus", "📘": "book", "📚": "books", "🥣": "bowl", "👦": "boy", "🍞": "bread", "🧱": "brick", "🧹": "broom", "🐛": "ladybird", "🏗": "crane", "🚌": "bus", "🦋": "butterfly", "🍬": "candy", "🥫": "tin", "🐈": "cat", "🐱": "cat", "🪑": "chair", "🌰": "peanut", "🐔": "hen", "🥢": "sticks", "📕": "book", "☁": "cloud", "🏪": "shop", "🍳": "pan", "🦀": "crab", "🏏": "cricket-bat", "🐊": "crocodile", "👑": "crown", "🥤": "juice", "💨": "runner", "🌳": "tree", "🦌": "deer", "🐕": "dog", "🐶": "dog", "🐬": "dolphin", "🚪": "door", "🍩": "donut", "🥁": "drum", "🦆": "duck", "🐘": "elephant", "🏰": "castle", "🌲": "pine", "👀": "eyes", "😋": "yummy", "🪶": "feather", "🦶": "foot", "🍽": "plate", "🦊": "fox", "🐸": "frog", "🎲": "dice", "🦒": "giraffe", "👧": "girl", "🥛": "milk", "🥅": "goal", "🎓": "grad-cap", "🌿": "sprout", "🌺": "hibiscus", "🐝": "bee", "🐴": "horse", "☕": "tea", "🏠": "house", "🧩": "puzzle", "🪁": "kite", "🪜": "ladder", "🐞": "ladybird", "🔍": "magnifier", "🦁": "lion", "🖊": "pen", "👨": "man", "👨‍👩‍👧": "family", "🥭": "mango", "🚐": "van", "🐒": "monkey", "🐭": "mouse", "🪆": "doll", "👃": "nose", "📖": "book", "🥵": "hot", "📦": "gift", "🐼": "panda", "✏": "pencil", "🐖": "pig", "📌": "pin", "🐇": "rabbit", "🐰": "rabbit", "🌈": "rainbow", "✋": "hand", "🐀": "rat", "🍎": "apple", "🔎": "magnifier", "🤖": "face-robot", "🏃": "runner", "⛵": "sailboat", "⚖": "scales", "🎒": "schoolbag", "🌱": "sprout", "😴": "sleeping", "🕵": "detective", "🏔": "mountain", "⚽": "football", "🍦": "icecream", "🕸": "web", "🐚": "shell", "🚂": "train", "📏": "ruler", "🌻": "sunflower", "🦸": "superhero", "🎋": "tree", "🫖": "teapot", "🧸": "teddy", "🧰": "toolbox", "🪥": "toothbrush", "🎩": "top-hat", "🦄": "face-unicorn", "🗑": "dustbin", "🍉": "watermelon", "👋": "waving", "🛞": "wheel", "👩": "woman", "🪵": "log", "🎁": "gift", "🔧": "spanner" };
// Sheet 16.
const LATER = { '🐟': 'fish', '🔪': 'knife', '🛝': 'slide', '🗺': 'map', '🟥': 'crayon', '🗣': 'talking', '📝': 'notebook', '🔘': 'button', '🎯': 'target' };
// Sheet 20: pictures that match their word better.
Object.assign(PICS, LATER, { "⭐": "star", "📦": "box", "🥅": "net", "6⃣": "six-apples" });
// Player avatars use the head-only drawings.
const FACES = {"🧑‍💼": "man", "🐬": "dolphin", "🐶": "face-dog", "🐱": "face-cat", "🦋": "butterfly", "🐼": "face-panda", "🐸": "face-frog", "🤖": "face-robot", "🦁": "face-lion", "🐰": "face-rabbit", "🦄": "face-unicorn", "🙂": "face-robot"};
const clean = (e) => String(e ?? '').replace(/\uFE0F/g, '');
const img = (name, cls) => `<img class="${cls}" src="pictures/${name}.svg" alt="" draggable="false">`;
// '#name' asks for a picture by its file name (pictures without an emoji, like '#bat-up').
export const picName = (e) => (String(e ?? '').startsWith('#') ? String(e).slice(1) : PICS[clean(e)]);
// A number key emoji (6️⃣) becomes a plain big number.
const KEYCAP = /^([0-9])\uFE0F?\u20E3$/u;
export const pic = (e, cls = 'pic') => {
  if (picName(e)) return img(picName(e), cls);
  const key = KEYCAP.exec(String(e ?? ''));
  return key ? `<span class="digit">${key[1]}</span>` : e ?? '';
};
// Any avatar without a drawing still gets one: a person for people emojis, otherwise the robot.
export const face = (e, cls = 'pic') => {
  const name = FACES[clean(e)] || picName(e) || (/^[\u{1F466}-\u{1F469}\u{1F9D1}\u{1F474}\u{1F475}]/u.test(String(e ?? '')) ? 'man' : 'face-robot');
  return img(name, cls);
};

// Turn every emoji inside a piece of text (a card, a label) into its drawing.
const EMOJI = /\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*\uFE0F?|[0-9]\uFE0F?\u20E3/gu;
// A picture name like #elephant inside a text (a match card: "#elephant big") becomes the picture too.
const NAMED = /(?<![\w&#/])#([a-z][a-z-]*[a-z])(?![\w-])/g;
export const picsIn = (text, cls = 'pic') => String(text ?? '')
  .replace(EMOJI, (m) => (picName(m) ? pic(m, cls) : m))
  .replace(NAMED, (m) => pic(m, cls));

// Mithu the parrot, the game's buddy, in different poses.
export const MASCOT = {
  idle: 'mithu', talk: 'mithu-talk', cheer: 'mithu-jump', oops: 'mithu-oops', think: 'mithu-think',
  point: 'mithu-point', clap: 'mithu-clap', wave: 'mithu-wave', thumbs: 'mithu-thumbs',
};
export const mascot = (pose = 'idle', cls = 'pic mascot') => img(MASCOT[pose] || MASCOT.idle, cls);
