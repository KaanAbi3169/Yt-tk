"""Werk 2 – Anlagen nach dem echten Prozess (Trockenverfahren, Leitwarten-Fließbilder, Anlagenhandbuch Druckzerfaserung).
Konvention wie lib.py: Front -Y, Ursprung Bodenmitte, 1 Einheit = 1 m. Rohrbrücken-Höhe/-Lage steht in PORTS (art.js)."""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
import lib, bpy
from lib import *
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'models')
PREV = os.environ.get('PREVIEW_DIR', '/tmp')

def shift(dy):
    for o in bpy.data.objects: o.location.y += dy

def sign(g, txt, acc, cx, y, z, w, size=.5):
    g.box(acc, cx, y, z - .1, w, .14, .8, bev=.03); g.text('white', txt, cx, y - .1, z + .3, size, depth=.04)

def cyclone(g, x, y, z0, r=.8, h=2.2, valve=True):
    g.cyl('cyc', x, y, z0 + 1.2, r, h * .45, 24); g.cyl('cyc', x, y, z0 + .4, r, 1.0 * h * .45, 24, r2=.12)
    g.cyl('cyc', x, y, z0 + .2, .12, .3, 10)
    if valve: g.box('steel_dark', x, y, z0 - .15, .5, .5, .4, bev=.04); g.cyl('blue_m', x + .45, y, z0 - .05, .16, .22, 10, axis='x')
    g.cyl('steel_dark', x, y, z0 + 1.2 + h * .45, .2, .5, 10)

def tank_h(g, m, x, y, z, r, L, band='acc_blue'):                      # liegender Behälter (Achse x)
    g.cyl(m, x - L / 2, y, z, r, L, 28, axis='x')
    for k in range(1, 4): g.cyl('steel_dark', x - L / 2 + L * k / 4, y, z, r + .04, .08, 28, axis='x')
    for dx in (-L * .3, L * .3): g.box('steel_dark', x + dx, y, 0, .35, r * 1.4, z, bev=.02)

def frame(g, x0, x1, y0, y1, H, levels, cols=True):
    for x in (x0, x1):
        for y in (y0, y1): g.box('steel_dark', x, y, 0, .28, .28, H, bev=.02)
    for z in levels:
        g.box('grate', (x0 + x1) / 2, (y0 + y1) / 2, z, x1 - x0, y1 - y0, .14, bev=.01)
        for x in (x0, x1): g.box('steel_dark', x, (y0 + y1) / 2, z - .22, .16, y1 - y0, .22, bev=0)
        for y in (y0, y1): g.box('steel_dark', (x0 + x1) / 2, y, z - .22, x1 - x0, .16, .22, bev=0)
        g.rail(x0, y0, x1, y0, z + .14, 1.0); g.rail(x1, y0, x1, y1, z + .14, 1.0); g.rail(x1, y1, x0, y1, z + .14, 1.0); g.rail(x0, y1, x0, y0, z + .14, 1.0)
    for z in levels[1:]:                                                   # Diagonalverband
        pass

def conveyor(g, a, b, w=.9):
    g.slab('conv', a, b, w, .22); g.slab('yellow', (a[0], a[1], a[2] + .13), (b[0], b[1], b[2] + .13), w + .15, .04)
    n = max(2, int(math.dist(a, b) / 1.6))
    for k in range(n + 1):
        t = k / n; x = a[0] + (b[0] - a[0]) * t; y = a[1] + (b[1] - a[1]) * t; z = a[2] + (b[2] - a[2]) * t
        g.box('steel_dark', x, y, 0, .14, .14, max(.2, z - .2), bev=0) if z > .6 else None

