# The rest of the garage, run from vehicles.py (python vehicles.py cars): a drift coupe, a hypercar, an
# electric hatchback, an open dune runner and a turbo auto-rickshaw. All original designs. Same axes and
# same parts as the roadster: *_paint is tinted in the game, *_trim is baked, wheels are separate.
from scipy.interpolate import PchipInterpolator

tint = mat('tint', '#0d1119', 0.06, 0.35)
carbon = mat('carbon', '#22242b', 0.38, 0.2)
white = mat('white', '#f4f1ea', 0.35)
canvas = mat('canvas', '#2a2430', 0.9)
maroon = mat('maroon', '#7c1f3a', 0.6)
amber = mat('amber', '#ffb04a', 0.25, 0, '#ff9a2a', 1.0)


def cv(*pts):
    """a smooth curve through (z, value) points, flat beyond its ends"""
    pts = sorted(pts)
    f = PchipInterpolator([p[0] for p in pts], [p[1] for p in pts])
    lo_, hi_ = pts[0][0], pts[-1][0]
    return lambda z: float(f(max(lo_, min(hi_, z))))


class Body:
    """the lower body: a loft along z, from curves of half-width, top, shoulder and sill"""

    def __init__(b, HL, w, top, sh, y0, nose=7, tail=7, yc=0.5, rows=58, n=5, square=2.6):
        b.HL, b.yc = HL, yc

        def sec(z):
            t = z / HL
            p = nose if t > 0 else tail
            fw = max(0.0, 1 - abs(t) ** p) ** (1 / square)
            fh = max(0.0, 1 - abs(t) ** (p + 2)) ** (1 / 2.4)
            W, T_, H, Y = w(z), top(z), sh(z), y0(z)
            P = [(0, Y), (0.6 * W, Y), (0.90 * W, Y + 0.015), (0.965 * W, Y + 0.08), (0.985 * W, Y + (H - Y) * 0.42), (W, Y + (H - Y) * 0.66), (0.985 * W, H - 0.10),
                 (0.93 * W, H - 0.025), (0.82 * W, H), (0.68 * W, H * 0.62 + T_ * 0.38 - 0.008), (0.44 * W, T_ - 0.010), (0, T_)]
            half = [(q.x, q.y) for q in smooth([(a, c, 0) for a, c in P], n)]
            pts = [(x * fw, yc + (y - yc) * fh) for x, y in half]
            return [(x, y, z) for x, y in pts] + [(-x, y, z) for x, y in pts[-2:0:-1]]

        b.o = skin(paint, [sec(HL * math.sin(a)) for a in np.linspace(-math.pi / 2 * 0.975, math.pi / 2 * 0.975, rows)])
        b.surf = bvh(b.o)

    def side(b, z, y, sx=1):
        return b.surf.ray_cast(Vector((sx * 2.5, y, z)), Vector((-sx, 0, 0)))[0]

    def topat(b, x, z):
        return b.surf.ray_cast(Vector((x, 3, z)), Vector((0, -1, 0)))[0]

    def end(b, x, y, d=1):
        return b.surf.ray_cast(Vector((x, y, d * 5)), Vector((0, 0, -d)))[0]

    def cut(b, cutters, bevel=0.012):
        b.o = cut(b.o, cutters)
        m = b.o.modifiers.new('b', 'BEVEL')
        m.width, m.segments, m.limit_method, m.angle_limit = bevel, 2, 'ANGLE', math.radians(42)
        m.use_clamp_overlap = True

    def wells(b, zs, R, x=0.78, gap=0.05, deep=0.4):
        return [turned(well, [(0, -0.22), (R + gap, -0.22), (R + gap, deep), (0, deep)], T(sx * x - (deep - 0.22 if sx < 0 else 0), R + 0.01, z) @ ALONG, 40) for z in zs for sx in (-1, 1)]

    def arches(b, zs, R, m, r=0.012, gap=0.058, lo=-14, hi=194, out=0.002):
        for z in zs:
            for sx in (-1, 1):
                pts = []
                for i in range(33):
                    a = math.radians(lo + (hi - lo) * i / 32)
                    y, zz = R + 0.01 + math.sin(a) * (R + gap), z + math.cos(a) * (R + gap)
                    p = b.side(zz, max(y, b.yc - 0.24), sx)
                    if p:
                        pts.append((p.x + sx * out, y, zz))
                tube(m, pts, r, res=1)

    def lineside(b, m, r, y, z0, z1, n=40, out=0.0):
        """a strip along both flanks at height y(z)"""
        for sx in (-1, 1):
            pts = []
            for z in np.linspace(z0, z1, n):
                p = b.side(z, y(z), sx)
                if p:
                    pts.append((p.x + sx * out, p.y, p.z))
            tube(m, pts, r, res=1)

    def lineend(b, m, r, y, x0, x1, d=1, n=24, out=0.0):
        """a strip across the nose (d = 1) or tail (-1) at height y(x)"""
        pts = []
        for x in np.linspace(x0, x1, n):
            p = b.end(float(x), y(float(x)), d)
            if p:
                pts.append((float(x), p.y, p.z + d * out))
        return tube(m, pts, r, res=2)

    def linetop(b, m, r, pts, out=0.001):
        q = [b.topat(x, z) for x, z in pts]
        return tube(m, [(p.x, p.y + out, p.z) for p in q if p], r, res=1)


class Cabin:
    """the glasshouse: a painted shell with dark windows laid on it as patches"""

    def __init__(c, wide, base, roof, z0, z1, e=0.62, rows=44, k=36):
        c.wide, c.base, c.roof, c.e = wide, base, roof, e
        zs = [z0 + (z1 - z0) * (0.5 - 0.5 * math.cos(i / (rows - 1) * math.pi)) for i in range(rows)]
        skin(paint, [[c.p(z, math.pi * i / (k - 1)) for i in range(k)] + [(-wide(z) * 0.9, base(z) - 0.12, z), (wide(z) * 0.9, base(z) - 0.12, z)] for z in zs])

    def p(c, z, th, out=0.0):
        """a point on the shell: th 0 is its right foot, pi/2 the roof's middle"""
        W, y0, H = c.wide(z), c.base(z), max(0.004, c.roof(z) - c.base(z))
        co, si = math.cos(th), max(0, math.sin(th))
        x = math.copysign(abs(co) ** c.e, co) * W * (1 - 0.18 * si)
        y = y0 + H * si ** 0.72
        if out:
            n = Vector((co * 1.0, si * 1.0, 0)).normalized()
            return (x + n.x * out, y + n.y * out, z)
        return (x, y, z)

    def pane(c, m, a, b, th0, th1, n=22, k=16, out=0.007, edge=black, r=0.007):
        """a window between two z curves (functions of u, 0..1 over the angles th0..th1)"""
        rows = [[c.p(a(i / k) + (b(i / k) - a(i / k)) * j / n, th0 + (th1 - th0) * i / k, out) for i in range(k + 1)] for j in range(n + 1)]
        o = skin(m, rows, close=False)
        o.modifiers.new('t', 'SOLIDIFY').thickness = 0.01
        if edge:
            loop = rows[0] + [r_[-1] for r_ in rows[1:-1]] + rows[-1][::-1] + [r_[0] for r_ in rows[-2:0:-1]]
            tube(edge, loop, r, True, 1)


