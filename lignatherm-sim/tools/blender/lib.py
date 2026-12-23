"""Blender-Bibliothek für Lignatherm Werk 2 (läuft headless mit dem pip-Modul bpy).
Konvention: Vorderseite eines Gebäudes zeigt nach -Y (wird im Spiel +Z), Ursprung = Bodenmitte, Einheit = Meter = Spieleinheit."""
import bpy, bmesh, math, os
from mathutils import Matrix, Vector, Euler

PAL = {  # Name: (Farbe, Rauheit, Metall)
 'wall_blue': ('#c4d1db', .75, 0), 'wall_teal': ('#b3d2cd', .75, 0), 'wall_sand': ('#e0c9a4', .75, 0), 'wall_white': ('#e6eaed', .75, 0),
 'plinth': ('#5d646b', .9, 0), 'concrete': ('#aeb2b4', .95, 0), 'gravel': ('#8d887e', 1, 0),
 'roof_gray': ('#6f7b85', .45, .5), 'roof_teal': ('#5f7f79', .45, .5), 'roof_brown': ('#7d6753', .5, .4), 'roof_light': ('#8c969d', .45, .5),
 'acc_blue': ('#2f6fa8', .5, 0), 'acc_teal': ('#2d8a7e', .5, 0), 'acc_orange': ('#c7782f', .5, 0), 'acc_red': ('#c9372a', .5, 0), 'acc_brown': ('#7a4f28', .6, 0),
 'steel': ('#9aa3ab', .35, .85), 'steel_dark': ('#4a5057', .5, .7), 'dark': ('#2b3036', .7, .1), 'black': ('#17191c', .8, 0),
 'glass': ('#6ea6cf', .06, .3), 'white': ('#f1f3f4', .5, 0), 'yellow': ('#f2c200', .5, 0), 'red_white': ('#e9ecef', .55, 0),
 'wood': ('#b88a52', .8, 0), 'bark': ('#7a4f28', .95, 0), 'logend': ('#c99a5b', .85, 0), 'board': ('#d9b36c', .8, 0), 'wrap': ('#eef2f3', .3, 0),
 'rubber': ('#17191c', .9, 0), 'lamp': ('#fff2c2', .5, 0), 'asphalt': ('#3e434a', 1, 0), 'cab_blue': ('#2f6fa8', .35, .2), 'cab_red': ('#c9372a', .35, .2),
 'conv': ('#3b4652', .8, .1), 'orange': ('#e07a1f', .45, .2), 'blue_m': ('#1f4fa3', .4, .3), 'cyc': ('#aab4bc', .4, .75), 'grate': ('#5b646c', .6, .6), 'fiber': ('#e7dcc0', .95, 0), 'chips': ('#c9a46a', 1, 0), 'green': ('#3f8a47', .9, 0),
 'acc_green': ('#3f7d4a', .5, 0), 'leaf_a': ('#5aa650', .9, 0), 'leaf_b': ('#478f45', .9, 0), 'leaf_c': ('#6dba5a', .9, 0), 'pine': ('#2f6b3f', .9, 0), 'pine_b': ('#3d7d48', .9, 0), 'flower': ('#e8c547', .8, 0),
}
PAL.update({
 'screen': ('#4a90e0', .3, 0, 1.6), 'fire': ('#ff7a1a', .5, 0, 4.0), 'glass_t': ('#8fc0e6', .08, 0),
 'steam_pipe': ('#dfe3e6', .5, 0), 'skin': ('#e0ad8a', .8, 0), 'vest': ('#f08a00', .6, 0), 'shirt': ('#2f5f9a', .8, 0),
 'pants': ('#2d3440', .85, 0), 'brick': ('#a8553a', .9, 0), 'insul': ('#c9ced2', .6, 0), 'cyc2': ('#b9c3cb', .5, .15),
 'paper': ('#f4f1e6', .9, 0), 'cardboard': ('#b99362', .9, 0),
})
for _k, _v in list(PAL.items()):          # Three.js ohne Umgebungskarte: Metall wird schwarz -> max. 0.3
    PAL[_k] = (_v[0], _v[1], min(_v[2], .3)) + tuple(_v[3:])
