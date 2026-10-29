"""Build original architectural shell and optimize licensed vegetation with Blender.
Run from web/: python scripts/build-assets.py (uses isolated .asset-tools/bpy).
Scene coordinates below use Three.js x,y-up,z; converted at creation time.
"""
import sys, pathlib, math, random, json
ROOT=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.asset-tools'))
import bpy
from mathutils import Vector
random.seed(17)
OUT=ROOT/'public/assets'; SRC=ROOT/'assets-source';SRC.mkdir(exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
materials={}
def material(name,color,rough=.7,metal=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;materials[name]=m;return m
for args in [('brick',(.4,.18,.09)),('concrete',(.52,.52,.49)),('plaster',(.78,.76,.69)),('stone',(.38,.39,.37)),('soil',(.18,.115,.065)),('wood',(.2,.105,.045)),('roof',(.075,.085,.09)),('metal',(.09,.11,.12),.3,.7),('silver',(.35,.4,.42),.25,.8),('fabric',(.53,.47,.37)),('grass',(.14,.18,.07)),('glass',(.23,.32,.33),.12,.15),('glow',(1,.65,.28),.3),('rubber',(.015,.02,.024))]:material(*args)
p=materials['glass'].node_tree.nodes.get('Principled BSDF');p.inputs['Alpha'].default_value=.22;materials['glass'].surface_render_method='DITHERED'
p=materials['glow'].node_tree.nodes.get('Principled BSDF');p.inputs['Emission Color'].default_value=(1,.6,.22,1);p.inputs['Emission Strength'].default_value=4
parts={}
def loc(p):return (p[0],-p[2],p[1])
def finish(o,name,mat,group,bevel=0):
 o.name=name;o.data.materials.append(materials[mat]);parts.setdefault(group,[]).append(o)
 if bevel:
  mod=o.modifiers.new('Edge highlights','BEVEL');mod.width=bevel;mod.segments=3
  bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=mod.name)
 # world-aligned UV in model units, 1 tile ~ 1.4m brick or 2m other materials
 if o.type=='MESH':
  o.data.update();uv=o.data.uv_layers.new(name='UVMap') if not o.data.uv_layers else o.data.uv_layers.active
  scale=1.4 if mat=='brick' else 2
  for face in o.data.polygons:
   axis=max(range(3),key=lambda i:abs(face.normal[i])); axes=[i for i in range(3) if i!=axis]
   for li in face.loop_indices:
    v=o.matrix_world@o.data.vertices[o.data.loops[li].vertex_index].co
    uv.data[li].uv=(v[axes[0]]/scale,v[axes[1]]/scale)
 return o
def box(name,size,pos,mat='concrete',group='House',bevel=.025):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc(pos));o=bpy.context.object;o.dimensions=(size[0],size[2],size[1]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);return finish(o,name,mat,group,bevel)
def mesh(name,verts,faces,mat,group):
 data=bpy.data.meshes.new(name);data.from_pydata([loc(p)for p in verts],[],faces);data.update();o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);return finish(o,name,mat,group)
def beam(name,a,b,r,mat='metal',group='House'):
 a,b=Vector(loc(a)),Vector(loc(b));bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=r,depth=(b-a).length,location=(a+b)*.5);o=bpy.context.object;o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();bpy.ops.object.transform_apply(location=False,rotation=True,scale=True);return finish(o,name,mat,group)