def rim(R, w, prof):
    """tyre and dish; what fills it comes from the caller"""
    tyre(R, w, prof, 40)
    r = R - prof + 0.002
    a = w * 0.40
    turned(steel, [(r, -a), (r - 0.012, -a * 0.6), (r - 0.02, a * 0.7), (r, a * 0.95), (r + 0.004, a * 1.05), (r - 0.012, a * 1.08), (r - 0.024, a * 0.85)], ALONG, 40)
    turned(iron, [(0.07, 0.0), (r - 0.09, 0.0), (r - 0.09, 0.016), (0.07, 0.016)], ALONG, 28)
    return r, a


def spoke(m, r0, r1, w0, w1, x0, x1, th, a, twist=0.0):
    """one blade from the hub out to the rim, x its depth"""
    e = turned  # (kept for symmetry with the other builders)
    M = Matrix.Rotation(a, 4, 'X')
    vs = []
    for r, w, x, t in ((r0, w0, x0, 0), (r1, w1, x1, twist)):
        for dz, dx in ((-w, -th), (w, -th), (w, th), (-w, th)):
            vs.append(M @ Vector((x + dx, r * math.cos(t) - dz * math.sin(t), r * math.sin(t) + dz * math.cos(t))))
    me = bpy.data.meshes.new('spoke')
    me.from_pydata([tuple(v) for v in vs], [], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)])
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = obj('spoke', me, m)
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments = 0.004, 2
    return o


def hubcap(m, x, r=0.05):
    turned(m, [(r, x - 0.02), (r * 0.95, x), (r * 0.5, x + 0.012), (0, x + 0.014)], ALONG, 20)


def seat(x, y, z, m=leather, h=0.60, w=0.42):
    rbox(m, x, y, z, w - 0.02, 0.13, 0.48, 0.055, 4, Rx(-0.08))
    B = T(x, y + h * 0.56, z - 0.33) @ Rx(-0.18)
    at(rbox(m, 0, 0, 0, w, h, 0.13, 0.06, 4), B)
    for k in (-1, 1):
        rbox(m, x + k * (w / 2 - 0.02), y + 0.04, z, 0.07, 0.14, 0.46, 0.034, 3, Rx(-0.08))
        at(rbox(m, 0, 0, 0, 0.07, h * 0.8, 0.17, 0.034, 3), B @ T(k * (w / 2 - 0.02), -0.03, 0.03))


def wheelat(x, y, z, r=0.165, tilt=-0.55):
    M = T(x, y, z) @ Rx(tilt)
    ring(leather, r, 0.014, M, 26, 8)
    for a in (0, 2.2, -2.2):
        at(rbox(chrome, 0, -r / 2, 0, 0.022, r * 0.92, 0.008, 0.003, 1), M @ Rz(a))
    rod(black, (x, y, z), (x, y - 0.12, z + 0.20), 0.02)


def strut(m, a, b, r):
    rod(m, a, b, r, segs=10)


# ---------- the drift coupe ----------
CF, CB, CR = 1.30, -1.24, 0.36


