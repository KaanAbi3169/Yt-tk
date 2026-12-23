"""Lignatherm Werk-Simulation – einzelne Maschinenmodelle (GLB), je Typ eine Anlage.
Aufruf:  PREVIEW_DIR=/tmp /tmp/bv/bin/python tools/blender/machines.py [typen]
Konvention: Front -Y (im Spiel +Z / Süden), Ursprung Bodenmitte, 1 Einheit = 1 m, Footprint w×d Zellen = 2w × 2d m.
Ports: Zelle (x,z) von links-oben bei rot 0, Seite N(+Y)/S(-Y)/W(-X)/E(+X). Bewegliche Teile = eigene Nodes (siehe MANIFEST parts)."""
import sys, os, math, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib, bpy
from lib import *

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
OUT = os.path.join(ROOT, 'models')
PREV = os.environ.get('PREVIEW_DIR', '/tmp')
lib.PAL.update({'cleat': ('#1c2228', .9, 0), 'plank': ('#c9a067', .85, 0), 'wood2': ('#a9753f', .85, 0), 'pale_chip': ('#d8bd86', 1, 0), 'cab_green': ('#3f7d4a', .35, .1)})

PORT_H = {'belt': 1.0, 'pipe': 2.5, 'steam': 3.5, 'plate': .85}   # Höhe der Anschlussstutzen (m)
MACH = {}     # typ -> dict(w,d,ports,fn,desc)
PARTS = {}    # typ -> [ {name, anim, ...} ]
_cur = [None]

def machine(typ, w, d, ports, desc=''):
    def deco(fn):
        MACH[typ] = dict(w=w, d=d, ports=ports, fn=fn, desc=desc); return fn
    return deco

def P(kind, x, z, side, dr): return dict(kind=kind, x=x, z=z, side=side, dir=dr)

def gl(v):      # Blender-Vektor -> glTF/Three.js (Y oben)
    return [round(v[0], 4), round(v[2], 4), round(-v[1], 4)]

def anim_rot(name, axis, rpm=60): PARTS[_cur[0]].append(dict(name=name, anim='rotate', axis=gl(axis), rpm=rpm))
def anim_slide(name, d, pitch): PARTS[_cur[0]].append(dict(name=name, anim='slide', dir=gl(d), pitch=pitch))
def anim_bob(name, axis, amp, per=4): PARTS[_cur[0]].append(dict(name=name, anim='bob', axis=gl(axis), amp=amp, period=per))
def anim_swing(name, axis, deg, per=5): PARTS[_cur[0]].append(dict(name=name, anim='swing', axis=gl(axis), deg=deg, period=per))

def port_xy(w, d, p):
    if p['side'] == 'S': return (-w + 2 * p['x'] + 1, -d, (0, 1))
    if p['side'] == 'N': return (-w + 2 * p['x'] + 1, d, (0, -1))
    if p['side'] == 'W': return (-w, d - 2 * p['z'] - 1, (1, 0))
    return (w, d - 2 * p['z'] - 1, (-1, 0))

def draw_ports(g, w, d, ports):
    for p in ports:
        x, y, (ix, iy) = port_xy(w, d, p); h = PORT_H[p['kind']]; L = 1.1
        x1, y1 = x + ix * L, y + iy * L; k = p['kind']
        if k == 'belt':
            g.slab('conv', (x, y, h - .1), (x1, y1, h - .1), .9, .2); g.slab('cleat', (x, y, h + .02), (x1, y1, h + .02), .7, .03)
            for sgn in (-1, 1):
                ox, oy = -iy * .5 * sgn, ix * .5 * sgn
                g.slab('yellow', (x + ox, y + oy, h + .02), (x1 + ox, y1 + oy, h + .02), .05, .22)
            g.box('steel_dark', x1, y1, 0, .16, .16, h - .2, bev=0)
        elif k == 'pipe':
            g.pipe('orange', (x, y, h), (x1, y1, h), .22, 12); g.pipe('steel_dark', (x + ix * .05, y + iy * .05, h), (x + ix * .2, y + iy * .2, h), .3, 12)
            g.box('steel_dark', x1, y1, 0, .14, .14, h - .22, bev=0)
        elif k == 'steam':
            g.pipe('steam_pipe', (x, y, h), (x1, y1, h), .2, 12); g.pipe('acc_red', (x + ix * .3, y + iy * .3, h), (x + ix * .45, y + iy * .45, h), .22, 12)
            g.box('steel_dark', x1, y1, 0, .14, .14, h - .2, bev=0)
        else:  # plate: Rollenbahn
            g.slab('conv', (x, y, h - .12), (x1, y1, h - .12), 1.3, .1)
            for sgn in (-1, 1):
                ox, oy = -iy * .68 * sgn, ix * .68 * sgn
                g.slab('yellow', (x + ox, y + oy, h - .02), (x1 + ox, y1 + oy, h - .02), .07, .16)
            g.box('steel_dark', x1, y1, 0, .14, .14, h - .15, bev=0)

# ---------------------------------------------------------------- Bauteile
def pad(g, w, d, m='concrete', th=.14): g.box(m, 0, 0, 0, 2 * w - .08, 2 * d - .08, th, bev=.02)

def hcyl(g, m, x, y, zc, r, L, axis='x', seg=24, r2=None):
    if axis == 'x': g.cyl(m, x - L / 2, y, zc - r, r, L, seg, axis='x', r2=r2)
    else: g.cyl(m, x, y - L / 2, zc - r, r, L, seg, axis='y', r2=r2)

