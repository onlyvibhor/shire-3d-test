"""The city's vehicles, modelled in Blender: a roadster, a cafe racer and a town bicycle.
Each is split into the parts the game moves or paints: *_paint (tinted per vehicle), *_trim, *_glass,
*_wheel, the steering half (*_fpaint, *_ftrim), the crank; *_lo_* are light copies for the distance.
Modelled in the game's own axes (y up, z forward) and turned at the end.
Run: python vehicles.py [cars] [preview]  ->  public/assets/city/ride.glb + ride-*.webp (or cars.glb: cars.py)
Then compress it: npx gltf-transform meshopt ride.glb ride.glb --level medium"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, bmesh
import numpy as np
from mathutils.bvhtree import BVHTree
from kit import *

PREVIEW = 'preview' in sys.argv
s = reset()
paint = mat('paint', '#ffffff', 0.30, 0.0)
cream = mat('cream', '#f6ead6', 0.42)
gold = mat('gold', '#eebb50', 0.22, 1.0)
chrome = mat('chrome', '#dfe4ea', 0.14, 1.0)
steel = mat('steel', '#8d949e', 0.34, 1.0)
iron = mat('iron', '#3a3c44', 0.45, 0.85)
rubber = mat('rubber', '#1b1a1e', 0.88)
black = mat('black', '#17161b', 0.55)
well = mat('well', '#121115', 0.95)
leather = mat('leather', '#8a4427', 0.52, vary=0.10)
stitch = mat('stitch', '#e9c58c', 0.7)
cane = mat('cane', '#c08d4c', 0.8, vary=0.18)
lampm = mat('lamp', '#fff3d6', 0.2, 0, '#ffe2a6', 1.0)
tail = mat('tail', '#ff3344', 0.25, 0, '#ff1f3a', 1.0)
cyan = mat('cyan', '#7ff2ff', 0.4, 0, '#28e6ff', 1.0)
glass = mat('glass', '#bfe3ee', 0.05)

I = Matrix.Identity(4)
def T(x, y, z): return Matrix.Translation((x, y, z))
def Rx(a): return Matrix.Rotation(a, 4, 'X')
def Ry(a): return Matrix.Rotation(a, 4, 'Y')
def Rz(a): return Matrix.Rotation(a, 4, 'Z')
def S(x, y, z): return Matrix.Diagonal((x, y, z, 1))
ALONG = Ry(math.pi / 2)  # a lathe's axis (z) onto x


def at(o, m):
    o.matrix_world = m
    return o


def rbox(m, x, y, z, w, h, d, b=0.02, segs=3, rot=I):
    """a rounded box about its centre"""
    o = box(m, 0, 0, 0, w, h, d, b, segs)
    o.location = (0, 0, 0)
    return at(o, T(x, y, z) @ rot)


def turned(m, prof, mw, segs=24, ribs=0, rib=0.0):
    return at(lathe(m, prof, 0, 0, 0, segs, 1, 'Z', ribs, rib), mw)


def ball(m, x, y, z, rx, ry, rz, segs=20, rot=I):
    n = max(6, segs // 2)
    p = [(math.sin(i / n * math.pi), -math.cos(i / n * math.pi)) for i in range(n + 1)]
    return turned(m, p, T(x, y, z) @ rot @ S(rx, ry, rz), segs)


def rod(m, a, b, r, r2=None, segs=8):
    a, b = Vector(a), Vector(b)
    d = b - a
    q = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    r2 = r if r2 is None else r2
    return turned(m, [(0, 0), (r, 0), (r2, d.length), (0, d.length)], Matrix.Translation(a) @ q, segs)


def smooth(pts, n=6, closed=False):
    """a Catmull-Rom curve through the points"""
    P = [Vector(p) for p in pts]
    k = len(P)
    out = []
    for i in range(k if closed else k - 1):
        p0 = P[(i - 1) % k] if closed or i else P[0]
        p1, p2 = P[i], P[(i + 1) % k]
        p3 = P[(i + 2) % k] if closed or i + 2 < k else P[-1]
        for j in range(n):
            t = j / n
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    if not closed:
        out.append(P[-1])
    return out


def pipe(m, pts, r, n=6, res=2, closed=False):
    return tube(m, [tuple(p) for p in smooth(pts, n, closed)], r, closed, res)


def skin(m, rows, close=True, cap=True):
    """a surface through rows of points (each row a closed ring when close)"""
    k = len(rows[0])
    vs = [tuple(p) for r in rows for p in r]
    fs = []
    for j in range(len(rows) - 1):
        for i in range(k if close else k - 1):
            i2 = (i + 1) % k
            fs.append((j * k + i, j * k + i2, (j + 1) * k + i2, (j + 1) * k + i))
    if cap and close:
        fs.append(tuple(range(k))[::-1])
        fs.append(tuple((len(rows) - 1) * k + i for i in range(k)))
    me = bpy.data.meshes.new('skin')
    me.from_pydata(vs, [], fs)
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    return obj('skin', me, m)


def solid(o):
    """apply everything: the object becomes a plain mesh"""
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    me.transform(o.matrix_world)
    m = o.data.materials[:]
    bpy.data.objects.remove(o)
    n = bpy.data.objects.new('solid', me)
    s.collection.objects.link(n)
    return n


def cut(body, cutters):
    for c in cutters:
        c = solid(c)
        mod = body.modifiers.new('cut', 'BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.solver = 'EXACT'
        mod.material_mode = 'TRANSFER'
        mod.object = c
        body = solid(body)
        bpy.data.objects.remove(c)
    return body


def bvh(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    t = BVHTree.FromBMesh(bm)
    bm.free()
    return t


def bump(x, c, w):
    return math.exp(-((x - c) / w) ** 2)


def tyre(R, w, prof_h, segs=40, m=rubber, grooves=True):
    """a tyre on x, its rounded shoulders and tread grooves drawn in the profile"""
    h = prof_h
    a = w / 2
    p = [(R - h, -a * 0.72), (R - h * 0.55, -a), (R - h * 0.18, -a * 0.96), (R - 0.004, -a * 0.72)]
    if grooves:
        for u in (-0.42, 0, 0.42):
            g = a * 0.07
            p += [(R, a * u - g * 1.3), (R - 0.010, a * u - g), (R - 0.010, a * u + g), (R, a * u + g * 1.3)]
    else:
        p += [(R + a * 0.10, -a * 0.35), (R + a * 0.13, 0), (R + a * 0.10, a * 0.35)]
    p += [(R - 0.004, a * 0.72), (R - h * 0.18, a * 0.96), (R - h * 0.55, a), (R - h, a * 0.72), (R - h, -a * 0.72)]
    return turned(m, p, ALONG, segs)


def ring(m, R, r, mw, segs=32, k=8):
    p = [(R + math.cos(i / k * math.tau) * r, math.sin(i / k * math.tau) * r) for i in range(k + 1)]
    return turned(m, p, mw, segs)


# ---------- gathering parts ----------
PARTS = []
offset = [0.0]


def gather(name, keep=1.0):
    """everything made since the last call becomes a part: one mesh for paint, one for glass, one for the rest"""
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    kinds = {'paint': [], 'glass': [], 'trim': []}
    todo = [o for o in s.collection.objects if not o.get('done')]
    made = {}
    bms = {k: bmesh.new() for k in kinds}
    mm = {k: [] for k in kinds}
    for o in todo:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        me.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0:
            me.flip_normals()
        ms = [m.name for m in me.materials]
        for k, bm in bms.items():
            sub = bmesh.new()
            sub.from_mesh(me)
            kind = lambda f: 'paint' if ms[f.material_index] == 'paint' else 'glass' if ms[f.material_index] == 'glass' else 'trim'
            bmesh.ops.delete(sub, geom=[f for f in sub.faces if kind(f) != k], context='FACES')
            if len(sub.faces):
                for f in sub.faces:
                    n = ms[f.material_index]
                    if n not in mm[k]:
                        mm[k].append(n)
                    f.material_index = mm[k].index(n)
                t = bpy.data.meshes.new('t')
                sub.to_mesh(t)
                bm.from_mesh(t)
            sub.free()
        bpy.data.objects.remove(o)
    offset[0] += 6
    for k, bm in bms.items():
        if not len(bm.faces):
            continue
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0003)
        bmesh.ops.dissolve_degenerate(bm, dist=0.0002, edges=bm.edges)
        me = bpy.data.meshes.new(name + '_' + k)
        bm.to_mesh(me)
        for m in mm[k]:
            me.materials.append(MATS[m]['m'])
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(38))
        ob = bpy.data.objects.new(name + '_' + k, me)
        s.collection.objects.link(ob)
        if keep < 1 and k != 'glass':
            d = ob.modifiers.new('d', 'DECIMATE')
            d.ratio = keep
            dg = bpy.context.evaluated_depsgraph_get()
            dg.update()
            ob.data = me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
            ob.modifiers.clear()
            me.shade_smooth()
            me.set_sharp_from_angle(angle=math.radians(40))
        ob['done'] = 1
        ob['part'] = name
        ob.location.x = offset[0]
        me.calc_loop_triangles()
        print('PART', ob.name, len(me.loop_triangles), flush=True)
        PARTS.append(ob)
    for bm in bms.values():
        bm.free()


# ---------- the roadster ----------
HL = 1.98
ZW = 1.24  # the axles
CW = 0.37  # wheel radius


def car_section(z, n=5):
    t = z / HL
    fw = max(0.0, 1 - abs(t) ** 7) ** (1 / 2.6)
    fh = max(0.0, 1 - abs(t) ** 9) ** (1 / 2.4)
    f, r = bump(z, ZW, 0.44), bump(z, -ZW, 0.46)
    w = 0.80 + 0.055 * f + 0.085 * r - 0.03 * bump(z, 0.0, 0.5) - (0.10 * max(0, t) ** 2.5 + 0.05 * max(0, -t) ** 3)
    top = 0.80 + 0.13 * (1 / (1 + math.exp((z - 1.0) * 3.4))) - 0.04 * max(0, -t - 0.55) - 0.10 * max(0, t - 0.6)
    sh = 0.775 + 0.115 * f + 0.135 * r - 0.06 * max(0, t - 0.7)
    y0 = 0.21 + 0.10 * max(0, t - 0.75) * 2 + 0.14 * max(0, -t - 0.75) * 2
    P = [(0, y0), (0.6 * w, y0), (0.90 * w, y0 + 0.015), (0.965 * w, y0 + 0.08), (0.985 * w, 0.42), (w, 0.56), (0.985 * w, sh - 0.12),
         (0.92 * w, sh - 0.03), (0.80 * w, sh), (0.66 * w, sh * 0.62 + top * 0.38 - 0.012), (0.44 * w, top - 0.012), (0, top)]
    half = [(p.x, p.y) for p in smooth([(a, b, 0) for a, b in P], n)]
    yc = 0.52
    pts = [(x * fw, yc + (y - yc) * fh) for x, y in half]
    return [(x, y, z) for x, y in pts] + [(-x, y, z) for x, y in pts[-2:0:-1]]


def car():
    zs = [HL * math.sin(a) for a in np.linspace(-math.pi / 2 * 0.975, math.pi / 2 * 0.975, 58)]
    body = skin(paint, [car_section(z) for z in zs])
    surf = bvh(solid(body.copy()) if False else body)
    side = lambda z, y, sx=1: surf.ray_cast(Vector((sx * 2, y, z)), Vector((-sx, 0, 0)))[0]
    top = lambda x, z: surf.ray_cast(Vector((x, 2, z)), Vector((0, -1, 0)))[0]
    front = lambda x, y, d=1: surf.ray_cast(Vector((x, y, d * 4)), Vector((0, 0, -d)))[0]
    # wheel wells, cockpit, the grille's mouth, the tail's recess
    cc = []
    for z in (ZW, -ZW):
        for sx in (-1, 1):
            cc.append(turned(well, [(0, -0.2), (CW + 0.055, -0.2), (CW + 0.055, 0.3), (0, 0.3)], T(sx * 0.78, CW + 0.01, z) @ ALONG, 40))
    cc.append(rbox(black, 0, 0.92, -0.20, 1.20, 1.06, 1.22, 0.13, 5))
    cc.append(at(plate(well, [arch(0.98, 0.235, 0.05, 5)], 0, 0, -0.5, 1, 0.004, 0), T(0, 0.335, 1.94)))
    cc.append(rbox(well, 0, 0.665, -1.97, 0.98, 0.118, 0.30, 0.045, 4))
    body = cut(body, cc)
    b = body.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method, b.angle_limit = 0.012, 2, 'ANGLE', math.radians(42)
    b.use_clamp_overlap = True
    # wheel arches edged in gold
    for z in (ZW, -ZW):
        for sx in (-1, 1):
            pts = []
            for i in range(33):
                a = math.radians(-14 + 208 * i / 32)
                y, zz = CW + 0.01 + math.sin(a) * (CW + 0.062), z + math.cos(a) * (CW + 0.062)
                p = side(zz, max(y, 0.25), sx)
                if p:
                    pts.append((p.x + sx * 0.002, y, zz))
            tube(gold, pts, 0.011, res=1)
    # the waistline in cream and gold, following the fenders
    for sx in (-1, 1):
        for m, dy, r in ((cream, 0, 0.013), (gold, -0.028, 0.006)):
            pts = []
            for z in np.linspace(-1.72, 1.66, 60):
                y = 0.675 + 0.07 * bump(z, ZW, 0.5) + 0.075 * bump(z, -ZW, 0.55) + dy
                p = side(z, y, sx)
                pts.append((p.x, p.y, p.z))
            tube(m, pts, r, res=1)
        # the door's shut line, handle and sill glow
        loop = [(0.44, 0.80), (0.46, 0.62), (0.40, 0.36), (0.30, 0.29), (-0.42, 0.29), (-0.56, 0.36), (-0.62, 0.62), (-0.60, 0.82)]
        pts = [side(p.x, p.y, sx) for p in smooth([(a, b, 0) for a, b in loop], 6)]
        tube(well, [tuple(p) for p in pts if p], 0.0045, res=1)
        h = side(-0.42, 0.765, sx)
        rbox(gold, h.x + sx * 0.012, h.y, h.z, 0.02, 0.022, 0.15, 0.009, 3)
        tube(cyan, [(side(z, 0.262, sx).x * 1.0, 0.262, z) for z in np.linspace(-0.74, 0.74, 14)], 0.010, res=1)
        # a gill behind the front wheel: three little arches
        for i in range(3):
            p = side(0.68 - i * 0.075, 0.56, sx)
            at(plate(well, [arch(0.05, 0.13, 0.06, 2)], 0, 0, 0, 0.01, 0.001, 0), T(p.x - sx * 0.001, 0.50, p.z) @ Ry(sx * math.pi / 2))
            at(plate(gold, [arch(0.064, 0.147, 0.06, 2), arch(0.05, 0.13, 0.06, 2)], 0, -0.004, 0, 0.012, 0.001, 0), T(p.x - sx * 0.001, 0.497, p.z) @ Ry(sx * math.pi / 2))
        # mirror
        p = side(0.40, 0.80, sx)
        rod(chrome, (p.x - sx * 0.05, 0.86, 0.42), (p.x + sx * 0.05, 1.00, 0.40), 0.009)
        ball(paint, p.x + sx * 0.09, 1.02, 0.40, 0.085, 0.052, 0.055, 18)
        ball(chrome, p.x + sx * 0.09, 1.02, 0.375, 0.074, 0.043, 0.038, 16)
    # bonnet shut line, twin louvres, a lotus on the nose
    for sx in (-1, 1):
        pts = [top(sx * x, z) for x, z in [(0.36, 1.62), (0.42, 1.4), (0.46, 1.1), (0.48, 0.8), (0.48, 0.58)]]
        tube(well, [tuple(p + Vector((0, 0.0005, 0))) for p in smooth(pts, 6)], 0.0045, res=1)
        for i in range(6):
            p = top(sx * 0.27, 1.12 - i * 0.075)
            rbox(well, p.x, p.y + 0.001, p.z, 0.17, 0.008, 0.026, 0.003, 1, Rx(0.12))
            rbox(paint, p.x, p.y + 0.010, p.z + 0.012, 0.175, 0.010, 0.030, 0.004, 1, Rx(0.42))
    pts = [top(x, 1.62) for x in np.linspace(-0.36, 0.36, 9)]
    tube(well, [tuple(p + Vector((0, 0.0005, 0))) for p in pts], 0.0045, res=1)
    pts = [top(0, z) + Vector((0, 0.003, 0)) for z in np.linspace(0.62, 1.70, 16)]
    tube(gold, [tuple(p) for p in pts], 0.008, res=1)
    p = top(0, 1.74)
    for i in range(9):
        a = (i / 8 - 0.5) * 2.5
        ball(gold, p.x + math.sin(a) * 0.035, p.y + 0.012 + math.cos(a) * 0.012, p.z + math.cos(a) * 0.03, 0.010, 0.012, 0.034, 8, Ry(a))
    ball(gold, p.x, p.y + 0.016, p.z, 0.020, 0.018, 0.020, 10)
    # headlamps: a bucket faired into each wing
    for sx in (-1, 1):
        f = front(sx * 0.57, 0.70)
        M = T(sx * 0.575, 0.705, f.z - 0.055) @ Ry(sx * 0.10) @ Rx(-0.10)
        turned(paint, [(0.10, -0.24), (0.135, -0.1), (0.148, 0.03), (0.140, 0.05)], M, 32)
        turned(chrome, [(0.143, 0.030), (0.150, 0.046), (0.143, 0.064), (0.126, 0.066), (0.120, 0.05), (0.085, 0.01), (0, -0.01)], M, 32)
        turned(lampm, [(0.072, 0.02), (0.066, 0.045), (0.04, 0.062), (0, 0.068)], M, 20)
        ring(cyan, 0.106, 0.0065, M @ T(0, 0, 0.055), 32, 6)
        # indicators under them
        f = front(sx * 0.62, 0.50)
        ball(lampm, sx * 0.62, 0.50, f.z, 0.05, 0.020, 0.018, 12)
    # grille: a gold jaali in a cusped mouth
    a = arch(0.98, 0.235, 0.05, 5)
    zf = front(0, 0.45).z
    stars = []
    for j in range(2):
        for i in range(10 if j == 0 else 7):
            cx, cy = (i - (4.5 if j == 0 else 3)) * 0.092, 0.062 + j * 0.088
            stars.append([(cx + math.cos(k / 16 * math.tau) * (0.037 if k % 2 == 0 else 0.026), cy + math.sin(k / 16 * math.tau) * (0.037 if k % 2 == 0 else 0.026)) for k in range(16)])
    edge = []
    for (x0, y0), (x1, y1) in zip(a, a[1:] + a[:1]):  # enough points along the foot to follow the nose
        n = max(1, int(abs(x1 - x0) / 0.06))
        edge += [(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n) for i in range(n)]
    g = solid(at(plate(gold, [edge] + stars, 0, 0, 0, 0.012, 0.0015, 0), T(0, 0.336, zf - 0.045)))
    for v in g.data.vertices:
        q = front(max(-0.62, min(0.62, v.co.x)), 0.45)
        v.co.z += q.z - zf
    tube(gold, [(x, 0.335 + y, (front(max(-0.6, min(0.6, x)), 0.335 + y) or Vector((0, 0, zf))).z + 0.001) for x, y in a[::2]] + [(a[-1][0], 0.335 + a[-1][1], front(a[-1][0], 0.335 + a[-1][1]).z)], 0.011, True, 2)
    # splitter and bumpers
    def bar(m, y, d, x1, r, inset=0.0):
        pts = []
        for x in np.linspace(-x1, x1, 17):
            q = front(float(x), max(y, 0.30), d)
            pts.append((float(x), y, q.z + d * (0.035 - inset)))
        return tube(m, pts, r, res=3)
    bar(gold, 0.285, 1, 0.66, 0.020)
    bar(gold, 0.40, -1, 0.68, 0.022)
    for sx in (-1, 1):
        ball(gold, sx * 0.66, 0.285, front(sx * 0.66, 0.30).z + 0.035, 0.024, 0.024, 0.024, 10)
        ball(gold, sx * 0.68, 0.40, front(sx * 0.68, 0.40, -1).z - 0.035, 0.026, 0.026, 0.026, 10)
        rod(chrome, (sx * 0.34, 0.29, -1.55), (sx * 0.34, 0.285, -1.99), 0.042, 0.046, 16)
        turned(well, [(0.036, 0), (0, 0)], T(sx * 0.34, 0.285, -1.9905) @ Rx(math.pi), 16)
    # tail: a row of lit arches across the recess
    zr = front(0, 0.665, -1).z
    for i in range(9):
        x = (i - 4) * 0.098
        z = (front(x, 0.665, -1) or Vector((0, 0, zr))).z + 0.03
        at(plate(tail, [arch(0.076, 0.082, 0.03, 2)], 0, 0, 0, 0.02, 0.003, 1), T(x, 0.625, z) @ Ry(math.pi))
    # cockpit: carpet, two buckets, dash, console
    rbox(leather, 0, 0.80, 0.33, 1.16, 0.17, 0.16, 0.06, 5, Rx(-0.25))
    rbox(gold, 0, 0.755, 0.245, 1.10, 0.012, 0.016, 0.005, 2)
    for x, r in ((-0.40, 0.050), (-0.25, 0.050), (-0.02, 0.036), (0.08, 0.036)):
        M = T(x, 0.835, 0.256) @ Rx(math.pi - 0.28) @ T(0, 0, 0)
        turned(chrome, [(r, -0.01), (r + 0.006, 0.004), (r, 0.012), (r - 0.006, 0.008)], M, 18)
        turned(cyan if r > 0.04 else lampm, [(r - 0.006, 0.004), (0, 0.004)], M, 18)
    rbox(leather, 0, 0.47, -0.22, 0.15, 0.20, 0.98, 0.045, 4)
    rod(chrome, (0, 0.56, 0.04), (0, 0.68, 0.0), 0.008)
    ball(cream, 0, 0.695, -0.004, 0.026, 0.026, 0.026, 12)
    for sx in (-1, 1):
        x = sx * 0.32
        rbox(leather, x, 0.46, -0.28, 0.40, 0.13, 0.50, 0.055, 5, Rx(-0.08))
        for k in (-1, 1):
            rbox(leather, x + k * 0.185, 0.50, -0.28, 0.075, 0.14, 0.48, 0.036, 4, Rx(-0.08))
        B = T(x, 0.80, -0.62) @ Rx(-0.20)
        at(rbox(leather, 0, 0, 0, 0.42, 0.62, 0.13, 0.06, 5), B)
        for k in (-1, 1):
            at(rbox(leather, 0, 0, 0, 0.075, 0.50, 0.17, 0.036, 4), B @ T(k * 0.185, -0.03, 0.03))
        for i in range(5):  # quilting
            at(rbox(leather, 0, 0, 0, 0.27, 0.075, 0.05, 0.024, 3), B @ T(0, 0.20 - i * 0.092, 0.055))
        tube(stitch, [tuple(B @ Vector(p)) for p in ((-0.14, 0.27, 0.066), (0.14, 0.27, 0.066))], 0.004, res=1)
        # the fairing behind each head
        rows = []
        for i in range(15):
            u = i / 14
            z = -0.79 - u * 0.95
            k = math.sin(min(1, u * 5 + 0.35) * math.pi / 2) * (1 - u) ** 0.75
            base = top(x, z).y - 0.02
            rows.append([(x + math.cos(a) * 0.20 * (0.35 + 0.65 * (1 - u) ** 0.6), base + (math.sin(a) * 0.185 * k if math.sin(a) > 0 else math.sin(a) * 0.02), z) for a in np.linspace(0, math.tau, 24, endpoint=False)])
        skin(paint, rows)
        # a hoop in gold in front of it
        pipe(gold, [(x - 0.16, 0.90, -0.80), (x - 0.15, 1.08, -0.80), (x - 0.07, 1.165, -0.80), (x + 0.07, 1.165, -0.80), (x + 0.15, 1.08, -0.80), (x + 0.16, 0.90, -0.80)], 0.013, 6, 2)
    # steering wheel, on the driver's side
    M = T(-0.32, 1.0, 0.17) @ Rx(-0.55)
    ring(leather, 0.165, 0.014, M, 28, 8)
    for a in (0, 2.2, -2.2):
        at(rbox(chrome, 0, -0.08, 0, 0.022, 0.15, 0.008, 0.003, 1), M @ Rz(a))
    turned(gold, [(0.035, -0.012), (0.035, 0.010), (0.015, 0.018), (0, 0.018)], M @ Ry(math.pi), 14)
    rod(black, (-0.32, 1.0, 0.18), (-0.32, 0.86, 0.36), 0.02)
    # windscreen: curved glass in a gold frame
    def ws(u, v):
        x = u * 0.665 * (1 - 0.10 * v)
        return (x, 0.905 + 0.355 * v, 0.63 - 0.27 * u * u - 0.24 * v)
    U = np.linspace(-1, 1, 17)
    g = skin(glass, [[ws(u, v) for u in U] for v in np.linspace(0, 1, 6)], close=False)
    g.modifiers.new('t', 'SOLIDIFY').thickness = 0.008
    edge = [ws(u, 0) for u in U] + [ws(1, v) for v in (0.33, 0.66)] + [ws(u, 1) for u in U[::-1]] + [ws(-1, v) for v in (0.66, 0.33)]
    tube(gold, edge, 0.013, True, 2)
    rod(black, (-0.38, 0.915, 0.615), (-0.10, 1.05, 0.565), 0.006)
    gather('car', 0.52)
    # wheel: alloy face to +x
    tyre(CW, 0.235, 0.105, 44)
    r = CW - 0.103
    turned(steel, [(r, -0.09), (r - 0.012, -0.06), (r - 0.02, 0.06), (r, 0.088), (r + 0.004, 0.098), (r - 0.012, 0.100), (r - 0.024, 0.08)], ALONG, 40)
    turned(iron, [(0.075, 0.0), (0.185, 0.0), (0.185, 0.018), (0.075, 0.018)], ALONG, 28)
    n = 10
    holes = []
    for i in range(n):
        a = i / n * math.tau
        pt = []
        for k in range(14):  # a petal
            b = k / 14 * math.tau
            rr = 0.158 + math.cos(b) * 0.075
            wd = math.sin(b) * (0.024 + 0.026 * (rr - 0.083) / 0.15)
            pt.append((math.cos(a) * rr - math.sin(a) * wd, math.sin(a) * rr + math.cos(a) * wd))
        holes.append(pt)
    disc = [(math.cos(i / 40 * math.tau) * (r - 0.008), math.sin(i / 40 * math.tau) * (r - 0.008)) for i in range(40)]
    at(plate(cream, [disc] + holes, 0, 0, 0, 0.022, 0.005, 1), T(0.060, 0, 0) @ ALONG)
    ring(gold, r - 0.004, 0.008, T(0.096, 0, 0) @ ALONG, 40, 6)
    turned(gold, [(0.062, 0.07), (0.060, 0.092), (0.040, 0.104), (0.018, 0.112), (0, 0.114)], ALONG, 16, 8, 0.10)
    for i in range(5):
        a = i / 5 * math.tau
        turned(chrome, [(0.009, 0.08), (0.009, 0.094), (0, 0.096)], ALONG @ T(math.cos(a) * 0.072, math.sin(a) * 0.072, 0), 6)
    gather('car_wheel', 0.7)


# ---------- the cafe racer ----------
MR = 0.335
FZ, BZ = 0.80, -0.64
HEAD = Vector((0, 0.95, 0.47))  # the steering head: the front half is modelled about it


def moto_wheel():
    tyre(MR, 0.125, 0.075, 44, grooves=False)
    r = MR - 0.072
    turned(gold, [(r, -0.045), (r - 0.014, -0.03), (r - 0.018, 0), (r - 0.014, 0.03), (r, 0.045), (r + 0.006, 0.05), (r + 0.006, -0.05), (r, -0.045)], ALONG, 40)
    turned(chrome, [(0, -0.075), (0.028, -0.075), (0.05, -0.05), (0.034, -0.03), (0.034, 0.03), (0.05, 0.05), (0.028, 0.075), (0, 0.075)], ALONG, 18)
    for i in range(28):
        sx = 1 if i % 2 else -1
        a = i / 28 * math.tau
        b = a + (0.42 if (i // 2) % 2 else -0.42)
        rod(chrome, (sx * 0.042, math.sin(b) * 0.046, math.cos(b) * 0.046), (sx * 0.006, math.sin(a) * (r - 0.012), math.cos(a) * (r - 0.012)), 0.0028, segs=4)
    for sx in (-1, 1):  # drilled discs
        holes = [[(math.cos(i / 12 * math.tau + (j - 0) * 0.18) * (0.105 + j * 0.022) + math.cos(k * math.tau / 6) * 0.006, math.sin(i / 12 * math.tau + j * 0.18) * (0.105 + j * 0.022) + math.sin(k * math.tau / 6) * 0.006) for k in range(6)] for i in range(12) for j in range(2)]
        circ = lambda q, n: [(math.cos(i / n * math.tau) * q, math.sin(i / n * math.tau) * q) for i in range(n)]
        at(plate(steel, [circ(0.145, 32), circ(0.085, 24)] + holes, 0, 0, 0, 0.006, 0.0008, 0), T(sx * 0.066, 0, 0) @ ALONG)
        for i in range(5):
            a = i / 5 * math.tau
            rod(iron, (sx * 0.066, math.sin(a) * 0.04, math.cos(a) * 0.04), (sx * 0.066, math.sin(a) * 0.092, math.cos(a) * 0.092), 0.007, segs=5)
    gather('moto_wheel', 0.65)


def moto():
    # tank: a loft along z with knee dents
    def tank(z):
        u = (z - (-0.10)) / 0.62  # 0 at the seat, 1 at the head
        k = math.sin(max(0.0001, min(1, u * 0.965 + 0.012)) * math.pi) ** 0.42
        w = (0.115 + 0.075 * min(1, max(0, u) * 1.5) - 0.02 * bump(u, 0.18, 0.16)) * k
        top = 0.895 + 0.115 * math.sin(min(1, u * 0.80 + 0.14) * math.pi) ** 0.8
        bot = 0.775 + 0.02 * u
        yc = bot + (top - bot) * 0.42
        r = []
        for a in np.linspace(0, math.tau, 32, endpoint=False):
            c, q = math.cos(a), math.sin(a)
            y = yc + (q * (top - yc) if q > 0 else q * (yc - bot)) * k ** 0.6
            r.append((math.copysign(abs(c) ** 0.78, c) * w, y, z))
        return r
    t = skin(paint, [tank(z) for z in np.linspace(-0.10, 0.52, 26)])
    surf = bvh(t)
    for sx in (-1, 1):  # gold coach lines and a cream knee panel's edge
        pts = []
        for p in smooth([(-0.05, 0.85, 0), (0.10, 0.905, 0), (0.30, 0.925, 0), (0.46, 0.885, 0)], 6):
            q = surf.ray_cast(Vector((sx, p.y, p.x)), Vector((-sx, 0, 0)))[0]
            if q:
                pts.append((q.x + sx * 0.001, q.y, q.z))
        tube(gold, pts, 0.0055, res=1)
        q = surf.ray_cast(Vector((sx, 0.868, 0.27)), Vector((-sx, 0, 0)))[0]
        for i in range(7):  # a lotus badge
            a = (i - 3) * 0.42
            ball(gold, q.x + sx * 0.002, q.y + math.cos(a) * 0.022 - 0.008, q.z + math.sin(a) * 0.026, 0.005, 0.018, 0.007, 8, Rx(a))
    turned(chrome, [(0.040, 0), (0.042, 0.012), (0.034, 0.022), (0, 0.024)], T(0, 1.003, 0.26) @ Rx(-math.pi / 2), 20)
    # seat: tan leather, ribbed, with a paint cowl
    rows = []
    for i in range(22):
        u = i / 21
        z = -0.065 - u * 0.505
        e = min(1, math.sin(min(1, u * 9 + 0.12) * math.pi / 2), math.sin(min(1, (1 - u) * 9 + 0.12) * math.pi / 2))
        w = (0.105 + 0.035 * math.sin(u * math.pi * 0.75)) * (0.75 + 0.25 * e)
        y = 0.845 - 0.028 * math.sin(u * math.pi) + 0.045 * u ** 3
        h = 0.050 * e * (1 - 0.13 * (i % 2 if 2 < i < 19 else 0))
        rows.append([(math.copysign(abs(math.cos(a)) ** 0.7, math.cos(a)) * w, y - 0.018 + math.sin(a) * h, z) for a in np.linspace(0, math.tau, 22, endpoint=False)])
    skin(leather, rows)
    rows = []
    for i in range(16):
        u = i / 15
        z = -0.545 - u * 0.33
        k = max(0.02, 1 - u ** 2.6) ** 0.6 * min(1, 0.8 + u * 3)
        rows.append([(math.cos(a) * 0.135 * k * (1 - 0.35 * u), 0.875 + 0.035 * u + (math.sin(a) * (0.105 if math.sin(a) > 0 else 0.055)) * k, z) for a in np.linspace(0, math.tau, 24, endpoint=False)])
    skin(paint, rows)
    turned(chrome, [(0.040, -0.02), (0.046, 0.0), (0.040, 0.012)], T(0, 0.900, -0.868) @ Rx(math.pi), 18)
    turned(tail, [(0.040, 0.004), (0.030, 0.022), (0, 0.030)], T(0, 0.900, -0.868) @ Rx(math.pi), 16)
    # frame: cradle, spine, seat rails
    F = iron
    for sx in (-1, 1):
        x = sx * 0.095
        pipe(F, [(sx * 0.03, 0.90, 0.44), (sx * 0.07, 0.62, 0.40), (x, 0.32, 0.30), (x, 0.245, 0.16), (x, 0.245, -0.12), (x, 0.40, -0.24), (x, 0.76, -0.16)], 0.016, 5, 2)
        pipe(F, [(sx * 0.03, 0.93, 0.43), (x * 0.7, 0.80, 0.1), (x, 0.79, -0.16), (x, 0.815, -0.62)], 0.014, 5, 2)
        rod(F, (x, 0.44, -0.23), (x, 0.80, -0.50), 0.011)
        # swingarm, shock with its spring
        pipe(steel, [(sx * 0.10, 0.36, -0.20), (sx * 0.112, 0.345, -0.42), (sx * 0.112, MR, BZ)], 0.017, 4, 2)
        rod(iron, (sx * 0.125, 0.395, -0.57), (sx * 0.125, 0.79, -0.47), 0.012)
        hel = [Vector((sx * 0.125, 0.45, -0.556)).lerp(Vector((sx * 0.125, 0.71, -0.490)), i / 63) + Vector((math.cos(i * 0.7) * 0.027, 0, math.sin(i * 0.7) * 0.027)) for i in range(64)]
        tube(gold, [tuple(p) for p in hel], 0.0052, res=0)
        turned(chrome, [(0.017, -0.012), (0.026, 0), (0.017, 0.012)], T(sx * 0.115, MR, BZ) @ ALONG, 12)
        # rearset pegs
        rod(chrome, (x, 0.40, -0.05), (sx * 0.215, 0.395, -0.05), 0.012)
        rod(rubber, (sx * 0.15, 0.3975, -0.05), (sx * 0.225, 0.395, -0.05), 0.017)
    # engine: crankcase with round covers, two finned cylinders, carburettors
    rbox(iron, 0, 0.375, 0.05, 0.25, 0.20, 0.40, 0.07, 5)
    for sx in (-1, 1):
        for z, r in ((0.13, 0.095), (-0.06, 0.075)):
            turned(steel, [(r + 0.012, 0.0), (r + 0.010, 0.012), (r, 0.022), (r * 0.72, 0.026), (r * 0.68, 0.020), (r * 0.3, 0.020), (r * 0.26, 0.028), (0, 0.03)], T(sx * 0.122, 0.375, z) @ Ry(sx * math.pi / 2), 26)
    for lean, z0 in ((0.34, 0.14), (-0.42, -0.02)):
        M = T(0, 0.46, z0) @ Rx(lean)
        at(rbox(steel, 0, 0, 0, 0.14, 0.27, 0.13, 0.03, 2), M @ T(0, 0.11, 0))
        for i in range(8):
            at(rbox(steel, 0, 0, 0, 0.205 - (0.02 if i > 5 else 0), 0.009, 0.185, 0.004, 1), M @ T(0, 0.035 + i * 0.025, 0))
        at(rbox(chrome, 0, 0, 0, 0.15, 0.06, 0.14, 0.024, 3), M @ T(0, 0.248, 0))
        for sx in (-1, 1):
            at(turned(chrome, [(0.010, 0), (0.010, 0.012), (0, 0.014)], I, 6), M @ T(sx * 0.045, 0.278, 0) @ Rx(-math.pi / 2))
    for sx in (-1, 1):
        rod(iron, (sx * 0.075, 0.63, 0.055), (sx * 0.150, 0.63, 0.055), 0.030, 0.036, 14)
        turned(gold, [(0.044, 0), (0.046, 0.01), (0.03, 0.02), (0, 0.02)], T(sx * 0.150, 0.63, 0.055) @ Ry(sx * math.pi / 2), 14)
    # exhausts: two pipes swept low on the right into a megaphone
    pipe(chrome, [(0.03, 0.62, 0.30), (0.08, 0.52, 0.385), (0.135, 0.36, 0.34), (0.155, 0.285, 0.20), (0.16, 0.27, -0.1), (0.165, 0.285, -0.30)], 0.021, 7, 3)
    pipe(chrome, [(0.05, 0.60, -0.16), (0.12, 0.53, -0.205), (0.163, 0.42, -0.20), (0.168, 0.345, -0.30), (0.167, 0.312, -0.46)], 0.020, 6, 3)
    M = T(0.166, 0.285, -0.26) @ Rx(math.pi + 0.10)
    turned(chrome, [(0.022, 0), (0.030, 0.05), (0.045, 0.16), (0.053, 0.36), (0.055, 0.46), (0.049, 0.468), (0.044, 0.42)], M, 22)
    turned(well, [(0.045, 0.43), (0, 0.43)], M, 16)
    ring(gold, 0.0545, 0.005, M @ T(0, 0, 0.37), 22, 6)
    # chain and sprockets on the left
    for y0, y1, z0, z1 in ((0.435, 0.415, -0.06, BZ), (0.315, 0.255, -0.06, BZ)):
        rod(black, (-0.085, y0, z0), (-0.085, y1, z1), 0.008, segs=5)
    turned(gold, [(0.082, -0.004), (0.082, 0.004), (0.03, 0.004), (0.03, -0.004)], T(-0.085, MR, BZ) @ ALONG, 28, 28, 0.05)
    # rear guard
    rows = []
    for i in range(13):
        a = math.radians(48 + 92 * i / 12)
        R = MR + 0.036
        rows.append([(x, MR + math.sin(a) * (R - 0.02 * (x / 0.07) ** 2 + h), BZ - math.cos(a) * -1 * (R - 0.02 * (x / 0.07) ** 2 + h)) for x, h in ((-0.07, 0), (-0.035, 0), (0, 0), (0.035, 0), (0.07, 0), (0.07, 0.006), (0.035, 0.006), (0, 0.006), (-0.035, 0.006), (-0.07, 0.006))])
    skin(paint, rows)
    # side covers with their number roundel
    for sx in (-1, 1):
        at(plate(paint, [smooth([(-0.13, 0.52, 0), (0.04, 0.50, 0), (0.09, 0.72, 0), (-0.02, 0.77, 0), (-0.16, 0.755, 0)], 6, True) and [(p.x, p.y) for p in smooth([(-0.13, 0.54, 0), (0.03, 0.52, 0), (0.08, 0.70, 0), (0.0, 0.765, 0), (-0.15, 0.755, 0)], 6, True)]], 0, 0, 0, 0.02, 0.006, 2), T(sx * 0.098, 0, -0.27) @ Ry(sx * math.pi / 2) @ S(sx * -1, 1, 1))
        turned(cream, [(0.062, 0), (0.060, 0.006), (0, 0.008)], T(sx * 0.118, 0.655, -0.255) @ Ry(sx * math.pi / 2), 22)
    gather('moto', 0.8)
    # the steering half, about the head
    H = -HEAD
    ax = (Vector((0, MR, FZ)) - HEAD).normalized()
    def rel(p):
        return Vector(p) - HEAD
    for sx in (-1, 1):
        x = sx * 0.098
        a = rel((x, 1.0, 0.505))
        c = rel((x, MR, FZ))
        d = (c - a).normalized()
        rod(chrome, a, a.lerp(c, 0.55), 0.020, segs=14)
        rod(iron, a.lerp(c, 0.50), c, 0.029, 0.026, 14)
        ring(gold, 0.027, 0.006, Matrix.Translation(a.lerp(c, 0.50)) @ Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4(), 16, 6)
        turned(chrome, [(0.022, -0.014), (0.022, 0.014), (0, 0.016)], Matrix.Translation(c) @ Ry(sx * math.pi / 2), 12)
        rbox(iron, x * 0.92, MR - HEAD.y + 0.10, FZ - HEAD.z - 0.095, 0.035, 0.085, 0.05, 0.012, 2, Rx(0.5))
        # guard stays
        rod(steel, c + Vector((0, 0.09, -0.03)), rel((sx * 0.062, MR + 0.31, FZ - 0.2)), 0.006, segs=6)
        # clip-on bar, grip, lever, bar-end mirror
        g0, g1 = rel((sx * 0.09, 0.985, 0.525)), rel((sx * 0.37, 1.0, 0.455))
        rod(chrome, g0, g1, 0.012, segs=10)
        rod(rubber, g0.lerp(g1, 0.55), g0.lerp(g1, 1.0), 0.018, segs=12)
        pipe(steel, [g0.lerp(g1, 0.46) + Vector((0, 0.0, 0.03)), g0.lerp(g1, 0.62) + Vector((0, -0.005, 0.06)), g0.lerp(g1, 0.98) + Vector((0, -0.01, 0.045))], 0.006, 4, 1)
        rod(chrome, g1, g1 + Vector((sx * 0.03, 0.10, 0.0)), 0.006, segs=6)
        turned(gold, [(0.044, 0), (0.046, 0.012), (0.03, 0.022), (0, 0.024)], Matrix.Translation(g1 + Vector((sx * 0.03, 0.135, 0.0))), 18)
        turned(chrome, [(0.042, 0), (0, 0.001)], Matrix.Translation(g1 + Vector((sx * 0.03, 0.135, -0.001))) @ Ry(math.pi), 18)
    for u in (0.02, 0.20):
        c = rel((0, 1.0, 0.505)).lerp(rel((0, MR, FZ)), u)
        rbox(steel, c.x, c.y, c.z, 0.25, 0.028, 0.065, 0.012, 2, Rx(-0.42))
    # headlamp and clocks
    c = rel((0, 0.925, 0.66))
    turned(paint, [(0, -0.115), (0.05, -0.105), (0.085, -0.06), (0.102, 0.0), (0.104, 0.03)], Matrix.Translation(c), 28)
    turned(chrome, [(0.104, 0.024), (0.112, 0.034), (0.106, 0.050), (0.094, 0.048), (0.06, 0.012), (0, 0.0)], Matrix.Translation(c), 28)
    turned(lampm, [(0.055, 0.018), (0.050, 0.038), (0.028, 0.050), (0, 0.054)], Matrix.Translation(c), 18)
    ring(cyan, 0.078, 0.0055, Matrix.Translation(c) @ T(0, 0, 0.042), 28, 6)
    for sx in (-1, 1):
        rod(steel, c + Vector((sx * 0.10, 0, -0.01)), c + Vector((sx * 0.098, 0.02, -0.12)), 0.010, segs=6)
        M = Matrix.Translation(rel((sx * 0.052, 1.045, 0.575))) @ Rx(-math.pi / 2 - 0.5)
        turned(chrome, [(0, -0.04), (0.036, -0.03), (0.040, 0.004), (0.034, 0.008)], M, 18)
        turned(cyan, [(0.034, 0.005), (0, 0.005)], M, 14)
    # front guard
    rows = []
    for i in range(15):
        a = math.radians(22 + 112 * i / 14)
        R = MR + 0.034
        rows.append([tuple(rel((x, MR + math.sin(a) * (R - 0.022 * (x / 0.066) ** 2 + h), FZ + math.cos(a) * (R - 0.022 * (x / 0.066) ** 2 + h)))) for x, h in ((-0.066, 0), (-0.033, 0), (0, 0), (0.033, 0), (0.066, 0), (0.066, 0.006), (0.033, 0.006), (0, 0.006), (-0.033, 0.006), (-0.066, 0.006))])
    skin(paint, rows)
    gather('moto_f')
    moto_wheel()


# ---------- the town bicycle ----------
R = 0.34
P = dict(rear=(0, R, -0.53), front=(0, R, 0.56), bb=(0, 0.29, -0.05), seat=(0, 0.80, -0.24), ht=(0, 0.865, 0.402), hb=(0, 0.738, 0.434))
CH = Vector(P['ht'])


def guard(m, z, a0, a1, c=Vector((0, 0, 0)), n=18):
    rows = []
    for i in range(n):
        a = math.radians(a0 + (a1 - a0) * i / (n - 1))
        q = []
        for x, h in ((-0.030, 0), (-0.016, 0.007), (0, 0.010), (0.016, 0.007), (0.030, 0), (0.030, 0.003), (0.016, 0.010), (0, 0.013), (-0.016, 0.010), (-0.030, 0.003)):
            rr = R + 0.020 + h
            q.append(tuple(Vector((x, R + math.sin(a) * rr, z + math.cos(a) * rr)) - c))
        rows.append(q)
    return skin(m, rows)


def cycle():
    V3 = lambda k, dx=0: tuple(Vector(P[k]) + Vector((dx, 0, 0)))
    def lug(a, b, r):
        a, b = Vector(a), Vector(b)
        d = (b - a).normalized()
        rod(gold, a, a + d * 0.045, r + 0.005, r + 0.0025, 12)
    for a, b, r in (('bb', 'seat', 0.0165), ('seat', 'ht', 0.016), ('bb', 'hb', 0.0185)):
        rod(paint, P[a], P[b], r, segs=14)
        lug(P[a], P[b], r)
        lug(P[b], P[a], r)
    d = (Vector(P['ht']) - Vector(P['hb'])).normalized()
    rod(paint, Vector(P['hb']) - d * 0.02, Vector(P['ht']) + d * 0.015, 0.021, segs=16)
    for q in (Vector(P['hb']) - d * 0.022, Vector(P['ht']) + d * 0.012):
        rod(chrome, q, q + d * 0.012, 0.026, segs=16)
    for sx in (-1, 1):
        dx = sx * 0.058
        pipe(paint, [(sx * 0.03, 0.29, -0.09), (sx * 0.045, 0.30, -0.2), (dx, R, -0.53)], 0.0095, 5, 2)
        pipe(paint, [(sx * 0.016, 0.79, -0.245), (sx * 0.045, 0.68, -0.30), (dx, R, -0.53)], 0.0085, 5, 2)
        rbox(chrome, dx, R, -0.53, 0.006, 0.05, 0.05, 0.002, 1)
        turned(chrome, [(0.013, 0), (0.013, 0.010), (0.006, 0.018), (0, 0.018)], T(dx, R, -0.53) @ Ry(sx * math.pi / 2), 6)
    rod(chrome, (-0.036, 0.29, -0.05), (0.036, 0.29, -0.05), 0.024, segs=18)
    # seat post, saddle: a sprung leather one, copper rivets
    rod(chrome, P['seat'], (0, 0.885, -0.272), 0.0125, segs=12)
    rows = []
    for i in range(20):
        u = i / 19
        z = -0.40 + u * 0.27
        w = 0.082 * (1 - min(1, max(0, (u - 0.18) / 0.55)) ** 0.8 * 0.76) * min(1, math.sin(min(1, u * 5 + 0.25) * math.pi / 2)) * (1 if u < 0.9 else math.sqrt(max(0.05, 1 - ((u - 0.9) / 0.105) ** 2)))
        y = 0.918 + 0.012 * (1 - u * 2) ** 2 + (0.006 if u < 0.2 else 0)
        rows.append([(math.copysign(abs(math.cos(a)) ** 0.8, math.cos(a)) * w, y + (math.sin(a) * 0.018 if math.sin(a) > 0 else math.sin(a) * 0.034 * abs(math.cos(a)) ** 0.5), z) for a in np.linspace(0, math.tau, 20, endpoint=False)])
    skin(leather, rows)
    for sx in (-1, 1):
        hel = [(sx * 0.05 + math.cos(i * 0.75) * 0.014, 0.862 + i * 0.0011, -0.365 + math.sin(i * 0.75) * 0.014) for i in range(42)]
        tube(chrome, hel, 0.0032, res=0)
        pipe(chrome, [(sx * 0.05, 0.862, -0.365), (sx * 0.02, 0.868, -0.28), (sx * 0.012, 0.89, -0.16)], 0.004, 4, 1)
        for z in (-0.385, -0.35):
            ball(gold, sx * 0.05, 0.945 if z > -0.36 else 0.941, z, 0.005, 0.004, 0.005, 6)
    # guards, rear rack, lamp
    guard(paint, P['rear'][2], 28, 196, n=22)
    for sx in (-1, 1):
        rod(chrome, (sx * 0.056, R, -0.53), (sx * 0.032, R + 0.10, -0.53 - 0.345), 0.003, segs=5)
        pipe(chrome, [(sx * 0.03, 0.715, -0.27), (sx * 0.062, 0.722, -0.34), (sx * 0.066, 0.722, -0.70), (sx * 0.03, 0.722, -0.745), (0, 0.722, -0.75)], 0.0055, 5, 1)
        rod(chrome, (sx * 0.064, 0.72, -0.66), (sx * 0.062, R + 0.02, -0.535), 0.0045, segs=6)
        rod(chrome, (sx * 0.022, 0.722, -0.30), (sx * 0.022, 0.722, -0.748), 0.004, segs=5)
    for z in (-0.40, -0.52, -0.64):
        rod(chrome, (-0.066, 0.722, z), (0.066, 0.722, z), 0.004, segs=5)
    ball(tail, 0, 0.60, -0.795, 0.020, 0.020, 0.014, 12)
    # chain guard and chain, kickstand
    out = [(p.x, p.y) for p in smooth([(0.02, 0.355, 0), (-0.05, 0.40, 0), (-0.14, 0.385, 0), (-0.50, 0.385, 0), (-0.555, 0.36, 0), (-0.50, 0.345, 0), (-0.15, 0.335, 0), (-0.04, 0.345, 0)], 4, True)]
    at(plate(paint, [out], 0, 0, 0, 0.008, 0.002, 1), T(0.090, 0, 0) @ Ry(-math.pi / 2))
    for y0, y1 in ((0.384, 0.375), (0.196, 0.305)):
        rod(iron, (0.076, y0, -0.05), (0.070, y1, -0.53), 0.0045, segs=5)
    turned(steel, [(0.036, -0.003), (0.036, 0.003), (0.01, 0.003), (0.01, -0.003)], T(0.068, R, -0.53) @ ALONG, 18, 18, 0.08)
    rod(steel, (-0.055, 0.27, -0.10), (-0.075, 0.115, -0.42), 0.0075, segs=8)
    # brake cable
    pipe(black, [(0.02, 0.86, 0.38), (0.026, 0.835, 0.2), (0.026, 0.815, -0.1), (0.024, 0.78, -0.24), (0.02, 0.72, -0.29)], 0.003, 5, 0)
    gather('cycle')
    # steering half about the head tube's top
    rl = lambda *p: Vector(p) - CH
    crown = Vector(P['hb']) - d * 0.03
    for sx in (-1, 1):
        pipe(paint, [crown + Vector((sx * 0.012, 0, 0)) - CH, crown + Vector((sx * 0.046, -0.025, 0.006)) - CH, rl(sx * 0.047, 0.48, 0.50), rl(sx * 0.050, R, 0.56)], 0.0105, 5, 2)
        turned(chrome, [(0.013, 0), (0.013, 0.010), (0.006, 0.018), (0, 0.018)], Matrix.Translation(rl(sx * 0.05, R, 0.56)) @ Ry(sx * math.pi / 2), 6)
        rod(chrome, rl(sx * 0.05, R, 0.56), rl(sx * 0.030, R + 0.06, 0.56 + 0.357), 0.003, segs=5)
        # swept bars, cork grips, brake lever
        pts = [rl(0, 0.965, 0.42), rl(sx * 0.10, 0.975, 0.45), rl(sx * 0.20, 0.99, 0.435), rl(sx * 0.27, 0.99, 0.37), rl(sx * 0.315, 0.985, 0.27)]
        pipe(chrome, pts, 0.0105, 6, 2)
        a, b = rl(sx * 0.283, 0.989, 0.352), rl(sx * 0.322, 0.984, 0.250)
        rod(leather, a, b, 0.0165, segs=12)
        rod(gold, b, b + (b - a).normalized() * 0.006, 0.0175, segs=12)
        pipe(chrome, [rl(sx * 0.262, 0.982, 0.385), rl(sx * 0.300, 0.962, 0.36), rl(sx * 0.335, 0.958, 0.27)], 0.0045, 4, 1)
    rod(chrome, rl(0, 0.86, 0.40), rl(0, 0.965, 0.375), 0.0115, segs=12)
    pipe(chrome, [rl(0, 0.955, 0.377), rl(0, 0.968, 0.40), rl(0, 0.965, 0.425)], 0.012, 4, 2)
    guard(paint, P['front'][2], -10, 119, CH, 18)
    # bell and lamp
    turned(gold, [(0.026, 0), (0.026, 0.006), (0.020, 0.018), (0.008, 0.026), (0, 0.027)], Matrix.Translation(rl(0.11, 0.990, 0.450)) @ Rx(-math.pi / 2), 16)
    c = rl(0, 0.768, 0.525)
    turned(chrome, [(0, -0.05), (0.022, -0.045), (0.036, -0.015), (0.041, 0.010), (0.043, 0.018), (0.036, 0.020), (0, 0.004)], Matrix.Translation(c), 20)
    turned(lampm, [(0.034, 0.014), (0.022, 0.024), (0, 0.028)], Matrix.Translation(c), 14)
    rod(chrome, rl(0, 0.768, 0.43), c + Vector((0, 0, -0.03)), 0.006, segs=6)
    # a woven cane basket: hoops and stakes, leather straps
    def bk(u, h, k=1.0):  # rounded rectangle, flaring up
        a = u * math.tau
        c_, s_ = math.cos(a), math.sin(a)
        f = (0.82 + 0.18 * h) * k
        return rl(math.copysign(abs(c_) ** 0.55, c_) * 0.170 * f, 0.815 + h * 0.175, 0.655 + math.copysign(abs(s_) ** 0.55, s_) * 0.118 * f + 0.012 * h)
    n = 28
    for j in range(9):
        h = j / 8
        tube(cane, [tuple(bk(i / n, h, 1 + (0.022 if (i + j) % 2 else -0.022))) for i in range(n)], 0.0088 if j < 8 else 0.0135, True, 0 if j < 8 else 2)
    for i in range(0, n):
        tube(cane, [tuple(bk(i / n, 0)), tuple(bk(i / n, 1))], 0.0052, res=0)
    skin(cane, [[bk(i / n, 0.02, q) for i in range(n)] for q in (1.0, 0.02)], cap=False)
    for sx in (-1, 1):
        pipe(leather, [rl(sx * 0.07, 0.955, 0.545), rl(sx * 0.07, 0.992, 0.50), rl(sx * 0.07, 0.985, 0.455), rl(sx * 0.07, 0.955, 0.50), rl(sx * 0.07, 0.92, 0.54)], 0.008, 4, 1)
        rod(chrome, rl(sx * 0.10, 0.81, 0.64), rl(sx * 0.052, R + 0.02, 0.565), 0.004, segs=5)
    gather('cycle_f')
    # wheel
    tyre(R, 0.044, 0.040, 44, grooves=False)
    ring(cream, R - 0.018, 0.0215, ALONG @ S(1, 1, 1), 44, 6)
    r = R - 0.040
    turned(chrome, [(r, -0.013), (r - 0.010, -0.009), (r - 0.013, 0), (r - 0.010, 0.009), (r, 0.013), (r + 0.004, 0.015), (r + 0.004, -0.015), (r, -0.013)], ALONG, 44)
    turned(chrome, [(0, -0.05), (0.012, -0.05), (0.024, -0.034), (0.024, -0.028), (0.012, -0.022), (0.012, 0.022), (0.024, 0.028), (0.024, 0.034), (0.012, 0.05), (0, 0.05)], ALONG, 12)
    for i in range(32):
        sx = 1 if i % 2 else -1
        a = i / 32 * math.tau
        b = a + (0.9 if (i // 2) % 2 else -0.9)
        rod(chrome, (sx * 0.030, math.sin(b) * 0.021, math.cos(b) * 0.021), (0, math.sin(a) * (r - 0.010), math.cos(a) * (r - 0.010)), 0.0016, segs=3)
    gather('cycle_wheel')
    # crank: chainring to +x
    circ = lambda q, n, k=0: [(math.cos(i / n * math.tau) * (q + (k if i % 2 else 0)), math.sin(i / n * math.tau) * (q + (k if i % 2 else 0))) for i in range(n)]
    holes = []
    for i in range(5):
        a = i / 5 * math.tau
        holes.append([(math.cos(a + u * 0.44) * q, math.sin(a + u * 0.44) * q) for u, q in ((-1, 0.076), (0, 0.078), (1, 0.076), (0.8, 0.044), (0, 0.036), (-0.8, 0.044))])
    at(plate(chrome, [circ(0.094, 72, 0.006)] + holes, 0, 0, 0, 0.004, 0.0006, 0), T(0.074, 0, 0) @ ALONG)
    for sx in (-1, 1):
        rod(chrome, (sx * 0.03, 0, 0), (sx * 0.10, 0, 0), 0.013, segs=12)
        rod(chrome, (sx * 0.095, 0, 0), (sx * 0.105, sx * 0.17, 0), 0.0125, 0.0095, 10)
        ball(chrome, sx * 0.105, sx * 0.17, 0, 0.012, 0.013, 0.013, 10)
    gather('cycle_crank')
    for z in (-0.028, 0.028):
        rbox(rubber, 0, 0, z, 0.095, 0.020, 0.020, 0.006, 1)
    for x in (-0.05, 0.05):
        rbox(chrome, x, 0, 0, 0.004, 0.024, 0.078, 0.001, 1)
    rod(chrome, (-0.055, 0, 0), (0.055, 0, 0), 0.007, segs=8)
    gather('cycle_pedal')


SET = 'cars' if 'cars' in sys.argv else 'ride'
if SET == 'cars':  # the rest of the garage: cars.py, with everything above to hand
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cars.py')).read())
else:
    car()
    moto()
    cycle()

# ---------- one atlas ----------
if not PREVIEW:
    bpy.ops.object.select_all(action='DESELECT')
    for o in PARTS:
        o.select_set(True)
    bpy.context.view_layer.objects.active = PARTS[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.001, scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=0.001, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')
    w = s.world.node_tree
    w.nodes.clear()
    s.render.bake.margin = 6

    def bake(pass_, px, samples, q):
        setup('color' if pass_ == 'color' else 'orm', 0.16)
        if pass_ == 'light':
            for d in MATS.values():
                nt = d['m'].node_tree
                nt.nodes.clear()
                e = nt.nodes.new('ShaderNodeEmission')
                e.inputs[0].default_value = (*(d['emit'] or (0, 0, 0)), 1)
                nt.links.new(e.outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs[0])
        img = bpy.data.images.new(SET + '-' + pass_, px, px, alpha=False)
        img.colorspace_settings.name = 'Non-Color' if pass_ == 'orm' else 'sRGB'
        for d in MATS.values():
            t = d['m'].node_tree.nodes.new('ShaderNodeTexImage')
            t.image = img
            d['m'].node_tree.nodes.active = t
        s.cycles.samples = samples
        s.cycles.use_denoising = False
        bpy.ops.object.bake(type='EMIT')
        s.render.image_settings.file_format = 'WEBP'
        s.render.image_settings.quality = q
        s.view_settings.view_transform = 'Raw' if pass_ == 'orm' else 'Standard'
        img.save_render(f'{kit.OUT}/{SET}-{pass_}.webp', scene=s)
        print('BAKED', pass_, flush=True)

    bake('color', 2048, 24, 86)
    bake('orm', 1024, 1, 84)
    bake('light', 1024, 1, 80)

for o in PARTS:
    o.location.x = 0

# the far copies: the whole vehicle at rest, thinned out
def lo(name, items, ratio, minimum):
    for kind in ('paint', 'trim'):
        bm = bmesh.new()
        for src, mw in items:
            o = bpy.data.objects.get(f'{src}_{kind}')
            if o:
                me = o.data.copy()
                me.transform(mw)
                if mw.determinant() < 0:
                    me.flip_normals()
                bm.from_mesh(me)
        me = bpy.data.meshes.new('lo')
        bm.to_mesh(me)
        bm.free()
        me.materials.append(paint)
        ob = bpy.data.objects.new(f'{name}_lo_{kind}', me)
        s.collection.objects.link(ob)
        # small loose bits don't survive the distance
        bm = bmesh.new()
        bm.from_mesh(me)
        seen, drop = set(), []
        for v in bm.verts:
            if v in seen:
                continue
            isl, st = [], [v]
            seen.add(v)
            while st:
                a = st.pop()
                isl.append(a)
                for e in a.link_edges:
                    b = e.other_vert(a)
                    if b not in seen:
                        seen.add(b)
                        st.append(b)
            ext = max(max(a.co[k] for a in isl) - min(a.co[k] for a in isl) for k in range(3))
            if ext < minimum:
                drop += isl
        bmesh.ops.delete(bm, geom=drop, context='VERTS')
        bm.to_mesh(me)
        bm.free()
        d = ob.modifiers.new('d', 'DECIMATE')
        d.ratio = ratio
        dg = bpy.context.evaluated_depsgraph_get()
        dg.update()
        ob.data = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        ob.modifiers.clear()
        ob.data.shade_smooth()
        ob.data.set_sharp_from_angle(angle=math.radians(50))
        ob.data.calc_loop_triangles()
        print('LO', ob.name, len(ob.data.loop_triangles), flush=True)
        PARTS.append(ob)


if SET == 'cars':
    for args in FAR:
        lo(*args)
else:
    lo('car', [('car', I)] + [('car_wheel', T(sx * 0.765, CW, z) @ S(sx, 1, 1)) for sx in (-1, 1) for z in (ZW, -ZW)], 0.13, 0.13)
    lo('moto', [('moto', I), ('moto_f', Matrix.Translation(HEAD)), ('moto_wheel', T(0, MR, FZ)), ('moto_wheel', T(0, MR, BZ))], 0.13, 0.09)
    lo('cycle', [('cycle', I), ('cycle_f', Matrix.Translation(CH)), ('cycle_wheel', T(0, R, 0.56)), ('cycle_wheel', T(0, R, -0.53)), ('cycle_crank', T(0, 0.29, -0.05))], 0.13, 0.09)

if PREVIEW:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'work/' + SET + '.blend'))
else:
    bpy.ops.object.select_all(action='DESELECT')
    for o in PARTS:
        o.data.materials.clear()
        o.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{kit.OUT}/{SET}.glb', export_format='GLB', use_selection=True, export_materials='NONE', export_yup=True)
    print('EXPORTED', flush=True)
