import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
import lib
from lib import *
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'models')
PREV = os.environ.get('PREVIEW_DIR', '/tmp')
W, D = 7, 6

def sign(g, txt, acc, cx, z, w):
    g.box(acc, cx, -D / 2 - .09, z, w, .14, .85, bev=.03); g.text('white', txt, cx, -D / 2 - .19, z + .42, .52, depth=.04)

def hackerei():
    g = lib.reset(); H = 5
    g.hall('wall_blue', 'plinth', 'acc_blue', H=H)
    g.prism('roof_gray', 0, 0, H + .2, W, D, 1.4, over=.35); g.box('steel_dark', 0, 0, H + 1.55, .2, D + .7, .12, bev=.02)
    sign(g, 'HACKEREI', 'acc_blue', -.4, 3.9, 4.4)
    g.window('F', -2.4, 2.2, 1.1, 1.1); g.window('F', .2, 2.2, 1.1, 1.1); g.door(2.4, 1.6, 2.2)
    for y in (-1.6, 1.6): g.window('R', y, 2.3); g.window('L', y, 2.3)
    for x in (-2.3, 0, 2.3): g.window('B', x, 2.3)
    # Zyklon + Rohre auf dem Dach
    g.cyl('steel', 2.0, 0, H + .6, .9, 2.4, 20); g.cyl('steel', 2.0, 0, H + .1, .9, .6, 20, r2=.25); g.cyl('steel_dark', 2.0, 0, H + 3.0, .15, 1.2, 12)
    g.pipe('steel', (2.0, 0, H + 2.5), (.2, 0, H + 3.0), .24); g.pipe('steel', (.2, 0, H + 3.0), (.2, 0, H + 1.7), .24)
    g.box('steel', -2.2, 1.0, H + .35, 1.3, 1.1, .9, bev=.05); g.box('steel', 2.6, -2.0, H + .35, 1.1, 1.0, .8, bev=.05)
    g.cyl('steel_dark', -2.2, 1.0, H + 1.25, .28, .5, 12); g.cyl('steel_dark', 2.6, -2.0, H + 1.15, .28, .5, 12)
    g.cyl('steel_dark', -3.0, -2.0, H + .4, .16, 2.2, 10)
    # schräges Förderband links in die Halle + Trichter
    g.slab('dark', (-7.6, -.6, .9), (-3.6, -.6, H - .3), 1.0, .22); g.slab('yellow', (-7.6, -.6, 1.05), (-3.6, -.6, H - .15), 1.2, .06)
    for k in range(5): z = .9 + (H - 1.2) * k / 4; x = -7.6 + 4.0 * k / 4; g.box('steel_dark', x, -.6, 0, .14, .14, z, bev=0)
    g.box('steel', -7.4, -.6, .2, 1.6, 1.6, .8, bev=.04); g.cyl('steel_dark', -7.4, -.6, 1.0, 1.0, .7, 4, r2=.4, smooth=False)
    g.cyl('chips', -5.6, 2.6, .22, 1.3, 1.1, 24, r2=.15)
    g.ladder(W / 2 + .15, 2.2, .3, H, 1); g.rail(-W / 2 - .1, -D / 2 - .1, W / 2 + .1, -D / 2 - .1, H + .2, .9)
    g.box('dark', -3.4, -D / 2 - .1, 1.0, .5, .12, .7, bev=.02); g.box('yellow', -3.4, -D / 2 - .17, 1.5, .18, .02, .18, bev=0)
    g.finish('hackerei'); return 'hackerei'

BUILD = {'hackerei': hackerei}

def stack(g, x, y, r, h, seg=20):
    n = int(h / .9)
    for k in range(n): g.cyl('acc_red' if k % 2 == 0 else 'red_white', x, y, k * h / n, r * (1 - .25 * k / n), h / n + .005, seg, r2=r * (1 - .25 * (k + 1) / n))
    g.cyl('steel_dark', x, y, h, r * .78, .22, seg)

