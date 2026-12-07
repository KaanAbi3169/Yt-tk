"""Baut worker.glb: Quaternius Universal Base Characters (CC0) + Universal Animation Library (CC0).
Körper wird nach Gewichten in Regionen (Haut/Jacke/Hose/Stiefel/Handschuhe) getrennt, dazu Warnweste mit Reflexstreifen und Schutzhelm.
Aufruf: /tmp/bpyenv/bin/python scripts/build_worker.py <base.gltf> <ual_subset.glb> <out.glb> [male|female]"""
import bpy,bmesh,sys,math
from mathutils import Vector
base,ual,out=sys.argv[1:4]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=ual);armA=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
for o in list(bpy.data.objects):
    if o.type=='MESH':bpy.data.objects.remove(o,do_unlink=True)
before=set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=base)
new=[o for o in bpy.data.objects if o not in before]
armB=[o for o in new if o.type=='ARMATURE'][0]
meshes=[o for o in new if o.type=='MESH' and len(o.data.vertices)>100]
body=max(meshes,key=lambda o:len(o.data.vertices));others=[o for o in meshes if o is not body]
for o in new:
    if o.type=='MESH' and o not in meshes:bpy.data.objects.remove(o,do_unlink=True)
for o in meshes:
    o.parent=armA;o.matrix_parent_inverse=armA.matrix_world.inverted() if False else o.matrix_parent_inverse
    for m in o.modifiers:
        if m.type=='ARMATURE':m.object=armA
bpy.data.objects.remove(armB,do_unlink=True)
# ---- Regionen nach dominanter Knochengruppe ----
def region(bn):
    b=bn.lower()
    if b.startswith(('head','neck')):return 'skin'
    if 'hand' in b or any(k in b for k in('index','middle','pinky','ring','thumb')):return 'glove'
    if b.startswith(('foot','ball')):return 'boot'
    if b.startswith(('thigh','calf')):return 'pants'
    return 'jacket'
names=['skin','jacket','pants','boot','glove','vest','stripe','helmet']
skin_mat=body.data.materials[0]
mats={'skin':skin_mat}
for n in names[1:]:
    m=bpy.data.materials.new('M_'+n);m.use_nodes=True;bsdf=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED');bsdf.inputs['Base Color'].default_value=(1,1,1,1);bsdf.inputs['Roughness'].default_value=.8;mats[n]=m
body.data.materials.clear()
for n in names:body.data.materials.append(mats.get(n,mats['skin']))
vg={g.index:g.name for g in body.vertex_groups}
me=body.data
vreg=[]
for v in me.vertices:
    acc={}
    for g in v.groups:acc[region(vg[g.group])]=acc.get(region(vg[g.group]),0)+g.weight
    vreg.append(max(acc,key=acc.get) if acc else 'jacket')
zs=[v.co.z for v in me.vertices];zmin,zmax=min(zs),max(zs);H=zmax-zmin
for p in me.polygons:
    c=[vreg[i] for i in p.vertices];r=max(set(c),key=c.count);p.material_index=names.index(r)
skv=[v for v in me.vertices if vreg[v.index]=='skin'];hz=max(v.co.z for v in skv)
cx=sum(v.co.x for v in skv)/len(skv);top=[v for v in skv if v.co.z>hz-.2*H/1.8*.8];cy=sum(v.co.y for v in top)/len(top)
# Weste: Hülle aus Torso-Flächen (spine/pelvis-oberhalb), Streifen als Bänder
bpy.context.view_layer.objects.active=body
bm=bmesh.new();bm.from_mesh(me);bm.faces.ensure_lookup_table()
tors=[f for f in bm.faces if f.material_index==1 and (zmin+H*.55)<f.calc_center_median().z<(zmin+H*.80) and abs(f.calc_center_median().x)<.26*H*.5+.12]
geo=bmesh.ops.duplicate(bm,geom=tors)['geom'];nf=[g for g in geo if isinstance(g,bmesh.types.BMFace)];nv=[g for g in geo if isinstance(g,bmesh.types.BMVert)]
for v in nv:v.co+=v.normal*(.012*H/1.8)
for f in nf:
    z=(f.calc_center_median().z-zmin)/H
    f.material_index=names.index('stripe') if (.585<z<.615 or .665<z<.695) else names.index('vest')
bm.to_mesh(me);bm.free()
# Helm: Halbkugel + Schirm am Kopfknochen
head=armA.data.bones['Head'];hp=armA.matrix_world@head.tail_local
hr=.135*H/1.8;cz=hz-hr*1.0
bm=bmesh.new();bmesh.ops.create_uvsphere(bm,u_segments=14,v_segments=8,radius=hr)
for v in bm.verts:v.co.z=v.co.z*.95+cz;v.co.y-=hr*.05
cut=[f for f in bm.faces if f.calc_center_median().z<cz-hr*.35];bmesh.ops.delete(bm,geom=cut,context='FACES')
bm.to_mesh(me.__class__.new('h') ) if False else None
hm=bpy.data.meshes.new('Helmet');bm.to_mesh(hm);bm.free()
ho=bpy.data.objects.new('Helmet',hm);bpy.context.collection.objects.link(ho)
for p in hm.polygons:p.use_smooth=True
hm.materials.append(mats['helmet'])
# Schirm
bm=bmesh.new();bmesh.ops.create_cone(bm,cap_ends=True,segments=14,radius1=hr*1.04,radius2=hr*1.04,depth=hr*.07)
for v in bm.verts:v.co.z+=cz-hr*.12;v.co.y+=(hr*.18 if v.co.y>-1 else 0)
bm2=bm;sm=bpy.data.meshes.new('Brim');bm2.to_mesh(sm);bm2.free();so=bpy.data.objects.new('Brim',sm);bpy.context.collection.objects.link(so);sm.materials.append(mats['helmet'])
for o in (ho,so):
    g=o.vertex_groups.new(name='Head')
    g.add(list(range(len(o.data.vertices))),1.0,'REPLACE')
    o.parent=armA;md=o.modifiers.new('Armature','ARMATURE');md.object=armA
# Kopf-Ausrichtung: Helmmitte auf Kopf-x/y
for o in (ho,so):
    for v in o.data.vertices:v.co.x+=cx;v.co.y+=cy
for o in others:o.hide_render=False
bpy.data.objects.remove(bpy.data.objects['Icosphere'],do_unlink=True) if 'Icosphere' in bpy.data.objects else None
for n in ('Eyes','Eyebrows'):
    [bpy.data.objects.remove(o,do_unlink=True) for o in list(bpy.data.objects) if o.name.startswith(n)]
# Export
for o in bpy.data.objects:o.select_set(o.type in('ARMATURE','MESH'))
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_image_format='WEBP' if False else 'AUTO')
print('OK',out,len(me.polygons),'faces body; zmin/zmax',zmin,zmax)
