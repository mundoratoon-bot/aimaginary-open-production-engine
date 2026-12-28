import cv2, numpy as np, json, functools, os
from PIL import Image, ImageDraw, ImageFont
cv2.setNumThreads(1)
HERE=os.path.dirname(os.path.abspath(__file__))
W,H,FPS,BEAT=1920,1080,24,9
RED=(20,28,255); BLUE=(255,60,0); WHITE=(255,255,255); BLACK=(8,6,6); CREAM=(226,240,250); YEL=(0,225,255)
F=lambda n:f'{HERE}/fonts/{n}-Regular.ttf'
ANT,DELA,PRO=F('Anton'),F('DelaGothicOne'),F('ProtestStrike')
# ---------- easing
clamp=lambda x,a=0.,b=1.:max(a,min(b,x))
def out_expo(x): x=clamp(x); return 1-2**(-10*x) if x<1 else 1.
def out_back(x,s=2.2): x=clamp(x)-1; return 1+(s+1)*x**3+s*x*x
def in_expo(x): x=clamp(x); return 2**(10*x-10) if x>0 else 0.
lerp=lambda a,b,t:a+(b-a)*t
def rnd(*k): return np.random.default_rng(abs(hash(k))%2**32) if all(isinstance(i,int) for i in k) else np.random.default_rng(sum((i+1)*ord(c) for i,c in enumerate(str(k))))
# ---------- footage
@functools.lru_cache(maxsize=40)
def clip(n,t0,cnt):
    c=cv2.VideoCapture(f'{HERE}/src/{n}.mp4'); c.set(cv2.CAP_PROP_POS_FRAMES,int(round(t0*24))); o=[]
    for _ in range(cnt):
        ok,f=c.read()
        if not ok: break
        h,w=f.shape[:2]; k=max(W/w,H/h); f=cv2.resize(f,None,fx=k,fy=k,interpolation=cv2.INTER_LANCZOS4)
        y,x=(f.shape[0]-H)//2,(f.shape[1]-W)//2; f=f[y:y+H,x:x+W]
        g=cv2.GaussianBlur(f,(0,0),2.2); f=cv2.addWeighted(f,1.7,g,-.7,0)
        o.append(f)
    return o
def shot(n,t0,i,speed=1.,cnt=30):
    L=clip(n,t0,cnt); return L[min(int(i*speed),len(L)-1)].astype(np.float32)
def matte(n,t0,i,speed=1.):
    k=int(round(t0*24))+int(i*speed); p=f'{HERE}/mattes/{n}_{k:04d}.png'
    while not os.path.exists(p) and k>0: k-=1; p=f'{HERE}/mattes/{n}_{k:04d}.png'
    return cv2.imread(p,0).astype(np.float32)/255
def cam(img,z=1.,x=0.,y=0.,r=0.,border=cv2.BORDER_REFLECT):
    M=cv2.getRotationMatrix2D((W/2,H/2),r,z); M[:,2]+=(x,y)
    return cv2.warpAffine(img,M,(W,H),flags=cv2.INTER_LINEAR,borderMode=border)
def grade(img,con=1.15,sat=1.2,gain=1.,tint=None):
    g=img.mean(2,keepdims=True); o=g+(img-g)*sat; o=(o-118)*con+118; o*=gain
    if tint is not None: o*=np.array(tint,np.float32)/255
    return np.clip(o,0,255).astype(np.float32)
def lum(img): return img@np.array([.114,.587,.299],np.float32)
def duo(img,dark,light,con=1.5):
    l=np.clip((lum(img)/255-.35)*con+.4,0,1)[...,None]; return (np.array(dark,np.float32)*(1-l)+np.array(light,np.float32)*l).astype(np.float32)
YY,XX=np.mgrid[0:H,0:W].astype(np.float32)
def halftone(img,ink,cell=12,ang=.4,gain=1.,floor=0.):
    l=lum(img)/255; c,s=np.cos(ang),np.sin(ang); u=(XX*c+YY*s)/cell; v=(-XX*s+YY*c)/cell
    d=np.hypot(u-np.floor(u)-.5,v-np.floor(v)-.5); r=(1-l)*.72*gain+floor
    return np.clip((r-d)*cell*.7,0,1)
