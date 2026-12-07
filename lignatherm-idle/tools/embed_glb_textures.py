#!/usr/bin/env python3
"""Bettet externe Texturen (images[].uri) in eine .glb ein, damit sie auch offline/ohne Webserver (file://) laden.
Aufruf: python3 tools/embed_glb_textures.py quelle.glb ziel.glb   (Texturordner relativ zur Quelldatei)"""
import sys,struct,json,pathlib,mimetypes
src=pathlib.Path(sys.argv[1]);dst=pathlib.Path(sys.argv[2])
d=src.read_bytes();assert d[:4]==b'glTF'
jl=struct.unpack('<I',d[12:16])[0];js=json.loads(d[20:20+jl]);off=20+jl
bl=struct.unpack('<I',d[off:off+4])[0];binc=bytearray(d[off+8:off+8+bl])
for im in js.get('images',[]):
    u=im.get('uri')
    if not u or u.startswith('data:'):continue
    b=(src.parent/u).read_bytes()
    while len(binc)%4:binc.append(0)
    js.setdefault('bufferViews',[]).append({'buffer':0,'byteOffset':len(binc),'byteLength':len(b)})
    binc+=b;im['bufferView']=len(js['bufferViews'])-1;im['mimeType']=mimetypes.guess_type(u)[0] or 'image/png';del im['uri']
while len(binc)%4:binc.append(0)
js['buffers'][0]['byteLength']=len(binc)
j=json.dumps(js,separators=(',',':')).encode()
while len(j)%4:j+=b' '
out=b'glTF'+struct.pack('<II',2,12+8+len(j)+8+len(binc))+struct.pack('<I',len(j))+b'JSON'+j+struct.pack('<I',len(binc))+b'BIN\x00'+bytes(binc)
dst.write_bytes(out);print('ok',dst,len(out))