def annahme():
    g = lib.reset(); H = 5.4
    g.box('concrete', 0, 0, 0, 9.0, 8.4, .22, bev=.03)
    # Bunker mit Schubboden
    for sx in (-1, 1): g.box('concrete', sx * 3.05, .3, .22, .5, 5.2, 2.2, bev=.04)
    g.box('concrete', 0, 2.75, .22, 6.6, .5, 2.6, bev=.04)
    g.box('dark', 0, .2, .22, 5.5, 4.6, .12, bev=0)
    for k in range(9): g.box('steel_dark', 0, -1.9 + k * .52, .34, 5.4, .1, .05, bev=0)
    g.cyl('chips', 0, .9, .34, 2.2, 1.7, 28, r2=.2)
    g.box('yellow', -2.8, -2.5, .22, .22, 1.0, .08, bev=0); g.box('yellow', 2.8, -2.5, .22, .22, 1.0, .08, bev=0)
    for k in range(7): g.box('yellow' if k % 2 == 0 else 'black', -2.7 + k * .9, -2.92, .22, .9, .35, .1, bev=0)       # Abkippkante
    # Überdachung
    for sx in (-1, 1):
        for sy in (-1, 1): g.box('white', sx * 3.9, sy * 3.2, .22, .3, .3, H, bev=.03)
    g.prism('roof_gray', 0, 0, H + .1, 8.4, 7.6, 1.3, over=.3); g.box('steel_dark', 0, 0, H + 1.35, .2, 7.9, .12, bev=0)
    g.box('acc_brown', 0, -3.55, H - .85, 8.4, .2, .85, bev=.03); g.text('white', 'HACKSCHNITZEL-ANNAHME', 0, -3.67, H - .55, .46, depth=.04)
    # Walzensieb
    g.box('acc_blue', 2.6, 4.7, .9, 2.4, 2.8, 1.1, bev=.05)
    for k in range(5): g.cyl('steel', 1.6 + k * .45 - .5, 3.7, 2.15, .15, 2.0, 12, axis='y')
    for sx in (-1, 1):
        for sy in (-1, 1): g.box('steel_dark', 2.6 + sx * 1.0, 4.7 + sy * 1.1, 0, .2, .2, .9, bev=0)
    g.box('steel', 4.0, 4.7, 1.0, .9, 1.2, .9, bev=.04)
    # Förderband hoch zur Rohrbrücke (Chips)
    conveyor(g, (0, 3.0, 1.0), (0, 6.3, 5.9)); g.box('conv', 0, 6.7, 5.7, 1.1, 1.1, .3, bev=.05)
    conveyor(g, (0, 7.4, 6.2), (4.6, 7.4, 6.2))
    for x in (1.2, 3.0): g.box('steel_dark', x, 7.4, 0, .22, .22, 6.0, bev=0)
    g.rail(0, 6.9, 4.6, 6.9, 6.35, .9); g.rail(0, 7.9, 4.6, 7.9, 6.35, .9)
    # Fahrer-Warnampel, Leuchtmast
    g.cyl('steel_dark', -4.0, -3.7, 0, .06, 4.2, 8); g.box('red_white', -4.0, -3.7, 4.2, .3, .25, .8, bev=.03); g.box('lamp', -4.0, -3.7, 4.4, .24, .05, .22, bev=0)
    g.finish('s_annahme'); return 's_annahme'