def coupe():
    f = lambda z: bump(z, CF, 0.42)
    r = lambda z: bump(z, CB, 0.46)
    waist = cv((-2.1, 0.80), (-1.2, 0.83), (0, 0.80), (1.2, 0.83), (2.1, 0.72))
    B = Body(2.10, lambda z: waist(z) + 0.085 * f(z) + 0.125 * r(z) - 0.03 * bump(z, 0.05, 0.5),
             cv((-2.1, 0.90), (-1.6, 0.93), (-0.9, 0.92), (0.4, 0.86), (0.9, 0.83), (1.6, 0.74), (2.1, 0.60)),
             lambda z: cv((-2.1, 0.86), (-0.6, 0.80), (0.6, 0.78), (2.1, 0.62))(z) + 0.09 * f(z) + 0.12 * r(z),
             cv((-2.1, 0.34), (-1.5, 0.20), (1.6, 0.17), (2.1, 0.22)), nose=9, tail=10, square=3.2)
    mouth = at(plate(well, [[(-0.58, 0.0), (0.58, 0.0), (0.50, 0.17), (-0.50, 0.17)]], 0, 0, -0.5, 1, 0.004, 0), T(0, 0.28, 2.04))
    B.cut(B.wells((CF, CB), CR) + [mouth] + [rbox(well, sx * 0.72, 0.36, 2.02, 0.16, 0.16, 0.5, 0.03, 2) for sx in (-1, 1)] + [rbox(well, 0, 0.42, -2.08, 1.0, 0.16, 0.34, 0.03, 2)] + [rbox(well, sx * 0.99, 0.60, -0.62, 0.22, 0.20, 0.34, 0.04, 2, Rx(-0.2)) for sx in (-1, 1)])
    B.arches((CF, CB), CR, carbon, 0.020)
    # a mesh of little stars behind the mouth, a cream slash down each side
    stars = []
    for j in range(2):
        for i in range(9):
            cx, cy = (i - 4 + 0.5 * (j % 2)) * 0.105, 0.045 + j * 0.075
            stars.append([(cx + math.cos(k / 16 * math.tau) * (0.036 if k % 2 == 0 else 0.022), cy + math.sin(k / 16 * math.tau) * (0.036 if k % 2 == 0 else 0.022)) for k in range(16)])
    at(plate(gold, [[(-0.56, 0.0), (0.56, 0.0), (0.49, 0.165), (-0.49, 0.165)]] + stars, 0, 0, 0, 0.014, 0.002, 0), T(0, 0.282, 1.93))
    B.lineside(gold, 0.007, lambda z: 0.70 + 0.10 * r(z) + 0.05 * f(z), -1.85, 1.75, 60)
    for k in range(3):
        B.lineside(cream, 0.016, lambda z, k=k: 0.40 - k * 0.045 + 0.04 * (z + 0.6), -0.70 + k * 0.05, 0.72 - k * 0.09, 24)
    # skirts, splitter and diffuser in carbon
    for sx in (-1, 1):
        rbox(carbon, sx * 0.80, 0.175, 0.02, 0.16, 0.05, 1.62, 0.018, 2)
        rbox(carbon, sx * 0.885, 0.21, 0.02, 0.02, 0.09, 1.60, 0.008, 2)
    lip = [(x, 0.165, (B.end(max(-0.86, min(0.86, x)), 0.34) or Vector((0, 0, 1.8))).z + 0.09) for x in np.linspace(-0.88, 0.88, 23)]
    skin(carbon, [[(x, y + 0.165, z) for x, _, z in lip] + [(x, y + 0.165, 1.5) for x, _, _ in lip[::-1]] for y in (-0.012, 0.012)], close=True)
    for i in range(5):
        rbox(carbon, (i - 2) * 0.20, 0.25, -1.96, 0.016, 0.16, 0.36, 0.005, 1, Rx(0.35))
    for sx in (-1, 1):
        rod(chrome, (sx * 0.42, 0.33, -1.7), (sx * 0.42, 0.35, -2.13), 0.055, 0.062, 18)
        turned(well, [(0.052, 0), (0, 0)], T(sx * 0.42, 0.35, -2.1305) @ Rx(math.pi), 18)
    # four slim lamps in front, a light bar behind
    for sx in (-1, 1):
        for k in range(2):
            pts = [B.end(sx * x, 0.615 - k * 0.055 + 0.02 * (x - 0.45)) for x in np.linspace(0.42, 0.80, 10)]
            tube(lampm, [(p.x, p.y, p.z + 0.004) for p in pts if p], 0.016, res=2)
        pts = [B.end(sx * x, 0.50) for x in np.linspace(0.60, 0.80, 6)]
        tube(cyan, [(p.x, p.y, p.z + 0.002) for p in pts if p], 0.008, res=1)
        for k in range(2):
            p = B.end(sx * (0.52 + k * 0.20), 0.70, -1)
            ring(tail, 0.062, 0.017, T(p.x, p.y, p.z + 0.004) @ Ry(math.pi - sx * 0.12), 24, 8)
            turned(black, [(0.05, 0), (0, 0.004)], T(p.x, p.y, p.z + 0.002) @ Ry(math.pi - sx * 0.12), 20)
    B.lineend(tail, 0.007, lambda x: 0.80, -0.7, 0.7, -1, out=0.002)
    # bonnet: vents and shut lines
    for sx in (-1, 1):
        B.linetop(well, 0.0045, [(sx * x, z) for x, z in [(0.52, 1.85), (0.60, 1.5), (0.62, 1.1), (0.62, 0.78)]])
        for i in range(5):
            p = B.topat(sx * 0.30, 1.44 - i * 0.085)
            rbox(carbon, p.x, p.y + 0.004, p.z, 0.24 - i * 0.02, 0.012, 0.05, 0.004, 1, Rx(0.35))
        loop = [(0.62, 0.84), (0.66, 0.6), (0.58, 0.32), (0.40, 0.26), (-0.42, 0.26), (-0.56, 0.36), (-0.60, 0.62), (-0.52, 0.84)]
        pts = [B.side(q.x, q.y, sx) for q in smooth([(a, b, 0) for a, b in loop], 5)]
        tube(well, [tuple(p) for p in pts if p], 0.0045, res=1)
        h = B.side(-0.36, 0.72, sx)
        rbox(carbon, h.x + sx * 0.006, h.y, h.z, 0.016, 0.022, 0.16, 0.007, 2)
    # the fastback
    C = Cabin(cv((-1.75, 0.50), (-1.0, 0.66), (0, 0.72), (0.5, 0.70), (0.95, 0.60)), cv((-1.75, 0.885), (-0.9, 0.86), (0.95, 0.80)),
              cv((-1.75, 0.90), (-1.35, 1.00), (-0.75, 1.19), (-0.25, 1.265), (0.10, 1.25), (0.45, 1.10), (0.95, 0.80)), -1.75, 0.95)
    C.pane(tint, lambda u: 0.13 + 0.10 * math.sin(u * math.pi) - 0.02, lambda u: 0.86 - 0.16 * abs(2 * u - 1) ** 2, 0.42, math.pi - 0.42)
    C.pane(tint, lambda u: -0.62 - 0.06 * math.sin(u * math.pi), lambda u: -1.52 + 0.10 * abs(2 * u - 1) ** 2, 0.62, math.pi - 0.62)
    for a, b in ((0.10, 0.82), (math.pi - 0.10, math.pi - 0.82)):
        C.pane(tint, lambda u: 0.52 - 0.40 * u, lambda u: -0.34 + 0.06 * u, a, b, 14, 10)
        C.pane(tint, lambda u: -0.42 + 0.06 * u, lambda u: -0.98 + 0.42 * u, a, b, 10, 10)
    # two cream stripes over the roof, mirrors
    for sx in (-1, 1):
        th = math.pi / 2 + sx * 0.16
        tube(cream, [C.p(z, th, 0.004) for z in np.linspace(-0.58, 0.16, 12)], 0.012, res=1)
        rod(black, (sx * 0.70, 0.86, 0.52), (sx * 0.86, 0.92, 0.50), 0.012)
        ball(paint, sx * 0.90, 0.93, 0.50, 0.085, 0.048, 0.06, 16)
    # a tall wing on two swan necks
    for sx in (-1, 1):
        pipe(carbon, [(sx * 0.42, 0.90, -1.66), (sx * 0.42, 1.14, -1.72), (sx * 0.42, 1.27, -1.86), (sx * 0.42, 1.24, -1.95)], 0.016, 6, 2)
        rbox(carbon, sx * 0.88, 1.20, -1.96, 0.016, 0.20, 0.36, 0.007, 2)
    foil = [(math.cos(a) * 0.155 - 1.96, 1.215 + math.sin(a) * (0.020 if math.sin(a) > 0 else 0.012) + 0.03 * math.cos(a) ** 2 - 0.04 * math.cos(a)) for a in np.linspace(0, math.tau, 18, endpoint=False)]
    skin(paint, [[(x, y, z) for z, y in foil] for x in np.linspace(-0.88, 0.88, 9)])
    gather('coupe', 0.5)
    r_, a_ = rim(CR, 0.25, 0.085)
    for i in range(6):
        for d in (-0.11, 0.11):
            spoke(gold, 0.05, r_ - 0.006, 0.016, 0.012, a_ * 0.75, a_ * 0.98, 0.010, i / 6 * math.tau + d, 0.0)
    turned(gold, [(0.03, a_ * 0.5), (0.062, a_ * 0.6), (0.058, a_ * 0.95), (0.02, a_ * 1.0), (0, a_ * 1.0)], ALONG, 18)
    hubcap(black, a_ * 1.05, 0.026)
    ring(cream, r_ + 0.028, 0.006, T(0.116, 0, 0) @ ALONG, 40, 6)
    gather('coupe_wheel', 0.7)


# ---------- the hypercar ----------
HF, HB, HR = 1.42, -1.30, 0.365


