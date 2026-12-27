"""The four worlds of the open city, modelled and baked like the rest (see tiles.py): Amer's painted ivory
and mirror work, Nahargarh's ochre plaster and ramparts, a dark lit cyberpunk, a planted solarpunk.
Run: python worlds.py [name ...]"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from tiles import bangla

PX = 896


def turn(pts, a, s=1.0):
    return [(s * (x * math.cos(a) + y * math.sin(a)), s * (-x * math.sin(a) + y * math.cos(a))) for x, y in pts]


def bloom(x, y, z, r, petals, heart, n=8, d=0.03):
    """a painted flower in low relief"""
    for k in range(n):
        plate(petals, [turn([(0, 0.12), (0.28, 0.5), (0.2, 0.86), (0, 1), (-0.2, 0.86), (-0.28, 0.5)], k / n * math.tau, r)], x, y, z, d, 0.004, 0)
    lathe(heart, [(0, -r * 0.24), (r * 0.24, 0), (0, r * 0.24)], x, y, z + d, 8)


def stem(x, y, z, h, leaf, petals, heart, r=0.13, side=2):
    """a flower on its stem, as painted all over Amer"""
    box(leaf, x, y + h / 2, z, 0.022, h, 0.022, 0.004, 1)
    for i in range(side):
        yy = y + h * (0.22 + 0.5 * i / max(1, side))
        for sx in (-1, 1):
            lf = [(0, 0), (0.09, 0.02), (0.2, 0.14), (0.07, 0.13)]
            plate(leaf, [[(sx * px * h * 1.1, py * h * 1.1) for px, py in (lf if sx > 0 else lf[::-1])]], x, yy, z, 0.022, 0.004, 0)
    bloom(x, y + h, z, r, petals, heart, 7)


def shrub(m, rnd, x, y, z, r=0.2):
    lathe(m, [(0, 0), (r * 0.8, r * 0.35), (r, r * 0.95), (r * 0.62, r * 1.6), (0, r * 1.9)], x, y, z, 7, 1, ribs=3, rib=0.2)


# ---------- Amer: ivory and honey, painted ----------
def amer():
    """10 x 14 m of palace wall: a painted gate storey, a storey of lattice galleries, an open arcade on
    paired columns, and a storey of little niches set with coloured glass"""
    rnd = random.Random(31)
    W, H, nb, nf = 10.0, 14.0, 4, 4
    bw, fh = W / nb, H / nf
    honey = mat('honey', '#e3b173', 0.85, vary=0.16)
    ivory = mat('ivory', '#fbefd8', 0.72, vary=0.07)
    deep = mat('deep', '#b87c45', 0.9, vary=0.18)
    dark = mat('dark', '#4a2a22', 0.95)
    red = mat('red', '#b8342c', 0.8, vary=0.14)
    teal = mat('teal', '#1f8a80', 0.75, vary=0.12)
    blue = mat('blue', '#2b4d96', 0.7, vary=0.12)
    leaf = mat('leaf', '#4c8a48', 0.8, vary=0.14)
    gold = mat('gold', '#eab94e', 0.3, 0.9)
    lit = mat('lit', '#ffd9a0', 0.8, 0, '#ffb050', 1.7)
    glassy = [mat('g' + c, c, 0.12, 0.2, c, 0.35) for c in ('#c8323a', '#2a7fc0', '#2f9a62', '#eab030')]
    box(dark, W / 2, H / 2, -1.0, W, H, 0.05, 0)
    for f in range(nf):
        y = f * fh
        # plinth, a painted running border, and the eave on its brackets
        box(ivory, W / 2, y + 0.07, -0.3, W, 0.14, 0.42, 0.01)
        box(ivory, W / 2, y + 0.3, -0.3, W, 0.34, 0.34, 0.0)
        box(red, W / 2, y + 0.15, -0.3, W, 0.03, 0.36, 0)
        box(red, W / 2, y + 0.46, -0.3, W, 0.03, 0.36, 0)
        for i in range(20):
            xx = (i + 0.5) * W / 20
            bloom(xx, y + 0.3, 0.03, 0.115, (red, blue)[i % 2], gold, 6, 0.016)
            for sx in (-1, 1):
                plate(leaf, [turn([(0, 0), (0.05, 0.07), (0, 0.15), (-0.05, 0.07)], sx * 1.57 + (0.4 if i % 2 else -0.4))], xx + sx * 0.12, y + 0.3, 0.03, 0.014, 0.003, 0)
        ey = y + fh - 0.4
        for i in range(16):
            box(honey, (i + 0.5) * W / 16, ey + 0.13, 0.0, 0.12, 0.26, 0.42, 0.03, 1)
        o = box(ivory, W / 2, ey + 0.3, -0.3, W, 0.07, 1.0, 0.012)
        o.rotation_euler.x = 0.12
        box(honey, W / 2, ey + 0.1, -0.3, W, 0.2, 0.4, 0)
        y0, top = y + 0.48, fh - 0.88
        for b in range(nb):
            x = (b + 0.5) * bw
            warm = lit if rnd.random() < 0.45 else None
            if f == 0:  # the painted gate storey
                hole = [(px, py) for px, py in arch(1.2, 2.2, 1.15, 5)]
                plate(ivory, [rect(bw, top), hole], x, y0, -0.3, 0.3, 0.01)
                plate(gold, [arch(1.3, 2.26, 1.15, 5), hole], x, y0, 0, 0.05, 0.012)
                plate(teal, [arch(1.42, 2.34, 1.15, 5), arch(1.3, 2.26, 1.15, 5)], x, y0, 0, 0.03, 0.006)
                jaali(honey, 1.26, 2.2, x, y0, -0.24, 0.07, 0.2, b % 2)
                if warm:
                    box(warm, x, y0 + 1.1, -0.55, 1.4, 2.3, 0.02, 0)
                for sx in (-1, 1):  # a flower in each spandrel, a flowering plant either side
                    bloom(x + sx * 0.55, y0 + 2.1, 0.0, 0.2, (red, blue)[(b + (sx > 0)) % 2], gold, 9, 0.025)
                    stem(x + sx * 0.97, y0 + 0.22, 0.0, 1.0, leaf, (red, blue)[(b + (sx > 0)) % 2], gold, 0.16, 3)
                    plate(red, [rect(0.42, 1.62), rect(0.38, 1.58, 0, 0.02)], x + sx * 0.97, y0 + 0.1, 0, 0.018, 0.003, 0)
            elif f == 1:  # the ladies' galleries: lattice from end to end, a little shutter in the middle
                outs = [rect(bw, top)]
                for q in (-1, 0, 1):
                    outs.append(rect(0.68, 0.78, q * 0.76, 0.16))
                    outs.append([(px + q * 0.76, py + 1.12) for px, py in arch(0.68, 1.3, 0.85, 3)])
                plate(honey, outs, x, y0, -0.3, 0.3, 0.012)
                for q in (-1, 0, 1):
                    jaali(ivory, 0.7, 0.8, x + q * 0.76, y0 + 0.15, -0.14, 0.06, 0.13, 1)
                    jaali(ivory, 0.7, 1.32, x + q * 0.76, y0 + 1.1, -0.14, 0.06, 0.17, (b + q) % 2)
                    if q == 0:
                        box(teal, x, y0 + 1.5, -0.1, 0.36, 0.56, 0.05, 0.01)
                        box(dark if not warm else warm, x, y0 + 1.5, -0.045, 0.24, 0.42, 0.01, 0)
                if warm:
                    box(warm, x, y0 + 1.3, -0.5, bw - 0.1, 2.4, 0.02, 0)
            elif f == 2:  # an open hall: cusped arches on paired columns, a painted wall behind
                holes = [[(px + q * 1.2, py) for px, py in arch(0.96, 2.3, 1.5, 5)] for q in (-0.5, 0.5)]
                plate(ivory, [rect(bw, top)] + holes, x, y0, -0.12, 0.16, 0.012)
                box(red, x, y0 + 1.2, -0.92, bw, 2.6, 0.04, 0)
                for q in (-0.5, 0.5):
                    plate(warm or ivory, [arch(0.62, 1.7, 1.05, 4)], x + q * 1.2, y0, -0.88, 0.03, 0.005)
                    stem(x + q * 1.2, y0 + 0.2, -0.84, 0.8, leaf, blue, gold, 0.15, 3) if not warm else None
                    bloom(x + q * 1.2, y0 + 2.36, 0.05, 0.12, teal, gold, 8, 0.02)
                for q in (-1, 0, 1):
                    for sx in (-0.07, 0.07):
                        lathe(ivory, [(0.085, 0), (0.085, 0.12), (0.05, 0.2), (0.062, 0.8), (0.05, 1.34), (0.09, 1.46), (0.1, 1.56), (0, 1.56)], x + q * 1.2 + sx, y0, 0.08, 10)
                jaali(honey, bw, 0.6, x, y0, 0.1, 0.06, 0.15, b % 2)
                box(ivory, x, y0 + 0.63, 0.06, bw, 0.07, 0.16, 0.015)
            else:  # niches for lamps and scent, backed with coloured glass
                outs = [rect(bw, top)]
                spots = [(i, j) for i in range(4) for j in range(3)]
                for i, j in spots:
                    outs.append([(px + (i - 1.5) * 0.58, py + 0.14 + j * 0.8) for px, py in arch(0.38, 0.6, 0.32, 3)])
                plate(ivory, outs, x, y0, -0.2, 0.2, 0.012)
                box(honey, x, y0 + 1.3, -0.3, bw, 2.6, 0.06, 0)
                for i, j in spots:
                    xx, yy = x + (i - 1.5) * 0.58, y0 + 0.14 + j * 0.8
                    c = glassy[int(rnd.random() * 4)]
                    plate(c if rnd.random() < 0.7 else gold, [arch(0.36, 0.58, 0.3, 3)], xx, yy, -0.24, 0.03, 0.004)
                    bloom(xx + 0.29, yy + 0.66, 0, 0.055, red, gold, 5, 0.012)
        for b in range(nb):
            for xx in ((0, W) if b == 0 else (b * bw,)):
                box(honey, xx, y0 + top / 2, -0.1, 0.17, top, 0.2, 0.03)
                box(gold, xx, y0 + top - 0.12, -0.1, 0.22, 0.05, 0.26, 0.01)
    bake_tile('amer', W, H, PX, ao=0.7)


# ---------- Nahargarh: ochre lime plaster over rough stone ----------
def nahar():
    """10 x 14 m: thick plain walls the colour of turmeric, white-lined blind arches with painted trees,
    small deep windows with green shutters, a rubble foot showing where the plaster has gone"""
    rnd = random.Random(41)
    W, H, nb, nf = 10.0, 14.0, 4, 4
    bw, fh = W / nb, H / nf
    ochre = mat('ochre', '#e0a644', 0.95, vary=0.24)
    pale = mat('pale', '#f2cf83', 0.95, vary=0.2)
    lime = mat('lime', '#fff4dd', 0.9, vary=0.08)
    terra = mat('terra', '#a8492e', 0.9, vary=0.18)
    rock = [mat(f'rock{i}', c, 0.95, vary=0.25) for i, c in enumerate(('#a9764a', '#8f5f3d', '#bd8a58', '#9a6a4a'))]
    sage = mat('sage', '#5f8f78', 0.8, vary=0.2)
    indigo = mat('indigo', '#33508c', 0.85, vary=0.14)
    leaf = mat('leaf', '#6b8f45', 0.9, vary=0.2)
    dark = mat('dark', '#3a2218', 0.95)
    lit = mat('lit', '#ffd9a0', 0.8, 0, '#ff9a3c', 1.8)
    box(dark, W / 2, H / 2, -1.0, W, H, 0.05, 0)
    for f in range(nf):
        y = f * fh
        box(lime, W / 2, y + 0.1, -0.3, W, 0.2, 0.42, 0.02)
        for i in range(40):  # a painted zigzag
            plate(terra if i % 2 else indigo, [[(-0.12, 0), (0.12, 0), (0, 0.16)]], (i + 0.5) * W / 40, y + 0.24, 0.0, 0.014, 0.003, 0)
        box(terra, W / 2, y + fh - 0.2, -0.3, W, 0.05, 0.33, 0)
        o = box(pale, W / 2, y + fh - 0.09, -0.3, W, 0.16, 0.62, 0.04)
        for i in range(12):
            box(ochre, (i + 0.5) * W / 12, y + fh - 0.3, 0.0, 0.16, 0.24, 0.2, 0.05, 2)
        y0, top = y + 0.2, fh - 0.4
        kinds = ['TSTS', 'SBSO', 'TSTB', 'OSTS'][f]
        for b in range(nb):
            x = (b + 0.5) * bw
            k = kinds[b]
            warm = lit if rnd.random() < 0.42 else None
            if k == 'S':  # a small deep window with shutters
                hole = [(px, py + 0.95) for px, py in arch(0.86, 1.4, 0.95, 3)]
                plate(ochre, [rect(bw, top), hole], x, y0, -0.4, 0.4, 0.03)
                plate(lime, [[(px, py + 0.95) for px, py in arch(1.16, 1.58, 0.95, 3)], hole], x, y0, 0, 0.03, 0.01)
                box(warm or dark, x, y0 + 1.6, -0.5, 1, 1.6, 0.02, 0)
                for sx in (-1, 1):
                    o = box(sage, x + sx * 0.6, y0 + 1.42, 0.02, 0.4, 0.94, 0.05, 0.01)
                    for q in range(6):
                        box(sage, x + sx * 0.6, y0 + 1.05 + q * 0.15, 0.06, 0.32, 0.07, 0.04, 0.01, 1)
                box(lime, x, y0 + 0.9, -0.1, 1.3, 0.09, 0.3, 0.02)
                for q in range(6):
                    bloom(x - 0.5 + q * 0.2, y0 + 0.62, 0, 0.07, (terra, indigo)[q % 2], lime, 5, 0.012)
            elif k in 'TB':  # a blind arch: a cypress or a vase of flowers painted in it
                hole = [(px, py + 0.12) for px, py in arch(1.7, 2.62, 1.5, 6)]
                plate(ochre, [rect(bw, top), hole], x, y0, -0.16, 0.16, 0.02)
                plate(lime, [[(px, py + 0.12) for px, py in arch(1.9, 2.72, 1.5, 6)], hole], x, y0, 0, 0.03, 0.01)
                plate(terra, [[(px, py + 0.12) for px, py in arch(1.98, 2.77, 1.5, 6)], [(px, py + 0.12) for px, py in arch(1.92, 2.74, 1.5, 6)]], x, y0, 0, 0.018, 0.003)
                box(lime, x, y0 + 1.4, -0.2, 1.8, 2.8, 0.04, 0)
                if k == 'T':
                    box(terra, x, y0 + 0.5, -0.155, 0.06, 0.5, 0.012, 0.002)
                    lathe(leaf, [(0.05, 0), (0.27, 0.22), (0.3, 0.55), (0.18, 1.1), (0, 1.55)], x, y0 + 0.66, -0.16, 12, 0.1, ribs=9, rib=0.14)
                    for sx in (-1, 1):
                        stem(x + sx * 0.52, y0 + 0.26, -0.15, 0.9, leaf, (indigo, terra)[sx > 0], pale, 0.15, 3)
                else:
                    lathe(indigo, [(0.12, 0), (0.24, 0.12), (0.2, 0.3), (0.1, 0.4), (0.14, 0.46), (0, 0.46)], x, y0 + 0.36, -0.16, 14, 0.1)
                    for q in range(5):
                        a = (q - 2) * 0.42
                        for t in range(5):
                            u = 0.18 + t * 0.17
                            plate(leaf, [turn([(0, 0), (0.05, 0.08), (0, 0.17), (-0.05, 0.08)], a)], x + math.sin(a) * u, y0 + 0.8 + math.cos(a) * u, -0.155, 0.014, 0.003, 0)
                        bloom(x + math.sin(a) * 1.08 * 0.9, y0 + 0.82 + math.cos(a) * 1.05, -0.15, 0.17, (terra, indigo, terra)[q % 3], pale, 8, 0.02)
            else:  # an oriel under a curved Bengal roof
                plate(ochre, [rect(bw, top)], x, y0, -0.2, 0.2, 0.02)
                lathe(pale, [(0.05, 0), (0.3, 0.14), (0.64, 0.4), (0.78, 0.5), (0, 0.5)], x, y0 + 0.28, 0, 22, 0.55)
                hole = [(px, py + 0.42) for px, py in arch(0.62, 0.92, 0.5, 3)]
                plate(lime, [rect(1.44, 1.42), hole, rect(0.26, 0.62, -0.5, 0.52), rect(0.26, 0.62, 0.5, 0.52)], x, y0 + 0.8, 0.34, 0.1, 0.012)
                box(pale, x, y0 + 1.5, 0, 1.44, 1.42, 0.3, 0.01)
                box(warm or dark, x, y0 + 1.6, 0.302, 1.3, 1.1, 0.01, 0)
                jaali(sage, 0.64, 0.4, x, y0 + 1.22, 0.34, 0.05, 0.13, 0)
                box(terra, x, y0 + 0.86, 0, 1.6, 0.08, 0.5, 0.02)
                bangla(lime, x, y0 + 2.2, 0, 1.6, 0.55, 0.46)
        # the plaster has come away here and there
        for q in range(3):
            cx, cy = rnd.random() * W, y + 0.5 + rnd.random() * 0.5
            for i in range(9):
                box(rock[int(rnd.random() * 4)], cx + (rnd.random() - 0.5) * 0.9, cy + (rnd.random() - 0.5) * 0.42, -0.03, 0.2 + rnd.random() * 0.14, 0.12 + rnd.random() * 0.05, 0.045, 0.02, 2)
    bake_tile('nahar', W, H, PX, ao=0.7)


def rampart():
    """4 x 4 m of fort wall: rough courses of brown stone in pale mortar, patches of old lime wash"""
    rnd = random.Random(43)
    W = H = 4.0
    box(mat('mortar', '#d9b98c', 0.98, vary=0.12), W / 2, H / 2, -0.2, W, H, 0.16, 0)
    ms = [mat(f'r{i}', c, 0.95, vary=0.28) for i, c in enumerate(('#c08a55', '#a87446', '#d09a62', '#94633f', '#b98050', '#e0bd86'))]
    rows = 11
    for j in range(rows):
        h = H / rows
        n = 7 + (j * 5) % 3
        cuts = sorted(((i + (rnd.random() - 0.5) * 0.45 + (j % 2) * 0.5) / n) * W for i in range(n))
        for i, a in enumerate(cuts):
            b = cuts[i + 1] if i + 1 < n else cuts[0] + W
            o = box(ms[int(rnd.random() ** 1.3 * 6)], (a + b) / 2, (j + 0.5) * h, -0.1, b - a - 0.05, h - 0.045 - rnd.random() * 0.03, 0.1 + rnd.random() * 0.07, 0.05, 3)
            o.rotation_euler = ((rnd.random() - 0.5) * 0.08, (rnd.random() - 0.5) * 0.06, (rnd.random() - 0.5) * 0.05)
    bake_tile('rampart', W, H, 640, passes=('color', 'normal'), ao=0.3)


# ---------- cyberpunk ----------
NEONS = ['#ffb060', '#4fd8e8', '#ffb060', '#e88fb8']  # (mostly lamplight, a little teal)


def glyphs(rnd, m, x, y, z, w, h, up=False):
    """a lit sign in no language: bars and blocks"""
    n = max(2, round((h if up else w) / 0.2))
    for i in range(n):
        if up:
            box(m, x + (rnd.random() - 0.5) * w * 0.2, y - h / 2 + (i + 0.5) * h / n, z, w * (0.45 + rnd.random() * 0.4), h / n * 0.5, 0.02, 0.0)
        else:
            box(m, x - w / 2 + (i + 0.5) * w / n, y + (rnd.random() - 0.5) * h * 0.2, z, w / n * 0.55, h * (0.4 + rnd.random() * 0.5), 0.02, 0.0)


def cyber():
    """10 x 14 m of a wired haveli: near-black panels and gunmetal, cusped windows rimmed in light,
    backlit star screens, sockets of machinery, a bar of colour under every ledge"""
    rnd = random.Random(51)
    W, H, nb, nf = 10.0, 14.0, 4, 4
    bw, fh = W / nb, H / nf
    skin = [mat(f'skin{i}', c, 0.46, 0.55, vary=0.2) for i, c in enumerate(('#2c3244', '#27303c', '#343446'))]
    edge = mat('edge', '#5f6678', 0.35, 0.85, vary=0.12)
    steel = mat('steel', '#7f86a8', 0.35, 0.9, vary=0.12)
    copper = mat('copper', '#c07a48', 0.35, 1.0, vary=0.16)
    dark = mat('dark', '#0d0b1a', 0.8)
    N = [mat('n' + c, '#ffffff', 0.4, 0, c, 7) for c in NEONS]
    soft = [mat('s' + c, c, 0.6, 0, c, 0.8) for c in NEONS]
    rooms = [mat('w' + a, a, 0.7, 0, b, p) for a, b, p in (('#ffc27a', '#ff9a3c', 1.5), ('#ffd9a0', '#ffb765', 1.2), ('#9fd4d8', '#4fc8d8', 0.8), ('#1c2230', '#3a4a70', 0.3))]
    box(dark, W / 2, H / 2, -1.0, W, H, 0.05, 0)
    for f in range(nf):
        y = f * fh
        box(edge, W / 2, y + 0.13, -0.3, W, 0.26, 0.52, 0.02)
        box(dark, W / 2, y + 0.3, -0.3, W, 0.08, 0.4, 0)
        if f == 1:
            box(N[0], W / 2, y - 0.03, 0.1, W, 0.045, 0.05, 0)
        for i in range(20):
            box(steel, (i + 0.5) * W / 20, y + 0.13, 0.2, 0.2, 0.1, 0.04, 0.01, 1)
        y0, top = y + 0.34, fh - 0.4
        for b in range(nb):
            x = (b + 0.5) * bw
            sk = skin[int(rnd.random() * 3)]
            k = ['asva', 'dasa', 'vaas', 'savd'][f][b]
            r_ = rooms[int(rnd.random() * 3.4)]
            nn = int(rnd.random() * 3)
            if k == 'a':  # a cusped window with a rim of light
                hole = [(px, py + 0.4) for px, py in arch(1.5, 2.3, 1.3, 5)]
                plate(sk, [rect(bw, top), hole], x, y0, -0.3, 0.3, 0.03)
                box(r_, x, y0 + 1.6, -0.55, 1.7, 2.5, 0.02, 0)
                tube(N[nn], [(x + px, y0 + 0.4 + py, 0.04) for px, py in arch(1.64, 2.4, 1.3, 5)], 0.026)
                for q in (-0.38, 0.38):
                    box(edge, x + q, y0 + 1.5, -0.3, 0.05, 2.3, 0.06, 0.01, 1)
                box(edge, x, y0 + 1.55, -0.3, 1.5, 0.05, 0.06, 0.01, 1)
                for q in range(int(3 + rnd.random() * 6)):
                    box(dark, x, y0 + 2.55 - q * 0.12, -0.4, 1.5, 0.07, 0.02, 0)
            elif k == 's':  # a star screen lit from behind
                plate(sk, [rect(bw, top), rect(1.9, 2.3, 0, 0.36)], x, y0, -0.3, 0.3, 0.03)
                box(soft[nn], x, y0 + 1.5, -0.42, 2.0, 2.4, 0.02, 0)
                jaali(edge, 1.92, 2.32, x, y0 + 0.35, -0.2, 0.1, 0.29, b % 2)
                plate(copper, [rect(2.06, 2.46, 0, 0.28), rect(1.9, 2.3, 0, 0.36)], x, y0, 0, 0.05, 0.01)
            elif k == 'v':  # slits of light between ribs
                plate(sk, [rect(bw, top)], x, y0, -0.3, 0.2, 0.02)
                for q in range(7):
                    xx = x - 1.02 + q * 0.34
                    box(edge, xx, y0 + top / 2, -0.1, 0.12, top - 0.2, 0.26, 0.03, 1)
                    if q < 6 and rnd.random() < 0.8:
                        a = rnd.random() * 0.6
                        box(rooms[int(rnd.random() * 3)], xx + 0.17, y0 + 0.4 + a + 0.7, -0.09, 0.16, 1.4 + rnd.random() * 0.4, 0.02, 0)
            elif k == 'd':  # the machinery: fans, ducts, a run of copper
                plate(sk, [rect(bw, top)], x, y0, -0.3, 0.24, 0.03)
                for q, (dx, dy) in enumerate(((-0.55, 0.6), (0.55, 0.6), (-0.55, 1.75))):
                    box(steel, x + dx, y0 + dy, -0.06, 0.96, 0.96, 0.26, 0.05)
                    for e in range(3):
                        lathe(dark, [(0.38 - e * 0.13, 0), (0.38 - e * 0.13, 0.012), (0.33 - e * 0.13, 0.012), (0.33 - e * 0.13, 0)], 0, 0, 0, 22).matrix_world = Matrix.Translation((x + dx, y0 + dy, 0.2)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
                    box(N[(q + nn) % 3], x + dx, y0 + dy - 0.54, 0.0, 0.5, 0.03, 0.05, 0)
                for q in range(3):
                    xx = x + 0.2 + q * 0.3
                    tube(copper, [(xx, y0 + 1.25, 0.1), (xx, y0 + 2.3 - q * 0.2, 0.1), (x + 1.24, y0 + 2.3 - q * 0.2, 0.1)], 0.06)
            else:  # a screen with a picture of nothing
                plate(sk, [rect(bw, top)], x, y0, -0.3, 0.26, 0.03)
                box(dark, x, y0 + 1.5, -0.04, 2.05, 2.1, 0.14, 0.04)
                for i in range(9):
                    for j in range(9):
                        u = math.sin(i * 0.8 + f) + math.cos(j * 0.7 + b * 2) + rnd.random() * 0.8
                        if u > 0.35:
                            box(soft[0 if u > 1.35 else 1 if u > 0.8 else 2], x - 0.88 + i * 0.22, y0 + 0.62 + j * 0.22, 0.1, 0.19, 0.19, 0.012, 0)
            if rnd.random() < 0.4:
                box(dark, x + 1.02, y0 + 1.7, 0.02, 0.32, 1.3, 0.2, 0.02)
                glyphs(rnd, N[(nn + 1) % 4], x + 1.02, y0 + 1.7, 0.22, 0.3, 1.2, True)
        for b in range(nb):
            for xx in ((0, W) if b == 0 else (b * bw,)):
                box(edge, xx, y0 + top / 2, -0.1, 0.2, top, 0.28, 0.04)
    for q in range(5):  # loose cable from floor to floor
        x = 0.4 + q * 2.05
        pts = [(x + math.sin(t * 0.9 + q) * 0.12, t * 0.5, 0.26) for t in range(29)]
        pts[-1] = (pts[0][0], H, 0.26)
        tube(dark, pts, 0.03)
    bake_tile('cyber', W, H, PX, ao=0.6)


def cytower():
    """10 x 9 m of a dark tower: black glass, a scatter of lit rooms, whole storeys of light, data"""
    rnd = random.Random(53)
    W, H, nb, nf = 10.0, 9.0, 5, 3
    bw, fh = W / nb, H / nf
    frame = mat('frame', '#2b3242', 0.4, 0.8, vary=0.1)
    fin = mat('fin', '#6d7688', 0.3, 0.95)
    panes = [mat(f'p{i}', c, 0.08, 0.75) for i, c in enumerate(('#1a2636', '#202a3c', '#163040'))]
    N = [mat('n' + c, '#ffffff', 0.4, 0, c, 6) for c in NEONS]
    rooms = [mat('w' + a, a, 0.6, 0, b, p) for a, b, p in (('#8a6a5c', '#ff9f45', 1.7), ('#94826a', '#ffc27a', 1.4), ('#4f7a84', '#5fd0e0', 1.0))]
    dark = mat('dark', '#0b0a18', 0.7)
    box(dark, W / 2, H / 2, -1, W, H, 0.05, 0)
    for f in range(nf):
        y = f * fh
        box(frame, W / 2, y + 0.16, -0.2, W, 0.32, 0.5, 0.02)
        for b in range(nb):
            for e in range(2):
                x = (b + 0.25 + e * 0.5) * bw
                for j in range(2):
                    yy = y + 0.36 + (j + 0.5) * 1.3
                    o = box(panes[int(rnd.random() * 3)], x, yy, -0.16, bw / 2 - 0.08, 1.24, 0.05, 0.01, 1)
                    o.rotation_euler = ((rnd.random() - 0.5) * 0.04, (rnd.random() - 0.5) * 0.06, 0)
                    u = rnd.random()
                    if u < 0.27:
                        r_ = rooms[int(rnd.random() * 3)]
                        box(r_, x, yy, -0.1, bw / 2 - 0.16, 1.06, 0.012, 0)
                        for q in range(int(rnd.random() * 5)):
                            box(dark, x, yy + 0.48 - q * 0.12, -0.08, bw / 2 - 0.16, 0.05, 0.01, 0)
                    elif u < 0.31:
                        glyphs(rnd, N[int(rnd.random() * 3)], x, yy, -0.1, 0.5, 0.9, True)
    for b in range(nb + 1):
        box(fin, b * bw, H / 2, -0.15, 0.13, H, 0.56, 0.02)
        if b < nb:
            box(frame, (b + 0.5) * bw, H / 2, -0.15, 0.07, H, 0.2, 0)
    bake_tile('cytower', W, H, PX, ao=0.5)


def cyshop():
    """10 x 5 m of street front after dark: a noodle counter, an arcade, a repair shop, a shutter"""
    rnd = random.Random(57)
    W, H, nb = 10.0, 5.0, 4
    bw = W / nb
    skin = mat('skin', '#2b3140', 0.45, 0.6, vary=0.18)
    edge = mat('edge', '#5f6678', 0.35, 0.85, vary=0.12)
    steel = mat('steel', '#7f86a8', 0.35, 0.9, vary=0.12)
    dark = mat('dark', '#0d0b1a', 0.8)
    copper = mat('copper', '#c07a48', 0.35, 1.0, vary=0.16)
    N = [mat('n' + c, '#ffffff', 0.4, 0, c, 6) for c in NEONS]
    soft = [mat('s' + c, c, 0.6, 0, c, 0.8) for c in NEONS]
    warm = mat('warm', '#ffc27a', 0.7, 0, '#ff9a3c', 1.3)
    paper = [mat('p' + c, c, 0.8, 0, c, 2.2) for c in ('#ff5a3c', '#ffb23c')]
    box(dark, W / 2, H / 2, -1.6, W, H, 0.05, 0)
    box(edge, W / 2, 0.13, -0.3, W, 0.26, 0.6, 0.02)
    box(N[1], W / 2, 0.28, 0.2, W, 0.03, 0.04, 0)
    for b in range(nb):
        x = (b + 0.5) * bw
        hole = [(px, py) for px, py in arch(2.0, 3.05, 1.95, 5)]
        plate(skin, [rect(bw, 3.65), hole], x, 0.27, -0.3, 0.3, 0.03)
        tube(N[(0, 1, 2, 0)[b]], [(x + px, 0.27 + py, 0.05) for px, py in arch(2.14, 3.14, 1.95, 5)], 0.028)
        if b == 0:
            box(warm, x, 1.9, -1.4, bw, 3.4, 0.03, 0)
            box(copper, x, 0.8, -0.6, 2, 1.0, 0.4, 0.03)
            box(steel, x, 1.33, -0.66, 2.05, 0.07, 0.56, 0.02)
            for q in range(4):
                lathe(steel, [(0.1, 0), (0.18, 0.1), (0.19, 0.13), (0, 0.13)], x - 0.7 + q * 0.46, 1.37, -0.4, 12)
                lathe(paper[q % 2], [(0.03, 0), (0.17, 0.08), (0.2, 0.2), (0.17, 0.32), (0.03, 0.4)], x - 0.7 + q * 0.46, 2.35, -0.35, 14)
        elif b == 1:
            box(soft[2], x, 1.9, -1.4, bw, 3.4, 0.03, 0)
            for q in range(3):
                xx = x - 0.66 + q * 0.66
                box(dark, xx, 1.2, -0.9, 0.56, 1.8, 0.5, 0.05)
                box(soft[(q + 1) % 3], xx, 1.52, -0.38, 0.42, 0.4, 0.02, 0)
                box(N[q], xx, 1.98, -0.38, 0.42, 0.09, 0.02, 0)
                box(steel, xx, 1.12, -0.5, 0.5, 0.07, 0.28, 0.02)
        elif b == 2:
            for q in range(24):
                box(steel, x, 0.34 + q * 0.125, -0.24, 2.1, 0.105, 0.05, 0.02, 1)
            glyphs(rnd, soft[0], x, 1.9, -0.17, 1.5, 0.8)
            glyphs(rnd, soft[1], x, 1.2, -0.17, 1.2, 0.35)
        else:
            box(soft[1], x, 1.9, -1.4, bw, 3.4, 0.03, 0)
            for q in range(4):
                box(dark, x, 0.75 + q * 0.62, -1.3, 2.1, 0.05, 0.5, 0)
                for i in range(6):
                    c = (steel, copper, edge, soft[0], soft[3])[int(rnd.random() * 5)]
                    box(c, x - 0.85 + i * 0.34, 0.92 + q * 0.62, -1.1, 0.24, 0.2 + rnd.random() * 0.2, 0.2, 0.03, 1)
            tube(copper, [(x - 0.7, 3.2, -0.3), (x - 0.7, 2.3, -0.3)], 0.02)
            lathe(warm, [(0, 0), (0.12, 0.05), (0, 0.2)], x - 0.7, 2.1, -0.3, 10)
    box(dark, W / 2, 4.22, -0.2, W, 0.6, 0.3, 0.02)
    for b in range(nb):
        glyphs(rnd, N[(b + 1) % 4], (b + 0.5) * bw, 4.22, 0.11, 1.8, 0.34)
    box(edge, W / 2, 4.62, -0.2, W, 0.14, 0.95, 0.03)
    box(N[0], W / 2, 4.54, 0.6, W, 0.03, 0.05, 0)
    box(skin, W / 2, 4.86, -0.2, W, 0.3, 0.5, 0.01)
    bake_tile('cyshop', W, H, PX, ao=0.6)


# ---------- solarpunk ----------
def greenery(rnd, leaves, blooms, x0, x1, y, z, dense=0.13, hang=0.0):
    x = x0
    while x < x1:
        shrub(leaves[int(rnd.random() * len(leaves))], rnd, x, y - 0.04, z + rnd.random() * 0.08, 0.13 + rnd.random() * 0.09)
        if rnd.random() < 0.3:
            lathe(blooms[int(rnd.random() * len(blooms))], [(0, 0), (0.07, 0.05), (0, 0.12)], x, y + 0.24, z + 0.16, 7)
        if hang and rnd.random() < 0.55:
            L = hang * (0.4 + rnd.random() * 0.8)
            n = int(L / 0.12)
            for i in range(n):
                lathe(leaves[(i + int(x * 9)) % len(leaves)], [(0, 0), (0.06, 0.04), (0.05, 0.1), (0, 0.13)], x + math.sin(i * 0.8 + x) * 0.05, y - 0.08 - i * 0.12, z + 0.22, 6)
        x += dense


def solar():
    """10 x 14 m: white earthen ribs that rise into pointed arches, timber lattice, clear glass, planted
    ledges that trail over the storey below, and blades of solar glass for shade"""
    rnd = random.Random(61)
    W, H, nb, nf = 10.0, 14.0, 4, 4
    bw, fh = W / nb, H / nf
    white = mat('white', '#fbf4e4', 0.8, vary=0.07)
    clay = mat('clay', '#e3b98e', 0.9, vary=0.14)
    wood = mat('wood', '#b87a42', 0.7, vary=0.26)
    pane = [mat(f'pane{i}', c, 0.08, 0.35) for i, c in enumerate(('#8fcfc6', '#a9ddd0', '#7fbfc4'))]
    pv = mat('pv', '#1f3f78', 0.18, 0.7)
    leaves = [mat(f'l{i}', c, 0.9, vary=0.3) for i, c in enumerate(('#4f9a3a', '#6fb44a', '#3a7f3f', '#8cc454'))]
    blooms = [mat('b' + c, c, 0.8) for c in ('#ff7ab0', '#ffd23c', '#ffffff', '#ff8a3c')]
    lit = mat('lit', '#ffe9b8', 0.7, 0, '#ffc060', 1.2)
    dark = mat('dark', '#3b5548', 0.9)
    box(dark, W / 2, H / 2, -1.0, W, H, 0.05, 0)
    for f in range(nf):
        y = f * fh
        # the ledge: a clay trough the length of the wall, full to the brim
        box(white, W / 2, y + 0.1, -0.3, W, 0.2, 0.85, 0.06, 3)
        box(clay, W / 2, y + 0.33, 0.05, W, 0.3, 0.42, 0.05, 3)
        greenery(rnd, leaves, blooms, 0.06, W - 0.02, y + 0.46, 0.24, 0.135, 0.9)
        y0, top = y + 0.2, fh - 0.2
        for b in range(nb):
            x = (b + 0.5) * bw
            hole = [(px, py) for px, py in arch(2.0, 2.95, 1.3, 1, 0.12)]
            plate(white, [rect(bw, top), hole], x, y0, -0.25, 0.3, 0.05, 3)
            k = ['gwgp', 'wgpg', 'gpgw', 'pgwg'][f][b]
            if k == 'w':  # a woven timber screen
                for q in range(9):
                    box(wood, x - 0.92 + q * 0.23, y0 + 1.5, -0.3, 0.06, 3.0, 0.07, 0.01, 1)
                for q in range(12):
                    box(wood, x, y0 + 0.25 + q * 0.25, -0.24, 2.0, 0.05, 0.05, 0.01, 1)
                box(lit if rnd.random() < 0.6 else pane[0], x, y0 + 1.5, -0.6, 2.1, 3.0, 0.02, 0)
            else:
                for i in range(2):
                    for j in range(3):
                        o = box(lit if rnd.random() < 0.22 else pane[int(rnd.random() * 3)], x - 0.5 + i, y0 + 0.5 + j, -0.42, 0.97, 0.97, 0.03, 0)
                        o.rotation_euler = ((rnd.random() - 0.5) * 0.04, (rnd.random() - 0.5) * 0.05, 0)
                box(wood, x, y0 + 1.5, -0.4, 0.07, 3, 0.1, 0.01, 1)
                for j in (1, 2):
                    box(wood, x, y0 + j, -0.4, 2, 0.06, 0.1, 0.01, 1)
                if k == 'p':  # shades of solar glass
                    for q in range(4):
                        o = box(pv, x, y0 + 1.15 + q * 0.42, 0.12, 1.86, 0.3, 0.03, 0.005, 1)
                        o.rotation_euler.x = -0.75
                        for i in range(5):
                            o = box(white, x - 0.74 + i * 0.37, y0 + 1.15 + q * 0.42, 0.125, 0.012, 0.3, 0.032, 0, 1)
                            o.rotation_euler.x = -0.75
        for b in range(nb):
            for xx in ((0, W) if b == 0 else (b * bw,)):
                lathe(white, [(0.3, 0), (0.2, 0.3), (0.13, 1.1), (0.15, 1.9), (0.3, 2.7), (0.42, 3.1), (0, 3.1)], xx, y0, 0.0, 16, 0.8)
    bake_tile('solar', W, H, PX, ao=0.7)


def soltower():
    """10 x 9 m of a planted tower: deep white balconies in waves, trees on them, glass and timber behind"""
    rnd = random.Random(63)
    W, H, nb, nf = 10.0, 9.0, 5, 3
    bw, fh = W / nb, H / nf
    white = mat('white', '#fdf8ec', 0.7, vary=0.05)
    wood = mat('wood', '#c08a52', 0.7, vary=0.22)
    pane = [mat(f'pane{i}', c, 0.06, 0.4) for i, c in enumerate(('#86c9c4', '#a8dcd4', '#78b8c4'))]
    leaves = [mat(f'l{i}', c, 0.9, vary=0.3) for i, c in enumerate(('#4f9a3a', '#6fb44a', '#3a7f3f', '#8cc454'))]
    blooms = [mat('b' + c, c, 0.8) for c in ('#ff7ab0', '#ffd23c', '#ffffff')]
    lit = mat('lit', '#ffe9b8', 0.7, 0, '#ffc060', 1.3)
    box(mat('dark', '#3f5a50', 0.9), W / 2, H / 2, -1.2, W, H, 0.05, 0)
    for f in range(nf):
        y = f * fh
        for b in range(nb):
            for e in range(2):
                x = (b + 0.25 + 0.5 * e) * bw
                m = lit if rnd.random() < 0.26 else pane[int(rnd.random() * 3)]
                o = box(m, x, y + 1.75, -0.7, bw / 2 - 0.05, 2.4, 0.04, 0)
                o.rotation_euler.y = (rnd.random() - 0.5) * 0.06
            box(wood, b * bw, y + 1.7, -0.68, 0.12, 2.6, 0.24, 0.02, 1)
            if b == 0:
                box(wood, W, y + 1.7, -0.68, 0.12, 2.6, 0.24, 0.02, 1)
        # the balcony, its edge a wave that joins up with itself
        for i in range(40):
            x = (i + 0.5) * W / 40
            d = 0.32 + 0.2 * math.sin(x / W * math.tau * 2 + f * 2.1)
            box(white, x, y + 0.2, -0.7, W / 40 + 0.01, 0.4, 0.75 + d, 0.0, 1)
            box(white, x, y + 0.52, -0.05 + d - 0.1, W / 40 + 0.01, 0.26, 0.1, 0.0, 1)
            if rnd.random() < 0.8:
                shrub(leaves[int(rnd.random() * 4)], rnd, x, y + 0.46, d - 0.25, 0.17 + rnd.random() * 0.14)
            if rnd.random() < 0.2:
                lathe(blooms[int(rnd.random() * 3)], [(0, 0), (0.08, 0.05), (0, 0.13)], x, y + 0.8, d - 0.12, 7)
            if rnd.random() < 0.5:
                for q in range(int(2 + rnd.random() * 7)):
                    lathe(leaves[q % 4], [(0, 0), (0.07, 0.04), (0.05, 0.1), (0, 0.13)], x + math.sin(q + i) * 0.04, y + 0.46 - q * 0.12, d + 0.02, 6)
        for q in range(4):  # a small tree
            x = (q + 0.2 + rnd.random() * 0.6) * W / 4
            tube(wood, [(x, y + 0.4, -0.2), (x + 0.05, y + 1.3, -0.15)], 0.04)
            for i in range(5):
                shrub(leaves[int(rnd.random() * 4)], rnd, x + (rnd.random() - 0.5) * 0.6, y + 1.1 + rnd.random() * 0.5, -0.2 + rnd.random() * 0.2, 0.3)
    bake_tile('soltower', W, H, PX, ao=0.7)


# ---------- blue pottery: Jaipur's own glaze, on a building ----------
def glazes():
    return dict(
        white=mat('white', '#f4f3ea', 0.16, 0.05, vary=0.05), cobalt=mat('cobalt', '#1d3f9a', 0.14, 0.1, vary=0.14), deep=mat('deep', '#142a66', 0.18, 0.1, vary=0.1),
        turq=mat('turq', '#2fb3b8', 0.14, 0.08, vary=0.14), pale=mat('pale', '#a9dcd8', 0.16, 0.05, vary=0.08), yellow=mat('yellow', '#f0b93a', 0.2, 0.05, vary=0.1),
        leaf=mat('leaf', '#3f8f63', 0.2, 0.05, vary=0.12), gold=mat('gold', '#e8b850', 0.24, 1.0), grout=mat('grout', '#d9d2c0', 0.9), dark=mat('dark', '#16233c', 0.6))


def blue():
    """10 x 14 m of glazed wall: painted tiles round cusped windows, a storey of lattice, sprays of flowers"""
    rnd = random.Random(81)
    W, H, nb, nf = 10.0, 14.0, 4, 4
    bw, fh = W / nb, H / nf
    G = glazes()
    lit = [mat('l' + c, c, 0.7, 0, e, p) for c, e, p in (('#ffdca4', '#ffb050', 1.5), ('#ffe9c8', '#ffc77a', 1.1), ('#2a3f66', '#5a78b0', 0.2))]
    box(G['dark'], W / 2, H / 2, -1.0, W, H, 0.05, 0)
    for f in range(nf):
        y = f * fh
        # a border of leaves in blue between two gilt lines, and a scalloped lip
        box(G['cobalt'], W / 2, y + 0.24, -0.3, W, 0.48, 0.36, 0.0)
        for yy in (0.03, 0.46):
            box(G['gold'], W / 2, y + yy, -0.28, W, 0.045, 0.38, 0.0)
        for i in range(20):
            x = (i + 0.5) * W / 20
            bloom(x, y + 0.245, 0.06, 0.15, (G['white'], G['yellow'])[i % 2], (G['yellow'], G['white'])[i % 2], 6, 0.018)
        for i in range(25):
            x = (i + 0.5) * W / 25
            plate((G['turq'], G['white'])[i % 2], [[(-0.2, 0.3), (-0.2, 0.1), (-0.12, -0.03), (0, -0.09), (0.12, -0.03), (0.2, 0.1), (0.2, 0.3)]], x, y + fh - 0.3, 0.02, 0.09, 0.02)
        y0, top = y + 0.49, fh - 0.5
        for b in range(nb):
            x = (b + 0.5) * bw
            kind = ['wfwj', 'jwfw', 'wjwf', 'fwjw'][f][b]
            ground = (G['white'], G['white'], G['turq'], G['pale'])[(f + b) % 4]
            if kind in 'wj':
                hole = [(px, py + 0.3) for px, py in arch(1.24, 2.05, 1.15, 5)]
                plate(G['cobalt'], [[(px, py + 0.2) for px, py in arch(1.56, 2.34, 1.25, 5)], hole], x, y0, 0.0, 0.07, 0.02)
                plate(ground, [rect(bw, top), [(px, py + 0.22) for px, py in arch(1.5, 2.26, 1.22, 5)]], x, y0, -0.24, 0.24, 0.0)
                box(lit[int(rnd.random() * 2.5)], x, y0 + 1.35, -0.6, 1.4, 2.3, 0.02, 0)
                if kind == 'j':
                    jaali(G['white'], 1.3, 2.2, x, y0 + 0.25, -0.2, 0.09, 0.26, 1)
                else:
                    for q in (-0.31, 0.31):
                        box(G['gold'], x + q, y0 + 1.3, -0.3, 0.035, 2.1, 0.05, 0.005, 1)
                    for q in (0.95, 1.55):
                        box(G['gold'], x, y0 + q, -0.3, 1.26, 0.035, 0.05, 0.005, 1)
                    lathe(G['turq'], [(0, 0), (0.16, 0.02), (0.2, 0.14), (0.12, 0.26), (0.15, 0.32), (0, 0.32)], x + 0.3 * (1 if b % 2 else -1), y0 + 0.3, -0.1, 14)
                for sx in (-1, 1):  # flowers climbing beside the window
                    for q in range(3):
                        bloom(x + sx * 1.0, y0 + 0.55 + q * 0.78, 0.01, 0.17, (G['cobalt'], G['yellow'], G['cobalt'])[q] if ground is not G['cobalt'] else G['white'], G['yellow'] if q != 1 else G['cobalt'], 8, 0.02)
                        if q < 2:
                            tube(G['leaf'], [(x + sx * 1.0, y0 + 0.74 + q * 0.78, 0.015), (x + sx * 1.05, y0 + 0.94 + q * 0.78, 0.015), (x + sx * 1.0, y0 + 1.16 + q * 0.78, 0.015)], 0.016)
                            for k in (-1, 1):
                                plate(G['leaf'], [turn([(0, 0), (0.05, 0.08), (0, 0.18), (-0.05, 0.08)], k * 1.0)], x + sx * 1.03, y0 + 0.93 + q * 0.78, 0.005, 0.014, 0.003, 0)
            else:  # a panel of tiles making one great flower
                plate(G['deep'], [rect(bw, top)], x, y0, -0.24, 0.2, 0.0)
                n = 4
                s = (bw - 0.24) / n
                for i in range(n):
                    for j in range(5):
                        tx, ty = x - bw / 2 + 0.12 + (i + 0.5) * s, y0 + 0.1 + (j + 0.5) * s
                        if ty + s / 2 > y0 + top:
                            continue
                        box(G['white'], tx, ty, -0.03, s - 0.025, s - 0.025, 0.05, 0.012, 1)
                        for k in range(4):
                            a = k * math.pi / 2 + math.pi / 4
                            plate((G['cobalt'], G['turq'])[(i + j) % 2], [turn([(0, 0.05), (0.08, 0.17), (0, 0.33), (-0.08, 0.17)], a)], tx, ty, 0.03, 0.014, 0.003, 0)
                        lathe(G['yellow'], [(0, -0.07), (0.07, 0), (0, 0.07)], tx, ty, 0.04, 8)
        for b in range(nb + 1):
            tube(G['turq'], [(b * bw, y0, 0.0), (b * bw, y0 + top, 0.0)], 0.085)
            for q in (0.3, 1.5, 2.7):
                lathe(G['gold'], [(0.09, -0.05), (0.13, 0), (0.09, 0.05)], b * bw, y0 + q, 0.0, 12)
    bake_tile('blue', W, H, PX, ao=0.55)


def blutower():
    """10 x 9 m of a glazed tower: rows of white petals with cobalt hearts, a window inside every one"""
    rnd = random.Random(83)
    W, H, nb, nf = 10.0, 9.0, 5, 3
    bw, fh = W / nb, H / nf
    G = glazes()
    lit = [mat('l' + c, c, 0.6, 0, e, p) for c, e, p in (('#ffdca4', '#ffb050', 1.5), ('#35507c', '#5a78b0', 0.25), ('#6f98b4', '#88b8d8', 0.2))]
    box(G['turq'], W / 2, H / 2, -0.9, W, H, 0.05, 0)
    for f in range(nf):
        y = f * fh
        box(G['cobalt'], W / 2, y + 0.16, -0.25, W, 0.32, 0.4, 0)
        box(G['gold'], W / 2, y + 0.34, -0.22, W, 0.045, 0.44, 0)
        for i in range(30):
            lathe((G['white'], G['turq'])[i % 2], [(0, -0.09), (0.1, 0), (0, 0.09)], (i + 0.5) * W / 30, y + 0.16, -0.04, 10)
        for b in range(nb):
            x = (b + 0.5) * bw
            petal = [(-0.96, 0.38), (-0.98, 1.4), (-0.78, 2.1), (-0.36, 2.66), (0, 2.98), (0.36, 2.66), (0.78, 2.1), (0.98, 1.4), (0.96, 0.38)][::-1]
            hole = [(-0.62, 0.55), (-0.63, 1.35), (-0.47, 1.9), (0, 2.4), (0.47, 1.9), (0.63, 1.35), (0.62, 0.55)][::-1]
            rim = [(px * 1.16, (py - 1.4) * 1.1 + 1.42) for px, py in hole]
            plate(G['white'], [petal, rim], x, y, -0.3, 0.36, 0.05)
            plate(G['cobalt'], [rim, hole], x, y, -0.3, 0.3, 0.02)
            box(lit[int(rnd.random() * 3)], x, y + 1.45, -0.42, 1.5, 2.1, 0.02, 0)
            for q in (-0.21, 0.21):
                box(G['gold'], x + q, y + 1.35, -0.3, 0.035, 1.7, 0.05, 0.004, 1)
            box(G['gold'], x, y + 1.25, -0.3, 1.2, 0.035, 0.05, 0.004, 1)
            box(G['turq'], x, y + 0.62, -0.1, 1.3, 0.34, 0.24, 0.04)
            bloom(x, y + 0.62, 0.03, 0.14, G['white'], G['yellow'], 6, 0.02)
            for sx in (-1, 1):
                for k in range(3):
                    lathe(G['yellow'], [(0, -0.05), (0.05, 0), (0, 0.05)], x + sx * (0.86 - k * k * 0.055), y + 1.1 + k * 0.42, 0.07, 8)
                # in the gap between two petals, a bud
            bloom(b * bw + (0 if b else 0.001), y + 2.62, -0.5, 0.26, G['yellow'], G['cobalt'], 8, 0.04)
        bloom(W, y + 2.62, -0.5, 0.26, G['yellow'], G['cobalt'], 8, 0.04)
    bake_tile('blutower', W, H, PX, ao=0.55)


# ---------- indoors ----------
def sheesh():
    """2 x 2 m of the mirror palace: convex glass set in gilded plaster, eight-pointed stars and flowers,
    slips of red and green. Its light map is a candle seen in every piece."""
    rnd = random.Random(71)
    W = H = 2.0
    plaster = mat('plaster', '#f3dfba', 0.7, vary=0.08)
    gold = mat('gold', '#e8b448', 0.24, 1.0)
    mirror = [mat(f'm{i}', c, 0.05, 1.0, '#ffc877', p) for i, (c, p) in enumerate((('#eef4fa', 0.3), ('#dfe9f2', 0.8), ('#fff6e4', 0.15)))]
    red = mat('red', '#b3202c', 0.12, 0.6)
    green = mat('green', '#1f7a4c', 0.12, 0.6)
    box(plaster, 1, 1, -0.1, W, H, 0.1, 0)

    def cab(m, x, y, r):
        lathe(m, [(r, 0), (r * 0.92, r * 0.2), (r * 0.6, r * 0.4), (0, r * 0.5)], 0, 0, 0, 12).matrix_world = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
        lathe(gold, [(r * 1.18, 0), (r * 1.14, r * 0.16), (r * 1.0, r * 0.12), (r * 1.0, 0)], 0, 0, 0, 14).matrix_world = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    spark = mat('spark', '#ffffff', 0.3, 0, '#ffdca0', 9)
    for cx, cy, big in ((0.5, 0.5, 1), (1.5, 1.5, 1), (1.5, 0.5, 0), (0.5, 1.5, 0)):
        if big:
            cab(mirror[1], cx, cy, 0.12)
            box(spark, cx + 0.03, cy + 0.04, 0.05, 0.03, 0.03, 0.012, 0.005)
            for k in range(8):
                a = k / 8 * math.tau
                m = mirror[k % 3]
                plate(m, [turn([(0, 0.16), (0.075, 0.27), (0, 0.44), (-0.075, 0.27)], a)], cx, cy, 0, 0.02, 0.006)
                plate(gold, [turn([(0, 0.145), (0.092, 0.27), (0, 0.465), (-0.092, 0.27)], a), turn([(0, 0.16), (0.075, 0.27), (0, 0.44), (-0.075, 0.27)], a)], cx, cy, 0, 0.028, 0.004)
                plate((red, green)[k % 2], [turn([(0, 0.3), (0.05, 0.37), (0, 0.45), (-0.05, 0.37)], a + math.pi / 8)], cx, cy, 0, 0.018, 0.004)
        else:
            cab(mirror[0], cx, cy, 0.07)
            for k in range(6):
                a = k / 6 * math.tau
                cab(mirror[(k + 1) % 3], cx + math.sin(a) * 0.18, cy + math.cos(a) * 0.18, 0.06)
                plate(gold, [turn([(0, 0.24), (0.05, 0.33), (0, 0.44), (-0.05, 0.33)], a + math.pi / 6)], cx, cy, 0, 0.024, 0.005)
                plate(mirror[k % 3], [turn([(0, 0.27), (0.032, 0.33), (0, 0.4), (-0.032, 0.33)], a + math.pi / 6)], cx, cy, 0, 0.032, 0.004)
                if k % 2:
                    box(spark, cx + math.sin(a) * 0.18 + 0.015, cy + math.cos(a) * 0.18 + 0.02, 0.03, 0.016, 0.016, 0.008, 0.003)
    for i in range(2):  # gilt bands between, set with little rounds
        for j in range(16):
            cab(mirror[j % 3], (j + 0.5) / 8, i * 1.0 + 0.0, 0.035)
            cab(mirror[(j + 1) % 3], i * 1.0 + 0.0, (j + 0.5) / 8, 0.035)
    bake_tile('sheesh', W, H, 768, ao=0.05, light_gain=0.6)


def fresco():
    """5 x 4.2 m of a painted room, as in the queens' suites on the hill: cream plaster, a dado of panels,
    niches with flowers in vases, a vine all along the top"""
    rnd = random.Random(73)
    W, H, nb = 5.0, 4.2, 2
    bw = W / nb
    cream = mat('cream', '#fbeed2', 0.85, vary=0.1)
    wash = mat('wash', '#f3cf96', 0.9, vary=0.14)
    red = mat('red', '#b5432f', 0.85, vary=0.14)
    blue = mat('blue', '#2f5a98', 0.8, vary=0.14)
    pink = mat('pink', '#e0708a', 0.8, vary=0.1)
    leaf = mat('leaf', '#4f8a50', 0.85, vary=0.16)
    sage = mat('sage', '#9cc0a4', 0.85, vary=0.12)
    gold = mat('gold', '#e6b44a', 0.35, 0.85)
    box(cream, W / 2, H / 2, -0.3, W, H, 0.3, 0)
    # the dado
    box(wash, W / 2, 0.55, 0, W, 1.1, 0.02, 0)
    box(red, W / 2, 0.06, 0, W, 0.12, 0.06, 0.01)
    box(red, W / 2, 1.1, 0, W, 0.05, 0.05, 0.01)
    box(gold, W / 2, 1.16, 0, W, 0.03, 0.06, 0.01)
    for i in range(8):
        x = (i + 0.5) * W / 8
        plate(blue, [rect(0.54, 0.84), rect(0.5, 0.8, 0, 0.02)], x, 0.17, 0.02, 0.012, 0.002, 0)
        stem(x, 0.24, 0.02, 0.44, leaf, (red, pink)[i % 2], gold, 0.13, 2)
    for b in range(nb):
        x = (b + 0.5) * bw
        A = lambda w, h, s: [(px, py) for px, py in arch(w, h, s, 6)]
        plate(sage, [A(1.7, 2.25, 1.2)], x, 1.24, 0.0, 0.012, 0.002)
        plate(red, [A(1.84, 2.33, 1.2), A(1.7, 2.25, 1.2)], x, 1.24, 0, 0.04, 0.008)
        plate(gold, [A(1.92, 2.38, 1.2), A(1.86, 2.35, 1.2)], x, 1.24, 0, 0.05, 0.008)
        # a vase, and what's in it
        lathe(blue, [(0.13, 0), (0.1, 0.05), (0.25, 0.2), (0.22, 0.36), (0.1, 0.46), (0.15, 0.52), (0, 0.52)], x, 1.3, 0.01, 18, 0.12)
        for q in range(7):
            a = (q - 3) * 0.32
            L = 1.18 - abs(q - 3) * 0.13
            for t in range(6):
                u = 0.1 + t * L / 6.5
                plate(leaf, [turn([(0, 0), (0.05, 0.09), (0, 0.19), (-0.05, 0.09)], a + (0.35 if t % 2 else -0.35))], x + math.sin(a) * u, 1.8 + math.cos(a) * u, 0.012, 0.012, 0.002, 0)
            bloom(x + math.sin(a) * L, 1.8 + math.cos(a) * L, 0.016, 0.155, (red, pink, blue)[q % 3], gold, 8, 0.018)
        for sx in (-1, 1):  # a bird in each corner
            bx, by = x + sx * 0.94, 3.42
            bloom(bx, by, 0, 0.17, blue, gold, 9, 0.016)
        for q in range(9):
            yy = 1.4 + q * 0.2
            xx = b * bw + (0.07 if q % 2 else -0.07)
            bloom(xx if xx > 0 else W + xx, yy, 0, 0.05, pink, gold, 5, 0.01)
            box(leaf, b * bw, yy, 0, 0.02, 0.2, 0.012, 0)
            if b == 0:
                box(leaf, W, yy, 0, 0.02, 0.2, 0.012, 0)
    # the vine
    box(blue, W / 2, 3.72, 0, W, 0.035, 0.04, 0.006)
    for i in range(50):
        x = (i + 0.5) * W / 50
        y = 3.92 + 0.07 * math.sin(i / 50 * math.tau * 5)
        box(leaf, x, y, 0, 0.11, 0.018, 0.014, 0)
        if i % 5 == 1:
            bloom(x, y, 0.008, 0.1, (red, pink, blue)[(i // 5) % 3], gold, 7, 0.016)
        elif i % 5 in (3, 4):
            plate(leaf, [turn([(0, 0), (0.045, 0.06), (0, 0.14), (-0.045, 0.06)], (i % 2) * math.pi)], x, y, 0, 0.012, 0.002, 0)
    box(red, W / 2, 4.12, 0, W, 0.16, 0.08, 0.01)
    box(gold, W / 2, 4.03, 0, W, 0.03, 0.09, 0.006)
    bake_tile('fresco', W, H, PX, passes=('color', 'normal'), ao=0.12)


def slats():
    """4 x 4 m for the greener rooms: timber battens, moss and ferns between some, a warm line of light"""
    rnd = random.Random(79)
    W = H = 4.0
    wood = [mat(f'w{i}', c, 0.65, vary=0.24) for i, c in enumerate(('#c9945a', '#b9824a', '#d8a86e'))]
    leaves = [mat(f'l{i}', c, 0.9, vary=0.3) for i, c in enumerate(('#4f9a3a', '#6fb44a', '#3a7f3f', '#8cc454'))]
    back = mat('back', '#6a4a30', 0.9)
    lit = mat('lit', '#ffffff', 0.5, 0, '#ffd890', 6)
    box(back, W / 2, H / 2, -0.3, W, H, 0.05, 0)
    n = 32
    for i in range(n):
        x = (i + 0.5) * W / n
        if 18 <= i < 27:
            continue
        box(wood[(i * 7) % 3], x, H / 2, -0.2, 0.075, H, 0.16, 0.012, 2)
    box(lit, 17.9 * W / n, H / 2, -0.2, 0.03, H, 0.05, 0)
    box(lit, 27.1 * W / n, H / 2, -0.2, 0.03, H, 0.05, 0)
    for i in range(230):
        x = (18.4 + rnd.random() * 8.2) * W / n
        shrub(leaves[int(rnd.random() * 4)], rnd, x, rnd.random() * H, -0.22 + rnd.random() * 0.1, 0.09 + rnd.random() * 0.08)
    bake_tile('slats', W, H, 768, passes=('color', 'normal', 'light'), ao=0.2)


ALL = dict(blue=blue, blutower=blutower, amer=amer, nahar=nahar, rampart=rampart, cyber=cyber, cytower=cytower, cyshop=cyshop, solar=solar, soltower=soltower, sheesh=sheesh, fresco=fresco, slats=slats)
if __name__ == '__main__':
    for n in (sys.argv[1:] or ALL):
        reset()
        ALL[n]()
        print('BAKED', n, flush=True)