def brennstoff():
    g = lib.reset(); H = 5.0
    g.box('concrete', 0, 0, 0, 9.0, 8.4, .22, bev=.03)
    for sx in (-1, 1): g.box('concrete', sx * 3.05, .3, .22, .5, 5.2, 2.0, bev=.04)
    g.box('concrete', 0, 2.75, .22, 6.6, .5, 2.4, bev=.04); g.box('dark', 0, .2, .22, 5.5, 4.6, .12, bev=0)
    for k in range(9): g.box('steel_dark', 0, -1.9 + k * .52, .34, 5.4, .1, .05, bev=0)
    g.cyl('bark', 0, .6, .34, 2.1, 1.5, 24, r2=.3)
    for k, (x, y, r) in enumerate(((-1.2, -.6, .5), (1.1, 1.2, .45), (-.4, 1.4, .4))): g.cyl('wood', x, y, 1.1 + k * .05, r, .5, 10, axis='y')
    for sx in (-1, 1):
        for sy in (-1, 1): g.box('white', sx * 3.9, sy * 3.2, .22, .3, .3, H, bev=.03)
    g.prism('roof_brown', 0, 0, H + .1, 8.4, 7.6, 1.2, over=.3)
    g.box('acc_brown', 0, -3.55, H - .85, 8.4, .2, .85, bev=.03); g.text('white', 'BRENNSTOFF-ANNAHME', 0, -3.67, H - .55, .46, depth=.04)
    for k in range(7): g.box('yellow' if k % 2 == 0 else 'black', -2.7 + k * .9, -2.92, .22, .9, .35, .1, bev=0)
    conveyor(g, (0, 3.0, 1.0), (0, 6.3, 5.9)); g.box('conv', 0, 6.7, 5.7, 1.1, 1.1, .3, bev=.05)
    conveyor(g, (0, 7.4, 6.2), (4.6, 7.4, 6.2))
    for x in (1.2, 3.0): g.box('steel_dark', x, 7.4, 0, .22, .22, 6.0, bev=0)
    g.finish('s_brennstoff'); return 's_brennstoff'

def silos():
    g = lib.reset(); H = 3.8
    g.hall('wall_blue', 'plinth', 'acc_blue', W=7, D=3.2, H=H)
    g.shed('roof_gray', -3.6, -1.7, H + .2, 7.2, 3.4, .9)
    g.box('acc_blue', 0, -1.7, H - .75, 6.9, .14, .75, bev=.03); g.text('white', 'SIEBUNG & SILOS 1-3', 0, -1.8, H - .45, .4, depth=.04)
    g.window('F', -2.3, 2.1, 1.2, 1.1, D=3.2); g.window('F', .5, 2.1, 1.2, 1.1, D=3.2); g.door(2.7, 1.5, 2.2, y=-1.6)
    for k, x in enumerate((-2.35, 0, 2.35)):
        y = 4.2; r = 1.12; h = 8.4
        for s in range(4): g.cyl('cyc' if s % 2 == 0 else 'steel', x, y, .9 + s * h / 4, r, h / 4 + .01, 28)
        g.cyl('acc_blue', x, y, .9 + h * .5, r + .02, .5, 28)
        g.cyl('cyc', x, y, .9 + h, r, r * .6, 28, r2=.12); g.cyl('steel_dark', x, y, .9 + h + r * .6, .12, .5, 10)
        g.cyl('cyc', x, y, .3, r, .62, 28, r2=.55)
        for a in range(4): g.box('steel_dark', x + math.cos(a * 1.57 + .8) * (r - .1), y + math.sin(a * 1.57 + .8) * (r - .1), 0, .22, .22, 1.0, bev=.02)
        g.ladder(x, y - r - .05, .9, h)
        g.box('steel', x, y - 1.7, .4, .8, .8, .8, bev=.04)                 # Austragsschnecke
    g.slab('conv', (-3.9, 4.2, 10.9), (3.9, 4.2, 10.9), .9, .22); g.box('steel', 0, 4.2, 11.0, 8.0, 1.2, .6, bev=.06)
    for x in (-3.5, 3.5): g.box('steel_dark', x, 4.2, 9.2, .2, .2, 1.8, bev=0)
    g.box('conv', 0, 2.5, .7, 9.0, .8, .22, bev=.02); g.box('yellow', 0, 2.5, .93, 9.0, .9, .04, bev=0)
    for x in (-4.0, -1.2, 1.2, 4.0): g.box('steel_dark', x, 2.5, 0, .16, .16, .7, bev=0)
    g.rail(-4.0, 3.0, 4.0, 3.0, 11.15, .9)
    g.finish('s_silos'); shift(-1.0); return 's_silos'

