#!/usr/bin/env python3
"""Packt CC0-Texturen (ambientCG, 1K-JPG-Zips, entpackt in TEXDIR) zu src/assets.js (Base64-JPEG, 512 px).
Aufruf: python3 tools/pack_textures.py <TEXDIR>   – Quellen/Lizenzen: ASSETS.md"""
import sys,base64,io,glob
from PIL import Image
D=sys.argv[1]
SRC={ # name: (asset, map, quality)
 'grass':('Grass004','Color',80),'grass_n':('Grass004','NormalGL',82),
 'grassd':('Grass001','Color',80),'moss':('Ground037','Color',80),'dirt':('Ground054','Color',80),
 'asphalt':('Asphalt031','Color',80),'asphalt_n':('Asphalt031','NormalGL',82),
 'concrete':('Concrete034','Color',80),'concrete_n':('Concrete034','NormalGL',82),
 'rock':('Rock030','Color',80),'rock_n':('Rock030','NormalGL',82),
 'gravel':('Gravel023','Color',78),'gravel_n':('Gravel023','NormalGL',80),
 'wall':('CorrugatedSteel005','Color',80),'wall_n':('CorrugatedSteel005','NormalGL',82),
 'metal':('Metal032','Color',80),
}
out={}
for k,(a,m,q) in SRC.items():
    f=glob.glob(f'{D}/{a}/*_{m}.jpg')[0]
    im=Image.open(f).convert('RGB').resize((512,512),Image.LANCZOS)
    b=io.BytesIO();im.save(b,'JPEG',quality=q,optimize=True)
    out[k]='data:image/jpeg;base64,'+base64.b64encode(b.getvalue()).decode()
js='/* automatisch erzeugt von tools/pack_textures.py – CC0-Texturen von ambientCG (Lizenz: ASSETS.md) */\nconst TEXDATA={\n'+',\n'.join(f'"{k}":"{v}"' for k,v in out.items())+'\n};\n'
open(__file__.replace('tools/pack_textures.py','src/assets.js'),'w').write(js)
print(len(js)//1024,'KB')
