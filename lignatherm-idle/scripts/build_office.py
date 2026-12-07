"""Bürogebäude (selbst modelliert, CC0): 2 Geschosse, Fensterbänder, Eingangsvordach, Dachaufbauten. Front = Blender -Y (glTF +Z). Aufruf: bpy-python build_office.py out.glb"""
import bpy,sys
out=sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
M={}
def mat(n,c,r=.6,m=0):
    k=bpy.data.materials.new(n);k.use_nodes=True;b=next(x for x in k.node_tree.nodes if x.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=m;M[n]=k
mat('wall',(.86,.88,.91),.8);mat('trim',(.18,.43,.71),.6);mat('glass',(.16,.26,.34),.15,.2);mat('roof',(.38,.4,.44),.85);mat('metal',(.62,.65,.7),.5,.5);mat('door',(.2,.22,.26),.4,.3);mat('base',(.5,.5,.5),.9)
def box(cx,cy,cz,sx,sy,sz,m):
    bpy.ops.mesh.primitive_cube_add();o=bpy.context.object;o.scale=(sx/2,sy/2,sz/2);bpy.ops.object.transform_apply(scale=True);o.location=(cx,cy,cz);o.data.materials.append(M[m]);return o
W,D,H=12.0,8.0,6.4
box(0,0,.15,W+.3,D+.3,.3,'base')                       # Sockel
box(0,0,.3+(H-.3)/2,W,D,H-.3,'wall')                    # Baukörper
box(0,0,H+.1,W+.5,D+.5,.3,'roof')
box(0,-D/2-.2,H+.27,W+.5,.1,.06,'trim')
for z in (2.0,5.0):                                       # Fensterbänder je Geschoss, rundum
    for x in [-4.2+i*2.1 for i in range(5)]:
        box(x,-D/2-.03,z,1.5,.08,1.5,'glass');box(x,D/2+.03,z,1.5,.08,1.5,'glass')
    for y in (-2.6,0,2.6):
        box(-W/2-.03,y,z,.08,1.4,1.5,'glass');box(W/2+.03,y,z,.08,1.4,1.5,'glass')
for z in (3.45,):box(0,-D/2-.04,z,W+.1,.12,.18,'trim')    # Geschossband
# Eingang
box(0,-D/2-.04,1.2,1.8,.1,2.2,'door');box(0,-D/2-.6,2.5,3.6,1.3,.16,'trim')
for x in (-1.6,1.6):box(x,-D/2-1.1,1.2,.14,.14,2.4,'metal')
box(0,-D/2-.7,.2,3.6,1.5,.15,'base')
# Dachaufbauten
box(-3.5,.8,H+.7,2.2,1.6,.9,'metal');box(2.6,-.6,H+.6,1.8,1.4,.7,'metal');box(4.2,2,H+.5,1.0,1.0,.5,'metal')
for x in (-3.5,2.6):box(x,.0,H+1.3,.5,.5,.5,'door')
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',use_selection=True)
print('OK')
