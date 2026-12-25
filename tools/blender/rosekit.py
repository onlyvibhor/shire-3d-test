"""The rose city's models (src/rose.js), sharing one atlas: projecting jharokha bays, an arcaded balcony, a
domed pavilion with a curved Bengal roof, a small chhatri, the copper sun-wheels and dial, a street lamp, a
shade tree, and planting for the terraces. Run: python rosekit.py  ->  public/assets/city/rose.glb + rose-kit-*"""
import sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from parts import *

stone = mat('stone', '#cf7f6d', 0.86, vary=0.2)
pale = mat('pale', '#e2a08c', 0.84, vary=0.16)
deep = mat('deep', '#a9574a', 0.9, vary=0.2)
screen = mat('screen', '#e2a08c', 0.85, vary=0.1)
MATS['screen']['holes'] = (0.15, '#4a2322')
dark = mat('dark', '#3a1c1e', 0.95)
wood = mat('wood', '#6d4334', 0.7, vary=0.2)
verd = mat('verd', '#4f9a80', 0.6, 0.35, vary=0.35)
copper = mat('copper', '#a8623c', 0.42, 0.85, vary=0.3)
brass = mat('brass', '#d9a24a', 0.34, 0.95, vary=0.15)
panel = mat('pv', '#26334f', 0.28, 0.3, vary=0.12)
lampm = mat('lamp', '#ffe2a8', 0.5, 0, '#ffbe62', 1.0)
room = mat('room', '#d08a55', 0.8, 0, '#ff9c4a', 0.75)
leaf = mat('leaf', '#4c8a38', 0.92, vary=0.4)
leaf2 = mat('leaf2', '#6aa548', 0.92, vary=0.35)
bloom = mat('bloom', '#cf2f7f', 0.9, vary=0.35)
bark = mat('bark', '#6b4a38', 0.95, vary=0.3)
clay = mat('clay', '#b8623f', 0.9, vary=0.2)


def prism(m, pts, z, h, cap=True):
    """an upright prism from a plan outline"""
    n = len(pts)
    vs = [(x, y, z) for x, y in pts] + [(x, y, z + h) for x, y in pts]
    fs = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    if cap:
        fs += [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    me = bpy.data.meshes.new('prism')
    me.from_pydata(vs, [], fs)
    me.validate()
    return obj('prism', me, m)


def bay_plan(w, d, cut, k=1.0):
    """half an octagon on the wall: back edge on y = 0, out along -y"""
    w, d, cut = w * k, d * k, cut * k
    return [(-w / 2, 0), (-w / 2, -(d - cut)), (-w / 2 + cut, -d), (w / 2 - cut, -d), (w / 2, -(d - cut)), (w / 2, 0)]


def half_dome(m, w, d, z, h, ribs=10, segs=20):
    """a ribbed dome over a bay, its back in the wall"""
    prof = [(1.0, 0), (1.08, 0.06), (1.0, 0.14), (0.98, 0.3), (0.88, 0.52), (0.66, 0.74), (0.38, 0.9), (0.12, 0.98), (0, 1.0)]
    lathe(m, [(a * w / 2, b * h) for a, b in prof], 0, 0, z, segs, d / (w / 2), 'Z', ribs, 0.05)


def corbel(m, w, d, z, h):
    lathe(m, [(0.04, 0), (0.18, 0.12 * h), (0.3, 0.3 * h), (0.55, 0.5 * h), (0.72, 0.72 * h), (1.0, h)], 0, 0, z, 10, 1, 'Z')
    o = s.collection.objects[-1]
    o.scale = (w / 2, d, 1)


def bay_storey(z, w, d, cut, h, lit):
    """one floor of a bay: sill, star screens on three sides, corner shafts, cusped heads, an eave"""
    P = bay_plan(w, d, cut)
    prism(screen, P, z, h)
    prism(stone, bay_plan(w, d, cut, 1.05), z, 0.5)
    prism(pale, bay_plan(w, d, cut, 1.09), z + 0.5, 0.07)
    # the front window: an arch with a lamplit or dark room behind it
    ow = w - 2 * cut
    stand(plate(room if lit else dark, [thin(arch(ow * 0.52, h * 0.52, h * 0.32, 3), 2)], 0, 0, 0, 0.03, 0.002, 0), 0, -d - 0.005, z + 0.62, 0)
    hole = [(px, py) for px, py in thin(arch(ow * 0.52, h * 0.52, h * 0.32, 3), 2)]
    rim = [(px, py) for px, py in thin(arch(ow * 0.68, h * 0.58, h * 0.32, 3), 2)]
    stand(plate(pale, [rim, hole], 0, 0, 0, 0.07, 0.004, 0), 0, -d - 0.01, z + 0.62, 0)
    for (x, y) in P[1:5]:
        lathe(pale, [(0.075, 0), (0.05, 0.12), (0.05, 0.86), (0.085, 1.0)], x, y, z + 0.5, 5, 1, 'Z').scale = (1, 1, h - 0.7)
    prism(stone, bay_plan(w, d, cut, 1.03), z + h - 0.22, 0.22)
    # the eave: a thin sloping skirt
    A, Bp = bay_plan(w, d, cut, 1.0), bay_plan(w + 0.7, d + 0.36, cut + 0.1)
    n = len(A)
    vs = [(x, y, z + h + 0.1) for x, y in A] + [(x, y, z + h - 0.1) for x, y in Bp] + [(x, y, z + h - 0.16) for x, y in Bp] + [(x, y, z + h - 0.05) for x, y in A]
    fs = []
    for j in range(3):
        fs += [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i)[::-1] for i in range(n - 1)]
    me = bpy.data.meshes.new('eave')
    me.from_pydata(vs, [], fs)
    obj('eave', me, pale)