# ---------- drawing
def fill(c): return np.full((H,W,3),c,np.float32)
def blend(dst,src,a):
    a=a[...,None] if np.ndim(a)==2 else a; return dst*(1-a)+src*a
def _prem(s): 
    s=s.astype(np.float32); s=s.copy(); s[...,:3]*=s[...,3:]/255; return s
def proj(sp,x,y,sc,rz=0,rx=0,ry=0,skx=0,fov=1500,sy=1.,anchor=(.5,.5)):
    h,w=sp.shape[:2]; P=np.array([[0,0],[w,0],[w,h],[0,h]],float)-[w*anchor[0],h*anchor[1]]
    P*=[sc,sc*sy]; P[:,0]-=P[:,1]*skx
    a,b,c=np.radians([rx,ry,rz]); p=np.c_[P,np.zeros(4)]
    Rz=np.array([[np.cos(c),-np.sin(c),0],[np.sin(c),np.cos(c),0],[0,0,1]])
    Rx=np.array([[1,0,0],[0,np.cos(a),-np.sin(a)],[0,np.sin(a),np.cos(a)]]); Ry=np.array([[np.cos(b),0,np.sin(b)],[0,1,0],[-np.sin(b),0,np.cos(b)]])
    p=p@(Ry@Rx@Rz).T; k=fov/np.maximum(fov+p[:,2],80); q=p[:,:2]*k[:,None]+[x,y]
    return cv2.getPerspectiveTransform(np.array([[0,0],[w,0],[w,h],[0,h]],np.float32),q.astype(np.float32))
def layer(sp,poses,pre=False):
    """average several poses = true motion blur. returns premultiplied BGRA float"""
    s=sp if pre else _prem(sp); acc=None
    for p in poses:
        l=cv2.warpPerspective(s,proj(sp,**p),(W,H),flags=cv2.INTER_AREA if p['sc']<.5 else cv2.INTER_LINEAR)
        acc=l if acc is None else acc+l
    return acc/len(poses)
def over(dst,l,op=1.): return dst*(1-l[...,3:]/255*op)+l[...,:3]*op
def put(dst,sp,fn,f,n=5,op=1.,shadow=0,mask=None):
    """fn(time in frames)->pose dict ; shutter 180"""
    l=layer(sp,[fn(f+ (i/n)*.6) for i in range(n)])
    if mask is not None: l=l*mask[...,None]
    if shadow:
        a=cv2.warpAffine(l[...,3],np.float32([[1,0,shadow],[0,1,shadow]]),(W,H)); dst=dst*(1-(a/255*.75*op)[...,None])
    return over(dst,l,op)
