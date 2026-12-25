"""Pieces shared by the free-standing models: arches stood upright, domes, columns, petals, and the
joining and baking of a set of models into one atlas. (models.py and rosekit.py)"""
import bpy, math
import kit
from kit import *

s = reset()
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


def kalash(r, z, x=0, y=0, segs=10, m=None):
    """the finial: lotus, pot, bead and spike"""
    p = [(0.30, 0), (0.34, 0.05), (0.12, 0.14), (0.10, 0.2), (0.26, 0.32), (0.27, 0.42), (0.10, 0.54), (0.06, 0.6), (0.14, 0.68), (0.05, 0.78), (0.035, 0.95), (0, 1.35)]
    return lathe(m or mat('gold', '#f0bf52', 0.24, 1.0, vary=0.08), [(a * r, b * r) for a, b in p], x, y, z, segs, 1, 'Z')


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


def bake_atlas(obs, name, PX=2048, ao=0.35):
    """unwrap everything onto one atlas and bake colour, orm and light, then write the .glb"""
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
        setup('color' if pass_ == 'color' else 'orm' if pass_ == 'orm' else 'light', ao)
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
        img.save_render(f'{kit.OUT}/{name}-{pass_}.webp', scene=s)
        print('BAKED kit', pass_, flush=True)


    bake('color', PX, 24, 88)
    bake('orm', PX // 2, 1, 85)
    bake('light', PX // 2, 1, 80)
    for o in obs:
        o.location.x = 0
        o.data.materials.clear()
    bpy.ops.export_scene.gltf(filepath=f'{kit.OUT}/{name}.glb', export_format='GLB', use_selection=True, export_materials='NONE', export_yup=True)
