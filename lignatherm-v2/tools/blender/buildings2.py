"""Zusatzmodelle Lignatherm Werk 2: bhkw, labor, tree_a, tree_b, bush, lamp, pallet_boards, log_pile_small, wheel_loader.
Aufruf: PREVIEW_DIR=<ordner> /tmp/bv/bin/python tools/blender/buildings2.py [name ...]"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__))
import bpy, bmesh
from mathutils import Matrix, Vector
import lib
from lib import *
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'models')
PREV = os.environ.get('PREVIEW_DIR', '/tmp')
P2 = math.pi / 2
D = 6

# ---------- Hilfen ----------
def ico(g, m, cx, cy, cz, r, sx=1, sy=1, sz=1, seed=0, jit=.12, sub=2):
    rnd = random.Random(seed); b = g._b(m)
    res = bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((r * sx, r * sy, r * sz, 1)))
    for v in res['verts']:
        k = 1 + rnd.uniform(-jit, jit); v.co = Vector((cx, cy, cz)) + (v.co - Vector((cx, cy, cz))) * k

def wnd(g, face, p, zc, w=1.1, h=1.1, cx=0, W=7, D=6):
    """Fenster mit Rahmen/Sprosse/Sims wie lib.window, aber für versetzte Gebäude (Mitte x=cx)."""
    def put(m, along, up, sw, sh, off, th):
        if face in 'FB': g.box(m, along, (-D / 2 - off) if face == 'F' else (D / 2 + off), up - sh / 2, sw, th, sh, bev=0.01)
        else: g.box(m, cx + ((-W / 2 - off) if face == 'L' else (W / 2 + off)), along, up - sh / 2, th, sw, sh, bev=0.01)
    put('dark', p, zc + h / 2 + .06, w + .16, h + .16, .03, .06); put('glass', p, zc + h / 2, w, h, .05, .04)
    put('dark', p, zc + h / 2, w, .05, .07, .03); put('dark', p, zc + h / 2, .05, h, .07, .03); put('white', p, zc - h / 2 - .02, w + .3, .07, .09, .16)

def shell_open(g, cx, W, D, H, wall, acc):
    g.box('concrete', cx, 0, 0, W + 1.4, D + 1.4, .22, bev=.03)

def stack_pipe(g, x, y, z0, z1, r):
    n = 4
    for k in range(n):
        a = z0 + (z1 - z0) * k / n; b = z0 + (z1 - z0) * (k + 1) / n
        g.cyl('wall_white', x, y, a, r * (1 - .18 * k / n), b - a + .005, 20, r2=r * (1 - .18 * (k + 1) / n))
    g.cyl('steel_dark', x, y, z1, r * .84, .18, 20); g.cyl('acc_red', x, y, z1 - 1.0, r * .84, .45, 20); g.cyl('acc_red', x, y, z0 + 2.4, r * .93, .45, 20); g.cyl('acc_red', x, y, z0 + 5.2, r * .89, .45, 20)

# ---------- BHKW ----------
def bhkw():
    g = lib.reset(); cx, W, H = .9, 5.4, 5.4; xl, xr = cx - W / 2, cx + W / 2          # Halle x -1.8 .. 3.6
    g.box('concrete', 0, 0, 0, 11.6, D + 1.0, .22, bev=.03)
    # Kesselhaus (vorn offene Bucht -> Kessel sichtbar)
    g.box('wall_white', cx, D / 2 - .125, .22, W, .25, H - .22, bev=.02)
    for sx in (-1, 1): g.box('wall_white', cx + sx * (W / 2 - .125), 0, .22, .25, D, H - .22, bev=.02)
    g.box('wall_white', cx - W / 2 + .55, -D / 2 + .125, .22, 1.1, .25, H - .22, bev=.02); g.box('wall_white', cx + W / 2 - .55, -D / 2 + .125, .22, 1.1, .25, H - .22, bev=.02)
    g.box('wall_white', cx, -D / 2 + .125, 4.0, W, .25, H - 4.0, bev=.02)
    for sx in (-1, 1): g.box('plinth', cx + sx * (W / 2 - .55), -D / 2 - .01, .22, 1.2, .3, .55, bev=.02); g.box('acc_green', cx + sx * (W / 2 - .55), -D / 2 - .01, .85, 1.2, .3, .2, bev=.01)
    for sx in (-1, 1): g.box('white', cx + sx * W / 2, -D / 2, .22, .26, .26, H - .22, bev=.02); g.box('white', cx + sx * W / 2, D / 2, .22, .26, .26, H - .22, bev=.02)
    for k in range(5): g.box('white', xl + .1 + k * (W - .2) / 4.0, D / 2 + .015, 1.2, .1, .03, H - 1.4, bev=0) if False else None
    # Rippen auf Seitenwänden
    for k in range(1, 11):
        y = -D / 2 + k * D / 11; g.box('steel', xr + .015, y, 1.3, .03, .035, H - 1.5, bev=0); g.box('steel', xl - .015, y, 1.3, .03, .035, H - 1.5, bev=0)
    g.box('roof_gray', cx, 0, H, W + .5, D + .5, .25, bev=.04); g.box('white', cx, 0, H + .25, W + .5, D + .5, .08, bev=.01) if False else None
    g.box('white', cx, -D / 2 - .15, H - .05, W + .5, .12, .35, bev=.02)                                         # Attika vorn
    # Sims um die Öffnung
    ox0, ox1 = xl + 1.1, xr - 1.1
    g.box('steel_dark', (ox0 + ox1) / 2, -D / 2 - .03, 3.92, ox1 - ox0 + .2, .18, .14, bev=.02)
    for x in (ox0, ox1): g.box('steel_dark', x, -D / 2 - .03, .22, .12, .18, 3.8, bev=.02)
    # halb geöffnetes Rolltor oben
    for k in range(5): g.box('steel', (ox0 + ox1) / 2, -D / 2 + .22, 3.15 + k * .16, ox1 - ox0, .08, .13, bev=.01)
    g.box('steel_dark', (ox0 + ox1) / 2, -D / 2 + .22, 3.95, ox1 - ox0, .22, .1, bev=.01)
    # Innenleben: Kessel
    kx = cx
    g.cyl('acc_red', kx, -2.2, .55, 1.0, 3.9, 24, axis='y')
    for k in range(6): g.cyl('steel', kx, -2.1 + k * .72, .55, 1.04, .1, 24, axis='y')
    g.cyl('steel_dark', kx, -2.28, .65, .82, .1, 20, axis='y'); g.cyl('steel', kx, -2.34, 1.0, .24, .07, 14, axis='y'); g.cyl('steel', kx, -2.34, 1.47, .12, .07, 12, axis='y')     # Kesseltür + Schauglas
    g.box('steel_dark', kx + .45, -2.4, 1.15, .22, .08, .5, bev=.02); g.cyl('lamp', kx + .45, -2.45, 1.45, .06, .03, 10, axis='y')
    g.box('steel', kx, -.2, 2.55, 1.3, 1.6, .5, bev=.05)                                                             # Rauchgas-Sammler
    g.pipe('steel', (kx, 1.2, 2.8), (kx + 1.35, 1.9, 2.8), .17); g.pipe('steel', (kx + 1.35, 1.9, 2.8), (kx + 1.35, 1.9, H + .6), .17)
    g.box('steel_dark', xl + .55, -1.2, .22, .8, .6, 1.8, bev=.03); g.box('lamp', xl + .55, -1.51, 1.6, .12, .03, .12, bev=0)   # Schaltschrank
    g.box('steel', xr - .7, 0, .22, .9, 1.4, 1.2, bev=.05); g.cyl('steel_dark', xr - .7, 0, 1.42, .3, .5, 12)           # Aschebox / Entascher
    g.slab('steel_dark', (xl + .3, -1.5, 3.6), (kx - .9, -1.6, 2.5), .45, .06)                                       # Zufuhr-Schnecke
    # Flachdach: Parapet, Filter, Lüfter
    for sy in (-1, 1): g.box('white', cx, sy * (D / 2 + .13), H + .25, W + .5, .12, .35, bev=.02) if sy > 0 else None
    for sx in (-1, 1): g.box('white', cx + sx * (W / 2 + .13), 0, H + .25, .12, D + .5, .35, bev=.02)
    g.box('steel', cx - 1.2, 1.7, H + .25, 1.6, 1.5, 1.1, bev=.06); g.cyl('steel_dark', cx - 1.2, 1.7, H + 1.35, .5, .3, 14)
    for k in range(5): g.box('steel_dark', cx - 1.2, 1.7 - .6 + k * .3, H + .25, 1.64, .05, 1.14, bev=0) if False else None
    g.box('steel', cx - 1.0, -.6, H + .25, 1.2, .9, .6, bev=.05); g.cyl('steel_dark', cx - 1.0, -.6, H + .85, .3, .25, 14)
    stack_pipe(g, cx + 1.35, 1.9, H + .25, 11.4, .55)                                                                   # Schornstein, Spitze z=11.6
    # Hackschnitzel-Bunker (links)
    bx0, bx1 = -5.6, -2.2
    g.box('concrete', (bx0 + bx1) / 2, 0, .22, bx1 - bx0, 5.0, .06, bev=0)
    g.box('concrete', bx0 + .15, 0, .22, .3, 5.0, 2.5, bev=.02)
    for sy in (-1, 1): g.box('concrete', (bx0 + bx1) / 2, sy * 2.35, .22, bx1 - bx0, .3, 2.5 if sy > 0 else 1.1, bev=.02)
    for sy in (-1, 1):
        for x in (bx0 + .15, bx1 - .1): g.box('steel_dark', x, sy * 2.35, .22, .26, .34, 2.9 if sy > 0 else 1.5, bev=.02)
    g.cyl('chips', -3.9, .3, .28, 1.5, 1.9, 24, r2=.12); g.cyl('chips', -3.0, -1.1, .28, .75, .8, 18, r2=.1); g.cyl('chips', -4.6, 1.4, .28, .65, .8, 18, r2=.1)
    g.box('acc_green', (bx0 + bx1) / 2, -2.52, .62, 3.0, .06, .48, bev=.01); g.text('white', 'HACKSCHNITZEL', (bx0 + bx1) / 2, -2.58, .86, .21, depth=.03)
    # Schrägband
    p0, p1 = Vector((-4.9, 0, 1.0)), Vector((-1.85, 0, 4.15)); d = (p1 - p0).normalized()
    g.slab('steel_dark', tuple(p0), tuple(p1), 1.0, .22); g.slab('black', tuple(p0 + Vector((0, 0, .13))), tuple(p1 + Vector((0, 0, .13))), .86, .05)
    for sy in (-.5, .5): g.slab('yellow', tuple(p0 + Vector((0, sy, .25))), tuple(p1 + Vector((0, sy, .25))), .05, .3)
    for k in range(1, 17): q = p0 + (p1 - p0) * (k / 17); g.slab('steel_dark', tuple(q + Vector((0, 0, .2))), tuple(q + Vector((0, 0, .2)) + d * .05), .86, .14)
    for k in range(5):
        t = k / 4; q = p0 + (p1 - p0) * (.12 + .78 * t)
        for sy in (-.4, .4): g.box('steel_dark', q.x, sy, .22, .12, .12, q.z - .22 - .11, bev=0)
        g.box('steel_dark', q.x, 0, q.z - .22, .14, 1.0, .1, bev=0)
    g.box('steel', -1.95, 0, 3.55, .5, 1.3, 1.0, bev=.05)                                                              # Übergabehaus an der Wand
    g.cyl('steel_dark', -4.95, 0, .8, .4, .25, 10, axis='y') if False else None
    # Pufferspeicher rechts
    tx = 4.8
    for ty, th in ((-2.1, 6.0), (0, 6.0), (2.1, 4.9)):
        g.cyl('steel_dark', tx, ty, .22, .7, .25, 20)
        for a in range(4): g.box('steel_dark', tx + math.cos(a * P2 + .78) * .55, ty + math.sin(a * P2 + .78) * .55, .22, .13, .13, .5, bev=0)
        g.cyl('acc_red', tx, ty, .6, .74, th - .9, 28)
        for z in (1.4, th * .55, th - .9): g.cyl('steel', tx, ty, z, .765, .07, 28)
        g.cyl('red_white', tx, ty, .6 + th - .9, .74, .3, 28, r2=.2); g.cyl('steel', tx, ty, .6 + th - .6, .2, .22, 16)
        g.cyl('lamp', tx - .6, ty - .45, 1.0 + th * .4, .06, .03, 10, axis='y') if False else None
        g.box('steel', tx, ty - .76, 1.3, .22, .06, .5, bev=.01); g.box('white', tx, ty - .8, 1.45, .12, .02, .16, bev=0)    # Thermometer / Typenschild
    g.ladder(tx + .78, -.9, .3, 6.0)
    for z in (1.0, 3.3):
        g.pipe('steel_dark', (xr + .22, -2.1, z), (xr + .22, 2.1, z), .09, 10)
        for ty in (-2.1, 0, 2.1): g.pipe('steel_dark', (xr + .22, ty, z), (tx, ty, z), .075, 8)
    g.pipe('steel_dark', (xr, -2.1, 1.0), (xr + .22, -2.1, 1.0), .09, 8); g.pipe('steel_dark', (xr, 2.1, 3.3), (xr + .22, 2.1, 3.3), .09, 8)
    # Schild
    g.box('acc_green', cx, -D / 2 - .09, 4.2, 5.0, .14, .85, bev=.03); g.text('white', 'BIOMASSE-KRAFTWERK', cx, -D / 2 - .19, 4.62, .36, depth=.04)
    g.finish('bhkw'); return 'bhkw'

# ---------- LABOR ----------
def labor():
    g = lib.reset(); W, H = 7, 7.4
    g.hall('wall_white', 'plinth', 'acc_blue', W=W, H=H, ribs=False)
    for sy in (-1, 1):                                                                # Geschossband
        g.box('acc_blue', 0, sy * (D / 2 + .035), 3.55, W + .1, .1, .32, bev=.01)
    for sx in (-1, 1): g.box('acc_blue', sx * (W / 2 + .035), 0, 3.55, .1, D + .1, .32, bev=.01)
    # Fassade vorn
    def pane(x, z0, w, h, n):
        g.box('dark', x, -D / 2 - .06, z0 - .06, w + .16, .1, h + .12, bev=.01); g.box('glass', x, -D / 2 - .1, z0, w, .05, h, bev=0)
        for k in range(1, n): g.box('steel_dark', x - w / 2 + k * w / n, -D / 2 - .14, z0, .06, .08, h, bev=0)
        g.box('steel_dark', x, -D / 2 - .14, z0 + h * .5, w, .08, .05, bev=0)
    pane(1.55, 4.2, 3.9, 2.7, 4); pane(1.55, 1.35, 3.6, 1.9, 4)
    g.box('white', 0, -D / 2 - .08, 4.0, .02, .0, .0, bev=0) if False else None
    g.box('acc_blue', -1.7, -D / 2 - .09, 4.9, 2.4, .14, .85, bev=.03); g.text('white', 'LABOR', -1.7, -D / 2 - .19, 5.32, .55, depth=.04)
    # Eingang mit Vordach
    g.box('dark', -2.2, -D / 2 - .05, .22, 1.8, .1, 2.5, bev=.01); g.box('glass', -2.55, -D / 2 - .1, .3, .7, .05, 2.2, bev=0); g.box('glass', -1.85, -D / 2 - .1, .3, .7, .05, 2.2, bev=0)
    g.box('steel', -2.2, -D / 2 - .14, .3, .05, .07, 2.2, bev=0); g.box('steel', -2.55, -D / 2 - .15, 1.1, .03, .06, .5, bev=0) ; g.box('steel', -1.85, -D / 2 - .15, 1.1, .03, .06, .5, bev=0)
    g.box('acc_blue', -2.2, -D / 2 - .7, 2.95, 2.6, 1.4, .14, bev=.03)
    for sx in (-3.35, -1.05): g.box('steel_dark', sx, -D / 2 - 1.3, .22, .08, .08, 2.75, bev=0)
    g.box('lamp', -2.2, -D / 2 - .7, 2.88, .5, .3, .05, bev=.01)
    for k in range(4): g.box('concrete', -2.2, -D / 2 - .5 - k * .3, .22 - k * .0, 2.0, .3, .02 + (3 - k) * 0, bev=0) if False else None
    g.box('concrete', -2.2, -D / 2 - .95, 0, 2.4, 1.0, .26, bev=.02)                 # Podest
    # Seitenfassaden: Fensterbänder, 2 Reihen
    for y in (-1.8, 0, 1.8):
        for zc, hh in ((2.1, 1.25), (5.5, 1.5)): g.window('R', y, zc, 1.2, hh); g.window('L', y, zc, 1.2, hh)
    for x in (-2.4, 0, 2.4): g.window('B', x, 2.1, 1.2, 1.2); g.window('B', x, 5.5, 1.2, 1.5)
    # Dachterrasse
    T = H + .25
    g.box('wood', 0, -.4, T - .02, 6.3, 4.6, .06, bev=.01)
    for k in range(15): g.box('dark', -3.05 + k * .435, -.4, T + .04, .02, 4.6, .01, bev=0) if False else None
    for sx in (-1, 1): g.box('white', sx * (W / 2 + .1), 0, H + .2, .12, D + .2, .15, bev=.02)
    g.box('white', 0, D / 2 + .1, H + .2, W + .3, .12, .15, bev=.02); g.box('white', 0, -D / 2 - .1, H + .2, W + .3, .12, .15, bev=.02)
    # Glasgeländer
    def glas_rail(x0, y0, x1, y1):
        n = max(2, int(math.hypot(x1 - x0, y1 - y0) / 1.6))
        for k in range(n + 1): t = k / n; g.box('steel', x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, T - .02, .05, .05, 1.05, bev=0)
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2; ln = math.hypot(x1 - x0, y1 - y0); ang = math.atan2(y1 - y0, x1 - x0)
        g.box('glass', mx, my, T + .22, ln, .03, .55, bev=0, rz=ang); g.pipe('steel', (x0, y0, T + 1.03), (x1, y1, T + 1.03), .03, 8)
    glas_rail(-W / 2 - .1, -D / 2 - .1, W / 2 + .1, -D / 2 - .1); glas_rail(-W / 2 - .1, -D / 2 - .1, -W / 2 - .1, D / 2 + .1); glas_rail(W / 2 + .1, -D / 2 - .1, W / 2 + .1, D / 2 + .1); glas_rail(-W / 2 - .1, D / 2 + .1, W / 2 + .1, D / 2 + .1)
    # Möbel
    g.box('wood', -1.8, -1.6, T + .38, 1.6, .9, .06, bev=.01)
    for sx in (-2.5, -1.1):
        for sy in (-1.95, -1.25): g.box('steel_dark', sx, sy, T + .04, .06, .06, .38, bev=0)
    for sx in (-1.2, -2.4): g.box('wood', sx, -2.4, T + .34, .8, .35, .05, bev=.01); g.box('steel_dark', sx - .3, -2.4, T + .04, .05, .05, .3, bev=0); g.box('steel_dark', sx + .3, -2.4, T + .04, .05, .05, .3, bev=0)
    g.cyl('steel_dark', -1.8, -1.6, T + .04, .025, 2.1, 8); g.cyl('acc_orange', -1.8, -1.6, T + 2.0, 1.2, .35, 20, r2=.05); g.cyl('steel', -1.8, -1.6, T + 2.35, .03, .1, 6)
    for sx in (1.2, 2.2): g.box('concrete', sx, -2.5, T, .8, .5, .5, bev=.04); ico(g, 'leaf_a', sx, -2.5, T + .75, .42, sy=.8, seed=int(sx * 10), jit=.15)
    g.box('concrete', 2.6, -.8, T, .5, .5, .4, bev=.04); ico(g, 'leaf_b', 2.6, -.8, T + .65, .32, seed=3)
    # Treppenhaus + Technik
    g.box('wall_white', 2.2, 1.8, T - .02, 2.0, 1.8, 2.45, bev=.03); g.box('roof_gray', 2.2, 1.8, T + 2.43, 2.3, 2.1, .14, bev=.03); g.box('dark', 2.2, .88, T - .02, .9, .06, 2.0, bev=.01)
    g.box('acc_blue', 2.2, .86, T + 2.1, 1.8, .06, .2, bev=.01)
    for x in (-2.6, -1.4, -.2): g.box('steel', x, 2.3, T - .02, 1.0, .9, .65, bev=.05); g.cyl('steel_dark', x, 2.3, T + .63, .33, .06, 16)
    # Satellitenschüssel + Antennen auf dem Treppenhaus
    sx_, sy_, sz_ = 2.8, 1.5, T + 2.55
    g.cyl('steel_dark', sx_, sy_ + .1, sz_, .08, .5, 10); g.cyl('white', sx_, sy_ - .2, sz_ + .15, .6, .26, 28, axis='y', r2=.1)
    g.pipe('steel', (sx_, sy_ + .05, sz_ + .75), (sx_, sy_ - .55, sz_ + .85), .025, 6); g.cyl('dark', sx_, sy_ - .6, sz_ + .8, .05, .1, 8, axis='y')
    mx, my = 1.6, 2.3
    g.pipe('steel', (mx, my, sz_), (mx, my, sz_ + 1.4), .04, 8)
    for zz, l in ((.6, 1.1), (.95, .9), (1.3, .7)): g.box('steel', mx, my, sz_ + zz, l, .03, .03, bev=0)
    g.cyl('acc_red', mx, my, sz_ + 1.4, .05, .08, 8); g.pipe('steel', (3.0, 2.5, sz_), (3.0, 2.5, sz_ + 1.2), .025, 6); g.cyl('steel', 3.0, 2.5, sz_ + 1.2, .1, .04, 8)
    g.finish('labor'); return 'labor'

# ---------- Pflanzen ----------
def tree_a():
    g = lib.reset(); rnd = random.Random(4)
    g.cyl('bark', 0, 0, 0, .22, 1.7, 8, r2=.13, smooth=False); g.cyl('bark', 0, 0, 0, .34, .35, 8, r2=.22, smooth=False)
    for a, h, dx, dy in ((0.4, 1.3, .35, .1), (2.8, 1.5, -.35, .1), (4.6, 1.4, .05, -.4)):
        g.pipe('bark', (0, 0, h), (dx * 1.4, dy * 1.4, h + .75), .07, 6)
    blobs = [(0, 0, 3.0, 1.55, .9, 'leaf_a'), (-.9, .3, 2.5, 1.0, .85, 'leaf_b'), (.9, -.2, 2.55, 1.05, .85, 'leaf_b'), (.2, -.9, 2.3, .95, .85, 'leaf_a'), (-.3, .85, 2.35, .95, .85, 'leaf_b'), (.15, .1, 3.75, .95, .85, 'leaf_c'), (.7, .6, 3.15, .8, .85, 'leaf_c'), (-.7, -.5, 3.2, .85, .85, 'leaf_c')]
    for i, (x, y, z, r, sz, m) in enumerate(blobs): ico(g, m, x, y, z, r, sz=sz, seed=i + 1, jit=.13)
    g.finish('tree_a'); return 'tree_a'

def tree_b():
    g = lib.reset()
    g.cyl('bark', 0, 0, 0, .17, 1.2, 8, r2=.12, smooth=False)
    layers = [(1.25, 1.1, .85), (1.0, 1.0, 1.1), (.8, .95, 1.1), (.6, .9, 1.1), (.4, .9, 1.0)]
    z = .9
    for i, (r, h, _) in enumerate(layers):
        g.cyl('pine' if i % 2 == 0 else 'pine_b', 0, 0, z, r, h + .35, 9, r2=.04 if i == len(layers) - 1 else r * .35, smooth=False); z += h * .78
    g.finish('tree_b'); return 'tree_b'

def bush():
    g = lib.reset()
    for i, (x, y, z, r, m) in enumerate(((0, 0, .45, .6, 'leaf_b'), (.55, .1, .38, .45, 'leaf_a'), (-.5, -.1, .36, .46, 'leaf_a'), (.1, -.5, .34, .4, 'leaf_b'), (0.05, .3, .75, .38, 'leaf_c'), (-.25, .45, .35, .35, 'leaf_b'))):
        ico(g, m, x, y, z + .05, r, sz=.85, seed=i + 7, jit=.14)
    for x, y, z in ((.3, -.4, .62), (-.35, -.35, .55), (.6, .35, .7), (-.1, .1, 1.03)): ico(g, 'flower', x, y, z, .06, seed=int(x * 9), jit=0, sub=1)
    g.finish('bush'); return 'bush'

# ---------- Props ----------
def lamp():
    g = lib.reset()
    g.box('steel_dark', 0, 0, 0, .5, .5, .1, bev=.02); g.cyl('steel_dark', 0, 0, .1, .16, .7, 12, r2=.11); g.cyl('steel_dark', 0, 0, .8, .075, 4.5, 10, r2=.055)
    g.box('steel', 0, -.1, .5, .16, .04, .5, bev=.01)
    g.cyl('steel', 0, 0, .78, .12, .08, 12); g.cyl('steel', 0, 0, 4.0, .09, .06, 10)
    g.pipe('steel_dark', (0, 0, 5.2), (0, -.35, 5.55), .05, 8); g.pipe('steel_dark', (0, -.35, 5.55), (0, -1.0, 5.6), .045, 8); g.cyl('steel', 0, 0, 5.28, .09, .06, 10)
    g.box('dark', 0, -1.15, 5.55, .42, .85, .09, bev=.03); g.box('lamp', 0, -1.15, 5.5, .32, .72, .05, bev=.01); g.box('dark', 0, -1.15, 5.64, .3, .7, .05, bev=.02)
    g.finish('lamp'); return 'lamp'

def pallet_boards():
    g = lib.reset(); L, B = 1.2, .8
    for y in (-.35, 0, .35):
        g.box('wood', 0, y, 0, L, .1, .022, bev=.004); g.box('wood', 0, y, .1, L, .1, .022, bev=.004)
        for x in (-.55, 0, .55): g.box('wood', x, y, .022, .1, .1, .078, bev=.004)
    for k in range(7): g.box('wood', -.55 + k * .1833, 0, .122, .1, B, .022, bev=.004)
    z = .144; n = 15
    for k in range(n): g.box('board' if k % 2 == 0 else 'logend', 0, 0, z + k * .07, L - .04, B - .04, .066, bev=.006)
    top = z + n * .07
    for zb in (.13, .45, .77, .95):
        pass
    for zb in (.12, .5, .88):
        g.box('wrap', 0, 0, z + zb, L + .01, B + .01, .22 if zb != .5 else .3, bev=.01)
    g.box('wrap', 0, 0, top - .02, L + .01, B + .01, .04, bev=.01)
    g.box('acc_green', 0, -B / 2 - .012, z + .56, .74, .01, .14, bev=0); g.text('white', 'LIGNATHERM', 0, -B / 2 - .025, z + .63, .09, depth=.008)
    for sx in (-1, 1):
        for sy in (-1, 1): g.box('acc_blue', sx * (L / 2 - .005), sy * (B / 2 - .005), z, .035, .035, n * .07, bev=0)
    g.finish('pallet_boards'); return 'pallet_boards'

def log_pile_small():
    g = lib.reset(); r = .21; Ly = 2.0; rows = (5, 4, 3, 2)
    for ri, n in enumerate(rows):
        for k in range(n):
            x = (k - (n - 1) / 2) * (r * 2.05); z = r + ri * r * 1.78
            g.cyl('bark', x, -Ly / 2, z - r, r, Ly, 12, axis='y'); g.cyl('logend', x, -Ly / 2 - .015, z - r, r * .93, .02, 12, axis='y'); g.cyl('logend', x, Ly / 2 - .005, z - r, r * .93, .02, 12, axis='y')
    for sx in (-1, 1):
        for sy in (-.7, .7): g.box('wood', sx * (r * 5.2), sy, 0, .09, .09, 1.3, bev=.005)
    g.box('steel_dark', 0, -.7, 0, r * 10.6, .05, .06, bev=0) if False else None
    g.finish('log_pile_small'); return 'log_pile_small'

# ---------- Radlader ----------
def wheel_loader():
    g = lib.reset(); fy, ry = -1.35, 1.5
    for yy in (fy, ry):
        for sx in (-1, 1):
            xs = .72 if sx > 0 else -1.27
            g.cyl('rubber', xs, yy, 0, .78, .55, 22, axis='x')
            g.cyl('steel', xs + (.5 if sx > 0 else -.02), yy, .78 - .36, .36, .07, 16, axis='x'); g.cyl('yellow', xs + (.42 if sx > 0 else .0), yy, .78 - .22, .22, .13, 12, axis='x')
        g.box('steel_dark', 0, yy, .62, 1.5, .24, .24, bev=.03)                                  # Achse
        for xs in (-.98, .98): g.box('yellow', xs, yy, 1.5, .8, 1.35, .07, bev=.03)               # Kotflügel
    # Rahmen
    g.box('yellow', 0, 1.55, .6, 1.5, 2.5, .9, bev=.08); g.box('yellow', 0, -.8, .65, 1.35, 2.2, .85, bev=.08)
    g.box('steel_dark', 0, 2.95, .5, 1.5, .62, .95, bev=.07)                                       # Gegengewicht
    for k in range(5): g.box('black', 0, 3.27, .78 + k * .1, 1.0, .03, .05, bev=0)
    g.box('yellow', 0, 2.45, 1.5, 1.3, 1.15, .72, bev=.08); g.box('steel_dark', 0, 2.45, 2.2, 1.34, 1.18, .05, bev=.01)   # Motorhaube
    for k in range(4): g.box('black', 0, 1.86, 1.62 + k * .13, .9, .03, .05, bev=0)
    g.pipe('steel_dark', (.5, 2.2, 2.2), (.5, 2.2, 3.1), .06, 8); g.cyl('steel_dark', .5, 2.2, 3.1, .09, .12, 8)   # Auspuff
    g.cyl('steel_dark', 0, .3, .6, .26, .95, 14); g.box('dark', 0, .3, 1.0, 1.2, .05, .4, bev=.01)        # Knickgelenk
    # Kabine
    cy_ = 1.1
    g.box('yellow', 0, cy_, 1.5, 1.5, 1.5, .1, bev=.03)
    for sx in (-.72, .72):
        for sy in (-.72, .72): g.box('black', sx, cy_ + sy, 1.6, .08, .08, 1.5, bev=.01)
    g.box('glass', 0, cy_ - .75, 1.7, 1.38, .04, 1.3, bev=0); g.box('glass', 0, cy_ + .75, 1.7, 1.38, .04, 1.3, bev=0)
    for sx in (-.74, .74): g.box('glass', sx, cy_, 1.7, .04, 1.38, 1.3, bev=0)
    g.box('white', 0, cy_, 3.0, 1.75, 1.75, .13, bev=.04); g.box('dark', 0, cy_, 2.95, 1.55, 1.55, .08, bev=.02)
    g.box('dark', 0, cy_ + .25, 1.62, .55, .55, .5, bev=.04); g.box('dark', 0, cy_ + .5, 2.0, .5, .1, .6, bev=.03)   # Sitz
    g.cyl('acc_orange', 0, cy_, 3.13, .12, .12, 10)
    for sx in (-.55, .55): g.box('lamp', sx, cy_ - .78, 3.0, .26, .06, .1, bev=.01)
    for sx in (-1, 1): g.box('dark', sx * .95, cy_ - .6, 2.2, .05, .1, .45, bev=.01)                  # Spiegel
    for k in range(3): g.box('steel_dark', 1.0, cy_ - .4 + 0, .5 + k * .3, .3, .5, .04, bev=0)         # Aufstieg
    # Hubarme + Turm
    ax = .93
    for sx in (-1, 1):
        g.box('yellow', sx * ax, .7, 1.3, .22, .5, .9, bev=.03)
        g.slab('yellow', (sx * ax, .65, 2.0), (sx * ax, -2.5, .8), .24, .27)
        g.cyl('steel_dark', sx * ax - .13, .65, 1.9, .1, .26, 10, axis='x'); g.cyl('steel_dark', sx * ax - .13, -2.5, .7, .12, .26, 10, axis='x')
        g.pipe('steel', (sx * .62, .35, 1.2), (sx * ax, -1.2, 1.45), .085, 10); g.pipe('steel_dark', (sx * ax, -.9, 1.43), (sx * ax, -1.9, 1.15), .05, 8)
    g.box('yellow', 0, -1.6, 1.55, 1.7, .2, .2, bev=.03)                                           # Quertraverse
    g.box('yellow', 0, 0, 1.45, .3, .3, .85, bev=.03)                                              # Kipphebel-Bock
    g.pipe('steel', (0, 0, 2.2), (0, -2.45, 1.3), .075, 10); g.pipe('steel_dark', (0, -1.2, 1.75), (0, -2.1, 1.43), .05, 8)
    # Schaufel (Rückwand bei y=-2.55, Schneide bei y=-3.7)
    g.box('yellow', 0, -2.58, .3, 2.5, .1, 1.05, bev=.02, rz=0)
    g.box('yellow', 0, -3.1, .22, 2.5, 1.2, .08, bev=.02, rx=.07)
    for sx in (-1.21, 1.21): g.box('yellow', sx, -3.1, .22, .09, 1.25, .8, bev=.02); g.box('steel_dark', sx, -3.62, .22, .1, .12, .45, bev=0) if False else None
    g.box('yellow', 0, -2.65, 1.2, 2.5, .3, .14, bev=.03)
    g.box('steel_dark', 0, -3.72, .2, 2.5, .09, .12, bev=0)
    for k in range(7): g.box('steel', -1.05 + k * .35, -3.78, .16, .17, .22, .14, bev=0)             # Zähne
    g.finish('wheel_loader'); return 'wheel_loader'

BUILD = {'bhkw': bhkw, 'labor': labor, 'tree_a': tree_a, 'tree_b': tree_b, 'bush': bush, 'lamp': lamp, 'pallet_boards': pallet_boards, 'log_pile_small': log_pile_small, 'wheel_loader': wheel_loader}
CAM = {'bhkw': (30, (0, 0, 5.2)), 'labor': (26, (0, 0, 4.9)), 'tree_a': (11, (0, 0, 2.2)), 'tree_b': (10, (0, 0, 2.3)), 'bush': (4.5, (0, 0, .5)), 'lamp': (13, (0, -.4, 2.9)), 'pallet_boards': (3.8, (0, 0, .6)), 'log_pile_small': (6, (0, 0, .7)), 'wheel_loader': (12, (0, -.5, 1.5))}

def stats():
    tris = 0; mn = Vector((1e9,) * 3); mx = Vector((-1e9,) * 3)
    for o in bpy.context.scene.objects:
        if o.type != 'MESH': continue
        tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
        for v in o.data.vertices:
            w = o.matrix_world @ v.co
            for i in range(3): mn[i] = min(mn[i], w[i]); mx[i] = max(mx[i], w[i])
    return tris, mn, mx

if __name__ == '__main__':
    for n in (sys.argv[1:] or list(BUILD)):
        BUILD[n](); t, mn, mx = stats()
        print('%s tris=%d bbox x[%.2f,%.2f] y[%.2f,%.2f] z[%.2f,%.2f] size %.2f x %.2f x %.2f' % (n, t, mn.x, mx.x, mn.y, mx.y, mn.z, mx.z, mx.x - mn.x, mx.y - mn.y, mx.z - mn.z))
        lib.export(os.path.join(OUT, n + '.glb')); d, tg = CAM[n]
        views = [tuple(map(float, v.split(','))) for v in os.environ.get('VIEWS', '-30,28;140,24').split(';')]
        lib.render(os.path.join(PREV, n + '_%d.png'), views, dist=float(os.environ.get('DIST', d)), target=tg, size=(900, 600), samples=int(os.environ.get('SAMPLES', 24)))