# ---------- type: same DNA as the logo (dry-brush cuts, halftone, slashes, black plate, cream rim)
@functools.lru_cache(maxsize=80)
def word(txt,col=RED,size=420,font=ANT,shear=.2,plate=16,rim=7,half=True,cuts=26,seed=1,track=0,plain=False):
    ft=ImageFont.truetype(font,size); pad=int(size*.3)
    xs=[];x=0
    for ch in txt: xs.append(x); x+=ft.getlength(ch)+track
    asc,desc=ft.getmetrics(); h=asc+desc+2*pad; w=int(x+2*pad+h*abs(shear))
    im=Image.new('L',(w,h),0); d=ImageDraw.Draw(im)
    for ch,xx in zip(txt,xs): d.text((pad+xx,pad),ch,font=ft,fill=255)
    m=np.array(im); M=np.float32([[1,-shear,shear*h],[0,1,0]]); m=cv2.warpAffine(m,M,(w,h),flags=cv2.INTER_CUBIC)
    r=np.random.default_rng(seed+len(txt)*7)
    ys,xs_=np.where(m>128); y0,y1,x0,x1=ys.min(),ys.max(),xs_.min(),xs_.max()
    if cuts:
        cs,_=cv2.findContours((m>128).astype(np.uint8),cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); pts=np.concatenate(cs)[:,0]
        n=int(cuts*len(txt)*.55)
        for i in range(n):
            px,py=pts[r.integers(len(pts))]; L=r.uniform(.05,.17)*size; t=r.uniform(.006,.018)*size; an=np.radians(r.uniform(-34,-18)) if r.random()<.75 else np.radians(-68)
            dx,dy=np.cos(an),np.sin(an); s=r.choice([-1,1])
            tri=np.array([[px-dy*t,py+dx*t],[px+dy*t,py-dx*t],[px+s*dx*L,py+s*dy*L]]).astype(np.int32)
            cv2.fillPoly(m,[tri],0 if r.random()<.62 else 255,cv2.LINE_AA)
    a=m.astype(np.float32)/255; c=np.zeros((h,w,3),np.float32); c[:]=col
    yy,xx=np.mgrid[0:h,0:w].astype(np.float32); v=(yy-y0)/(y1-y0+1)
    if half:
        cell=max(7,size/46); u_,v_=(xx+yy)/cell/1.414,(xx-yy)/cell/1.414; dd=np.hypot(u_%1-.5,v_%1-.5)
        k=np.clip(((v-.5)*1.05-dd)*cell*.8,0,1)*.88; c=c*(1-k[...,None])
    if not plain and col!=WHITE:
        # white slash highlights, upper-left of glyphs
        hl=np.zeros((h,w),np.uint8); er=cv2.erode(m,np.ones((int(size*.035)|1,)*2))
        for i in range(int(len(txt)*2.2)):
            px=int(r.uniform(x0,x1)); py=int(lerp(y0,y1,r.uniform(.05,.42))); L=r.uniform(.1,.22)*size; t=.012*size
            an=np.radians(-20); dx,dy=np.cos(an),np.sin(an)
            cv2.fillPoly(hl,[np.array([[px-dx*L*.5,py-dy*L*.5],[px-dy*t,py+dx*t],[px+dx*L,py+dy*L],[px+dy*t,py-dx*t]]).astype(np.int32)],255,cv2.LINE_AA)
        k=(np.minimum(hl,er)/255.)[...,None]; c=c*(1-k)+255*k
    if plain: out=np.dstack([c,a*255])
    else:
        dt=cv2.distanceTransform((m<128).astype(np.uint8),cv2.DIST_L2,5); A=np.clip(plate+rim-dt,0,1); kr=np.clip(dt-plate,0,1)[...,None]
        c=c*a[...,None]; c=c*(1-kr)+np.array(CREAM,np.float32)*kr; out=np.dstack([c,A*255])
    ys,xs_=np.where(out[...,3]>0); return out[ys.min():ys.max()+1,xs_.min():xs_.max()+1].clip(0,255).astype(np.uint8)
@functools.lru_cache(maxsize=60)
def outline(txt,col=WHITE,size=420,font=ANT,shear=.2,t=5):
    s=word(txt,WHITE,size,font,shear,plain=True,half=False,cuts=0); m=cv2.copyMakeBorder(s[...,3],12,12,12,12,cv2.BORDER_CONSTANT)
    e=cv2.dilate(m,np.ones((t,t)))-cv2.erode(m,np.ones((t,t))); o=np.zeros(m.shape+(4,),np.uint8); o[...,:3]=col; o[...,3]=e; return o
# ---------- fx
def speedlines(seed,cx=W/2,cy=H/2,n=130,r0=.45,col=WHITE,wmax=.012):
    r=np.random.default_rng(seed); m=np.zeros((H,W),np.uint8); R=1300
    for i in range(n):
        a=r.uniform(0,2*np.pi); w=r.uniform(.002,wmax); q=r.uniform(r0,r0+.45)*760
        p=np.array([[cx+np.cos(a)*q,cy+np.sin(a)*q],[cx+np.cos(a-w)*R,cy+np.sin(a-w)*R],[cx+np.cos(a+w)*R,cy+np.sin(a+w)*R]])
        cv2.fillPoly(m,[p.astype(np.int32)],255,cv2.LINE_AA)
    return m.astype(np.float32)/255
