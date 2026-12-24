"""python shot.py name W H samples  -> name.exr-graded jpg. Path-traced city shots."""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, 'work') + '/'
PUB = os.path.abspath(os.path.join(HERE, '../../public'))
import bpy, sys, math, json, numpy as np, time
from mathutils import Vector
B=WORK; os.makedirs(B+'out', exist_ok=True)
name,W,H,SPP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
ROOM={'hall':'awards','trophies':'awards'}.get(name.split('.')[0],'')
bpy.ops.wm.open_mainfile(filepath=B+(ROOM or 'city')+'.blend'); S=bpy.context.scene
sc=json.load(open(B+('scene-'+ROOM if ROOM else 'scene')+'/scene.json')); T=sc['towers']; R=sc['ring']
def ring(a):
    d=math.degrees(a)%360; i=int(d); f=d-i; return [x*(1-f)+y*f for x,y in zip(R[i],R[(i+1)%360])]
def at(a,r,y): return Vector((math.cos(a)*r,-math.sin(a)*r,y))   # game (x, y, z) -> (x, -z, y)
t=T[1]; a=t['a']; r2,ry,ur,uy,g190,g120=ring(a)
SH=json.load(open(B+'shots.json')) if False else {}
def V(x,y,z): return Vector((x,-z,y))
def shot(n):
    if n.startswith('gate'):  # gate1 ... gate9, gate7night: down the road at a Story Road gate
        a_,x,y,z=sc['gates'][int(n[4])-1]; r=math.hypot(x,z); side=-1.5
        return at(a_-.115,r+side,y+2.1),V(x,y+6.6,z),24,'night' if n.endswith('night') else 'gold'
    if n=='hall': return V(-3.9,1.55,18.9),V(.9,2.9,4),21,'room'
    if n=='trophies':
        st=[s for s in sc['room']['stands'] if s[3]>0]; m=sorted(st,key=lambda s:s[2])[len(st)//2]
        return V(m[0]+6.9,1.8,m[2]+.9),V(m[0],2.3,m[2]),25,'room'
    if n=='tower': return at(a-.16,r2+22,t['y']+6),at(a+.0,r2-20,t['y']+20),28,'gold'
    if n=='loop': k=a-.33; q=ring(k); return at(k,q[2]+1.0,q[3]+2.6),at(a-.02,ring(a)[2]-6,t['top']+7),24,'gold'
    if n=='aerial': return at(a+.34,r2+70,t['y']+62),at(a-.12,r2-60,t['y']+8),30,'gold'
    if n=='night': k=a+.13; q=ring(k); return at(k,q[0]+1.2,q[1]+2.3),at(a-.01,r2-9,t['y']+11),22,'night'
    if n=='nightcity': return at(a-.2,r2+58,t['y']+34),at(a+.05,r2-40,t['y']+18),30,'night'
    if n=='street': q=ring(.35); return at(.35,190,q[4]+2.4),at(.53,194,ring(.5)[4]+8),24,'gold'
    if n=='envday': return at(1.2,176,24),None,0,'gold'
    if n=='envnight': return at(1.2,176,24),None,0,'night'
pos,look,lens,mood=shot(name.split('.')[0])
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera=cam; cam.location=pos; cam.data.clip_end=4000
env=name.startswith('env')
if env: cam.data.type='PANO'; cam.data.panorama_type='EQUIRECTANGULAR'; cam.rotation_euler=(math.pi/2,0,-math.pi/2)
else: cam.rotation_euler=(look-pos).to_track_quat('-Z','Y').to_euler(); cam.data.lens=lens; cam.data.dof.use_dof=True; cam.data.dof.focus_distance=max(12,(look-pos).length*.8); cam.data.dof.aperture_fstop=1.6 if (look-pos).length<60 else 2.8
def setg(n,v): bpy.data.node_groups[n].nodes['Value'].outputs[0].default_value=v
night=mood=='night'; room=mood=='room'
setg('GLOW',2.3 if night else .5); setg('NEON',8 if night else 2.2); setg('SIGN',2.4 if night else .8)
if room: setg('GLOW',1.6); setg('NEON',3); setg('SIGN',1.1)
# ---- sky
w=S.world=bpy.data.worlds.new('w'); w.use_nodes=True; nt=w.node_tree; N=nt.nodes.new; L=nt.links.new; bg=nt.nodes['Background']
tc=N('ShaderNodeTexCoord'); sep=N('ShaderNodeSeparateXYZ'); L(tc.outputs['Generated'],sep.inputs[0])
def math_(op,x,y=None,clamp=False):
    m=N('ShaderNodeMath'); m.operation=op; m.use_clamp=clamp
    for i,v in enumerate((x,y)):
        if v is None: continue
        if hasattr(v,'links'): L(v,m.inputs[i])
        else: m.inputs[i].default_value=v
    return m.outputs[0]
view=None if env else (look-pos).normalized()
az=math.atan2(view.y,view.x) if view else 0.6
saz=(az+0.95) if not env else math.atan2(-.35,-.82); sel=math.radians(24 if env else 15)
sund=Vector((math.cos(saz)*math.cos(sel),math.sin(saz)*math.cos(sel),math.sin(sel)))
# clouds: noise on a plane overhead, seen in perspective
z=math_('MAXIMUM',sep.outputs[2],.02); u=math_('DIVIDE',sep.outputs[0],math_('ADD',z,.12)); v=math_('DIVIDE',sep.outputs[1],math_('ADD',z,.12)); cv=N('ShaderNodeCombineXYZ'); L(u,cv.inputs[0]); L(v,cv.inputs[1])
def cloud(off):
    n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=.62; n.inputs['Detail'].default_value=9; n.inputs['Roughness'].default_value=.56; n.inputs['Distortion'].default_value=.25; mp=N('ShaderNodeMapping'); mp.inputs['Location'].default_value=(3.1+off[0],1.7+off[1],0); L(cv.outputs[0],mp.inputs[0]); L(mp.outputs[0],n.inputs['Vector']); return n.outputs[0]
c0=cloud((0,0)); c1=cloud((-math.cos(saz)*.16,-math.sin(saz)*.16))
def ramp(x,a0,b0):
    r=N('ShaderNodeMapRange'); r.interpolation_type='SMOOTHSTEP'; r.inputs[1].default_value=a0; r.inputs[2].default_value=b0; L(x,r.inputs[0]); return r.outputs[0]
cover=math_('MULTIPLY',ramp(c0,.46,.62),ramp(sep.outputs[2],.015,.16)); lit=math_('ADD',math_('MULTIPLY',math_('SUBTRACT',c0,c1),4.5),.5,True)
def mix(f,x,y,bt='MIX'):
    m=N('ShaderNodeMix'); m.data_type='RGBA'; m.blend_type=bt; m.clamp_result=False
    for i,v in ((0,f),(6,x),(7,y)):
        if hasattr(v,'links'): L(v,m.inputs[i])
        elif i: m.inputs[i].default_value=(*v,1)
        else: m.inputs[0].default_value=v
    return m.outputs[2]
if night:
    h=ramp(sep.outputs[2],-.02,.55)
    base=mix(h,(.20,.055,.20),(.008,.012,.055)); vo=N('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=240; L(tc.outputs['Generated'],vo.inputs['Vector'])
    star=math_('MULTIPLY',math_('LESS_THAN',vo.outputs['Distance'],.055),math_('MULTIPLY',h,2.2)); base=mix(1,base,star,'ADD') if False else mix(star,base,(1.6,1.7,2.2))
    base=mix(math_('MULTIPLY',cover,.75),base,mix(lit,(.03,.02,.07),(.16,.07,.20)))
    L(base,bg.inputs[0]); bg.inputs[1].default_value=.55
    sun=bpy.data.lights.new('moon','SUN'); sun.energy=.35; sun.color=(.55,.68,1); sun.angle=.02; d=Vector((-.45,.4,.62))
else:
    sk=N('ShaderNodeTexSky'); sk.sun_disc=False; sk.sun_elevation=sel; sk.sun_rotation=math.pi/2-saz; sk.air_density=1.25; sk.aerosol_density=1.6 if hasattr(sk,'aerosol_density') else 1; sk.ozone_density=2.2
    k=N('ShaderNodeVectorMath'); k.operation='SCALE'; k.inputs['Scale'].default_value=.17; L(sk.outputs[0],k.inputs[0])
    # a rose veil near the horizon: the Pink City's own evening
    hz=math_('SUBTRACT',1,ramp(sep.outputs[2],-.02,.42)); base=mix(math_('MULTIPLY',hz,.36),k.outputs[0],(1.05,.50,.46))
    base=mix(math_('MULTIPLY',cover,.92),base,mix(lit,(.42,.32,.46),(2.6,1.7,1.25)))
    L(base,bg.inputs[0]); bg.inputs[1].default_value=1.0
    sun=bpy.data.lights.new('sun','SUN'); sun.energy=10; sun.color=(1,.66,.40); sun.angle=math.radians(.9); d=sund
if room:
    # indoors: the lamps, a soft wash from the ceiling, and a small spot on every trophy
    sun.energy=0; bg.inputs[1].default_value=.02
    def lamp(kind,p,e,col,size,aim=None,cone=None):
        l=bpy.data.lights.new('l',kind); l.energy=e; l.color=col
        if kind=='AREA': l.size=size
        else: l.shadow_soft_size=size
        if cone: l.spot_size=cone; l.spot_blend=.7
        o=bpy.data.objects.new('l',l); S.collection.objects.link(o); o.location=p
        if aim is not None: o.rotation_euler=(p-aim).to_track_quat('Z','Y').to_euler()
        o.visible_camera=False
    r=sc['room']
    for x,y,z,i,cr,cg,cb in r['lights']: lamp('POINT',V(x,y-.6,z),i*170,(1,.80,.55),.35)
    for zz in (-13,-1,12): lamp('AREA',V(0,r['h']-.9,zz),950,(1,.86,.72),9)
    for x,y,z,nx in r['stands']: lamp('SPOT',V(x+nx*2.7 if nx else x-1.6,y+(2.3 if nx else 3),z+(.5 if nx else 2.2)),900,(1,.88,.70),.06,V(x,y+.6,z),.6)
so=bpy.data.objects.new('sun',sun); S.collection.objects.link(so); so.rotation_euler=d.to_track_quat('Z','Y').to_euler()
# ---- air: a thin even haze, so light has something to travel through
S.render.engine='CYCLES'; c=S.cycles; c.samples=SPP; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.max_bounces=7; c.diffuse_bounces=3; c.glossy_bounces=4; c.transparent_max_bounces=24; c.transmission_bounces=4; c.sample_clamp_indirect=6; c.sample_clamp_direct=0; c.caustics_reflective=False; c.caustics_refractive=False; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.use_light_tree=True
S.view_layers[0].use_pass_mist=True; w.mist_settings.start=20; w.mist_settings.depth=900; w.mist_settings.falloff='LINEAR'
S.render.resolution_x=W; S.render.resolution_y=H; S.render.film_transparent=False; S.render.use_persistent_data=False
S.view_settings.view_transform='Standard'
S.render.image_settings.media_type='MULTI_LAYER_IMAGE' if hasattr(S.render.image_settings,'media_type') else 'IMAGE'
S.render.image_settings.file_format='OPEN_EXR_MULTILAYER'; S.render.image_settings.color_depth='16'
S.render.filepath=B+f'out/{name}.exr'; t0=time.time(); bpy.ops.render.render(write_still=True); print('RENDERED',name,round(time.time()-t0),'s',flush=True)
json.dump(dict(night=night,room=room,sun=list(sund),cam=[list(x) for x in cam.matrix_world],angle=cam.data.angle_x if not env else 0),open(B+f'out/{name}.json','w'))
