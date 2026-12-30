"""Stand-in drawings for things no sheet has yet, in the look of the other pictures: thick dark outline, flat bright
colours, a little shine. The Hindi worksheet needs a camera, bulls, a gourd..., EVS a letter, a radio...

They are only stand-ins: the prompts for the real ones are sheets 32-35 in PICTURE_PROMPTS.md. When a sheet is
traced (make_pictures.py) its picture simply takes the place of the one made here, so do not run this again for it.

Run:  python art/draw_more.py            (only the ones that do not exist yet)
      python art/draw_more.py peacock tv (these, also when they exist)
"""
import colorsys
import math
import os
import re
import sys

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "app", "pictures")
INK = "#140C03"
SKIN = "#E3A06B"


def svg(body, w=330, h=330, line=10):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">'
            f'<g stroke="{INK}" stroke-width="{line}" stroke-linejoin="round" stroke-linecap="round" fill="none">{body}</g></svg>\n')


def p(d, fill="none", **more):
    return f'<path d="{d}" fill="{fill}"{attrs(more)}/>'


def c(x, y, r, fill="none", **more):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}"{attrs(more)}/>'


def e(x, y, rx, ry, fill="none", turn=0, **more):
    return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}"{f" transform=\"rotate({turn} {x} {y})\"" if turn else ""}{attrs(more)}/>'


def r(x, y, w, h, fill="none", rx=8, **more):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}"{attrs(more)}/>'


def attrs(more):
    names = {"sw": "stroke-width", "s": "stroke", "o": "opacity", "so": "stroke-opacity", "t": "transform"}
    return "".join(f' {names.get(k, k)}="{v}"' for k, v in more.items())


def shine(d, w=9, o=".6"):
    return p(d, s="#fff", sw=w, so=o)


def limb(d, colour, w=24):
    """An arm or a leg: a thick line with an outline."""
    return p(d, s=INK, sw=w + 18) + p(d, s=colour, sw=w)


def puff(x, y, k, colour):
    """A little cloud of smoke."""
    pts = [(0, 0, 34), (-36, 12, 25), (36, 10, 27), (-12, 24, 25), (18, 24, 24)]
    back = "".join(c(x + a * k, y + b * k, q * k + 5, INK, s="none") for a, b, q in pts)
    return back + "".join(c(x + a * k, y + b * k, q * k - 4, colour, s="none") for a, b, q in pts)


def camera():
    return svg(r(112, 62, 106, 60, "#59637A", 14) + r(48, 78, 46, 30, "#E5484D", 8) + r(26, 98, 278, 176, "#59637A", 26)
               + p("M31,150 H299 V212 H31 Z", "#C9D1DC", sw=8) + c(165, 184, 68, "#E8ECF2") + c(165, 184, 47, "#26304A") + c(165, 184, 24, "#3D9BFF", sw=6)
               + r(238, 114, 42, 24, "#FFE9A8", 6, sw=7) + shine("M137,166 A34,34 0 0 1 160,150", 8, ".9"))


def bull():
    white, grey = "#F6F1E7", "#D9D2C4"
    legs = "".join(p(f"M{x},205 V292 H{x + 28} V205 Z", fill) + p(f"M{x},279 H{x + 28} V293 H{x} Z", "#5A4A3C", sw=7) for x, fill in ((150, grey), (268, grey), (124, white), (244, white)))
    return svg(p("M292,150 C318,165 318,205 308,232", sw=11) + p("M300,226 L318,232 L306,262 Z", "#5A4A3C", sw=7) + legs
               + p("M104,152 C112,112 146,88 172,112 C200,130 250,118 284,136 C304,150 304,205 290,228 C240,246 170,246 126,232 C108,216 100,186 104,152 Z", white)
               + p("M118,196 C122,222 134,232 150,236", s="#CFC6B4", sw=8)
               + p("M96,96 C92,62 112,40 138,36 C122,56 122,80 122,102 Z", "#9A8873") + p("M50,98 C26,84 20,52 36,30 C42,56 56,72 74,88 Z", "#9A8873")
               + p("M116,112 C136,100 152,106 156,120 C144,134 128,136 112,128 Z", white, sw=9)
               + p("M42,108 C52,86 104,84 116,108 C124,140 112,176 100,196 C88,212 52,212 42,196 C32,174 32,134 42,108 Z", white)
               + p("M44,176 C56,164 90,164 101,176 C104,198 94,212 72,212 C50,212 40,198 44,176 Z", "#F0B9A0", sw=8)
               + c(60, 190, 5, INK, s="none") + c(86, 190, 5, INK, s="none") + c(56, 138, 8, INK, s="none") + c(92, 138, 8, INK, s="none")
               + c(58.5, 135.500, 2.6, "#fff", s="none") + c(94.5, 135.5, 2.6, "#fff", s="none")
               + p("M112,200 C122,216 128,206 134,186", s="#E5484D", sw=11) + c(120, 218, 13, "#FFC83D", sw=7))


