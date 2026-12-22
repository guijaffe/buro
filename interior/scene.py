import bpy as b, math, os
from math import pi,cos,sin
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.view_settings.exposure=-.85
s.view_settings.look='AgX - Medium High Contrast'
s.cycles.samples=6
b.context.preferences.filepaths.save_version=0
s.cycles.use_denoising=True
s.cycles.max_bounces=4
s.render.resolution_x=1280
s.render.resolution_y=720
s.render.resolution_percentage=100
s.render.fps=24
s.render.image_settings.file_format='PNG'
s.render.use_persistent_data=True
s.world=b.data.worlds.new('Дневной свет')
s.world.color=(.68,.78,.9)
def mat(name,h,metal=0,r=.52,glow=0,grain=0):
 m=b.data.materials.new(name);m.use_nodes=True
 n=m.node_tree.nodes; link=m.node_tree.links.new
 p=n.get('Principled BSDF').inputs
 col=tuple((v/255)**2.2 for v in bytes.fromhex(h))+(1,)
 p['Base Color'].default_value=col;p['Metallic'].default_value=metal;p['Roughness'].default_value=r
 if glow:p['Emission Color'].default_value=col;p['Emission Strength'].default_value=glow
 if grain:
  xyz=n.new('ShaderNodeTexCoord');v=n.new('ShaderNodeVectorMath');v.operation='MULTIPLY';v.inputs[1].default_value=grain
  link(xyz.outputs['Object'],v.inputs[0]);noise=n.new('ShaderNodeTexNoise');link(v.outputs[0],noise.inputs[0])
  ramp=n.new('ShaderNodeValToRGB');link(noise.outputs[0],ramp.inputs[0])
  for e,f in zip(ramp.color_ramp.elements,[.32,1.8]):e.color=tuple(c*f for c in col[:3])+(1,)
  link(ramp.outputs[0],p['Base Color'])
 return m
wood=mat('Орех','905532',0,.35,0,(1,1,16));panel=mat('Шпон','844725',0,.45,0,(13,13,.8))
cream=mat('Лён','F5E7CB');olive=mat('Олива','52583A');tile=mat('Песок','C6AF91',0,.5,0,(42,42,42))
leather=mat('Коньяк','B95328',0,.36);green=mat('Хвоя','435237',0,.38)
chrome=mat('Хром','DFDCD5',.93,.19);glass=mat('Зеркало','F3F4F2',1,.022)
dark=mat('Тушь','211B16');brass=mat('Латунь','D0A767',.68,.31);milk=mat('Опал','FFE5B2',0,.35,4)
cloth=mat('Ткань','D7B481',0,.8,0,(90,90,90))
def finish(m,r=0):
 o=b.context.object;o.name=m.name;o.data.materials.append(m)
 if r:
  mod=o.modifiers.new('Радиус','BEVEL');mod.width=r;mod.segments=5
  o.modifiers.new('Нормали','WEIGHTED_NORMAL')
 return o
def box(x,y,z,a,d,h,m,r=.002):
 b.ops.mesh.primitive_cube_add(size=1,location=(x,y,z));o=b.context.object;o.dimensions=(a,d,h);b.ops.object.transform_apply(location=False,rotation=False,scale=True);return finish(m,r)
def cyl(x,y,z,r,h,m,rot=(0,0,0)):
 b.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=h,location=(x,y,z),rotation=rot);return finish(m,min(.004,h/4))
def rod(a,d,r,m):
 a=Vector(a);d=Vector(d);return cyl(*((a+d)/2),r,(d-a).length,m,(d-a).to_track_quat('Z','Y').to_euler())
