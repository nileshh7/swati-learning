"""Cut the ChatGPT sheets (art/incoming/sheet-NN.png, 3 × 3 drawings each) into single
pictures and trace them into SVGs in app/pictures/<name>.svg.

Run:  python art/make_pictures.py            (all sheets)
      python art/make_pictures.py 4 12       (only sheets 4 and 12)
"""
import os
import sys
from collections import deque

import vtracer
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "incoming")
OUT = os.path.join(HERE, "..", "app", "pictures")
TMP = os.path.join(HERE, "cut")  # the cut-out PNGs, kept for checking (not in git)

SHEETS = {
    1: "dog cat duck elephant ant bat bird pig hen",
    2: "deer fox bee crab frog panda monkey rabbit butterfly",
    3: "lion horse mouse giraffe rat bear dolphin crocodile ladybird",
    4: "face-lion face-cat face-panda face-dog face-frog face-rabbit face-unicorn face-robot caterpillar",
    5: "football teddy basketball cricket-bat kite balloon gift dice puzzle",
    6: "bed door chair bathtub broom toothbrush teapot dustbin bell",
    7: "book books schoolbag pencil pen ruler abacus magnifier grad-cap",
    8: "apple bread banana mango watermelon cake icecream candy donut",
    9: "milk tea bowl plate juice peanut tin pan baby-bottle",
    10: "bus car train aeroplane sailboat van shop house castle",
    11: "sun cloud tree pine sunflower hibiscus sprout rainbow mountain",
    12: "shell feather log web brick crane wheel toolbox spanner",
    13: "girl boy man woman family runner superhero sleeping waving",
    14: "hand foot nose eyes shoe top-hat crown drum ladder",
    15: "scales doll pin sticks detective hot yummy goal trophy",
    16: "fish knife slide map crayon talking notebook button target",
    17: "bat-up ball-red drum-front drumstick letter-b letter-d bed-side bed-word thumbs-bed",
    18: "mithu mithu-talk mithu-jump mithu-thumbs mithu-point mithu-think mithu-oops mithu-clap mithu-wave",
    19: "isle-math isle-english isle-phonics isle-hindi isle-evs isle-writing isle-computer isle-ladder isle-treasure",
    20: "six-apples box net star stick-one stick-bundle marble plate-empty bowl-empty",
    21: "cat-run cat-sleep girl-read dog-ball boy-kick girl-apple family-park woman-drive woman-fix",
    22: "lamb fist grave wristwatch girl-write island comb leaf chilli",
    23: "library door-narrow floor-clean clown snake snowman rocket snail kid-happy",
    24: "kid-sad night arrow-up arrow-down rain dry-land dog-muddy grass-short book-closed",
    25: "grandma-songs gift-note spaghetti garlic-bread puppy-lost friend-helps happy-ending girl-lamb book-open",
    26: "mia-grandma mia-lamb lamb-fleece grandma-teach mia-guitar garden-sing grandma-knit grandma-birthday mia-write-note",
    27: "mia-wrap-gift mia-give-gift grandma-tired grandma-sore-hand guitar-down lay-table garden-lunch lamb-crumbs mia-shh",
    28: "whistle-bush guinea-pig-run guinea-pig lamb-startled mia-grandma-laugh mona-walk mona-hear mona-follow puppy-tree",
    29: "puppy-scared mona-pick-up no-collar mona-hug-puppy mona-carry-home puppy-water puppy-bread mona-tell-mom mom-smile",
    30: "put-poster man-door man-worried man-happy man-point max-run man-thank mona-wave-bye max-home",
    31: "wall-clock carrom pizza-slice party-hat bangle doormat toran matchbox battery",
    32: "camera bull gourd crow flag namaste sunrise cap thali",
    33: "myna cloth-bag bottle fan trunk sage coin peacock pot-plant",
    34: "chess umbrella nest letter telephone computer tv radio newspaper",
    35: "factory smoke garbage-fire crackers bicycle puppy-sad puppy-hungry bird-wet bird-cold",
}
SIZE = 360  # pictures are traced at this size (longest side)
CONFIG = vtracer.Config(filter_speckle=6, color_precision=6, layer_difference=24, corner_threshold=60,
                        length_threshold=4.0, max_iterations=10, splice_threshold=45, path_precision=1)


def is_paper(p):
    return min(p[:3]) >= 236


def cut(cell):
    """Crop a cell to its drawing and make the white paper around it transparent."""
    px = cell.load()
    w, h = cell.size
    xs, ys = [], []
    for y in range(0, h, 2):
        for x in range(0, w, 2):
            if not is_paper(px[x, y]):
                xs.append(x)
                ys.append(y)
    pad = 8
    box = (max(min(xs) - pad, 0), max(min(ys) - pad, 0), min(max(xs) + pad, w), min(max(ys) + pad, h))
    img = cell.crop(box).convert("RGBA")
    scale = SIZE / max(img.size)
    img = img.resize((max(1, round(img.width * scale)), max(1, round(img.height * scale))), Image.LANCZOS)
    # Paper is only the white that touches the edge, so white eyes and teeth stay white.
    px = img.load()
    w, h = img.size
    seen = bytearray(w * h)
    todo = deque((x, y) for x in range(w) for y in (0, h - 1))
    todo.extend((x, y) for y in range(h) for x in (0, w - 1))
    while todo:
        x, y = todo.popleft()
        if not (0 <= x < w and 0 <= y < h) or seen[y * w + x]:
            continue
        seen[y * w + x] = 1
        if not is_paper(px[x, y]):
            continue
        px[x, y] = (255, 255, 255, 0)
        todo.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    return img


def main(only):
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(TMP, exist_ok=True)
    for n, names in SHEETS.items():
        if only and n not in only:
            continue
        if not os.path.exists(os.path.join(SRC, f"sheet-{n:02d}.png")):
            continue
        sheet = Image.open(os.path.join(SRC, f"sheet-{n:02d}.png")).convert("RGB")
        cw, ch = sheet.width // 3, sheet.height // 3
        for k, name in enumerate(names.split()):
            cell = sheet.crop(((k % 3) * cw, (k // 3) * ch, (k % 3 + 1) * cw, (k // 3 + 1) * ch))
            png = os.path.join(TMP, f"{name}.png")
            cut(cell).save(png)
            svg = os.path.join(OUT, f"{name}.svg")
            vtracer.convert_file(png, svg, CONFIG)
            print(f"sheet {n:>2} · {name:<14} {os.path.getsize(svg) // 1024:>3} KB")


if __name__ == "__main__":
    main({int(a) for a in sys.argv[1:]})