def hexc(h): h = h.lstrip('#'); return [pow(int(h[i:i+2], 16) / 255, 2.2) for i in (0, 2, 4)] + [1]
_mats = {}
def M(name):
    if name not in _mats:
        c, r, m = PAL[name][:3]; mt = bpy.data.materials.new(name); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = hexc(c); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m
        if name == 'lamp': b.inputs['Emission Color'].default_value = hexc(c); b.inputs['Emission Strength'].default_value = 2.0
        if len(PAL[name]) > 3: b.inputs['Emission Color'].default_value = hexc(c); b.inputs['Emission Strength'].default_value = PAL[name][3]
        if name == 'glass_t':
            b.inputs['Alpha'].default_value = .3
            try: mt.surface_render_method = 'BLENDED'
            except Exception: pass
        _mats[name] = mt
    return _mats[name]

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); _mats.clear(); global G; G = Geo(); return G

class Geo:
    def __init__(s): s.bm = {}; s.cur = 'body'; s.pivots = {'body': (0, 0, 0)}; s.texts = []
    def _b(s, m):
        k = (s.cur, m)
        if k not in s.bm: s.bm[k] = bmesh.new()
        return s.bm[k]
    def part(s, name, pivot=(0, 0, 0)):
        """Kontextmanager: alles darin landet im benannten Node `name` (Ursprung = pivot)."""
        g = s
        class C:
            def __enter__(c): c.prev = g.cur; g.cur = name; g.pivots[name] = tuple(pivot)
            def __exit__(c, *a): g.cur = c.prev
        return C()
    def box(s, m, cx, cy, z0, sx, sy, sz, bev=0.02, rz=0, rx=0, ry=0):
        b = s._b(m); mat = Matrix.Translation((cx, cy, z0 + sz / 2)) @ Euler((rx, ry, rz)).to_matrix().to_4x4() @ Matrix.Diagonal((sx, sy, sz, 1))
        r = bmesh.ops.create_cube(b, size=1, matrix=mat)
        if bev > 0:
            es = list({e for v in r['verts'] for e in v.link_edges}); bmesh.ops.bevel(b, geom=es, offset=min(bev, min(sx, sy, sz) * .3), segments=1, affect='EDGES')
    def cyl(s, m, cx, cy, z0, r, h, seg=20, r2=None, smooth=True, axis='z', rot=None):
        b = s._b(m); R = Matrix.Identity(4)
        if axis == 'x': R = Euler((0, math.pi / 2, 0)).to_matrix().to_4x4()
        if axis == 'y': R = Euler((math.pi / 2, 0, 0)).to_matrix().to_4x4()
        c = Vector((cx, cy, z0 + (h / 2 if axis == 'z' else r)))
        if axis == 'x': c = Vector((cx + h / 2, cy, z0 + r))
        if axis == 'y': c = Vector((cx, cy + h / 2, z0 + r))
        r2 = r if r2 is None else r2
        res = bmesh.ops.create_cone(b, cap_ends=True, cap_tris=False, segments=seg, radius1=r, radius2=r2, depth=h, matrix=Matrix.Translation(c) @ R)
        if smooth:
            for f in {f for v in res['verts'] for f in v.link_faces}:
                if len(f.verts) == 4: f.smooth = True
    def pipe(s, m, a, b_, r, seg=10):
        a = Vector(a); b_ = Vector(b_); d = b_ - a; l = d.length; mid = (a + b_) / 2
        q = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        bb = s._b(m); res = bmesh.ops.create_cone(bb, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=l, matrix=Matrix.Translation(mid) @ q)
        for f in {f for v in res['verts'] for f in v.link_faces}:
            if len(f.verts) == 4: f.smooth = True
    def slab(s, m, a, b_, w, th):          # schräge Platte (Förderband) zwischen zwei Punkten, Breite w in Y
        a = Vector(a); b_ = Vector(b_); d = b_ - a; l = d.length; mid = (a + b_) / 2
        q = Vector((1, 0, 0)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        bb = s._b(m); bmesh.ops.create_cube(bb, size=1, matrix=Matrix.Translation(mid) @ q @ Matrix.Diagonal((l, w, th, 1)))
    def prism(s, m, cx, cy, z0, w, d, h, over=0.0):      # Satteldach, First entlang Y
        b = s._b(m); x = w / 2 + over; y0 = cy - d / 2 - over; y1 = cy + d / 2 + over
        v = [b.verts.new(p) for p in [(cx - x, y0, z0), (cx + x, y0, z0), (cx + x, y1, z0), (cx - x, y1, z0), (cx, y0, z0 + h), (cx, y1, z0 + h)]]
        for f in [(0, 1, 4), (2, 3, 5), (1, 2, 5, 4), (3, 0, 4, 5), (3, 2, 1, 0)]: b.faces.new([v[i] for i in f])
    def shed(s, m, x0, y0, z0, w, d, h):      # Sheddach-Zahn: schräge Fläche steigt von x0 bis x0+w auf Höhe h
        b = s._b(m); v = [b.verts.new(p) for p in [(x0, y0, z0), (x0 + w, y0, z0), (x0 + w, y0, z0 + h), (x0, y0 + d, z0), (x0 + w, y0 + d, z0), (x0 + w, y0 + d, z0 + h)]]
        for f in [(0, 1, 2), (3, 5, 4), (0, 2, 5, 3), (1, 4, 5, 2), (0, 3, 4, 1)]: b.faces.new([v[i] for i in f])
    def text(s, m, txt, cx, cy, cz, size, rz=0, depth=.04, rx=math.pi / 2):
        c = bpy.data.curves.new('t', 'FONT'); c.body = txt; c.size = size; c.extrude = depth; c.align_x = 'CENTER'; c.align_y = 'CENTER'
        o = bpy.data.objects.new('txt', c); bpy.context.collection.objects.link(o); o.location = (cx, cy, cz); o.rotation_euler = (rx, 0, rz)
        bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.data.materials.append(M(m)); o.select_set(False); s.texts.append(o)
    # ---- zusammengesetzte Teile ----
    def window(s, face, p, zc, w=1.1, h=1.1, W=7, D=6):
        """Fenster in einer Wand. face F(-y) B(+y) L(-x) R(+x); p = Position entlang der Wand, zc = Mitte Höhe"""
        t = .05
        def put(m, along, up, sw, sh, off, th):
            if face in 'FB': s.box(m, along, (-D / 2 - off) if face == 'F' else (D / 2 + off), up - sh / 2, sw, th, sh, bev=0.01)
            else: s.box(m, (-W / 2 - off) if face == 'L' else (W / 2 + off), along, up - sh / 2, th, sw, sh, bev=0.01)
        put('dark', p, zc + h / 2 + .06, w + .16, h + .16, .03, .06); put('glass', p, zc + h / 2, w, h, .05, .04)
        put('dark', p, zc + h / 2, w, .05, .07, .03); put('dark', p, zc + h / 2, .05, h, .07, .03); put('white', p, zc - h / 2 - .02, w + .3, .07, .09, .16)
    def door(s, x, w=1.9, h=2.5, y=-3.0, face='F', W=7, D=6):
        yy = y - .04
        s.box('dark', x, yy, .22, w + .3, .12, h + .25, bev=.01); s.box('steel', x, yy - .04, .22, w, .1, h, bev=.01)
        for k in range(int(h / .16)): s.box('steel_dark', x, yy - .1, .27 + k * .16, w, .03, .035, bev=0)
        n = int((w + .3) / .22)
        for k in range(n): s.box('yellow' if k % 2 == 0 else 'black', x - (w + .3) / 2 + .11 + k * .22, yy - .02, .22 + h + .02, .22, .05, .12, bev=0)
        s.box('lamp', x, yy - .08, .22 + h + .3, .3, .08, .1, bev=.01)
    def ladder(s, x, y, z0, h, side=-1):
        s.box('steel_dark', x - .22, y, z0, .05, .05, h, bev=0); s.box('steel_dark', x + .22, y, z0, .05, .05, h, bev=0)
        for k in range(int(h / .3)): s.box('steel_dark', x, y, z0 + .25 + k * .3, .44, .04, .04, bev=0)
    def rail(s, x0, y0, x1, y1, z0, h=1.0):
        n = max(2, int(math.hypot(x1 - x0, y1 - y0) / 1.2))
        for k in range(n + 1): t = k / n; s.box('yellow', x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0, .06, .06, h, bev=0)
        s.pipe('yellow', (x0, y0, z0 + h), (x1, y1, z0 + h), .03, 6); s.pipe('yellow', (x0, y0, z0 + h / 2), (x1, y1, z0 + h / 2), .025, 6)
    def hall(s, wall, plinth, acc, W=7, D=6, H=5, ribs=True):
        s.box('concrete', 0, 0, 0, W + 1.8, D + 1.8, .22, bev=.03)
        s.box(wall, 0, 0, .22, W, D, H - .22, bev=.03); s.box(plinth, 0, 0, .22, W + .12, D + .12, .55, bev=.02)
        s.box(acc, 0, 0, 1.0, W + .06, D + .06, .22, bev=.01)
        for sx in (-1, 1):
            for sy in (-1, 1): s.box('white', sx * W / 2, sy * D / 2, .22, .24, .24, H - .22, bev=.02)
        if ribs:
            for k in range(1, int(W / .5)):
                x = -W / 2 + k * .5; s.box('steel', x, D / 2 + .015, 1.3, .035, .03, H - 1.5, bev=0)
            for k in range(1, int(D / .5)):
                y = -D / 2 + k * .5; s.box('steel', W / 2 + .015, y, 1.3, .03, .035, H - 1.5, bev=0); s.box('steel', -W / 2 - .015, y, 1.3, .03, .035, H - 1.5, bev=0)
        s.box('white', 0, 0, H, W + .3, D + .3, .2, bev=.03)
        for sx in (-1, 1): s.pipe('steel_dark', (sx * (W / 2 + .12), D / 2 - .1, .3), (sx * (W / 2 + .12), D / 2 - .1, H), .05, 8)
    def finish(s, name, out_dir=None):
        groups = {}
        for (part, m), b in s.bm.items():
            piv = Vector(s.pivots.get(part, (0, 0, 0)))
            bmesh.ops.recalc_face_normals(b, faces=b.faces[:]); bmesh.ops.translate(b, verts=b.verts[:], vec=-piv)
            me = bpy.data.meshes.new(m); b.to_mesh(me); b.free()
            o = bpy.data.objects.new(part, me); o.location = piv; bpy.context.collection.objects.link(o); o.data.materials.append(M(m))
            groups.setdefault(part, []).append(o)
        for t in s.texts: groups.setdefault('body', []).append(t)
        for part, objs in groups.items():
            bpy.ops.object.select_all(action='DESELECT')
            for o in objs: o.select_set(True)
            bpy.context.view_layer.objects.active = objs[0]
            if len(objs) > 1: bpy.ops.object.join()
            bpy.context.object.name = part; bpy.context.object.data.name = part
        s.bm = {}; s.texts = []

def stats():
    dg = bpy.context.evaluated_depsgraph_get(); tris = 0; lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3); mats = set()
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.name == 'Plane': continue
        e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); tris += len(me.loop_triangles); e.to_mesh_clear()
        for m in o.data.materials: mats.add(m.name)
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            for i in range(3): lo[i] = min(lo[i], w[i]); hi[i] = max(hi[i], w[i])
    return tris, tuple(round(x, 2) for x in lo), tuple(round(x, 2) for x in hi), len(mats)

def export(path):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_cameras=False, export_lights=False)

def render(path, views, target=(0, 0, 2.5), dist=17, size=(900, 600), samples=24):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = False
    sc.render.resolution_x, sc.render.resolution_y = size; sc.render.image_settings.file_format = 'PNG'
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.72, .82, .92, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0; sc.world = w
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 0, -.001)); g = bpy.context.object; gm = bpy.data.materials.new('g'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.12, .3, .08, 1); g.data.materials.append(gm)
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 4; l.angle = .1; lo = bpy.data.objects.new('s', l); bpy.context.collection.objects.link(lo); lo.rotation_euler = (math.radians(50), 0, math.radians(-35))
    cam = bpy.data.cameras.new('c'); cam.lens = 40; co = bpy.data.objects.new('c', cam); bpy.context.collection.objects.link(co); sc.camera = co
    for i, (az, el) in enumerate(views):
        a, e = math.radians(az), math.radians(el)
        co.location = (target[0] + dist * math.sin(a) * math.cos(e), target[1] - dist * math.cos(a) * math.cos(e), target[2] + dist * math.sin(e))
        d = Vector(target) - co.location; co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = path % i; bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(g)
