"""The city's facades, modelled for real and baked to tileable maps (colour with occlusion, normals,
their own light, roughness/metalness). Run: python tiles.py [name ...]"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *

NEON = ['#ff3fc8', '#3ff0ff', '#ffb03a', '#9a7bff']


def room(rnd, x, y, w, h, z, lit, tint):
    """a lit room behind a window: back wall, a ceiling light, a blind or curtain, a shape or two"""
    if not lit:
        box(mat('pane_dark', '#2b2f5c', 0.06, 0.4), x, y + h / 2, z + 0.2, w, h, 0.02, 0)
        return
    warm = {'amber': ('#ffc27a', '#ff9a3c'), 'rose': ('#ff9fd6', '#ff4fb8'), 'cyan': ('#9ff4ff', '#2fd8ff'), 'white': ('#fff0d8', '#ffdcae')}[tint]
    box(mat('wall_' + tint, warm[0], 0.7, 0, warm[1], 0.55), x, y + h / 2, z, w, h, 0.02, 0)
    box(mat('lamp_' + tint, '#ffffff', 0.5, 0, warm[0], 5.0), x, y + h - 0.16, z + 0.06, w * 0.7, 0.07, 0.1, 0)
    k = rnd.random()
    dark = mat('shape', '#3a2348', 0.9)
    if k < 0.3:  # a half-drawn blind
        for i in range(int(3 + rnd.random() * 6)):
            box(mat('blind', '#f3d9c0', 0.8), x, y + h - 0.2 - i * 0.13, z + 0.16, w * 0.94, 0.085, 0.02, 0)
    elif k < 0.55:  # curtains
        c = mat('curtain' + str(int(rnd.random() * 2)), ['#c22a6a', '#e08a2c'][int(rnd.random() * 2)], 0.95)
        for sx in (-1, 1):
            for i in range(3):
                box(c, x + sx * (w / 2 - 0.09 - i * 0.12), y + h / 2, z + 0.13 + (i % 2) * 0.03, 0.12, h, 0.05, 0.02)
    elif k < 0.8:  # somebody home: head and shoulders
        px = x + (rnd.random() - 0.5) * w * 0.4
        lathe(dark, [(0.17, 0), (0.19, 0.5), (0.27, 0.86), (0.25, 0.98), (0.12, 1.06), (0.065, 1.1), (0.07, 1.16), (0.125, 1.24), (0.135, 1.34), (0.1, 1.45), (0, 1.49)], px, y + 0.05, z + 0.1, 16, 0.3)
    else:  # shelves and a plant
        for i in range(3):
            box(dark, x + w * 0.2, y + 0.4 + i * 0.45, z + 0.08, w * 0.4, 0.05, 0.12, 0)
        lathe(mat('leafy', '#3f8a4a', 0.9), [(0, 0), (0.2, 0.2), (0.24, 0.45), (0.1, 0.75), (0, 0.85)], x - w * 0.25, y + 0.1, z + 0.14, 8)


def neon_tower(seed, style):
    """10 x 20 m of a Jaipur-cyberpunk tower: cusped windows, jharokhas and jaali on dark violet stone,
    copper fins, neon tubes, cooling units and cables. Four bays by six floors."""
    rnd = random.Random(seed)
    W, H, nb, nf = 10.0, 20.0, 4, 6
    bw, fh = W / nb, H / nf
    wall = mat('wall', ['#4a3576', '#6a3565'][style], 0.55, 0.15, vary=0.22)
    trim = mat('trim', ['#7a5aa8', '#b0607e'][style], 0.5, 0.2, vary=0.15)
    copper = mat('copper', '#e0a050', 0.28, 1.0, vary=0.1)
    steel = mat('steel', '#8d88b0', 0.4, 0.8)
    dark = mat('dark', '#1c1430', 0.6, 0.3)
    box(dark, W / 2, H / 2, -1.0, W, H, 0.05, 0)
    tints = ['amber', 'rose', 'cyan', 'white']
    weights = [[4, 3, 3, 2], [5, 4, 2, 2]][style]
    for f in range(nf):
        y = f * fh
        # the floor's slab edge, with a copper lip and, every other floor, a neon tube under it
        box(trim, W / 2, y + 0.14, -0.1, W, 0.28, 0.42, 0)
        box(copper, W / 2, y + 0.3, -0.1, W, 0.05, 0.47, 0)
        if f % 3 == (0 if style == 0 else 1):
            n = NEON[(f // 3 + style) % 2]
            tube(mat('neon' + n, '#ffffff', 0.4, 0, n, 22), [(0, y - 0.03, 0.28), (W, y - 0.03, 0.28)], 0.045)
        # little corbels
        for i in range(20):
            box(trim, (i + 0.5) * W / 20, y - 0.09, -0.05, 0.14, 0.16, 0.25, 0.02)
        for b in range(nb):
            x = (b + 0.5) * bw
            y0 = y + 0.33
            h = fh - 0.33 - 0.17
            ww, wh = bw - 0.75, h - 0.5
            jh = rnd.random() < 0.2
            screen = not jh and rnd.random() < (0.18 if style == 0 else 0.3)
            lit = rnd.random() < 0.66
            tint = rnd.choices(tints, weights)[0]
            # the wall of this bay with its arched opening
            hole = [(px, py + 0.28) for px, py in arch(ww, wh, wh * 0.62)]
            plate(wall, [rect(bw, h), hole], x, y0, -0.3, 0.3, 0.02)
            # a raised architrave following the arch
            outer = [(px, py + 0.28) for px, py in arch(ww + 0.22, wh + 0.14, wh * 0.62)]
            tr = copper if rnd.random() < 0.25 else trim
            plate(tr, [outer, hole], x, y0, -0.02, 0.09, 0.015)
            room(rnd, x, y0 + 0.2, ww + 0.1, wh + 0.1, -0.75, lit, tint)
            # window bars
            if not screen:
                box(steel, x, y0 + 0.28 + wh * 0.4, -0.3, 0.05, wh * 0.8, 0.06, 0.01)
                box(steel, x, y0 + 0.28 + wh * 0.6, -0.3, ww, 0.05, 0.06, 0.01)
            else:
                plate_h = wh
                jaali(trim, ww + 0.05, plate_h, x, y0 + 0.28, -0.26, 0.06, 0.3, f % 2)
            box(trim, x, y0 + 0.18, -0.02, ww + 0.4, 0.12, 0.22, 0.02)  # sill
            if jh:  # a jharokha: balcony box on brackets under a little ribbed dome
                box(trim, x, y0 + 0.42, 0, ww + 0.3, 0.75, 0.55, 0.04)
                jaali(copper, ww + 0.1, 0.5, x, y0 + 0.2, 0.55, 0.04, 0.22, 0)
                for sx in (-1, 1):
                    box(trim, x + sx * (ww / 2 + 0.08), y0 + 1.25, 0.35, 0.11, 1.1, 0.13, 0.03)
                box(trim, x, y0 + 1.85, 0, ww + 0.55, 0.13, 0.7, 0.03)
                lathe(copper, [(1.0, 0), (1.05, 0.12), (0.95, 0.35), (0.7, 0.58), (0.35, 0.74), (0.1, 0.84), (0.05, 0.98), (0, 1.05)], x, y0 + 1.9, 0.0, 32, 0.6, ribs=16, rib=0.05)
            elif rnd.random() < 0.22:  # a cooling unit with its fan
                ax = x + rnd.choice((-1, 1)) * (ww / 2 - 0.25)
                box(steel, ax, y0 + 0.5, 0, 0.72, 0.52, 0.34, 0.03)
                lathe(dark, [(0.2, 0), (0.2, 0.01), (0, 0.01)], 0, 0, 0, 16).matrix_world = Matrix.Translation((ax - 0.08, y0 + 0.5, 0.35)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
            elif rnd.random() < 0.25:  # a planter
                box(copper, x, y0 + 0.34, 0.02, ww * 0.9, 0.22, 0.3, 0.03)
                for i in range(7):
                    lathe(mat('leafy', '#3f8a4a', 0.9), [(0, 0), (0.13, 0.08), (0.16, 0.2), (0.07, 0.36), (0, 0.4)], x - ww * 0.4 + i * ww * 0.13, y0 + 0.42, 0.18, 7)
            if rnd.random() < 0.1:  # neon tracing the arch
                n = rnd.choice(NEON)
                pts = [(x + px, y0 + 0.28 + py, 0.1) for px, py in arch(ww + 0.32, wh + 0.2, wh * 0.62)]
                tube(mat('neon' + n, '#ffffff', 0.4, 0, n, 22), pts, 0.03)
    # piers between the bays: a copper fin on every other one
    for b in range(nb):
        x = b * bw
        for xx in ([x] if b else [0, W]):
            box(trim, xx, H / 2, -0.05, 0.3, H, 0.24, 0)
            if b % 2 == 0:
                box(copper, xx, H / 2, 0.1, 0.09, H, 0.42, 0)
    for k in range(2):  # a conduit running up
        x = (rnd.random() * 0.8 + 0.1) * W
        x = round(x / bw) * bw + 0.24
        box(steel, x % W, H / 2, 0.16, 0.07, H, 0.07, 0.02)
    bake_tile(f'neon{style}', W, H, 1024, ao=0.8, light_gain=0.0)


def glass():
    """10 x 9 m of the new city's glass: three floors of offices and homes behind clear bays, gold
    mullions, cream slabs with a carved frieze, planters on the ledges."""
    rnd = random.Random(5)
    W, H, nb, nf = 10.0, 9.0, 5, 3
    bw, fh = W / nb, H / nf
    cream = mat('cream', '#fbeedd', 0.7, vary=0.06)
    gold = mat('gold', '#f0bf52', 0.22, 1.0)
    box(mat('dark', '#24405c', 0.6), W / 2, H / 2, -1.2, W, H, 0.05, 0)
    blues = ['#9ad6f4', '#b4e4fa', '#86c8ec', '#c4ecfb', '#a2daf0']
    for f in range(nf):
        y = f * fh
        box(cream, W / 2, y + 0.2, -0.15, W, 0.4, 0.5, 0)
        box(gold, W / 2, y + 0.43, -0.15, W, 0.05, 0.56, 0)
        for i in range(20):  # the frieze: a row of small lotus arches
            hole = [(px, py + 0.06) for px, py in arch(0.32, 0.26, 0.1, 3)]
            plate(cream, [rect(0.5, 0.36), hole], (i + 0.5) * 0.5, y + 0.02, 0.35, 0.05, 0.01, 1)
        for b in range(nb):
            x = (b + 0.5) * bw
            c = blues[int(rnd.random() * len(blues))]
            op = rnd.random() < 0.16
            pane = mat('pane' + c, c, 0.05, 0.5)
            o = box(pane, x, y + fh / 2 + 0.22, -0.2, bw - 0.1, fh - 0.45, 0.04, 0)
            # each pane sits a hair out of true, so each catches the sky differently
            o.rotation_euler = ((rnd.random() - 0.5) * 0.035, (rnd.random() - 0.5) * 0.05, 0)
            box(gold, x, y + fh * 0.72, -0.17, bw, 0.05, 0.08, 0)
            if rnd.random() < 0.4:  # a lit room behind the lower half
                box(mat('homelight', '#ffe9bd', 0.3, 0.1, '#ffca78', 1.2), x, y + 1.15, -0.1, bw - 0.24, 1.1, 0.012, 0)
            if op:
                box(cream, x, y + 0.62, 0.0, bw - 0.1, 0.34, 0.42, 0.03)
                for i in range(9):
                    lathe(mat('leafy', '#4f9a45', 0.9, vary=0.3), [(0, 0), (0.15, 0.1), (0.2, 0.26), (0.09, 0.46), (0, 0.52)], x - bw * 0.42 + i * bw * 0.105, y + 0.72, 0.25, 7)
    for b in range(nb * 2 + 1):
        x = b * bw / 2
        if b % 2 == 0:
            box(gold, x, H / 2, -0.15, 0.1, H, 0.42, 0)
        else:
            box(gold, x, H / 2, -0.17, 0.045, H, 0.1, 0)
    bake_tile('glass', W, H, 1024, ao=0.6)


def haveli():
    """10 x 5 m of carved Jaipur sandstone: cusped arches with star screens, painted panels, lotus
    friezes and little columns, limewash lines as on the Hawa Mahal."""
    rnd = random.Random(9)
    W, H, nb = 10.0, 5.0, 4
    bw = W / nb
    stone = mat('stone', '#e59a86', 0.85, vary=0.16)
    deep = mat('deep', '#c4705e', 0.9, vary=0.16)
    lime = mat('lime', '#fff3e2', 0.8, vary=0.05)
    gold = mat('gold', '#f0bf52', 0.25, 1.0)
    box(mat('inside', '#7a3140', 0.9), W / 2, H / 2, -0.9, W, H, 0.05, 0)
    box(deep, W / 2, 0.22, -0.1, W, 0.44, 0.34, 0)
    box(lime, W / 2, 0.46, -0.1, W, 0.05, 0.4, 0)
    for b in range(nb):
        x = (b + 0.5) * bw
        ww, wh = 1.55, 2.7
        hole = [(px, py + 0.25) for px, py in arch(ww, wh, 1.6, 5)]
        plate(stone, [rect(bw, 3.35), hole], x, 0.5, -0.35, 0.35, 0.03)
        o1 = [(px, py + 0.25) for px, py in arch(ww + 0.26, wh + 0.17, 1.6, 5)]
        plate(lime, [o1, hole], x, 0.5, 0, 0.07, 0.02)
        # the screen in the arch: a jaali above, a window that opens below
        jaali(deep, ww + 0.1, wh, x, 0.75, -0.3, 0.08, 0.26, b % 2)
        box(mat('glowroom', '#ffd9a0', 0.8, 0, '#ffb25a', 1.3), x, 0.75 + wh / 2, -0.7, ww + 0.3, wh + 0.2, 0.02, 0)
        # slim columns either side with lotus capitals
        for sx in (-1, 1):
            cx = x + sx * (ww / 2 + 0.27)
            lathe(lime, [(0.13, 0), (0.13, 0.12), (0.08, 0.2), (0.095, 0.9), (0.07, 1.62), (0.14, 1.78), (0.15, 1.86), (0, 1.86)], cx, 0.52, 0.06, 14)
        # painted diamonds in the spandrels
        for sx in (-1, 1):
            c = mat('paint' + str((b + (sx > 0)) % 2), ['#1f8f8a', '#c8245e'][(b + (sx > 0)) % 2], 0.8)
            px, py = x + sx * 0.82, 3.42
            plate(c, [[(0.17, 0), (0, 0.24), (-0.17, 0), (0, -0.24)]], px, py, 0, 0.04, 0.01)
            plate(gold, [[(0.07, 0), (0, 0.1), (-0.07, 0), (0, -0.1)]], px, py, 0.03, 0.03, 0.008)
        box(deep, b * bw, 2.2, -0.05, 0.16, 3.4, 0.16, 0.02)
        if b == 0:
            box(deep, W, 2.2, -0.05, 0.16, 3.4, 0.16, 0.02)
    # the cornice: lime line, lotus-petal frieze, a deep sloping eave on brackets
    box(lime, W / 2, 3.9, -0.1, W, 0.08, 0.3, 0)
    for i in range(20):
        hole = [(px, py + 0.05) for px, py in arch(0.34, 0.36, 0.16, 3)]
        plate(stone, [rect(0.5, 0.5), hole], (i + 0.5) * 0.5, 3.95, 0, 0.1, 0.015, 1)
        box(deep, (i + 0.5) * 0.5, 4.2, -0.05, 0.5, 0.5, 0.06, 0)
        box(stone, (i + 0.5) * 0.5, 4.53, 0, 0.12, 0.2, 0.38, 0.03)
    box(gold, W / 2, 4.47, 0, W, 0.035, 0.14, 0)
    box(stone, W / 2, 4.7, -0.1, W, 0.14, 0.7, 0)
    box(lime, W / 2, 4.8, -0.1, W, 0.06, 0.78, 0)
    box(deep, W / 2, 4.92, -0.1, W, 0.18, 0.3, 0)
    for b in range(nb):
        for sx in (-1, 1):
            box(mat('uplight', '#ffd9a0', 0.8, 0, '#ff9a4a', 26), (b + 0.5) * bw + sx * 1.05, 0.5, 0.3, 0.3, 0.05, 0.1, 0)
    bake_tile('haveli', W, H, 1024, ao=0.7)


def frieze():
    """6 x 1 m: the Skyway's carved edge. Lotus arches between lime lines, a gold bead, a neon thread."""
    W, H = 6.0, 1.0
    stone = mat('stone', '#e59a86', 0.85, vary=0.16)
    deep = mat('deep', '#b9614f', 0.9, vary=0.16)
    lime = mat('lime', '#fff3e2', 0.8, vary=0.05)
    gold = mat('gold', '#f0bf52', 0.25, 1.0)
    box(deep, W / 2, H / 2, -0.2, W, H, 0.05, 0)
    n = 10
    for i in range(n):
        x = (i + 0.5) * W / n
        hole = [(px, py + 0.12) for px, py in arch(0.42, 0.56, 0.26, 3)]
        plate(stone, [rect(W / n, 0.78), hole], x, 0.1, -0.12, 0.12, 0.015)
        o1 = [(px, py + 0.12) for px, py in arch(0.5, 0.61, 0.26, 3)]
        plate(lime, [o1, hole], x, 0.1, 0, 0.03, 0.008)
        # a lotus in each arch
        for k in range(5):
            a = (k - 2) * 0.42
            pet = [(0.0, 0), (0.05, 0.11), (0, 0.27), (-0.05, 0.11)]
            pts = [(px * math.cos(a) + py * math.sin(a), -px * math.sin(a) + py * math.cos(a)) for px, py in pet]
            plate(gold if k == 2 else lime, [pts], x, 0.27, -0.14, 0.05 + 0.01 * (2 - abs(k - 2)), 0.008)
        lathe(gold, [(0, -0.035), (0.035, 0), (0, 0.035)], x + W / n / 2, 0.49, 0.01, 8)
    box(lime, W / 2, 0.05, -0.15, W, 0.1, 0.2, 0)
    box(gold, W / 2, 0.115, -0.15, W, 0.025, 0.19, 0)
    box(lime, W / 2, 0.93, -0.15, W, 0.09, 0.2, 0)
    box(gold, W / 2, 0.87, -0.15, W, 0.025, 0.19, 0)
    box(stone, W / 2, 0.985, -0.15, W, 0.03, 0.14, 0)
    box(mat('uplight', '#ffd9a0', 0.8, 0, '#ff8a5a', 5), W / 2, 0.02, 0.05, W, 0.03, 0.08, 0)
    bake_tile('frieze', W, H, 1536, ao=0.35)


