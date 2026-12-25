"""Shared modelling and baking helpers for the city's Blender assets (Blender 5.x as a Python module)."""
import bpy, math, random, os
from mathutils import Vector, Matrix

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../public/assets/city'))
os.makedirs(OUT, exist_ok=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    MATS.clear()
    return s


def srgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


# ---------- materials: a plain description, turned into whatever a bake pass needs ----------
MATS = {}


def mat(name, color, rough=0.8, metal=0.0, emit=None, power=0.0, vary=0.0):
    if name in MATS:
        return MATS[name]['m']
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    MATS[name] = dict(m=m, color=srgb(color), rough=rough, metal=metal, emit=srgb(emit) if emit else None, power=power, vary=vary)
    return m


def setup(pass_, ao=0.7):
    """swap every material's nodes for what this pass shows"""
    for d in MATS.values():
        nt = d['m'].node_tree
        nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        L = nt.links.new
        if pass_ == 'light':  # what the tile's own lights do to it: glow, spill and bounce
            b = nt.nodes.new('ShaderNodeBsdfPrincipled')
            b.inputs['Base Color'].default_value = (*d['color'], 1)
            b.inputs['Roughness'].default_value = max(0.25, d['rough'])
            b.inputs['Metallic'].default_value = d['metal']
            if d['emit']:
                b.inputs['Emission Color'].default_value = (*d['emit'], 1)
                b.inputs['Emission Strength'].default_value = d['power']
            L(b.outputs[0], out.inputs[0])
            continue
        e = nt.nodes.new('ShaderNodeEmission')
        L(e.outputs[0], out.inputs[0])
        if pass_ == 'color':
            a = nt.nodes.new('ShaderNodeAmbientOcclusion')
            a.samples = 12
            a.inputs['Distance'].default_value = ao
            a.inputs['Color'].default_value = (1, 1, 1, 1)
            mul = nt.nodes.new('ShaderNodeMix')
            mul.data_type = 'RGBA'
            mul.blend_type = 'MULTIPLY'
            mul.inputs['Factor'].default_value = 0.85
            col = mul.inputs['A'] if False else mul.inputs[6]
            if d['vary']:
                n = nt.nodes.new('ShaderNodeTexNoise')
                n.inputs['Scale'].default_value = 2.2
                n.inputs['Detail'].default_value = 8
                geo = nt.nodes.new('ShaderNodeNewGeometry')
                L(geo.outputs['Position'], n.inputs['Vector'])
                r = nt.nodes.new('ShaderNodeMapRange')
                r.inputs['From Min'].default_value = 0.3
                r.inputs['From Max'].default_value = 0.7
                r.inputs['To Min'].default_value = 1 - d['vary']
                r.inputs['To Max'].default_value = 1 + d['vary'] * 0.6
                L(n.outputs[0], r.inputs['Value'])
                v = nt.nodes.new('ShaderNodeVectorMath')
                v.operation = 'SCALE'
                v.inputs[0].default_value = d['color']
                L(r.outputs[0], v.inputs['Scale'])
                L(v.outputs[0], col)
            else:
                col.default_value = (*d['color'], 1)
            L(a.outputs['Color'], mul.inputs[7])
            if d.get('holes'):  # a pierced screen, painted on: rows of round holes, `cell` apart
                cell, hc = d['holes']
                geo = nt.nodes.new('ShaderNodeNewGeometry')
                obj_ = nt.nodes.new('ShaderNodeTexCoord')
                sep = nt.nodes.new('ShaderNodeSeparateXYZ')
                L(obj_.outputs['Object'], sep.inputs[0])

                def m_(op, a_, b_=None):
                    q = nt.nodes.new('ShaderNodeMath')
                    q.operation = op
                    for k_, v_ in enumerate((a_, b_)):
                        if v_ is None:
                            continue
                        if isinstance(v_, (int, float)):
                            q.inputs[k_].default_value = v_
                        else:
                            L(v_, q.inputs[k_])
                    return q.outputs[0]
                u = m_('PINGPONG', m_('ADD', sep.outputs[0], sep.outputs[1]), cell / 2)
                v2 = m_('PINGPONG', sep.outputs[2], cell / 2)
                far = m_('SQRT', m_('ADD', m_('MULTIPLY', u, u), m_('MULTIPLY', v2, v2)))
                inside = m_('LESS_THAN', far, cell * 0.36)
                mixh = nt.nodes.new('ShaderNodeMix')
                mixh.data_type = 'RGBA'
                L(inside, mixh.inputs['Factor'])
                src = col.links[0].from_socket if col.links else None
                if src:
                    L(src, mixh.inputs[6])
                else:
                    mixh.inputs[6].default_value = (*d['color'], 1)
                mixh.inputs[7].default_value = (*srgb(hc), 1)
                L(mixh.outputs[2], col)
            L(mul.outputs[2], e.inputs['Color'])
        elif pass_ == 'normal':
            geo = nt.nodes.new('ShaderNodeNewGeometry')
            ma = nt.nodes.new('ShaderNodeVectorMath')
            ma.operation = 'MULTIPLY_ADD'
            ma.inputs[1].default_value = (0.5, 0.5, 0.5)
            ma.inputs[2].default_value = (0.5, 0.5, 0.5)
            L(geo.outputs['Normal'], ma.inputs[0])
            L(ma.outputs[0], e.inputs['Color'])
        elif pass_ == 'orm':  # three.js reads roughness from green, metalness from blue
            e.inputs['Color'].default_value = (1, d['rough'], d['metal'], 1)


# ---------- geometry ----------

def obj(name, me, m=None):
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if m:
        me.materials.append(m)
    return o


def box(m, x, y, z, w, h, d, bevel=0.02, segs=2):
    """a bevelled box centred on x, y with its back at z"""
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    b = min(bevel, min(w, h, d) * 0.4)
    if b > 0.001:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=b, segments=segs, affect='EDGES', profile=0.6)
    me = bpy.data.meshes.new('box')
    bm.to_mesh(me)
    bm.free()
    o = obj('box', me, m)
    o.location = (x, y, z + d / 2)
    return o