def faserwerk():
    g = lib.reset(); H = 4.6
    g.hall('wall_teal', 'plinth', 'acc_teal', H=H)
    for k in range(3):
        x0 = -3.5 + k * 7 / 3; g.shed('roof_teal', x0 - .1, -D / 2 - .25, H + .2, 7 / 3 + .1, D + .5, 1.5)
        g.box('glass', x0 + 7 / 3 + .0, 0, H + .25, .07, D - .5, 1.35, bev=0); g.box('dark', x0 + 7 / 3 + .04, 0, H + .2, .06, D - .4, .08, bev=0)
    sign(g, 'FASERWERK', 'acc_teal', -.5, 3.7, 4.6)
    for x in (-2.4, .1): g.window('F', x, 2.1, 1.1, 1.2)
    g.door(2.4, 1.5, 2.2)
    for y in (-1.6, 1.6): g.window('R', y, 2.2); g.window('L', y, 2.2)
    for x in (-2.3, 0, 2.3): g.window('B', x, 2.2)
    for sy, (r, h) in ((-1.9, (1.1, 6.6)), (1.9, (1.1, 5.4))):
        g.cyl('wall_white', -5.1, sy, .22, r, h, 28)
        for k in range(1, int(h)): g.cyl('steel', -5.1, sy, .22 + k, r + .03, .07, 28)
        g.cyl('wall_white', -5.1, sy, .22 + h, r, r * .55, 28, r2=.12); g.cyl('steel_dark', -5.1, sy, .22 + h + r * .55, .12, .35, 10)
        for a in range(4): g.box('steel_dark', -5.1 + math.cos(a * 1.57 + .6) * (r - .12), sy + math.sin(a * 1.57 + .6) * (r - .12), .22, .2, .2, .9, bev=.02)
        g.ladder(-5.1 + r + .12, sy, .3, h)
    g.pipe('steel', (-5.1, -1.9, 6.0), (-5.1, 1.9, 5.2), .16); g.pipe('steel', (-4.2, -1.9, 5.8), (-1.5, -1.9, H + 1.2), .2); g.pipe('steel', (-1.5, -1.9, H + 1.2), (-1.5, -1.9, H + .3), .2)
    stack(g, 2.9, 2.0, .7, 11); g.pipe('steel', (2.9, 1.4, 1.2), (2.9, 0, H + .3), .15)
    g.box('steel', 3.6, 3.4, .22, 1.2, 1.0, 1.4, bev=.04); g.cyl('steel_dark', 3.6, 3.4, 1.62, .3, .5, 12)
    g.rail(-W / 2, -D / 2 + .1, W / 2, -D / 2 + .1, H + 1.7, .0) if False else None
    g.finish('faserwerk'); return 'faserwerk'

def presse():
    g = lib.reset(); H = 4.6; W2 = 8
    g.hall('wall_sand', 'plinth', 'acc_orange', W=W2, H=H)
    g.box('roof_brown', 0, 0, H + .2, W2 + .5, D + .5, .25, bev=.05)
    g.box('steel', 0, -.2, H + .45, W2 - .6, 2.4, 1.3, bev=.06)                      # Trockner-Tunnel
    for k in range(9): g.box('steel_dark', -W2 / 2 + .7 + k * .83, -.2, H + .45, .06, 2.46, 1.34, bev=0)
    g.box('dark', 0, -1.43, H + 1.0, W2 - .6, .05, .35, bev=0)
    sign(g, 'PRESSE & TROCKNER', 'acc_orange', -.4, 3.7, 5.2)
    for x in (-1.2, 2.2): g.window('F', x, 2.1, 1.1, 1.2, W=W2)
    g.door(-3.0, 1.6, 2.2); 
    for y in (-1.6, 1.6): g.window('R', y, 2.2, W=W2); g.window('L', y, 2.2, W=W2)
    for x in (-2.6, 0, 2.6): g.window('B', x, 2.2, W=W2)
    stack(g, -2.6, 1.6, .55, 10); stack(g, -1.0, 1.6, .55, 8.5)
    g.box('steel', 3.0, 1.6, H + .45, 1.8, 1.8, 1.4, bev=.05); g.cyl('steel_dark', 3.0, 1.6, H + 1.85, .6, .25, 14)
    g.pipe('steel', (3.0, 1.0, H + 1.4), (-2.6, 1.6, H + 1.4), .13); g.pipe('steel', (-2.6, 1.6, H + 1.4), (-2.6, 1.6, 5), .13)
    g.box('acc_orange', W2 / 2 + .75, 0, .22, 1.2, 2.4, 1.6, bev=.05); g.box('steel_dark', W2 / 2 + .75, 0, 1.8, 1.4, 2.6, .12, bev=.02)   # Auslauf zur Förderbahn
    g.ladder(-W2 / 2 + .2, D / 2 + .15, .3, H)
    g.finish('presse'); return 'presse'

