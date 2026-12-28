"""Extreme face flight previz. Units: build in head-cm (x right in frame, y up, z towards camera), exported to Blender metres."""
import bpy, numpy as np, sys, json, math, os
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from scipy.interpolate import Akima1DInterpolator
from scipy.ndimage import gaussian_filter1d
HERE=os.path.dirname(os.path.abspath(__file__)); OBJ=os.path.join(HERE,'ict/head_master.obj')
if not os.path.exists(OBJ):   # ICT-FaceKit, MIT licence, (c) 2020 USC Institute for Creative Technologies
    import urllib.request; os.makedirs(os.path.dirname(OBJ),exist_ok=True)
    urllib.request.urlretrieve('https://raw.githubusercontent.com/ICT-VGL/ICT-FaceKit/master/FaceXModel/generic_neutral_mesh.obj',OBJ)
# ---- look placeholders: change to match the selfie
C=dict(skin=(.40,.33,.29),lips=(.36,.22,.21),hair=(.035,.028,.025),white=(.72,.72,.70),
       iris=(.17,.095,.045),iris_hi=(.36,.21,.09),iris_lo=(.05,.027,.014),black=(0,0,0))
STUBBLE=True
FPS=24; DUR=28; N=FPS*DUR
rng=np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene
def W(p): p=np.asarray(p,float); return np.stack([p[...,0],-p[...,2],p[...,1]],-1)*.01
def mat(n):
    m=bpy.data.materials.get(n) or bpy.data.materials.new(n); m.diffuse_color=(*C[n],1); m.roughness=1; m.specular_intensity=0; return m
def mesh(name,v,f,mats,idx=None,smooth=False):
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(x) for x in W(v)],[],[list(map(int,q)) for q in f])
    for m in ([mats] if isinstance(mats,str) else mats): me.materials.append(mat(m))
    if idx is not None: me.polygons.foreach_set('material_index',np.asarray(idx,np.int32))
    me.polygons.foreach_set('use_smooth',[smooth]*len(me.polygons)); me.update()
    o=bpy.data.objects.new(name,me); S.collection.objects.link(o); return o
def decimate(o,r):
    m=o.modifiers.new('d','DECIMATE'); m.ratio=r
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data=me
    me.polygons.foreach_set('use_smooth',[False]*len(me.polygons)); return o
def tube(pts,r,n=5):
    pts=np.asarray(pts,float); V=[];F=[]; r=np.broadcast_to(r,len(pts))
    for i,p in enumerate(pts):
        d=pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]; d/=np.linalg.norm(d)
        a=np.cross(d,[.3,.5,.81]); a/=np.linalg.norm(a); b=np.cross(d,a)
        for k in range(n): t=2*np.pi*k/n; V.append(p+r[i]*(a*np.cos(t)+b*np.sin(t)))
    for i in range(len(pts)-1):
        for k in range(n): F.append([i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k])
    F+= [list(range(n))[::-1],[(len(pts)-1)*n+k for k in range(n)]]
    return V,F
def merge(parts):
    V=[];F=[]
    for v,f in parts: b=len(V); V+=list(v); F+=[[i+b for i in q] for q in f]
    return V,F
# ---- head
L=open(OBJ).read().splitlines()
HV=np.array([list(map(float,l.split()[1:4])) for l in L if l.startswith('v ')])[:11248]
HF=[q for q in ([int(t.split('/')[0])-1 for t in l.split()[1:]] for l in L if l.startswith('f ')) if max(q)<11248]
bvh=BVHTree.FromPolygons([Vector(v) for v in HV],HF)
def front(x,y,z0=40):
    h=bvh.ray_cast(Vector((x,y,z0)),Vector((0,0,-1))); return np.array(h[0]),np.array(h[1])
head=decimate(mesh('head',HV,HF,'skin'),.16)
# ---- eyes
EC={'R':np.array([3.13,3.60,7.98]),'L':np.array([-3.13,3.60,7.98])}; ER=1.5; ZI=math.sqrt(ER**2-.6**2)
def wind(r): return .075*np.sin((.6-r)/.4*2*np.pi*.9)
def relief(r,th,amp):
    a=16*(th+np.pi/2-wind(r)); u=(1-np.cos(a))/2           # 0 in the valley at the bottom, 1 on ridges
    env=np.clip((r-.2)/.05,0,1)*np.clip((.6-r)/.04,0,1)
    return amp*(u**.8)*env+ .012*np.clip((r-.2)/.4,0,1) - .02*np.clip((.235-r)/.035,0,1)**2