# Foundation, visible poured-concrete basement with wall joints and earth strata.
box('Foundation slab',(11.2,.48,9.1),(0,-.22,0),'concrete','Basement',.06)
box('Garage rear retaining wall',(10.8,3.6,.32),(0,1.65,-4.3),'concrete','Basement')
box('Right retaining wall',(.35,3.6,8.65),(5.3,1.65,0),'concrete','Basement')
# Right wall lower front cut retains equipment visibility from front-left camera.
box('Front cut curb',(10.8,.25,.3),(0,.05,4.3),'concrete','Basement')
verts=[(-5.45,0,-4.3),(-5.45,3.6,-4.3),(-5.45,.6,4.3),(-5.45,0,4.3),(-5.1,0,-4.3),(-5.1,3.6,-4.3),(-5.1,.6,4.3),(-5.1,0,4.3)]
mesh('Sloping garage cut wall',verts,[(0,1,2,3),(4,7,6,5),(1,5,6,2),(0,4,5,1),(3,2,6,7)],'concrete','Basement')
for x in [-4,-2,0,2,4]:box('Formwork joint',(.018,3.1,.015),(x,1.65,-4.12),'metal','Basement',0)
for x in [-4,-1,2,4]:
 for y in [.6,2.6]:beam('Formwork tie hole',(x,y,-4.1),(x,y,-4.08),.028,'rubber','Basement')
box('Garage service door',(1.1,2.45,.09),(2.8,1.25,-4.07),'metal','Basement')
box('Door inset',(.92,2.25,.035),(2.8,1.25,-4.0),'silver','Basement');beam('Door pull',(3.12,1.1,-3.95),(3.12,1.35,-3.95),.025,'metal','Basement')
for x in [-3.5,0,3.5]:
 box('Garage ceiling cross beam',(.2,.3,8.5),(x,3.4,0),'concrete','Basement')
 box('Fluorescent housing',(2.1,.13,.24),(x,3.22,.8),'metal','Basement')
 box('Diffuser',(1.96,.035,.19),(x,3.14,.8),'glow','Basement')
beam('Cable tray',(-5,3.15,-3.9),(5,3.15,-3.9),.035,'metal','Basement')
# Retaining soil is stepped around ramp, not a display plinth.
for x,z,w,d in [(-7.8,-2.2,4.5,6.2),(7.2,-1,3.5,10),(0,-6,19,3.5)]:
 for j in range(5):
  box('Earth layer',(w,.72,d),(x,-.2+j*.72,z),'soil','Terrain',.06)
 box('Topsoil',(w,.15,d),(x,3.08,z),'soil','Terrain')
box('Cut earth beneath foundation',(19,.8,15),(0,-.9,-.5),'soil','Terrain',.1)
# Ramp between left earth and garage: top at rear, bottom at front, paving slabs.
for i in range(22):
 z=-2.7+i*.43;y=3.35-i*.145
 o=box('Ramp stone paving',(3.1,.17,.44),(-6.95,y,z),'stone','Terrain',.015);o.rotation_euler.x=math.atan(.145/.43)
 for side in [-1,1]:
  o=box('Ramp concrete coping',(.15,.25,.46),(-6.95+side*1.6,y+.2,z),'concrete','Terrain');o.rotation_euler.x=math.atan(.145/.43)
for i in range(19):box('Trench drain grating',(.045,.04,.55),(-8.35+i*.155,.32,6.52),'metal','Terrain',.004)
for x in [6.9,8.4]:
 for z in [-4,-2.5,-1,.5]:box('Stone terrace',(1.45,.12,1.42),(x,3.22,z),'stone','Terrain',.012)
# Main residence: lower, broad hipped roof; rear second-story pavilion.
box('Structural deck',(11.5,.36,8.85),(0,3.7,0),'plaster')
box('Soffit recess',(10.9,.1,8.3),(0,3.48,0),'concrete')
box('Living floor',(10.5,.12,7.6),(0,3.96,-.3),'wood')
box('Rear brick facade',(10.6,2.85,.35),(0,5.4,-3.95),'brick')
box('Left front brick pier',(1.1,2.85,.45),(-4.7,5.4,3.15),'brick')
box('Right corner masonry',(1.6,2.85,.5),(4.1,5.4,3.15),'brick')
box('Right rear brick wall',(.35,2.85,3.4),(5.12,5.4,-2.2),'brick')
box('Left timber wall',(.28,2.85,7.5),(-5.12,5.4,-.4),'wood')
# Wall cladding slats and recessed steel mullions.
for i in range(55):box('Timber rainscreen',(.035,2.65,.035),(-5.285,5.4,-3.8+i*.13),'wood')
for x in [-4.08,-1.75,.65,3.25]:
 box('Glazing jamb',(.085,2.85,.15),(x,5.4,3.2),'metal')