def arch(w, h, spring, lobes=4, foil=0.16):
    """a cusped (multifoil) arch opening, foot at (0, 0): half-width w/2, height h, springing at `spring`.
    Lobes scallop outward between points on a pointed guide curve, so the cusps point in."""
    hw = w / 2
    rise = h - spring
    guide = []
    for i in range(lobes + 1):
        t = i / lobes
        a = t * math.pi / 2
        guide.append((hw * (math.cos(a) ** 0.92), spring + rise * (math.sin(a) ** 1.05) * (0.94 + 0.06 * t)))
    side = []
    for i in range(lobes):
        (x0, y0), (x1, y1) = guide[i], guide[i + 1]
        dx, dy = x1 - x0, y1 - y0
        L = math.hypot(dx, dy)
        nx, ny = dy / L, -dx / L
        last = i == lobes - 1
        for k in range(8):
            u = k / 8
            b = math.sin(u * math.pi) * foil * L * (1.0 if not last else 0.4)
            side.append((x0 + dx * u + nx * b, y0 + dy * u + ny * b))
    side.append((0, h))
    pts = [(hw, 0)] + side
    left = [(-x, y) for x, y in reversed(pts[:-1])]
    return pts + left


def rect(w, h, x=0, y=0):
    return [(x - w / 2, y), (x + w / 2, y), (x + w / 2, y + h), (x - w / 2, y + h)]