def rotor(g, name, cx, cy, cz, r, axis='z', n=8, mat='steel_dark', th=.07, hub='steel', rpm=120):
    with g.part(name, (cx, cy, cz)):
        nb = max(1, n // 2)
        for k in range(nb):
            a = math.pi * k / nb
            if axis == 'z': g.box(mat, cx, cy, cz - th / 2, 2 * r, .14, th, bev=0, rz=a)
            elif axis == 'y': g.box(mat, cx, cy, cz - .07, 2 * r, th, .14, bev=0, ry=-a)
            else: g.box(mat, cx, cy, cz - .07, th, 2 * r, .14, bev=0, rx=a)
        if axis == 'z': g.cyl(hub, cx, cy, cz - th, r * .22, th * 2, 12)
        elif axis == 'y': g.cyl(hub, cx, cy - th, cz - r * .22, r * .22, th * 2, 12, axis='y')
        else: g.cyl(hub, cx - th, cy, cz - r * .22, r * .22, th * 2, 12, axis='x')
    anim_rot(name, {'x': (1, 0, 0), 'y': (0, 1, 0), 'z': (0, 0, 1)}[axis], rpm)

def cyclone(g, x, y, z0, r=.8, h=2.2, valve=True):
    g.cyl('cyc', x, y, z0 + 1.2, r, h * .45, 24); g.cyl('cyc', x, y, z0 + .4, r, h * .45, 24, r2=.12)
    g.cyl('cyc', x, y, z0 + .2, .12, .3, 10)
    if valve: g.box('steel_dark', x, y, z0 - .15, .5, .5, .4, bev=.04); g.cyl('blue_m', x + .45, y, z0 - .05, .16, .22, 10, axis='x')
    g.cyl('steel_dark', x, y, z0 + 1.2 + h * .45, .2, .5, 10)

def motor(g, x, y, z0, L, r, axis='y', m='blue_m'):
    hcyl(g, m, x, y, z0 + r, r, L, axis, 20)
    g.box('steel_dark', x, y, z0, (L * .7 if axis == 'x' else r * 1.5), (L * .7 if axis == 'y' else r * 1.5), .1, bev=0)

def ladder(g, x, y, z0, h, face='y'):
    for s in (-.22, .22):
        if face == 'y': g.box('steel_dark', x + s, y, z0, .05, .05, h, bev=0)
        else: g.box('steel_dark', x, y + s, z0, .05, .05, h, bev=0)
    for k in range(int(h / .3)):
        if face == 'y': g.box('steel_dark', x, y, z0 + .25 + k * .3, .44, .04, .04, bev=0)
        else: g.box('steel_dark', x, y, z0 + .25 + k * .3, .04, .44, .04, bev=0)

def platform(g, x0, x1, y0, y1, z, rails=True, legs=True):
    g.box('grate', (x0 + x1) / 2, (y0 + y1) / 2, z, x1 - x0, y1 - y0, .1, bev=0)
    g.box('steel_dark', (x0 + x1) / 2, y0, z - .18, x1 - x0, .08, .18, bev=0); g.box('steel_dark', (x0 + x1) / 2, y1, z - .18, x1 - x0, .08, .18, bev=0)
    if legs:
        for x in (x0 + .1, x1 - .1):
            for y in (y0 + .1, y1 - .1): g.box('steel_dark', x, y, .12, .14, .14, z - .12, bev=0)
    if rails:
        g.rail(x0, y0, x1, y0, z + .1, .95); g.rail(x1, y0, x1, y1, z + .1, .95); g.rail(x1, y1, x0, y1, z + .1, .95); g.rail(x0, y1, x0, y0, z + .1, .95)

def conv(g, a, b, w=.9, part=None, pitch=.55, legs=True):
    """Gurtförderer a->b; Stollen als eigener Node `part` (verschiebbar entlang a->b um bis zu `pitch`)."""
    g.slab('conv', a, b, w, .22)
    d = Vector(b) - Vector(a)
    for sgn in (-1, 1):
        n = Vector((-d.y, d.x, 0)).normalized() * (w / 2 + .03) * sgn
        g.slab('yellow', tuple(Vector(a) + n + Vector((0, 0, .12))), tuple(Vector(b) + n + Vector((0, 0, .12))), .06, .16)
    if legs and max(a[2], b[2]) > .5:
        n_ = max(2, int(math.dist(a, b) / 1.8))
        for k in range(n_ + 1):
            t = k / n_; x = a[0] + (b[0] - a[0]) * t; y = a[1] + (b[1] - a[1]) * t; z = a[2] + (b[2] - a[2]) * t
            if z > .4: g.box('steel_dark', x, y, .0, .14, .14, z - .12, bev=0)
    if part:
        A = Vector(a); L = d.length; u = d.normalized(); n = max(2, int(L / pitch))
        with g.part(part, (0, 0, 0)):
            for k in range(n + 1):
                p = A + u * (k * L / n); p.z += .13
                g.slab('cleat', tuple(p), tuple(p + u * .07), w * .86, .05)
        anim_slide(part, tuple(u), round(L / n, 3))

def sign(g, txt, acc, cx, y, z, w, size=.38):
    g.box(acc, cx, y, z - .08, w, .12, .62, bev=.02)
    if txt: g.text('white', txt, cx, y - .08, z + .23, size, depth=.03)

def shell(g, w, d, H, wall, acc, roof='flat', roof_m='roof_gray', plinth='plinth', inset=.25):
    W, D = 2 * w - 2 * inset, 2 * d - 2 * inset
    pad(g, w, d)
    g.box(wall, 0, 0, .14, W, D, H - .14, bev=.03); g.box(plinth, 0, 0, .14, W + .1, D + .1, .5, bev=.02)
    g.box(acc, 0, 0, .9, W + .05, D + .05, .18, bev=.01)
    for sx in (-1, 1):
        for sy in (-1, 1): g.box('white', sx * W / 2, sy * D / 2, .14, .22, .22, H - .14, bev=.02)
    if roof == 'flat':
        g.box('white', 0, 0, H, W + .3, D + .3, .22, bev=.03); g.box(roof_m, 0, 0, H + .22, W - .2, D - .2, .06, bev=0)
    elif roof == 'gable':
        g.prism(roof_m, 0, 0, H, W, D, min(W, D) * .22, over=.3)
    return W, D

def window(g, face, p, zc, w, h, W, D, m='glass'):
    def put(mm, along, up, sw, sh, off, th):
        if face in 'FB': g.box(mm, along, (-D / 2 - off) if face == 'F' else (D / 2 + off), up - sh / 2, sw, th, sh, bev=.01)
        else: g.box(mm, (-W / 2 - off) if face == 'L' else (W / 2 + off), along, up - sh / 2, th, sw, sh, bev=.01)
    put('dark', p, zc + h / 2 + .06, w + .16, h + .16, .03, .06); put(m, p, zc + h / 2, w, h, .05, .04)
    put('dark', p, zc + h / 2, w, .05, .07, .03); put('dark', p, zc + h / 2, .05, h, .07, .03); put('white', p, zc - h / 2 - .02, w + .3, .07, .09, .16)

def door(g, x, D, w=1.6, h=2.3):
    y = -D / 2 - .04
    g.box('dark', x, y, .14, w + .3, .12, h + .25, bev=.01); g.box('steel', x, y - .04, .14, w, .1, h, bev=.01)
    for k in range(int(h / .2)): g.box('steel_dark', x, y - .1, .2 + k * .2, w, .03, .035, bev=0)
    n = int((w + .3) / .22)
    for k in range(n): g.box('yellow' if k % 2 == 0 else 'black', x - (w + .3) / 2 + .11 + k * .22, y - .02, .14 + h + .02, .22, .05, .1, bev=0)
    g.box('lamp', x, y - .08, .14 + h + .25, .3, .08, .1, bev=.01)

def frame(g, x0, x1, y0, y1, H, levels):
    for x in (x0, x1):
        for y in (y0, y1): g.box('steel_dark', x, y, 0, .24, .24, H, bev=.02)
    for z in levels: platform(g, x0, x1, y0, y1, z, rails=True, legs=False)

# ---------------------------------------------------------------- Annahmen
def intake(g, w, d, chips):
    pad(g, w, d); fl = .5
    for sx in (-1, 1): g.box('concrete', sx * (w - .55), -.3, .14, .5, 2 * d - 1.4, 1.5, bev=.04)
    g.box('concrete', 0, d - .9, .14, 2 * w - 1.7, .5, 2.0, bev=.04)
    g.box('dark', 0, -.5, .14, 2 * w - 2.0, 2 * d - 2.4, fl - .14, bev=0)
    for k in range(int((2 * d - 2.4) / .5)): g.box('steel_dark', 0, -d + 1.6 + k * .5, fl, 2 * w - 2.1, .09, .05, bev=0)
    if chips:
        g.cyl('pale_chip', 0, -.2, fl, w - 1.1, 1.9, 24, r2=.4)
        for x, y in ((-1.0, -1.5), (1.2, -.8), (.2, .8), (-1.4, .2)): g.cyl('pale_chip', x, y, fl + .05, .55, .5, 10, r2=.15)
    else:
        g.cyl('bark', 0, -.2, fl, w - 1.1, 1.7, 24, r2=.5)
        for i, (x, y, r) in enumerate(((-1.4, -1.7, .38), (1.1, -1.3, .35), (-.2, 1.0, .33), (1.5, .6, .3), (-1.5, .4, .3))):
            g.cyl('wood2', x - .9, y, fl + .8 + (i % 2) * .5, r, 1.8, 10, axis='x')
    for k in range(int(2 * w - 1.5)): g.box('yellow' if k % 2 == 0 else 'black', -w + 1.0 + k * 1.0, -d + .55, .14, 1.0, .5, .1, bev=0)
    conv(g, (0, d - 1.4, 1.0), (0, d - .1, 1.0), 1.0, part='belt')
    g.box('steel', 0, d - 1.55, .6, 1.5, .9, .7, bev=.05)
    for sx in (-1, 1):
        for sy in (-1, 1): g.box('white', sx * (w - .35), sy * (d - .5), .14, .26, .26, 5.4, bev=.03)
    g.prism('roof_gray' if chips else 'roof_brown', 0, 0, 5.4, 2 * w - .8, 2 * d - 1.2, 1.0, over=.3)
    g.box('acc_blue' if chips else 'acc_brown', 0, -d + .4, 4.7, 2 * w - .7, .16, .75, bev=.03)
    g.text('white', 'HACKSCHNITZEL' if chips else 'BRENNSTOFF', 0, -d + .3, 4.93, .4, depth=.03)
    g.cyl('steel_dark', -w + .25, -d + .2, .14, .06, 4.2, 8); g.box('red_white', -w + .25, -d + .2, 4.1, .28, .22, .75, bev=.03); g.box('lamp', -w + .25, -d + .08, 4.3, .22, .05, .2, bev=0)

@machine('fuel_in', 3, 3, [P('belt', 1, 0, 'N', 'out')], 'Brennstoff-Annahme: Bunker mit Schubboden, Rinde/Holzhaufen, Abzugsband')
def m_fuel_in(g): intake(g, 3, 3, False)

@machine('chip_in', 3, 3, [P('belt', 1, 0, 'N', 'out')], 'Hackschnitzel-Annahme: Bunker, Walzensieb, Abzugsband')
def m_chip_in(g):
    intake(g, 3, 3, True)
    g.box('acc_blue', 0, 1.0, 1.15, 2.4, 1.4, .5, bev=.05)
    for k in range(5): g.cyl('steel', -.95 + k * .48, .35, 1.75, .14, 1.3, 12, axis='y')
    g.box('steel_dark', -1.25, 1.0, 1.15, .1, 1.5, .85, bev=0); g.box('steel_dark', 1.25, 1.0, 1.15, .1, 1.5, .85, bev=0)

# ---------------------------------------------------------------- Silo
@machine('silo', 2, 2, [P('belt', 1, 0, 'N', 'in'), P('belt', 0, 1, 'S', 'out')], 'Hackschnitzel-Silo mit Becherwerk, Austragsschnecke')
def m_silo(g):
    pad(g, 2, 2); cx, cy, r = 0, -.25, 1.4
    for s in range(5): g.cyl('cyc' if s % 2 == 0 else 'insul', cx, cy, 2.3 + s * 1.5, r, 1.51, 28)
    g.cyl('acc_blue', cx, cy, 5.3, r + .03, .35, 28)
    g.cyl('cyc', cx, cy, 9.8, r, 1.0, 28, r2=.25); g.cyl('steel_dark', cx, cy, 10.8, .25, .5, 12)
    g.cyl('cyc', cx, cy, 1.2, r, 1.1, 28, r2=.3)
    for a in range(4): g.box('steel_dark', cx + math.cos(a * 1.571 + .785) * (r - .12), cy + math.sin(a * 1.571 + .785) * (r - .12), .14, .22, .22, 2.3, bev=.02)
    g.box('steel_dark', cx, cy, .95, .5, .5, .45, bev=.04); g.cyl('blue_m', cx + .5, cy, 1.0, .16, .3, 10, axis='x')
    g.pipe('steel', (cx, cy, 1.05), (-1.0, -1.35, 1.1), .17, 10)
    ladder(g, 0.1, cy - r - .05, 2.3, 7.5)
    g.box('insul', 1.0, 1.5, .14, .7, .7, 10.9, bev=.03); g.box('acc_blue', 1.0, 1.5, 10.9, .8, .8, .5, bev=.03)
    g.pipe('steel', (1.0, 1.25, 11.0), (.5, .3, 10.1), .2, 10)
    g.box('steel', 1.0, 1.5, .14, .9, .9, 1.0, bev=.04)

# ---------------------------------------------------------------- Energieanlage
@machine('boiler', 4, 3, [P('belt', 0, 1, 'W', 'in'), P('steam', 3, 1, 'E', 'out')], 'Energieanlage: Rostfeuerung, Kessel mit Dampftrommel, Saugzug, Schornstein')
def m_boiler(g):
    pad(g, 4, 3)
    g.box('steel', -3.2, 0, 1.5, 1.4, 1.4, .8, bev=.05); g.box('steel', -3.2, 0, 1.0, .7, .7, .55, bev=.04)
    g.pipe('steel_dark', (-3.0, 0, 1.2), (-2.3, 0, 1.2), .3, 12)
    g.box('brick', -1.35, 0, .14, 2.3, 2.8, 2.8, bev=.06); g.box('dark', -1.35, 0, 2.94, 2.4, 2.9, .2, bev=.04)
    g.box('dark', -1.35, -1.45, .6, 1.5, .08, .9, bev=.02); g.box('fire', -1.35, -1.5, .75, 1.0, .06, .5, bev=0)
    for k in range(4): g.box('steel_dark', -1.35, -1.52, .75 + k * .12, 1.0, .03, .03, bev=0)
    g.box('steel_dark', -1.35, -1.5, 1.7, .9, .05, .3, bev=0); g.box('lamp', -1.0, -1.55, 2.2, .3, .05, .12, bev=0)
    g.box('insul', 1.0, 0, .14, 2.3, 2.9, 7.2, bev=.05)
    for z in (1.8, 3.6, 5.4, 7.0): g.box('steel_dark', 1.0, 0, z, 2.38, 2.98, .08, bev=0)
    ladder(g, 1.0, -1.5, .3, 6.8)
    hcyl(g, 'cyc', 1.0, 0, 7.9, .75, 3.6, 'y', 28)
    for yy in (-1.5, -.5, .5, 1.5): hcyl(g, 'steel_dark', 1.0, yy, 7.9, .79, .08, 'y', 28)
    g.cyl('steel_dark', 1.0, 0, 8.65, .1, .5, 10); g.cyl('acc_red', 1.35, -1.0, 8.55, .22, .14, 14)
    g.pipe('steam_pipe', (1.0, 0, 8.6), (2.6, 0, 8.6), .2, 12); g.pipe('steam_pipe', (2.6, 0, 8.6), (2.6, 0, 3.5), .2, 12); g.pipe('steam_pipe', (2.6, 0, 3.5), (4.0, 0, 3.5), .2, 12)
    for z in (4.5, 6.0, 7.5): g.cyl('acc_red', 2.6, 0, z, .24, .12, 12)
    cyclone(g, 3.1, 1.9, 1.1, .75, 3.0)
    g.pipe('insul', (2.2, 1.2, 6.8), (3.1, 1.9, 5.6), .28, 12)
    g.box('insul', 3.1, -1.7, .14, 1.4, 1.5, 1.8, bev=.05)
    hcyl(g, 'cyc', 3.1, -1.75, 2.45, .8, .5, 'y', 28)
    rotor(g, 'fan', 3.1, -2.05, 2.45, .72, 'y', 8, 'steel_dark', rpm=200)
    motor(g, 3.1, -.65, .14, .8, .4, 'y')
    for z, m in ((.14, 'white'), (2.14, 'acc_red'), (4.14, 'white'), (6.14, 'acc_red'), (8.14, 'white'), (10.14, 'acc_red')):
        g.cyl(m, 3.4, .7, z, .52 - z * .008, 2.0, 24)
    g.pipe('insul', (3.1, -1.7, 3.0), (3.4, .7, 2.2), .25, 10)

# ---------------------------------------------------------------- Refiner
@machine('refiner', 4, 3, [P('belt', 0, 1, 'W', 'in'), P('steam', 2, 0, 'N', 'in'), P('pipe', 3, 1, 'E', 'out')], 'Refiner: Vordämpfer, Kocher (Digester), Refiner mit Motor, Blowline')
def m_refiner(g):
    pad(g, 4, 3)
    g.box('steel', -3.35, 0, 1.4, 1.0, 1.0, .5, bev=.05); g.pipe('steel_dark', (-3.3, 0, 1.2), (-3.3, 1.3, 3.4), .3, 12)
    frame(g, -3.6, .2, .4, 2.2, 3.1, [3.0])
    hcyl(g, 'cyc', -1.7, 1.3, 3.75, .6, 3.0, 'x', 28)
    for k in range(5): hcyl(g, 'steel_dark', -3.0 + k * .65, 1.3, 3.75, .64, .08, 'x', 28)
    for s in range(3): g.cyl('cyc' if s % 2 == 0 else 'insul', 1.6, 1.5, .14 + s * 1.9, .95, 1.91, 28)
    g.cyl('cyc', 1.6, 1.5, 5.84, .95, .9, 28, r2=.2); g.cyl('steel_dark', 1.6, 1.5, 6.74, .2, .5, 10)
    g.cyl('steel_dark', 1.6, 1.5, 2.0, .98, .1, 28); g.cyl('steel_dark', 1.6, 1.5, 4.0, .98, .1, 28)
    g.pipe('steel_dark', (-.2, 1.3, 3.75), (1.0, 1.5, 3.75), .2, 12)
    g.pipe('steam_pipe', (1.0, 3.0, 3.5), (1.0, 1.9, 3.5), .2, 12); g.pipe('steam_pipe', (1.0, 1.9, 3.5), (1.5, 1.9, 3.5), .2, 12)
    g.cyl('acc_red', 1.0, 2.5, 3.5, .26, .12, 12)
    ladder(g, 2.6, 1.5, .3, 5.5)
    g.box('blue_m', -1.2, -.9, .14, 2.4, 3.8, .45, bev=.05)
    hcyl(g, 'cyc', -1.2, .1, 1.6, .85, 1.5, 'y', 28); hcyl(g, 'steel_dark', -1.2, .85, 1.6, .9, .12, 'y', 28); hcyl(g, 'steel_dark', -1.2, -.65, 1.6, .9, .12, 'y', 28)
    g.box('steel', -1.2, .1, .6, 1.2, 1.2, .6, bev=.04)
    hcyl(g, 'blue_m', -1.2, -1.45, 1.6, .85, 1.9, 'y', 28)
    for k in range(4): hcyl(g, 'steel_dark', -1.2, -2.0 + k * .3, 1.6, .88, .04, 'y', 28)
    rotor(g, 'flywheel', -1.2, -2.6, 1.6, .85, 'y', 8, 'steel_dark', th=.14, hub='steel', rpm=90)
    hcyl(g, 'steel_dark', -1.2, -2.6, 1.6, .86, .06, 'y', 28)
    g.box('steel_dark', -2.8, -1.4, .14, .8, 1.0, 1.3, bev=.04)
    g.pipe('steel_dark', (1.6, 1.5, 1.0), (-.3, .6, 1.2), .22, 12)
    g.pipe('orange', (-.7, .5, 1.6), (-.7, 0, 2.5), .24, 12); g.pipe('orange', (-.7, 0, 2.5), (4.0, 0, 2.5), .24, 12)
    for x in (.8, 2.8): g.box('steel_dark', x, 0, 0, .14, .14, 2.4, bev=0)
    sign(g, 'REFINER', 'acc_teal', -1.0, -2.75, .5, 4.0, .42)

# ---------------------------------------------------------------- Trockner
@machine('dryer', 3, 3, [P('pipe', 0, 1, 'W', 'in'), P('steam', 1, 0, 'N', 'in'), P('pipe', 2, 1, 'E', 'out')], 'Rohrstromtrockner: Wärmetauscher, Steigrohre, Zyklone, Gebläse')
def m_dryer(g):
    pad(g, 3, 3)
    g.box('orange', -1.75, 1.8, .14, 2.0, 2.0, 3.0, bev=.06)
    for k in range(5): g.box('steel_dark', -1.75, .78, .6 + k * .5, 1.8, .04, .07, bev=0)
    for x in (-.7, .3):
        g.cyl('cyc', x, -1.1, .14, .36, 8.6, 18); g.cyl('cyc', x, .5, .14, .36, 8.6, 18)
    g.pipe('cyc', (-.7, -1.1, 8.7), (.3, -1.1, 8.7), .36, 18); g.pipe('cyc', (-.7, .5, 8.7), (.3, .5, 8.7), .36, 18)
    for z in (2.5, 5.0, 7.5): g.box('steel_dark', -.2, -.3, z, 1.5, 2.1, .1, bev=0)
    cyclone(g, 2.0, -1.7, 1.6, .85, 3.2); cyclone(g, 2.0, 1.6, 1.6, .85, 3.2)
    g.pipe('steel', (.3, .5, 6.8), (2.0, 1.6, 6.0), .26, 12); g.pipe('steel', (2.0, 1.6, 6.0), (2.0, -1.7, 6.0), .22, 12)
    g.pipe('orange', (-3.0, 0, 2.5), (-1.0, 0, 2.5), .22, 12); g.pipe('orange', (-1.0, 0, 2.5), (-1.0, -1.1, .9), .22, 12); g.pipe('orange', (-1.0, -1.1, .9), (-.7, -1.1, .9), .22, 12)
    g.pipe('steel', (-1.75, 1.8, 3.15), (-1.75, 1.8, 3.6), .3, 12)
    g.pipe('steam_pipe', (0, 3.0, 3.5), (0, 2.4, 3.5), .2, 12); g.pipe('steam_pipe', (0, 2.4, 3.5), (-1.0, 2.4, 3.5), .2, 12); g.cyl('acc_red', -.4, 2.4, 3.5, .24, .12, 12)
    g.box('insul', -2.1, -2.0, .14, 1.0, 1.2, 1.1, bev=.05)
    hcyl(g, 'cyc', -2.1, -2.0, 1.4, .8, .5, 'y', 28)
    rotor(g, 'fan', -2.1, -2.3, 1.4, .7, 'y', 8, 'steel_dark', rpm=200)
    motor(g, -2.1, -1.2, .14, .6, .32, 'y')
    g.pipe('orange', (2.0, -1.7, 1.15), (2.0, 0, 1.15), .2, 12); g.pipe('orange', (2.0, 0, 1.15), (2.55, 0, 1.15), .2, 12)
    g.pipe('orange', (2.55, 0, 1.15), (2.55, 0, 2.5), .2, 12); g.pipe('orange', (2.55, 0, 2.5), (3.0, 0, 2.5), .2, 12)
    g.box('steel_dark', 2.55, 0, 0, .14, .14, 1.1, bev=0)
    sign(g, 'TROCKNER', 'acc_teal', 0, -2.9, .5, 5.6, .34)

# ---------------------------------------------------------------- Beleimung
@machine('glue', 2, 3, [P('pipe', 0, 1, 'W', 'in'), P('pipe', 1, 1, 'E', 'out')], 'Beleimung EVOjet: Mischrohr mit Leimdüsen, Leim-IBC, Pumpen')
def m_glue(g):
    pad(g, 2, 3)
    platform(g, -1.8, 1.8, -.8, .8, 1.8)
    g.pipe('orange', (-2.0, 0, 2.5), (-1.3, 0, 2.5), .22, 12)
    hcyl(g, 'cyc', 0, 0, 2.6, .5, 3.0, 'x', 24)
    for k in range(4):
        x = -1.1 + k * .75; g.box('orange', x, 0, 3.0, .45, .8, .5, bev=.05); g.cyl('steel_dark', x, 0, 3.5, .1, .35, 8)
    g.pipe('orange', (1.4, 0, 2.55), (2.0, 0, 2.5), .22, 12)
    g.box('acc_orange', 0, -.87, 1.0, 1.8, .06, .5, bev=0); g.text('white', 'EVOjet', 0, -.93, 1.25, .28, depth=.02)
    for x in (-.9, .9):
        g.box('white', x, -2.2, .2, 1.1, 1.1, 1.2, bev=.05)
        for k in range(1, 4):
            g.box('steel_dark', x, -2.76, .2 + k * .3, 1.1, .02, .03, bev=0); g.box('steel_dark', x - .56 + k * .28, -2.76, .2, .03, .02, 1.2, bev=0)
        g.cyl('steel_dark', x, -2.2, 1.4, .13, .1, 10)
    g.box('blue_m', 0, -1.6, .14, .6, .5, .5, bev=.04)
    for x in (-.6, -.2, .2, .6): g.pipe('steel', (x * .9, -1.35, .55), (-1.1 + (x + .6) / 1.2 * 1.65, -.4, 3.0), .035, 6)
    g.box('white', 1.5, 1.8, .14, .8, .5, 1.9, bev=.04); g.box('screen', 1.5, 1.54, 1.5, .5, .03, .35, bev=0); g.box('lamp', 1.5, 1.54, 1.9, .16, .03, .07, bev=0)

# ---------------------------------------------------------------- Formstation
@machine('former', 4, 3, [P('pipe', 0, 1, 'W', 'in'), P('belt', 3, 1, 'E', 'out')], 'Formstation mit Streuköpfen, Formband, Vorpresse')
def m_former(g):
    pad(g, 4, 3)
    for x in (-3.0, .6):
        for y in (-1.3, 1.3): g.box('steel_dark', x, y, .14, .22, .22, 3.3, bev=0)
    g.box('steel', -1.2, 0, 3.4, 4.4, 3.0, .2, bev=.03)
    conv(g, (-3.9, 0, .9), (3.9, 0, .9), 1.6, part='belt', pitch=.6, legs=False)
    g.box('steel', -1.4, 0, .5, 3.6, 1.4, .3, bev=.04)
    for x in (-2.9, -1.6, -.3):
        g.box('orange', x, 0, 1.85, 1.1, 1.8, 1.2, bev=.05)
        g.box('orange', x, 0, 3.1, .5, .7, .3, bev=.03); g.cyl('steel_dark', x, 0, 3.35, .2, .8, 10)
        g.box('yellow', x, -.95, 1.85, 1.0, .04, .08, bev=0)
    g.pipe('orange', (-4.0, 0, 2.5), (-2.9, 0, 2.5), .22, 12); g.pipe('orange', (-2.9, 0, 2.5), (-2.9, 0, 4.1), .22, 12); g.pipe('orange', (-2.9, 0, 4.1), (-.3, 0, 4.1), .22, 12)
    for x in (-1.6, -.3): g.pipe('orange', (x, 0, 4.1), (x, 0, 3.4), .18, 10)
    g.box('fiber', -.1, 0, 1.02, 6.4, 1.5, .24, bev=.05)
    for xx, rr in ((1.9, .5), (2.9, .45)):
        for zc, nm in ((1.28 + rr, 'rollT%d' % round(xx)), (.9 - .05 - rr, 'rollB%d' % round(xx))):
            with g.part(nm, (xx, 0, zc)):
                g.cyl('steel', xx, -1.0, zc - rr, rr, 2.0, 24, axis='y')
                g.box('steel_dark', xx, -1.02, zc - .05, rr * 2 * .98, .03, .1, bev=0)
            anim_rot(nm, (0, 1, 0), 40)
    for xx, hh in ((1.9, 2.7), (2.9, 2.5)):
        g.box('steel_dark', xx, -1.25, .14, .3, .3, hh, bev=0); g.box('steel_dark', xx, 1.25, .14, .3, .3, hh, bev=0)
    g.box('acc_blue', 2.4, -1.25, 2.7, 1.5, .3, .35, bev=.03); g.box('acc_blue', 2.4, 1.25, 2.7, 1.5, .3, .35, bev=.03)
    g.box('blue_m', 3.2, -2.2, .14, 1.2, 1.0, 1.1, bev=.05)
    sign(g, 'FORMSTATION', 'acc_orange', -.6, -2.75, .5, 5.8, .42)

# ---------------------------------------------------------------- Hauptpresse
@machine('press', 5, 3, [P('belt', 0, 1, 'W', 'in'), P('steam', 2, 0, 'N', 'in'), P('plate', 4, 1, 'E', 'out')], 'Hauptpresse: roter Pressenrahmen, Hydraulikzylinder, Heizplatten, Dampfleitungen')
def m_press(g):
    pad(g, 5, 3)
    conv(g, (-4.9, 0, .9), (-2.2, 0, .9), 1.5, part='belt', pitch=.6)
    for sx in (-1, 1):
        for sy in (-1, 1): g.box('acc_red', sx * 1.9, sy * 1.55, .14, .5, .5, 6.1, bev=.04)
    g.box('acc_red', 0, -1.55, 5.5, 4.4, .6, 1.2, bev=.04); g.box('acc_red', 0, 1.55, 5.5, 4.4, .6, 1.2, bev=.04)
    g.box('acc_red', 0, 0, 6.0, 4.4, 3.7, .6, bev=.05)
    g.box('acc_red', 0, 0, .14, 4.4, 3.7, .9, bev=.05)
    for k in range(5): g.cyl('steel', -1.5 + k * .75, 0, 1.05, .3, .6, 16)
    g.box('steel_dark', 0, 0, 5.0, 3.6, 2.6, .3, bev=.03)
    with g.part('ram', (0, 0, 1.65)):
        g.box('steel', 0, 0, 1.65, 3.6, 2.6, .35, bev=.03)
        for k in range(5):
            z = 2.1 + k * .55
            g.box('insul', 0, 0, z, 3.4, 2.5, .12, bev=.01); g.box('steel_dark', 0, 0, z + .12, 3.4, 2.5, .26, bev=.02)
        g.box('steel', 0, 0, 4.85, 3.4, 2.5, .12, bev=.01)
    anim_bob('ram', (0, 0, 1), .25, 3)
    g.box('steel_dark', 0, 0, 1.2, 3.8, 2.9, .45, bev=.04) if False else None
    g.pipe('steam_pipe', (0, 3.0, 3.5), (0, 2.4, 3.5), .2, 12); g.pipe('steam_pipe', (0, 2.4, 3.5), (0, 2.4, 6.9), .2, 12)
    g.pipe('steam_pipe', (-2.4, 2.4, 6.9), (2.4, 2.4, 6.9), .2, 12)
    for x in (-2.4, -.8, .8, 2.4): g.pipe('steam_pipe', (x, 2.4, 6.9), (x, 1.75, 4.2 + (abs(x) < 1) * 0.5), .09, 8)
    for x in (-1.2, 1.2): g.cyl('acc_red', x, 2.4, 7.0, .25, .14, 12)
    g.box('blue_m', -3.3, 1.9, .14, 1.4, 1.0, 1.4, bev=.05); g.box('blue_m', 3.3, 1.9, .14, 1.4, 1.0, 1.4, bev=.05)
    g.cyl('steel', 3.3, 1.9, 1.55, .35, .9, 16); g.cyl('steel_dark', 3.3, 1.9, 2.45, .15, .5, 10)
    platform(g, -2.2, 2.2, -2.8, -2.0, 4.1, True, True)
    ladder(g, 2.35, -2.5, .14, 4.0)
    g.box('white', 4.0, -2.0, .14, .8, .5, 1.9, bev=.04); g.box('screen', 4.0, -2.26, 1.4, .5, .03, .4, bev=0)
    g.box('steel', 3.1, 0, .6, 3.6, 1.5, .2, bev=.03) if False else None
    sign(g, 'HAUPTPRESSE', 'acc_red', 0, -3.0, 6.9, 5.0, .5) if False else None
    g.box('acc_red', 0, -1.9, 6.65, 4.0, .1, .5, bev=.02); g.text('white', 'HAUPTPRESSE', 0, -1.97, 6.7, .38, depth=.03)

# ---------------------------------------------------------------- Säge
@machine('saw', 3, 3, [P('plate', 0, 1, 'W', 'in'), P('plate', 2, 1, 'E', 'out')], 'Ablängsäge: Rollenbahn, Sägebrücke mit Kreissägeblatt, Absaughaube')
def m_saw(g):
    pad(g, 3, 3)
    g.slab('conv', (-3.0, 0, .73), (3.0, 0, .73), 1.4, .12)
    for k in range(20):
        g.cyl('steel', -2.85 + k * .3, -.62, .6, .07, 1.25, 8, axis='y')
    for sgn in (-1, 1): g.box('steel_dark', 0, sgn * .72, .14, 6.0, .1, .75, bev=0)
    for x in (-2.7, -.9, .9, 2.7):
        for sgn in (-1, 1): g.box('steel_dark', x, sgn * .72, .14, .12, .12, .6, bev=0)
    for sgn in (-1, 1):
        g.box('blue_m', .0, sgn * 1.45, .14, 1.5, 1.0, 2.8, bev=.06)
        g.box('steel_dark', 0, sgn * 1.0, .14, .6, .6, 2.6, bev=.03)
    g.box('blue_m', 0, 0, 2.9, 1.2, 3.2, .45, bev=.05)            # Sägebrücke
    g.box('steel', 0, 0, 2.3, .5, 2.0, .6, bev=.04) if False else None
    with g.part('blade', (0, 0, 1.85)):
        g.cyl('steel', 0, -.12, 1.85 - .5, .5, .05, 32, axis='y')
        for k in range(8): g.box('steel_dark', 0, -.12, 1.85 - .02, 1.06, .04, .05, bev=0, ry=k * .393 + .2) if False else None
        g.cyl('steel_dark', 0, -.2, 1.85 - .12, .12, .2, 10, axis='y')
    anim_rot('blade', (0, 1, 0), 600)
    g.box('steel_dark', 0, 0, 2.25, .22, .22, .65, bev=0)
    g.box('white', 0, 0, 2.45, .5, 1.6, .15, bev=.03)                # Haube
    g.pipe('orange', (0, 0, 2.6), (0, 1.8, 4.5), .22, 12); g.pipe('orange', (0, 1.8, 4.5), (2.3, 2.3, 4.5), .22, 12)
    g.box('acc_orange', 0, -2.78, .14, 5.0, .16, .8, bev=.03); g.text('white', 'LÄNGENSÄGE', 0, -2.87, .46, .42, depth=.03)
    g.box('white', -2.6, 2.2, .14, .8, .5, 1.9, bev=.04); g.box('lamp', -2.6, 1.95, 1.8, .16, .03, .08, bev=0)

# ---------------------------------------------------------------- Profilierung
@machine('profiler', 4, 3, [P('plate', 0, 1, 'W', 'in'), P('plate', 3, 1, 'E', 'out')], 'Profilieranlage Nut & Feder: Kettenbahn, Fräsaggregate, Absaugung')
def m_profiler(g):
    pad(g, 4, 3)
    conv(g, (-3.9, 0, .85), (3.9, 0, .85), 1.5, part='belt', pitch=.5, legs=False)
    for sgn in (-1, 1): g.box('steel_dark', 0, sgn * .88, .14, 8.0, .14, .7, bev=0)
    for x in (-3.5, -1.2, 1.2, 3.5):
        for sgn in (-1, 1): g.box('steel_dark', x, sgn * .88, .14, .16, .16, .7, bev=0)
    for x in (-1.9, 1.9):
        for sgn, nm in ((-1, 'S'), (1, 'N')):
            g.box('blue_m', x, sgn * 1.65, .14, 1.9, 1.1, 1.6, bev=.06)
            g.box('white', x, sgn * 1.65, 1.74, 1.9, 1.1, .5, bev=.05)
            part = 'cutter%s%d' % (nm, round(x))
            with g.part(part, (x, sgn * 1.0, 1.15)):
                g.cyl('steel', x, sgn * 1.0, 1.15 - .12, .42, .05, 24, axis='x') if False else None
                g.cyl('steel', x, sgn * 1.0, 1.0, .38, .3, 20)
                g.box('steel_dark', x, sgn * 1.0, 1.28, .85, .06, .06, bev=0)
            anim_rot(part, (0, 0, 1), 500)
    g.box('steel_dark', 0, 0, 3.5, 6.0, .6, .6, bev=.04)
    for x in (-1.9, 1.9):
        for sgn in (-1, 1): g.pipe('orange', (x, sgn * 1.65, 2.25), (x, sgn * .3, 3.5), .15, 10)
    g.pipe('orange', (-3.2, 0, 3.8), (3.2, 0, 3.8), .24, 12) if False else None
    for x in (-3.2, 3.2): g.box('steel_dark', x, 0, .14, .24, .24, 3.5, bev=0)
    g.box('acc_blue', 0, -2.75, .14, 6.5, .16, .8, bev=.03); g.text('white', 'PROFILIERUNG', 0, -2.84, .46, .42, depth=.03)
    g.box('white', -3.3, 2.2, .14, .8, .5, 1.9, bev=.04); g.box('screen', -3.3, 1.94, 1.4, .5, .03, .4, bev=0)

# ---------------------------------------------------------------- Verpackung / Palettierer
@machine('packer', 3, 3, [P('plate', 0, 1, 'W', 'in'), P('plate', 2, 1, 'E', 'out')], 'Verpackung: Folien-/Stapelstation mit Roboter-Palettierer')
def m_packer(g):
    pad(g, 3, 3, 'asphalt')
    g.slab('conv', (-3.0, 0, .73), (-.7, 0, .73), 1.3, .12)
    for k in range(8): g.cyl('steel', -2.85 + k * .28, -.6, .6, .07, 1.2, 8, axis='y')
    for sgn in (-1, 1): g.box('steel_dark', -1.85, sgn * .68, .14, 2.4, .08, .6, bev=0)
    g.box('white', -1.1, 0, .86, .8, .9, .22, bev=.02); g.box('white', -1.1, 0, 1.08, .6, .7, .22, bev=.02)
    g.box('steel', 0.7, -.1, .14, .9, .9, 1.0, bev=.05)                    # Roboterfuß
    g.cyl('steel_dark', .7, -.1, 1.14, .38, .3, 16)
    with g.part('arm', (.7, -.1, 1.5)):
        g.cyl('acc_orange', .7, -.1, 1.44, .3, .35, 16)
        g.box('acc_orange', 1.5, -.1, 1.55, 1.8, .38, .4, bev=.05)
        g.box('acc_orange', 2.3, -.1, 1.9, .4, .38, 1.2, bev=.05) if False else None
        g.box('acc_orange', 2.3, -.1, 1.15, .36, .34, .8, bev=.04)
        g.box('steel_dark', 2.3, -.1, 1.0, 1.1, .9, .14, bev=.02)       # Greifer
        g.box('wrap', 2.3, -.1, .6, .9, .8, .4, bev=.03)                 # gegriffenes Paket
    anim_swing('arm', (0, 0, 1), 55, 6)
    for k, (x, y) in enumerate(((2.2, 1.9), (2.2, -1.9))):
        g.box('plank', x, y, .14, 1.4, 1.1, .14, bev=.01)
        for j in range(3 + k): g.box('wrap', x, y, .28 + j * .3, 1.2, 1.0, .29, bev=.03)
    for x, y, hh in ((-1.2, 2.5, 1.6), (.8, 2.5, 1.6), (2.9, 2.5, 1.6), (2.9, -2.8, 1.6), (.6, -2.8, 1.6), (-1.2, -2.8, 1.6)):
        g.box('yellow', x, y, .14, .06, .06, hh, bev=0)
    g.pipe('yellow', (-1.2, 2.5, 1.7), (2.9, 2.5, 1.7), .03, 6); g.pipe('yellow', (-1.2, -2.8, 1.7), (2.9, -2.8, 1.7), .03, 6)
    g.pipe('yellow', (2.9, 2.5, 1.7), (2.9, -2.8, 1.7), .03, 6)
    for z in (.4, .9, 1.3): g.box('yellow', 1.0, 2.5, z, 4.2, .02, .05, bev=0) if False else None
    g.box('white', -2.6, 2.3, .14, .8, .5, 1.9, bev=.04); g.box('screen', -2.6, 2.04, 1.4, .5, .03, .4, bev=0)
    g.box('acc_orange', -.8, -2.9, .14, 3.4, .12, .6, bev=.02); g.text('white', 'VERPACKUNG', -.8, -2.97, .35, .3, depth=.02)

# ---------------------------------------------------------------- Fertigwarenlager
@machine('warehouse', 5, 4, [P('plate', 0, 1, 'W', 'in')], 'Fertigwarenlager: Halle mit Verladetoren (Front S), Dachrippen')
def m_warehouse(g):
    H = 6.2
    W, D = shell(g, 5, 4, H, 'wall_white', 'acc_red', 'flat', 'roof_light', inset=1.0)
    g.box('roof_light', 0, 0, H + .28, W - .6, D - .6, .35, bev=.03)
    for k in range(1, 12): g.box('steel', -W / 2 + k * (W / 12), 0, H + .62, .06, D - .7, .05, bev=0)
    for x in (-2.7, 0, 2.7):
        yy = -D / 2 - .03
        g.box('dark', x, yy, .14, 2.5, .14, 3.3, bev=.02); g.box('steel', x, yy - .06, .2, 2.3, .08, 3.1, bev=.01)
        for k in range(14): g.box('steel_dark', x, yy - .11, .3 + k * .22, 2.3, .03, .03, bev=0)
        g.box('black', x - 1.0, yy - .15, .5, .3, .3, 1.0, bev=.03); g.box('black', x + 1.0, yy - .2, .5, .3, .3, 1.0, bev=.03)
        g.box('lamp', x, yy - .1, 3.6, .3, .07, .12, bev=0)
        for k in range(4): g.box('yellow' if k % 2 == 0 else 'black', x - 1.05 + k * .7 + .35, yy - .3, .14, .7, .5, .06, bev=0)
    g.box('acc_red', 0, -D / 2 - .5, 4.15, W + .1, 1.0, .2, bev=.03)
    for x in (-W / 2 + .2, W / 2 - .2): g.box('steel_dark', x, -D / 2 - .9, .14, .14, .14, 4.0, bev=0)
    for sg in (-1, 1): window(g, 'L' if sg < 0 else 'R', 1.8, 4.6, 1.6, .9, W, D); window(g, 'L' if sg < 0 else 'R', -1.8, 4.6, 1.6, .9, W, D)
    g.box('acc_red', 0, -D / 2 - .05, 5.0, W, .1, .8, bev=.02); g.text('white', 'FERTIGWARENLAGER', 0, -D / 2 - .12, 5.2, .5, depth=.03)
    g.cyl('steel_dark', W / 2 + .1, D / 2 - .1, .14, .06, H, 8)

# ---------------------------------------------------------------- Filter
@machine('filter', 3, 3, [P('pipe', 0, 1, 'W', 'in')], 'Gewebefilter: Filtergehäuse mit Trichtern, Druckluftbehälter, Ventilator, Abluftkamin')
def m_filter(g):
    pad(g, 3, 3)
    for k, y in enumerate((-1.5, 0, 1.5)):
        g.box('cyc2', -.3, y, 2.2, 3.2, 1.35, 3.5, bev=.06) if False else None
    g.box('cyc2', -.3, 0, 2.2, 3.4, 4.2, 3.4, bev=.06)
    for z in (3.0, 3.9, 4.8): g.box('steel_dark', -.3, 0, z, 3.5, 4.3, .06, bev=0)
    for y in (-1.4, 0, 1.4):
        g.cyl('cyc2', -.3, y, 1.0, .95, 1.2, 4, r2=.2, smooth=False) if False else None
        g.cyl('cyc', -.3, y, .75, .9, 1.45, 4, r2=.22, smooth=False)
        g.box('steel_dark', -.3, y, .3, .5, .5, .45, bev=.04); g.cyl('blue_m', .15, y, .4, .15, .25, 10, axis='x')
    for x in (-1.8, 1.2):
        for y in (-2.0, 2.0): g.box('steel_dark', x, y, .14, .2, .2, 2.2, bev=0)
    g.box('steel', -.3, 0, 5.6, 3.4, 4.2, .35, bev=.04)
    for k in range(5): g.cyl('blue_m', -1.5 + k * .6, 0, 5.95, .1, .35, 8)
    hcyl(g, 'acc_blue', -.3, -2.3, 6.7, .3, 3.0, 'x', 16) if False else None
    hcyl(g, 'acc_blue', -.3, 0, 6.4, .28, 3.0, 'x', 16)
    # Ventilator + Kamin
    g.box('insul', 2.1, -.9, .14, 1.4, 1.6, 1.6, bev=.05)
    hcyl(g, 'cyc', 2.1, -1.0, 1.7, .75, .5, 'y', 28)
    rotor(g, 'fan', 2.1, -1.3, 1.7, .66, 'y', 8, 'steel_dark', rpm=220)
    motor(g, 2.1, .0, .14, .7, .38, 'y')
    g.cyl('steel', 2.3, 1.7, .14, .42, 7.6, 20); g.cyl('acc_blue', 2.3, 1.7, 7.7, .45, .25, 20)
    g.pipe('steel', (2.1, -.2, 2.2), (2.3, 1.7, 3.5), .28, 12) if False else None
    g.pipe('cyc2', (1.5, 0, 4.2), (2.1, -.7, 2.6), .28, 12)
    g.pipe('orange', (-3.0, 0, 2.5), (-2.0, 0, 2.5), .26, 12) if False else None
    g.pipe('cyc2', (-3.0, 0, 3.5), (-2.0, 0, 3.5), .3, 12)
    g.box('acc_orange', -.3, -2.35, .14, 3.4, .12, .6, bev=.02); g.text('white', 'GEWEBEFILTER', -.3, -2.42, .35, .3, depth=.02)
    ladder(g, -2.2, -2.2, .3, 5.2)

# ---------------------------------------------------------------- Labor
@machine('lab', 3, 2, [], 'Labor: flaches Gebäude mit Fensterband, Abzugshaube, Klimagerät')
def m_lab(g):
    H = 3.3
    W, D = shell(g, 3, 2, H, 'wall_teal', 'acc_teal', 'flat', 'roof_light')
    door(g, 1.8, D, 1.2, 2.2)
    for x in (-1.6, -.2): window(g, 'F', x, 1.9, 1.1, 1.2, W, D)
    for y in (-.8, .8): window(g, 'R', y, 1.9, .9, 1.2, W, D); window(g, 'L', y, 1.9, .9, 1.2, W, D)
    g.box('white', -1.2, 0, H + .28, 1.2, .9, .6, bev=.05); g.cyl('steel_dark', -1.2, 0, H + .88, .3, .1, 14)
    rotor(g, 'fan', -1.2, 0, H + .99, .27, 'z', 6, 'steel_dark', rpm=120)
    g.box('steel', 1.4, .5, H + .28, .6, .6, 1.0, bev=.04); g.cyl('steel_dark', 1.4, .5, H + 1.28, .2, .5, 10)
    g.box('acc_teal', 0, -D / 2 - .06, 2.75, 2.4, .1, .5, bev=.02); g.text('white', 'LABOR', 0, -D / 2 - .12, 2.9, .3, depth=.02)
    g.box('white', -2.6, -1.2, .14, .5, .5, .8, bev=.03) if False else None

# ---------------------------------------------------------------- Leitwarte
@machine('control', 4, 3, [], 'Leitwarte: erhöhter Bau mit Panoramafenster, Bildschirmwand, Pult')
def m_control(g):
    H = 3.9
    pad(g, 4, 3)
    W, D = 2 * 4 - .5, 4.2
    g.box('plinth', 0, 0, .14, W, D, .8, bev=.03)                    # Sockel (Podest)
    g.box('wall_white', 0, 0, .94, W, D, H - .94, bev=.03)
    g.box('acc_blue', 0, 0, .94, W + .05, D + .05, .12, bev=.01)
    for sx in (-1, 1):
        for sy in (-1, 1): g.box('white', sx * W / 2, sy * D / 2, .94, .22, .22, H - .94, bev=.02)
    # Panoramafenster Front + Seiten
    fz, fh = 1.45, 1.9
    g.box('glass_t', 0, -D / 2 - .02, fz, W - .7, .05, fh, bev=0)
    for k in range(7): g.box('white', -W / 2 + .35 + k * (W - .7) / 6, -D / 2 - .05, fz - .03, .06, .08, fh + .06, bev=0)
    g.box('white', 0, -D / 2 - .05, fz - .06, W - .6, .08, .07, bev=0); g.box('white', 0, -D / 2 - .05, fz + fh, W - .6, .08, .07, bev=0)
    for sx in (-1, 1):
        g.box('glass_t', sx * (W / 2 + .02), -.6, fz, .05, D - 2.4, fh, bev=0)
        for k in range(4): g.box('white', sx * (W / 2 + .05), -D / 2 + 1.0 + k * (D - 2.4) / 3 + .0, fz - .03, .08, .06, fh + .06, bev=0) if False else None
    g.box('white', 0, 0, H, W + .4, D + .5, .24, bev=.04); g.box('roof_light', 0, 0, H + .24, W + .2, D + .3, .06, bev=0)
    # Innenraum: Pult mit Bildschirmen, Videowand
    g.box('wall_blue', 0, 0, .94, W - .3, D - .3, .06, bev=0)
    for k, x in enumerate((-2.4, 0, 2.4)):
        g.box('dark', x, -.9, 1.0, 2.0, .9, .75, bev=.03)
        for j in (-.5, .5): g.box('black', x + j, -.95, 1.78, .55, .05, .4, bev=0); g.box('screen', x + j, -1.0, 1.8, .5, .02, .35, bev=0)
        g.box('black', x, -.55, .55 + .5, .5, .5, .1, bev=0) if False else None
    g.box('black', 0, D / 2 - .35, 1.5, W - 1.0, .12, 2.0, bev=.02)
    for k in range(4):
        for j in range(2): g.box('screen', -W / 2 + 1.35 + k * 1.6, D / 2 - .43, 1.6 + j * .9, 1.4, .02, .8, bev=0)
    g.box('white', 0, D / 2 + .22, H, 2.0, .5, .2, bev=.03) if False else None
    # Treppe + Eingang
    for k in range(5): g.box('concrete', 3.2, -D / 2 - .5 - (4 - k) * .0 - .25 - (4 - k) * .0, .14 + k * .13, 1.6, .6 + (4 - k) * .0, .13, bev=.01) if False else None
    for k in range(5): g.box('concrete', 3.15, -D / 2 - .3 - (4 - k) * .26, .14, 1.4, .26, .15 + k * .13, bev=.01) if False else None
    for k in range(5): g.box('concrete', 3.15, -D / 2 - .05 - (4 - k) * .16, .14, 1.4, .16, .2 + k * .13, bev=.01)
    g.rail(2.4, -D / 2 - .15, 2.4, -D / 2 - .75, .95, .9); g.rail(3.9, -D / 2 - .15, 3.9, -D / 2 - 1.55, .95, .9) if False else None
    g.box('dark', 3.15, -D / 2 - .03, .94, .95, .08, 2.1, bev=.01)
    g.box('acc_blue', -1.8, -D / 2 - .1, 3.3, 3.4, .08, .5, bev=.02); g.text('white', 'LEITWARTE', -1.8, -D / 2 - .15, 3.4, .34, depth=.02)
    g.cyl('steel_dark', -3.2, 1.4, H + .3, .04, 2.2, 6); g.box('steel_dark', -3.2, 1.4, H + 2.0, .8, .04, .04, bev=0)
    g.box('white', 2.4, 1.0, H + .3, 1.2, .9, .5, bev=.05)

# ---------------------------------------------------------------- Sozialgebäude / Kantine
@machine('canteen', 3, 2, [], 'Sozialgebäude/Kantine: Gebäude mit Satteldach, Terrasse mit Tischen')
def m_canteen(g):
    pad(g, 3, 2)
    W, D = 5.4, 2.0; cy = .75
    g.box('wall_sand', 0, cy, .14, W, D, 2.8, bev=.03); g.box('plinth', 0, cy, .14, W + .1, D + .1, .5, bev=.02)
    g.prism('roof_brown', 0, cy, 2.94, W, D, 1.0, over=.15)
    for x in (-1.7, -.2): g.box('dark', x, cy - D / 2 - .03, 1.0, 1.1, .06, 1.2, bev=.01); g.box('glass', x, cy - D / 2 - .06, 1.05, 1.0, .04, 1.1, bev=0)
    g.box('dark', 1.9, cy - D / 2 - .04, .14, 1.1, .1, 2.2, bev=.01); g.box('steel', 1.9, cy - D / 2 - .08, .2, .95, .06, 2.1, bev=.01)
    g.box('acc_orange', 0, cy - D / 2 - .06, 2.45, 2.6, .08, .4, bev=.02); g.text('white', 'KANTINE', 0, cy - D / 2 - .1, 2.55, .26, depth=.02)
    for y in (cy - .4, cy + .4): g.box('dark', W / 2 + .03, y, 1.0, .06, .7, 1.2, bev=.01); g.box('glass', W / 2 + .06, y, 1.05, .04, .6, 1.1, bev=0)
    g.cyl('steel_dark', 2.2, cy + 1.1, 3.4, .12, .8, 10); g.cyl('steel_dark', 2.2, cy + 1.1, 4.1, .2, .12, 10)
    # Terrasse
    g.box('concrete', -.8, -1.3, .14, 3.8, 1.3, .06, bev=.01) if False else None
    for x in (-2.0, 0.2):
        g.box('wood', x, -.5, .8, 1.5, .8, .06, bev=.01)
        for sx in (-.6, .6):
            for sy in (-.3, .3): g.box('steel_dark', x + sx, -.5 + sy, .14, .06, .06, .66, bev=0)
        for sy in (-1, 1): g.box('wood', x, -.5 + sy * .72, .5, 1.5, .26, .05, bev=.01); g.box('steel_dark', x - .6, -.5 + sy * .72, .14, .05, .05, .36, bev=0); g.box('steel_dark', x + .6, -.5 + sy * .72, .14, .05, .05, .36, bev=0)
    g.cyl('steel_dark', 2.0, -.8, .14, .04, 1.6, 6); g.cyl('acc_red', 2.0, -.8, 1.7, .85, .12, 12, r2=.05)

# ---------------------------------------------------------------- Fahrzeuge
def truck(kind):
    g = lib.G; cab = {'in': 'cab_blue', 'out': 'cab_red', 'fuel': 'cab_green'}[kind]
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
            g.cyl('rubber', (.82 if sx > 0 else -1.2), yy, 0, .45, .38, 18, axis='x'); g.cyl('steel', (.78 if sx > 0 else -1.22), yy, 0, .22, .44, 12, axis='x')
    if kind == 'out':
        g.box('wall_white', 0, .85, .9, 2.1, 3.5, 2.25, bev=.05); g.box('acc_red', 0, .85, 1.55, 2.14, 3.54, .18, bev=.02); g.box('steel', 0, 2.62, 1.0, 1.7, .05, 2.0, bev=0)
        g.text('acc_red', 'LIGNATHERM', 1.07, .85, 2.35, .42, rz=math.pi / 2, depth=.03); g.text('acc_red', 'LIGNATHERM', -1.07, .85, 2.35, .42, rz=-math.pi / 2, depth=.03)
    elif kind == 'in':
        g.box('acc_blue', 0, .85, .9, 2.2, 3.7, .2, bev=.03)
        for sx in (-1.05, 1.05): g.box('wall_white', sx, .85, 1.05, .1, 3.7, 1.55, bev=.03); g.box('acc_blue', sx, .85, 2.45, .16, 3.7, .12, bev=.02)
        g.box('wall_white', 0, 2.65, 1.05, 2.2, .1, 1.55, bev=.03); g.box('wall_white', 0, -.95, 1.05, 2.2, .1, 1.55, bev=.03)
        g.text('white', 'HACKSCHNITZEL', 1.12, .85, 1.7, .34, rz=math.pi / 2, depth=.03); g.text('white', 'HACKSCHNITZEL', -1.12, .85, 1.7, .34, rz=-math.pi / 2, depth=.03)
    else:   # Rundholz-/Rinden-Auflieger mit Rungen
        g.box('steel_dark', 0, .85, .85, 2.2, 3.7, .18, bev=.03)
        for yy in (-.7, .1, .9, 1.7, 2.5):
            for sx in (-1.05, 1.05): g.box('acc_green', sx, yy, 1.0, .1, .1, 1.9, bev=.02)
        for k in range(3):
            for j in range(4): g.cyl('wood2', -.75 + j * .5 + (k % 2) * .25, -.9, 1.1 + k * .44, .23, 3.7, 12, axis='y')
        for j in range(3): g.cyl('wood2', -.5 + j * .5, -.9, 2.42, .23, 3.7, 12, axis='y')
        for yy in (-.1, 1.2, 2.3): g.box('steel', 0, yy, 2.9, 2.3, .05, .04, bev=0) if False else None
        for yy in (-.2, 1.1, 2.2): g.box('steel', 0, yy, 2.05, 2.25, .06, .04, bev=0) if False else None
        g.box('acc_green', 0, 2.65, 1.0, 2.2, .1, 1.7, bev=.02)

# ---------------------------------------------------------------- Mitarbeiter
def worker(g):
    # Maßstab ~1.8 m, Blick -Y, Arme hängen locker (leicht angewinkelt), Gelenk-Pivots für Animation
    g.box('pants', 0, 0, .75, .36, .22, .3, bev=.04)                      # Becken
    g.box('shirt', 0, 0, 1.03, .42, .24, .52, bev=.05)                     # Oberkörper (Hemd)
    g.box('vest', 0, -.005, 1.05, .44, .26, .46, bev=.04); g.box('white', 0, -.14, 1.18, .46, .01, .06, bev=0); g.box('white', 0, -.14, 1.36, .46, .01, .06, bev=0)
    g.box('skin', 0, 0, 1.55, .12, .12, .1, bev=.02)                      # Hals
    g.box('skin', 0, 0, 1.64, .2, .21, .24, bev=.06)                       # Kopf
    g.box('black', -.05, -.108, 1.76, .035, .01, .03, bev=0); g.box('black', .05, -.108, 1.76, .035, .01, .03, bev=0)
    g.cyl('yellow', 0, 0, 1.82, .145, .1, 14); g.cyl('yellow', 0, 0, 1.92, .115, .05, 14, r2=.05); g.box('yellow', 0, -.15, 1.83, .22, .1, .02, bev=0)
    for sx, nm in ((-1, 'L'), (1, 'R')):
        with g.part('leg' + nm, (sx * .1, 0, .78)):
            g.box('pants', sx * .1, 0, .08, .16, .18, .72, bev=.03); g.box('black', sx * .1, -.04, 0, .17, .3, .1, bev=.03)
        anim_swing('leg' + nm, (1, 0, 0), 28, 1.0)
        with g.part('arm' + nm, (sx * .3, 0, 1.5)):
            g.box('vest', sx * .3, 0, 1.28, .12, .15, .26, bev=.03); g.box('shirt', sx * .31, 0, .98, .1, .13, .32, bev=.03); g.box('skin', sx * .31, 0, .86, .1, .1, .12, bev=.03)
            g.box('yellow', sx * .31, -.0, .84, .11, .11, .04, bev=0) if False else None
        anim_swing('arm' + nm, (1, 0, 0), 25, 1.0)

# ---------------------------------------------------------------- Lauf
def build(typ):
    _cur[0] = typ; PARTS[typ] = []
    g = lib.reset()
    if typ == 'worker': worker(g)
    elif typ.startswith('truck_'): truck(typ.split('_')[1])
    else:
        m = MACH[typ]; m['fn'](g); draw_ports(g, m['w'], m['d'], m['ports'])
    g.finish(typ)
    return g

VEH = {'truck_in': dict(len=6.8, desc='Hackschnitzel-Mulde (Front -Y)'), 'truck_fuel': dict(len=6.8, desc='Rundholz-/Brennstoff-LKW'),
       'truck_out': dict(len=6.8, desc='Kofferauflieger für Fertigware'), 'worker': dict(len=.5, desc='Mitarbeiter, Helm+Weste, Nodes legL legR armL armR')}
ORDER = list(MACH) + list(VEH)

def main():
    types = sys.argv[1:] or ORDER
    mpath = os.path.join(OUT, 'MANIFEST.json')
    man = json.load(open(mpath)) if os.path.exists(mpath) else {}
    os.makedirs(OUT, exist_ok=True)
    for t in types:
        build(t)
        tris, lo, hi, nm = lib.stats()
        out = os.path.join(OUT, t + '.glb'); lib.export(out)
        if t in MACH:
            m = MACH[t]; H = round(hi[2], 1)
            ok = lo[0] >= -m['w'] - .05 and hi[0] <= m['w'] + .05 and lo[1] >= -m['d'] - .05 and hi[1] <= m['d'] + .05
            ent = dict(file=t + '.glb', w=m['w'], d=m['d'], height=H, ports=[dict(p, h=PORT_H[p['kind']]) for p in m['ports']], parts=PARTS[t], desc=m['desc'], tris=tris, materials=nm)
            print('%-10s %dx%d  bbox x[%s,%s] y[%s,%s] z[%s,%s]  tris=%d mats=%d %s' % (t, m['w'], m['d'], lo[0], hi[0], lo[1], hi[1], lo[2], hi[2], tris, nm, '' if ok else '!!! FOOTPRINT'))
        else:
            ent = dict(file=t + '.glb', height=round(hi[2], 1), length=VEH[t]['len'], parts=PARTS[t], desc=VEH[t]['desc'], tris=tris, materials=nm)
            print('%-10s bbox x[%s,%s] y[%s,%s] z[%s,%s] tris=%d mats=%d' % (t, lo[0], hi[0], lo[1], hi[1], lo[2], hi[2], tris, nm))
        man[t] = ent
        if t in MACH: mm = MACH[t]; dist = max(max(mm['w'], mm['d']) * 2 * 2.2 + 4, hi[2] * 2.3 + 4); tgt = (0, 0, hi[2] * .42)
        elif t == 'worker': dist = 5; tgt = (0, 0, .9)
        else: dist = 13; tgt = (0, 0, 1.4)
        lib.render(os.path.join(PREV, t + '_%d.png'), [(-32, 26), (40, 18)], dist=dist, target=tgt, size=(800, 540), samples=12)
        json.dump(dict(sorted(man.items(), key=lambda kv: ORDER.index(kv[0]) if kv[0] in ORDER else 99)), open(mpath, 'w'), indent=1, ensure_ascii=False)

if __name__ == '__main__': main()