def gourd():
    return svg(p("M222,72 C216,52 224,34 246,22 L262,36 C246,44 242,56 246,74 Z", "#4E8B2D")
               + p("M234,66 C268,80 270,132 246,186 C216,252 146,306 84,296 C40,288 26,246 52,214 C82,180 134,178 166,132 C186,100 196,64 234,66 Z", "#9BD04E")
               + p("M230,92 C234,130 206,186 160,222", s="#7DB636", sw=9) + shine("M70,236 C92,206 128,200 156,176", 11, ".7"))


def bird(kind):
    """The crow and the myna: the sparrow of sheet 3 in other feathers."""
    with open(os.path.join(OUT, "bird.svg"), encoding="utf-8") as f:
        src = f.read()

    def colour(m):
        rr, gg, bb = (int(m.group(1)[k:k + 2], 16) / 255 for k in (0, 2, 4))
        h, l, s = colorsys.rgb_to_hls(rr, gg, bb)
        if l < 0.24:  # the outline and the eye
            return m.group(0)
        if kind == "crow":
            to = "#8A90A0" if l > 0.8 else "#3A3E4C" if h * 360 > 24 or l < 0.5 else "#6A7080"
            if l > 0.88 and s < 0.3:
                return m.group(0)  # the light in the eye
        else:
            to = m.group(0)[6:13] if l > 0.88 and s < 0.3 else "#F4E3C8" if l > 0.8 else "#FFC21F" if h * 360 < 28 and l > 0.5 else "#6B3F22"
        return f'fill="{to}"'
    return re.sub(r'fill="#([0-9A-Fa-f]{6})"', colour, src)


def flag():
    spokes = "".join(p(f"M194,131 L{194 + 21 * math.cos(math.radians(a)):.1f},{131 + 21 * math.sin(math.radians(a)):.1f}", s="#0A2A8C", sw=2.2) for a in range(0, 360, 15))
    wave = lambda y: f"C132,{y - 16} 176,{y + 18} 220,{y + 4} C256,{y - 8} 280,{y - 2} 304,{y + 6}"
    back = lambda y: f"C280,{y - 2} 256,{y - 8} 220,{y + 4} C176,{y + 18} 132,{y - 16} 84,{y}"
    band = lambda y1, y2, col: p(f"M84,{y1} {wave(y1)} V{y2 + 6} {back(y2)} Z", col, s="none")
    return svg(r(38, 290, 86, 22, "#B8BFCC", 6) + r(54, 270, 54, 22, "#D7DCE5", 5) + r(72, 34, 17, 238, "#C98B4A", 5) + c(80, 28, 13, "#FFC83D", sw=8)
               + band(46, 102, "#FF9933") + band(102, 158, "#FFFFFF") + band(158, 214, "#138808")
               + p(f"M84,46 {wave(46)} V220 {back(214)} Z") + c(194, 131, 22, "none", s="#0A2A8C", sw=4) + spokes + c(194, 131, 4, "#0A2A8C", s="none"))


def namaste():
    return svg(p("M66,320 C62,244 104,206 165,204 C226,206 268,244 264,320 Z", "#FF9F43") + p("M140,206 L165,232 L190,206", "#FFE0B8", sw=8)
               + r(143, 172, 44, 40, SKIN, 14) + c(94, 112, 15, SKIN) + c(236, 112, 15, SKIN) + c(165, 108, 71, SKIN)
               + p("M92,112 C78,40 124,14 165,18 C210,12 254,42 238,112 C230,92 222,78 206,70 C186,82 136,86 118,72 C104,82 98,94 92,112 Z", "#2B2320")
               + p("M124,116 C131,126 145,126 152,116") + p("M178,116 C185,126 199,126 206,116") + p("M146,146 C156,157 174,157 184,146")
               + limb("M88,300 L138,272", "#FF9F43", 34) + limb("M242,300 L192,272", "#FF9F43", 34)
               + p("M165,184 C186,204 194,238 190,286 L140,286 C136,238 144,204 165,184 Z", SKIN) + p("M165,190 V282", sw=6)
               + c(128, 136, 9, "#F08A6B", s="none", o=".55") + c(202, 136, 9, "#F08A6B", s="none", o=".55"))


def sunrise():
    rays = "".join(p(f"M{165 + 92 * math.cos(a):.0f},{190 - 92 * math.sin(a):.0f} L{165 + (150 if k % 2 else 132) * math.cos(a):.0f},{190 - (150 if k % 2 else 132) * math.sin(a):.0f}", s="#FF9F1C", sw=13)
                   for k, a in enumerate(math.radians(d) for d in range(12, 180, 22)))
    return svg(rays + c(165, 190, 72, "#FFD23F") + shine("M118,176 A52,52 0 0 1 150,138", 10, ".8")
               + p("M14,240 C60,186 116,190 158,232 C200,184 266,186 316,240 V276 H14 Z", "#5DBB4A") + p("M14,262 C80,240 120,276 172,258 C224,242 270,268 316,256 V304 C316,312 310,316 302,316 H28 C20,316 14,312 14,304 Z", "#3FA9F5")
               + shine("M56,288 H112", 8, ".8") + shine("M176,294 H258", 8, ".8"))