def stone():
    """4 x 4 m of dressed ashlar, near white so any stone colour can tint it: long courses, soft worn
    edges, each block a little different in tone and depth"""
    rnd = random.Random(3)
    W = H = 4.0
    box(mat('joint', '#9b8f8a', 0.95), W / 2, H / 2, -0.2, W, H, 0.12, 0)
    course = [0.62, 0.38, 0.5, 0.62, 0.38, 0.62, 0.38, 0.5]
    y = 0
    for j, h in enumerate(course):
        n = 4 if j % 2 else 3
        off = (j * 0.37) % 1
        for i in range(n):
            w = W / n
            k = int(rnd.random() * 5)
            m = mat(f's{k}', ['#ffffff', '#f3ece6', '#fbf4ec', '#e9dfd8', '#f7e9df'][k], 0.82 + 0.03 * k, vary=0.14)
            x = (i + 0.5 + off) * w
            o = box(m, x, y + h / 2, -0.12, w - 0.022, h - 0.022, 0.12 + rnd.random() * 0.018, 0.022, 3)
            if x + w / 2 > W:  # wraps: the copies cover it
                pass
            o.rotation_euler = ((rnd.random() - 0.5) * 0.012, (rnd.random() - 0.5) * 0.008, 0)
        y += h
    bake_tile('stone', W, H, 1024, passes=('color', 'normal'), ao=0.14)


