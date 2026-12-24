"""python build_scene.py [room]: rebuild the exported island (or one room) as a Blender scene and save it."""
import os, sys
ROOM = sys.argv[1] if len(sys.argv) > 1 else ''
HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, 'work') + '/'
PUB = os.path.abspath(os.path.join(HERE, '../../public'))
import bpy, json, numpy as np, os, time, math
from mathutils import Matrix
D=WORK+('scene-'+ROOM if ROOM else 'scene')+'/'
t0=time.time()
sc=json.load(open(D+'scene.json'))
class DD(dict):
    def __missing__(s,k): return None
sc['mats']=[DD(m) for m in sc['mats']]
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
bins={}
def A(r,t=np.float32):
    f,o,n=r
    if f not in bins: bins[f]=np.memmap(f'{D}bin{f}.bin',dtype=np.uint8,mode='r')
    return np.frombuffer(bins[f][o:o+n*4].tobytes(),dtype=t)
C=Matrix(((1,0,0,0),(0,0,-1,0),(0,1,0,0),(0,0,0,1)))
IM={}
def img(t):
    f=t['f']; p=PUB+f[3:] if f.startswith('PUB') else D+f
    k=(p,t['srgb'])
    if k not in IM:
        try:
            i=bpy.data.images.load(p); i.colorspace_settings.name='sRGB' if t['srgb'] else 'Non-Color'
        except Exception: i=None
        IM[k]=i
    return IM[k]
# value nodes every glow is multiplied by, so a render can turn the evening up
def group(name):
    g=bpy.data.node_groups.new(name,'ShaderNodeTree'); g.interface.new_socket('v',in_out='OUTPUT',socket_type='NodeSocketFloat')
    v=g.nodes.new('ShaderNodeValue'); v.outputs[0].default_value=1; o=g.nodes.new('NodeGroupOutput'); g.links.new(v.outputs[0],o.inputs[0]); g.use_fake_user=True; return g