def refiner():
    g = lib.reset()
    g.box('concrete', 0, 1.0, 0, 9.0, 11.0, .22, bev=.03)
    frame(g, -4.0, 1.0, -2.2, 3.0, 8.2, [3.6, 6.4])
    # Eintragsschnecke + Vordämpfbehälter (liegend)
    g.box('steel', -4.4, 3.6, 2.2, 1.0, 1.0, 1.0, bev=.05); g.cyl('steel_dark', -4.4, 3.6, 3.2, .5, .3, 12, r2=.2)
    tank_h(g, 'cyc', -1.7, 3.6, 3.9, .75, 3.4); g.cyl('steel_dark', -3.0, 3.6, 3.9, .4, .5, 12)
    # Vertikaler Kocher (Digester) mit Manometer + Dampfleitung
    for s in range(4): g.cyl('cyc' if s % 2 == 0 else 'steel', 1.2, 3.6, .22 + s * 1.8, 1.0, 1.81, 28)
    g.cyl('cyc', 1.2, 3.6, .22 + 7.2, 1.0, 1.0, 28, r2=.2); g.cyl('steel_dark', 1.2, 3.6, 8.45, .2, .5, 10)
    g.cyl('cyc', 1.2, 3.6, .02, 1.0, .35, 28, r2=.5)
    g.pipe('steel', (1.2, 4.6, 7.5), (1.2, 5.6, 7.5), .18); g.pipe('steel', (1.2, 5.6, 7.5), (1.2, 5.6, 6.0), .18)
    g.ladder(2.3, 3.6, .3, 8)
    # Refiner: Gehäuse + Hauptmotor (blau) + Pony-Motor
    g.cyl('cyc', -2.3, -.2, .5, .95, 1.4, 28, axis='y'); g.cyl('steel_dark', -2.3, -.2, .5, 1.0, .12, 28, axis='y')
    g.cyl('blue_m', -2.3, -1.6, .5, .9, 2.6, 28, axis='y'); g.cyl('steel', -2.3, -4.2, .65, .78, .3, 24, axis='y')
    g.box('blue_m', -2.3, -2.9, 0, 2.4, 3.2, .5, bev=.05); g.box('steel_dark', -3.6, -.4, 0, .5, .9, 1.3, bev=.04)
    g.cyl('steel', -2.3, .9, .5, .4, 1.0, 14, axis='y')
    g.pipe('steel', (1.2, 3.6, 1.0), (-.8, 1.2, 1.0), .22); g.pipe('steel', (-.8, 1.2, 1.0), (-2.3, 1.2, 1.0), .22)
    g.pipe('orange', (-2.3, 1.6, 1.0), (-2.3, 1.6, 8.6), .26)                # Blowline nach oben
    # Rohrstromtrockner (Steigrohre, Umlenkung, Zyklone)
    for x in (2.7, 3.6):
        g.cyl('steel', x, -1.0, .22, .38, 9.0, 18); g.cyl('steel', x, 1.5, .22, .38, 9.0, 18)
    g.pipe('steel', (2.7, -1.0, 9.2), (3.6, -1.0, 9.2), .38); g.pipe('steel', (2.7, 1.5, 9.2), (3.6, 1.5, 9.2), .38)
    g.pipe('steel', (3.6, -1.0, 9.2), (3.6, 1.5, 9.2), .38)
    g.pipe('orange', (-2.3, 1.6, 8.6), (2.7, 1.5, 8.6), .26); g.pipe('orange', (2.7, 1.5, 8.6), (2.7, 1.5, 9.2), .26)
    for x in (2.7, 3.6): g.pipe('steel', (x, -1.0, 9.2), (x, -1.0, 9.0), .4)
    g.box('orange', 3.2, -3.0, .22, 2.2, 1.8, 2.6, bev=.06); g.text('white', 'WÄRMETAUSCHER', 3.2, -3.92, 1.5, .2, depth=.02)
    g.pipe('steel', (3.2, -2.1, 2.2), (3.2, -1.0, 2.2), .3)
    for x in (2.7, 3.6): g.pipe('steel', (x, -1.0, 2.2), (x, -1.0, .6), .3)
    cyclone(g, 3.3, 5.6, 1.6, .85, 3.2); cyclone(g, 3.3, 8.2, 1.6, .85, 3.2)
    g.pipe('steel', (3.6, 1.5, 7.6), (3.6, 5.6, 6.4), .3); g.pipe('steel', (3.6, 5.6, 6.4), (3.3, 5.6, 5.6), .3)
    g.pipe('steel', (3.3, 5.6, 6.0), (3.3, 8.2, 6.0), .22)
    g.ladder(4.3, -1.0, .3, 9)
    g.box('acc_teal', -1.5, -4.7, .22, 7.2, .2, .9, bev=.03); g.text('white', 'REFINER & TROCKNER', -1.5, -4.82, .55, .46, depth=.04)
    g.finish('s_refiner'); return 's_refiner'

