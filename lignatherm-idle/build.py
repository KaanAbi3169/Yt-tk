#!/usr/bin/env python3
"""Baut index.html aus Template, CSS, Three.js und den Quellmodulen (eine Datei, offlinefähig)."""
import pathlib
r=pathlib.Path(__file__).parent
t=(r/'src/template.html').read_text()
app=''.join((r/'src'/f).read_text()+'\n' for f in ['game.js','staff.js','lab.js','extra.js','assets.js','world1.js','kit.js','world1b.js','env.js','world2.js','world3.js','site.js','npc.js','save.js','viz.js','ui.js'])
t=t.replace('/*CSS*/',(r/'style.css').read_text()).replace('/*THREE*/',(r/'vendor/three.min.js').read_text()).replace('/*APP*/',app)
(r/'index.html').write_text(t)
print('index.html',len(t)//1024,'KB')