def bay2():
    """two storeys of a jharokha, 2.4 m wide, on a lotus corbel, under a ribbed half dome (back on y = 0)"""
    w, d, cut = 2.4, 0.95, 0.42
    corbel(deep, w, d, -0.9, 0.9)
    bay_storey(0, w, d, cut, 2.6, True)
    bay_storey(2.75, w * 0.94, d * 0.92, cut, 2.5, False)
    half_dome(stone, w * 0.96, d * 1.0, 5.32, 1.15)
    lathe(verd, [(0.05, 0), (0.12, 0.1), (0.04, 0.2), (0.08, 0.3), (0, 0.62)], 0, -0.2, 6.42, 6, 1, 'Z')


def bay1():
    """one storey, 1.9 m wide"""
    w, d, cut = 1.9, 0.8, 0.36
    corbel(deep, w, d, -0.7, 0.7)
    bay_storey(0, w, d, cut, 2.3, True)
    half_dome(stone, w, d * 1.02, 2.4, 0.9, 8, 16)
    lathe(verd, [(0.04, 0), (0.1, 0.08), (0.03, 0.16), (0, 0.45)], 0, -0.16, 3.26, 6, 1, 'Z')


def balcony():
    """an open gallery 5 m wide and 1.3 deep: brackets, a pierced rail, five cusped arches, a sloping eave"""
    W, D, H = 5.0, 1.3, 2.9
    slab(stone, 0, -D / 2, 0, W, D, 0.22, 0.02)
    slab(pale, 0, -D / 2, 0.22, W + 0.12, D + 0.06, 0.06, 0.01)
    for i in range(6):
        x = (i - 2.5) * W / 5.2
        lathe(deep, [(0.02, 0), (0.1, 0.15), (0.13, 0.5), (0.22, 0.62), (0.22, 0.7)], x, -0.45, -0.7, 5, 2.0, 'Z')
        column(pale, x * 1.0, -D + 0.12, 0.28, 2.1, 0.07, 8)
    slab(screen, 0, -D + 0.1, 0.28, W - 0.1, 0.07, 0.72, 0)
    slab(pale, 0, -D + 0.1, 1.0, W, 0.16, 0.08, 0.02)
    for sx in (-1, 1):
        slab(screen, sx * (W / 2 - 0.05), -D / 2, 0.28, 0.07, D - 0.1, 0.72, 0)
    for i in range(5):
        o = spandrel(stone, W / 5.2, 0.75, W / 5.2 - 0.18, 0.62, 0.12, 3, 0.1)
        stand(o, (i - 2) * W / 5.2, -D + 0.07, 1.78, 0)
    slab(stone, 0, -D / 2, 2.5, W, D, 0.2, 0.01)
    lathe(pale, [(1.0, 0), (1.03, 0.04), (0.78, 0.26), (0.7, 0.28)], 0, 0, 2.62, 4, 1, 'Z', smooth=False)
    o = s.collection.objects[-1]
    o.data.transform(Matrix.Rotation(math.pi / 4, 4, 'Z'))
    o.scale = ((W + 0.7) / 1.44, (D + 0.5) / 1.02, 1)
    o.location = (0, -D / 2 + 0.1, 2.62)
    slab(room, 0, -0.03, 0.3, W * 0.8, 0.04, 2.1, 0)