def hyper():
    f = lambda z: bump(z, HF, 0.42)
    r = lambda z: bump(z, HB, 0.50)
    B = Body(2.28, lambda z: cv((-2.3, 0.86), (-1.0, 0.86), (-0.1, 0.76), (0.9, 0.80), (2.3, 0.70))(z) + 0.10 * f(z) + 0.12 * r(z),
             cv((-2.28, 0.78), (-1.7, 0.83), (-0.8, 0.84), (0.4, 0.70), (1.0, 0.60), (1.7, 0.50), (2.28, 0.36)),
             lambda z: cv((-2.28, 0.78), (-0.6, 0.72), (0.5, 0.60), (2.28, 0.40))(z) + 0.335 * bump(z, HF, 0.46) + 0.12 * r(z),
             cv((-2.28, 0.36), (-1.7, 0.16), (1.9, 0.12), (2.28, 0.17)), nose=12, tail=14, yc=0.36, square=3.4, rows=64)
    cuts = B.wells((HF, HB), HR, 0.83, 0.04, 0.24) + [rbox(well, 0, 0.50, -2.24, 1.36, 0.30, 0.34, 0.05, 3)]
    for sx in (-1, 1):
        cuts.append(rbox(well, sx * 0.92, 0.47, -0.42, 0.36, 0.26, 0.60, 0.05, 3, Ry(-sx * 0.30)))  # the big side scoops
        cuts.append(rbox(well, sx * 0.56, 0.26, 2.20, 0.42, 0.10, 0.5, 0.03, 2))
    B.cut(cuts, 0.010)
    B.arches((HF, HB), HR, gold, 0.008)
    # the long low blade along the sill, and the scoop's edge
    for sx in (-1, 1):
        rbox(carbon, sx * 0.80, 0.135, 0.05, 0.24, 0.035, 1.90, 0.012, 2)
        rbox(gold, sx * 0.918, 0.137, 0.05, 0.012, 0.014, 1.86, 0.005, 1)
        pts = [(sx * 0.80, 0.60, -0.10), (sx * 0.88, 0.66, -0.40), (sx * 0.955, 0.66, -0.68), (sx * 0.965, 0.50, -0.74), (sx * 0.93, 0.34, -0.66), (sx * 0.82, 0.30, -0.20)]
        pipe(gold, pts, 0.008, 6, 1)
        pts = [B.side(z, y, sx) for z, y in [(0.86, 0.60), (0.84, 0.36), (0.70, 0.22), (0.0, 0.20), (-0.06, 0.30)]]
        tube(well, [tuple(p) for p in smooth([p for p in pts if p], 6)], 0.0045, res=1)
    lip = [(x, 0, (B.end(max(-0.80, min(0.80, x)), 0.24) or Vector((0, 0, 2.1))).z + 0.07) for x in np.linspace(-0.86, 0.86, 23)]
    skin(carbon, [[(x, y, z) for x, _, z in lip] + [(x, y, 1.75) for x, _, _ in lip[::-1]] for y in (0.10, 0.125)], close=True)
    for sx in (-1, 1):
        rbox(carbon, sx * 0.86, 0.18, 2.06, 0.014, 0.14, 0.30, 0.005, 1)
    # eyes: three short dashes climbing each wing; one line right across the back
    for sx in (-1, 1):
        for k in range(4):
            x0 = 0.42 + k * 0.105
            pts = [B.end(sx * x, 0.375 + 0.16 * (x - 0.4)) for x in np.linspace(x0, x0 + 0.075, 4)]
            tube(lampm, [(p.x, p.y, p.z + 0.003) for p in pts if p], 0.012, res=2)
        B.linetop(cyan, 0.006, [(sx * (0.66 + 0.05 * u), 2.02 - u * 0.42) for u in np.linspace(0, 1, 8)], 0.004)
    B.lineend(tail, 0.013, lambda x: 0.705 - 0.05 * x * x, -0.86, 0.86, -1, 34, 0.003)
    for i in range(7):
        rbox(carbon, (i - 3) * 0.19, 0.27, -2.10, 0.014, 0.20, 0.44, 0.005, 1, Rx(0.42))
    at(plate(gold, [[(math.cos(k / 6 * math.tau + math.pi / 6) * 0.11, math.sin(k / 6 * math.tau + math.pi / 6) * 0.11) for k in range(6)], [(math.cos(k / 6 * math.tau + math.pi / 6) * 0.088, math.sin(k / 6 * math.tau + math.pi / 6) * 0.088) for k in range(6)][::-1]], 0, 0, 0, 0.10, 0.004, 1), T(0, 0.50, -2.20))
    for sx in (-1, 1):
        rod(chrome, (sx * 0.045, 0.50, -1.95), (sx * 0.045, 0.50, -2.19), 0.036, 0.040, 16)
    # the canopy: one dark bubble from nose to spine
    C = Cabin(cv((-1.25, 0.20), (-0.7, 0.44), (0, 0.60), (0.5, 0.60), (1.12, 0.42)), cv((-1.25, 0.80), (-0.4, 0.78), (0.4, 0.68), (1.12, 0.55)),
              cv((-1.25, 0.86), (-0.7, 1.01), (-0.15, 1.095), (0.15, 1.085), (0.6, 0.92), (1.12, 0.555)), -1.25, 1.12, 0.7)
    C.pane(tint, lambda u: -0.02 + 0.10 * math.sin(u * math.pi), lambda u: 1.04 - 0.22 * abs(2 * u - 1) ** 2, 0.34, math.pi - 0.34)
    for a, b in ((0.08, 0.92), (math.pi - 0.08, math.pi - 0.92)):
        C.pane(tint, lambda u: 0.52 - 0.52 * u, lambda u: -0.62 + 0.12 * u, a, b, 16, 10)
    for i in range(6):  # louvres down the back
        z = -0.42 - i * 0.10
        rows = [C.p(z, th, 0.010) for th in np.linspace(1.12, math.pi - 1.12, 9)]
        tube(carbon, rows, 0.012, res=1)
    # the fin, and a wing on it
    fin = [(-0.55, 1.04), (-1.10, 1.02), (-1.72, 1.13), (-2.02, 1.14), (-2.06, 0.84), (-1.2, 0.80)]
    at(plate(paint, [fin], 0, 0, 0, 0.022, 0.006, 1), T(0.011, 0, 0) @ Ry(-math.pi / 2))
    foil = [(math.cos(a) * 0.17 - 2.04, 1.12 + math.sin(a) * (0.018 if math.sin(a) > 0 else 0.010) - 0.03 * math.cos(a)) for a in np.linspace(0, math.tau, 18, endpoint=False)]
    skin(carbon, [[(x, y - 0.16 * abs(x / 0.92) ** 3, z + 0.12 * abs(x)) for z, y in foil] for x in np.linspace(-0.92, 0.92, 19)])
    for sx in (-1, 1):
        rbox(gold, sx * 0.925, 0.95, -1.93, 0.012, 0.13, 0.34, 0.005, 1)
        rod(black, (sx * 0.56, 0.74, 0.62), (sx * 0.84, 0.82, 0.66), 0.010)
        ball(paint, sx * 0.88, 0.83, 0.65, 0.075, 0.035, 0.055, 14)
    # a peacock-feather line up the bonnet
    B.linetop(gold, 0.006, [(0, z) for z in np.linspace(1.16, 2.16, 14)], 0.002)
    for sx in (-1, 1):
        B.linetop(gold, 0.004, [(sx * 0.10 * math.sin(u * math.pi), 1.20 + u * 0.9) for u in np.linspace(0, 1, 14)], 0.002)
    gather('hyper', 0.5)
    r_, a_ = rim(HR, 0.27, 0.07)
    for i in range(12):
        spoke(carbon if i % 2 else gold, 0.045, r_ - 0.006, 0.010, 0.020, a_ * 0.6, a_ * 0.96, 0.008, i / 12 * math.tau, 0.32)
    turned(gold, [(0.05, a_ * 0.55), (0.045, a_ * 0.9), (0.02, a_ * 1.0), (0, a_ * 1.0)], ALONG, 6)
    gather('hyper_wheel', 0.8)


# ---------- the electric hatch ----------
EF, EB, ER = 1.06, -1.04, 0.33