def eye(k,amp):
    c=EC[k]; nth,nph=36,14; V=[];F=[]
    for i in range(nph+1):
        a=math.asin(.6/ER)+(math.pi*.98-math.asin(.6/ER))*i/nph
        for j in range(nth): t=2*np.pi*j/nth; V.append(c+ER*np.array([math.sin(a)*math.cos(t),math.sin(a)*math.sin(t),math.cos(a)]))
    for i in range(nph):
        for j in range(nth): F.append([i*nth+j,i*nth+(j+1)%nth,(i+1)*nth+(j+1)%nth,(i+1)*nth+j])
    objs=[mesh('ball'+k,V,F,'white')]
    nr,nt=30,16*8; V=[];F=[];M=[]; g=lambda i:.6+(.2-.6)*i/nr
    for i in range(nr+1):
        r=g(i)
        for j in range(nt):
            t=2*np.pi*j/nt+wind(r); h=relief(r,t,amp); h+=rng.uniform(-.2,.12)*max(h-.012,0)
            V.append(c+[r*math.cos(t),r*math.sin(t),ZI+h])
    for i in range(nr):
        for j in range(nt):
            q=[i*nt+j,i*nt+(j+1)%nt,(i+1)*nt+(j+1)%nt,(i+1)*nt+j]; F+= [[q[0],q[1],q[2]],[q[0],q[2],q[3]]]
            for tri in F[-2:]:
                p=np.mean([V[x] for x in q],0)-c; r=np.hypot(p[0],p[1]); h=(p[2]-ZI-.012*(r-.2)/.4)/max(amp,1e-6)
                M.append(2 if (r<.232 or h<.22) else 1 if h>.68 else 0)
    objs.append(mesh('iris'+k,V,F,['iris','iris_hi','iris_lo'],M))
    # black well behind the pupil, starting on the iris inner edge
    inner=np.array(V[nr*nt:]); deep=inner.copy(); deep[:,2]-=1.0
    VV=list(inner)+list(deep)+[c+[0,0,ZI-1.0]]
    FF=[[j,(j+1)%nt,nt+(j+1)%nt,nt+j] for j in range(nt)]+[[nt+j,nt+(j+1)%nt,2*nt] for j in range(nt)]
    objs.append(mesh('well'+k,VV,FF,'black')); return objs
eye('R',.022); eyeL=eye('L',.05)
def ipos(r,th,h): return EC['L']+np.array([r*math.cos(th),r*math.sin(th),ZI+h])
# three strands bridging the valley above the camera
st=[]
for r,sg in((.46,1),(.37,-1),(.285,1)):
    pts=[]
    for u in np.linspace(-1,1,9):
        th=-np.pi/2+wind(r)+u*.42; rr=r+sg*.02*u; pts.append(ipos(rr,th,.066-.018*u*u+.004*math.sin(5*u)))
    st.append(tube(pts,.0022,5))
strands=mesh('strands',*merge(st),'iris_hi')
# eyelid over the eye at frame right
V=[];F=[];nt,na=40,16;RL=1.56
for i in range(1,na+1):
    a=math.radians(78)*i/na
    for j in range(nt): t=2*np.pi*j/nt; V.append([RL*math.sin(a)*math.cos(t),RL*math.sin(a)*math.sin(t),RL*math.cos(a)])
V.append([0,0,RL])
for i in range(na-1):
    for j in range(nt): F.append([i*nt+j,i*nt+(j+1)%nt,(i+1)*nt+(j+1)%nt,(i+1)*nt+j])
F+=[[(j+1)%nt,j,len(V)-1] for j in range(nt)]
lid=mesh('eyelid',V,F,'skin',smooth=True); lid.location=W(EC['R'])
def lidang(t):
    o=math.radians(112); s=lambda u:u*u*(3-2*u)
    if t<12.55 or t>13.03: return o
    if t<12.69: return o*(1-s((t-12.55)/.14))
    if t<12.75: return 0
    return o*s((t-12.75)/.28)
# ---- lips, brows
parts=[]
for y0,hy,hx in((-2.78,.42,2.35),(-3.98,.55,2.1)):
    V=[];F=[];n,m=28,14
    for i in range(m+1):
        a=math.pi*i/m
        for j in range(n):
            t=2*np.pi*j/n; x=hx*math.cos(a); rr=math.sin(a)
            y=y0+hy*rr*math.cos(t)+.10*(x/hx)**2*(-1 if y0>-3.4 else 1)*2.2
            V.append([x,y,front(x,y0)[0][2]-.18+.42*rr*math.sin(t)])
    for i in range(m):
        for j in range(n): F.append([i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j])
    parts.append((V,F))