def bottle():
    return svg(r(130, 14, 70, 42, "#2F6FE0", 10) + r(138, 54, 54, 22, "#D8EEFF", 6)
               + p("M138,74 C132,92 104,96 100,122 V292 C100,308 110,316 124,316 H206 C220,316 230,308 230,292 V122 C226,96 198,92 192,74 Z", "#BDE3FF")
               + p("M100,150 H230 V232 H100 Z", "#3D9BFF", sw=8) + p("M165,166 C150,188 146,196 146,204 A19,19 0 0 0 184,204 C184,196 180,188 165,166 Z", "#fff", sw=6)
               + p("M106,256 H224 M106,282 H224", s="#7FB9E8", sw=7) + shine("M118,120 V140", 9, ".9") + shine("M118,248 V286", 9, ".7"))


def fan():
    blades = "".join(p("M165,120 C150,92 152,62 176,46 C204,62 200,98 165,120 Z", "#3D9BFF", t=f"rotate({a} 165 120)", sw=7) for a in (0, 90, 180, 270))
    wires = "".join(p(f"M165,120 L{165 + 98 * math.cos(math.radians(a)):.0f},{120 + 98 * math.sin(math.radians(a)):.0f}", s="#8B95A8", sw=3) for a in range(0, 360, 20))
    return svg(p("M152,212 H178 V288 H152 Z", "#C9D1DC") + p("M96,312 C100,288 130,284 165,284 C200,284 230,288 234,312 Z", "#59637A")
               + c(165, 120, 102, "#EAF5FF") + blades + wires + c(165, 120, 68, s="#8B95A8", sw=3) + c(165, 120, 102) + c(165, 120, 20, "#FFC83D", sw=8))


def trunk():
    return svg(p("M36,150 C36,84 74,66 112,66 H218 C256,66 294,84 294,150 Z", "#C97B3D") + r(36, 146, 258, 140, "#B5672E", 10)
               + "".join(r(x, 66 + d, 26, 220 - d, "#FFC83D", 4, sw=8) for x, d in ((70, 6), (234, 6))) + p("M36,150 H294", sw=11)
               + r(142, 132, 46, 56, "#FFE08A", 8, sw=8) + c(165, 154, 7, INK, s="none") + p("M165,156 V170", sw=7) + shine("M112,86 H206", 9, ".5")
               + r(44, 284, 40, 20, "#8A4C20", 5, sw=8) + r(246, 284, 40, 20, "#8A4C20", 5, sw=8))


def sage():
    orange, white = "#F58220", "#FBFBF7"
    beads = "".join(c(x, y, 6, "#8A4C20", s="none") for x, y in ((126, 176), (134, 192), (146, 205), (184, 205), (196, 192), (204, 176)))
    return svg(p("M112,250 C102,196 120,166 165,164 C210,166 228,196 218,250 Z", SKIN) + p("M206,168 C186,206 142,232 112,240 L114,262 H216 C224,226 222,190 206,168 Z", orange, sw=8)
               + limb("M118,190 C84,212 74,236 78,262", SKIN, 20) + limb("M212,190 C246,212 256,236 252,262", SKIN, 20)
               + p("M26,286 C34,252 96,244 165,262 C234,244 296,252 304,286 C296,318 230,320 165,300 C100,320 34,318 26,286 Z", orange)
               + p("M165,264 C140,276 116,290 96,306", sw=7) + c(78, 268, 13, SKIN, sw=8) + c(252, 268, 13, SKIN, sw=8) + beads
               + c(165, 34, 22, "#8B8F99") + c(165, 100, 52, SKIN) + p("M112,104 C104,58 132,44 165,44 C198,44 226,58 218,104 C208,84 196,72 165,72 C134,72 122,84 112,104 Z", "#8B8F99")
               + p("M114,112 C112,164 140,204 165,222 C190,204 218,164 216,112 C206,126 190,132 165,130 C140,132 124,126 114,112 Z", white)
               + p("M136,104 C142,111 150,111 156,104 M174,104 C180,111 188,111 194,104", sw=7) + p("M150,142 C158,149 172,149 180,142", sw=6) + p("M165,62 V84", s="#E5484D", sw=8))


def cloth_bag():
    return svg(p("M108,120 C108,30 158,30 160,116") + p("M172,116 C174,30 224,30 224,120") + p("M66,112 H264 L286,298 C286,308 280,314 270,314 H60 C50,314 44,308 44,298 Z", "#F7B955")
               + p("M58,180 H272 L278,232 H52 Z", "#E5484D", sw=7) + "".join(c(x, 206, 11, "#FFE08A", sw=5) for x in (92, 141, 189, 238)) + shine("M88,132 H130", 9, ".7"))


def coin():
    return svg(c(214, 208, 92, "#E0A21B") + c(136, 140, 112, "#FFC83D") + c(136, 140, 88, "#FFDD6B", sw=6)
               + p("M96,96 H178 M96,126 H178 M98,96 C160,94 160,158 98,158 L156,206", sw=15) + shine("M66,118 A74,74 0 0 1 92,82", 9, ".9"))