def hatch():
    f = lambda z: bump(z, EF, 0.36)
    r = lambda z: bump(z, EB, 0.36)
    B = Body(1.66, lambda z: 0.75 + 0.055 * f(z) + 0.06 * r(z),
             cv((-1.66, 0.92), (-0.6, 0.95), (0.6, 0.93), (1.1, 0.88), (1.66, 0.74)),
             lambda z: cv((-1.66, 0.90), (0.5, 0.88), (1.66, 0.72))(z) + 0.05 * f(z) + 0.05 * r(z),
             cv((-1.66, 0.27), (1.66, 0.25)), nose=6, tail=8, yc=0.56, square=2.5, rows=50)
    B.cut(B.wells((EF, EB), ER, 0.74) + [rbox(well, 0, 0.34, 1.64, 0.80, 0.09, 0.4, 0.035, 3)])
    B.arches((EF, EB), ER, black, 0.022, out=-0.004)
    for sx in (-1, 1):
        rbox(black, sx * 0.735, 0.27, 0.01, 0.05, 0.08, 1.36, 0.02, 2)
        # doors and a round charging port
        loop = [(0.50, 0.90), (0.54, 0.66), (0.46, 0.36), (0.32, 0.32), (-0.44, 0.32), (-0.56, 0.44), (-0.60, 0.66), (-0.56, 0.92)]
        pts = [B.side(q.x, q.y, sx) for q in smooth([(a, b, 0) for a, b in loop], 5)]
        tube(well, [tuple(p) for p in pts if p], 0.0045, res=1)
        h = B.side(-0.40, 0.80, sx)
        rbox(chrome, h.x + sx * 0.008, h.y, h.z, 0.016, 0.022, 0.14, 0.008, 2)
        # a smiling lamp each side: a ring of light with a bright pupil
        p = B.end(sx * 0.50, 0.665)
        M = T(p.x, p.y, p.z - 0.018) @ Ry(sx * 0.24) @ Rx(-0.14)
        turned(black, [(0.132, 0.0), (0.128, 0.026), (0.0, 0.034)], M, 32)
        ring(lampm, 0.105, 0.013, M @ T(0, 0, 0.028), 32, 8)
        turned(lampm, [(0.045, 0.030), (0.034, 0.046), (0, 0.052)], M, 18)
        # tail: a tall stack of dashes
        for k in range(5):
            q = B.end(sx * 0.60, 0.56 + k * 0.062, -1)
            rbox(tail, q.x, q.y, q.z + 0.002, 0.15, 0.036, 0.030, 0.010, 2, Ry(-sx * 0.10))
    p = B.side(0.86, 0.80, 1)
    ring(cyan, 0.045, 0.006, T(p.x + 0.002, p.y, p.z) @ ALONG, 24, 6)
    B.lineend(cyan, 0.008, lambda x: 0.665, -0.34, 0.34, 1, out=0.002)
    B.lineend(white, 0.030, lambda x: 0.46, -0.50, 0.50, 1, out=-0.012)
    B.lineend(white, 0.030, lambda x: 0.42, -0.54, 0.54, -1, out=-0.012)
    B.lineside(white, 0.012, lambda z: 0.845 + 0.035 * f(z) + 0.035 * r(z), -1.40, 1.36, 44)
    B.linetop(well, 0.0045, [(x, 1.42 - 0.12 * abs(x)) for x in np.linspace(-0.44, 0.44, 11)])
    # the cabin: tall and round, under a white roof
    C = Cabin(cv((-1.52, 0.60), (-1.0, 0.68), (0.3, 0.69), (1.08, 0.56)), cv((-1.52, 0.90), (1.08, 0.885)),
              cv((-1.52, 0.92), (-1.42, 1.18), (-1.22, 1.39), (-0.7, 1.485), (-0.1, 1.49), (0.28, 1.43), (0.70, 1.20), (1.08, 0.90)), -1.52, 1.08, 0.5)
    C.pane(tint, lambda u: 0.36 + 0.05 * math.sin(u * math.pi), lambda u: 0.99 - 0.12 * abs(2 * u - 1) ** 2, 0.40, math.pi - 0.40)
    C.pane(tint, lambda u: -1.28 - 0.02 * math.sin(u * math.pi), lambda u: -1.475, 0.44, math.pi - 0.44, 14)
    for a, b in ((0.10, 0.80), (math.pi - 0.10, math.pi - 0.80)):
        C.pane(tint, lambda u: 0.60 - 0.28 * u, lambda u: -0.30, a, b, 12, 10)
        C.pane(tint, lambda u: -0.38, lambda u: -1.20 + 0.06 * u, a, b, 12, 10)
    rows = [[C.p(z, th, 0.010) for th in np.linspace(0.98, math.pi - 0.98, 15)] for z in np.linspace(-1.20, 0.26, 16)]
    skin(white, rows, close=False).modifiers.new('t', 'SOLIDIFY').thickness = 0.012
    # solar jaali set in the roof
    for i in range(5):
        for sx in (-1, 0, 1):
            th = math.pi / 2 + sx * 0.24
            q = C.p(-0.95 + i * 0.24, th, 0.014)
            rbox(tint, q[0], q[1] + 0.006, q[2], 0.20, 0.008, 0.19, 0.004, 1, Rz(-sx * 0.05))
    for sx in (-1, 1):
        rod(black, (sx * 0.68, 0.94, 0.60), (sx * 0.80, 0.99, 0.58), 0.012)
        ball(white, sx * 0.84, 1.0, 0.58, 0.075, 0.055, 0.055, 14)
    rbox(paint, 0, 1.40, -1.40, 1.02, 0.03, 0.20, 0.012, 2, Rx(-0.10))
    rod(black, (0, 1.48, -0.9), (0, 1.66, -1.05), 0.008, 0.004)
    gather('hatch', 0.5)
    r_, a_ = rim(ER, 0.20, 0.085)
    disc = [(math.cos(i / 40 * math.tau) * (r_ - 0.01), math.sin(i / 40 * math.tau) * (r_ - 0.01)) for i in range(40)]
    holes = []
    for i in range(5):
        a = i / 5 * math.tau
        holes.append([(math.cos(a + t) * q, math.sin(a + t) * q) for t, q in ((-0.42, 0.205), (-0.2, 0.215), (0.02, 0.218), (0.06, 0.10), (-0.02, 0.085), (-0.14, 0.09))])
    at(plate(white, [disc] + holes, 0, 0, 0, 0.018, 0.005, 1), T(a_ * 0.8, 0, 0) @ ALONG)
    hubcap(cyan, a_ * 1.15, 0.03)
    gather('hatch_wheel', 0.7)


# ---------- the dune runner ----------
JF, JB, JR = 1.22, -1.18, 0.45


