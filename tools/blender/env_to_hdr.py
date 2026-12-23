import os
HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, 'work') + '/'
PUB = os.path.abspath(os.path.join(HERE, '../../public'))
import OpenEXR,numpy as np,bpy
from scipy.ndimage import zoom
B=WORK+'out/'
for a,b,k in (('envday','env-day',1.4),('envnight','env-night',6.0)):
    ch={k_:v for p in OpenEXR.File(B+a+'.exr').parts for k_,v in p.channels.items()}
    im=np.minimum(np.array(ch['ViewLayer.Combined'].pixels)[...,:3].astype(np.float32),25)*k; H,W=im.shape[:2]; im=im.reshape(H//2,2,W//2,2,3).mean((1,3)) if W>1024 else im
    H,W=im.shape[:2]; print(b,W,H,'mean',im.mean((0,1)),'max',im.max()); i=bpy.data.images.new(b,W,H,float_buffer=True); i.colorspace_settings.name='Linear Rec.709'; px=np.ones((H,W,4),np.float32); px[...,:3]=im[::-1]; i.pixels.foreach_set(px.ravel()); i.file_format='HDR'; i.filepath_raw=f'{PUB}/assets/city/{b}.hdr'; i.save()