def dado():
    """6 x 1.5 m, for the foot of an indoor wall: a row of blind cusped arches, each with a lotus on a
    stem, between a plinth and a moulded gold rail. Near white, so each room can tint it."""
    W, H = 6.0, 1.5
    stone = mat('stone', '#f1e6dc', 0.8, vary=0.1)
    deep = mat('deep', '#c3aea2', 0.9, vary=0.12)
    lime = mat('lime', '#fffaf2', 0.7, vary=0.04)
    gold = mat('gold', '#f0bf52', 0.28, 1.0)
    box(deep, W / 2, H / 2, -0.2, W, H, 0.05, 0)
    n = 8
    bw = W / n
    for i in range(n):
        x = (i + 0.5) * bw
        hole = [(px, py + 0.12) for px, py in arch(0.52, 0.86, 0.5, 4)]
        plate(stone, [rect(bw, 1.12), hole], x, 0.2, -0.14, 0.14, 0.02)
        rim = [(px, py + 0.12) for px, py in arch(0.6, 0.92, 0.5, 4)]
        plate(lime, [rim, hole], x, 0.2, 0, 0.03, 0.01)
        # the flower on its stem, with a pair of leaves
        box(gold, x, 0.56, -0.15, 0.022, 0.4, 0.03, 0.006)
        for sx in (-1, 1):
            leaf = [(0, 0), (0.1, 0.07), (0.17, 0.2), (0.05, 0.13)]
            plate(lime, [[(sx * px, py) for px, py in (leaf if sx > 0 else leaf[::-1])]], x, 0.46, -0.15, 0.04, 0.008)
        for k in range(7):
            a = (k - 3) * 0.4
            pet = [(0.0, 0), (0.045, 0.1), (0, 0.24), (-0.045, 0.1)]
            pts = [(px * math.cos(a) + py * math.sin(a), -px * math.sin(a) + py * math.cos(a)) for px, py in pet]
            plate(gold if k == 3 else lime, [pts], x, 0.74, -0.15, 0.06 + 0.012 * (3 - abs(k - 3)), 0.01)
        lathe(gold, [(0, -0.045), (0.045, 0), (0, 0.045)], x + bw / 2, 1.08, 0.01, 8)
    box(stone, W / 2, 0.1, -0.15, W, 0.2, 0.22, 0)
    box(gold, W / 2, 0.215, -0.15, W, 0.025, 0.2, 0)
    box(gold, W / 2, 1.335, -0.15, W, 0.025, 0.19, 0)
    box(lime, W / 2, 1.42, -0.15, W, 0.14, 0.24, 0)
    bake_tile('dado', W, H, 1536, passes=('color', 'normal', 'orm'), ao=0.3)


