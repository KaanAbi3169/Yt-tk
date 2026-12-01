import base64
names = ['SONNE','BLICK','DORF','HAFEN','KURPARK','MARKT','MUSEUM','SPORT']
t = open('template.html', encoding='utf8').read()
for n in names:
    t = t.replace('__%s__' % n, 'data:image/jpeg;base64,' + base64.b64encode(open('img_%s.jpg' % n.lower(), 'rb').read()).decode())
open('index.html', 'w', encoding='utf8').write(t); print(len(t)//1024, 'KB')