def peacock():
    def feather(a, ln, col):
        return (f'<g transform="rotate({a} 165 236)">' + e(165, 236 - ln / 2 - 26, 30, ln / 2 + 6, col, sw=8)
                + e(165, 236 - ln + 2, 17, 21, "#FFD23F", sw=5) + e(165, 236 - ln + 5, 10, 13, "#1E63D6", s="none") + "</g>")
    back = "".join(feather(a, 176, "#2FA56B") for a in (-84, -56, -28, 0, 28, 56, 84))
    front = "".join(feather(a, 138, "#5FD38D") for a in (-70, -42, -14, 14, 42, 70))
    return svg(back + front + p("M150,288 V312 M136,314 H160 M182,288 V312 M172,314 H196", s="#C97B3D", sw=9)
               + p("M165,120 C186,120 194,138 188,158 C184,176 214,206 214,244 C214,280 192,296 165,296 C138,296 116,280 116,244 C116,206 146,176 142,158 C136,138 144,120 165,120 Z", "#1E7BE0")
               + p("M165,120 V96 M150,122 L140,100 M180,122 L190,100", sw=6) + c(165, 92, 7, "#3D9BFF", sw=5) + c(138, 97, 7, "#3D9BFF", sw=5) + c(192, 97, 7, "#3D9BFF", sw=5)
               + c(154, 144, 9, "#fff", s="none") + c(176, 144, 9, "#fff", s="none") + c(155, 145, 5, INK, s="none") + c(175, 145, 5, INK, s="none")
               + p("M157,156 H173 L165,172 Z", "#FF9F1C", sw=6) + shine("M138,232 C140,216 148,204 154,196", 9, ".6"), line=9)


def chess():
    rows, board = [(196, 34, 296), (226, 26, 304), (260, 16, 314), (300, 6, 324)], ""
    for k in range(3):
        (y1, a1, b1), (y2, a2, b2) = rows[k], rows[k + 1]
        for j in range(6):
            x = lambda a, b, n: a + (b - a) * n / 6
            board += p(f"M{x(a1, b1, j):.0f},{y1} L{x(a1, b1, j + 1):.0f},{y1} L{x(a2, b2, j + 1):.0f},{y2} L{x(a2, b2, j):.0f},{y2} Z", "#FFF3DC" if (j + k) % 2 else "#7A4A28", s="none")
    king = lambda x, col: (p(f"M{x - 34},250 C{x - 34},232 {x - 22},226 {x - 18},206 L{x - 24},128 H{x + 24} L{x + 18},206 C{x + 22},226 {x + 34},232 {x + 34},250 Z", col)
                           + p(f"M{x - 30},128 L{x - 38},86 L{x - 16},102 L{x},72 L{x + 16},102 L{x + 38},86 L{x + 30},128 Z", col) + p(f"M{x},70 V34 M{x - 14},50 H{x + 14}", sw=11))
    pawn = lambda x, y, col: p(f"M{x - 30},{y} C{x - 30},{y - 20} {x - 14},{y - 22} {x - 12},{y - 58} H{x + 12} C{x + 14},{y - 22} {x + 30},{y - 20} {x + 30},{y} Z", col) + c(x, y - 74, 23, col)
    return svg(board + p("M34,196 H296 L324,300 V316 H6 V300 Z") + p("M6,300 H324", sw=8) + king(112, "#FFFDF5") + pawn(226, 262, "#3B3F4D") + shine("M100,150 V200", 7, ".9") + shine("M218,180 A12,12 0 0 1 224,174", 6, ".7"))


def cap():
    return svg(p("M56,206 C52,116 110,66 172,66 C234,66 284,112 282,200 C240,186 120,186 56,206 Z", "#2F6FE0") + p("M172,66 C150,100 142,150 146,190 M172,66 C204,100 216,146 214,190", sw=7)
               + p("M58,202 C110,182 170,182 208,192 C190,226 120,252 44,250 C22,248 18,224 58,202 Z", "#E5484D") + c(172, 62, 13, "#FFC83D", sw=8) + shine("M84,166 C90,132 110,108 130,98", 10, ".7"))


def thali():
    spots = "".join(e(x, y, 7, 5, "#B5713D", s="none") for x, y in ((96, 196), (122, 214), (100, 230), (134, 186), (76, 214)))
    return svg(c(165, 165, 148, "#DDE3EC") + c(165, 165, 122, "#F4F7FB", sw=6) + c(108, 208, 54, "#EBBE7D") + spots
               + c(112, 104, 38, "#C9D1DC") + c(112, 104, 27, "#FFC83D", sw=5) + c(204, 92, 38, "#C9D1DC") + c(204, 92, 27, "#5DBB4A", sw=5)
               + p("M172,206 C174,166 252,156 262,200 C258,250 180,256 172,206 Z", "#FFFFFF") + "".join(p(f"M{x},{y} l10,-5", s="#C9CFDA", sw=5) for x, y in ((190, 204), (212, 192), (232, 206), (206, 222), (228, 228))))


