"""Hero models for the city, modelled in Blender and sharing one baked atlas (colour with occlusion,
roughness/metalness, their own glow): a chhatri, a jharokha balcony and a tower's crown.
Run: python models.py  ->  public/assets/city/kit.glb + kit-*.webp"""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *

PX = 2048
s = reset()
lime = mat('lime', '#fbf0df', 0.75, vary=0.08)
stone = mat('stone', '#e59a86', 0.82, vary=0.16)
deep = mat('deep', '#b9614f', 0.88, vary=0.14)
gold = mat('gold', '#f0bf52', 0.24, 1.0, vary=0.08)
teal = mat('teal', '#1f8f8a', 0.6)
rani = mat('rani', '#c8245e', 0.6)
lampm = mat('lamp', '#ffe2a8', 0.5, 0, '#ffbe62', 1.0)
glow_c = mat('glowc', '#8ff6ff', 0.5, 0, '#3ff0ff', 1.0)

UP = Matrix.Rotation(math.pi / 2, 4, 'X')  # plates are drawn in x, y: stand them up (y -> z)


def spandrel(m, w, h, ow, oh, spring, lobes, depth):
    """the wall above a cusped arch, open below: one outline, so nothing crosses the opening"""
    a = thin(arch(ow, oh, spring, lobes), 2)
    return plate(m, [[(w / 2, 0), (w / 2, h), (-w / 2, h), (-w / 2, 0)] + a[::-1]], 0, 0, 0, depth, 0.004, 0)


def stand(o, x, y, z, yaw):
    o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z') @ UP
    return o


def slab(m, x, y, z, w, d, h, bevel=0.02):
    """a box standing on z"""
    o = box(m, 0, 0, 0, w, d, h, bevel, 1)
    o.location = (x, y, z + h / 2)
    return o


def thin(pts, step):
    return pts[::step] if pts[-1] == pts[::step][-1] else pts[::step] + [pts[-1]]


ONION = [(0.80, 0), (0.93, 0.07), (1.0, 0.2), (1.0, 0.36), (0.93, 0.54), (0.77, 0.73), (0.55, 0.9), (0.32, 1.03), (0.15, 1.13), (0.07, 1.24)]


def onion(m, r, z, x=0, y=0, segs=32, ribs=16, rib=0.055, squash=1.0):
    return lathe(m, [(a * r, b * r) for a, b in ONION], x, y, z, segs, squash, 'Z', ribs, rib)


def kalash(r, z, x=0, y=0, segs=10):
    """the finial: lotus, pot, bead and spike"""
    p = [(0.30, 0), (0.34, 0.05), (0.12, 0.14), (0.10, 0.2), (0.26, 0.32), (0.27, 0.42), (0.10, 0.54), (0.06, 0.6), (0.14, 0.68), (0.05, 0.78), (0.035, 0.95), (0, 1.35)]
    return lathe(gold, [(a * r, b * r) for a, b in p], x, y, z, segs, 1, 'Z')


def column(m, x, y, z, h, r, segs=10):
    p = [(1.7, 0), (1.7, 0.06), (1.15, 0.12), (0.9, 0.2), (1.0, 0.5), (0.8, 0.82), (1.1, 0.87), (1.6, 0.95), (1.7, 1.0)]
    return lathe(m, [(a * r, b * h) for a, b in p], x, y, z, segs, 1, 'Z')


def petals(m, r, z, n, size, lean=0.5, x=0, y=0):
    """a ring of lotus petals"""
    for i in range(n):
        a = i / n * math.tau
        vs, fs = [], []
        prof = [(0.5, 0), (0.62, 0.35), (0.4, 0.75), (0.0, 1.0)]
        for (w, h) in prof:
            out = r + math.sin(h * 1.7) * lean * size
            for u in (-1, 0, 1):
                vs.append((u * w * size * 0.62, -(out + (0.12 * size if u == 0 else 0)), h * size))
        for j in range(3):
            for k in range(2):
                fs.append((j * 3 + k, j * 3 + k + 1, j * 3 + k + 4, j * 3 + k + 3))
        me = bpy.data.meshes.new('petal')
        me.from_pydata(vs, [], fs)
        me.shade_smooth()
        o = obj('petal', me, m)
        o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, 'Z')