def versand():
    g = lib.reset(); H = 4.2; W2 = 8.4
    g.hall('wall_white', 'plinth', 'acc_red', W=W2, H=H)
    g.box('roof_light', 0, 0, H + .2, W2 + .5, D + .5, .22, bev=.05)
    for x in (-2.4, 0, 2.4): g.box('steel', x, 1.0, H + .42, 1.1, 1.1, .5, bev=.05)
    sign(g, 'VERSAND', 'acc_red', .9, 3.5, 3.6)
    for k, x in enumerate((-1.4, .8, 3.0)):
        g.door(x, 1.9, 2.6)
        g.box('steel_dark', x, -D / 2 - .5, .22, 2.3, .8, .45, bev=.03)                      # Rampe
    g.window('F', -2.8, 2.3, 1.2, 1.1, W=W2)
    for y in (-1.6, 1.6): g.window('R', y, 2.3, W=W2); g.window('L', y, 2.3, W=W2)
    for x in (-2.8, 0, 2.8): g.window('B', x, 2.3, W=W2)
    g.box('steel_dark', -3.0, -D / 2 - 1.0, 3.0, 2.2, 2.0, .2, bev=.03)                          # Vordach über der Fußgängertür
    for x in (-3.9, -2.1): g.box('steel_dark', x, -D / 2 - 1.8, .22, .1, .1, 2.8, bev=0)
    # Gabelstapler
    fx, fy = -2.6, -D / 2 - 1.6
    g.box('yellow', fx, fy, .35, 1.0, 1.7, .7, bev=.06); g.box('yellow', fx, fy + .45, 1.0, .9, .8, .9, bev=.05); g.box('dark', fx, fy - .9, .2, .12, .12, 1.9, bev=0); g.box('steel_dark', fx, fy - 1.3, .3, .7, .6, .06, bev=0)
    for sx in (-.42, .42):
        for yy in (-.5, .5): g.cyl('rubber', fx + sx - .1, fy + yy, 0, .28, .22, 14, axis='x')
    g.box('dark', fx - .5, fy + .45, 1.9, .06, .06, .06, bev=0)
    g.finish('versand'); return 'versand'

def platz():
    g = lib.reset()
    g.box('concrete', 0, 0, 0, 8.8, 7.8, .2, bev=.03); g.box('gravel', 0, 0, .2, 8.2, 7.2, .08, bev=.02)
    for sx in (-1, 1):
        for sy in (-1, 1): g.box('acc_red', sx * 3.9, sy * 3.3, .2, .42, .42, 5.8, bev=.04); g.box('steel_dark', sx * 3.9, sy * 3.3, .2, .8, .8, .15, bev=.02)
        g.box('acc_red', sx * 3.9, 0, 6.0, .55, 7.2, .55, bev=.04)
    g.box('acc_red', 0, 0, 6.3, 8.2, .8, .45, bev=.04); g.box('acc_red', 0, 0, 5.85, 8.2, .25, .3, bev=.02)
    g.box('yellow', 1.0, 0, 5.15, 1.5, 1.7, 1.1, bev=.08); g.box('glass', 1.0, -.88, 5.4, 1.1, .05, .65, bev=0); g.pipe('dark', (1.0, 0, 5.15), (1.0, 0, 3.5), .04, 6); g.box('steel_dark', .8, -.4, 3.2, 1.0, .8, .3, bev=.04)
    # Büro-Container
    ox, oy = -2.2, -3.0 - .0; g.box('wall_white', ox, oy, .2, 3.2, 2.0, 2.5, bev=.05); g.box('roof_gray', ox, oy, 2.7, 3.4, 2.2, .15, bev=.03); g.box('acc_brown', ox, oy - 1.02, .8, 3.2, .04, .2, bev=0)
    g.text('white', 'RUNDHOLZ', ox, oy - 1.08, 2.25, .3, depth=.03); g.window('F', ox + 1.0, 1.4, .9, .8, W=0, D=-oy * 0 + 0) if False else None
    g.box('dark', ox - 1.0, oy - 1.03, .2, .9, .06, 1.7, bev=.01); g.box('glass', ox + .6, oy - 1.03, 1.0, 1.0, .05, .8, bev=0)
    # Zaun Rückseite und Seiten
    for x in [i * 1.6 - 4.0 for i in range(6)]: g.box('dark', x, 3.6, .2, .1, .1, 1.7, bev=0)
    g.box('steel', 0, 3.6, .9, 8.0, .05, 1.0, bev=0)
    for yy in [i * 1.6 - 3.2 for i in range(5)]: g.box('dark', 4.1, yy, .2, .1, .1, 1.7, bev=0); g.box('dark', -4.1, yy, .2, .1, .1, 1.7, bev=0)
    g.box('steel', 4.1, 0, .9, .05, 7.0, 1.0, bev=0); g.box('steel', -4.1, 0, .9, .05, 7.0, 1.0, bev=0)
    g.cyl('steel_dark', 3.2, -3.0, .2, .08, 5.5, 8); g.box('dark', 3.2, -3.0, 5.7, .7, .5, .12, bev=.02); g.box('lamp', 3.2, -3.0, 5.62, .6, .4, .06, bev=0)
    g.finish('platz'); return 'platz'