def pavilion():
    """an open hall 6 x 4 m for a roof: cusped arches all round, a deep eave, a curved Bengal vault between two
    ribbed domes, green copper finials"""
    W, D = 6.0, 4.0
    slab(stone, 0, 0, 0, W + 0.5, D + 0.5, 0.35, 0.03)
    slab(pale, 0, 0, 0.35, W + 0.2, D + 0.2, 0.08, 0.01)
    for (L, off, yaw, n) in ((W, D / 2, 0, 5), (W, D / 2, math.pi, 5), (D, W / 2, math.pi / 2, 3), (D, W / 2, -math.pi / 2, 3)):
        for i in range(n):
            u = (i - (n - 1) / 2) * L / n
            c, sn = math.cos(yaw), math.sin(yaw)
            x, y = u * c + off * sn, u * sn - off * c
            stand(spandrel(stone, L / n, 1.25, L / n - 0.26, 0.95, 0.15, 3, 0.22), x, y, 2.1, yaw)
            u2 = u - L / n / 2
            column(pale, u2 * c + (off - 0.02) * sn, u2 * sn - (off - 0.02) * c, 0.43, 1.75, 0.11, 8)
    lathe(pale, [(1.0, 0), (1.02, 0.05), (0.8, 0.32), (0.74, 0.34)], 0, 0, 3.2, 4, 1, 'Z', smooth=False)
    o = s.collection.objects[-1]
    o.data.transform(Matrix.Rotation(math.pi / 4, 4, 'Z'))
    o.scale = ((W + 2.0) / 1.42, (D + 2.0) / 1.42, 1)
    slab(stone, 0, 0, 3.45, W + 0.2, D + 0.2, 0.55, 0.03)
    slab(pale, 0, 0, 4.0, W + 0.36, D + 0.36, 0.08, 0.02)
    # the vault: a rounded, drooping hull
    vs, fs = [], []
    nu, nv = 22, 10
    for i in range(nu + 1):
        u = i / nu * 2 - 1
        for j in range(nv + 1):
            v = j / nv * 2 - 1
            hgt = (1 - abs(v) ** 2.4) ** 0.5 * (1 - 0.32 * u * u) * 1.55
            rib = 1 + 0.02 * (i % 2)
            vs.append((u * 1.75, v * 1.8 * rib, 4.08 + hgt * rib))
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j
            fs.append((a, a + nv + 1, a + nv + 2, a + 1))
    for e in (0, nu):
        r = [e * (nv + 1) + j for j in range(nv + 1)]
        fs.append(tuple(r if e == 0 else r[::-1]))
    me = bpy.data.meshes.new('vault')
    me.from_pydata(vs, [], fs)
    me.validate()
    obj('vault', me, stone)
    for x in (-1, 0, 1):
        kalash(0.55, 5.55 if x == 0 else 5.4, x * 0.9, 0, 6, verd)
    for sx in (-1, 1):
        lathe(pale, [(1.0, 0), (1.0, 0.3), (0.9, 0.34)], sx * 2.35, 0, 4.08, 16, 1, 'Z')
        onion(stone, 0.92, 4.38, sx * 2.35, 0, 24, 12)
        kalash(0.55, 4.38 + 0.92 * 1.2, sx * 2.35, 0, 6, verd)