def form():
    g = lib.reset(); H = 5.2
    g.hall('wall_sand', 'plinth', 'acc_orange', W=7, D=5.0, H=H)
    g.shed('roof_brown', -3.6, -2.7, H + .2, 7.2, 5.4, .9)
    g.box('acc_orange', 0, -2.65, H - .8, 6.9, .14, .8, bev=.03); g.text('white', 'LEIM, FORMSTATION & PRESSE', 0, -2.77, H - .5, .36, depth=.04)
    g.window('F', -2.4, 2.4, 1.3, 1.3, D=5.0); g.window('F', 0, 2.4, 1.3, 1.3, D=5.0); g.door(2.5, 1.9, 2.5, y=-2.5)
    for y in (-1.2, 1.2): g.window('R', y, 2.4, W=7, D=5.0); g.window('L', y, 2.4, W=7, D=5.0)
    # Faserbunker + Beleimung (EVOjet) hinter der Halle
    g.cyl('cyc', -2.8, 4.8, .22, 1.3, 6.0, 28); g.cyl('acc_blue', -2.8, 4.8, 3.0, 1.32, .4, 28); g.cyl('cyc', -2.8, 4.8, 6.22, 1.3, 1.0, 28, r2=.15)
    g.cyl('steel_dark', -2.8, 4.8, 7.2, .15, .5, 10); g.ladder(-2.8, 3.45, .3, 6.2)
    g.box('orange', 0.6, 4.2, .22, 2.0, 2.2, 3.4, bev=.06); g.text('white', 'EVOjet', .6, 3.1, 2.8, .3, depth=.03)
    for k in range(3): g.cyl('steel', 0.1 + k * .5, 3.0, 1.0, .09, .8, 8, axis='y'); g.cyl('yellow', 0.1 + k * .5, 2.7, 1.0, .05, .4, 8, axis='y')
    g.pipe('steel', (-1.5, 4.8, 3.5), (-.4, 4.8, 3.5), .3)
    cyclone(g, 3.2, 4.6, 1.4, .85, 3.2); g.pipe('steel', (3.2, 4.6, 5.2), (3.2, 7.4, 5.2), .22)
    # Presse: rot, Säulen, Zylinder, Dampfleitung auf dem Dach
    g.box('red_white', -1.6, 0, H + .3, .5, 3.4, 1.6, bev=.04); g.box('red_white', 1.4, 0, H + .3, .5, 3.4, 1.6, bev=.04)
    g.box('acc_red', -.1, 0, H + 1.7, 3.6, 3.6, .6, bev=.05)
    for x in (-1.0, -.1, .8): g.cyl('steel', x, 0, H + 1.2, .25, .5, 14)
    g.pipe('steel', (-3.4, 4.4, H + 3), (1.0, 0, H + 3), .22)
    g.box('steel', 3.4, -.5, H + .3, 1.4, 1.2, 1.0, bev=.06); g.cyl('steel_dark', 3.4, -.5, H + 1.3, .25, 1.4, 10)
    g.finish('s_form'); shift(-1.0); return 's_form'