def truck(kind):
    g = lib.reset(); cab = 'cab_blue' if kind == 'in' else 'cab_red'
    g.box(cab, 0, -1.65, .62, 2.0, 1.5, 1.45, bev=.1); g.box(cab, 0, -2.2, .62, 1.9, .7, .75, bev=.09)
    g.box('glass', 0, -2.405, 1.4, 1.65, .05, .62, bev=.01); g.box('glass', 1.005, -1.55, 1.38, .05, .95, .6, bev=.01); g.box('glass', -1.005, -1.55, 1.38, .05, .95, .6, bev=.01)
    g.box('dark', 0, -2.6, .55, 1.5, .08, .5, bev=.02)
    for k in range(5): g.box('steel', 0, -2.65, .6 + k * .09, 1.4, .03, .04, bev=0)
    g.box('steel_dark', 0, -2.62, .32, 2.0, .3, .22, bev=.05)
    for sx in (-.7, .7): g.box('lamp', sx, -2.62, .98, .35, .06, .18, bev=.02)
    for sx in (-1.2, 1.2): g.box('dark', sx, -2.15, 1.3, .12, .12, .5, bev=.02)
    g.box(cab, 0, -1.7, 2.1, 1.9, 1.0, .12, bev=.05); g.cyl('steel', .95, -.78, .8, .12, 2.2, 10)
    g.box('dark', 0, .6, .55, 1.9, 4.2, .3, bev=.04)
    for yy in (-1.7, .5, 1.8):
        for sx in (-1, 1):
            cx = sx * 1.0 - (.38 if sx > 0 else 0) - (0 if sx > 0 else .0); g.cyl('rubber', (.82 if sx > 0 else -1.2), yy, 0, .45, .38, 18, axis='x'); g.cyl('steel', (.78 if sx > 0 else -1.22), yy, 0, .22, .44, 12, axis='x')
    if kind == 'out':
        g.box('wall_white', 0, .85, .9, 2.1, 3.5, 2.25, bev=.05); g.box('acc_red', 0, .85, 1.55, 2.14, 3.54, .18, bev=.02); g.box('steel', 0, 2.62, 1.0, 1.7, .05, 2.0, bev=0)
        g.text('acc_red', 'LIGNATHERM', 1.07, .85, 2.35, .42, rz=math.pi / 2, depth=.03); g.text('acc_red', 'LIGNATHERM', -1.07, .85, 2.35, .42, rz=-math.pi / 2, depth=.03)
        g.text('dark', 'HOLZFASER-DÄMMSTOFFE', 1.07, .85, 1.95, .17, rz=math.pi / 2, depth=.02); g.text('dark', 'HOLZFASER-DÄMMSTOFFE', -1.07, .85, 1.95, .17, rz=-math.pi / 2, depth=.02)
    else:   # Hackschnitzel-Mulde (Schubboden-Auflieger, oben offen); die Ladung kommt als Haufen aus dem Spiel
        g.box('acc_blue', 0, .85, .9, 2.2, 3.7, .2, bev=.03)
        for sx in (-1.05, 1.05): g.box('wall_white', sx, .85, 1.05, .1, 3.7, 1.55, bev=.03); g.box('acc_blue', sx, .85, 2.45, .16, 3.7, .12, bev=.02)
        g.box('wall_white', 0, 2.65, 1.05, 2.2, .1, 1.55, bev=.03); g.box('wall_white', 0, -.95, 1.05, 2.2, .1, 1.55, bev=.03)
        g.text('white', 'HACKSCHNITZEL', 1.12, .85, 1.7, .34, rz=math.pi / 2, depth=.03); g.text('white', 'HACKSCHNITZEL', -1.12, .85, 1.7, .34, rz=-math.pi / 2, depth=.03)
    g.finish('truck_' + kind); return 'truck_' + kind
BUILD.update({'faserwerk': faserwerk, 'presse': presse, 'versand': versand, 'platz': platz, 'truck_in': lambda: truck('in'), 'truck_out': lambda: truck('out')})

if __name__ == '__main__':
    names = sys.argv[1:] or list(BUILD)
    for n in names:
        BUILD[n](); lib.export(os.path.join(OUT, n + '.glb')); lib.render(os.path.join(PREV, n + '_%d.png'), [(-30, 28), (35, 22)], dist=(11 if n.startswith('truck') else 20), target=((0,0,1.2) if n.startswith('truck') else (0,0,2.5)))
        print(n, 'ok')