def pot_plant():
    leaf = lambda x, y, a, k=1: p("M0,0 C-26,-18 -26,-56 0,-78 C26,-56 26,-18 0,0 Z M0,-8 V-52", "#5DBB4A", t=f"translate({x} {y}) rotate({a}) scale({k})", sw=8 / k)
    return svg(p("M165,216 V88", s="#3E7D2B", sw=14) + leaf(165, 200, -62) + leaf(165, 200, 62) + leaf(165, 156, -50) + leaf(165, 156, 50) + leaf(165, 108, -30, .9) + leaf(165, 108, 30, .9) + leaf(165, 96, 0, .92)
               + p("M96,226 H234 L218,308 C216,314 212,318 206,318 H124 C118,318 114,314 112,308 Z", "#D9703A") + r(84, 206, 162, 32, "#EE8B52", 8) + shine("M118,250 L124,290", 9, ".5"))


def garbage_fire():
    return svg(puff(212, 62, 1.05, "#8B8F99") + puff(136, 92, .8, "#A9ADB8")
               + p("M92,250 C64,206 96,176 104,142 C128,160 132,176 134,190 C146,160 146,134 172,106 C186,146 208,152 206,190 C216,182 222,170 224,158 C252,190 262,220 238,256 Z", "#FF7A1C")
               + p("M124,256 C112,222 140,212 148,184 C166,204 170,200 178,176 C200,206 216,226 204,256 Z", "#FFD23F", sw=7)
               + p("M22,304 C28,270 62,262 84,268 C100,244 142,246 156,262 C178,244 222,244 236,266 C268,256 300,272 308,304 C310,314 304,318 296,318 H34 C26,318 20,314 22,304 Z", "#8A6A4A")
               + r(54, 276, 44, 28, "#5FA8E8", 5, sw=7, t="rotate(-12 76 290)") + p("M140,308 L150,276 L184,280 L186,310 Z", "#F4F0E4", sw=7) + p("M222,304 C226,284 250,280 266,290 L262,308 Z", "#E5484D", sw=7))


def factory():
    return svg(puff(96, 40, .95, "#6F7480") + puff(196, 28, .8, "#8B8F99") + puff(256, 58, .7, "#A9ADB8")
               + p("M70,96 H110 L118,206 H62 Z", "#D9703A") + p("M158,86 H198 L206,206 H150 Z", "#D9703A") + p("M66,130 H114 M154,122 H202", s="#FFF3DC", sw=12) + p("M70,96 H110 L118,206 H62 Z M158,86 H198 L206,206 H150 Z")
               + p("M20,314 V186 L84,218 V186 L148,218 V186 L212,218 V186 L310,220 V314 Z", "#C9D1DC") + "".join(r(x, 244, 36, 28, "#FFE08A", 4, sw=7) for x in (44, 98, 152)) + r(226, 246, 50, 68, "#59637A", 4, sw=8) + p("M10,316 H320"))


def bicycle():
    wheel = lambda x: c(x, 226, 72, "#F4F7FB", sw=14) + "".join(p(f"M{x},226 L{x + 64 * math.cos(math.radians(a)):.0f},{226 + 64 * math.sin(math.radians(a)):.0f}", s="#A9B3C4", sw=4) for a in range(0, 360, 45)) + c(x, 226, 9, "#59637A", sw=6)
    frame = "M82,226 L124,130 H220 L162,226 Z M124,130 L162,226 M248,226 L212,96"
    return svg(wheel(82) + wheel(248) + p(frame, sw=24) + p(frame, s="#E5484D", sw=11) + p("M212,98 C216,76 246,72 262,90", sw=13) + p("M124,130 L114,102", sw=12) + p("M86,96 C100,86 132,88 144,100 C128,110 100,110 86,96 Z", "#59637A", sw=9)
               + c(162, 226, 17, "#FFC83D", sw=8) + p("M162,226 L186,258 M174,262 H200", sw=9), h=320)


def letter():
    return svg(r(18, 72, 294, 196, "#FFF7E0", 14) + p("M20,80 L165,190 L310,80", sw=9) + p("M22,262 L128,166 M308,262 L202,166", sw=7)
               + r(238, 92, 54, 58, "#E5484D", 4, sw=7) + c(265, 121, 13, "#FFE08A", sw=5) + shine("M46,96 H120", 8, ".9"))


def telephone():
    keys = "".join(c(165 + dx * 30, 206 + dy * 27, 9, "#fff", sw=5) for dx in (-1, 0, 1) for dy in (-1, 0, 1))
    return svg(p("M84,150 C96,128 234,128 246,150 L296,276 C300,298 290,308 272,308 H58 C40,308 30,298 34,276 Z", "#E5484D") + p("M112,166 H218 L240,264 H90 Z", "#FFB4B6", sw=7) + keys
               + p("M34,112 C24,62 82,34 165,34 C248,34 306,62 296,112 C294,134 246,134 238,116 C234,96 214,92 165,92 C116,92 96,96 92,116 C84,134 36,134 34,112 Z", "#F0585D") + shine("M66,84 C82,66 112,58 140,56", 10, ".6"))