def cupola():
    """a rose-stone chhatri 2 m across for corners and parapets, with a green copper finial"""
    slab(stone, 0, 0, 0, 2.0, 2.0, 0.18, 0.02)
    for k in range(4):
        a = k * math.pi / 2
        column(pale, 0.8 * (1 if k in (0, 1) else -1), 0.8 * (1 if k in (0, 3) else -1), 0.18, 1.25, 0.09, 6)
        stand(spandrel(stone, 1.62, 0.55, 1.3, 0.45, 0.06, 3, 0.14), math.sin(a) * 0.8, -math.cos(a) * 0.8, 1.15, a)
        o = slab(screen, 0, 0, 0, 1.5, 0.06, 0.42, 0)
        o.matrix_world = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -0.8, 0.39))
    lathe(pale, [(1.62, 0), (1.66, 0.03), (1.2, 0.2), (1.1, 0.22)], 0, 0, 1.66, 4, 1, 'Z', smooth=False).rotation_euler.z = math.pi / 4
    lathe(stone, [(0.86, 0), (0.86, 0.2), (0.78, 0.22)], 0, 0, 1.86, 16, 1, 'Z')
    onion(stone, 0.8, 2.06, segs=16, ribs=8)
    lathe(verd, [(0.05, 0), (0.14, 0.12), (0.04, 0.24), (0.09, 0.36), (0, 0.7)], 0, 0, 2.06 + 0.8 * 1.2, 5, 1, 'Z')


def sunwheel():
    """a fan of solar blades 3 m in radius facing -y, rimmed in copper, on its own hub (centre at the origin)"""
    n = 28
    for i in range(n):
        a0, a1 = (i + 0.09) / n * math.tau, (i + 0.91) / n * math.tau
        vs = []
        for r in (0.95, 2.85):
            for a, y in ((a0, -0.02), (a1, 0.1)):
                vs.append((math.sin(a) * r, y, math.cos(a) * r))
        vs2 = [(x, y + 0.05, z) for x, y, z in vs]
        me = bpy.data.meshes.new('blade')
        me.from_pydata(vs + vs2, [], [(0, 2, 3, 1), (5, 7, 6, 4), (2, 6, 7, 3), (0, 1, 5, 4), (1, 3, 7, 5), (0, 4, 6, 2)])
        obj('blade', me, panel)
        if i % 2 == 0:
            a = i / n * math.tau
            tube(copper, [(math.sin(a) * 0.2, 0.02, math.cos(a) * 0.2), (math.sin(a) * 3.05, 0.02, math.cos(a) * 3.05)], 0.035, res=0)
    for r, t, m in ((0.95, 0.07, verd), (2.9, 0.06, copper), (3.1, 0.05, verd)):
        tube(m, [(math.sin(k / 40 * math.tau) * r, 0.03, math.cos(k / 40 * math.tau) * r) for k in range(40)], t, True, res=1)
    o = lathe(brass, [(0, -0.3), (0.2, -0.28), (0.5, -0.12), (0.62, 0), (0.62, 0.2), (0, 0.2)], 0, 0, 0, 16, 1, 'Z')
    o.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X').inverted())


