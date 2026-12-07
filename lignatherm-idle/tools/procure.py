#!/usr/bin/env python3
"""Asset Procurement: lädt Poly-Haven-Modelle (CC0) über die offizielle API,
legt sie unter assets/_raw/<id>/ ab und pflegt assets/catalog.json (Lizenz/Autor/Quelle).
Aufruf: python3 tools/procure.py id1 id2 ...   (nur Poly Haven; andere Quellen: siehe ASSET_LICENSES.md)"""
import json,os,sys,urllib.request
ROOT=os.path.join(os.path.dirname(__file__),'..','assets')
CAT=os.path.join(ROOT,'catalog.json')
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'asset-procure/1.0'}),timeout=60).read()
cat=json.load(open(CAT)) if os.path.exists(CAT) else {}
names={k.lower():k for k in json.loads(get('https://api.polyhaven.com/assets?t=models'))}
for aid in sys.argv[1:]:
    aid=names.get(aid.lower(),aid)
    if aid in cat and os.path.isdir(os.path.join(ROOT,'_raw',aid)):print('schon da',aid);continue
    try:info=json.loads(get('https://api.polyhaven.com/info/'+aid));files=json.loads(get('https://api.polyhaven.com/files/'+aid))
    except Exception as e:print('FEHLT',aid,e);continue
    g=files['gltf']['1k']['gltf'];d=os.path.join(ROOT,'_raw',aid);os.makedirs(d,exist_ok=True)
    open(os.path.join(d,aid+'.gltf'),'wb').write(get(g['url']))
    for rel,f in g['include'].items():
        p=os.path.join(d,rel);os.makedirs(os.path.dirname(p),exist_ok=True);open(p,'wb').write(get(f['url']))
    cat[aid]={'name':info['name'],'authors':list(info['authors']),'source':'https://polyhaven.com/a/'+aid,'license':'CC0-1.0','format':'gltf 1k','changes':'none (raw)','categories':info.get('categories')}
    print('ok',aid,info['name'])
json.dump(cat,open(CAT,'w'),indent=1)
