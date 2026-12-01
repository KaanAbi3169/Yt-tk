import base64
def uri(f): return 'data:image/jpeg;base64,' + base64.b64encode(open(f,'rb').read()).decode()
t = open('template.html', encoding='utf8').read().replace('__HERO__', uri('hero.jpg')).replace('__DORF__', uri('dorf.jpg'))
open('index.html', 'w', encoding='utf8').write(t); print(len(t)//1024, 'KB')