def burst(seed,cx,cy,r1,r2,n=22):
    r=np.random.default_rng(seed); P=[]
    for i in range(n*2):
        a=(i+r.uniform(-.3,.3))*np.pi/n; q=(r2 if i%2==0 else r1)*r.uniform(.7,1.15); P.append([cx+np.cos(a)*q,cy+np.sin(a)*q])
    m=np.zeros((H,W),np.uint8); cv2.fillPoly(m,[np.array(P).astype(np.int32)],255,cv2.LINE_AA); return m.astype(np.float32)/255
def ring(cx,cy,r,t):
    d=np.abs(np.hypot(XX-cx,YY-cy)-r); return np.clip((t-d)/max(t*.35,1),0,1)
def zoomblur(img,s,cx=W/2,cy=H/2,n=7):
    if s<=.002: return img
    sm=cv2.resize(img,(W//2,H//2),interpolation=cv2.INTER_AREA); o=np.zeros_like(sm)
    for i in range(n):
        z=1+s*i/(n-1); M=np.float32([[z,0,cx/2*(1-z)],[0,z,cy/2*(1-z)]]); o+=cv2.warpAffine(sm,M,(W//2,H//2),borderMode=cv2.BORDER_REFLECT)
    return cv2.resize(o/n,(W,H))
def dirblur(img,L,ang=0):
    L=int(L)
    if L<3: return img
    k=np.zeros((L,L),np.float32); c=(L-1)/2; dx,dy=np.cos(ang)*c,np.sin(ang)*c
    cv2.line(k,(int(c-dx),int(c-dy)),(int(c+dx),int(c+dy)),1,1); return cv2.filter2D(img,-1,k/k.sum(),borderType=cv2.BORDER_REFLECT)
def rgbsplit(img,d,ang=0.):
    if abs(d)<.5: return img
    o=img.copy(); M=lambda s:np.float32([[1,0,s*d*np.cos(ang)],[0,1,s*d*np.sin(ang)]])
    o[...,2]=cv2.warpAffine(img[...,2],M(1),(W,H),borderMode=cv2.BORDER_REFLECT); o[...,0]=cv2.warpAffine(img[...,0],M(-1),(W,H),borderMode=cv2.BORDER_REFLECT); return o
def bulge(img,k,cx=W/2,cy=H/2,R=900):
    dx,dy=XX-cx,YY-cy; r=np.hypot(dx,dy)/R; s=1-k*np.clip(1-r,0,1)**2
    return cv2.remap(img,(cx+dx*s).astype(np.float32),(cy+dy*s).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REFLECT)
def glitch(img,seed,amt=60,n=14):
    r=np.random.default_rng(seed); o=img.copy()
    for i in range(n):
        y=r.integers(0,H-10); h=int(r.integers(6,70)); o[y:y+h]=np.roll(o[y:y+h],int(r.normal(0,amt)),1)
    return o
def bloom(img,th=200,k=.35,s=22):
    sm=cv2.resize(img,(W//4,H//4),interpolation=cv2.INTER_AREA); b=np.clip(sm-th,0,None)*2.5; b=cv2.GaussianBlur(b,(0,0),s/4)+cv2.GaussianBlur(b,(0,0),s/1.3)*.7
    return img+cv2.resize(b,(W,H))*k
_v=1-.38*np.clip(np.hypot((XX-W/2)/W,(YY-H/2)/H)*1.45-.35,0,1)[...,None]
_gr=[np.random.default_rng(i).normal(0,5.5,(H//2,W//2)).astype(np.float32) for i in range(5)]
def finish(img,f,shake=0,flash=0,ca=2,vig=True,seed=0):
    if shake>.4:
        r=np.random.default_rng(f*13+5); a=r.uniform(0,2*np.pi); img=cam(img,1.03,np.cos(a)*shake,np.sin(a)*shake,r.normal(0,shake*.02))
        img=dirblur(img,shake*.55,a)
    img=rgbsplit(img,ca); img=bloom(img)
    if vig: img=img*_v
    img=img+cv2.resize(_gr[f%5],(W,H),interpolation=cv2.INTER_LINEAR)[...,None]
    if flash>0: img=img*(1-flash)+255*flash
    return np.clip(img,0,255).astype(np.uint8)