def finish(name, x):
    """join everything made since the last model, unwrap it and park it at x for the bake"""
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    import bmesh
    bm = bmesh.new()
    mats_ = []
    todo = [o for o in s.collection.objects if not o.get('done')]
    for o in todo:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        m = o.data.materials[0]
        if m not in mats_:
            mats_.append(m)
        me.transform(o.matrix_world)
        n0 = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        for f in bm.faces[n0:]:
            f.material_index = mats_.index(m)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
    bmesh.ops.dissolve_degenerate(bm, dist=0.0004, edges=bm.edges)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats_:
        me.materials.append(m)
    for o in todo:
        bpy.data.objects.remove(o)
    ob = bpy.data.objects.new(name, me)
    s.collection.objects.link(ob)
    ob['done'] = 1
    ob.location.x = x
    me.calc_loop_triangles()
    print('MODEL', name, len(me.loop_triangles), 'tris', flush=True)
    return ob


def chhatri():
    """1.5 m square pavilion: stepped plinth, four turned columns, cusped arches, a sloping eave, a ribbed
    onion dome on a petal collar, corner finials"""
    slab(lime, 0, 0, 0, 1.56, 1.56, 0.08)
    slab(stone, 0, 0, 0.08, 1.42, 1.42, 0.07)
    for x in (-1, 1):
        for y in (-1, 1):
            column(lime, x * 0.58, y * 0.58, 0.15, 0.88, 0.055, 6)
    for k in range(4):
        a = k * math.pi / 2
        o = spandrel(lime, 1.2, 0.36, 0.92, 0.32, 0.04, 3, 0.07)
        stand(o, math.sin(a) * 0.58, -math.cos(a) * 0.58, 0.76, a)
    lathe(lime, [(1.36, 0), (1.42, 0.02), (1.0, 0.16), (0.9, 0.18)], 0, 0, 1.08, 4, 1, 'Z', smooth=False).rotation_euler.z = math.pi / 4
    slab(deep, 0, 0, 1.24, 1.12, 1.12, 0.07)
    petals(lime, 0.48, 1.3, 12, 0.13)
    onion(lime, 0.56, 1.33, segs=24, ribs=12)
    kalash(0.34, 1.33 + 0.56 * 1.2, segs=6)
    for x in (-1, 1):
        for y in (-1, 1):
            lathe(gold, [(0.05, 0), (0.07, 0.04), (0.02, 0.1), (0, 0.2)], x * 0.5, y * 0.5, 1.3, 6, 1, 'Z')
    lathe(lampm, [(0, 0), (0.07, 0.05), (0.08, 0.13), (0.03, 0.2), (0, 0.24)], 0, 0, 0.82, 8, 1, 'Z')


def jharokha():
    """a balcony 1.9 m wide, its back on y = 0, looking out along -y: brackets, a carved box, three arches
    with a warm room behind, a sloping eave and a gold ribbed dome"""
    lathe(stone, [(0.02, 0), (0.25, 0.1), (0.5, 0.3), (0.86, 0.5), (0.95, 0.56)], 0, 0, -0.56, 16, 0.86, 'Z')
    petals(lime, 0.0, -0.62, 1, 0.01)
    slab(lime, 0, -0.4, 0, 2.0, 0.86, 0.1)
    slab(stone, 0, -0.38, 0.1, 1.8, 0.74, 0.55)
    j = jaali(lime, 1.6, 0.4, 0, 0, 0, 0.04, 0.32, 1)
    stand(j, 0, -0.77, 0.17, 0)
    slab(gold, 0, -0.39, 0.64, 1.88, 0.8, 0.04, 0.01)
    slab(lampm, 0, -0.2, 0.68, 1.5, 0.05, 1.0, 0)
    for x in (-0.86, -0.29, 0.29, 0.86):
        column(lime, x, -0.7, 0.68, 1.02, 0.045, 6)
    for i in range(3):
        stand(spandrel(lime, 0.575, 0.4, 0.44, 0.34, 0.06, 3, 0.06), (i - 1) * 0.575, -0.67, 1.36, 0)
    for sx in (-1, 1):
        slab(stone, sx * 0.86, -0.34, 0.68, 0.06, 0.62, 1.04)
    lathe(stone, [(1.62, 0), (1.66, 0.03), (1.2, 0.2), (1.1, 0.22)], 0, -0.36, 1.74, 4, 1, 'Z', smooth=False)
    o = s.collection.objects[-1]
    o.rotation_euler.z = math.pi / 4
    o.data.transform(Matrix.Rotation(math.pi / 4, 4, 'Z'))
    o.rotation_euler.z = 0
    o.scale = (0.98, 0.5, 1)
    petals(gold, 0.60, 1.96, 12, 0.12, x=0, y=-0.34)
    onion(gold, 0.66, 1.98, 0, -0.34, segs=24, ribs=12, squash=0.72)
    kalash(0.36, 1.98 + 0.66 * 1.2, 0, -0.34, 6)
    for sx in (-1, 1):
        onion(lime, 0.17, 1.95, sx * 0.82, -0.52, 10, 5)
        lathe(gold, [(0.03, 0), (0.045, 0.05), (0, 0.18)], sx * 0.82, -0.52, 2.15, 6, 1, 'Z')
    tube(glow_c, [(-1.0, -0.84, 0.05), (1.0, -0.84, 0.05)], 0.025, res=1)


