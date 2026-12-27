"""Story pictures put together from drawings we already have, until sheets 26-30 are drawn.

Every piece is cut from the parent's own drawings (art/cut/*.png, made by make_pictures.py): Grandma alone,
Mia with her guitar, a bush, the puppy on a poster, the man with the puppy...

Run:  python art/make_combos.py            (all)
      python art/make_combos.py bush man-dog
"""
import os
import sys
from collections import deque

import vtracer
from PIL import Image, ImageDraw, ImageFont

from make_pictures import CONFIG, OUT, TMP

FONT = r"C:\Windows\Fonts\arialbd.ttf"


def clean(img):
    """Take off the pale rim the white paper left around a drawing, down to its black line."""
    px = img.load()
    w, h = img.size
    for _ in range(4):
        rim = [(x, y) for y in range(h) for x in range(w) if px[x, y][3] and (px[x, y][3] < 200 or min(px[x, y][:3]) > 95)
               and any(not (0 <= nx < w and 0 <= ny < h) or px[nx, ny][3] == 0 for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))]
        for x, y in rim:
            px[x, y] = (0, 0, 0, 0)
    return img


def pic(name):
    return clean(Image.open(os.path.join(TMP, f"{name}.png")).convert("RGBA"))


def solid(img):
    """No half-see-through pixels: they trace into a ragged edge."""
    a = img.getchannel("A").point(lambda v: 255 if v >= 128 else 0)
    dark = Image.new("RGBA", img.size, (20, 20, 20, 255))
    dark.alpha_composite(img)
    dark.putalpha(a)
    return dark


def trim(img):
    return img.crop(img.getchannel("A").getbbox())


def parts(img, smallest=60):
    """The separate drawings in one picture (Grandma, Mia, the music notes), from left to right."""
    a = img.getchannel("A").load()
    w, h = img.size
    seen = bytearray(w * h)
    found = []
    for y0 in range(h):
        for x0 in range(w):
            if seen[y0 * w + x0] or a[x0, y0] < 40:
                continue
            todo, spots = deque([(x0, y0)]), []
            seen[y0 * w + x0] = 1
            while todo:
                x, y = todo.popleft()
                spots.append((x, y))
                for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx] and a[nx, ny] >= 40:
                        seen[ny * w + nx] = 1
                        todo.append((nx, ny))
            if len(spots) >= smallest:
                one = Image.new("RGBA", img.size, (0, 0, 0, 0))
                src, dst = img.load(), one.load()
                for x, y in spots:
                    dst[x, y] = src[x, y]
                found.append(one)
    return sorted((trim(p) for p in found), key=lambda p: -p.width * p.height)


def bush():
    """A raspberry bush: the leaves of the tree picture above its branches, standing in the grass picture."""
    tree, grass = pic("tree"), trim(pic("grass-short"))
    leaves = tree.crop((0, 0, tree.width, round(tree.height * 0.49)))
    grass = grass.resize((round(tree.width * 1.06), round(tree.width * 0.62 * grass.height / grass.width)), Image.LANCZOS)
    out = Image.new("RGBA", (grass.width, leaves.height + round(grass.height * 0.3)), (0, 0, 0, 0))
    out.alpha_composite(leaves, ((out.width - leaves.width) // 2, 0))
    d = ImageDraw.Draw(out)
    for x, y in ((0.2, 0.46), (0.34, 0.2), (0.49, 0.42), (0.65, 0.22), (0.8, 0.44)):  # raspberries
        x, y = x * out.width, y * out.height
        d.ellipse((x - 14, y - 14, x + 14, y + 14), fill=(214, 24, 80, 255), outline=(20, 20, 20, 255), width=4)
        d.ellipse((x - 7, y - 8, x - 1, y - 2), fill=(255, 180, 200, 255))
    out.alpha_composite(grass, (0, out.height - grass.height))
    return out


def put(size, *items):
    """items: (picture, height in %, left in %, bottom in %) of the page, the first at the back."""
    w, h = size
    page = Image.new("RGBA", size, (0, 0, 0, 0))
    for img, hp, left, bottom in items:
        img = trim(img)
        nh = round(h * hp / 100)
        img = img.resize((max(1, round(img.width * nh / img.height)), nh), Image.LANCZOS)
        page.alpha_composite(img, (round(w * left / 100), max(0, round(h * (100 - bottom) / 100) - nh)))
    return page


def poster():
    page = Image.new("RGBA", (300, 380), (0, 0, 0, 0))
    d = ImageDraw.Draw(page)
    d.rounded_rectangle((8, 8, 291, 371), 14, fill=(255, 253, 240, 255), outline=(20, 20, 20, 255), width=8)
    font = ImageFont.truetype(FONT, 74)
    d.text((150, 58), "LOST", font=font, fill=(214, 40, 40, 255), anchor="mm")
    dog = trim(pic("dog"))
    dog = dog.resize((round(dog.width * 246 / dog.height), 246), Image.LANCZOS)
    page.alpha_composite(dog, (150 - dog.width // 2, 104))
    return page


def make():
    singers = pic("grandma-songs")  # Grandma on the left, Mia on the right, music notes above
    split = round(singers.width * 0.537)
    grandma = parts(singers.crop((0, 0, split, singers.height)))[0]
    right = parts(singers.crop((split, 0, singers.width, singers.height)))
    mia = right[0]
    notes = sorted((p for p in parts(singers) if p.height < singers.height * 0.25), key=lambda p: -p.height)
    b = bush()
    whistle = put((460, 360), (b, 60, 0, 0), *[(n, 24 - 4 * k, 26 + 20 * k, 68 + 6 * (k % 2)) for k, n in enumerate(notes[:3])])
    return {
        "grandma": grandma,
        "girl-guitar": mia,
        "bush": b,
        "bush-notes": whistle,
        "bush-mouse": put((540, 330), (b, 68, 0, 8), (pic("mouse"), 60, 65, 0)),
        "poster-puppy": poster(),
        "grandma-cake": put((470, 330), (grandma, 100, 0, 0), (pic("cake"), 62, 54, 0)),
        "grandma-bed": put((560, 330), (pic("bed"), 82, 40, 10), (grandma, 92, 0, 0)),
        "house-dog": put((470, 330), (pic("house"), 100, 0, 0), (pic("dog"), 58, 60, 0)),
        "girl-mom": put((330, 360), (pic("talking"), 80, 0, 0), (pic("woman"), 100, 58, 0)),
        "man-dog": put((330, 360), (pic("man"), 100, 0, 0), (pic("dog"), 52, 44, 0)),
        "girl-man-dog": put((480, 360), (pic("girl"), 78, 0, 0), (pic("man"), 100, 40, 0), (pic("dog"), 50, 66, 0)),
        "girl-gift": put((360, 340), (pic("girl"), 100, 0, 0), (pic("gift"), 52, 46, 0)),
        "door-man": put((330, 360), (pic("door"), 100, 0, 0), (pic("man"), 90, 58, 0)),
    }


def main(only):
    for name, img in make().items():
        if only and name not in only:
            continue
        img = trim(img)
        scale = 360 / max(img.size)
        img = img.resize((max(1, round(img.width * scale)), max(1, round(img.height * scale))), Image.LANCZOS)
        png, svg = os.path.join(TMP, f"{name}.png"), os.path.join(OUT, f"{name}.svg")
        solid(img).save(png)
        vtracer.convert_file(png, svg, CONFIG)
        print(f"{name:<14} {img.size} {os.path.getsize(svg) // 1024:>3} KB")


if __name__ == "__main__":
    main(set(sys.argv[1:]))