lips=mesh('lips',*merge(parts),'lips',smooth=True)
bars=[]
for s in(1,-1):
    pts=[front(s*x,y)[0]+[0,0,.08] for x,y in((1.3,5.0),(2.3,5.35),(3.5,5.6),(4.6,5.45),(5.4,5.0))]
    bars.append(tube(pts,[.26,.30,.28,.22,.12],6))
brows=mesh('brows',*merge(bars),'hair')
# ---- hair cap
def hairline(z): return np.interp(z,[-4,0,3,5.5,7.6,9],[-6,-2,3.5,8.2,9.9,10.2])
vn=np.zeros_like(HV)
for q in HF:
    n=np.cross(HV[q[1]]-HV[q[0]],HV[q[2]]-HV[q[0]]); vn[q]+=n
vn/=np.maximum(np.linalg.norm(vn,axis=1,keepdims=True),1e-9)
ok=(HV[:,1]>hairline(HV[:,2]))&((np.abs(HV[:,0])<8.0)|(HV[:,1]>5.6)|(HV[:,2]<-1.5))
cf=[q for q in HF if all(ok[i] for i in q)]; used=sorted({i for q in cf for i in q}); mp={u:i for i,u in enumerate(used)}
capV=HV[used]+vn[used]*.30; cap=decimate(mesh('cap',capV,[[mp[i] for i in q] for q in cf],'hair'),.2)
# ---- flight. (t, position, aim)
def sk(x,y,h):
    p,n=front(x,y); n=n/np.linalg.norm(n); return p+n*h
K=[ # t, pos, aim, roll
(0,   (0,3.6,76),(0,3.3,10),0),(.45,(0,3.55,75.2),(0,3.2,10),0),
(.8,  (.05,0.5,55),(0,1.0,10),0),(1.15,(.1,-6.0,29),(0,-3.2,11),0),(1.45,(.2,-9.9,16.6),(0,-4.4,11.2),0),
(1.7, (.25,-10.3,13.6),(0,-4.2,11.4),0),(2.4,(.35,-8.6,13.3),(.05,-3.8,11.7),-1),
(3.2, sk(.4,-5.9,1.6),(.2,-3.5,11.7),-2),(4.1,sk(.45,-4.1,1.5),(.45,-2.3,11.9),0),
(5.0, sk(.95,-2.5,1.5),(.85,-.5,12.2),4),(5.9,(1.75,-.75,14.0),(.55,1.0,12.4),10),
(6.8, (1.45,.75,14.6),(.3,2.6,11.4),6),(7.8,(.95,2.0,13.75),(.6,4.6,10.6),-4),
(8.8, (1.15,2.95,12.9),(2.2,4.4,9.6),-9),(9.7,(2.05,3.35,12.0),(3.0,3.75,9.4),-6),
(11.0,(3.0,3.55,11.52),(3.13,3.6,9.3),-1),(12.3,(3.13,3.6,11.42),(3.13,3.6,9.3),0),(13.1,(3.12,3.62,11.4),(3.13,3.7,9.3),0),
(14.0,(3.0,4.25,11.6),(2.85,5.9,10.0),0),(15.0,sk(2.7,6.2,1.3),(2.3,8.8,9.4),3),
(16.0,sk(2.2,8.2,1.3),(1.7,10.9,8.6),4),(17.0,sk(1.6,9.9,1.35),(1.0,12.4,7.3),3),
(18.0,sk(1.0,11.3,1.5),(.2,13.5,5.6),0),(18.8,sk(.3,12.5,1.8),(-.8,14.2,4.6),-4),
(19.6,sk(-.6,13.0,3.4),(-1.8,12.9,4.6),-6),(20.3,sk(-1.6,12.6,5.0),(-2.6,9.4,7.6),-5),
(20.9,sk(-2.4,10.2,5.4),(-3.0,6.6,8.6),-3),(21.5,sk(-2.95,6.7,4.4),(-3.12,4.4,9.0),-1),
(22.0,(-3.13,4.1,12.55),(-3.13,3.6,9.36),0)]
iz=EC['L'][2]+ZI
def road(r,h): 
    th=-np.pi/2+wind(r); return ipos(r,th,float(relief(r,th,.05))+h)