def path(pts,m,r):
 c=b.data.curves.new('Линия','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=3
 sp=c.splines.new('POLY');sp.points.add(len(pts)-1)
 for p,v in zip(sp.points,pts):p.co=(*v,1)
 o=b.data.objects.new(m.name,c);s.collection.objects.link(o);c.materials.append(m)
def light(at,target,power,size,color=(1,.86,.69)):
 b.ops.object.light_add(type='AREA',location=at);l=b.context.object;l.rotation_euler=(Vector(target)-l.location).to_track_quat('-Z','Y').to_euler();l.visible_glossy=False;l.data.energy=power;l.data.size=size;l.data.color=color
box(0,0,-.055,6.2,5.2,.11,tile)
box(0,0,3.05,6.2,5.2,.1,cream)
box(0,2.55,1.5,6.1,.1,3,cream)
box(3.05,0,1.5,.1,5,3,olive)
# Вход 1 м и стойка 110 × 55 см
box(-1.475,-2.55,1.5,3.05,.1,3,cream)
box(2.025,-2.55,1.5,1.95,.1,3,cream)
box(.55,-2.55,2.65,1,.1,.7,cream)
for x in [.08,1.02]:box(x,-2.51,1.15,.06,.09,2.3,dark)
for z in [.04,2.26]:box(.55,-2.51,z,1,.09,.08,dark)
box(.55,-2.56,1.15,.88,.015,2.14,mat('Матовый витраж','D9E5E3',0,.4,.6))
box(.93,-2.43,1.06,.027,.05,.28,brass)
X=-.65
box(X,-1.275,.762,1.1,.55,.045,wood,.02)
box(X,-1.03,.39,1.07,.05,.7,panel,.01)
box(X,-1.001,.4,.98,.014,.61,olive)
for k in [-1,1]:box(X+k*.525,-1.275,.38,.045,.53,.74,panel,.01)
box(X,-2,.45,.44,.44,.095,leather,.04)
box(X,-2.19,.695,.44,.085,.48,leather,.04)
for a in [-1,1]:
 for k in [-1,1]:rod((X+a*.19,-2+k*.19,.01),(X+a*.165,-2+k*.165,.43),.016,wood)
box(X+.28,-1.26,.8,.2,.13,.025,dark)
box(X+.28,-1.26,.9,.23,.015,.17,dark,.007).rotation_euler.x=-.25
box(X-.18,-1.14,.818,.09,.145,.05,dark,.012).rotation_euler.x=-.19
cyl(X-.39,-1.24,.864,.038,.16,leather)
b.ops.mesh.primitive_uv_sphere_add(radius=.095,location=(X-.39,-1.24,.965));finish(leather).scale.z=.6
cyl(X-.39,-1.24,.939,.082,.01,milk)

box(0,2.475,.44,6,.05,.88,panel)
box(0,2.265,.9,5.78,.47,.074,wood,.025)
box(2.98,0,.045,.04,5,.09,wood)
for y in [-2.47,-1.45,-.22,1,2.45]:box(-3,y,1.5,.08,.065,3,cream)
for z in [.12,2.83]:box(-3,0,z,.1,5,.32,cream)
light((-3.25,0,1.8),(1,1,1),480,4,(1,.96,.89))
light((0,-1.8,2.85),(0,1,.4),180,3)
b.ops.object.light_add(type='SUN');sun=b.context.object;sun.rotation_euler=Vector((1,.52,-.65)).to_track_quat('-Z','Y').to_euler();sun.data.energy=3;sun.data.angle=.07;sun.data.color=(1,.79,.51)
# Мягкое перекрёстное освещение. Мощности условные, без фотометрии.
diffuser=mat('Рабочий рассеиватель','FFF8F0',0,.45,3)
for u in [-2.64,-.9,.9,2.64]:
 box(u,1,2.951,.23,1.52,.07,cream,.019)
 box(u,1,2.911,.21,1.48,.014,diffuser,.005)
 light((u,1,2.89),(u,1,1.28),48,1.46,(1,.96,.91))
 b.context.object.data.shape='RECTANGLE';b.context.object.data.size=.21;b.context.object.data.size_y=1.46
for x in [-1.8,0,1.8]:
 m=green if x==0 else leather
 pts=[(x-.53,2.445,.97)]+[(x-.53*cos(i*pi/48),2.445,2.08+.53*sin(i*pi/48)) for i in range(49)]+[(x+.53,2.445,.97)]
 mesh=b.data.meshes.new('Арка');mesh.from_pydata(pts,[],[list(range(len(pts)))[::-1]]);o=b.data.objects.new('Зеркало',mesh);s.collection.objects.link(o);mesh.materials.append(glass);path(pts+[pts[0]],wood,.022)
 for k in [-1,1]:
  cyl(x+k*.68,2.4,1.8,.031,1.04,brass);cyl(x+k*.68,2.4,1.8,.033,.98,diffuser)
  light((x+k*.68,2.35,1.6),(x,1,1.28),9,.09,(1,.96,.91))
  b.context.object.data.shape="RECTANGLE";b.context.object.data.size_y=.94
  box(x+k*.355,1,.785,.085,.47,.065,m,.03)
  path([(x+k*.355,y,z) for y,z in [(.79,.76),(1.2,.76),(1.2,.52),(.79,.52),(.79,.76)]],chrome,.017)
  rod((x+k*.24,1.21,.49),(x+k*.24,1.56,.25),.014,chrome)
 cyl(x,1,.029,.342,.05,chrome);cyl(x,1,.172,.089,.26,chrome);cyl(x,1,.38,.06,.22,chrome)
 box(x,1,.49,.62,.56,.07,chrome,.03);box(x,1,.57,.633,.58,.15,m,.065)
 box(x,.715,.86,.611,.15,.61,m,.073).rotation_euler.x=.12
 box(x,.731,.617,.589,.139,.118,m,.045)
 box(x,1.58,.246,.55,.18,.036,chrome,.016);box(x,1.58,.269,.51,.15,.012,dark)
 for k in [-1,1]:cyl(x+k*.236,.626,.78,.011,.015,chrome,(pi/2,0,0))
 for j in range(2):
  a=x-.49+j*.102;h=.147+j*.04
  cyl(a,2.23,.94+h/2,.037,h,wood);cyl(a,2.23,.963+h,.02,.046,dark);box(a+.014,2.23,.994+h,.064,.017,.013,dark)
 cyl(x+.44,2.25,.975,.06,.07,chrome)
 box(x,.04,2.95,1.38,.2,.08,cream,.02)
 box(x,.04,2.904,1.35,.18,.014,diffuser)
 light((x,.04,2.88),(x,1,1.27),32,1.35,(1,.96,.91))
 b.context.object.data.shape='RECTANGLE';b.context.object.data.size_y=.18
for x in [-.9,.9]:
 cyl(x,2,2.61,.007,.78,dark);cyl(x,2,2.31,.04,.06,brass)
 b.ops.mesh.primitive_uv_sphere_add(radius=.137,location=(x,2,2.15));finish(milk)
 light((x,2,2.01),(x,2,0),16,.28)
# Радиола у входа
Y=-1.05
for u in [2.57,2.89]:
 for k in [-1,1]:rod((u,Y+k*.42,.02),(u,Y+k*.36,.48),.021,wood)
box(2.73,Y,.735,.46,.94,.61,wood,.023)
box(2.493,Y,.64,.018,.88,.36,cloth)
box(2.49,Y,.926,.02,.875,.16,dark)
for j in range(4):box(2.476,Y,.89+.025*j,.004,.58,.003,brass)
for k in [-1,1]:cyl(2.46,Y+.36*k,.9,.026,.04,brass,(0,pi/2,0))
cyl(2.72,Y,1.055,.193,.026,dark);cyl(2.72,Y,1.071,.054,.01,cream)
box(2.93,Y,1.239,.022,.89,.392,wood,.01).rotation_euler.y=.17
for j in range(45):box(2.471,Y-.265+.012*j,.925,.002,.0015,.008 if j%5 else .026,cream,0)
for j in range(8):box(2.46,Y-.14+.04*j,.835,.058,.032,.018,cream)
rod((2.82,Y-.24,1.095),(2.6,Y-.13,1.095),.008,chrome)
for j in range(52):box(2.481,Y-.423+j*.0165,.64,.003,.002,.348,wood,0)
# Двухместная секция у входной стены, сиденья открыты
for x in [1.32,1.90,2.48]:
 box(x,-2.16,.031,.087,.38,.04,dark)
 box(x,-2.16,.35,.038,.09,.65,dark)
 box(x,-2.14,.68,.069,.45,.054,wood,.022)
 cyl(x,-2.19,.416,.047,.068,chrome,(0,pi/2,0))
for x in [1.61,2.19]:
 box(x,-2.365,.708,.508,.065,.59,wood,.029).rotation_euler.x=.12
 box(x,-2.316,.716,.494,.104,.552,green,.05).rotation_euler.x=.12
 box(x,-2.079,.395,.505,.465,.064,wood,.028)
 box(x,-2.079,.452,.5,.456,.082,green,.038)
cyl(2.76,-1.99,.53,.18,.033,wood)
cyl(2.76,-1.99,.26,.026,.51,wood)
cyl(2.76,-1.99,.026,.135,.038,wood)
cyl(2.80,-1.96,.594,.039,.096,cream)
cyl(2.80,-1.96,.643,.033,.003,dark)
font=b.data.fonts.load(os.path.abspath('f2.ttf'))
for title,z,w in [('БЮРО',2.15,1.55),('С Т Р И Ж Е К',1.78,1.54)]:
 b.ops.object.text_add(location=(2.985,Y,z),rotation=(pi/2,0,-pi/2));o=finish(cream);o.data.font=font;o.data.body=title;o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.extrude=.004;b.context.view_layer.update();o.scale*=w/o.dimensions.x
for x in [-.65,1.92]:
 box(x,-2.456,1.68,.76,.072,.99,wood);box(x,-2.412,1.68,.71,.02,.94,cream)
 cyl(x,-2.392,1.81,.223,.01,leather if x<0 else green,(pi/2,0,0));box(x,-2.38,1.48,.45,.012,.16,olive if x else wood)
b.ops.object.camera_add();cam=b.context.object;s.camera=cam;cam.data.clip_start=.03
def key(f,pos,target,lens):
 cam.location=pos;cam.rotation_euler=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler();cam.data.lens=lens
 for prop in ['location','rotation_euler']:cam.keyframe_insert(data_path=prop,frame=f)
 cam.data.keyframe_insert(data_path='lens',frame=f)
key(1,(-2.6,-1.87,1.55),(.12,1.26,1.47),18)
key(120,(0,-1.72,1.58),(0,1.74,1.46),17)
key(121,(.18,.32,1.32),(2.16,-1.74,1.16),20)
key(240,(1.02,.52,1.32),(2.12,-1.75,1.16),19)
b.ops.object.camera_add(location=(-.48,.5,1.25))
desk_cam=b.context.object
desk_cam.name='Стойка администратора'
desk_cam.rotation_euler=(Vector((-.38,-1.6,1.02))-desk_cam.location).to_track_quat('-Z','Y').to_euler()
desk_cam.data.lens=23
s.camera=cam
s.frame_end=240;s.frame_set(1)
s.render.filepath='//frames/';b.ops.file.pack_all();b.ops.wm.save_as_mainfile(filepath=os.path.abspath('buro.blend'))