def tv():
    return svg(p("M118,290 H212 L226,314 H104 Z", "#59637A") + r(14, 50, 302, 232, "#3A3E4C", 20) + r(38, 74, 254, 182, "#9ADCFF", 8, sw=7) + c(244, 116, 20, "#FFD23F", sw=6)
               + p("M42,252 V214 C90,168 128,190 160,218 C196,178 250,186 288,220 V252 Z", "#5DBB4A", sw=7) + p("M112,18 L165,50 L222,14", sw=9) + shine("M60,96 H112", 9, ".9") + c(258, 270, 5, "#5FD38D", s="none"))


def radio():
    grille = "".join(c(108 + 24 * a, 208 + 24 * b, 5.5, INK, s="none") for a in (-2, -1, 0, 1, 2) for b in (-2, -1, 0, 1, 2) if a * a + b * b <= 5)
    return svg(p("M238,108 L292,18", sw=9) + c(294, 16, 8, "#E5484D", sw=6) + p("M84,110 C84,60 210,60 210,110", sw=11) + r(18, 106, 294, 204, "#22A6A0", 26) + c(108, 208, 72, "#EAFBF9") + grille
               + r(200, 134, 90, 48, "#FFF3DC", 8, sw=7) + p("M214,168 V156 M230,168 V150 M246,168 V156 M262,168 V150 M276,168 V156", sw=5) + p("M250,140 V178", s="#E5484D", sw=6) + c(222, 236, 21, "#FFC83D", sw=8) + c(272, 236, 21, "#FFC83D", sw=8) + p("M204,282 H288", sw=8))


def newspaper():
    lines = lambda x, w, ys: "".join(p(f"M{x},{y} H{x + w}", s="#8B95A8", sw=8) for y in ys)
    return svg(p("M250,96 H296 C306,96 312,102 312,112 V276 C312,296 298,306 284,306 C268,306 256,296 256,280 Z", "#E3E8F0") + p("M30,30 H258 V286 C258,296 266,306 280,306 H52 C32,306 18,294 18,276 V42 C18,34 22,30 30,30 Z", "#FFFFFF")
               + r(42, 54, 190, 36, "#2B2D42", 4, s="none") + r(42, 112, 88, 76, "#9ADCFF", 4, sw=6) + p("M46,184 L76,150 L96,170 L108,158 L126,184 Z", "#5DBB4A", s="none") + c(110, 132, 9, "#FFD23F", s="none") + lines(148, 82, (118, 138, 158, 180)) + lines(44, 186, (212, 232, 252, 274)))


def computer():
    keys = "".join(r(74 + 23 * k, 272 + 16 * j, 15, 8, "#8B95A8", 2, s="none") for k in range(8) for j in (0, 1))
    return svg(r(30, 18, 270, 192, "#59637A", 16) + r(52, 40, 226, 146, "#D8EEFF", 6, sw=7) + r(98, 74, 134, 82, "#FFFFFF", 6, sw=7) + p("M100,78 L165,122 L230,78", sw=7) + p("M142,210 H188 V240 H142 Z", "#C9D1DC", sw=8)
               + p("M58,258 H272 L292,312 H38 Z", "#E3E8F0") + keys + shine("M66,58 H104", 8, ".9"))


def crackers():
    def burst(x, y, q, col):
        return "".join(p(f"M{x + q * .32 * math.cos(math.radians(a)):.0f},{y + q * .32 * math.sin(math.radians(a)):.0f} L{x + q * math.cos(math.radians(a)):.0f},{y + q * math.sin(math.radians(a)):.0f}", s=col, sw=11) for a in range(0, 360, 36))
    return svg(burst(206, 100, 88, "#FF9F1C") + burst(206, 100, 50, "#E5484D") + c(206, 100, 13, "#FFD23F", s="none") + burst(78, 82, 50, "#7C5CFF") + c(78, 82, 9, "#FFD23F", s="none")
               + p("M150,176 C130,170 132,192 116,196", sw=8) + "".join(r(x, 196, 52, 112, col, 8) + p(f"M{x},{226} h52 M{x},{278} h52", s="#FFE08A", sw=10) + r(x, 196, 52, 112, "none", 8) for x, col in ((34, "#E5484D"), (92, "#2F9E5B"), (150, "#E5484D"))) + puff(262, 272, .85, "#A9ADB8"))


def smoke():
    return svg(puff(96, 212, 1.05, "#8B8F99") + puff(196, 150, 1.4, "#A9ADB8") + puff(286, 66, .8, "#C4C8D0"), w=340, h=270)