def jeep():
    B = Body(1.80, lambda z: cv((-1.8, 0.74), (0.4, 0.74), (0.75, 0.66), (1.8, 0.56))(z),
             cv((-1.8, 1.06), (0.45, 1.06), (0.75, 1.10), (1.8, 1.02)), cv((-1.8, 1.05), (0.5, 1.05), (1.8, 0.99)), cv((-1.8, 0.56), (1.8, 0.56)),
             nose=26, tail=30, yc=0.80, square=5, rows=50, n=4)
    cuts = [rbox(black, 0, 1.12, -0.42, 1.26, 0.92, 1.90, 0.09, 3)]
    for z in (JF, JB):
        for sx in (-1, 1):
            cuts.append(rbox(well, sx * 0.80, 0.56, z, 0.56, 0.80, 1.06, 0.18, 4))
    for i in range(7):  # seven... arches, for a grille
        cuts.append(at(plate(well, [arch(0.075, 0.25, 0.16, 2)], 0, 0, -0.2, 0.4, 0.002, 0), T((i - 3) * 0.105, 0.70, 1.80)))
    B.cut(cuts, 0.016)
    for i in range(7):
        a = arch(0.075, 0.25, 0.16, 2)
        tube(gold, [((i - 3) * 0.105 + x, 0.70 + y, 1.792) for x, y in a], 0.006, True, 1)
    # flat flares over the wheels
    for z in (JF, JB):
        for sx in (-1, 1):
            pts = [(z + 0.62, 0.70), (z + 0.50, 0.98), (z + 0.30, 1.06), (z - 0.30, 1.06), (z - 0.50, 0.98), (z - 0.64, 0.66)]
            row = [(q.x, q.y) for q in smooth([(a, b, 0) for a, b in pts], 4)]
            skin(carbon, [[(sx * (0.60 + 0.36 * u), y - (0.035 * u * u), zz) for zz, y in row] + [(sx * (0.60 + 0.36 * u), y - 0.03 - (0.035 * u * u), zz) for zz, y in row[::-1]] for u in np.linspace(0, 1, 5)])
            for i in range(5):
                q = row[4 + i * 3]
                ball(steel, sx * 0.93, q[1] + 0.0, q[0], 0.010, 0.010, 0.010, 6)
    # lamps in cream rings, a winch and a steel bumper
    for sx in (-1, 1):
        M = T(sx * 0.455, 0.86, 1.785)
        turned(cream, [(0.118, -0.02), (0.122, 0.018), (0.100, 0.024), (0.096, 0.0)], M, 28)
        turned(lampm, [(0.095, 0.004), (0.07, 0.026), (0, 0.036)], M, 24)
        turned(amber, [(0.032, 0), (0.024, 0.016), (0, 0.02)], T(sx * 0.455, 0.70, 1.79), 14)
        rbox(tail, sx * 0.62, 0.90, -1.80, 0.085, 0.16, 0.04, 0.015, 2)
        rbox(amber, sx * 0.62, 0.79, -1.80, 0.085, 0.04, 0.036, 0.012, 2)
        ring(gold, 0.04, 0.012, T(sx * 0.42, 0.55, 2.03) @ Ry(math.pi / 2), 18, 8)
        rod(steel, (sx * 0.34, 0.58, 1.6), (sx * 0.34, 0.58, 1.96), 0.035, segs=8)
        # rock rails, steps
        rod(carbon, (sx * 0.84, 0.50, -0.62), (sx * 0.84, 0.50, 0.66), 0.032, segs=12)
        for z in (-0.5, 0.05, 0.55):
            rod(carbon, (sx * 0.62, 0.56, z), (sx * 0.84, 0.50, z), 0.02, segs=8)
    rbox(carbon, 0, 0.585, 1.93, 1.36, 0.15, 0.13, 0.03, 3)
    turned(steel, [(0, -0.16), (0.07, -0.16), (0.07, -0.14), (0.042, -0.135), (0.042, 0.135), (0.07, 0.14), (0.07, 0.16), (0, 0.16)], T(0, 0.70, 1.92) @ ALONG, 20)
    rbox(carbon, 0, 0.585, -1.88, 1.30, 0.13, 0.11, 0.03, 3)
    # bonnet: ribs, catches, a cream star
    for sx in (-1, 1):
        B.linetop(well, 0.005, [(sx * x, z) for x, z in [(0.52, 1.72), (0.56, 1.3), (0.60, 0.86)]])
        rbox(carbon, sx * 0.26, 1.095, 1.12, 0.10, 0.03, 0.62, 0.012, 2)
        rbox(chrome, sx * 0.56, 1.03, 1.30, 0.03, 0.06, 0.05, 0.008, 1)
    st = [(math.cos(k / 16 * math.tau) * (0.13 if k % 2 == 0 else 0.075), math.sin(k / 16 * math.tau) * (0.13 if k % 2 == 0 else 0.075)) for k in range(16)]
    q = B.topat(0, 1.15)
    at(plate(cream, [st], 0, 0, 0, 0.006, 0.001, 0), T(0, q.y - 0.001, 1.15) @ Rx(-math.pi / 2 + 0.045))
    # snorkel up the driver's side, a shovel and a jerrycan
    pipe(black, [(0.60, 1.02, 1.0), (0.70, 1.10, 0.9), (0.715, 1.30, 0.70), (0.70, 1.78, 0.56)], 0.032, 6, 2)
    ball(black, 0.70, 1.82, 0.58, 0.05, 0.05, 0.06, 14)
    rbox(maroon, 0.0, 1.18, -1.62, 0.36, 0.44, 0.17, 0.035, 3)
    rod(gold, (-0.05, 1.42, -1.62), (0.05, 1.42, -1.62), 0.02, segs=8)
    # dash, seats, wheel
    rbox(black, 0, 1.06, 0.46, 1.28, 0.20, 0.18, 0.05, 3, Rx(-0.2))
    for x in (-0.42, -0.30, 0.0):
        turned(lampm if x else cyan, [(0.042, 0.0), (0, 0.003)], T(x, 1.085, 0.372) @ Rx(math.pi - 0.2), 16)
        ring(chrome, 0.045, 0.006, T(x, 1.085, 0.372) @ Rx(math.pi - 0.2), 18, 6)
    for sx in (-1, 1):
        seat(sx * 0.34, 0.84, -0.22, leather, 0.62, 0.44)
    rbox(leather, 0, 0.90, -1.12, 1.10, 0.13, 0.42, 0.05, 3)
    rbox(leather, 0, 1.16, -1.34, 1.10, 0.46, 0.12, 0.05, 3, Rx(-0.12))
    rbox(black, 0, 0.72, -0.4, 1.24, 0.03, 1.86, 0.01, 1)
    wheelat(-0.34, 1.26, 0.22, 0.18, -0.6)
    # windscreen frame, and a cage of tube over the lot
    zt = 0.42
    fr = [(-0.64, 1.10, 0.62), (-0.60, 1.72, zt), (0.60, 1.72, zt), (0.64, 1.10, 0.62)]
    tube(paint, fr, 0.032, True, 2)
    g = skin(glass, [[(-0.61 + 1.22 * u, 1.13, 0.61), (-0.58 + 1.16 * u, 1.69, zt + 0.01)] for u in (0, 0.5, 1)], close=False)
    g.modifiers.new('t', 'SOLIDIFY').thickness = 0.008
    for sx in (-1, 1):
        pipe(carbon, [(sx * 0.66, 1.02, -0.62), (sx * 0.655, 1.5, -0.62), (sx * 0.62, 1.80, -0.62), (sx * 0.5, 1.88, -0.62), (0, 1.89, -0.62)], 0.030, 6, 2)
        pipe(carbon, [(sx * 0.61, 1.73, zt), (sx * 0.62, 1.83, 0.2), (sx * 0.62, 1.84, -0.5), (sx * 0.62, 1.78, -1.0), (sx * 0.63, 1.3, -1.58), (sx * 0.63, 1.05, -1.66)], 0.028, 6, 2)
        rod(carbon, (sx * 0.62, 1.84, -0.4), (0, 1.89, -0.62), 0.02, segs=8)
    rbox(carbon, 0, 1.83, 0.30, 1.16, 0.06, 0.07, 0.02, 2)
    for i in range(6):
        turned(lampm, [(0.062, 0.03), (0.045, 0.044), (0, 0.05)], T((i - 2.5) * 0.18, 1.90, 0.30), 18)
        turned(black, [(0.045, -0.05), (0.07, 0.0), (0.072, 0.036), (0.062, 0.036)], T((i - 2.5) * 0.18, 1.90, 0.30), 18)
    # a striped canvas half-roof
    rows = [[(-0.60 + 1.20 * u, 1.868 + 0.035 * math.sin(u * math.pi), z) for u in np.linspace(0, 1, 13)] for z in np.linspace(-0.60, 0.22, 7)]
    skin(cream, rows, close=False).modifiers.new('t', 'SOLIDIFY').thickness = 0.014
    for k in range(4):
        x = (k - 1.5) * 0.29
        rbox(maroon, x, 1.868 + 0.035 * math.sin((x + 0.6) / 1.2 * math.pi) + 0.004, -0.19, 0.12, 0.014, 0.83, 0.005, 1, Rz(-x * 0.09))
    # the spare on the tailgate
    M = T(0, 0.98, -2.0) @ Ry(math.pi / 2)
    p = [(0.27, -0.10), (0.33, -0.125), (0.42, -0.11), (0.445, -0.06), (0.445, 0.06), (0.42, 0.11), (0.33, 0.125), (0.27, 0.10), (0.27, -0.10)]
    turned(rubber, p, M @ ALONG, 36)
    turned(cream, [(0.28, -0.04), (0.15, -0.06), (0, -0.065)], T(0, 0.98, -2.0) @ Rx(0), 28)
    turned(gold, [(0.10, -0.075), (0.09, -0.085), (0, -0.09)], T(0, 0.98, -2.0), 18)
    gather('jeep', 0.55)
    tyre(JR, 0.29, 0.17, 44)
    for i in range(24):  # knobbles
        a = i / 24 * math.tau
        for sx, d in ((-1, 0), (1, 0.13)):
            at(rbox(rubber, 0, 0, 0, 0.085, 0.030, 0.062, 0.008, 1), Matrix.Rotation(a + d, 4, 'X') @ T(sx * 0.085, JR + 0.004, 0) @ Ry(sx * 0.35))
    r_ = JR - 0.168
    turned(cream, [(r_, -0.12), (r_ - 0.02, -0.08), (r_ - 0.03, 0.05), (r_ - 0.01, 0.10), (r_ + 0.006, 0.115), (r_ - 0.018, 0.118), (r_ - 0.034, 0.07), (0.15, 0.045), (0.09, 0.075), (0, 0.08)], ALONG, 36)
    for i in range(8):
        a = i / 8 * math.tau
        turned(well, [(0.026, 0), (0, 0)], Matrix.Rotation(a, 4, 'X') @ T(0.060, 0.195, 0) @ Rz(-0.15) @ ALONG, 12)
    for i in range(6):
        a = i / 6 * math.tau
        turned(chrome, [(0.012, 0.07), (0.012, 0.092), (0, 0.095)], ALONG @ T(math.cos(a) * 0.075, math.sin(a) * 0.075, 0), 6)
    turned(gold, [(0.05, 0.07), (0.045, 0.11), (0, 0.118)], ALONG, 16)
    gather('jeep_wheel', 0.7)