for x,w in [(-2.92,2.2),(-.55,2.28),(1.96,2.47)]:
 box('Facade glass',(w,2.65,.018),(x,5.4,3.18),'glass',bevel=0)
for y in [4.02,6.78]:box('Window horizontal frame',(7.45,.075,.15),(-.4,y,3.2),'metal')
box('Side glass',(.02,2.65,3.2),(5.16,5.4,1.15),'glass',bevel=0)
for z in [-.45,1.15,2.75]:box('Side mullion',(.14,2.8,.07),(5.19,5.4,z),'metal')
# Deep roof fascia and timber underside.
box('Roof soffit',(11.7,.17,8.9),(0,6.95,-.1),'wood')
for z in [-4.55,4.35]:box('White fascia',(11.9,.23,.16),(0,7.01,z),'plaster')
for x in [-5.88,5.88]:box('Side fascia',(.16,.23,9),(x,7.01,-.1),'plaster')
# Hip profile. Ridge offset toward rear, matching a low wide architectural roof.
v=[(-5.95,7.14,4.4),(5.95,7.14,4.4),(5.95,7.14,-4.6),(-5.95,7.14,-4.6),(-2.9,8.22,-.1),(2.9,8.22,-.1)]
mesh('Hipped slate roof',v,[(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4)],'roof','House')
beam('Ridge flashing',(-2.9,8.24,-.1),(2.9,8.24,-.1),.075,'roof')
for a,b in [(v[0],v[4]),(v[1],v[5]),(v[2],v[5]),(v[3],v[4])]:beam('Hip flashing',a,b,.045,'roof')
# Roof courses create real edge shadows without modeling every tile.
for j in range(1,16):
 f=j/16;y=7.14+1.08*f;z=4.4-4.5*f;half=5.95-3.05*f
 beam('Slate course',(-half,y+.012,z),(half,y+.012,z),.012,'roof')
# Rear second-storey volumes visible above broad roof.
box('Rear upper pavilion',(3.5,1.7,3.1),(3.4,7.95,-3),'brick')
box('Upper parapet',(3.9,.22,3.5),(3.4,8.9,-3),'plaster')
box('Parapet cap',(4,.06,3.6),(3.4,9.04,-3),'metal')
box('Upper window',(2.35,1.05,.035),(3.4,8.1,-1.43),'glass',bevel=0)
for x in [2.2,3.4,4.6]:box('Upper mullion',(.065,1.1,.08),(x,8.1,-1.4),'metal')
box('Brick chimney',(1.35,1.9,1.6),(-3.6,8.1,-2.6),'brick')
box('Chimney cap',(1.5,.12,1.75),(-3.6,9.11,-2.6),'metal')
# Balcony depth, posts, glass panels, cap rail.
for x in [-4.7,-2.35,0,2.35,4.7]:
 box('Balustrade post',(.045,.95,.045),(x,4.48,4.1),'silver')
 box('Post base',(.13,.035,.13),(x,4.02,4.1),'silver')
