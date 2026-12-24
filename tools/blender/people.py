"""The city's people, sculpted as smooth solids (signed distance fields) and meshed: a body per outfit and
build, heads with real faces, hair, beards. Everything is modelled on the game's own skeleton
(src/charbody.js), arms and legs a little apart; every point knows which bones carry it, how sheltered it
is, and which of the person's colours it wears.
Run: python people.py [only-this-part] -> public/assets/city/people.bin
Needs numpy, scikit-image, fast-simplification."""
import sys, os, math, json, struct, time
import numpy as np
from skimage.measure import marching_cubes
import gzip
import fast_simplification as fs

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../public/assets/city/people.bin'))
F = np.float32
A_ARM, A_LEG = math.radians(27), math.radians(7)  # the modelling pose
WAIST, CHEST, NECK, HEADY, HEADZ = 0.95, 1.17, 1.54, 1.715, 0.008
SH = dict(m=0.214, f=0.188)
SHY, SHZ = 1.445, -0.006
HX = dict(m=0.088, f=0.084)
HIPY, KNEE, ANKLE = 0.92, 0.44, 0.43
ELB, WRI = 0.30, 0.255
Z = {n: i for i, n in enumerate('skin top outer pants shoes accent hair beard white iris dark glint sole belt metal lining lip knit'.split())}


# ---------- small maths ----------
def V(*a): return np.array(a, F)
def ln(q): return np.sqrt((q * q).sum(-1))
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
def bump(x, c, w): return np.exp(-((x - c) / w) ** 2)
def mir(p):
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    return q


def ell(p, c, r):
    q = (p - V(*c)) / V(*r)
    k0 = ln(q)
    k1 = ln(q / V(*r))
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def cone(p, a, b, ra, rb):
    a, b = V(*a), V(*b)
    d = b - a
    t = np.clip(((p - a) * d).sum(-1) / (d * d).sum(), 0, 1)
    return ln(p - a - t[..., None] * d) - (ra + (rb - ra) * t)


def tube3(p, a, m, b, ra, rm, rb):
    return np.minimum(cone(p, a, m, ra, rm), cone(p, m, b, rm, rb))