def crown():
    """a tower's crown, one metre in radius: eight columns and cusped arches round a lit lantern, a petal
    collar, a great ribbed dome, eight little domes round its foot"""
    n = 8
    lathe(stone, [(1.16, 0), (1.2, 0.03), (1.2, 0.1), (1.1, 0.13)], 0, 0, 0, 32, 1, 'Z')
    for i in range(n):
        a = i / n * math.tau
        column(gold, math.sin(a) * 1.0, -math.cos(a) * 1.0, 0.13, 0.82, 0.04, 10)
        b = (i + 0.5) / n * math.tau
        w = 2 * math.sin(math.pi / n)
        stand(spandrel(lime, w * 1.02, 0.42, w * 0.8, 0.34, 0.05, 4, 0.06), math.sin(b) * 0.955, -math.cos(b) * 0.955, 0.6, b)
    lathe(lime, [(1.3, 0), (1.34, 0.025), (1.02, 0.13), (0.95, 0.15)], 0, 0, 0.99, 32, 1, 'Z')
    lathe(deep, [(0.97, 0), (0.97, 0.12), (0.9, 0.12)], 0, 0, 1.12, 32, 1, 'Z')
    for i in range(16):
        a = i / 16 * math.tau
        o = slab(teal if i % 2 else rani, 0, 0, 0, 0.12, 0.03, 0.07, 0.008)
        o.matrix_world = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -0.97, 1.18))
    for i in range(n):
        a = (i + 0.5) / n * math.tau
        x, y = math.sin(a) * 1.08, -math.cos(a) * 1.08
        onion(lime, 0.13, 1.06, x, y, 14, 7)
        lathe(gold, [(0.022, 0), (0.034, 0.04), (0, 0.15)], x, y, 1.21, 6, 1, 'Z')
    petals(gold, 0.86, 1.22, 24, 0.17)
    onion(gold, 0.98, 1.26, segs=64, ribs=32, rib=0.035)
    kalash(0.62, 1.26 + 0.98 * 1.2, segs=14)
    lathe(lampm, [(0, 0), (0.26, 0.06), (0.32, 0.3), (0.26, 0.56), (0, 0.66)], 0, 0, 0.16, 16, 1, 'Z')


obs = []
for i, f in enumerate((chhatri, jharokha, crown)):
    f()
    obs.append(finish(f.__name__, i * 6))
# one atlas for all three
bpy.ops.object.select_all(action='DESELECT')
for o in obs:
    o.select_set(True)
bpy.context.view_layer.objects.active = obs[0]
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.0015, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale()
bpy.ops.uv.pack_islands(margin=0.0015, rotate=True)
bpy.ops.object.mode_set(mode='OBJECT')
s.world.node_tree.nodes.clear()


def bake(pass_, px, samples, q):
    setup('color' if pass_ == 'color' else 'orm' if pass_ == 'orm' else 'light', 0.35)
    if pass_ == 'light':
        for d in MATS.values():
            nt = d['m'].node_tree
            nt.nodes.clear()
            out = nt.nodes.new('ShaderNodeOutputMaterial')
            e = nt.nodes.new('ShaderNodeEmission')
            e.inputs[0].default_value = (*(d['emit'] or (0, 0, 0)), 1)
            nt.links.new(e.outputs[0], out.inputs[0])
    img = bpy.data.images.new('atlas-' + pass_, px, px, alpha=False, float_buffer=False)
    img.colorspace_settings.name = 'Non-Color' if pass_ == 'orm' else 'sRGB'
    for d in MATS.values():
        nt = d['m'].node_tree
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = img
        nt.nodes.active = t
        t.select = True
    s.cycles.samples = samples
    s.cycles.use_denoising = False
    s.render.bake.margin = 6
    bpy.ops.object.bake(type='EMIT')
    s.render.image_settings.file_format = 'WEBP'
    s.render.image_settings.quality = q
    s.view_settings.view_transform = 'Raw' if pass_ == 'orm' else 'Standard'
    img.save_render(f'{kit.OUT}/kit-{pass_}.webp', scene=s)
    print('BAKED kit', pass_, flush=True)


bake('color', PX, 24, 88)
bake('orm', PX // 2, 1, 85)
bake('light', PX // 2, 1, 80)
for o in obs:
    o.location.x = 0
    o.data.materials.clear()
bpy.ops.export_scene.gltf(filepath=f'{kit.OUT}/kit.glb', export_format='GLB', use_selection=True, export_materials='NONE', export_yup=True)