def ship():
    g = lib.reset(); H = 4.8
    g.hall('wall_white', 'plinth', 'acc_red', W=9, D=6, H=H)
    g.prism('roof_light', 0, 0, H + .2, 9, 6, 1.3, over=.3)
    g.box('acc_red', 0, -3.1, H - .85, 9, .14, .8, bev=.03); g.text('white', 'SÄGEN · PROFIL · VERPACKUNG · LAGER', 0, -3.2, H - .55, .34, depth=.04)
    for x in (-3.0, -1.0, 1.0, 3.0): g.door(x, 1.7, 2.6, y=-3.0, W=9)
    for y in (-1.6, 1.6): g.window('R', y, 2.4, 1.2, 1.2, W=9); g.window('L', y, 2.4, 1.2, 1.2, W=9)
    g.box('wall_blue', 0, 5.4, .22, 7.4, 3.6, 7.0, bev=.05)                     # Hochregallager
    for k in range(1, 7): g.box('steel', 0, 3.58, .22 + k * 1.0, 7.4, .03, .05, bev=0)
    g.box('acc_blue', 0, 3.55, 6.3, 7.4, .08, .5, bev=0); g.text('white', 'FERTIGWARENLAGER', 0, 3.5, 6.55, .3, depth=.03)
    g.box('white', -4.2, 1.5, H + .2, 1.2, 1.2, .8, bev=.05)
    cyclone(g, -3.2, 0, H + .6, .8, 3.0)
    g.pipe('steel', (-3.2, 0, H + 3.6), (-3.2, 5.4, H + 3.6), .25); g.pipe('steel', (-3.2, 5.4, H + 3.6), (-3.2, 5.4, 7.6), .25)
    conveyor(g, (4.5, 1.0, .9), (5.4, 1.0, .9), .9)
    g.finish('s_ship'); return 's_ship'

def filteranlage():
    g = lib.reset()
    g.box('concrete', 0, 0, 0, 9.4, 7.0, .22, bev=.03)
    for k in range(4):
        x = -3.4 + k * 2.25
        g.box('steel', x, 0, 2.2, 1.9, 3.2, 3.6, bev=.06); g.cyl('cyc', x, 0, .8, .9, 1.5, 4, r2=.2, smooth=False)
        g.box('steel_dark', x, 0, 5.8, 1.9, 3.2, .3, bev=.03)
        for j in range(6): g.box('steel', x, -1.62, 2.4 + j * .55, 1.8, .03, .06, bev=0)
        g.box('acc_orange', x, -1.65, 4.9, 1.0, .08, .4, bev=0); g.text('white', 'F%d' % (k + 1), x, -1.7, 5.05, .26, depth=.02)
        g.box('steel_dark', x, 0, .22, .6, .6, .6, bev=.04)
    g.pipe('steel', (-3.4, 1.0, 6.6), (3.4, 1.0, 6.6), .55)
    for k in range(4): g.pipe('steel', (-3.4 + k * 2.25, 1.0, 5.8), (-3.4 + k * 2.25, 1.0, 6.6), .35)
    g.box('blue_m', 4.2, 2.6, .22, 1.4, 1.8, 1.6, bev=.06); g.cyl('steel', 4.2, 2.6, 1.8, .6, .4, 20)
    g.cyl('steel', 4.2, 3.9, 1.7, .5, 6.6, 16); 
    g.box('acc_orange', 0, -3.55, 1.0, 8.8, .15, .8, bev=.03); g.text('white', 'GEWEBEFILTER 1-4', 0, -3.65, 1.3, .4, depth=.04)
    g.finish('s_filter'); return 's_filter'

BUILD = {'brennstoff': brennstoff, 'annahme': annahme, 'silos': silos, 'refiner': refiner, 'form': form, 'ship': ship, 'filter': filteranlage}
if __name__ == '__main__':
    for n in (sys.argv[1:] or list(BUILD)):
        nm = BUILD[n](); lib.export(os.path.join(OUT, nm + '.glb'))
        lib.render(os.path.join(PREV, nm + '_%d.png'), [(-32, 26), (40, 20)], dist=26, target=(0, 2, 3.5), size=(900, 600), samples=16); print(nm, 'ok')