def plate(m, outlines, x, y, z, depth, bevel=0.015, res=2):
    """a flat plate cut from 2D outlines (the first is the edge, the rest are holes), back at z"""
    cu = bpy.data.curves.new('plate', 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    cu.extrude = depth / 2 - bevel
    cu.bevel_depth = bevel
    cu.bevel_resolution = res
    cu.offset = -bevel
    for pts in outlines:
        sp = cu.splines.new('POLY')
        sp.points.add(len(pts) - 1)
        for p, (px, py) in zip(sp.points, pts):
            p.co = (px, py, 0, 1)
        sp.use_cyclic_u = True
    o = bpy.data.objects.new('plate', cu)
    bpy.context.scene.collection.objects.link(o)
    cu.materials.append(m)
    o.location = (x, y, z + depth / 2)
    return o


def tube(m, pts, r, closed=False, res=3):
    cu = bpy.data.curves.new('tube', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r
    cu.bevel_resolution = res
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts):
        p.co = (*q, 1)
    sp.use_cyclic_u = closed
    o = bpy.data.objects.new('tube', cu)
    bpy.context.scene.collection.objects.link(o)
    cu.materials.append(m)
    return o


def lathe(m, profile, x, y, z, segs=24, squash=1.0, axis='Y', ribs=0, rib=0.0, smooth=True):
    """turn a (radius, height) profile; axis Y for tiles (up the wall), Z for free-standing models"""
    vs, fs = [], []
    for (r, h) in profile:
        for i in range(segs):
            a = i / segs * math.tau
            rr = r * (1 + (rib * abs(math.sin(a * ribs / 2)) if ribs else 0))
            if axis == 'Y':
                vs.append((rr * math.sin(a), h, rr * math.cos(a) * squash))
            else:
                vs.append((rr * math.sin(a), -rr * math.cos(a) * squash, h))
    n = len(profile)
    for j in range(n - 1):
        for i in range(segs):
            i2 = (i + 1) % segs
            fs.append((j * segs + i, j * segs + i2, (j + 1) * segs + i2, (j + 1) * segs + i))
    me = bpy.data.meshes.new('lathe')
    me.from_pydata(vs, [], fs)
    me.validate()
    if smooth:
        me.shade_smooth()
    o = obj('lathe', me, m)
    o.location = (x, y, z)
    return o


def jaali(m, w, h, x, y, z, depth, cell=0.34, kind=0):
    """a pierced stone screen: rows of star or hexagon holes in a slab"""
    outs = [rect(w, h)]
    nx = max(1, round((w - 0.08) / cell))
    ny = max(1, round((h - 0.08) / cell))
    cx, cy = (w - 0.08) / nx, (h - 0.08) / ny
    for j in range(ny):
        for i in range(nx):
            px = -w / 2 + 0.04 + (i + 0.5) * cx
            py = 0.04 + (j + 0.5) * cy
            R = min(cx, cy) * 0.44
            pts = []
            if kind == 0:  # eight-pointed star
                for k in range(16):
                    a = k / 16 * math.tau + math.pi / 8
                    r = R if k % 2 == 0 else R * 0.72
                    pts.append((px + math.cos(a) * r, py + math.sin(a) * r))
            else:  # hexagon
                for k in range(6):
                    a = k / 6 * math.tau + math.pi / 6
                    pts.append((px + math.cos(a) * R, py + math.sin(a) * R))
            outs.append(pts)
    return plate(m, outs, x, y, z, depth, bevel=0.006, res=0)


# ---------- baking a tile ----------

def bake_tile(name, W, H, px, passes=('color', 'normal', 'light', 'orm'), ao=0.7, light_gain=1.0):
    """The tile is modelled on the wall plane z = 0 between (0,0) and (W,H), facing +Z. Copies on every
    side make it seamless; an orthographic camera then photographs each pass."""
    s = bpy.context.scene
    col = bpy.data.collections.new('tile')
    for o in list(s.collection.objects):
        s.collection.objects.unlink(o)
        col.objects.link(o)
    s.collection.children.link(col)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            if i or j:
                e = bpy.data.objects.new('copy', None)
                e.instance_type = 'COLLECTION'
                e.instance_collection = col
                e.location = (i * W, j * H, 0)
                s.collection.objects.link(e)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    s.camera = cam
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(W, H)
    cam.location = (W / 2, H / 2, 20)
    s.render.resolution_x = px
    s.render.resolution_y = round(px * H / W)
    s.render.resolution_percentage = 100
    s.render.film_transparent = False
    s.view_settings.view_transform = 'Standard'
    s.world.node_tree.nodes['Background'].inputs[1].default_value = 0 if 'Background' in s.world.node_tree.nodes else 0
    s.render.image_settings.file_format = 'WEBP'
    for p in passes:
        setup(p, ao)
        s.cycles.samples = {'color': 24, 'normal': 16, 'light': 40, 'orm': 12}[p]
        s.cycles.use_denoising = p == 'light'
        s.cycles.max_bounces = 5
        s.view_settings.view_transform = 'Raw' if p in ('normal', 'orm') else 'Standard'
        s.view_settings.exposure = light_gain if p == 'light' else 0
        s.render.image_settings.quality = {'color': 86, 'normal': 90, 'light': 84, 'orm': 80}[p]
        s.render.resolution_percentage = 50 if p == 'orm' else 100
        s.render.filepath = f'{OUT}/{name}-{p}.webp'
        bpy.ops.render.render(write_still=True)