GLOW,NEON,SIGN=group('GLOW'),group('NEON'),group('SIGN')
def material(i,m):
    M=bpy.data.materials.new(f"{i}-{m['name'] or m['t']}"); M.use_nodes=True; nt=M.node_tree; nt.nodes.clear(); N=nt.nodes.new; L=nt.links.new
    out=N('ShaderNodeOutputMaterial')
    col=m['color'] or [1,1,1]
    def tex(t,nc=False):
        n=N('ShaderNodeTexImage'); im=img(t)
        if not im: return None
        n.image=im
        r,o=t['r'],t['o']
        if r!=[1,1] or o!=[0,0] or not t['flip']:
            u=N('ShaderNodeUVMap'); u.uv_map='UVMap'; mp=N('ShaderNodeMapping')
            sy=r[1]; oy=o[1]
            if not t['flip']: sy,oy=-r[1],1-o[1]
            mp.inputs['Scale'].default_value=(r[0],sy,1); mp.inputs['Location'].default_value=(o[0],oy,0)
            L(u.outputs[0],mp.inputs[0]); L(mp.outputs[0],n.inputs[0])
        return n
    def mul(a,b):
        x=N('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1
        for s,v in ((6,a),(7,b)):
            if isinstance(v,(list,tuple)): x.inputs[s].default_value=(*v[:3],1)
            else: L(v,x.inputs[s])
        return x.outputs[2]
    base=list(col); mp=None
    if m['map']:
        mp=tex(m['map'])
        if mp: base=mul(mp.outputs[0],col) if col!=[1,1,1] else mp.outputs[0]
    if m['vc']:
        v=N('ShaderNodeAttribute'); v.attribute_name='Col'; base=mul(v.outputs[0],base)
    if m.get('_ic'):
        v=N('ShaderNodeAttribute'); v.attribute_type='INSTANCER'; v.attribute_name='icol'; base=mul(v.outputs[0],base)
    def scale(gr,k):
        g=N('ShaderNodeGroup'); g.node_tree=gr; x=N('ShaderNodeMath'); x.operation='MULTIPLY'; x.inputs[1].default_value=k; L(g.outputs[0],x.inputs[0]); return x.outputs[0]
    def finish(sh):
        op=m['op'] if m['tr'] else 1
        if op<0.98 or (m['tr'] and mp) or (m.get('at') and mp):
            t=N('ShaderNodeBsdfTransparent'); x=N('ShaderNodeMixShader')
            if mp and (m['tr'] or m.get('at')):
                k=N('ShaderNodeMath'); k.operation='MULTIPLY'; k.inputs[1].default_value=op; L(mp.outputs[1],k.inputs[0]); L(k.outputs[0],x.inputs[0])
            else: x.inputs[0].default_value=op
            L(t.outputs[0],x.inputs[1]); L(sh,x.inputs[2]); sh=x.outputs[0]
        if m['one'] and m['t']=='MeshBasicMaterial' and m['map']:  # a sign is only there from its front
            t=N('ShaderNodeBsdfTransparent'); x=N('ShaderNodeMixShader'); bf=N('ShaderNodeNewGeometry'); L(bf.outputs['Backfacing'],x.inputs[0]); L(sh,x.inputs[1]); L(t.outputs[0],x.inputs[2]); sh=x.outputs[0]
        L(sh,out.inputs[0])
    if m['t']=='MeshBasicMaterial':
        if m['add']: return None
        e=N('ShaderNodeEmission')
        if isinstance(base,list): e.inputs[0].default_value=(*base,1)
        else: L(base,e.inputs[0])
        L(scale(SIGN if m['map'] else NEON,1),e.inputs[1]); finish(e.outputs[0]); 
        return M
    b=N('ShaderNodeBsdfPrincipled'); geo=N('ShaderNodeNewGeometry')
    if m['t']=='OCEAN':
        b.inputs['Base Color'].default_value=(0.006,0.075,0.11,1); b.inputs['Roughness'].default_value=.06; b.inputs['IOR'].default_value=1.33
        prev=None
        for s,st,d in ((.05,.5,1.2),(.35,.5,.25),(1.6,.35,.05)):
            n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=s; n.inputs['Detail'].default_value=5; L(geo.outputs['Position'],n.inputs['Vector'])
            bu=N('ShaderNodeBump'); bu.inputs['Strength'].default_value=st; bu.inputs['Distance'].default_value=d; L(n.outputs[0],bu.inputs['Height'])
            if prev: L(prev.outputs[0],bu.inputs['Normal'])
            prev=bu
        L(prev.outputs[0],b.inputs['Normal']); L(b.outputs[0],out.inputs[0]); return M
    if m['t']=='FALL':
        e=N('ShaderNodeBsdfPrincipled'); e.inputs['Base Color'].default_value=(.75,.9,1,1); e.inputs['Roughness'].default_value=.3; e.inputs['Emission Color'].default_value=(.6,.85,1,1); e.inputs['Emission Strength'].default_value=.12
        t=N('ShaderNodeBsdfTransparent'); x=N('ShaderNodeMixShader'); w=N('ShaderNodeTexNoise'); mpp=N('ShaderNodeMapping'); mpp.inputs['Scale'].default_value=(1.6,1.6,.12); L(geo.outputs['Position'],mpp.inputs[0]); L(mpp.outputs[0],w.inputs['Vector']); w.inputs['Scale'].default_value=2; w.inputs['Detail'].default_value=4
        r=N('ShaderNodeMapRange'); r.inputs[1].default_value=.38; r.inputs[2].default_value=.62; r.inputs[4].default_value=.85; L(w.outputs[0],r.inputs[0]); L(r.outputs[0],x.inputs[0]); L(t.outputs[0],x.inputs[1]); L(e.outputs[0],x.inputs[2]); L(x.outputs[0],out.inputs[0]); return M
    surf=m.get('surf'); bump=None
    if m['_h']: surf=5
    def noise(s,d=6):
        n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=s; n.inputs['Detail'].default_value=d; L(geo.outputs['Position'],n.inputs['Vector']); return n.outputs[0]
    def tone(f,lo,hi,a=.3,z=.7):
        r=N('ShaderNodeMapRange'); r.inputs[1].default_value=a; r.inputs[2].default_value=z; r.inputs[3].default_value=lo; r.inputs[4].default_value=hi; L(f,r.inputs[0]); c=N('ShaderNodeCombineColor'); [L(r.outputs[0],c.inputs[k]) for k in range(3)]; return c.outputs[0]
    if surf==1:
        n=N('ShaderNodeTexImage'); n.image=img(dict(f='PUB/assets/city/stone-color.webp',srgb=True)); n.projection='BOX'; n.projection_blend=.1
        v=N('ShaderNodeVectorMath'); v.operation='SCALE'; v.inputs['Scale'].default_value=.4; L(geo.outputs['Position'],v.inputs[0]); L(v.outputs[0],n.inputs[0])
        base=mul(n.outputs[0],base); bump=(n.outputs[0],.03,.6)
    elif surf==2:
        br=N('ShaderNodeTexBrick'); br.inputs['Color1'].default_value=(1,1,1,1); br.inputs['Color2'].default_value=(.74,.72,.72,1); br.inputs['Mortar'].default_value=(.42,.38,.38,1); br.inputs['Scale'].default_value=1; br.inputs['Mortar Size'].default_value=.018; br.inputs['Mortar Smooth'].default_value=.4; br.inputs['Brick Width'].default_value=1.1; br.inputs['Row Height'].default_value=.7; br.inputs['Bias'].default_value=-.2; L(geo.outputs['Position'],br.inputs['Vector'])
        base=mul(mul(br.outputs[0],base),tone(noise(.25),.8,1.1)); bump=(br.outputs[0],.03,.7)
    elif surf==3:
        base=mul(base,tone(noise(.12,8),.62,1.15)); bump=(noise(3.5,8),.12,.6)
    elif surf==5:
        base=mul(base,tone(noise(.035,12),.55,1.25)); bump=(noise(.05,14),16,.8)
    elif surf==4:
        base=mul(base,tone(noise(6),.75,1.1))
    elif isinstance(base,list) and not m['tr'] and (m['metal'] or 0)<.3 and (m['rough'] or .5)>.4 and max(base)>.02:
        base=mul(base,tone(noise(1.1,8),.86,1.08))
    if isinstance(base,list): b.inputs['Base Color'].default_value=(*base,1)
    else: L(base,b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=m['rough'] if m['rough'] is not None else .8; b.inputs['Metallic'].default_value=m['metal'] or 0
    if m['roughMap']:
        t=tex(m['roughMap'])
        if t:
            s=N('ShaderNodeSeparateColor'); L(t.outputs[0],s.inputs[0]); L(s.outputs[1],b.inputs['Roughness']); L(s.outputs[2],b.inputs['Metallic']) if m['metal'] else None
    if m['cc']: b.inputs['Coat Weight'].default_value=min(1,m['cc'])*.6; b.inputs['Coat Roughness'].default_value=.04
    if m['normalMap']:
        t=tex(m['normalMap'])
        if t: n=N('ShaderNodeNormalMap'); n.inputs[0].default_value=1.4; L(t.outputs[0],n.inputs[1]); L(n.outputs[0],b.inputs['Normal'])
    elif bump:
        n=N('ShaderNodeBump'); n.inputs['Strength'].default_value=bump[2]; n.inputs['Distance'].default_value=bump[1]; L(bump[0],n.inputs['Height']); L(n.outputs[0],b.inputs['Normal'])
    if m['em'] and max(m['em'])>0 and (m['emI'] or 0)>0:
        night=m.get('base') is not None; k=m['base'] if night else m['emI']*(.22 if ROOM and m['emMap'] and 'buti' in str(m['emMap']) else 1)
        self_lit=not night and not m['emMap'] and k<=.45  # only there to warm the game's shade: real bounce does that here
        if not self_lit:
            if m['emMap'] and (t:=tex(m['emMap'])): L(mul(t.outputs[0],m['em']) if m['em']!=[1,1,1] else t.outputs[0],b.inputs['Emission Color'])
            else: b.inputs['Emission Color'].default_value=(*m['em'],1)
            if night: L(scale(GLOW,k),b.inputs['Emission Strength'])
            else: b.inputs['Emission Strength'].default_value=k
    if m.get('trans'): b.inputs['Transmission Weight'].default_value=m['trans']
    sh=b.outputs[0]
    leafy=isinstance(col,list) and (m.get('noInk') or (not m['map'] and not m['vc'] and col[1]>col[0]*1.25 and col[1]>col[2]*1.4))
    if leafy:
        t=N('ShaderNodeBsdfTranslucent'); (t.inputs[0].__setattr__('default_value',(*base,1)) if isinstance(base,list) else L(base,t.inputs[0])); x=N('ShaderNodeMixShader'); x.inputs[0].default_value=.35; L(sh,x.inputs[1]); L(t.outputs[0],x.inputs[2]); sh=x.outputs[0]
    finish(sh); return M
names={}
for o in sc['objs']:
    for i in o['m']: names.setdefault(i,o['n'])
    if 'ic' in o:
        for i in o['m']: sc['mats'][i]['_ic']=1
for i,m in enumerate(sc['mats']):
    if names.get(i,'').startswith('mountain'): m['t']='MeshHILL'; m['_h']=1
    if 'Shader' in m['t']: m['t']='OCEAN' if 'ocean' in names.get(i,'') else 'FALL' if 'sky-island' in names.get(i,'') else 'SKIP'
MATS=[None if m['t'] in('SKIP',) or not m['t'].startswith(('Mesh','OCEAN','FALL')) else material(i,m) for i,m in enumerate(sc['mats'])]
print('materials',len(MATS),round(time.time()-t0),flush=True)
ME={}
def mesh(gi,mids,dr):
    k=(gi,tuple(mids),tuple(dr or ()))
    if k in ME: return ME[k]
    g=sc['geos'][gi]; p=A(g['p']).reshape(-1,3); nv=len(p)
    ix=A(g['i'],np.uint32).astype(np.int32) if 'i' in g else np.arange(nv//3*3,dtype=np.int32)
    if dr: ix=ix[dr[0]:dr[0]+dr[1]]
    ix=ix[:len(ix)//3*3]; nf=len(ix)//3
    if not nf: ME[k]=None; return None
    me=bpy.data.meshes.new(f'g{gi}'); me.vertices.add(nv); me.vertices.foreach_set('co',p.ravel()); me.loops.add(nf*3); me.loops.foreach_set('vertex_index',ix); me.polygons.add(nf); me.polygons.foreach_set('loop_start',np.arange(0,nf*3,3,dtype=np.int32))
    if 'u' in g:
        u=A(g['u']).reshape(-1,2); l=me.uv_layers.new(name='UVMap'); l.uv.foreach_set('vector',u[ix].ravel())
    if 'c' in g:
        c=A(g['c']).reshape(-1,3); a=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.hstack([c,np.ones((nv,1),np.float32)]).ravel())
    if len(mids)>1 and 'g' in g:
        mi=np.zeros(nf,np.int32)
        for s,c,m in g['g']: mi[s//3:(s+c)//3]=min(m,len(mids)-1)
        me.polygons.foreach_set('material_index',mi)
    for m in mids: me.materials.append(MATS[m])
    me.update(calc_edges=True)
    if 'n' in g:
        n=A(g['n']).reshape(-1,3).astype(np.float32); l=np.linalg.norm(n,axis=1,keepdims=True); n=np.where(l>1e-4,n/np.maximum(l,1e-6),(0,0,1)); me.polygons.foreach_set('use_smooth',np.ones(nf,bool)); me.normals_split_custom_set_from_vertices(n.astype(np.float32))
    ME[k]=me; return me
def gn(src,name):
    g=bpy.data.node_groups.new(name,'GeometryNodeTree'); g.interface.new_socket('G',in_out='INPUT',socket_type='NodeSocketGeometry'); g.interface.new_socket('G',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    i=g.nodes.new('NodeGroupInput'); o=g.nodes.new('NodeGroupOutput'); ip=g.nodes.new('GeometryNodeInstanceOnPoints'); oi=g.nodes.new('GeometryNodeObjectInfo'); oi.inputs['Object'].default_value=src; oi.inputs['As Instance'].default_value=True
    r=g.nodes.new('GeometryNodeInputNamedAttribute'); r.data_type='QUATERNION'; r.inputs[0].default_value='rot'; s=g.nodes.new('GeometryNodeInputNamedAttribute'); s.data_type='FLOAT_VECTOR'; s.inputs[0].default_value='scl'
    m2p=g.nodes.new('GeometryNodeMeshToPoints')
    L=g.links.new; L(i.outputs[0],m2p.inputs[0]); L(m2p.outputs[0],ip.inputs['Points']); L(oi.outputs['Geometry'],ip.inputs['Instance']); L(r.outputs['Attribute'],ip.inputs['Rotation']); L(s.outputs['Attribute'],ip.inputs['Scale']); L(ip.outputs[0],o.inputs[0]); return g
def quat(R):
    # batched rotation matrices to quaternions (w, x, y, z)
    q=np.empty((len(R),4)); m=R; t=np.trace(m,axis1=1,axis2=2)
    q[:,0]=np.sqrt(np.maximum(0,1+t))/2; q[:,1]=np.sqrt(np.maximum(0,1+m[:,0,0]-m[:,1,1]-m[:,2,2]))/2; q[:,2]=np.sqrt(np.maximum(0,1-m[:,0,0]+m[:,1,1]-m[:,2,2]))/2; q[:,3]=np.sqrt(np.maximum(0,1-m[:,0,0]-m[:,1,1]+m[:,2,2]))/2
    q[:,1]=np.copysign(q[:,1],m[:,2,1]-m[:,1,2]); q[:,2]=np.copysign(q[:,2],m[:,0,2]-m[:,2,0]); q[:,3]=np.copysign(q[:,3],m[:,1,0]-m[:,0,1]); return q
lib=bpy.data.collections.new('lib'); S.collection.children.link(lib); lib.hide_render=True
cnt=0
for o in sc['objs']:
    if all(MATS[m] is None for m in o['m']) or o['n'] in('sky',): continue
    me=mesh(o['g'],o['m'],o.get('dr'))
    if not me: continue
    w=np.array(o['w'],float).reshape(4,4).T
    if abs(np.linalg.det(w[:3,:3]))<1e-9: continue
    W=C@Matrix(w.tolist())
    if 'inst' in o:
        I=A(o['inst']).reshape(-1,4,4).transpose(0,2,1); sc_=np.linalg.norm(I[:,:3,:3],axis=1); ok=sc_.min(axis=1)>1e-4
        I=I[ok]; sc_=sc_[ok]
        if not len(I): continue
        det=np.linalg.det(I[:,:3,:3]); R=I[:,:3,:3]/sc_[:,None,:]; neg=det<0; R[neg,:,0]*=-1; sc_[neg,0]*=-1
        src=bpy.data.objects.new('src',me); lib.objects.link(src)
        pm=bpy.data.meshes.new('pts'); pm.vertices.add(len(I)); pm.vertices.foreach_set('co',I[:,:3,3].astype(np.float32).ravel())
        a=pm.attributes.new('rot','QUATERNION','POINT'); a.data.foreach_set('value',quat(R).astype(np.float32).ravel()); a=pm.attributes.new('scl','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',sc_.astype(np.float32).ravel())
        if 'ic' in o:
            c=A(o['ic']).reshape(-1,3)[ok]; a=pm.attributes.new('icol','FLOAT_VECTOR','POINT'); a.data.foreach_set('vector',c.astype(np.float32).ravel())
        ob=bpy.data.objects.new(o['n'],pm); md=ob.modifiers.new('i','NODES'); md.node_group=gn(src,'i'+str(cnt))
    else: ob=bpy.data.objects.new(o['n'],me)
    S.collection.objects.link(ob); ob.matrix_world=W; cnt+=1
print('objects',cnt,round(time.time()-t0),flush=True)
bpy.ops.wm.save_as_mainfile(filepath=WORK+(ROOM or 'city')+'.blend')
print('saved',round(time.time()-t0))
