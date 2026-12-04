#!/usr/bin/env python3
"""Baut index.html aus Template, CSS, Three.js und den Quellmodulen (eine Datei, offlinefähig)."""
import pathlib,base64
r=pathlib.Path(__file__).parent
t=(r/'src/template.html').read_text()
app=''.join((r/'src'/f).read_text()+'\n' for f in ['game.js','staff.js','lab.js','extra.js','sim4.js','ind4.js','assets.js','world1.js','kit.js','models.js','world1b.js','env.js','world2.js','world3.js','site.js','ind4w.js','organic.js','npc.js','testscene.js','save.js','viz.js','ind4ui.js','ui.js'])
import os
md=[f for f in sorted((r/'models').glob('*.glb')) if os.environ.get('WITH_TEST') or not f.stem.startswith('test_')] if (r/'models').exists() else []
modeldata='const MODELDATA={'+','.join('"%s":"%s"'%(f.stem,base64.b64encode(f.read_bytes()).decode()) for f in md)+'};\n'
app=modeldata+app
three=(r/'vendor/three.min.js').read_text()+'\n'+(r/'vendor/GLTFLoader.js').read_text()+'\n'+(r/'vendor/SkeletonUtils.js').read_text()
t=t.replace('/*CSS*/',(r/'style.css').read_text()).replace('/*THREE*/',three).replace('/*APP*/',app)
(r/'index.html').write_text(t)
print('index.html',len(t)//1024,'KB',len(md),'Modelle')