K+=[(22.45,(-3.13,3.66,11.0),(-3.13,3.52,iz),0),(22.9,(-3.13,3.50,iz+.72),(-3.13,3.36,iz),0),
(23.3,(-3.12,3.15,iz+.22),(-3.12,3.28,iz),0),(23.55,tuple(road(.522,.085)),tuple(road(.41,.01)),0)]
for t,r,h in((23.8,.50,.036),(24.2,.455,.026),(24.7,.40,.022),(25.2,.345,.020),(25.7,.292,.020),(26.0,.262,.021),(26.2,.243,.022)):
    K.append((t,tuple(road(r,h)),tuple(road(max(r-.085,.2),.010 if r>.3 else -.012)),0))
K+=[(26.5,(-3.13,3.6-.232,iz+.030),(-3.13,3.50,iz-.055),0),(26.7,(-3.13,3.6-.19,iz+.022),(-3.13,3.535,iz-.12),0),(26.9,(-3.13,3.6-.12,iz-.02),(-3.13,3.57,iz-.5),0),
(27.3,(-3.13,3.59,iz-.5),(-3.13,3.6,iz-.98),0),(28.0,(-3.13,3.6,iz-.6),(-3.13,3.6,iz-.98),0)]
T=np.arange(N)/FPS; kt=[k[0] for k in K]
def curve(i): return Akima1DInterpolator(kt,np.array([k[i] for k in K],float),method='makima')(T)
P,A,R=curve(1),curve(2),curve(3)
R+=np.interp(T,[23.7,24.3,24.7,25.2,25.7,26.2],[0,6,-6,6,-4,0])
# soft smoothing on the face part only, blended so both ends stay exact
w=np.clip((T-1.7)/.5,0,1)*np.clip((21.9-T)/.6,0,1)
def sm(X,s): Y=gaussian_filter1d(X,s,axis=0,mode='nearest'); ww=w if X.ndim==1 else w[:,None]; return X*(1-ww)+Y*ww
R=gaussian_filter1d(R,3)
target=np.interp(T,[1.7,3.2,5,7,9.7,13.2,14.6,15,17,18.4,19.2,20.3,21.4],[4,1.6,1.5,1.75,2,2,1.4,1.3,1.35,1.6,2.6,5,4.5])
def clr(p): h=bvh.find_nearest(Vector(p)); return np.array(h[0]),h[3]
for it in range(6):
    if it<5:
        for i in np.where((T>=1.7)&(T<=21.4))[0]:
            if 9.2<T[i]<14.2: continue   # eye hold: height is to the eyeball
            q,d=clr(P[i]); P[i]=q+(P[i]-q)/d*(d+.7*(target[i]-d))
    P=sm(P,7)
A=sm(A,7)
def eyed(p,k): return abs(np.linalg.norm(np.asarray(p)-EC[k])-ER)
H=np.array([min(clr(p)[1],eyed(p,'R'),eyed(p,'L')) for p in P])
for i in range(N):
    if T[i]>=22.9:
        d=P[i]-EC['L']; r=np.hypot(d[0],d[1]); H[i]=d[2]-ZI-float(relief(r,math.atan2(d[1],d[0]),.05)) if r>.2 else (d[2]-ZI if d[2]>ZI else np.nan)
# ---- sticks, cleared around the path
path=P[(T>1.2)&(T<22)]
def near(a,b): 
    s=a+(b-a)*np.linspace(0,1,8)[:,None]; return np.linalg.norm(path[:,None]-s[None],axis=2).min()
parts=[];nst=0
while STUBBLE and nst<190:
    x,y=rng.uniform(-6,6),rng.uniform(-8.1,-4.9)
    if abs(x)<1.6 and y>-5.0: continue
    p,n=front(x,y)
    if p.ndim==0 or p[2]<6: continue
    d=n+rng.normal(0,.35,3)+[0,-.35,0]; d/=np.linalg.norm(d); e=p+d*rng.uniform(.18,.34)
    nst+=1
    if near(p,e)>.5: parts.append(tube([p,e],[.022,.014],4))