def dial():
    """an observatory dial 3 m in radius facing -y: two graduated copper rings, a star of rays, a pointer"""
    for r0, r1, m, n in ((2.55, 2.95, verd, 48), (1.2, 1.45, copper, 32)):
        outer = [(math.cos(k / n * math.tau) * r1, math.sin(k / n * math.tau) * r1) for k in range(n)]
        inner = [(math.cos(k / n * math.tau) * r0, math.sin(k / n * math.tau) * r0) for k in range(n)][::-1]
        stand(plate(m, [outer, inner], 0, 0, 0, 0.16, 0.01, 0), 0, 0.08, 0, 0)
    for k in range(48):
        a = k / 48 * math.tau
        o = slab(brass, 0, 0, 0, 0.05, 0.05, 0.22 if k % 4 else 0.36, 0)
        o.matrix_world = Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation((0, -0.06, 2.58))
    for k in range(16):
        a = k / 16 * math.tau
        L = 2.56 if k % 2 == 0 else 2.1
        w = 0.11
        c, sn = math.cos(a), math.sin(a)
        vs = [(x * c + z * sn, y, -x * sn + z * c) for x, y, z in ((-w, 0, 0.5), (0, -0.09, 0.5), (w, 0, 0.5), (0, 0, L), (0, 0.06, 0.5))]
        me = bpy.data.meshes.new('ray')
        me.from_pydata(vs, [], [(0, 1, 3), (1, 2, 3), (2, 4, 3), (4, 0, 3)])
        obj('ray', me, copper if k % 2 == 0 else brass)
    o = lathe(brass, [(0, -0.22), (0.3, -0.16), (0.52, 0), (0.52, 0.12), (0, 0.12)], 0, 0, 0, 16, 1, 'Z')
    o.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X').inverted())


def lamp():
    """a street lamp 5.2 m tall: stone base, green copper shaft with brass rings, a lantern and two on arms"""
    slab(stone, 0, 0, 0, 0.9, 0.9, 0.5, 0.05)
    slab(pale, 0, 0, 0.5, 0.74, 0.74, 0.12, 0.03)
    lathe(verd, [(0.28, 0), (0.3, 0.12), (0.16, 0.3), (0.2, 0.6), (0.11, 0.8), (0.09, 2.6), (0.07, 3.3), (0.16, 3.4), (0.06, 3.5)], 0, 0, 0.62, 10, 1, 'Z')
    for z in (1.0, 1.42, 3.0, 3.98):
        lathe(brass, [(0.1, 0), (0.17, 0.04), (0.1, 0.09)], 0, 0, z, 10, 1, 'Z')
    def lantern(x, z, k):
        lathe(copper, [(0.03, 0), (0.12, 0.05), (0.14, 0.09)], x, 0, z, 6, 1, 'Z').scale = (k, k, k)
        lathe(lampm, [(0.12, 0.09), (0.19, 0.48), (0, 0.48)], x, 0, z, 6, 1, 'Z').scale = (k, k, k)
        lathe(verd, [(0.24, 0.48), (0.25, 0.5), (0.13, 0.64), (0.09, 0.7), (0.1, 0.76), (0, 0.92)], x, 0, z, 8, 1, 'Z').scale = (k, k, k)
    lantern(0, 4.1, 1.35)
    for sx in (-1, 1):
        tube(verd, [(0, 0, 3.55), (sx * 0.3, 0, 3.8), (sx * 0.62, 0, 3.86), (sx * 0.84, 0, 3.72), (sx * 0.86, 0, 3.55)], 0.035, res=1)
        tube(brass, [(sx * 0.1, 0, 3.3), (sx * 0.34, 0, 3.4), (sx * 0.42, 0, 3.62), (sx * 0.28, 0, 3.7)], 0.022, res=0)
        lantern(sx * 0.86, 2.72, 0.95)


def blob(m, x, y, z, r, rnd, sub=2, squash=0.85, rough=0.22):
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    ph = [rnd.random() * 9 for _ in range(3)]
    for v in bm.verts:
        n = v.co.normalized()
        k = 1 + rough * (math.sin(n.x * 5 + ph[0]) * math.sin(n.y * 5 + ph[1]) * math.sin(n.z * 5 + ph[2])) + (rnd.random() - 0.5) * rough * 0.7
        v.co = Vector((v.co.x * k, v.co.y * k, v.co.z * k * squash))
    me = bpy.data.meshes.new('blob')
    bm.to_mesh(me)
    bm.free()
    o = obj('blob', me, m)
    o.location = (x, y, z)
    return o


