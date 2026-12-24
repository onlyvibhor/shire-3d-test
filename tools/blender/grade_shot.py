"""python grade.py name ... : haze towards the light, bloom, AgX, a light vignette -> out/name.jpg"""
import os
HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, 'work') + '/'
PUB = os.path.abspath(os.path.join(HERE, '../../public'))
import sys, json, numpy as np, OpenEXR, bpy, math
from scipy.ndimage import gaussian_filter, zoom
B=WORK+'out/'
for name in sys.argv[1:]:
    ch={k:v for p in OpenEXR.File(B+name+'.exr').parts for k,v in p.channels.items()}
    pick=lambda s:[c for c in ch if s in c]
    k=pick('Combined')[0]; im=np.array(ch[k].pixels)[...,:3].astype(np.float32); mi=np.array(ch[pick('Mist')[0]].pixels).astype(np.float32); mi=mi[...,0] if mi.ndim==3 else mi
    m=json.load(open(B+name+'.json')); H,W=mi.shape; M=np.array(m['cam']); t=math.tan(m['angle']/2)
    x,y=np.meshgrid((np.arange(W)+.5)/W*2-1,1-(np.arange(H)+.5)/H*2); d=np.stack([x*t,y*t*H/W,-np.ones_like(x)],-1); d/=np.linalg.norm(d,axis=-1,keepdims=True); d=d@M[:3,:3].T
    sky=mi>.995; dist=20+mi*900; to=np.clip(d@np.array(m['sun']),0,1)
    if m['night']: fog=np.array([.075,.03,.10]); dens=.0016; f=(1-np.exp(-dist*dens))*.8; col=np.broadcast_to(fog,im.shape)
    else: f=(1-np.exp(-dist*.0008))*(.5+.3*to**6); col=np.array([.62,.42,.42])+to[...,None]**5*np.array([1.5,.8,.38])
    if m.get('room'): f=np.zeros_like(f)
    f=np.where(sky,0,f)[...,None]; im=im*(1-f)+col*f
    if not m['night'] and not m.get('room'): im+=(to**60*.35+to**9*.07)[...,None]*np.array([1.5,.85,.45])
    hi=np.maximum(im-(1.0 if m['night'] else 1.6),0); hi=np.minimum(hi,14); s=W/1920; g=0
    for sg,wt in ((3,.30),(11,.16),(38,.09),(110,.05)): g=g+wt*np.stack([gaussian_filter(hi[...,c],sg*s) for c in range(3)],-1)*(1.5 if m['night'] else .8)
    im+=g; im*=(1-.30*np.clip((x**2*.6+y**2*.5),0,1.2))[...,None]
    S=bpy.context.scene; i=bpy.data.images.new('g',W,H,float_buffer=True,alpha=False); i.colorspace_settings.name='Linear Rec.709'
    px=np.ones((H,W,4),np.float32); px[...,:3]=im[::-1]; i.pixels.foreach_set(px.ravel()); i.update()
    S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast' ; S.view_settings.exposure=1.0 if m['night'] else .15; S.view_settings.gamma=1
    S.render.image_settings.file_format='PNG'; p=B+name+'.png'; i.save_render(p,scene=S)
    from PIL import Image, ImageEnhance, ImageFilter
    j=Image.open(p).convert('RGB'); j=ImageEnhance.Color(j).enhance(1.22); j=j.filter(ImageFilter.UnsharpMask(1.2,45,2)); j.save(B+name+'.jpg',quality=93)