# ---------- the auto-rickshaw ----------
AF, AB, AR = 0.98, -0.66, 0.25
AX = 0.52


def auto():
    # the nose: a rounded cowl over the front wheel, running back into a tub
    B = Body(1.34, cv((-1.34, 0.62), (-0.2, 0.63), (0.35, 0.58), (0.8, 0.44), (1.34, 0.26)),
             cv((-1.34, 0.86), (0.2, 0.86), (0.55, 0.92), (1.0, 0.88), (1.34, 0.72)), cv((-1.34, 0.85), (0.3, 0.85), (1.34, 0.68)), cv((-1.34, 0.34), (0.3, 0.27), (0.75, 0.36), (1.34, 0.46)),
             nose=5, tail=14, yc=0.60, square=2.6, rows=46, n=4)
    cuts = [rbox(black, 0, 1.02, 0.10, 1.02, 1.00, 0.86, 0.08, 3), rbox(black, 0, 1.12, -0.74, 1.06, 0.92, 0.66, 0.08, 3), rbox(well, 0, 0.30, 0.98, 0.20, 0.52, 0.62, 0.05, 3)]
    for sx in (-1, 1):
        cuts.append(turned(well, [(0, -0.2), (AR + 0.05, -0.2), (AR + 0.05, 0.3), (0, 0.3)], T(sx * (AX + 0.08), AR + 0.02, AB) @ ALONG, 32))
        cuts.append(rbox(black, sx * 0.62, 0.86, 0.10, 0.40, 0.72, 0.62, 0.10, 4))  # you climb in here
    B.cut(cuts, 0.012)
    B.arches((AB,), AR + 0.01, gold, 0.010, 0.056, -4, 184)
    B.lineside(cream, 0.022, lambda z: 0.62, -1.26, -0.30, 24)
    B.lineside(maroon, 0.012, lambda z: 0.56, -1.26, -0.30, 24)
    # one big round lamp in front, two little ones, a painted moustache of brass
    p = B.end(0, 0.72)
    M = T(0, 0.735, p.z - 0.05) @ Rx(-0.08)
    turned(paint, [(0.07, -0.14), (0.115, -0.04), (0.128, 0.04)], M, 28)
    turned(chrome, [(0.126, 0.03), (0.132, 0.05), (0.118, 0.062), (0.108, 0.045)], M, 28)
    turned(lampm, [(0.108, 0.045), (0.08, 0.064), (0, 0.075)], M, 24)
    for sx in (-1, 1):
        q = B.end(sx * 0.27, 0.70)
        ball(amber, q.x, q.y, q.z, 0.045, 0.032, 0.026, 12)
        pipe(gold, [(sx * 0.03, 0.555, (B.end(0.03, 0.56)).z + 0.012), (sx * 0.14, 0.52, (B.end(0.14, 0.54)).z + 0.012), (sx * 0.24, 0.56, (B.end(0.24, 0.56)).z + 0.010), (sx * 0.29, 0.62, (B.end(0.29, 0.62)).z + 0.006)], 0.012, 5, 2)
        rbox(tail, sx * 0.50, 0.66, -1.35, 0.12, 0.07, 0.03, 0.012, 2)
        rbox(amber, sx * 0.36, 0.66, -1.35, 0.08, 0.07, 0.03, 0.012, 2)
    # mudguard and fork
    pts = [(math.cos(a) * (AR + 0.05), math.sin(a) * (AR + 0.05)) for a in np.linspace(math.radians(12), math.radians(168), 14)]
    skin(paint, [[(x, AR + y - 0.10 * abs(x / 0.11) ** 2 * 0.12, AF + z) for z, y in pts] + [(x, AR + y - 0.012 - 0.10 * abs(x / 0.11) ** 2 * 0.12, AF + z) for z, y in pts[::-1]] for x in np.linspace(-0.11, 0.11, 7)])
    # bumper bar, floor, seats
    pipe(chrome, [(-0.40, 0.38, 0.96), (-0.33, 0.38, 1.30), (0, 0.38, 1.44), (0.33, 0.38, 1.30), (0.40, 0.38, 0.96)], 0.018, 6, 2)
    rbox(chrome, 0, 0.42, -1.40, 1.10, 0.05, 0.05, 0.018, 2)
    rbox(black, 0, 0.33, 0.1, 1.0, 0.03, 0.9, 0.01, 1)
    rbox(leather, 0, 0.72, -0.12, 0.62, 0.12, 0.34, 0.05, 3)
    rbox(leather, 0, 0.92, -0.31, 0.56, 0.26, 0.09, 0.04, 3, Rx(-0.08))
    rbox(maroon, 0, 0.70, -0.78, 1.02, 0.14, 0.44, 0.05, 3)
    rbox(maroon, 0, 1.00, -1.03, 1.02, 0.46, 0.12, 0.05, 3, Rx(-0.10))
    for i in range(6):
        tube(gold, [((i - 2.5) * 0.17, 0.80, -0.955), ((i - 2.5) * 0.17, 1.20, -1.005)], 0.006, res=1)
    # handlebar and dash
    rbox(paint, 0, 0.98, 0.56, 0.60, 0.16, 0.10, 0.04, 3, Rx(-0.35))
    turned(lampm, [(0.055, 0), (0, 0.004)], T(0, 1.0, 0.498) @ Rx(math.pi - 0.35), 18)
    ring(gold, 0.058, 0.008, T(0, 1.0, 0.498) @ Rx(math.pi - 0.35), 20, 6)
    # posts, windscreen, roof
    for sx in (-1, 1):
        pipe(paint, [(sx * 0.47, 0.90, 0.62), (sx * 0.50, 1.25, 0.52), (sx * 0.53, 1.60, 0.40)], 0.024, 6, 2)
        pipe(paint, [(sx * 0.575, 0.85, -0.38), (sx * 0.57, 1.25, -0.40), (sx * 0.55, 1.62, -0.42)], 0.022, 5, 2)
        pipe(paint, [(sx * 0.58, 0.85, -1.26), (sx * 0.57, 1.25, -1.25), (sx * 0.55, 1.62, -1.18)], 0.022, 5, 2)
        rod(chrome, (sx * 0.55, 0.96, -0.40), (sx * 0.57, 0.96, -1.24), 0.012, segs=8)
        rod(black, (sx * 0.49, 1.14, 0.55), (sx * 0.64, 1.22, 0.62), 0.008)
        ball(chrome, sx * 0.68, 1.23, 0.61, 0.055, 0.045, 0.018, 14)
    g = skin(glass, [[(-0.46 + 0.92 * u, 0.93, 0.63 + 0.05 * math.sin(u * math.pi)), (-0.50 + 1.0 * u, 1.58, 0.42 + 0.05 * math.sin(u * math.pi))] for u in np.linspace(0, 1, 9)], close=False)
    g.modifiers.new('t', 'SOLIDIFY').thickness = 0.008
    tube(black, [(-0.46 + 0.92 * u, 0.93, 0.63 + 0.05 * math.sin(u * math.pi)) for u in np.linspace(0, 1, 9)], 0.012, res=1)
    zs = np.linspace(-1.34, 0.62, 15)
    def roof(z):
        t = (z + 0.36) / 0.98
        k = max(0.0, 1 - abs(t) ** 6) ** (1 / 3)
        return [(math.cos(a) * 0.63 * (0.86 + 0.14 * k), 1.60 + 0.17 * max(0, math.sin(a)) ** 0.6 * (0.35 + 0.65 * k), z) for a in np.linspace(0, math.pi, 21)]
    skin(canvas, [roof(z) + [(-0.55, 1.585, z), (0.55, 1.585, z)] for z in zs])
    tube(gold, [(0.632, 1.60, z) for z in zs] , 0.012, res=1)
    tube(gold, [(-0.632, 1.60, z) for z in zs], 0.012, res=1)
    tube(gold, [(p[0], p[1], 0.632) for p in roof(0.62)], 0.012, res=1)
    # painted diamonds along the roof's edge, tassels of marigold under it
    for sx in (-1, 1):
        for i in range(9):
            z = -1.18 + i * 0.205
            rbox((cream, amber, maroon)[i % 3], sx * 0.628, 1.645, z, 0.012, 0.062, 0.062, 0.003, 1, Rx(math.pi / 4))
        for i in range(12):
            z = -1.24 + i * 0.155
            ball(amber if i % 2 else gold, sx * 0.60, 1.565, z, 0.022, 0.026, 0.022, 8)
    for i in range(9):
        x = (i - 4) * 0.115
        ball(amber if i % 2 else maroon, x, 1.575 - 0.0 * x, 0.545, 0.022, 0.030, 0.022, 8)
    rbox(cream, 0, 1.70, 0.60, 0.50, 0.10, 0.035, 0.014, 2)
    # the turbo: a big pipe out of the back, and a flap of a spoiler
    pipe(chrome, [(0.30, 0.42, -1.2), (0.34, 0.42, -1.42), (0.36, 0.52, -1.52), (0.36, 0.70, -1.56)], 0.042, 6, 3)
    turned(well, [(0.040, 0), (0, 0)], T(0.36, 0.7005, -1.56) @ Rx(-math.pi / 2), 16)
    ball(steel, 0.10, 0.44, -1.40, 0.10, 0.10, 0.07, 18)
    ring(gold, 0.075, 0.016, T(0.10, 0.44, -1.45), 22, 8)
    for sx in (-1, 1):
        strut(chrome, (sx * 0.36, 1.70, -1.18), (sx * 0.36, 1.84, -1.34), 0.012)
    rbox(paint, 0, 1.85, -1.36, 1.10, 0.025, 0.22, 0.010, 2, Rx(0.22))
    # plate on the back, cream and gold
    rbox(cream, 0, 0.55, -1.352, 0.34, 0.12, 0.02, 0.008, 2)
    for i in range(6):
        rbox(gold if i % 5 == 0 else black, (i - 2.5) * 0.05, 0.55, -1.366, 0.028, 0.06, 0.006, 0.002, 1)
    gather('auto', 0.6)
    # the bars turn: modelled about their own centre
    pipe(black, [(-0.30, 0.02, -0.03), (-0.16, 0.0, 0.02), (0, -0.02, 0.04), (0.16, 0.0, 0.02), (0.30, 0.02, -0.03)], 0.016, 6, 2)
    for sx in (-1, 1):
        rod(leather, (sx * 0.19, 0.008, 0.005), (sx * 0.32, 0.022, -0.036), 0.024, segs=12)
    rod(black, (0, -0.02, 0.04), (0, -0.30, 0.20), 0.022)
    gather('auto_bars')
    tyre(AR, 0.13, 0.085, 36)
    r_ = AR - 0.084
    turned(cream, [(r_, -0.05), (r_ - 0.01, 0.02), (r_ + 0.003, 0.052), (r_ - 0.014, 0.056), (r_ - 0.03, 0.028), (0.06, 0.02), (0.05, 0.05), (0, 0.056)], ALONG, 32)
    turned(gold, [(0.036, 0.05), (0.030, 0.068), (0, 0.074)], ALONG, 14, 6, 0.12)
    for i in range(6):
        a = i / 6 * math.tau
        turned(maroon, [(0.016, 0), (0, 0.002)], Matrix.Rotation(a, 4, 'X') @ T(0.036, 0.108, 0) @ ALONG, 10)
    gather('auto_wheel', 0.8)


coupe()
hyper()
hatch()
jeep()
auto()


def four(R, x, zf, zb, name):
    return [(name, I)] + [(name + '_wheel', T(sx * x, R, z) @ S(sx, 1, 1)) for sx in (-1, 1) for z in (zf, zb)]


FAR = [
    ('coupe', four(CR, 0.80, CF, CB, 'coupe'), 0.13, 0.13),
    ('hyper', four(HR, 0.82, HF, HB, 'hyper'), 0.13, 0.13),
    ('hatch', four(ER, 0.70, EF, EB, 'hatch'), 0.13, 0.13),
    ('jeep', four(JR, 0.78, JF, JB, 'jeep'), 0.12, 0.13),
    ('auto', [('auto', I), ('auto_wheel', T(0, AR, AF))] + [('auto_wheel', T(sx * AX, AR, AB) @ S(sx, 1, 1)) for sx in (-1, 1)], 0.13, 0.12),
]