if parts: mesh('stubble',*merge(parts),'hair')
parts=[];n0=len(capV); w_=np.where(capV[:,1]>9,3.,1.); hair=0; dele=0
capn=vn[used]
for i in rng.choice(n0,600,p=w_/w_.sum()):
    p=capV[i]-capn[i]*.1; n=capn[i]; c=np.array([.55*(1 if p[0]>-1.5 else -1),.25,-.8]); c-=n*c.dot(n); c/=np.linalg.norm(c)+1e-9
    l=rng.uniform(2.2,4.2) if p[1]>9 else rng.uniform(.9,1.7); u=rng.uniform(.35,.8)
    c=c+rng.normal(0,.18,3); a=p+(c*.45+n*u*.75)*l*.5; b=a+(c*.8+n*(.12*u))*l*.5
    if min(near(p,a),near(a,b))<.5: dele+=1; continue
    parts.append(tube([(1-q)**2*p+2*q*(1-q)*a+q*q*b for q in np.linspace(0,1,6)],np.linspace(.05,.012,6),4)); hair+=1
mesh('hair',*merge(parts),'hair')
print('hair kept',hair,'cleared',dele)
# ---- camera
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera=cam
cam.data.sensor_width=36; cam.data.clip_end=2; cam.rotation_mode='QUATERNION'
def smooth01(u): u=np.clip(u,0,1); return u*u*(3-2*u)
prev=None; lens=50+(22-50)*smooth01((T-.45)/1.15)
for i in range(N):
    f=i+1; p=Vector(W(P[i])); d=(Vector(W(A[i]))-p).normalized(); up=Vector((0,0,1))
    r=d.cross(up).normalized(); u=r.cross(d); a=math.radians(R[i]); r2=r*math.cos(a)+u*math.sin(a); u2=r2.cross(d)
    q=Matrix((r2,u2,-d)).transposed().to_quaternion()
    if prev and prev.dot(q)<0: q.negate()
    prev=q; cam.location=p; cam.rotation_quaternion=q; cam.data.lens=lens[i]; cam.data.clip_start=.00015 if T[i]<22 else .00003
    cam.keyframe_insert('location',frame=f); cam.keyframe_insert('rotation_quaternion',frame=f)
    cam.data.keyframe_insert('lens',frame=f); cam.data.keyframe_insert('clip_start',frame=f)
    lid.rotation_euler=(-lidang(T[i]),0,0); lid.keyframe_insert('rotation_euler',frame=f)
for o in(head,lips,brows):   # the lower lid is out of frame once the iris fills it
    for f,h in((1,False),(int(23.05*24)+1,True)): o.hide_render=h; o.keyframe_insert('hide_render',frame=f)
# ---- render settings
S.render.engine='BLENDER_WORKBENCH'; S.render.fps=FPS; S.frame_start=1; S.frame_end=N
S.render.resolution_x,S.render.resolution_y=1280,720
sh=S.display.shading; sh.light='STUDIO'; sh.color_type='MATERIAL'; sh.show_shadows=False; sh.show_cavity=False; sh.show_specular_highlight=False
S.display.render_aa='8'; S.view_settings.view_transform='Standard'
S.world=bpy.data.worlds.new('w'); S.world.color=(.62,.66,.70); 
for t,c in((0,(.62,.66,.70)),(23.0,(.62,.66,.70)),(23.5,C['iris_lo']),(28,C['iris_lo'])): S.world.color=c; S.world.keyframe_insert('color',frame=int(t*FPS)+1)
S.render.image_settings.file_format='PNG'
step=np.linalg.norm(np.diff(P,axis=0),axis=1)*FPS
json.dump(dict(H=[None if np.isnan(h) else float(h) for h in H],speed=step.tolist(),target=target.tolist()),open(HERE+'/out/path.json','w'))
for a,b in((1.7,3.2),(3.2,5),(5,9.7),(9.7,14),(14,17),(17,20.3),(20.3,22)):
    m=(T>=a)&(T<b); print(f'{a}-{b}s height {H[m].min():.2f}..{H[m].max():.2f} cm  speed {step[m[:-1]].min():.2f}..{step[m[:-1]].max():.2f} cm/s')
m=(T>=23.8)&(T<26.2); print('valley height mm',np.nanmin(H[m])*10,np.nanmax(H[m])*10)
bpy.ops.wm.save_as_mainfile(filepath=HERE+'/out/face_flight.blend')
fr=sys.argv[1]
frames=range(1,N+1) if fr=='all' else [int(round(float(x)*FPS))+1 for x in fr.split(',')]
os.makedirs(HERE+'/fr',exist_ok=True)
for f in frames:
    S.frame_set(min(f,N)); S.render.filepath=f'{HERE}/fr/{min(f,N):04d}.png'; bpy.ops.render.render(write_still=True)