for x in [-3.53,-1.18,1.18,3.53]:box('Balustrade glass',(2.25,.85,.02),(x,4.48,4.1),'glass',bevel=0)
box('Handrail',(9.6,.055,.06),(0,4.96,4.1),'silver')
# Interior sofa, cushions, coffee table, dining set, rug and pendant lamps.
box('Rug',(3.7,.025,2.6),(-2.5,4.04,.2),'fabric')
box('Sofa base',(3,.38,1.1),(-2.8,4.3,-1.4),'fabric',bevel=.12)
box('Sofa back',(3,.65,.25),(-2.8,4.68,-1.83),'fabric',bevel=.1)
for x in [-3.85,-2.8,-1.75]:box('Seat cushion',(.94,.18,.82),(x,4.55,-1.3),'fabric',bevel=.08)
for x in [-4.25,-1.35]:box('Sofa arm',(.2,.55,1.1),(x,4.58,-1.4),'fabric',bevel=.08)
box('Coffee top',(1.7,.1,.8),(-2.6,4.48,.4),'wood',bevel=.04)
for x in [-3.2,-2]:beam('Table leg',(x,4.08,.4),(x,4.43,.4),.035)
box('Dining table',(2.2,.1,1.15),(1.7,4.82,-.6),'wood',bevel=.05)
for x in [.8,2.6]:
 for z in [-1,.0]:beam('Dining legs',(x,4.05,z),(x,4.78,z),.035)
for x in [1,2.4]:
 for z in [-1.6,.45]:
  box('Chair seat',(.6,.08,.55),(x,4.45,z),'wood',bevel=.04)
  box('Chair back',(.6,.55,.08),(x,4.76,z+(-.23 if z<0 else .23)),'wood',bevel=.05)
  for dx in [-.23,.23]:
   for dz in [-.2,.2]:beam('Chair leg',(x+dx,4.02,z+dz),(x+dx,4.42,z+dz),.018)
for x in [-2.5,1.7]:
 beam('Pendant cord',(x,6.8,-.5),(x,6.1,-.5),.014)
 bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=10,radius=.18,location=loc((x,6,-.5)));finish(bpy.context.object,'Warm globe','glow','House')
for x in [-4,2.8]:box('Planter',(.65,.7,.65),(x,4.38,2.6),'concrete',bevel=.045)
# House exterior sconces and landscape bollards.
for x in [-4.65,4.1]:
 box('Sconce backing',(.18,.44,.13),(x,5.2,3.44),'metal')
 box('Sconce diffuser',(.12,.25,.08),(x,5.2,3.53),'glow')
for x,z in [(-8.7,-1),(-8.7,1),(7,-3),(7,.5)]:
 box('Garden bollard',(.15,.75,.15),(x,3.6,z),'metal','Terrain')
 box('Bollard lamp',(.16,.12,.16),(x,3.96,z),'glow','Terrain')
# Merge geometry by architectural group and material to reduce draw calls.
for group,objects in parts.items():
 by_material={mat:[o for o in objects if o.data.materials[0].name==mat] for mat in materials}
 for mat,selection in by_material.items():
  if not selection:continue
  bpy.ops.object.select_all(action='DESELECT')
  for o in selection:o.select_set(True)
  bpy.context.view_layer.objects.active=selection[0];bpy.ops.object.join();o=bpy.context.object;o.name=f'{group}_{mat}'
  bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
# Native source is reproducible and editable; textures bound at runtime by material names.
bpy.ops.wm.save_as_mainfile(filepath=str(SRC/'basement-residence.blend'))
bpy.ops.export_scene.gltf(filepath=str(OUT/'residence.glb'),export_format='GLB',export_apply=True,export_yup=True)
print('ARCHITECTURE:',len(bpy.data.objects),'objects')
# Optimize imported CC0 trees: discard redundant LODs and simplify the highest-detail meshes.
for asset,target in [('tree_small_02',160000),('shrub_02',18000)]:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(OUT/asset/f'{asset}.gltf'))
 meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
 print(asset,[(o.name,len(o.data.polygons))for o in meshes])
 total=sum(len(o.data.polygons)for o in meshes)
 for o in meshes:
  if total>target:
   bpy.context.view_layer.objects.active=o;mod=o.modifiers.new('Web budget','DECIMATE');mod.ratio=target/total;bpy.ops.object.modifier_apply(modifier=mod.name)
 bpy.ops.export_scene.gltf(filepath=str(OUT/f'{asset}-web.glb'),export_format='GLB',export_apply=True,export_yup=True)
 print('OPTIMIZED',asset,sum(len(o.data.polygons)for o in meshes))