def nest():
    twigs = "".join(p(f"M{x1},{y1} L{x2},{y2}", s="#6B4423", sw=7) for x1, y1, x2, y2 in ((62, 232, 130, 262), (92, 214, 176, 250), (150, 216, 238, 256), (206, 212, 270, 238), (120, 280, 200, 270), (182, 284, 250, 262), (74, 262, 120, 288)))
    return svg("".join(e(x, 168, 34, 44, "#D9F2FF", turn=t) for x, t in ((112, -10), (165, 0), (218, 10))) + p("M30,186 C60,206 110,212 165,212 C220,212 270,206 300,186 C306,250 252,306 165,306 C78,306 24,250 30,186 Z", "#A8703C") + twigs
               + p("M22,196 L58,178 M308,196 L272,178 M42,216 L16,226 M288,216 L314,226", s="#6B4423", sw=9) + shine("M100,150 A22,26 0 0 1 114,138", 7, ".9"))


def umbrella():
    return svg(p("M165,150 V272 C165,306 120,306 120,274", sw=20) + p("M165,150 V272 C165,304 121,304 121,274", s="#C98B4A", sw=7)
               + p("M20,172 C24,88 90,38 165,38 C240,38 306,88 310,172 C290,150 258,150 238,170 C220,148 186,148 165,168 C144,148 110,148 92,170 C72,150 40,150 20,172 Z", "#7C5CFF")
               + p("M165,38 C134,70 100,110 92,168 C110,148 144,148 165,168 C186,148 220,148 238,168 C230,110 196,70 165,38 Z", "#FF8AB3", sw=8) + p("M165,38 V20", sw=11) + shine("M54,124 C66,98 84,82 104,72", 9, ".6"))


def cow():
    white, patch, pink = "#FFFDF8", "#5B3A29", "#F7A8B0"
    legs = "".join(p(f"M{x},205 V292 H{x + 28} V205 Z", fill) + p(f"M{x},279 H{x + 28} V293 H{x} Z", "#3B2A20", sw=7) for x, fill in ((150, "#E6E1D8"), (268, "#E6E1D8"), (124, white), (244, white)))
    return svg(p("M292,146 C320,160 320,204 310,230", sw=11) + p("M302,224 L320,230 L308,262 Z", patch, sw=7) + legs
               + p("M196,232 C196,262 240,262 240,232 Z", pink, sw=8) + p("M208,254 V264 M228,254 V264", s=pink, sw=9)
               + p("M104,152 C114,126 146,116 180,120 C220,122 256,118 284,136 C304,150 304,205 290,228 C240,246 170,246 126,232 C108,216 100,186 104,152 Z", white)
               + p("M168,121 C164,150 184,172 210,164 C234,156 236,134 230,121 Z", patch, s="none") + p("M297,164 C274,160 256,180 266,204 C274,220 288,220 293,218 C300,200 302,180 297,164 Z", patch, s="none")
               + p("M134,196 C140,214 160,214 166,200 C166,184 140,180 134,196 Z", patch, s="none")
               + p("M94,88 C94,66 108,54 124,56 C118,68 118,82 114,98 Z", "#EBD9B4") + p("M54,88 C54,66 40,54 24,56 C30,68 30,82 34,98 Z", "#EBD9B4")
               + p("M110,108 C132,90 152,96 156,112 C146,130 126,134 108,126 Z", patch, sw=9) + p("M38,108 C16,90 4,98 4,112 C12,130 24,134 40,126 Z", patch, sw=9)
               + p("M36,106 C48,80 100,80 112,106 C122,140 112,178 100,198 C88,214 60,214 48,198 C36,178 26,140 36,106 Z", white)
               + p("M78,87 C104,86 116,104 113,132 C104,152 86,150 80,134 C76,118 80,100 78,87 Z", patch, s="none")
               + p("M40,182 C50,166 98,166 108,182 C112,206 98,220 74,220 C50,220 36,206 40,182 Z", pink, sw=8)
               + e(60, 190, 5, 7, INK, s="none") + e(88, 190, 5, 7, INK, s="none") + p("M58,205 C68,213 80,213 90,205", sw=6)
               + e(56, 136, 10, 13, INK, s="none") + e(94, 136, 10, 13, "#120A04", s="none") + c(53, 131, 4, "#fff", s="none") + c(91, 131, 4, "#fff", s="none"))


def tiger():
    """The cat of sheet 1 in a tiger's colours: deeper orange, dark stripes."""
    with open(os.path.join(OUT, "cat.svg"), encoding="utf-8") as f:
        src = f.read()

    def colour(m):
        rr, gg, bb = (int(m.group(1)[k:k + 2], 16) / 255 for k in (0, 2, 4))
        h, l, s = colorsys.rgb_to_hls(rr, gg, bb)
        h *= 360
        if l < 0.2 or l > 0.82 or s < 0.3 or h > 330 or h < 14:  # outline, white, pink nose and ears
            return m.group(0)
        return 'fill="#2B1A10"' if l < 0.46 and h < 40 else 'fill="#FF8A1F"'
    return re.sub(r'fill="#([0-9A-Fa-f]{6})"', colour, src)


