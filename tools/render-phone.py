import bpy,json,base64,sys,numpy as np,math
from mathutils import Matrix,Euler
ROT=Euler((math.radians(-2.5),0,math.radians(float(sys.argv[4]))),'XYZ').to_matrix().to_4x4()
OUT,SC,SPP=sys.argv[1],float(sys.argv[2]),int(sys.argv[3])
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
b=json.load(open('/home/claude/cad-5637/built.json'));dec=lambda s,t:np.frombuffer(base64.b64decode(s),t)
def mat(n,c,metal=0,rough=.4,coat=0,aniso=0,spec=.5):
    m=bpy.data.materials.new(n);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough;p.inputs['Coat Weight'].default_value=coat;p.inputs['Coat Roughness'].default_value=.03;p.inputs['Anisotropic'].default_value=aniso;p.inputs['Specular IOR Level'].default_value=spec;return m
M={'metal':mat('metal',(.8,.805,.82),1,.2),'glass':mat('glass',(.0025,.0025,.003),0,.08,0,0,.045),'screen':mat('screen',(.002,.002,.003),0,.2,0,0,.02),'orange':mat('orange',(1,.13,.012),0,.38,.3),'dark':mat('dark',(.01,.01,.012),0,.6),'gap':mat('gap',(.35,.36,.38),0,.5)}
def pick(n):
    n=n.lower()
    if 'screen' in n:return 'screen'
    if 'orange' in n or 'signature' in n or 'accent' in n or 'action' in n:return 'orange'
    if 'ear' in n or 'slit' in n or 'grille' in n or 'hole' in n or 'port' in n or 'camera' in n or 'lens' in n:return 'dark'
    if 'break' in n or 'insul' in n:return 'gap'
    if 'glass' in n or 'cover' in n or 'back' in n:return 'glass'
    return 'metal'
for x in b['bodies']:
    n=x['id'].split('#')[-1];s=b['shapes'][x['shape']];P=dec(s['positions'],'<f4').reshape(-1,3).astype(float);N=dec(s['normals'],'<f4').reshape(-1,3).astype(float);I=dec(s['indices'],'<u4').reshape(-1,3)
    X=np.array(x['matrix']).reshape(4,4).T;P=P@X[:3,:3].T+X[:3,3];N=N@X[:3,:3].T
    me=bpy.data.meshes.new(n);me.from_pydata((P/10).tolist(),[],I.tolist());me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.update();me.normals_split_custom_set_from_vertices((N/np.maximum(1e-9,np.linalg.norm(N,axis=1))[:,None]).tolist())
    o=bpy.data.objects.new(n,me);S.collection.objects.link(o);o.matrix_world=ROT;k=pick(n);me.materials.append(M[k]);print(n,k,len(I),P.min(0).round(2),P.max(0).round(2))
# units: cm. front plane y=-.43
Wm,Hm=660*.017,1114*.017;D=52;fy=0
c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co;co.location=(0,fy-D,0);co.rotation_euler=(math.pi/2,0,0);c.sensor_fit='VERTICAL';c.sensor_height=24;c.lens=24*D/Hm;c.clip_end=500
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,2.4,0),rotation=(math.pi/2,0,0));w=bpy.context.object;w.is_shadow_catcher=True
def area(loc,rot,sx,sy,e,col=(1,1,1)):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=sx;l.size_y=sy;l.energy=e;l.color=col;o=bpy.data.objects.new('a',l);S.collection.objects.link(o);o.location=loc;o.rotation_euler=[math.radians(r) for r in rot]
from mathutils import Vector
def aim(loc,sx,sy,e,col=(1,1,1),to=(0,0,0)):
    r=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler();area(loc,[math.degrees(a) for a in r],sx,sy,e,col)
aim((-20,-22,30),14,14,9000,(1,.97,.93),(0,2,0))
aim((26,-6,4),5,40,3000,(.86,.92,1));aim((-26,-4,-4),4,36,2600);aim((40,-14,6),10,34,5200,(.95,.97,1));aim((0,-6,32),30,4,2600)
# what the front of the metal looks at: a tall soft panel beside the camera, brighter at the top
for k,(z,e) in enumerate([(36,5200),(12,2300),(-10,900),(-36,2600)]): aim((-14,-78,z),52,16,e*1.6,(.97,.98,1))
S.world=bpy.data.worlds.new('w');S.world.use_nodes=True;S.world.node_tree.nodes['Background'].inputs[0].default_value=(.5,.55,.65,1);S.world.node_tree.nodes['Background'].inputs[1].default_value=.35

from bpy_extras.object_utils import world_to_camera_view as W2
S.render.resolution_x=660;S.render.resolution_y=1114;bpy.context.view_layer.update()
q=[]
for x,z in [(-3.315,7.174),(3.315,7.174),(3.315,-7.174),(-3.315,-7.174)]:
    v=W2(S,co,ROT@Vector((x,-.455,z)));q.append([v.x*660-330,(1-v.y)*1114-557])
A=[];B=[]
for (x,y),(u,v) in zip([(0,0),(390,0),(390,844),(0,844)],q):
    A+=[[x,y,1,0,0,0,-u*x,-u*y],[0,0,0,x,y,1,-v*x,-v*y]];B+=[u,v]
h=np.linalg.solve(np.array(A),np.array(B));m=[h[0],h[3],0,h[6],h[1],h[4],0,h[7],0,0,1,0,h[2],h[5],0,1]
open('/tmp/m3d.txt','w').write('matrix3d('+','.join(f'{x:.8g}' for x in m)+')');print('QUAD',np.round(q,1).tolist())
r=S.render;r.engine='CYCLES';S.cycles.samples=SPP;S.cycles.use_denoising=True;r.film_transparent=True;r.resolution_x=round(660*SC);r.resolution_y=round(1114*SC);r.image_settings.file_format='PNG';r.image_settings.color_mode='RGBA';S.view_settings.view_transform='AgX';r.filepath=OUT;r.threads_mode='FIXED';r.threads=2
bpy.ops.render.render(write_still=True)
