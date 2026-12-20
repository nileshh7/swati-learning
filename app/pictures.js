// Drawn pictures (app/pictures/*.svg, made by art/make_pictures.py) in place of emojis.
// Lessons still write emojis; pic() turns one into its picture, or leaves it as it is when there is none.
const PICS = { "🧮": "abacus", "✈": "aeroplane", "🐜": "ant", "👟": "shoe", "🚗": "car", "🍼": "baby-bottle", "🎈": "balloon", "🍌": "banana", "🏀": "football", "🦇": "bat", "🛁": "bathtub", "🐻": "bear", "🛏": "bed", "🔔": "bell", "🐦": "bird", "🎂": "cake", "☀": "sun", "🌼": "hibiscus", "📘": "book", "📚": "books", "🥣": "bowl", "👦": "boy", "🍞": "bread", "🧱": "brick", "🧹": "broom", "🐛": "caterpillar", "🏗": "crane", "🚌": "bus", "🦋": "butterfly", "🍬": "candy", "🥫": "tin", "🐈": "cat", "🐱": "cat", "🪑": "chair", "🌰": "peanut", "🐔": "hen", "🥢": "sticks", "📕": "book", "☁": "cloud", "🏪": "shop", "🍳": "pan", "🦀": "crab", "🏏": "cricket-bat", "🐊": "crocodile", "👑": "crown", "🥤": "juice", "💨": "runner", "🌳": "tree", "🦌": "deer", "🐕": "dog", "🐶": "dog", "🐬": "dolphin", "🚪": "door", "🍩": "donut", "🥁": "drum", "🦆": "duck", "🐘": "elephant", "🏰": "castle", "🌲": "pine", "👀": "eyes", "😋": "yummy", "🪶": "feather", "🦶": "foot", "🍽": "plate", "🦊": "fox", "🐸": "frog", "🎲": "dice", "🦒": "giraffe", "👧": "girl", "🥛": "milk", "🥅": "goal", "🎓": "grad-cap", "🌿": "sprout", "🌺": "hibiscus", "🐝": "bee", "🐴": "horse", "☕": "tea", "🏠": "house", "🧩": "puzzle", "🪁": "kite", "🪜": "ladder", "🐞": "ladybird", "🔍": "magnifier", "🦁": "lion", "🖊": "pen", "👨": "man", "👨‍👩‍👧": "family", "🥭": "mango", "🚐": "van", "🐒": "monkey", "🐭": "mouse", "🪆": "doll", "👃": "nose", "📖": "book", "🥵": "hot", "📦": "gift", "🐼": "panda", "✏": "pencil", "🐖": "pig", "📌": "pin", "🐇": "rabbit", "🐰": "rabbit", "🌈": "rainbow", "✋": "hand", "🐀": "rat", "🍎": "apple", "🔎": "magnifier", "🤖": "face-robot", "🏃": "runner", "⛵": "sailboat", "⚖": "scales", "🎒": "schoolbag", "🌱": "sprout", "😴": "sleeping", "🕵": "detective", "🏔": "mountain", "⚽": "football", "🍦": "icecream", "🕸": "web", "🐚": "shell", "🚂": "train", "📏": "ruler", "🌻": "sunflower", "🦸": "superhero", "🎋": "tree", "🫖": "teapot", "🧸": "teddy", "🧰": "toolbox", "🪥": "toothbrush", "🎩": "top-hat", "🦄": "face-unicorn", "🗑": "dustbin", "🍉": "watermelon", "👋": "waving", "🛞": "wheel", "👩": "woman", "🪵": "log", "🎁": "gift", "🔧": "spanner" };
// Sheet 16.
const LATER = { '🐟': 'fish', '🔪': 'knife', '🛝': 'slide', '🗺': 'map', '🟥': 'crayon', '🗣': 'talking', '📝': 'notebook', '🔘': 'button', '🎯': 'target' };
Object.assign(PICS, LATER);
// Player avatars use the head-only drawings.
const FACES = {"🧑‍💼": "man", "🐬": "dolphin", "🐶": "face-dog", "🐱": "face-cat", "🦋": "butterfly", "🐼": "face-panda", "🐸": "face-frog", "🤖": "face-robot", "🦁": "face-lion", "🐰": "face-rabbit", "🦄": "face-unicorn", "🙂": "face-robot"};
const clean = (e) => String(e ?? '').replace(/\uFE0F/g, '');
const img = (name, cls) => `<img class="${cls}" src="pictures/${name}.svg" alt="" draggable="false">`;
// '#name' asks for a picture by its file name (pictures without an emoji, like '#bat-up').
export const picName = (e) => (String(e ?? '').startsWith('#') ? String(e).slice(1) : PICS[clean(e)]);
export const pic = (e, cls = 'pic') => (picName(e) ? img(picName(e), cls) : e ?? '');
export const face = (e, cls = 'pic') => {
  const name = FACES[clean(e)] || picName(e);
  return name ? img(name, cls) : e ?? '';
};