def camel():
    fur, dark, light = "#E2A65A", "#C98A3F", "#F3C98A"
    leg = lambda x, fill: p(f"M{x},196 L{x + 4},290 H{x + 28} L{x + 30},196 Z", fill) + p(f"M{x},288 H{x + 34} V300 H{x} Z", "#7A5230", sw=7)
    return svg(e(170, 300, 150, 16, "#FFE2A3", s="none") + p("M296,150 C314,168 312,196 304,216", sw=11) + p("M296,212 L312,216 L302,240 Z", "#7A5230", sw=7)
               + leg(152, dark) + leg(258, dark)
               + p("M88,96 C98,100 106,112 108,132 C112,152 124,152 138,142 C156,128 160,62 196,58 C234,56 238,124 262,136 C300,146 308,200 290,222 C250,236 180,236 140,222 C104,214 78,190 72,150 C70,130 70,112 72,100 Z", fur)
               + p("M168,96 C172,72 184,62 197,62 C214,62 222,78 228,98 C210,108 186,108 168,96 Z", dark, s="none") + leg(126, fur) + leg(234, fur)
               + p("M96,54 C100,36 114,32 120,40 C120,54 110,62 100,64 Z", fur, sw=9)
               + p("M30,82 C32,62 58,44 84,46 C106,48 112,70 104,88 C98,104 84,110 68,110 C50,112 28,110 26,98 C26,92 28,88 30,82 Z", fur)
               + p("M28,90 C36,82 52,84 56,94 C56,106 44,110 34,108 C26,106 24,98 28,90 Z", light, s="none") + p("M30,100 C42,104 52,102 60,96", sw=6) + c(35, 88, 3.6, INK, s="none")
               + e(74, 70, 8, 10, INK, s="none") + c(71, 66, 3.4, "#fff", s="none") + p("M62,58 C68,52 78,52 84,56", sw=6)
               + shine("M124,176 C130,190 140,198 152,202", 9, ".45"))


def raincoat():
    y, d = "#FFD02B", "#EBAE00"
    return svg(p("M112,96 L52,150 L30,232 L74,246 L98,176 Z", y) + p("M218,96 L278,150 L300,232 L256,246 L232,176 Z", y) + p("M30,232 L74,246 L78,230 L34,216 Z", d, sw=8) + p("M300,232 L256,246 L252,230 L296,216 Z", d, sw=8)
               + p("M104,92 C126,112 204,112 226,92 C244,150 252,240 256,296 C200,308 130,308 74,296 C78,240 86,150 104,92 Z", y) + p("M165,112 V303", sw=8)
               + p("M165,18 C112,18 92,62 100,98 C128,122 202,122 230,98 C238,62 218,18 165,18 Z", y) + p("M165,42 C134,42 122,70 126,94 C146,106 184,106 204,94 C208,70 196,42 165,42 Z", "#8A6A12", sw=8)
               + "".join(c(182, q, 7, "#3D9BFF", sw=6) for q in (150, 194, 238)) + p("M96,222 H140 V258 H94 Z", d, sw=8) + p("M190,222 H234 L236,258 H190 Z", d, sw=8) + shine("M112,60 C116,44 128,34 142,30", 9, ".8"))


def den():
    rock, dark, light = "#A9A39A", "#867F75", "#C6C0B6"
    return svg(p("M14,290 C10,232 34,214 44,176 C52,130 88,120 108,84 C132,46 196,40 226,76 C246,104 284,120 292,168 C300,212 322,232 316,290 Z", rock)
               + p("M58,180 C66,146 96,136 114,104", s=light, sw=13) + p("M250,120 C268,134 280,150 284,176 M284,214 C296,226 302,244 302,262", s=dark, sw=10) + p("M30,262 C32,244 40,232 48,222", s=dark, sw=10)
               + p("M88,290 C80,218 112,154 166,154 C220,154 252,218 244,290 Z", "#2A211B") + p("M108,290 C104,234 130,184 166,180 C204,184 228,234 224,290 Z", "#17110D", s="none")
               + p("M8,290 H322", sw=11) + p("M22,290 C24,270 32,264 36,250 C42,264 50,270 52,290 Z M270,290 C272,268 282,262 286,246 C292,262 302,268 304,290 Z", "#5DBB3F", sw=8), h=310)


DRAW = {"camera": camera, "bull": bull, "gourd": gourd, "crow": lambda: bird("crow"), "myna": lambda: bird("myna"), "flag": flag, "namaste": namaste, "sunrise": sunrise,
        "bottle": bottle, "fan": fan, "trunk": trunk, "sage": sage, "cloth-bag": cloth_bag, "coin": coin, "peacock": peacock, "chess": chess, "cap": cap, "thali": thali,
        "pot-plant": pot_plant, "garbage-fire": garbage_fire, "factory": factory, "bicycle": bicycle, "letter": letter, "telephone": telephone, "tv": tv, "radio": radio,
        "newspaper": newspaper, "computer": computer, "crackers": crackers, "smoke": smoke, "nest": nest, "umbrella": umbrella,
        "cow": cow, "tiger": tiger, "camel": camel, "raincoat": raincoat, "den": den}

if __name__ == "__main__":
    names = sys.argv[1:]
    for name in names or DRAW:
        path = os.path.join(OUT, f"{name}.svg")
        if not names and os.path.exists(path):
            continue
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            f.write(DRAW[name]())
        print(name)
