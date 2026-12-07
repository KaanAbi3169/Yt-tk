#!/usr/bin/env python3
"""Nimmt heruntergeladene Pakete (zip) entgegen: entpackt in assets/_raw/<name>/, listet GLB/GLTF/FBX samt Animationsnamen.
Aufruf: python3 -I tools/intake.py pfad/paket.zip"""
import json,os,struct,sys,zipfile
z=sys.argv[1];n=os.path.splitext(os.path.basename(z))[0];d=os.path.join(os.path.dirname(__file__),'..','assets','_raw',n);os.makedirs(d,exist_ok=True)
zipfile.ZipFile(z).extractall(d)
for r,_,fs in os.walk(d):
    for f in sorted(fs):
        p=os.path.join(r,f);e=f.lower().rsplit('.',1)[-1]
        if e=='glb':
            b=open(p,'rb').read();l=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+l])
            print(os.path.relpath(p,d),len(b)//1024,'KB anims:',[a['name'] for a in j.get('animations',[])],'tex:',len(j.get('images',[])))
        elif e in('gltf','fbx','obj','blend','txt','md'):print(os.path.relpath(p,d))