def panel():
    """4 x 4 m of studio wall: dark panels with chamfered joints, screens of hexagon jali and thin lines
    of white light, which each room tints its own colour"""
    W = H = 4.0
    skin = mat('skin', '#46536e', 0.55, 0.35, vary=0.08)
    skin2 = mat('skin2', '#38445d', 0.5, 0.35, vary=0.08)
    back = mat('back', '#161d2e', 0.9)
    line = mat('line', '#ffffff', 0.5, 0, '#ffffff', 7)
    dim = mat('dim', '#dfe6ff', 0.6, 0, '#ffffff', 1.1)
    trim = mat('trim', '#8b9ac0', 0.3, 0.9)
    box(back, W / 2, H / 2, -0.3, W, H, 0.05, 0)
    g = 0.045
    # (x, y, w, h, kind) on a 4 x 4 grid that joins up with itself
    cells = [(0, 0, 2, 1, 'p'), (2, 0, 1, 2, 'j'), (3, 0, 1, 1, 'q'), (0, 1, 1, 2, 'q'), (1, 1, 1, 1, 'v'), (3, 1, 1, 2, 'p'),
             (1, 2, 2, 1, 'p'), (0, 3, 1, 1, 'v'), (1, 3, 1, 1, 'q'), (2, 3, 2, 1, 'h')]
    for cx, cy, cw, ch, kind in cells:
        x, y, w, h = cx + cw / 2, cy + ch / 2, cw - g, ch - g
        if kind in 'pq':
            box(skin if kind == 'p' else skin2, x, y, -0.2, w, h, 0.2 if kind == 'p' else 0.16, 0.03, 3)
            for sx in (-1, 1):
                for sy in (-1, 1):
                    lathe(trim, [(0, 0.0), (0.022, 0), (0.018, 0.012), (0, 0.014)], x + sx * (w / 2 - 0.09), y + sy * (h / 2 - 0.09), 0.0 if kind == 'p' else -0.04, 8)
        elif kind == 'v':  # louvres
            for k in range(7):
                box(skin2, x, cy + (k + 0.5) * ch / 7, -0.18, w, ch / 7 - 0.04, 0.14, 0.02, 2)
        elif kind == 'h':  # a recessed strip of light
            box(skin, x, y + 0.27, -0.2, w, h / 2 - 0.05, 0.2, 0.03, 3)
            box(skin, x, y - 0.27, -0.2, w, h / 2 - 0.05, 0.2, 0.03, 3)
            box(line, x, y, -0.2, w - 0.1, 0.035, 0.06, 0.004)
        else:  # a jali of hexagons, softly lit behind
            box(dim, x, y, -0.25, w, h, 0.02, 0)
            holes = []
            r = 0.115
            for j in range(-6, 7):
                for i in range(-4, 5):
                    hx = (i + (j % 2) / 2) * r * 2.05
                    hy = j * r * 1.78
                    if abs(hx) < w / 2 - 0.13 and abs(hy) < h / 2 - 0.13:
                        holes.append([(hx + r * 0.82 * math.cos(math.pi / 6 + k * math.pi / 3), hy + r * 0.82 * math.sin(math.pi / 6 + k * math.pi / 3)) for k in range(6)])
            plate(skin2, [[(px, py + h / 2) for px, py in p] for p in ([[(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]] + holes)], x, y - h / 2, -0.16, 0.12, 0.012)
    bake_tile('panel', W, H, 1024, passes=('color', 'normal', 'orm', 'light'), ao=0.2)


def buti():
    """2 x 2 m of polished lime plaster with a Sanganeri block-print sprig in low relief, set in a
    half-drop repeat. The gilding is also its light map, so it still glints on a dark wall."""
    W = H = 2.0
    wall = mat('wall', '#f4ece4', 0.62, vary=0.07)
    leaf = mat('leaf', '#fffdf8', 0.5, vary=0.03)
    gold = mat('gold', '#f0bf52', 0.28, 1.0, '#ffc46a', 1.0)
    box(wall, W / 2, H / 2, -0.2, W, H, 0.2, 0)
    def sprig(x, y, s):
        for k in range(5):
            a = (k - 2) * 0.55
            pet = [(0, 0), (0.05, 0.075), (0, 0.17), (-0.05, 0.075)]
            plate(leaf if k != 2 else gold, [[(s * (px * math.cos(a) + py * math.sin(a)), s * (-px * math.sin(a) + py * math.cos(a))) for px, py in pet]], x, y + 0.02 * s, 0, 0.012 + 0.003 * (2 - abs(k - 2)), 0.004)
        lathe(gold, [(0, -0.026 * s), (0.026 * s, 0), (0, 0.026 * s)], x, y + 0.015 * s, 0.008, 8)
        box(gold, x, y - 0.12 * s, 0, 0.012 * s, 0.22 * s, 0.01, 0.002)
        for sx in (-1, 1):
            lf = [(0, 0), (0.06, 0.035), (0.12, 0.12), (0.035, 0.075)]
            plate(leaf, [[(sx * px * s, py * s) for px, py in (lf if sx > 0 else lf[::-1])]], x, y - 0.2 * s, 0, 0.012, 0.004)
    for i in range(4):
        for j in range(2):
            sprig(0.25 + i * 0.5, 0.27 + j * 1.0 + (0.5 if i % 2 else 0), 1.0)
            lathe(gold, [(0, -0.017), (0.017, 0), (0, 0.017)], 0.25 + i * 0.5, 0.27 + j * 1.0 + (0 if i % 2 else 0.5), 0.0, 8)
    bake_tile('buti', W, H, 768, ao=0.05)


# ---------- the rose city: carved sandstone, green copper, shops (src/rose.js) ----------

def bangla(m, x, y, z, w, h, d, ribs=14):
    """the curved Bengal roof over a jharokha, half sunk in the wall"""
    lathe(m, [(0.52 * w, 0), (0.56 * w, 0.05 * h), (0.5 * w, 0.16 * h), (0.47 * w, 0.34 * h), (0.38 * w, 0.6 * h), (0.22 * w, 0.84 * h), (0.06 * w, 0.97 * h), (0.02 * w, 1.0 * h), (0.035 * w, 1.1 * h), (0, 1.3 * h)], x, y, z, 40, d / (0.52 * w), 'Y', ribs, 0.06)


def rose_wall(name, seed, C):
    """10 x 14 m: four floors of a Jaipur townhouse wall, all one stone as the old city is: cusped arches,
    star screens, arcaded balconies, little domed bays, a bracketed eave over every floor"""
    rnd = random.Random(seed)
    W, H, nb, nf = 10.0, 14.0, 4, 4
    bw, fh = W / nb, H / nf
    stone = mat('stone', C['stone'], 0.86, C.get('metal', 0), vary=0.2)
    pale = mat('pale', C['pale'], 0.84, C.get('metal', 0), vary=0.16)
    deep = mat('deep', C['deep'], 0.9, C.get('metal', 0), vary=0.2)
    wood = mat('wood', C['wood'], 0.7, vary=0.2)
    dark = mat('dark', '#3a1c1e', 0.95)
    lit = mat('lit', '#ffd9a0', 0.8, 0, '#ffa648', 1.5)
    dim = mat('dim', '#7a4a3a', 0.9, 0, '#ff9440', 0.35)
    leaf = mat('leaf', '#4f8a3a', 0.9, vary=0.35)
    pink = mat('bloom', '#d0337e', 0.9, vary=0.3)
    box(dark, W / 2, H / 2, -1.0, W, H, 0.05, 0)
    kinds = C['floors']
    for f in range(nf):
        y = f * fh
        kind = kinds[f]
        # the floor's own base course and the eave over it
        box(stone, W / 2, y + 0.16, -0.3, W, 0.32, 0.36, 0.01)
        box(pale, W / 2, y + 0.34, -0.3, W, 0.06, 0.42, 0.01)
        for i in range(24):
            hole = [(px, py + 0.04) for px, py in arch(0.26, 0.2, 0.08, 3)]
            plate(stone, [rect(W / 24, 0.28), hole], (i + 0.5) * W / 24, y + 0.02, 0.05, 0.04, 0.008, 0)
        ey = y + fh - 0.42
        box(deep, W / 2, ey + 0.1, -0.3, W, 0.2, 0.5, 0.01)
        for i in range(20):
            box(stone, (i + 0.5) * W / 20, ey + 0.13, 0.1, 0.13, 0.26, 0.36, 0.03, 1)
        o = box(pale, W / 2, ey + 0.32, -0.3, W, 0.08, 0.98, 0.012)
        o.rotation_euler.x = 0.1
        box(stone, W / 2, ey + 0.4, -0.3, W, 0.05, 0.5, 0)
        for b in range(nb):
            x = (b + 0.5) * bw
            k = kind[b % len(kind)]
            top = 2.68
            room = lit if rnd.random() < C.get('lit', 0.34) else (dim if rnd.random() < 0.4 else None)
            if k == 'j':  # a tall star screen in a cusped arch, two slim panels beside it
                hole = [(px, py + 0.12) for px, py in arch(1.25, 2.3, 1.25, 5)]
                sl = [rect(0.3, 1.5, sx * 0.93, 0.35) for sx in (-1, 1)]
                plate(stone, [rect(bw, top), hole] + sl, x, y + 0.37, -0.3, 0.3, 0.02)
                plate(pale, [[(px, py + 0.12) for px, py in arch(1.45, 2.44, 1.25, 5)], hole], x, y + 0.37, 0, 0.06, 0.015)
                jaali(pale, 1.3, 2.3, x, y + 0.5, -0.2, 0.07, 0.21, b % 2)
                for sx in (-1, 1):
                    jaali(stone, 0.32, 1.52, x + sx * 0.93, y + 0.71, -0.2, 0.06, 0.16, 1)
                box(stone, x, y + 1.2, -0.12, 0.62, 0.9, 0.08, 0.015)
                box(wood, x, y + 1.2, -0.1, 0.48, 0.76, 0.08, 0.01)
                box(dark if not room else room, x, y + 1.2, -0.01, 0.3, 0.6, 0.0, 0)
                if room:
                    box(room, x, y + 1.6, -0.5, 1.4, 2.4, 0.02, 0)
            elif k == 'w':  # an arched window with louvred shutters, stone balcony below
                hole = [(px, py + 0.55) for px, py in arch(1.1, 1.85, 1.1, 4)]
                plate(stone, [rect(bw, top), hole], x, y + 0.37, -0.3, 0.3, 0.02)
                plate(pale, [[(px, py + 0.55) for px, py in arch(1.34, 2.0, 1.1, 4)], hole], x, y + 0.37, 0, 0.09, 0.02)
                box(room or dark, x, y + 1.9, -0.42, 1.3, 2.1, 0.02, 0)
                for sx in (-1, 1):
                    if rnd.random() < 0.7:
                        box(wood, x + sx * 0.29, y + 1.5, -0.24, 0.5, 1.12, 0.05, 0.01)
                        for q in range(7):
                            box(wood, x + sx * 0.29, y + 1.05 + q * 0.15, -0.2, 0.4, 0.08, 0.05, 0.01, 1)
                box(wood, x, y + 2.12, -0.24, 1.1, 0.07, 0.07, 0)
                box(pale, x, y + 0.84, 0, 1.5, 0.1, 0.36, 0.02)
                if rnd.random() < 0.5:
                    for q in range(9):
                        lathe(pink if rnd.random() < 0.4 else leaf, [(0, 0), (0.1, 0.05), (0.13, 0.15), (0.07, 0.27), (0, 0.3)], x - 0.62 + q * 0.155, y + 0.9 + rnd.random() * 0.05, 0.2, 7)
                for sx in (-1, 1):
                    box(deep, x + sx * 0.98, y + 1.75, -0.03, 0.3, 1.9, 0.07, 0.03)
                    plate(stone, [[(px, py) for px, py in arch(0.22, 1.5, 1.25, 3)]], x + sx * 0.98, y + 0.95, 0.03, 0.04, 0.01)
            elif k == 'a':  # an open gallery: three little arches on columns, a pierced rail
                ow = bw / 3
                hs = [[(px + (q - 1) * ow * 0.94, py + 0.02) for px, py in arch(ow * 0.8, 2.25, 1.6, 3)] for q in range(3)]
                plate(stone, [rect(bw, top)] + hs, x, y + 0.37, -0.12, 0.16, 0.012)
                box(deep, x, y + 1.7, -0.75, bw, 2.7, 0.04, 0)
                if room:
                    plate(room, [arch(0.8, 1.9, 1.2, 4)], x, y + 0.4, -0.7, 0.03, 0.005)
                else:
                    plate(wood, [arch(0.8, 1.9, 1.2, 4)], x, y + 0.4, -0.7, 0.03, 0.005)
                for q in range(4):
                    lathe(pale, [(0.1, 0), (0.1, 0.1), (0.06, 0.16), (0.075, 0.8), (0.055, 1.4), (0.11, 1.52), (0.12, 1.6), (0, 1.6)], x + (q - 1.5) * ow * 0.94, y + 0.37, 0.06, 12)
                jaali(pale, bw - 0.1, 0.72, x, y + 0.38, 0.1, 0.07, 0.2, b % 2)
                box(pale, x, y + 1.13, 0.05, bw, 0.08, 0.18, 0.02)
            elif k == 'd':  # a small domed bay standing out of the wall
                plate(stone, [rect(bw, top)], x, y + 0.37, -0.3, 0.3, 0.02)
                lathe(deep, [(0.05, 0), (0.3, 0.12), (0.62, 0.34), (0.78, 0.42), (0, 0.42)], x, y + 0.4, 0, 24, 0.5)
                box(pale, x, y + 0.86, 0, 1.66, 0.08, 0.5, 0.02)
                hole = [(px, py + 0.3) for px, py in arch(0.62, 0.95, 0.5, 3)]
                plate(stone, [rect(1.5, 1.32), hole, rect(0.24, 0.8, -0.55, 0.32), rect(0.24, 0.8, 0.55, 0.32)], x, y + 0.9, 0.3, 0.1, 0.012)
                box(stone, x, y + 1.56, 0, 1.5, 1.32, 0.26, 0.01)
                box(room or dark, x, y + 1.62, 0.262, 1.36, 1.1, 0.01, 0)
                for sx in (-1, 1):
                    jaali(pale, 0.26, 0.82, x + sx * 0.55, y + 1.21, 0.3, 0.05, 0.13, 1)
                jaali(pale, 0.64, 0.5, x, y + 1.18, 0.3, 0.05, 0.16, 0)
                box(pale, x, y + 2.26, 0, 1.8, 0.07, 0.6, 0.02)
                bangla(stone, x, y + 2.28, 0, 1.6, 0.5, 0.42)
                for sx in (-1, 1):
                    box(deep, x + sx * 1.02, y + 1.7, -0.03, 0.26, 1.7, 0.06, 0.02)
        for b in range(nb):  # flat pilasters between the bays
            for xx in ((0, W) if b == 0 else (b * bw,)):
                box(stone, xx, y + 1.7, -0.1, 0.2, 2.7, 0.22, 0.03)
                box(pale, xx, y + 2.86, -0.1, 0.3, 0.12, 0.3, 0.02)
    bake_tile(name, W, H, 1024, ao=0.75)


ROSE = dict(stone='#cf7f6d', pale='#e2a08c', deep='#a9574a', wood='#6d4334', floors=['ja', 'wd', 'aajj', 'dw'], lit=0.34)
VERDI = dict(stone='#5d8f79', pale='#7fae95', deep='#3f6b5a', wood='#8a4b32', floors=['aj', 'wj', 'jjaa', 'wd'], lit=0.4)


def bazaar():
    """10 x 5 m of street front: four shops under cusped arches, their goods and lamps inside, one shuttered,
    a painted board over each (the names go on in the game), a deep eave"""
    rnd = random.Random(21)
    W, H, nb = 10.0, 5.0, 4
    bw = W / nb
    stone = mat('stone', '#cf7f6d', 0.86, vary=0.2)
    pale = mat('pale', '#e2a08c', 0.84, vary=0.16)
    deep = mat('deep', '#a9574a', 0.9, vary=0.2)
    wood = mat('wood', '#6d4334', 0.75, vary=0.2)
    dark = mat('dark', '#3a1c1e', 0.95)
    steel = mat('steel', '#8a8f8c', 0.5, 0.4, vary=0.12)
    warm = mat('warm', '#e8b27a', 0.9, 0, '#ff9c4a', 0.8)
    bulb = mat('bulb', '#fff1cf', 0.5, 0, '#ffc070', 14)
    box(dark, W / 2, H / 2, -1.5, W, H, 0.05, 0)
    cloth = ['#c8245e', '#e8862a', '#2a8f86', '#e2b33c', '#7a3f9a', '#2f6fb0', '#d9503a', '#3f8f4a', '#f0d9c0']
    box(deep, W / 2, 0.14, -0.3, W, 0.28, 0.6, 0.02)
    for b in range(nb):
        x = (b + 0.5) * bw
        ww = 2.0
        hole = [(px, py) for px, py in arch(ww, 3.0, 1.9, 5)]
        plate(stone, [rect(bw, 3.62), hole], x, 0.28, -0.3, 0.3, 0.03)
        plate(pale, [arch(ww + 0.24, 3.15, 1.9, 5), hole], x, 0.28, 0, 0.07, 0.02)
        for sx in (-1, 1):
            lathe(pale, [(0.17, 0), (0.17, 0.2), (0.1, 0.32), (0.125, 1.0), (0.09, 1.72), (0.18, 1.9), (0.19, 2.0), (0, 2.0)], x + sx * (ww / 2 + 0.13), 0.28, 0.04, 14)
        if b == 2:  # shutter down
            for q in range(26):
                box(steel, x, 0.34 + q * 0.12, -0.24, ww + 0.1, 0.1, 0.05, 0.02, 1)
            continue
        box(warm, x, 1.8, -1.2, bw, 3.4, 0.03, 0)
        for q in range(4):  # shelves of goods
            sy = 0.9 + q * 0.6
            box(wood, x, sy, -1.15, ww + 0.2, 0.06, 0.4, 0)
            xx = x - ww / 2
            while xx < x + ww / 2:
                w = 0.1 + rnd.random() * 0.16
                c = cloth[int(rnd.random() * len(cloth))]
                if b == 0:
                    box(mat('c' + c, c, 0.85), xx, sy + 0.16, -1.05, w, 0.22 + rnd.random() * 0.12, 0.24, 0.02, 1)
                else:
                    lathe(mat('c' + c, c, 0.6), [(0.03, 0), (w * 0.55, 0.07), (w * 0.6, 0.16), (w * 0.3, 0.26), (w * 0.34, 0.3), (0, 0.3)], xx, sy + 0.03, -0.92, 10)
                xx += w + 0.05
        if b in (0, 3):  # hung cloth at the front
            for q in range(6):
                c = cloth[(q * 3 + b) % len(cloth)]
                o = box(mat('c' + c, c, 0.85, vary=0.12), x - 0.75 + q * 0.3, 2.05, -0.55, 0.26, 1.1 + (q % 3) * 0.16, 0.05, 0.02, 1)
        else:  # a counter with baskets
            for q in range(4):
                c = ['#e8862a', '#d9503a', '#e2b33c', '#3f8f4a'][q]
                lathe(wood, [(0.12, 0), (0.2, 0.16), (0.22, 0.18), (0, 0.18)], x - 0.7 + q * 0.46, 0.72, -0.2, 12)
                lathe(mat('c' + c, c, 0.85, vary=0.2), [(0.2, 0), (0.12, 0.12), (0, 0.18)], x - 0.7 + q * 0.46, 0.88, -0.2, 12)
        box(wood, x, 0.52, -0.5, ww, 0.44, 0.5, 0.02)
        for q in (-0.5, 0.5):
            lathe(bulb, [(0, 0), (0.07, 0.06), (0, 0.14)], x + q, 2.66, -0.45, 8)
    box(deep, W / 2, 4.22, -0.2, W, 0.62, 0.24, 0.02)
    for i in range(20):
        box(stone, (i + 0.5) * W / 20, 4.52, 0, 0.13, 0.28, 0.42, 0.03, 1)
    box(pale, W / 2, 4.74, -0.2, W, 0.1, 0.9, 0.02)
    box(stone, W / 2, 4.9, -0.2, W, 0.2, 0.5, 0.01)
    bake_tile('bazaar', W, H, 1024, ao=0.8)


ALL = {'rose': lambda: rose_wall('rose', 5, ROSE), 'verdi': lambda: rose_wall('verdi', 8, VERDI), 'bazaar': bazaar, 'dado': dado, 'panel': panel, 'buti': buti, 'stone': stone, 'neon0': lambda: neon_tower(11, 0), 'neon1': lambda: neon_tower(29, 1), 'glass': glass, 'haveli': haveli, 'frieze': frieze}
if __name__ == '__main__':
    for n in (sys.argv[1:] or ALL):
        reset()
        ALL[n]()
        print('BAKED', n, flush=True)
