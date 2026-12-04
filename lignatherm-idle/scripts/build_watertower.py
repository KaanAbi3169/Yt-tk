"""Wasserturm (selbst modelliert, CC0): Stahlfachwerk, Tank mit Bändern, Kegeldach, Leiter, Geländer. Aufruf: bpy-python build_watertower.py out.glb"""
import bpy,sys,math
out=sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
M={}
def mat(n,c,r=.6,m=0):
    k=bpy.data.materials.new(n);k.use_nodes=True;b=next(x for x in k.node_tree.nodes if x.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=m;M[n]=k
mat('steel',(.55,.58,.62),.5,.3);mat('tank',(.78,.82,.86),.45,.2);mat('band',(.3,.34,.4),.5,.3);mat('roof',(.35,.4,.48),.5,.2);mat('concrete',(.62,.62,.6),.9,0);mat('stripe',(.85,.15,.1),.6,0)
def fin(o,m):
    o.data.materials.append(M[m]);[setattr(p,'use_smooth',True) for p in o.data.polygons];return o
def cyl(x,y,z,r,h,m,v=16,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v,radius=r,depth=h,location=(x,y,z),rotation=rot);return fin(bpy.context.object,m)
def box(x,y,z,sx,sy,sz,m,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(location=(x,y,z),rotation=rot);o=bpy.context.object;o.scale=(sx/2,sy/2,sz/2);bpy.ops.object.transform_apply(scale=True);o.data.materials.append(M[m]);return o
def beam(a,b,t,m):
    ax,ay,az=a;bx,by,bz=b;d=(bx-ax,by-ay,bz-az);L=math.sqrt(sum(q*q for q in d));
    bpy.ops.mesh.primitive_cube_add();o=bpy.context.object;o.scale=(t/2,t/2,L/2);bpy.ops.object.transform_apply(scale=True)
    from mathutils import Vector
    o.rotation_mode='QUATERNION';o.rotation_quaternion=Vector((0,0,1)).rotation_difference(Vector(d));o.location=((ax+bx)/2,(ay+by)/2,(az+bz)/2);o.data.materials.append(M[m]);return o
R=3.0;H=10.0;TR=3.6
# Fundament
cyl(0,0,.25,R+.9,.5,'concrete',20)
for i in range(4):
    a=math.pi/4+i*math.pi/2;x,y=R*math.cos(a),R*math.sin(a)
    box(x,y,.55,.9,.9,.2,'concrete')
    tx,ty=(R*.78)*math.cos(a),(R*.78)*math.sin(a)
    beam((x,y,.6),(tx,ty,H),.34,'steel')
legs=[((R*.78)*math.cos(math.pi/4+i*math.pi/2),(R*.78)*math.sin(math.pi/4+i*math.pi/2)) for i in range(4)]
bx=[((R)*math.cos(math.pi/4+i*math.pi/2),(R)*math.sin(math.pi/4+i*math.pi/2)) for i in range(4)]
def at(i,z):
    t=(z-.6)/(H-.6);return (bx[i][0]+(legs[i][0]-bx[i][0])*t,bx[i][1]+(legs[i][1]-bx[i][1])*t,z)
for z in (3.0,5.8,8.4):
    for i in range(4):beam(at(i,z),at((i+1)%4,z),.2,'steel')
for lv,(z0,z1) in enumerate([(.6,3.0),(3.0,5.8),(5.8,8.4),(8.4,H)]):
    for i in range(4):
        j=(i+1)%4;beam(at(i,z0),at(j,z1),.14,'steel');beam(at(j,z0),at(i,z1),.14,'steel')
# Plattform + Tank
cyl(0,0,H+.1,TR+.5,.25,'band',24)
cyl(0,0,H+.25+3.0,TR,6.0,'tank',32)
for z in (H+1.4,H+3.25,H+5.0):cyl(0,0,z,TR+.08,.16,'band',32)
bpy.ops.mesh.primitive_cone_add(vertices=32,radius1=TR+.25,radius2=.35,depth=1.9,location=(0,0,H+.25+6.0+.95));fin(bpy.context.object,'roof')
cyl(0,0,H+.25+6.0+2.1,.4,.5,'band',12)
cyl(0,0,H+.25+6.0+2.55,.08,.8,'steel',8)
# rotes Warnband oben
cyl(0,0,H+.25+5.55,TR+.04,.28,'stripe',32)
# Leiter + Geländer
for s in (-.25,.25):beam((TR+.2,s,.6),(TR+.2,s,H+.4),.07,'steel')
for z in [.8+i*.45 for i in range(int((H-.4)/.45))]:beam((TR+.2,-.25,z),(TR+.2,.25,z),.05,'steel')
for i in range(24):
    a=i*math.pi/12;cyl((TR+.45)*math.cos(a),(TR+.45)*math.sin(a),H+.8,.04,1.0,'steel',6)
bpy.ops.mesh.primitive_torus_add(major_radius=TR+.45,minor_radius=.04,location=(0,0,H+1.25),major_segments=32,minor_segments=6);fin(bpy.context.object,'steel')
# Fallrohr
cyl(0,0,H/2,.28,H,'steel',10)
# Blender Z-up -> glTF Y-up wird vom Exporter erledigt
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',use_selection=True)
print('OK',out)
