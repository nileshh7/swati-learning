// Step Up Math 1 — Chapter 1: Pre-number Concepts
// Stage is 100 x 100 (x = % of width, y = % of height, 4:3). Emoji size `s` = % of stage height.

const E = (id, e, x, y, s, more = {}) => ({ id, e, x, y, s, ...more });
const S = (id, shape, x, y, w, h, more = {}) => ({ id, shape, x, y, w, h, ...more });
const L = (text, x, y, c = '#ff6b6b') => ({ text, x, y, c });
const GREEN = '#2fb86b';
const PURPLE = '#7c5cff';
const ORANGE = '#ff8a3d';

// ---------- reusable scenes ----------
const box = S('box', 'box', 50, 62, 34, 36);
const table = S('table', 'table', 50, 62, 50, 36);
const shelf = S('shelf', 'shelf', 50, 50, 34, 76);
const iceCream = [
  S('cone', 'cone', 50, 82, 14, 26, { z: 7 }),
  S('cream', 'scoop', 50, 64, 16, 21, { color: '#f6ecd4', z: 3 }),
  S('choco', 'scoop', 50, 50, 16, 21, { color: '#9b6a43', z: 4 }),
  S('pink', 'scoop', 50, 36, 16, 21, { color: '#ff9fb6', z: 5 }),
  S('mint', 'scoop', 50, 22, 16, 21, { color: '#9fe3a8', z: 6 }),
];
const houseTrees = [
  E('house', '🏠', 20, 60, 30, { p: 1 }),
  E('near', '🌳', 42, 60, 24),
  E('far', '🌳', 86, 62, 11),
];
const scale = (tilt = 0) => S('scale', 'scale', 50, 58, 56, 48, { tilt });
const tower = (id, x, n) => S(id, 'tower', x, 82 - n * 4.5, 12, n * 9, { n });
const onGround = (s, ground = 82) => ground - s * 0.6;
// Pencils and ribbons all start at x = 12 so lengths are easy to compare.
const pencil = (id, w, y) => S(id, 'pencil', 12 + w / 2, y, w, 9);
const ribbon = (id, w, y, color) => S(id, 'ribbon', 12 + w / 2, y, w, 7, { color });
const book = (id, x, w, color) => S(id, 'book', x, 60, w, 44, { color });