def rbox(p, c, h, r):
    q = np.abs(p - V(*c)) - V(*h) + r
    return ln(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r


def rings(p, R, power=2.0):
    """a stack of ovals [y, rx, rz, cz]"""
    R = np.array([list(r[:4]) + [0] * (4 - len(r)) for r in R], F)
    y = p[..., 1]
    rx, rz, cz = (np.interp(y, R[:, 0], R[:, i]).astype(F) for i in (1, 2, 3))
    qx, qz = np.abs(p[..., 0]) / rx, np.abs(p[..., 2] - cz) / rz
    k0 = (qx ** power + qz ** power) ** (1 / power)
    k1 = np.sqrt((qx / rx) ** 2 + (qz / rz) ** 2) / np.maximum(np.sqrt(qx ** 2 + qz ** 2), 1e-6)
    d = (k0 - 1) / np.maximum(k1, 1e-6) * np.where(k0 < 1, 1, 1)
    return np.maximum(d, np.maximum(R[0, 0] - y, y - R[-1, 0]))


def smooth_rings(R, n=40):
    from scipy.interpolate import PchipInterpolator
    R = np.array([list(r[:4]) + [0] * (4 - len(r)) for r in R], float)
    y = np.linspace(R[0, 0], R[-1, 0], n)
    return np.stack([y] + [PchipInterpolator(R[:, 0], R[:, i])(y) for i in (1, 2, 3)], 1)


_rng = np.random.default_rng(7)
_lat = _rng.random((32, 32, 32)).astype(F)
def noise(p, f, seed=0):
    q = p * f + seed * 7.31
    i = np.floor(q).astype(int)
    t = q - i
    t = t * t * (3 - 2 * t)
    o = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (t[..., 0] if dx else 1 - t[..., 0]) * (t[..., 1] if dy else 1 - t[..., 1]) * (t[..., 2] if dz else 1 - t[..., 2])
                o = o + w * _lat[(i[..., 0] + dx) % 32, (i[..., 1] + dy) % 32, (i[..., 2] + dz) % 32]
    return (o * 2 - 1).astype(F)


# ---------- limb frames ----------
def rotz(p, a):
    c, s = math.cos(a), math.sin(a)
    q = p.copy()
    q[..., 0] = c * p[..., 0] + s * p[..., 1]
    q[..., 1] = -s * p[..., 0] + c * p[..., 1]
    return q


def arm(p, sex):  # to the right arm's frame: y runs down it
    return rotz(mir(p) - V(SH[sex], SHY, SHZ), A_ARM)


def leg(p, sex):
    return rotz(mir(p) - V(HX[sex], HIPY, 0), A_LEG)


def prof(y, knots):
    k = np.array(knots, F)[::-1]
    return np.interp(y, k[:, 0], k[:, 1]).astype(F)


def limb(q, knots, y0, y1, ox=None, oz=None, flat=1.0):
    y = q[..., 1]
    x = q[..., 0] - (prof(y, ox) if ox else 0)
    z = (q[..., 2] - (prof(y, oz) if oz else 0)) / flat
    d = np.sqrt(x * x + z * z) - prof(y, knots)
    return smax(d, np.maximum(y - y1, y0 - y), 0.012)


# ---------- the bare body ----------
TORSO = dict(
    m=smooth_rings([[0.74, 0.150, 0.105, -0.010], [0.82, 0.163, 0.112, -0.012], [0.90, 0.162, 0.112, -0.008], [0.97, 0.150, 0.103, -0.002], [1.04, 0.147, 0.102, 0.004], [1.12, 0.156, 0.108, 0.008], [1.20, 0.168, 0.114, 0.008], [1.29, 0.176, 0.116, 0.004], [1.37, 0.170, 0.108, -0.004], [1.44, 0.140, 0.092, -0.012], [1.49, 0.095, 0.076, -0.016], [1.53, 0.055, 0.055, -0.016]]),
    f=smooth_rings([[0.74, 0.150, 0.106, -0.012], [0.82, 0.170, 0.114, -0.014], [0.89, 0.166, 0.110, -0.012], [0.96, 0.140, 0.095, -0.004], [1.03, 0.122, 0.086, 0.002], [1.10, 0.126, 0.088, 0.004], [1.18, 0.140, 0.095, 0.004], [1.26, 0.150, 0.099, 0.002], [1.34, 0.150, 0.095, -0.004], [1.41, 0.132, 0.082, -0.010], [1.47, 0.090, 0.066, -0.014], [1.52, 0.050, 0.048, -0.014]]))
ARMR = dict(
    m=[[0.05, 0.040], [0.0, 0.056], [-0.06, 0.055], [-0.14, 0.050], [-0.22, 0.044], [-0.28, 0.040], [-0.31, 0.039], [-0.36, 0.043], [-0.42, 0.038], [-0.50, 0.029], [-0.555, 0.026], [-0.58, 0.026]],
    f=[[0.05, 0.034], [0.0, 0.047], [-0.06, 0.045], [-0.14, 0.041], [-0.22, 0.037], [-0.28, 0.034], [-0.31, 0.033], [-0.36, 0.036], [-0.42, 0.032], [-0.50, 0.025], [-0.555, 0.0225], [-0.58, 0.0225]])
LEGR = dict(
    m=[[0.06, 0.058], [0.0, 0.080], [-0.08, 0.086], [-0.18, 0.080], [-0.30, 0.066], [-0.40, 0.056], [-0.44, 0.055], [-0.50, 0.052], [-0.57, 0.056], [-0.65, 0.052], [-0.75, 0.040], [-0.83, 0.034], [-0.88, 0.036]],
    f=[[0.06, 0.056], [0.0, 0.079], [-0.08, 0.085], [-0.18, 0.077], [-0.30, 0.061], [-0.40, 0.050], [-0.44, 0.048], [-0.50, 0.046], [-0.57, 0.050], [-0.65, 0.046], [-0.75, 0.035], [-0.83, 0.030], [-0.88, 0.032]])
LEGZ = [[0.06, 0.0], [-0.2, 0.006], [-0.40, 0.006], [-0.46, 0.002], [-0.58, -0.012], [-0.72, -0.006], [-0.88, 0.0]]
ARMZ = [[0.05, 0.0], [-0.3, 0.0], [-0.42, 0.004], [-0.58, 0.004]]


def neck(p, sex):
    r = 0.0535 if sex == 'm' else 0.0445
    q = mir(p)
    d = cone(p, (0, 1.47, -0.020), (0, 1.665, 0.004), r * 1.10, r)
    # the cords that run from behind the ear to the collarbones
    d = smin(d, cone(q, (0.050, 1.655, -0.012), (0.014, 1.492, 0.032), 0.013, 0.010), 0.022)
    if sex == 'm':
        d = smin(d, ell(p, (0, 1.598, 0.050), (0.009, 0.016, 0.010)), 0.014)
    return d


def torso(p, sex):
    q = mir(p)
    d = rings(p, TORSO[sex], 2.35)
    s = SH[sex]
    # shoulders: collarbone line, trapezius, chest
    d = smin(d, cone(q, (0.03, 1.475, -0.026), (s - 0.026, SHY - 0.006, -0.012), 0.048 if sex == 'm' else 0.039, 0.040 if sex == 'm' else 0.033), 0.055)
    d = smin(d, cone(q, (0.030, 1.555, -0.024), (s * 0.70, 1.446, -0.024), 0.028, 0.022), 0.040)
    if sex == 'm':
        d = smin(d, ell(q, (0.078, 1.325, 0.062), (0.082, 0.062, 0.048)), 0.035)
    else:
        d = smin(d, ell(q, (0.068, 1.290, 0.070), (0.062, 0.060, 0.056)), 0.026)
    # seat
    d = smin(d, ell(q, (0.078, 0.850, -0.052), (0.082, 0.088, 0.078)), 0.03)
    return d


def armS(p, sex):
    a = arm(p, sex)
    return limb(a, ARMR[sex], -0.575, 0.03, oz=ARMZ, flat=1.0)


def legS(p, sex):
    return limb(leg(p, sex), LEGR[sex], -0.88, 0.05, oz=LEGZ)


def hand(p, sex):
    u = 0.96 if sex == 'm' else 0.85
    q = (arm(p, sex) + V(0, 0.555, 0)) / u
    # palm, thin across x; the thumb side is +z
    d = rbox(q, (0, -0.046, 0.003), (0.0145, 0.044, 0.038), 0.013)
    d = smin(d, cone(q, (0, 0.02, 0.002), (0, -0.02, 0.002), 0.024, 0.024), 0.020)
    d = smin(d, ell(q, (-0.006, -0.036, 0.022), (0.014, 0.030, 0.018)), 0.012)
    L = [0.066, 0.074, 0.069, 0.054]
    for k in range(4):
        z = 0.030 - k * 0.0185
        y0 = -0.084 + (0.004 if k in (0, 3) else 0) - (0.006 if k == 3 else 0) * -1
        m = (-0.004, y0 - L[k] * 0.52, z * 1.04)
        e = (-0.012, y0 - L[k], z * 1.02)
        d = smin(d, tube3(q, (0, y0, z), m, e, 0.0096, 0.0088, 0.0076), 0.0045)
    d = smin(d, tube3(q, (-0.004, -0.020, 0.030), (-0.010, -0.052, 0.050), (-0.013, -0.080, 0.054), 0.0135, 0.0108, 0.0088), 0.010)
    return d * u


def skinBody(p, sex):
    d = level(smin(torso(p, sex), armS(p, sex), 0.030), p, sex)
    d = smin(d, hand(p, sex), 0.008)
    d = smin(d, legS(p, sex), 0.030)
    return smin(d, neck(p, sex), 0.030)


# ---------- folds ----------
def folds(y, phi, p, at, seed, amp, freq=62, tilt=1.5):
    """creases gathering round the heights in `at` [(y, spread, strength)]"""
    n = noise(p, 13, seed)
    f = 0.5 + 0.5 * np.sin(y * freq * 2 + tilt * np.sin(phi + seed) * 2.0 + n * 3.0)
    w = 0
    for c, s, k in at:
        w = w + k * bump(y, c, s)
    return amp * (f ** 1.6 - 0.45) * w + amp * 0.35 * noise(p, 21, seed + 3)


def side(p):  # +1 / -1 noise seed per side so left and right crease differently
    return np.where(p[..., 0] > 0, 1.7, 0.0)


# ---------- garments ----------
def trousers(p, sex, slim=0.0, wide=1.0, hem=-0.845, top=0.965, ease=0.012):
    q = leg(p, sex)
    phi = np.arctan2(q[..., 0], q[..., 2]) + side(p)
    y = q[..., 1]
    base = LEGR[sex]
    kn = [[a, r + ease] for a, r in base]
    if not slim:  # a straight leg below the knee
        kn = [[a, max(r + ease, (0.0655 if sex == 'm' else 0.059) * wide * (1 if a > -0.6 else 0.98)) if a < -0.2 else (r + ease) * (1 + (wide - 1) * 0.5)] for a, r in kn]
    L = limb(q, kn, hem, 0.05, oz=[[a, z * (1 if slim else 0.45)] for a, z in LEGZ])
    L = L - folds(y, phi, p, [(-0.44, 0.07, 1.0), (hem + 0.035, 0.05, 1.3 if not slim else 1.7), (-0.03, 0.06, 0.7), (-0.25, 0.12, 0.25)], 2, 0.0042)
    if not slim:  # pressed crease down the front
        L = L - 0.0025 * np.exp(-(np.arctan2(q[..., 0], np.abs(q[..., 2])) / 0.16) ** 2) * ss(-0.02, -0.12, y)
    t = torso(p, sex) - ease * 0.9
    d = smin(L, t, 0.034)
    d = np.maximum(d, p[..., 1] - top)
    # hollow at the ankle
    inner = limb(q, [[a, r - 0.007] for a, r in kn], hem - 0.05, hem + 0.022)
    return np.maximum(d, -inner)


def sleeve(p, sex, end, ease, cuff=None, seed=5, puff=0.0):
    a = arm(p, sex)
    y = a[..., 1]
    phi = np.arctan2(a[..., 0], a[..., 2]) + side(p)
    kn = [[c, max(r + ease, 0.0) + puff * bump(c, -0.03, 0.07)] for c, r in ARMR[sex]]
    if end < -0.4:
        kn = [[c, max(r, (0.047 if sex == 'm' else 0.041) + ease)] for c, r in kn]
    d = limb(a, kn, end, 0.045)
    f = folds(y, phi, p, [(-0.30, 0.065, 1.0), (end + 0.03, 0.045, 0.9 if end < -0.4 else 0.4), (-0.06, 0.05, 0.6), (-0.19, 0.06, 0.4)], seed, 0.0046)
    d = d - f
    inner = limb(a, [[c, r - 0.009] for c, r in kn], end - 0.05, end + 0.02)
    return np.maximum(d, -inner)


def level(d, p, sex, ease=0.0):
    """the line of the shoulders: a slope from the neck out, so nothing puffs up above it"""
    x = np.abs(p[..., 0])
    top = 1.500 + ease * 0.9 + 2.0 * np.maximum(0, 0.075 - x) - 0.30 * np.maximum(0, x - 0.075) - 2.6 * np.maximum(0, x - (SH[sex] - 0.055)) ** 2
    return smax(d, (p[..., 1] - top) * 0.9, 0.022)


def shirt(p, sex, ease, hem, sl_end, sl_ease=None, box=0.0, drape=1.0, seed=9, pad=0.0):
    """a top: the torso eased out, sleeves let in, creased at the armpit and waist"""
    y = p[..., 1]
    d = torso(p, sex) - ease
    if box:  # hangs straight from the chest
        r = [[0.70, 0.206 + box, 0.140 + box, -0.008], [0.87, 0.202 + box, 0.137 + box, -0.008], [0.99, 0.180 + box, 0.126 + box, 0.0], [1.12, 0.168 + box, 0.120 + box, 0.004], [1.26, 0.168 + box * 0.6, 0.118 + box * 0.6, 0.004], [1.34, 0.12, 0.09, 0.0]] if sex == 'm' else \
            [[0.70, 0.206 + box, 0.142 + box, -0.012], [0.87, 0.200 + box, 0.138 + box, -0.012], [1.01, 0.158 + box, 0.114 + box, 0.0], [1.18, 0.146 + box, 0.112 + box, 0.010], [1.28, 0.146 + box * 0.6, 0.110 + box * 0.4, 0.012], [1.36, 0.10, 0.08, 0.0]]
        d = smin(d, rings(p, smooth_rings(r), 2.3), 0.022)
    phi = np.arctan2(p[..., 0], p[..., 2])
    pull = np.abs(p[..., 0]) * 1.4  # creases run from the armpits towards the middle
    d = d - drape * folds(y + pull * 0.45, phi * 2, p, [(1.03, 0.06, 1.0), (1.36, 0.06, 0.45), (0.90, 0.05, 0.6)], seed, 0.0040, 44, 0.6)
    if pad:
        q = mir(p)
        d = smin(d, cone(q, (0.07, 1.500, -0.018), (SH[sex] + 0.004, SHY + 0.030, -0.010), 0.030 + pad, 0.030 + pad), 0.03)
    s = sleeve(p, sex, sl_end, sl_ease if sl_ease is not None else ease, seed=seed + 2)
    d = smin(d, s, 0.026)
    d = level(d, p, sex, ease + pad)
    return smax(d, hem - y, 0.006)


def neckhole(p, sex, r, y0, tilt=0.55, z=0.0):
    """what a neckline removes: everything above a plane dipping to the front, near the neck"""
    c = np.sqrt((p[..., 0] / r[0]) ** 2 + ((p[..., 2] + 0.012 - z) / r[1]) ** 2)
    cyl = (c - 1) * min(r)
    return np.maximum(cyl, y0 - tilt * (p[..., 2] - z) - p[..., 1])


def shell(d, a, b):
    """the layer between a and b outside a surface"""
    return np.maximum(d - b, a - d)


def collar(p, sex, open_=0.0, h=0.040, r=None, flap=True):
    """a turned-down shirt collar"""
    r = r or (0.079 if sex == 'm' else 0.068)
    y = p[..., 1] - 1.512 + 0.30 * (p[..., 2] + 0.02)
    rad = np.sqrt((p[..., 0]) ** 2 + ((p[..., 2] + 0.012) * 0.96) ** 2)
    band = np.maximum(np.abs(rad - r + 0.14 * y) - 0.0035, np.maximum(-0.02 - y, y - h))
    phi = np.abs(np.arctan2(p[..., 0], p[..., 2]))
    out = band
    if flap:
        drop = 0.006 + 0.040 * bump(phi, 0.42 + open_ * 0.5, 0.30)
        yy = y - h
        leaf = np.maximum(np.abs(rad - (r - 0.14 * h) - 0.0045 + yy * 0.52) - 0.0034, np.maximum(-(h * 0.62 + drop) - yy, yy))
        out = np.minimum(out, leaf)
    gap = (0.10 + open_) * r - np.abs(p[..., 0]) + np.maximum(0, -y) * 0
    return np.maximum(out, np.where(p[..., 2] > 0, gap, -1))


def patch(d, p, cx, cy, w, h, t0=-0.002, t1=0.004, r=0.008, zsign=1, rot=0.0):
    """a pocket, print or flap: a rounded rectangle lying on a surface, seen from the front"""
    x, y = p[..., 0] - cx, p[..., 1] - cy
    if rot:
        c, s = math.cos(rot), math.sin(rot)
        x, y = c * x + s * y, -s * x + c * y
    qx, qy = np.abs(x) - w / 2 + r, np.abs(y) - h / 2 + r
    b = np.sqrt(np.maximum(qx, 0) ** 2 + np.maximum(qy, 0) ** 2) + np.minimum(np.maximum(qx, qy), 0) - r
    return np.maximum(np.maximum(b, shell(d, t0, t1)), -zsign * p[..., 2])


def dots(d, p, pts, r, t=0.004):
    """buttons on a surface"""
    o = None
    for x, y in pts:
        b = np.maximum(np.sqrt((p[..., 0] - x) ** 2 + (p[..., 1] - y) ** 2) - r, shell(d, -0.002, t))
        b = np.maximum(b, -p[..., 2])
        o = b if o is None else np.minimum(o, b)
    return o


def strap(d, p, a, b, w, t=0.006, zsign=0):
    """a band lying on the body between two points (x, y)"""
    a, b = np.array(a, F), np.array(b, F)
    e = b - a
    L = math.hypot(*e)
    u = ((p[..., 0] - a[0]) * e[0] + (p[..., 1] - a[1]) * e[1]) / L
    v = (-(p[..., 0] - a[0]) * e[1] + (p[..., 1] - a[1]) * e[0]) / L
    o = np.maximum(np.maximum(np.abs(v) - w / 2, np.abs(u - L / 2) - L / 2), shell(d, -0.002, t))
    return np.maximum(o, -zsign * p[..., 2]) if zsign else o


# ---------- shoes ----------
def foot2(x, z, grow=0.0, point=0.0):
    """the footprint: heel, waist, ball and toe"""
    q = np.stack([x, np.zeros_like(x), z], -1)
    d = smin(cone(q, (0.0, 0, -0.030), (0.004, 0, 0.09), 0.031, 0.043), cone(q, (0.004, 0, 0.09), (-0.004 , 0, 0.158 + 0.03 * point), 0.043, 0.036 - 0.018 * point), 0.02)
    return d - grow


def shoe(p, sex, kind):
    u = 1.0 if sex == 'm' else 0.92
    q = leg(p, sex) + V(0, KNEE + ANKLE, 0)
    # the sole stays level although the leg leans
    q = rotz(q, -A_LEG) / u
    y0 = 0.05 / u
    x, y, z = q[..., 0], q[..., 1] + y0, q[..., 2]  # y from the ground
    pt = 1.0 if kind == 'jutti' else 0.3 if kind in ('loafer', 'flat') else 0.0
    f = foot2(x, z, 0.0, pt)
    top = dict(sneaker=[(-0.07, 0.088), (-0.03, 0.090), (0.03, 0.098), (0.07, 0.074), (0.12, 0.053), (0.17, 0.045), (0.21, 0.036)],
               boot=[(-0.07, 0.100), (-0.02, 0.105), (0.04, 0.105), (0.08, 0.080), (0.12, 0.060), (0.17, 0.052), (0.21, 0.042)],
               loafer=[(-0.07, 0.070), (-0.02, 0.060), (0.04, 0.072), (0.08, 0.062), (0.12, 0.047), (0.17, 0.040), (0.21, 0.030)],
               jutti=[(-0.07, 0.062), (-0.03, 0.050), (0.05, 0.042), (0.09, 0.046), (0.13, 0.042), (0.18, 0.036), (0.24, 0.030)],
               flat=[(-0.07, 0.058), (-0.03, 0.042), (0.05, 0.032), (0.09, 0.040), (0.13, 0.036), (0.17, 0.032), (0.21, 0.026)])[kind]
    h = np.interp(z, *np.array(top, F).T).astype(F)
    h = h - 6.0 * np.maximum(0, np.abs(x) - 0.012) ** 2 * (1 if kind in ('sneaker', 'boot') else 0.6) / 0.05
    sy = dict(sneaker=0.026, boot=0.030, loafer=0.014, jutti=0.009, flat=0.010)[kind]
    up = smax(smax(f + 0.002 + np.maximum(0, y - 0.03) * 0.22, y - h, 0.022), sy * 0.5 - y, 0.004)
    if kind == 'jutti':  # the toe curls up
        up = smin(up, tube3(q, (0, 0.022 - y0, 0.185), (0, 0.030 - y0, 0.222), (0, 0.056 - y0, 0.216), 0.013, 0.008, 0.004), 0.014)
    foot = smin(cone(q, (0, 0.03 - y0, -0.03), (0, 0.028 - y0, 0.15), 0.024, 0.022), cone(q, (0, 0.13 - y0, 0.0), (0, 0.055 - y0, 0.01), 0.033, 0.032), 0.03)
    if kind != 'boot':
        up = np.maximum(up, -np.maximum(foot - 0.004, 0.034 - y))  # open at the ankle
    else:
        up = smin(up, limb(leg(p, sex) / 1.0, [[-0.72, 0.050], [-0.80, 0.046], [-0.87, 0.050]], -0.88, -0.735), 0.02)
    sole = smax(foot2(x, z, 0.0045 if kind != 'boot' else 0.008, pt), np.abs(y - sy * 0.55) - sy * 0.55, 0.005)
    if kind == 'boot':
        sole = np.maximum(sole, -np.maximum(np.abs(np.mod(z, 0.022) - 0.011) - 0.004, y - 0.009))
    parts = [('shoes', up * u), ('sole', sole * u)]
    if kind == 'sneaker':
        lace = None
        for i in range(5):
            zz = 0.040 + i * 0.017
            hh = float(np.interp(zz, *np.array(top).T))
            c = cone(q, (-0.020, hh - y0 - 0.006, zz), (0.020, hh - y0 - 0.006, zz + 0.006), 0.0042, 0.0042)
            lace = c if lace is None else np.minimum(lace, c)
        parts.append(('sole', lace * u))
    if kind == 'jutti':
        g = None
        for i in range(7):
            a = (i - 3) * 0.5
            c = ell(q, (math.sin(a) * 0.017, 0.045 - y0, 0.125 + math.cos(a) * 0.017), (0.0045, 0.005, 0.0045))
            g = c if g is None else np.minimum(g, c)
        parts.append(('metal', g * u))
    if kind == 'loafer':
        parts.append(('metal', cone(q, (-0.014, 0.0625 - y0, 0.092), (0.014, 0.0625 - y0, 0.092), 0.0045, 0.0045) * u))
    if kind in ('flat', 'jutti'):
        parts.append(('skin', foot * u))
    return parts


# ---------- outfits: [(zone, solid)] ----------
def outfit(p, sex, style, slv):
    p = np.asarray(p, F)
    y = p[..., 1]
    q = mir(p)
    P = []
    add = lambda zone, d: P.append((zone, d))
    end = dict(long=-0.545, rolled=-0.345, short=-0.165, cap=-0.09)[slv]
    m = sex == 'm'
    if style in ('blazer', 'overshirt', 'hoodie', 'streetwear', 'techwear', 'linen'):
        wide = dict(streetwear=1.22, hoodie=1.10, techwear=1.02, linen=1.12).get(style, 1.0)
        tr = trousers(p, sex, wide=wide, hem=-0.845, top=0.985 if style == 'blazer' else 0.96)
        if style in ('streetwear', 'techwear'):  # cargo pockets
            l = leg(p, sex)
            pk = np.maximum(rbox(l, (0.085, -0.24, 0.0), (0.035, 0.070, 0.058), 0.010), -(tr + 0.002))
            tr = np.minimum(tr, np.maximum(pk, tr - 0.008))
        add('pants', tr)
        if style == 'blazer':
            add('belt', np.maximum(shell(torso(p, sex) - 0.011, -0.002, 0.005), np.abs(y - 0.968) - 0.015))
            add('metal', rbox(p, (0, 0.968, 0.118 if m else 0.106), (0.021, 0.0165, 0.008), 0.004))
    if style == 'streetwear':
        d = shirt(p, sex, 0.012, 0.835, end - 0.025, 0.024, box=0.022, drape=1.1)
        d = smax(d, -neckhole(p, sex, (0.082, 0.074), 1.492, 0.30), 0.005)
        add('top', d)
        rr = np.sqrt((p[..., 0] / 0.082) ** 2 + ((p[..., 2] + 0.012) / 0.074) ** 2)
        add('knit', smax(np.abs((rr - 1) * 0.074 - 0.003) - 0.0075, np.abs(y - 1.490 + 0.30 * p[..., 2]) - 0.013, 0.005))
        # the print: a cusped arch with a sun in it
        a = np.minimum(patch(d, p, 0, 1.245, 0.105, 0.080, r=0.004, t1=0.0042), np.maximum(np.maximum(np.sqrt(p[..., 0] ** 2 + (y - 1.283) ** 2) - 0.0525, shell(d, -0.002, 0.0042)), -p[..., 2]))
        sun = np.maximum(np.maximum(np.sqrt(p[..., 0] ** 2 + (y - 1.272) ** 2) - 0.026, shell(d, -0.002, 0.0070)), -p[..., 2])
        add('accent', a)
        add('glint', sun)
    if style in ('blazer', 'overshirt', 'linen', 'kurta'):
        pass
    if style == 'linen':
        d = shirt(p, sex, 0.013, 0.850, end, 0.013, box=0.018, drape=1.2)
        v = np.maximum(np.abs(p[..., 0]) - np.clip((y - 1.34) * 0.36, 0, 0.09), np.maximum(-p[..., 2], 1.34 - y))
        d = np.maximum(d, -np.minimum(v, neckhole(p, sex, (0.078, 0.074) if m else (0.067, 0.064), 1.50, 0.3)))
        add('top', d)
        add('top', collar(p, sex, 0.55))
        add('top', np.maximum(patch(d, p, 0, 1.09, 0.030, 0.50, t1=0.003, r=0.004), y - 1.335))
        add('glint', dots(d, p, [(0, 0.90 + i * 0.075) for i in range(6)], 0.0055, 0.0055))
    if style == 'overshirt':
        t = shirt(p, sex, 0.008, 0.86, -0.12, 0.004, drape=0.5)
        t = smax(t, -neckhole(p, sex, (0.074, 0.068), 1.492, 0.32), 0.005)
        add('top', t)
        d = shirt(p, sex, 0.021, 0.815, end, 0.017, box=0.012, drape=1.2, seed=15)
        gap = 0.026 + 0.10 * np.maximum(0, y - 1.30) + 0.05 * np.maximum(0, 0.98 - y) + 0.004 * np.sin(y * 21)
        op = np.maximum(np.abs(p[..., 0] + 0.004) - gap, -p[..., 2])
        d = np.maximum(d, -np.minimum(op, neckhole(p, sex, (0.086, 0.082) if m else (0.075, 0.072), 1.50, 0.3)))
        add('outer', d)
        add('outer', collar(p, sex, 0.50, 0.040, 0.087 if m else 0.076))
        for sx in (-1, 1):
            add('outer', patch(d, p, sx * 0.088, 1.262, 0.076, 0.088, t1=0.0045))
            add('outer', patch(d, p, sx * 0.088, 1.300, 0.082, 0.024, t1=0.0085, r=0.005))
        add('metal', dots(d, p, [(0.043, 0.88 + i * 0.09) for i in range(5)] + [(-0.088, 1.296), (0.088, 1.296)], 0.0055, 0.0105))
    if style == 'blazer':
        t = shirt(p, sex, 0.007, 0.93, -0.12, 0.004, drape=0.3)
        add('top', np.maximum(t, -neckhole(p, sex, (0.075, 0.071) if m else (0.064, 0.061), 1.505, 0.3)))
        add('top', collar(p, sex, 0.10 if m else 0.5, 0.042, 0.076 if m else 0.065))
        d = shirt(p, sex, 0.021, 0.765, end, 0.016, box=0.008, drape=0.7, seed=21, pad=0.012)
        # it opens in a long V above one button and curves away below
        v = np.where(y > 1.085, 0.004 + (y - 1.085) * 0.27, 0.004 + ((1.085 - y) / 0.32) ** 1.7 * 0.115)
        op = np.maximum((np.abs(p[..., 0]) - v) * 0.93, -p[..., 2])
        vent = np.maximum(np.maximum(np.abs(p[..., 0]) - 0.003, p[..., 2]), y - 0.89)
        d = np.maximum(d, -np.minimum(np.minimum(op, vent), neckhole(p, sex, (0.094, 0.088) if m else (0.084, 0.078), 1.478, 0.55)))
        add('outer', d)
        # lapels: a leaf lying along the V with a notch
        edge = np.abs(p[..., 0]) - v
        wid = np.interp(y, [1.085, 1.12, 1.33, 1.385, 1.392, 1.41, 1.50], [0.002, 0.022, 0.070, 0.078, 0.046, 0.060, 0.052]).astype(F)
        lap = np.maximum(np.maximum(edge - wid, -edge - 0.001), shell(d, -0.003, 0.0055))
        lap = np.maximum(lap, np.maximum(1.087 - y, y - 1.50))
        lap = np.maximum(lap, -p[..., 2] + 0.0)
        add('outer', lap)
        rad = np.sqrt(p[..., 0] ** 2 + (p[..., 2] + 0.018) ** 2)  # the collar behind the neck
        yy = y - 1.515 + 0.42 * (p[..., 2] + 0.02)
        add('outer', np.maximum(np.maximum(np.abs(rad - (0.092 if m else 0.082) + 0.55 * yy) - 0.005, np.abs(yy) - 0.026), p[..., 2] - 0.045))
        add('metal', dots(d, p, [(0.0, 1.074), (0.012, 1.0)], 0.0085, 0.006))
        for sx in (-1, 1):
            add('outer', patch(d, p, sx * 0.112, 0.925, 0.090, 0.028, t1=0.005, r=0.005, rot=sx * -0.10))
        add('accent', patch(d, p, 0.102 if m else 0.088, 1.312, 0.046, 0.020, t1=0.007, r=0.003, rot=0.14))
        if m:
            tie = np.maximum(np.abs(p[..., 0]) - np.interp(y, [1.04, 1.075, 1.10, 1.47, 1.482, 1.515], [0.001, 0.028, 0.029, 0.016, 0.013, 0.017]).astype(F), shell(t, -0.002, 0.007))
            add('accent', np.maximum(np.maximum(tie, -p[..., 2]), np.maximum(1.04 - y, y - 1.513)))
    if style == 'hoodie':
        d = shirt(p, sex, 0.027, 0.835, end, 0.021, box=0.018, drape=1.5, seed=27)
        d = smax(d, -neckhole(p, sex, (0.080, 0.076), 1.50, 0.45), 0.005)
        add('outer', d)
        rib = np.maximum(shell(d, -0.010, 0.0015 + 0.0016 * np.sin(np.arctan2(p[..., 0], p[..., 2]) * 60)), np.abs(y - 0.852) - 0.022)
        add('knit', np.where(y < 0.88, rib, 1))
        a = arm(p, sex)
        w = np.sqrt(a[..., 0] ** 2 + a[..., 2] ** 2)
        add('knit', np.maximum(np.abs(w - (0.040 if m else 0.035)) - 0.0065 - 0.0012 * np.sin(np.arctan2(a[..., 0], a[..., 2]) * 26), np.abs(a[..., 1] + 0.545) - 0.022))
        k = patch(d, p, 0, 0.990, 0.235, 0.150, t0=-0.002, t1=0.0075, r=0.02)
        k = np.maximum(k, -(np.sqrt((np.abs(p[..., 0]) - 0.150) ** 2 + (y - 0.985) ** 2) - 0.062))
        add('outer', k)
        # the hood lying down the back, its opening round the neck
        h = ell(p, (0, 1.490, -0.088), (0.112, 0.088, 0.062))
        ringd = np.sqrt((np.sqrt((p[..., 0] * 0.86) ** 2 + (p[..., 2] + 0.020) ** 2) - 0.086) ** 2 + ((y - 1.520 + 0.50 * (p[..., 2] + 0.02)) * 0.9) ** 2) - 0.024
        h = smin(h, ringd, 0.030) - 0.0035 * np.sin(y * 85 + noise(p, 12) * 3) * ss(0.0, -0.05, p[..., 2])
        h = smax(h, -cone(p, (0, 1.40, -0.012), (0, 1.72, 0.030), 0.064 if m else 0.056, 0.076), 0.008)
        add('outer', h)
        for sx in (-1, 1):
            L = 1.335 if sx > 0 else 1.350
            c = strap(d, p, (sx * 0.034, 1.468), (sx * 0.040, L), 0.0075, 0.0075, 1)
            add('glint', c)
            add('metal', strap(d, p, (sx * 0.040, L + 0.001), (sx * 0.0405, L - 0.020), 0.0095, 0.009, 1))
    if style == 'techwear':
        d = shirt(p, sex, 0.022, 0.825, end, 0.017, box=0.015, drape=1.0, seed=33)
        rad = np.sqrt((p[..., 0]) ** 2 + (p[..., 2] + 0.010) ** 2)
        col = np.maximum(np.abs(rad - (0.080 if m else 0.071) + 0.08 * (y - 1.5)) - 0.0055, np.maximum(1.47 - y, y - 1.585 + 0.35 * (p[..., 2])))
        d = smax(d, -neckhole(p, sex, (0.077, 0.073), 1.49, 0.2), 0.005)
        d = smin(d, np.maximum(col, -(rad - 0.060)), 0.006)
        seam = np.minimum(np.abs(y - 1.315 - 0.35 * np.abs(p[..., 0])), 1)
        d = d + 0.0022 * np.exp(-(seam / 0.0035) ** 2)
        add('outer', d)
        add('metal', np.maximum(np.maximum(np.abs(p[..., 0]) - 0.0048, shell(d, -0.002, 0.003)), np.maximum(-p[..., 2], y - 1.56)))
        add('accent', patch(d, p, -0.092, 1.272, 0.058, 0.009, t1=0.0045, r=0.002, rot=-0.25))
        add('dark', patch(d, p, 0.112, 0.930, 0.095, 0.009, t1=0.0045, r=0.002, rot=1.1))
        # sling bag
        x = p[..., 0]
        band = np.maximum(np.abs((x * 0.80 + (y - 1.24) * 0.60)) - 0.0165, shell(np.minimum(d, neck(p, sex) - 0.03), -0.002, 0.0055))
        band = np.maximum(band, np.maximum(x - 0.165, -x - 0.150))
        add('accent', np.maximum(band, np.where(p[..., 2] > 0, -1, y - 1.50)))
        b = (p - V(-0.075, 1.115 if m else 1.10, 0.158 if m else 0.142))
        b = np.stack([b[..., 0] * 0.87 - b[..., 1] * 0.50, b[..., 0] * 0.50 + b[..., 1] * 0.87, b[..., 2]], -1)
        add('dark', rbox(b, (0, 0, 0), (0.088, 0.056, 0.030), 0.022))
        add('metal', rbox(b, (0, 0.022, 0.028), (0.070, 0.0025, 0.004), 0.002))
    if style == 'kurta':
        add('pants', trousers(p, sex, slim=1, hem=-0.855, top=0.96, ease=0.009))
        d = shirt(p, sex, 0.012, 0.90, end, 0.012, box=0.002, drape=0.8, seed=39)
        fl = [[0.325, 0.232, 0.176, -0.006], [0.50, 0.222, 0.165, -0.008], [0.70, 0.206, 0.148, -0.010], [0.84, 0.204, 0.146, -0.012], [0.91, 0.196, 0.140, -0.010], [0.985, 0.168 if m else 0.152, 0.120 if m else 0.106, -0.002], [1.09, 0.150 if m else 0.120, 0.104 if m else 0.086, 0.004]]
        phi = np.arctan2(p[..., 0], p[..., 2])
        sk = rings(p, smooth_rings(fl), 2.2) - (0.0085 * np.sin(phi * 7 + 1.2 * np.sin(y * 7) + noise(p, 5) * 1.3) + 0.003 * noise(p, 14)) * ss(0.90, 0.42, y)
        inner = rings(p, [[a - (0.05 if i == 0 else 0), b - 0.009, c - 0.009, e] for i, (a, b, c, e) in enumerate(fl)], 2.2) - (0.0085 * np.sin(phi * 7 + 1.2 * np.sin(y * 7) + noise(p, 5) * 1.3)) * ss(0.90, 0.42, y)
        sk = np.maximum(sk, -np.maximum(inner, y - 0.86))
        slit = np.maximum(np.abs(p[..., 2] + 0.010) - 0.004 - 0.030 * np.maximum(0, 0.70 - y), y - 0.72)
        sk = np.maximum(sk, -slit)
        d = smin(d, sk, 0.05)
        d = smax(d, -neckhole(p, sex, (0.077, 0.073) if m else (0.066, 0.063), 1.500, 0.3), 0.005)
        hem = np.minimum(np.abs(y - 0.343) - 0.018, np.abs(y - 0.374) - 0.004)
        trim = np.maximum(d - 0.0050, hem)
        a = arm(p, sex)
        trim = np.minimum(trim, np.maximum(np.maximum(d - 0.0050, np.abs(a[..., 1] + 0.527) - 0.016), 0.34 - np.abs(p[..., 0])))
        add('top', d)
        add('accent', trim)
        add('accent', collar(p, sex, 0.02, 0.036, 0.078 if m else 0.067, flap=False))
        pl = patch(d, p, 0, 1.385, 0.036, 0.225, t0=-0.004, t1=0.0060, r=0.004)
        add('accent', pl)
        add('metal', dots(d, p, [(0, 1.300 + i * 0.043) for i in range(5)], 0.0068, 0.0110))
        if not m:  # the dupatta: over the left shoulder, down the back and across
            n = noise(p, 9)
            body = np.minimum(d, neck(p, sex) - 0.03)
            c1 = strap(body - 0.004 - 0.004 * np.sin((p[..., 0] * 0.8 + y * 0.35) * 150 + n * 2), p, (-0.135, 1.50), (0.150, 1.02), 0.088, 0.008, 1)
            c2 = strap(body - 0.004 - 0.004 * np.sin(p[..., 0] * 170 + n * 2), p, (-0.128, 1.52), (-0.120, 0.62), 0.100, 0.009, -1)
            c3 = strap(body - 0.004, p, (0.142, 1.05), (0.150, 0.70), 0.060, 0.010, 1)
            add('accent', np.minimum(np.minimum(c1, c2), c3))
    if style == 'dress':
        d = shirt(p, sex, 0.0065, 0.93, end, 0.010, drape=0.35, seed=45)
        sq = np.maximum(np.abs(p[..., 0]) - 0.088, np.where(p[..., 2] > -0.02, 1.402, 1.440) - y)
        d = np.maximum(d, -sq)
        phi = np.arctan2(p[..., 0], p[..., 2])
        fl = [[0.425, 0.292, 0.250, 0.0], [0.60, 0.258, 0.216, -0.002], [0.78, 0.222, 0.172, -0.008], [0.90, 0.194, 0.138, -0.010], [0.965, 0.160, 0.112, -0.004], [1.00, 0.136, 0.097, 0.0]]
        wv = lambda o: 0.017 * np.sin(phi * 11 + 0.9 * np.sin(y * 9 + 1) + noise(p, 4) * 1.2) * ss(0.95, 0.45, y) + o
        sk = rings(p, smooth_rings(fl), 2.1) - wv(0)
        inner = rings(p, [[a - (0.05 if i == 0 else 0), b, c, e] for i, (a, b, c, e) in enumerate(fl)], 2.1) - wv(-0.008)
        sk = np.maximum(sk, -np.maximum(inner, y - 0.84))
        d = smin(d, sk, 0.014)
        add('top', d)
        sash = np.maximum(shell(d, -0.004, 0.005 + 0.002 * np.sin(y * 420 + phi * 2)), np.abs(y - 0.985) - 0.021)
        add('accent', sash)
        add('accent', smin(ell(p, (0.052, 0.985, 0.098), (0.026, 0.017, 0.010)), ell(p, (0.004, 0.988, 0.106), (0.026, 0.017, 0.010)), 0.006))
        add('accent', strap(d, p, (0.030, 0.975), (0.060, 0.800), 0.020, 0.007, 1))
        add('accent', np.maximum(d - 0.0050, np.abs(y - 0.437) - 0.008))
    if slv == 'rolled':
        a = arm(p, sex)
        r0 = (0.050 if m else 0.043) + (0.006 if style == 'overshirt' else 0)
        w = np.sqrt(a[..., 0] ** 2 + a[..., 2] ** 2)
        cu = np.maximum(np.abs(w - r0) - 0.0075, np.abs(a[..., 1] - end - 0.022) - 0.026) - 0.003 - 0.0016 * noise(p, 40)
        add('outer' if style == 'overshirt' else 'top', cu)
    kind = dict(kurta='jutti', blazer='loafer', techwear='boot', dress='flat').get(style, 'sneaker')
    for zone, d in shoe(p, sex, kind):
        add(zone, d)
    if kind in ('loafer',):  # socks
        add('dark', limb(leg(p, sex), [[-0.76, 0.039 if m else 0.034], [-0.90, 0.036 if m else 0.032]], -0.875, -0.78))
    add('skin', np.maximum(skinBody(p, sex) + 0.005 * ss(1.598, 1.630, y), y - 1.640))
    return P


# ---------- heads (in the head bone's own space) ----------
VAR = {
    'm0': dict(jaw=0.051, chin=0.021, nose=1.0, brow=1.0, lips=1.0, cheek=1.0, eye=1.0, long=0.0),
    'm1': dict(jaw=0.056, chin=0.025, nose=1.18, brow=1.15, lips=1.12, cheek=0.85, eye=0.96, long=0.004),
    'm2': dict(jaw=0.047, chin=0.018, nose=0.90, brow=0.85, lips=0.95, cheek=1.15, eye=1.03, long=-0.003),
    'f0': dict(jaw=0.043, chin=0.015, nose=0.80, brow=0.35, lips=1.02, cheek=1.10, eye=1.12, long=-0.003),
    'f1': dict(jaw=0.046, chin=0.017, nose=0.90, brow=0.45, lips=1.14, cheek=0.95, eye=1.08, long=0.001),
    'f2': dict(jaw=0.041, chin=0.014, nose=0.74, brow=0.30, lips=0.92, cheek=1.25, eye=1.16, long=-0.005)}
EX, EY, EZ, ER = 0.0345, 0.013, 0.0735, 0.0168


def cranium(p):
    d = ell(p, (0, 0.036, -0.016), (0.0835, 0.1015, 0.1035))
    return smin(d, ell(p, (0, 0.020, 0.018), (0.074, 0.088, 0.078)), 0.03)


def skull(p, v):
    k = VAR[v]
    f = v[0] == 'f'
    q = mir(p)
    lo = k['long']
    d = cranium(p)
    d = smin(d, ell(p, (0, -0.036, 0.022), (0.0645 if f else 0.0685, 0.076, 0.067)), 0.026)
    j = k['jaw']
    d = smin(d, cone(q, (j, -0.060, 0.004), (0.012, -0.102 - lo, 0.070), 0.021, 0.0165), 0.028)
    d = smin(d, ell(p, (0, -0.101 - lo, 0.0735), (k['chin'], 0.0155, 0.0165)), 0.018)
    d = smin(d, ell(q, (0.047, -0.016, 0.057), (0.020, 0.017 * k['cheek'], 0.020)), 0.036)
    d = smin(d, cone(q, (0.010, 0.0355, 0.0835), (0.050, 0.0345, 0.066), 0.0085 + 0.003 * k['brow'], 0.0085), 0.018)
    # eye sockets
    d = smax(d, -ell(q, (0.034, 0.010, 0.110), (0.0215, 0.0165, 0.0235)), 0.016)
    # muzzle and lips
    d = smin(d, ell(p, (0, -0.057 - lo * 0.5, 0.0745), (0.030, 0.023, 0.0235)), 0.020)
    return d


def lipsd(p, v):
    k = VAR[v]
    q = mir(p)
    L = k['lips']
    y = -0.0585 - k['long'] * 0.6
    up = tube3(q, (0.0, y + 0.0048, 0.0985), (0.0085, y + 0.0050, 0.0962), (0.0250, y + 0.0046, 0.0838), 0.0036 * L, 0.0037 * L, 0.0016)
    lo = tube3(q, (0.0, y - 0.0058, 0.0965), (0.0100, y - 0.0046, 0.0938), (0.0238, y + 0.0038, 0.0838), 0.0048 * L, 0.0045 * L, 0.0016)
    return up, lo


def headskin(p, v):
    k = VAR[v]
    sex = v[0]
    q = mir(p)
    d = skull(p, v)
    n = k['nose']
    d = smin(d, tube3(p, (0, 0.024, 0.0835), (0, -0.004, 0.0960), (0, -0.0265, 0.1090), 0.0068 * n, 0.0074 * n, 0.0098 * n), 0.0125)
    d = smin(d, ell(q, (0.0115 * n, -0.0300, 0.0975), (0.0078 * n, 0.0072, 0.0100)), 0.0065)
    d = smin(d, ell(p, (0, -0.0335, 0.1010), (0.0052, 0.0050, 0.0080)), 0.005)
    d = smax(d, -ell(q, (0.0062 * n, -0.0372, 0.1015), (0.0033 * n, 0.0042, 0.0050)), 0.0035)
    up, lo = lipsd(p, v)
    d = smin(d, np.minimum(up, lo), 0.0045)
    y = -0.0585 - k['long'] * 0.6
    d = smax(d, -tube3(q, (0.0, y, 0.1030), (0.0100, y + 0.0003, 0.0995), (0.0268, y + 0.0062, 0.0850), 0.0014, 0.0014, 0.0011), 0.0026)
    d = smax(d, -cone(p, (0, y + 0.0125, 0.1010), (0, y + 0.0200, 0.1040), 0.0022, 0.0018), 0.004)  # philtrum
    # lids over the eyeball, an almond cut through them
    e = k['eye']
    c = (EX, EY, EZ)
    lid = ln(q - V(*c)) - (ER * e + 0.0020)
    d = smin(d, lid, 0.0055)
    u = (q[..., 0] - EX) / (0.0150 * e)
    w = np.clip(1 - np.abs(u) ** 2.2, 0, 1)
    ytop = 0.0082 * e * w ** 0.75 + 0.0012 * u
    ybot = -0.0060 * e * w ** 0.85 + 0.0012 * u
    yy = q[..., 1] - EY
    op = np.maximum(np.maximum(yy - ytop, ybot - yy) * 0.85, np.maximum((np.abs(u) - 1) * 0.0150 * e, EZ + 0.004 - q[..., 2]))
    d = smax(d, -op, 0.0016)
    d = smax(d, -(ln(q - V(*c)) - ER * e - 0.0002), 0.0006)
    # a crease above the lid
    cr = np.abs(yy - ytop - 0.0050) + np.maximum(0, np.abs(u) - 0.85) * 0.05
    d = d + 0.0012 * np.exp(-(cr / 0.0013) ** 2) * (q[..., 2] > EZ)
    # ears
    er = q - V(0.0865, -0.002, -0.014)
    er = np.stack([er[..., 0] * 0.94 + er[..., 2] * 0.34, er[..., 1], -er[..., 0] * 0.34 + er[..., 2] * 0.94], -1)
    ear = smin(ell(er, (0, 0.010, 0), (0.0068, 0.0235, 0.0175)), ell(er, (0, -0.014, 0.004), (0.0062, 0.0135, 0.0105)), 0.010)
    ear = smax(ear, -ell(er, (0.0066, 0.007, 0.001), (0.0050, 0.0165, 0.0110)), 0.004)
    ear = smin(ear, ell(er, (0.002, -0.002, 0.0105), (0.0040, 0.0070, 0.0045)), 0.004)
    d = smin(d, ear, 0.007)
    # the neck, exactly the body's
    nk = neck(p + V(0, HEADY, HEADZ), sex) + 0.005 * ss(-0.108, -0.134, p[..., 1])
    return smin(d, nk, 0.016)


def facepart(p, v):
    """brows and lashes, laid on the face"""
    k = VAR[v]
    q = mir(p)
    s = headskin(p, v)
    fm = v[0] == 'f'
    a, b, c = (0.0160, 0.0355), (0.0345, 0.0415 if fm else 0.0400), (0.0530, 0.0335)
    q2 = np.stack([q[..., 0], q[..., 1], np.zeros_like(q[..., 0])], -1)
    t = tube3(q2, (*a, 0), (*b, 0), (*c, 0), 0.0026 if fm else 0.0040, 0.0027 if fm else 0.0040, 0.0009)
    t = t + 0.0004 * np.sin((q[..., 0] * 0.6 + q[..., 1]) * 1500)
    brow = np.maximum(np.maximum(t, shell(s, -0.0015, 0.0019)), 0.03 - p[..., 2])
    e = k['eye']
    u = (q[..., 0] - EX) / (0.0150 * e)
    w = np.clip(1 - np.abs(u) ** 2.2, 0, 1)
    ytop = 0.0082 * e * w ** 0.75 + 0.0012 * u
    th = (0.0013 if fm else 0.0008) * (1 + 0.5 * np.clip(u, -1, 1.2))
    band = np.maximum(np.abs(q[..., 1] - EY - ytop + 0.0002) - th, (np.abs(u - (0.10 if fm else 0)) - (1.14 if fm else 1.0)) * 0.015 * e)
    lash = np.maximum(np.maximum(band, np.abs(ln(q - V(EX, EY, EZ)) - ER * e - 0.0016) - 0.0014), EZ - q[..., 2])
    return brow, lash


def beard(p, v):
    s = headskin(p, v)
    q = mir(p)
    phi = np.arctan2(q[..., 0], p[..., 2] + 0.01)
    y = p[..., 1]
    line = np.interp(phi, [0, 0.25, 0.42, 0.75, 1.15, 1.45, 1.65], [-0.076, -0.074, -0.050, -0.034, -0.018, 0.012, 0.02]).astype(F)
    m = np.maximum(y - line, phi * 0.09 - 1.50 * 0.09)
    m = np.maximum(m, -0.128 + 0.35 * (0.06 - p[..., 2]) * 0 - y)
    m = smax(m, -(p[..., 2] + 0.022), 0.004)
    lo = -0.0585 - VAR[v]['long'] * 0.6
    st = tube3(q, (0.0, lo + 0.0150, 0.0985), (0.012, lo + 0.0125, 0.0955), (0.0290, lo - 0.0080, 0.0830), 0.0060, 0.0062, 0.0045)
    m = np.minimum(m, st)
    up, lw = lipsd(p, v)
    m = np.maximum(m, -(np.minimum(up, lw) - 0.0030))
    m = np.maximum(m, -(ell(p, (0, lo, 0.1), (0.0235, 0.0085, 0.03))))
    t = 0.0062 + 0.0011 * noise(p, 160) + 0.0011 * np.sin(phi * 34 + noise(p, 40) * 2)
    # thins out towards its edge
    return smax(s - t, m, 0.006)


# ---------- hair ----------
def hairline(p, line):
    phi = np.abs(np.arctan2(p[..., 0], p[..., 2] + 0.006))
    k = np.array(line, F)
    return np.interp(phi, np.radians(k[:, 0]), k[:, 1]).astype(F)


SHORT = [[0, 0.089], [22, 0.087], [36, 0.074], [50, 0.040], [62, -0.004], [72, -0.022], [82, 0.020], [100, 0.024], [116, -0.020], [140, -0.062], [180, -0.070]]
LONG = [[0, 0.094], [18, 0.088], [38, 0.062], [55, 0.022], [68, -0.030], [90, -0.040], [120, -0.080], [180, -0.095]]


def headcore(p):
    q = mir(p)
    d = smin(cranium(p), ell(p, (0, -0.036, 0.018), (0.063, 0.074, 0.064)), 0.022)
    # the nape
    return smin(d, cone(p, (0, 0.0, -0.045), (0, -0.115, -0.034), 0.058, 0.046), 0.03)


def strands(p, f, flow, amp, seed=0):
    """grooves combed along a flow: the coordinate across it"""
    n = noise(p, 26, seed)
    c = flow * f + n * 1.6
    return amp * (0.6 * np.sin(c) + 0.4 * np.sin(c * 2.3 + 1.1) + 0.35 * noise(p, 90, seed))


def hair(p, name):
    y, x, z = p[..., 1], p[..., 0], p[..., 2]
    core = headcore(p)
    phi = np.arctan2(x, z + 0.006)
    top = ss(0.02, 0.10, y)
    if name in ('crop', 'fade', 'quiff', 'wavym', 'curly'):
        t = dict(crop=0.0125, fade=0.0045, quiff=0.0100, wavym=0.0180, curly=0.0140)[name] * (0.55 + 0.45 * ss(-0.05, 0.06, y))
        if name == 'fade':
            t = t + 0.020 * ss(0.050, 0.082, y)
        if name == 'crop':
            t = t + 0.007 * top + strands(p, 210, x * 0.9 + z * 0.25, 0.0022)
        if name == 'fade':
            t = t + strands(p, 230, x * 0.8 + z * 0.5, 0.0020) * top
        if name == 'quiff':
            t = t + 0.010 * top + strands(p, 200, x + 0.12 * z, 0.0024)
        if name == 'wavym':
            t = t + 0.0065 * np.sin(np.sqrt((y - 0.13) ** 2 + z ** 2) * 115 + phi * 2 + noise(p, 14) * 2.2) * ss(-0.05, 0.05, y) + strands(p, 170, phi * 0.09, 0.0018)
        d = core - t
        if name == 'quiff':
            v = tube3(mir(p), (0.0, 0.128, 0.066), (0.028, 0.130, 0.054), (0.054, 0.110, 0.034), 0.028, 0.026, 0.018)
            d = smin(d, v - strands(p, 200, x + 0.12 * z, 0.0024), 0.030)
        if name == 'curly':
            c = 0.0
            o = np.full(x.shape, 1.0, F)
            g = np.random.default_rng(3)
            for i in range(170):
                u = i / 170
                th = math.acos(1 - 1.62 * u)
                a = i * 2.39996
                dr = V(math.sin(th) * math.sin(a), math.cos(th), math.sin(th) * math.cos(a))
                c = V(0, 0.030, -0.012) + dr * V(0.092, 0.114, 0.110) * (1 + 0.05 * g.random())
                rr = 0.0165 + 0.004 * g.random()
                b = ln(p - c) - rr
                # each curl is a little coil
                b = b + 0.0022 * np.sin(((p - c) * V(*g.normal(size=3))).sum(-1) * 330)
                o = np.minimum(o, b)
            d = smin(d, o, 0.007)
        d = smax(d, (hairline(p, SHORT) - y) * 0.8, 0.008)
        ear = ell(mir(p), (0.0865, -0.004, -0.010), (0.022, 0.030, 0.019))
        return smax(d, -ear, 0.006)
    face = ell(p, (0, -0.030, 0.085), (0.064 if name != 'bob' else 0.060, 0.106, 0.075))
    part = 0.018
    sx = x - part * ss(0.0, 0.08, z)
    if name in ('long', 'wavyf', 'bob'):
        end = dict(long=-0.355, wavyf=-0.330, bob=-0.112)[name]
        wave = 0.0
        if name == 'wavyf':
            wave = 0.0085 * np.sin(y * 62 + np.abs(phi) * 2.0 + noise(p, 7) * 1.6) * ss(0.05, -0.08, y)
        d = core - 0.0155 - 0.006 * top
        if name == 'bob':
            R = [[-0.125, 0.092, 0.082, -0.018], [-0.09, 0.102, 0.098, -0.018], [-0.03, 0.103, 0.112, -0.016], [0.04, 0.098, 0.114, -0.014], [0.08, 0.085, 0.098, -0.014]]
        else:
            R = [[-0.40, 0.082, 0.036, -0.086], [-0.33, 0.112, 0.050, -0.084], [-0.24, 0.124, 0.060, -0.072], [-0.15, 0.116, 0.072, -0.056], [-0.07, 0.104, 0.094, -0.030], [0.02, 0.098, 0.112, -0.016], [0.08, 0.085, 0.098, -0.014]]
        body = rings(p, smooth_rings(R), 2.3)
        comb = np.where(np.abs(phi) > 0, np.abs(np.arctan2(sx, z + 0.03)), 0)
        body = body - wave
        d = smin(d, body, 0.022)
        d = d - strands(p, 34 if name != 'bob' else 38, comb, 0.0030)
        # room for the face, neck and shoulders
        cut = smin(face, ell(p, (0, -0.16, 0.05), (0.070, 0.10, 0.10)), 0.02)
        d = smax(d, -cut, 0.010)
        d = smax(d, (hairline(p, LONG) - y) * 0.7 - ss(0.75, 1.05, np.abs(phi)), 0.010)
        n = noise(p * V(1, 0.05, 1), 45)
        d = smax(d, end - y + 0.022 * n, 0.012)
        d = d + 0.0045 * np.exp(-(sx / 0.0035) ** 2) * ss(0.05, 0.10, y) * ss(-0.03, 0.0, z)
        if name == 'bob':  # a swept fringe
            fr = tube3(p, (0.022, 0.118, 0.070), (-0.030, 0.092, 0.088), (-0.074, 0.030, 0.060), 0.016, 0.017, 0.010) - strands(p, 170, x * 0.5 - y * 0.8, 0.0020)
            d = smin(d, fr, 0.012)
            fr = tube3(p, (0.028, 0.118, 0.066), (0.058, 0.088, 0.072), (0.082, 0.020, 0.052), 0.013, 0.014, 0.009) - strands(p, 170, x * 0.5 + y * 0.8, 0.0020)
            d = smin(d, fr, 0.012)
        return d
    # tied back
    c = V(0, 0.082, -0.108) if name == 'bun' else V(0, 0.048, -0.118)
    r = p - c
    around = np.arctan2(r[..., 0], r[..., 1] * 0.9 + 0.3 * r[..., 2])
    d = core - 0.0085 - 0.003 * top - strands(p, 34, around, 0.0019)
    d = smax(d, (hairline(p, LONG if name == 'pony' else SHORT[:3] + [[52, 0.036], [62, -0.002], [74, -0.030], [90, -0.010], [116, -0.030], [140, -0.066], [180, -0.075]]) - y) * 0.8, 0.007)
    d = smax(d, -ell(mir(p), (0.0865, -0.004, -0.010), (0.022, 0.030, 0.019)), 0.006)
    if name == 'bun':
        b = ell(p, (0, 0.098, -0.128), (0.045, 0.041, 0.040))
        q = p - V(0, 0.098, -0.128)
        sw = np.arctan2(q[..., 0], q[..., 1]) + ln(q) * 38
        d = smin(d, b - 0.0030 * np.sin(sw * 5) - 0.0010 * noise(p, 90), 0.008)
    else:
        def tail(p):
            o = None
            pts = [(0, 0.052, -0.125, 0.021), (0, 0.040, -0.156, 0.031), (0, -0.020, -0.172, 0.036), (0, -0.095, -0.160, 0.034), (0, -0.165, -0.146, 0.025), (0, -0.225, -0.142, 0.008)]
            for a, b in zip(pts, pts[1:]):
                e = cone(p, a[:3], b[:3], a[3], b[3])
                o = e if o is None else smin(o, e, 0.010)
            return o
        d = smin(d, tail(p) - strands(p, 300, x + 0.25 * np.sin(y * 14) * 0.03, 0.0026), 0.006)
    return d


def hairband(p, name):
    if name == 'bun':
        q = p - V(0, 0.083, -0.100)
        ax = V(0, 0.50, -0.866)
        r = 0.031
    else:
        q = p - V(0, 0.050, -0.131)
        ax = V(0, 0.15, -0.988)
        r = 0.0205
    h = (q * ax).sum(-1)
    return np.sqrt((ln(q - h[..., None] * ax) - r) ** 2 + h ** 2) - 0.0058


# ---------- meshing ----------
def mesh(fn, lo, hi, step, tris):
    lo, hi = np.array(lo, F), np.array(hi, F)
    K = 8  # work in blocks, and only look inside those the surface can pass through
    nb = np.ceil((hi - lo) / step / K).astype(int)
    c = np.stack(np.meshgrid(*[np.arange(k) for k in nb], indexing='ij'), -1).reshape(-1, 3)
    mid = lo + (c.astype(F) + 0.5) * K * step - step / 2
    dm = np.concatenate([fn(m) for m in np.array_split(mid, max(1, len(mid) // 60000))])
    live = np.abs(dm) < K * step * 1.45
    vol = np.empty((*nb, K, K, K), F)
    vol[c[:, 0], c[:, 1], c[:, 2]] = np.where(dm > 0, 1.0, -1.0)[:, None, None, None]
    o = np.stack(np.meshgrid(*[np.arange(K, dtype=F)] * 3, indexing='ij'), -1) * F(step)
    L = c[live]
    for i in range(0, len(L), 400):
        q = L[i:i + 400]
        vol[q[:, 0], q[:, 1], q[:, 2]] = fn((lo + q.astype(F) * K * F(step))[:, None, None, None] + o).astype(F)
    vol = vol.transpose(0, 3, 1, 4, 2, 5).reshape(*(nb * K))
    if vol.min() > 0 or vol.max() < 0:
        return None
    vol = np.pad(vol, 1, constant_values=1.0)
    v, f, _, _ = marching_cubes(vol, 0, spacing=(step,) * 3)
    v = v.astype(F) + lo - step
    f = f[:, ::-1].astype(np.int32)
    if len(f) > tris:
        v, f = fs.simplify(v, f, target_count=int(tris), agg=3)
    v = np.asarray(v, F)
    # back onto the surface, and its true normal
    # (barely: the thinning has put points along the creases, and they must stay there)
    g, d = grad(fn, v)
    v = v - np.clip(d, -step * 0.2, step * 0.2)[:, None] * g
    g, _ = grad(fn, v, step * 0.9)
    f = np.asarray(f, np.int32)
    fnm = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    if (fnm * g[f[:, 0]]).sum() < 0:
        f = f[:, ::-1]
    return v, f, g


def grad(fn, v, e=0.0012):
    e = F(e)
    g = np.stack([fn(v + V(*[e if i == j else 0 for j in range(3)])) - fn(v - V(*[e if i == j else 0 for j in range(3)])) for i in range(3)], -1)
    return g / np.maximum(ln(g), 1e-9)[:, None], fn(v)


def compact(v, f, *att):
    u, inv = np.unique(f, return_inverse=True)
    return (v[u], inv.reshape(-1, 3).astype(np.int32), *[a[u] for a in att])


def shelter(total, v, n):
    """how open a point is: march out along its normal and see what's in the way"""
    o = np.zeros(len(v), F)
    for h, w in ((0.006, 0.30), (0.014, 0.28), (0.03, 0.24), (0.06, 0.18)):
        o += w * np.clip(1 - total(v + n * h) / h, 0, 1)
    return np.clip(1 - o * 0.95, 0.12, 1)


# ---------- weights ----------
B = {n: i for i, n in enumerate('hips spine chest neck head shoulderL elbowL wristL fingersL tipsL shoulderR elbowR wristR fingersR tipsR hipL kneeL ankleL hipR kneeR ankleR skirtF skirtB'.split())}


def weights(v, zone, style, sex, skirted):
    n = len(v)
    W = np.zeros((n, len(B)), F)
    x, y, z = v[:, 0], v[:, 1], v[:, 2]
    R = x > 0
    a, l = arm(v, sex), leg(v, sex)
    s = SH[sex]
    # how much of a point the arm carries: along the arm past the shoulder, off the torso
    along = ss(0.040, -0.120, a[:, 1]) * ss(s - 0.075, s + 0.005, np.abs(x) + np.maximum(0, SHY - y) * 0.25)
    on = (armS(v, sex) < torso(v, sex) + 0.03) | (np.abs(x) > s + 0.03)
    wa = np.where(on & (y > 0.76), along, 0)
    wa = np.where((np.abs(x) > s + 0.10) & (a[:, 1] < -0.08), 1, wa)
    wa = np.where((y < 0.76) | ((np.abs(x) < 0.33) & (y < 0.98)), 0, wa)
    # the trunk
    wsp = ss(0.92, 1.0, y)
    wch = ss(CHEST - 0.09, CHEST + 0.09, y)
    wnk = ss(1.505, 1.575, y) * ss(0.105, 0.075, np.abs(x))
    wleg = ss(0.045, -0.085, l[:, 1] + 0.0 * x)
    wleg = np.where(y < 0.95, wleg, 0)
    if skirted is not None:
        wleg = np.where(skirted, 0, wleg)
    base = 1 - wa
    tr = base * (1 - wleg)
    hips = tr * (1 - wsp)
    if skirted is not None:
        k = np.where(skirted, ss(0.955, 0.86, y), 0)
        fr = ss(-0.095, 0.085, z)
        W[:, B['skirtF']] += hips * k * fr
        W[:, B['skirtB']] += hips * k * (1 - fr)
        hips = hips * (1 - k)
    W[:, B['hips']] += hips
    W[:, B['spine']] += tr * wsp * (1 - wch)
    W[:, B['chest']] += tr * wsp * wch * (1 - wnk)
    W[:, B['neck']] += tr * wsp * wch * wnk * ss(1.70, 1.62, y)
    W[:, B['head']] += tr * wsp * wch * wnk * (1 - ss(1.70, 1.62, y))
    we = ss(-ELB + 0.045, -ELB - 0.045, a[:, 1])
    ww = ss(-ELB - WRI + 0.03, -ELB - WRI - 0.022, a[:, 1])
    if zone is not None:
        ww = np.where(zone != Z['skin'], 0, ww)
    h = a[:, 1] + ELB + WRI
    thumb = (a[:, 2] > 0.036) & (h > -0.105)
    wf = np.where(thumb, 0, ss(-0.072, -0.094, h))
    wt = ss(-0.106, -0.122, h)
    wk = ss(-KNEE + 0.055, -KNEE - 0.055, l[:, 1])
    wn = ss(-KNEE - ANKLE + 0.045, -KNEE - ANKLE - 0.0, l[:, 1])
    if zone is not None:
        wn = np.where((zone == Z['pants']), 0, np.where((zone == Z['shoes']) | (zone == Z['sole']) | (zone == Z['metal']), ss(-0.76, -0.82, l[:, 1]), wn))
    for side, m in (('L', ~R), ('R', R)):
        A = np.where(m, wa, 0)
        W[:, B['shoulder' + side]] += A * (1 - we)
        W[:, B['elbow' + side]] += A * we * (1 - ww)
        W[:, B['wrist' + side]] += A * we * ww * (1 - wf)
        W[:, B['fingers' + side]] += A * we * ww * wf * (1 - wt)
        W[:, B['tips' + side]] += A * we * ww * wf * wt
        L = base * np.where(m, wleg, 0)
        W[:, B['hip' + side]] += L * (1 - wk)
        W[:, B['knee' + side]] += L * wk * (1 - wn)
        W[:, B['ankle' + side]] += L * wk * wn
    return W


def four(W):
    idx = np.argsort(-W, 1)[:, :4]
    w = np.take_along_axis(W, idx, 1)
    w = w / np.maximum(w.sum(1, keepdims=True), 1e-6)
    q = np.round(w * 255).astype(int)
    q[:, 0] += 255 - q.sum(1)
    return idx.astype(np.uint8), q.astype(np.uint8)


# ---------- building ----------
OUTFITS = [(s, x, 'long') for s in ('blazer', 'overshirt', 'hoodie', 'kurta', 'techwear') for x in 'mf'] + \
          [('overshirt', 'm', 'rolled'), ('overshirt', 'f', 'rolled'), ('linen', 'm', 'rolled'), ('linen', 'f', 'rolled'), ('streetwear', 'm', 'short'), ('streetwear', 'f', 'short'), ('dress', 'f', 'short')]
BUDGET = dict(top=2300, outer=2700, pants=1300, skin=2100, shoes=520, sole=300, accent=600, knit=420, belt=120, metal=260, glint=260, dark=260)


def build_body(style, sex, slv):
    t0 = time.time()
    probe = np.zeros((1, 3), F)
    names = [z for z, _ in outfit(probe, sex, style, slv)]
    uniq = [(z, [i for i, k in enumerate(names) if k == z]) for z in dict.fromkeys(names)]
    layers = []
    for zone, ids in uniq:
        fn = lambda p, ids=ids: np.minimum.reduce([outfit(p, sex, style, slv)[i][1] for i in ids])
        lo, hi = [-0.72, -0.01, -0.33], [0.72, 1.665 if zone == 'skin' else 1.66, 0.33]
        step = 0.0044
        if zone in ('shoes', 'sole'):
            lo, hi, step = [-0.30, -0.01, -0.12], [0.30, 0.20, 0.27], 0.0036
        elif zone in ('belt', 'glint', 'metal', 'dark'):
            lo, hi, step = [-0.32, 0.0, -0.20], [0.32, 1.60, 0.26], 0.0034
        elif zone == 'pants':
            lo, hi, step = [-0.32, 0.03, -0.20], [0.32, 1.0, 0.20], 0.0046
        elif zone == 'accent' and style != 'kurta' and style != 'dress':
            lo, hi, step = [-0.25, 0.85, -0.20], [0.25, 1.60, 0.24], 0.0034
        elif zone in ('skin', 'accent', 'knit'):
            step = 0.0040
        b = BUDGET[zone] * (1.05 if zone == 'top' and style in ('kurta', 'dress') else 0.45 if zone == 'top' and style in ('blazer', 'overshirt') else 1.6 if zone == 'accent' and style == 'kurta' else 1)
        r = mesh(fn, lo, hi, step, b * (2.2 if zone in ('skin', 'top') else 1.15))
        if r is None:
            print('  nothing for', zone)
            continue
        layers.append((zone, fn, *r))
    allfn = lambda p: np.minimum.reduce([d for _, d in outfit(p, sex, style, slv)])
    V_, F_, N_, AO, ZN = [], [], [], [], []
    base = 0
    for zone, fn, v, f, n in layers:
        # drop what other layers hide
        hid = np.zeros(len(v), bool)
        for z2, fn2, *_ in layers:
            if z2 != zone:
                hid |= fn2(v) < -0.0035
        # hems swing, so what they only just cover stays
        if zone == 'pants' or (zone == 'skin' and style == 'dress'):
            hid &= v[:, 1] > dict(kurta=0.45, dress=0.66).get(style, 0.90)
        keep = ~hid[f].all(1)
        if zone == 'skin':
            keep &= ~(v[f][:, :, 1] > 1.6385).all(1)
        v, f, n = compact(v, f[keep], n)
        ao = shelter(allfn, v, n)
        V_.append(v); F_.append(f + base); N_.append(n); AO.append(ao); ZN.append(np.full(len(v), Z[zone]))
        base += len(v)
    v, f, n, ao, zn = np.concatenate(V_), np.concatenate(F_), np.concatenate(N_), np.concatenate(AO), np.concatenate(ZN)
    cloth = np.isin(zn, [Z[k] for k in ('top', 'outer', 'accent', 'knit', 'metal', 'glint')])
    skirted = (cloth & (v[:, 1] < 0.96) & (np.abs(v[:, 0]) < 0.36) & (v[:, 1] > 0.28)) if style != 'x' else None
    j, w = four(weights(v, zn, style, sex, skirted))
    print(f'{style}-{sex}-{slv}: {len(v)} verts {len(f)} tris {time.time() - t0:.0f}s', {z: int((zn[f[:, 0]] == Z[z]).sum()) for z in names}, flush=True)
    return dict(v=v, f=f, n=n, ao=ao, z=zn, j=j, w=w, m=np.zeros(len(v)))


def head_weights(v):
    W = np.zeros((len(v), len(B)), F)
    k = ss(-0.105, -0.055, v[:, 1] + 0.35 * np.clip(v[:, 2], 0, 0.1))
    W[:, B['head']] = k
    W[:, B['neck']] = 1 - k
    return four(W)


def build_head(v_):
    t0 = time.time()
    sk = lambda p: headskin(p, v_)
    cut = lambda p: np.maximum(sk(p), -0.135 - p[..., 1])
    v, f, n = mesh(cut, [-0.105, -0.140, -0.130], [0.105, 0.150, 0.130], 0.0017, 4300)
    keep = ~(v[f][:, :, 1] < -0.1335).all(1)
    # nothing is needed inside the eye sockets or at the back under the hair
    keep &= ~((v[f][:, :, 1] > 0.06) & (v[f][:, :, 2] < -0.02)).all(1) if False else True
    v, f, n = compact(v, f[keep], n)
    ao = shelter(sk, v, n)
    up, lo = lipsd(v, v_)
    lip = np.clip(1 - (np.minimum(up, lo) - 0.0012) / 0.0022, 0, 1) * (v[:, 2] > 0.07)
    parts = [(v, f, n, ao, np.full(len(v), Z['skin']), lip)]
    for i, (zone, t) in enumerate((('hair', 360), ('dark', 260))):
        r = mesh(lambda p, i=i: facepart(p, v_)[i], [-0.07, 0.0, 0.03], [0.07, 0.055, 0.115], 0.0009, t)
        if r:
            hv, hf, hn = r
            hid = sk(hv) < -0.0006
            hv, hf, hn = compact(hv, hf[~hid[hf].all(1)], hn)
            parts.append((hv, hf, hn, np.ones(len(hv)), np.full(len(hv), Z[zone]), np.zeros(len(hv))))
    # eyeballs: rings from the pupil outwards, looking a touch inwards
    e = VAR[v_]['eye']
    r = ER * e
    for sx in (-1, 1):
        rg = [(0, 'dark'), (0.0034, 'dark'), (0.0034, 'iris'), (0.0076, 'iris'), (0.0076, 'dark'), (0.0084, 'dark'), (0.0084, 'white'), (0.0125, 'white'), (0.0160, 'white')]
        vs, zs, fc = [], [], []
        N = 22
        for q, zo in rg:
            q = q * e
            for i in range(N):
                a = i / N * math.tau
                vs.append((math.cos(a) * q, math.sin(a) * q, math.sqrt(max(0, r * r - q * q))))
                zs.append(Z[zo])
        for k in range(len(rg) - 1):
            if rg[k][0] == rg[k + 1][0]:
                continue
            for i in range(N):
                a, b, c, d = k * N + i, k * N + (i + 1) % N, (k + 1) * N + (i + 1) % N, (k + 1) * N + i
                fc += [(a, d, c), (a, c, b)]
        vs = np.array(vs, F)
        ya = -sx * 0.045
        nn = vs / r
        R_ = np.array([[math.cos(ya), 0, math.sin(ya)], [0, 1, 0], [-math.sin(ya), 0, math.cos(ya)]], F)
        vs, nn = vs @ R_.T, nn @ R_.T
        lid = np.where(vs[:, 1] > 0.003, 0.72, 1.0)
        parts.append((vs + V(sx * EX, EY, EZ), np.array(fc, np.int32), nn, lid, np.array(zs), np.zeros(len(vs))))
        g = np.array([(math.cos(i / 8 * math.tau) * 0.0014 + 0.0028, math.sin(i / 8 * math.tau) * 0.0014 + 0.0030, 0) for i in range(8)], F)
        g[:, 2] = np.sqrt(r * r - g[:, 0] ** 2 - g[:, 1] ** 2) + 0.0004
        parts.append((g + V(sx * EX, EY, EZ), np.array([(0, i, i + 1) for i in range(1, 7)], np.int32), np.tile(V(0, 0, 1), (8, 1)), np.ones(8), np.full(8, Z['glint']), np.zeros(8)))
    return join(parts, t0, 'head-' + v_)


def join(parts, t0, name, wfn=head_weights):
    base, F_ = 0, []
    for p in parts:
        F_.append(p[1] + base)
        base += len(p[0])
    v, n, ao, z, m = (np.concatenate([p[i] for p in parts]) for i in (0, 2, 3, 4, 5))
    f = np.concatenate(F_)
    j, w = wfn(v)
    print(f'{name}: {len(v)} verts {len(f)} tris {time.time() - t0:.0f}s', flush=True)
    return dict(v=v, f=f, n=n, ao=ao, z=z, j=j, w=w, m=m)


def onhead(v):
    W = np.zeros((len(v), len(B)), F)
    W[:, B['head']] = 1
    return four(W)


def build_hair(name):
    t0 = time.time()
    fn = lambda p: hair(p, name)
    long = name in ('long', 'wavyf', 'pony')
    v, f, n = mesh(fn, [-0.15, -0.42 if long else -0.15, -0.23], [0.15, 0.19, 0.14], 0.0026, dict(curly=3400, long=2600, wavyf=2800, bob=2400, pony=2200).get(name, 1700))
    hid = headskin(v, 'm0') < -0.004
    v, f, n = compact(v, f[~hid[f].all(1)], n)
    both = lambda p: np.minimum(fn(p), headskin(p, 'm0'))
    ao = shelter(both, v, n)
    # grooves read darker than ridges
    parts = [(v, f, n, ao, np.full(len(v), Z['hair']), np.zeros(len(v)))]
    if name in ('bun', 'pony'):
        v, f, n = mesh(lambda p: hairband(p, name), [-0.05, 0.0, -0.17], [0.05, 0.13, -0.06], 0.0016, 260)
        parts.append((v, f, n, np.ones(len(v)), np.full(len(v), Z['accent']), np.zeros(len(v))))
    return join(parts, t0, 'hair-' + name, onhead)


def build_beard(v_):
    t0 = time.time()
    v, f, n = mesh(lambda p: beard(p, v_), [-0.10, -0.150, -0.03], [0.10, 0.04, 0.125], 0.0018, 1500)
    hid = headskin(v, v_) < -0.0012
    v, f, n = compact(v, f[~hid[f].all(1)], n)
    ao = shelter(lambda p: np.minimum(beard(p, v_), headskin(p, v_)), v, n)
    return join([(v, f, n, ao, np.full(len(v), Z['beard']), np.zeros(len(v)))], t0, 'beard-' + v_)


JOBS = [('body-' + '-'.join(o), build_body, o) for o in OUTFITS] + [('head-' + k, build_head, (k,)) for k in VAR] + \
       [('hair-' + k, build_hair, (k,)) for k in ('crop', 'quiff', 'fade', 'curly', 'wavym', 'wavyf', 'long', 'bun', 'pony', 'bob')] + \
       [('beard-' + k, build_beard, (k,)) for k in ('m0', 'm1', 'm2')]


def run(job):
    n, fn, a = job
    return n, fn(*a)


def thin(m, ratio):
    """the light copy: each colour thinned on its own, everything else taken from the nearest point"""
    from scipy.spatial import cKDTree
    vs, fs_, src = [], [], []
    base = 0
    for z in np.unique(m['z']):
        ids = np.nonzero(m['z'] == z)[0]
        f = m['f'][(m['z'][m['f'][:, 0]] == z)]
        if len(f) < 40:
            continue
        re = np.full(len(m['z']), -1)
        u = np.unique(f)
        re[u] = np.arange(len(u))
        v, g = m['v'][u].astype(F), re[f].astype(np.int32)
        # (welded first: seams between shades would hold the thinning back)
        k, first, inv = np.unique(np.round(v / 0.0002).astype(int), axis=0, return_index=True, return_inverse=True)
        v, g = v[first], inv.reshape(-1)[g].astype(np.int32)
        g = g[(g[:, 0] != g[:, 1]) & (g[:, 1] != g[:, 2]) & (g[:, 0] != g[:, 2])]
        want = max(12, int(len(g) * ratio))
        v2, g2 = fs.simplify(v, g, target_count=want, agg=5)
        if not len(g2):
            continue
        # nearest on the same side of the cloth: thin layers have an inside a few millimetres away
        fn = np.cross(v2[g2[:, 1]] - v2[g2[:, 0]], v2[g2[:, 2]] - v2[g2[:, 0]])
        vn = np.zeros((len(v2), 3))
        for i in range(3):
            np.add.at(vn, g2[:, i], fn)
        vn /= np.maximum(np.linalg.norm(vn, axis=1), 1e-12)[:, None]
        _, near = cKDTree(np.hstack([m['v'][u], m['n'][u] * 0.03])).query(np.hstack([v2, vn * 0.03]))
        vs.append(np.asarray(v2, F)); fs_.append(np.asarray(g2, np.int32) + base); src.append(u[near])
        base += len(v2)
    k = np.concatenate(src)
    return dict(v=np.concatenate(vs), f=np.concatenate(fs_), **{a: m[a][k] for a in ('n', 'ao', 'z', 'j', 'w', 'm')})


def pack(meshes):
    """a json header, then for each mesh: positions (0.05 mm steps), normals, shade, zone, tint, bones, weights, faces"""
    head, blob = {}, bytearray()
    def put(a):
        while len(blob) % 4:
            blob.append(0)
        o = len(blob)
        blob.extend(a.tobytes())
        return o
    for n, m in meshes.items():
        nv = len(m['v'])
        assert nv < 65536
        head[n] = dict(n=nv, t=len(m['f']),
                       p=put(np.round(m['v'] / 0.00006).astype('<i2')), nr=put(np.round(np.clip(m['n'], -1, 1) * 127).astype('i1')),
                       a=put(np.round(m['ao'] * 255).astype('u1')), z=put(m['z'].astype('u1')), m=put(np.round(m['m'] * 255).astype('u1')),
                       j=put(m['j']), w=put(m['w']), i=put(m['f'].astype('<u2')))
    h = json.dumps(dict(step=0.00006, arm=A_ARM, leg=A_LEG, zones=list(Z), bones=list(B), parts=head), separators=(',', ':')).encode()
    h += b' ' * (-len(h) % 4)
    return struct.pack('<4sI', b'PPL1', len(h)) + h + bytes(blob)


if __name__ == '__main__':
    import multiprocessing as mp
    import pickle
    only = sys.argv[1:]
    jobs = [j for j in JOBS if not only or any(j[0].startswith(o) for o in only)]
    cache = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'work/people.pkl')
    done = pickle.load(open(cache, 'rb')) if only and os.path.exists(cache) else {}
    with mp.Pool(int(os.environ.get('JOBS', 3))) as pool:
        for n, m in pool.imap_unordered(run, jobs, 1):
            done[n] = m
    done = {j[0]: done[j[0]] for j in JOBS if j[0] in done}
    pickle.dump(done, open(cache, 'wb'))
    lo = {n + '~': thin(m, 0.20 if n.startswith('body') else 0.16) for n, m in done.items()}
    lo.update({n + '=': thin(m, 0.42) for n, m in done.items()})
    print('light copies:', {n: len(m['f']) for n, m in lo.items()})
    data = pack({**done, **lo})
    data = gzip.compress(data, 9, mtime=0)  # (the browser unpacks it itself)
    open(OUT, 'wb').write(data)
    print('WROTE', len(data), 'bytes,', len(done), 'parts')