def tree():
    """a street tree 6 m tall, in clumps, a forked trunk"""
    rnd = random.Random(4)
    lathe(bark, [(0.3, 0), (0.2, 0.3), (0.16, 1.2), (0.14, 2.0), (0.05, 3.4)], 0, 0, 0, 8, 1, 'Z')
    for k in range(4):
        a = k / 4 * math.tau + 0.4
        tube(bark, [(0, 0, 1.7), (math.cos(a) * 0.5, math.sin(a) * 0.5, 2.6), (math.cos(a) * 1.1, math.sin(a) * 1.1, 3.4)], 0.07, res=0)
    for (x, y, z, r) in ((0, 0, 4.7, 1.45), (1.2, 0.2, 3.9, 1.05), (-1.1, 0.5, 4.0, 1.1), (0.2, -1.2, 3.8, 1.05), (-0.1, 1.2, 3.9, 1.0), (0.7, 0.8, 4.9, 0.9), (-0.8, -0.7, 4.8, 0.95)):
        blob(leaf if rnd.random() < 0.6 else leaf2, x, y, z, r, rnd)


def planter():
    """2 m of planting for a terrace edge or a sill, spilling over the front (-y)"""
    rnd = random.Random(12)
    for k in range(7):
        x = (k - 3) * 0.3
        blob(leaf if k % 2 else leaf2, x, rnd.random() * 0.1, 0.2 + rnd.random() * 0.18, 0.3 + rnd.random() * 0.1, rnd, 1)
    for k in range(5):
        x = (k - 2) * 0.4 + rnd.random() * 0.1
        blob(leaf, x, -0.3, -0.15 - rnd.random() * 0.45, 0.2 + rnd.random() * 0.08, rnd, 1, 1.5)


def bougain():
    """2 m of bougainvillea, the same way"""
    rnd = random.Random(15)
    for k in range(9):
        x = (k - 4) * 0.25
        blob(bloom if k % 3 else leaf, x, rnd.random() * 0.12, 0.22 + rnd.random() * 0.25, 0.27 + rnd.random() * 0.12, rnd, 1)
    for k in range(6):
        x = (k - 2.5) * 0.36
        blob(bloom if k % 2 else leaf2, x, -0.3, -0.2 - rnd.random() * 0.6, 0.18 + rnd.random() * 0.09, rnd, 1, 1.5)


def pot():
    """a clay pot with a palm-like plant, 1.7 m"""
    rnd = random.Random(2)
    lathe(clay, [(0.26, 0), (0.38, 0.35), (0.42, 0.55), (0.46, 0.56), (0.46, 0.64), (0.36, 0.64), (0.34, 0.56), (0, 0.56)], 0, 0, 0, 12, 1, 'Z')
    for k in range(16):
        a = k / 16 * math.tau * 2.4
        L = 0.7 + rnd.random() * 0.5
        lean = 0.25 + rnd.random() * 0.5
        c, sn = math.cos(a), math.sin(a)
        vs, fs = [], []
        for j in range(4):
            t = j / 3
            r = math.sin(t * 1.5) * lean * 1.2
            z = 0.56 + L * t * (1 - 0.35 * t * lean)
            wd = 0.09 * math.sin(max(0.12, t) * math.pi * 0.92)
            vs += [(c * r - sn * wd, sn * r + c * wd, z), (c * r + sn * wd, sn * r - c * wd, z)]
        for j in range(3):
            q = j * 2
            fs += [(q, q + 1, q + 3, q + 2)]
        n = len(vs)
        vs += [(x, y, z - 0.012) for x, y, z in vs]
        fs += [tuple(n + i for i in f[::-1]) for f in fs]
        me = bpy.data.meshes.new('blade')
        me.from_pydata(vs, [], fs)
        obj('blade', me, leaf if k % 2 else leaf2)


obs = []
for i, f in enumerate((bay2, bay1, balcony, pavilion, cupola, sunwheel, dial, lamp, tree, planter, bougain, pot)):
    f()
    obs.append(finish(f.__name__, i * 12))
if 'preview' not in sys.argv:
    bake_atlas(obs, 'rose-kit', 2048, 0.5)