export default {
  id: 'math-1',
  title: 'Pre-number Concepts',
  units: [
    // 1 ─────────────────────────────────────────────
    {
      id: 'inside-outside', icon: '📦', title: 'Inside & Outside',
      steps: [
        {
          type: 'teach', bg: 'room',
          scene: [box, E('ball', '⚽', 15, 72, 16)],
          beats: [
            { say: 'Look! This is a box.', pulse: 'box' },
            { say: 'The ball rolls in. Now the ball is INSIDE the box!', set: { ball: { x: 50, y: 60 } }, label: L('INSIDE', 50, 22, GREEN) },
            { say: 'Boing! The ball jumps out. Now the ball is OUTSIDE the box!', clear: 1, set: { ball: { x: 84, y: 72 } }, label: L('OUTSIDE', 84, 50) },
          ],
        },
        {
          type: 'drag', bg: 'room', say: 'Your turn! Drag the teddy INSIDE the box.',
          scene: [box, E('teddy', '🧸', 14, 70, 16)], item: 'teddy',
          zone: { x1: 33, y1: 38, x2: 67, y2: 82 }, snap: { x: 50, y: 60 },
          hint: 'Put the teddy in the box!',
        },
        {
          type: 'drag', bg: 'room', say: 'Now drag the apple OUTSIDE the box.',
          scene: [box, E('apple', '🍎', 50, 56, 16)], item: 'apple',
          zone: { x1: 30, y1: 38, x2: 70, y2: 84, out: true }, snap: { y: 74 },
        },
        {
          type: 'tap', bg: 'room', say: 'Tap ALL the animals that are OUTSIDE the box.',
          scene: [box, E('cat1', '🐱', 42, 59, 13), E('cat2', '🐱', 57, 59, 13), E('dog', '🐶', 84, 72, 15), E('duck', '🦆', 14, 73, 14)],
          answer: ['dog', 'duck'], all: true, hint: 'Look outside the box!',
        },
        {
          type: 'tap', bg: 'room', say: 'Now tap an animal that is INSIDE the box.',
          scene: [box, E('cat1', '🐱', 42, 59, 13), E('cat2', '🐱', 57, 59, 13), E('dog', '🐶', 84, 72, 15), E('duck', '🦆', 14, 73, 14)],
          answer: ['cat1', 'cat2'], hint: 'Look in the box!',
        },
        { type: 'mission', emoji: '📦', say: 'Mission time! At home, put a ball INSIDE a box, and keep a pencil OUTSIDE the box. Show Mumma or Papa!' },
      ],
    },

    // 2 ─────────────────────────────────────────────
    {
      id: 'on-under', icon: '🪑', title: 'On & Under',
      steps: [
        {
          type: 'teach', bg: 'room',
          scene: [table, E('cat', '🐈', 86, 72, 15)],
          beats: [
            { say: 'This is a table.', pulse: 'table' },
            { say: 'Jump! The cat is ON the table.', set: { cat: { x: 50, y: 36 } }, label: L('ON', 50, 14, GREEN) },
            { say: 'Now the cat hides UNDER the table.', clear: 1, set: { cat: { x: 50, y: 71 } }, label: L('UNDER', 84, 56, PURPLE) },
          ],
        },
        {
          type: 'drag', bg: 'room', say: 'Drag the cake ON the table.',
          scene: [table, E('cake', '🎂', 12, 73, 14)], item: 'cake',
          zone: { x1: 25, y1: 16, x2: 75, y2: 47 }, snap: { y: 36 },
        },
        {
          type: 'drag', bg: 'room', say: 'Drag the ball UNDER the table.',
          scene: [table, E('ball', '🏀', 88, 73, 13)], item: 'ball',
          zone: { x1: 28, y1: 49, x2: 72, y2: 86 }, snap: { y: 72 },
        },
        {
          type: 'tap', bg: 'room', say: 'Tap ALL the things UNDER the table.',
          scene: [table, E('books', '📚', 36, 36, 13), E('teddy', '🧸', 62, 36, 13), E('shoe', '👟', 40, 73, 12), E('ball', '⚽', 61, 73, 12)],
          answer: ['shoe', 'ball'], all: true, hint: 'Look under the table, near the floor!',
        },
        {
          type: 'tap', bg: 'room', say: 'Tap something that is ON the table.',
          scene: [table, E('books', '📚', 36, 36, 13), E('teddy', '🧸', 62, 36, 13), E('shoe', '👟', 40, 73, 12), E('ball', '⚽', 61, 73, 12)],
          answer: ['books', 'teddy'],
        },
        { type: 'mission', emoji: '🪑', say: 'Mission! Put a box ON your table, and a ball UNDER the table.' },
      ],
    },

    // 3 ─────────────────────────────────────────────
    {
      id: 'above-below', icon: '☁️', title: 'Above & Below',
      steps: [
        {
          type: 'teach', bg: 'sky',
          scene: [E('cloud', '☁️', 50, 48, 26, { p: 1 }), E('plane', '✈️', 10, 20, 14)],
          beats: [
            { say: 'Look at this fluffy cloud.', pulse: 'cloud' },
            { say: 'Zoom! The aeroplane is ABOVE the cloud.', set: { plane: { x: 50, y: 15 } }, label: L('ABOVE', 82, 15, GREEN) },
            { say: 'Now the aeroplane flies BELOW the cloud.', clear: 1, set: { plane: { x: 50, y: 82 } }, label: L('BELOW', 82, 82, PURPLE) },
          ],
        },
        {
          type: 'drag', bg: 'park', say: 'Drag the bird ABOVE the tree.',
          scene: [E('tree', '🌳', 50, 56, 40, { p: 1 }), E('bird', '🐦', 12, 84, 12)], item: 'bird',
          zone: { x1: 18, y1: 0, x2: 82, y2: 32 },
        },
        {
          type: 'drag', bg: 'sea', say: 'Oh no, the fish jumped out! Drag the fish BELOW the boat, into the water.',
          scene: [E('boat', '⛵', 50, 34, 22, { p: 1 }), E('fish', '🐟', 14, 20, 12)], item: 'fish',
          zone: { x1: 22, y1: 55, x2: 78, y2: 100 },
        },
        {
          type: 'tap', bg: 'sky', say: 'Tap what is ABOVE the cloud.',
          scene: [E('cloud', '☁️', 50, 50, 24, { p: 1 }), E('plane', '✈️', 28, 16, 13), E('kite', '🪁', 72, 84, 13), E('fly', '🦋', 24, 84, 11)],
          answer: 'plane',
        },
        {
          type: 'tap', bg: 'sky', say: 'Tap ALL the things BELOW the cloud.',
          scene: [E('cloud', '☁️', 50, 50, 24, { p: 1 }), E('plane', '✈️', 28, 16, 13), E('kite', '🪁', 72, 84, 13), E('fly', '🦋', 24, 84, 11)],
          answer: ['kite', 'fly'], all: true,
        },
        { type: 'mission', emoji: '⚽', say: 'Mission! Hold a ball ABOVE your head. Now hold it BELOW the table.' },
      ],
    },

    // 4 ─────────────────────────────────────────────
    {
      id: 'near-far', icon: '🏠', title: 'Near & Far',
      steps: [
        {
          type: 'teach', bg: 'park',
          scene: [E('house', '🏠', 20, 60, 30, { p: 1 }), E('dog', '🐕', 40, 74, 14)],
          beats: [
            { say: "This is the dog's house.", pulse: 'house' },
            { say: 'The dog is NEAR the house. Very close!', pulse: 'dog', label: L('NEAR', 40, 54, GREEN) },
            { say: 'Now the dog runs far away. The dog is FAR from the house!', clear: 1, set: { dog: { x: 88, y: 72, s: 8 } }, label: L('FAR', 88, 58, ORANGE) },
          ],
        },
        { type: 'tap', bg: 'park', say: 'Tap the tree NEAR the house.', scene: houseTrees, answer: 'near' },
        { type: 'tap', bg: 'park', say: 'Now tap the tree FAR from the house.', scene: houseTrees, answer: 'far' },
        {
          type: 'drag', bg: 'park', say: 'The kitten is lost! Drag the kitten NEAR its mother.',
          scene: [E('mom', '🐈', 22, 72, 18, { p: 1 }), E('kit', '🐱', 86, 74, 11)], item: 'kit',
          zone: { x1: 28, y1: 55, x2: 50, y2: 92 }, hint: 'Bring the kitten close to its mother!',
        },
        { type: 'mission', emoji: '📕', say: 'Mission! Keep a pencil NEAR your book, and a ball FAR from your book.' },
      ],
    },

    // 5 ─────────────────────────────────────────────
    {
      id: 'top-bottom', icon: '🍦', title: 'Top & Bottom',
      steps: [
        {
          type: 'teach', bg: 'room',
          scene: [shelf, E('teddy', '🧸', 50, 28, 14), E('ball', '⚽', 50, 53, 12), E('car', '🚗', 50, 78, 14)],
          beats: [
            { say: 'This is a toy shelf.', pulse: 'shelf' },
            { say: 'The teddy is at the TOP.', pulse: 'teddy', label: L('TOP', 84, 28, GREEN) },
            { say: 'The car is at the BOTTOM.', pulse: 'car', label: L('BOTTOM', 84, 78, PURPLE) },
          ],
        },
        { type: 'tap', bg: 'park', say: 'Yummy ice cream! Tap the scoop at the TOP.', scene: iceCream, answer: 'mint' },
        { type: 'tap', bg: 'park', say: 'Tap the scoop at the BOTTOM.', scene: iceCream, answer: 'cream' },
        { type: 'tap', bg: 'park', say: 'Tap the scoop just BELOW the pink scoop.', scene: iceCream, answer: 'choco' },
        {
          type: 'tap', bg: 'room', say: 'Tap the teapot at the BOTTOM of the shelf.',
          scene: [shelf, E('pot1', '🫖', 50, 28, 13), E('pot2', '🫖', 50, 78, 13)], answer: 'pot2',
        },
        { type: 'mission', emoji: '📚', say: 'Mission! Stack your Math book, EVS book and English book. Which book is at the TOP? Which one is at the BOTTOM?' },
      ],
    },

    // 6 ─────────────────────────────────────────────
    {
      id: 'before-after', icon: '🚂', title: 'Before & After',
      steps: [
        {
          type: 'teach', bg: 'park',
          scene: [E('shop', '🏪', 11, 58, 24, { p: 1 }), E('ele', '🐘', 30, 72, 15), E('mon', '🐒', 47, 72, 15), E('pan', '🐼', 64, 72, 15), E('rab', '🐇', 81, 72, 15)],
          beats: [
            { say: 'The animals are standing in a line for ice cream!' },
            { say: 'Look at the monkey.', pulse: 'mon' },
            { say: 'The elephant is BEFORE the monkey. It comes first.', pulse: 'ele', label: L('BEFORE', 30, 50, GREEN) },
            { say: 'The panda is AFTER the monkey. It comes next.', pulse: 'pan', label: L('AFTER', 64, 50, ORANGE) },
          ],
        },
        {
          type: 'tap', bg: 'park', say: 'Who is AFTER the panda? Tap it!',
          scene: [E('shop', '🏪', 11, 58, 24, { p: 1 }), E('ele', '🐘', 30, 72, 15), E('mon', '🐒', 47, 72, 15), E('pan', '🐼', 64, 72, 15), E('rab', '🐇', 81, 72, 15)],
          answer: 'rab',
        },
        {
          type: 'tap', bg: 'park', say: 'Who is BEFORE the panda? Tap it!',
          scene: [E('shop', '🏪', 11, 58, 24, { p: 1 }), E('ele', '🐘', 30, 72, 15), E('mon', '🐒', 47, 72, 15), E('pan', '🐼', 64, 72, 15), E('rab', '🐇', 81, 72, 15)],
          answer: 'mon',
        },
        {
          type: 'tap', bg: 'park', say: 'Choo choo! Tap the bogie BEFORE the red bogie.',
          scene: [
            E('eng', '🚂', 14, 63, 18, { p: 1 }),
            S('blue', 'bogie', 31, 66, 13, 15, { color: '#3d8bff' }), S('red', 'bogie', 46, 66, 13, 15, { color: '#ff4d4d' }),
            S('green', 'bogie', 61, 66, 13, 15, { color: '#2fb86b' }), S('yellow', 'bogie', 76, 66, 13, 15, { color: '#ffc83d' }),
          ],
          answer: 'blue', hint: 'Before means closer to the engine!',
        },
        {
          type: 'tap', bg: 'park', say: 'Now tap the bogie AFTER the red bogie.',
          scene: [
            E('eng', '🚂', 14, 63, 18, { p: 1 }),
            S('blue', 'bogie', 31, 66, 13, 15, { color: '#3d8bff' }), S('red', 'bogie', 46, 66, 13, 15, { color: '#ff4d4d' }),
            S('green', 'bogie', 61, 66, 13, 15, { color: '#2fb86b' }), S('yellow', 'bogie', 76, 66, 13, 15, { color: '#ffc83d' }),
          ],
          answer: 'green',
        },
        { type: 'mission', emoji: '🚂', say: 'Mission! Make a train with your family by holding shoulders. Who is BEFORE you? Who is AFTER you?' },
      ],
    },

    // 7 ─────────────────────────────────────────────
    {
      id: 'big-small', icon: '🐘', title: 'Big & Small',
      steps: [
        {
          type: 'teach', bg: 'park',
          scene: [E('ele', '🐘', 32, 56, 40), E('mouse', '🐭', 74, 72, 12)],
          beats: [
            { say: 'Look! An elephant and a mouse.' },
            { say: 'The elephant is BIG!', pulse: 'ele', label: L('BIG', 32, 18, ORANGE) },
            { say: 'The mouse is SMALL!', pulse: 'mouse', label: L('SMALL', 74, 56, PURPLE) },
            {
              scene: [E('g1', '🎁', 20, onGround(10), 10), E('g2', '🎁', 48, onGround(20), 20), E('g3', '🎁', 80, onGround(32), 32)],
              say: 'Three gifts. Small, bigger, and the BIGGEST!',
              label: [L('SMALLEST', 20, 56, PURPLE), L('BIGGEST', 80, 28, ORANGE)],
            },
          ],
        },
        {
          type: 'tap', bg: 'park', say: 'Tap the BIGGEST ball.',
          scene: [E('b1', '⚽', 22, onGround(26), 26), E('b2', '⚽', 50, onGround(12), 12), E('b3', '⚽', 78, onGround(18), 18)],
          answer: 'b1',
        },
        {
          type: 'tap', bg: 'sky', say: 'Tap the SMALLEST star.',
          scene: [E('s1', '⭐', 22, 45, 14), E('s2', '⭐', 50, 45, 28), E('s3', '⭐', 78, 45, 8)],
          answer: 's3',
        },
        {
          type: 'order', bg: 'park', say: 'Tap the teddies in order, from SMALLEST to BIGGEST.',
          scene: [E('t1', '🧸', 20, onGround(18), 18), E('t2', '🧸', 50, onGround(30), 30), E('t3', '🧸', 80, onGround(10), 10)],
          order: ['t3', 't1', 't2'], hint: 'Start with the smallest teddy!',
        },
        { type: 'mission', emoji: '🎒', say: 'Mission! Put a sharpener, a box of crayons and your school bag in a line, from smallest to biggest.' },
      ],
    },

    // 8 ─────────────────────────────────────────────
    {
      id: 'thin-thick', icon: '📚', title: 'Thin & Thick',
      steps: [
        {
          type: 'teach', bg: 'room',
          scene: [book('thin', 36, 5, '#ff5c5c'), book('thick', 62, 18, '#3d8bff')],
          beats: [
            { say: 'Look at these two books.' },
            { say: 'This book is THIN.', pulse: 'thin', label: L('THIN', 36, 30, ORANGE) },
            { say: 'This book is THICK!', pulse: 'thick', label: L('THICK', 62, 30, PURPLE) },
          ],
        },
        {
          type: 'tap', bg: 'room', say: 'Tap the THICKEST book.',
          scene: [book('k1', 25, 10, '#2fb86b'), book('k2', 50, 18, '#ff9f43'), book('k3', 75, 4, '#b38cff')],
          answer: 'k2',
        },
        {
          type: 'tap', bg: 'room', say: 'Tap the THINNEST book.',
          scene: [book('k1', 25, 14, '#ff7eb6'), book('k2', 50, 3, '#22a6f2'), book('k3', 75, 8, '#ffc83d')],
          answer: 'k2',
        },
        {
          type: 'order', bg: 'room', say: 'Tap the books in order, from THINNEST to THICKEST.',
          scene: [book('k1', 25, 9, '#ff5c5c'), book('k2', 50, 17, '#3d8bff'), book('k3', 75, 4, '#2fb86b')],
          order: ['k3', 'k1', 'k2'], hint: 'Start with the thinnest book!',
        },
        { type: 'mission', emoji: '📚', say: 'Mission! Put your Computer, Hindi and English books in a row, from thinnest to thickest.' },
      ],
    },

    // 9 ─────────────────────────────────────────────
    {
      id: 'long-short', icon: '✏️', title: 'Long & Short',
      steps: [
        {
          type: 'teach', bg: 'paper',
          scene: [pencil('long', 70, 35), pencil('short', 26, 65)],
          beats: [
            { say: 'Look at these two pencils.' },
            { say: 'This pencil is LONG.', pulse: 'long', label: L('LONG', 47, 20, ORANGE) },
            { say: 'This pencil is SHORT.', pulse: 'short', label: L('SHORT', 25, 50, PURPLE) },
          ],
        },
        {
          type: 'tap', bg: 'paper', say: 'Tap the LONGEST ribbon.',
          scene: [ribbon('red', 30, 28, '#ff4d4d'), ribbon('blue', 70, 50, '#3d8bff'), ribbon('green', 48, 72, '#2fb86b')],
          answer: 'blue',
        },
        {
          type: 'tap', bg: 'paper', say: 'Tap the SHORTEST pencil.',
          scene: [pencil('p1', 55, 28), pencil('p2', 22, 50), pencil('p3', 40, 72)],
          answer: 'p2',
        },
        {
          type: 'order', bg: 'paper', say: 'Tap the ribbons in order, from SHORTEST to LONGEST.',
          scene: [ribbon('red', 30, 28, '#ff4d4d'), ribbon('blue', 70, 50, '#3d8bff'), ribbon('green', 48, 72, '#2fb86b')],
          order: ['red', 'green', 'blue'], hint: 'Start with the shortest ribbon!',
        },
        { type: 'mission', emoji: '📏', say: 'Mission! Find one LONG thing and one SHORT thing in your room. Show them to Mumma!' },
      ],
    },

    // 10 ────────────────────────────────────────────
    {
      id: 'tall-short', icon: '🦒', title: 'Tall & Short',
      steps: [
        {
          type: 'teach', bg: 'park',
          scene: [tower('tall', 32, 7), tower('short', 68, 2)],
          beats: [
            { say: "Let's build towers!" },
            { say: 'This tower is TALL!', pulse: 'tall', label: L('TALL', 32, 10, ORANGE) },
            { say: 'This tower is SHORT.', pulse: 'short', label: L('SHORT', 68, 56, PURPLE) },
          ],
        },
        { type: 'tap', bg: 'park', say: 'Tap the TALLEST tower.', scene: [tower('a', 25, 4), tower('b', 50, 7), tower('c', 75, 2)], answer: 'b' },
        {
          type: 'tap', bg: 'park', say: 'Tap the SHORTEST tree.',
          scene: [E('t1', '🌲', 25, onGround(14), 14), E('t2', '🌲', 50, onGround(40), 40), E('t3', '🌲', 75, onGround(26), 26)],
          answer: 't1',
        },
        {
          type: 'order', bg: 'park', say: 'Tap the towers in order, from TALLEST to SHORTEST.',
          scene: [tower('a', 25, 5), tower('b', 50, 3), tower('c', 75, 7)],
          order: ['c', 'a', 'b'], hint: 'Start with the tallest tower!',
        },
        { type: 'mission', emoji: '🥛', say: 'Mission! Put a cup, a glass and a bottle in a line, from shortest to tallest.' },
      ],
    },

    // 11 ────────────────────────────────────────────
    {
      id: 'heavy-light', icon: '⚖️', title: 'Heavy & Light',
      steps: [
        {
          type: 'teach', bg: 'room',
          scene: [scale(0), E('melon', '🍉', 10, 76, 14), E('feather', '🪶', 90, 76, 12)],
          beats: [
            { say: 'This is a balance. It tells us which thing is heavy.', pulse: 'scale' },
            { say: "Let's put the watermelon and the feather on it.", set: { melon: { x: 27.6, y: 50.5 }, feather: { x: 72.4, y: 51.5 } } },
            { say: 'The watermelon goes DOWN. It is HEAVY!', set: { scale: { tilt: -12 }, melon: { y: 56.7 }, feather: { y: 45.3 } }, label: L('HEAVY', 22, 26, ORANGE) },
            { say: 'The feather goes UP. It is LIGHT!', label: L('LIGHT', 78, 22, GREEN) },
          ],
        },
        {
          type: 'tap', bg: 'room', say: 'Look at the balance. Tap the HEAVY one.',
          scene: [scale(12), E('candy', '🍬', 27.6, 45.3, 12), E('bag', '🎒', 72.4, 56.7, 14)],
          answer: 'bag', hint: 'The heavy side goes DOWN!',
        },
        {
          type: 'tap', bg: 'room', say: 'Tap the HEAVIEST thing.',
          scene: [E('a', '🪶', 25, 62, 16), E('b', '🐘', 50, 62, 16), E('c', '📕', 75, 62, 16)],
          answer: 'b',
        },
        {
          type: 'tap', bg: 'room', say: 'Tap the LIGHTEST thing.',
          scene: [E('a', '🚗', 25, 62, 16), E('b', '🎈', 50, 62, 16), E('c', '🍉', 75, 62, 16)],
          answer: 'b',
        },
        { type: 'mission', emoji: '🍼', say: 'Mission! Hold a water bottle in one hand and a matchbox in the other. Which one is heavier?' },
      ],
    },

    // 12 ────────────────────────────────────────────
    {
      id: 'boss', icon: '👑', title: 'Champion Challenge',
      steps: [
        {
          type: 'teach', bg: 'mission',
          scene: [E('crown', '👑', 50, 48, 36, { p: 1 })],
          beats: [{ say: 'Champion Challenge! Let us see what you learned. You can do it!', pulse: 'crown' }],
        },
        { type: 'tap', bg: 'park', say: 'Tap the scoop BELOW the brown scoop.', scene: iceCream, answer: 'cream' },
        {
          type: 'tap', bg: 'park', say: 'Tap ALL the animals OUTSIDE the stable.',
          scene: [
            S('barn', 'box', 38, 60, 44, 40, { color: '#c0392b' }),
            E('h1', '🐴', 31, 56, 14), E('h2', '🐴', 46, 56, 14),
            E('d1', '🦆', 72, 75, 11), E('d2', '🦆', 82, 75, 11), E('d3', '🦆', 92, 75, 11),
          ],
          answer: ['d1', 'd2', 'd3'], all: true,
        },
        { type: 'tap', bg: 'park', say: 'Tap the tree FAR from the house.', scene: houseTrees, answer: 'far' },
        {
          type: 'tap', bg: 'sea', say: 'Tap the BIGGEST shell.',
          scene: [E('a', '🐚', 22, 72, 12), E('b', '🐚', 50, 68, 26), E('c', '🐚', 78, 70, 18)],
          answer: 'b',
        },
        {
          type: 'tap', bg: 'room', say: 'Tap what comes AFTER the cake.',
          scene: [E('knife', '🔪', 25, 60, 18), E('cake', '🎂', 50, 60, 18, { p: 1 }), E('plate', '🍽️', 75, 60, 18)],
          answer: 'plate',
        },
        {
          type: 'tap', bg: 'room', say: 'Look at the balance. Tap the LIGHT one.',
          scene: [scale(-12), E('books', '📚', 27.6, 56.7, 14), E('teddy', '🧸', 72.4, 45.3, 13)],
          answer: 'teddy', hint: 'The light side goes UP!',
        },
        {
          type: 'drag', bg: 'park', say: 'Last one! Drag the apple ON the tree.',
          scene: [E('tree', '🌳', 50, 52, 44, { p: 1 }), E('apple', '🍎', 12, 84, 10)], item: 'apple',
          zone: { x1: 30, y1: 22, x2: 70, y2: 58 },
        },
      ],
    },
  ],
};
