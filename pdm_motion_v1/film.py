import sys,os
from engine import *
from concurrent.futures import ProcessPoolExecutor
ORG=(0,110,255); CYA=(255,215,60); VIO=(255,40,150)
hit=lambda i,a=1.,k=.42:a*np.exp(-i*k)          # decay after impact
def slam(i,z0=5.,z1=1.,d=3.,drift=.012): return (lerp(z0,z1,out_expo(i/d)) if i<d else z1)*(1+drift*max(i-d,0)/3)
def fit(s,w,h=9999): return min(w/s.shape[1],h/s.shape[0])
def bgcut(im,i,a=0,L=150):
    return dirblur(im,L*hit(i,1,1.1),a) if i<3 else im
# 1 ----------------------------------------------------------------
def s_quien(i):
    b=grade(cam(shot('47',10.12,i),1.12+.02*i),1.2,1.25); b=zoomblur(b,.22*hit(i)+.02); b=blend(b,fill(WHITE),speedlines(i//2,n=90,r0=.75)*.55)
    s=word('¿QUIÉN',WHITE,seed=3); k=fit(s,1330)
    b=put(b,s,lambda t:dict(x=960,y=685,sc=k*slam(t+1.2,3.2,d=3),rz=-6+hit(t,-9),rx=-14),i,shadow=16)
    return finish(b,i,shake=hit(i,34),flash=hit(i,.45,1.2),ca=3+hit(i,16))
# 2 ----------------------------------------------------------------
def s_cae(i):
    b=grade(cam(shot('43',7.35,i,1.4),1.15,r=-4+i*.4),1.2,1.2); b=bgcut(b,i,np.pi/2); b=blend(b,fill(BLACK),speedlines(3+i//2,cx=960,cy=-200,n=120,r0=.6)*.75)
    for j,(c,x,r) in enumerate(zip('CAE',(430,960,1480),(-14,5,17))):
        s=word(c,RED,620,seed=5+j)
        def P(t,j=j,x=x,r=r):
            q=t-j*1.3; 
            if q<2.4: return dict(x=x,y=lerp(-700,640,clamp(q/2.4)**2) if q>0 else -900,sc=1.05,rz=r*2.4)
            v=q-2.4; return dict(x=x,y=640-90*np.exp(-v*.5)*abs(np.sin(v*1.0)),sc=1.05,rz=r*(1-.8*out_expo(v/5)))
        b=put(b,s,P,i,shadow=20)
    sh=max(hit(abs(i-2.4-j*1.3) if i>=2.4+j*1.3 else 99,26,.7) for j in range(3))
    return finish(b,i,shake=sh,ca=3+sh*.4)
# 3 ----------------------------------------------------------------
def s_primero(i):
    b=grade(cam(shot('33',2.96,max(i-1,0),1.0),1.08+.012*i),1.2,1.3); b=zoomblur(b,.3*hit(i)+(.03*(i-11) if i>11 else 0))
    b=blend(b,fill(WHITE),speedlines(20+i//2,n=80,r0=.8)*.5)
    s=word('PRIMERO?',BLUE,seed=11); k=fit(s,1780)
    for e in (3,2,1):   # echo trail
        o=outline('PRIMERO?',WHITE,t=7); b=put(b,o,lambda t,e=e:dict(x=960,y=560-e*78*out_expo(t/7),sc=k*slam(t-e*.5,.2,d=4),rz=-6,ry=-16+t*.8),i,1,op=(.75-.2*e)*(i<13))
    qx,qy=1655,530
    def P(t):
        z=1.; 
        if t>11.5: z=1+(t-11.5)**2.55*.13
        X,Y=960+(qx-960)*(1-z),565+(qy-565)*(1-z)
        c=clamp((t-11.5)/5); return dict(x=X+(960-qx)*c*1.0,y=Y+(540-qy)*c,sc=k*slam(t,.15,d=4)*z,rz=-6,ry=-16+t*.8+ (t>11.5)*(t-11.5)*1.4)
    b=put(b,s,P,i,6,shadow=16*(i<12))
    return finish(b,i,shake=hit(i-1 if i else 0,24),flash=hit(i,.35,1.3)+(max(i-15,0)*.22),ca=3+hit(i,14)+(max(i-11,0)*3))
# 4 ---------------------------------------------------------------- flag quarters
STAR=[(np.cos(-np.pi/2+j*np.pi/5)*(1 if j%2==0 else .4),np.sin(-np.pi/2+j*np.pi/5)*(1 if j%2==0 else .4)) for j in range(10)]
def star(cx,cy,r,rot):
    m=np.zeros((H,W),np.uint8); c,s=np.cos(rot),np.sin(rot); cv2.fillPoly(m,[np.array([[cx+(x*c-y*s)*r,cy+(x*s+y*c)*r] for x,y in STAR]).astype(np.int32)],255,cv2.LINE_AA); return m/255.
def s_panama(i):
    q=[('14',12.6),('6b',0),('5',3.6),('15',8.2)]
    src=[shot('58',.95,i),shot('48',2.6,i),shot('07',3.4,i),shot('26',5.7,i)]
    duos=[((210,205,200),(255,255,255)),((10,10,120),(40,60,255)),((120,20,0),(255,90,20)),((205,205,210),(255,255,255))]
    b=fill(BLACK); g=8
    for j in range(4):
        x0,y0=(j%2)*960,(j//2)*540; e=out_expo((i-j*.7+.8)/5); dx=(1-e)*(-1100 if j%2==0 else 1100)*(j in(0,3)); dy=(1-e)*(-650 if j<2 else 650)*(j in(1,2))
        p=cv2.resize(src[j],(960,540),interpolation=cv2.INTER_AREA); big=cv2.resize(p,(W,H)) 
        l=halftone(np.clip(big*1.6,0,255),None,14,gain=1.05)[::2,::2]; 
        d,lg=duos[j]; dk={0:(150,140,135),1:(8,8,70),2:(70,10,0),3:(150,140,135)}[j]
        t=np.array(lg,np.float32)*(1-l[...,None])+np.array(dk,np.float32)*l[...,None]
        X,Y=int(x0+dx),int(y0+dy); xa,xb=max(X+g//2,0),min(X+960-g//2,W); ya,yb=max(Y+g//2,0),min(Y+540-g//2,H)
        if xb>xa and yb>ya: b[ya:yb,xa:xb]=t[ya-Y:yb-Y,xa-X:xb-X]
    for (cx,cy,c) in ((480,250,BLUE),(1440,830,RED)):
        r=250*out_back((i-3)/5) if i>=3 else 0
        if r>5: b=blend(b,fill(WHITE),star(cx,cy,r*1.3,i*.03)); b=blend(b,fill(c),star(cx,cy,r,i*.03))
    b=cam(b,1.0+.004*i,r=-1.5+.1*i)
    en=word('EN',WHITE,260,seed=2)
    b=put(b,en,lambda t:dict(x=360+20*t*.3,y=300,sc=slam(t,3),rz=-8),i,shadow=12)
    if i>=4:
        s=word('PANAMÁ',RED,seed=8,cuts=30); k=fit(s,1720)
        b=put(b,s,lambda t:dict(x=970,y=590,sc=k*slam(t-4,4.,d=3),rz=-6+hit(max(t-4,0),7),rx=10-t*.5),i,shadow=22)
    v=hit(i-4,40) if i>=4 else hit(i,12); return finish(b,i,shake=v,flash=hit(i-4,.5,1.2) if i>=4 else 0,ca=2+v*.35)
# 5 ---------------------------------------------------------------- behind subject
def s_nadie(i):
    f=shot('48',.44,i); m=matte('48',.44,i); z=1.05+.012*i; b=duo(f,(60,0,0),(255,90,10),1.6); b=blend(b,fill(BLACK),halftone(f*1.4,None,13)*.5); b=bgcut(cam(b,z,430),i,0,220)
    s=word('NADIE',WHITE,seed=21); k=fit(s,925)
    b=put(b,s,lambda t:dict(x=497+lerp(-1500,0,out_expo(t/4)),y=540,sc=k*1.02,rz=-6),i,6)
    ff=cam(grade(f,1.25,1.25,1.25),z,430); mm=cam(m,z,430,border=cv2.BORDER_CONSTANT); d=cv2.dilate(mm,np.ones((13,13))); b=blend(b,fill(CREAM),np.clip(d*1.3-.15,0,1)); b=blend(b,ff,np.clip(mm*1.3-.1,0,1))
    return finish(b,i,shake=hit(i,12),flash=hit(i,.3,1.4),ca=3+hit(i,22))
# 6 ---------------------------------------------------------------- sword cut
def s_discute(i):
    f=grade(cam(shot('20',9.6,i),1.25),1.25,1.2,1.25); f=bgcut(f,i,0,180)
    s=word('DISCUTE',RED,seed=9); k=fit(s,1700)
    f=put(f,s,lambda t:dict(x=960,y=590,sc=k*slam(t+.5,.3,d=2.5),rz=-5),i,shadow=16)
    if i>=4:
        q=i-4; e=out_expo((q+.6)/5); a=np.radians(-24); n=np.array([np.sin(-a),np.cos(a)]); sd=(XX-960)*n[0]+(YY-560)*n[1]; d=e*70+q*3
        t=np.array([np.cos(a),np.sin(a)])
        up=cv2.warpAffine(f,np.float32([[1,0,t[0]*d*1.5-n[0]*d*.5],[0,1,t[1]*d*1.5-n[1]*d*.5]]),(W,H),borderMode=cv2.BORDER_REFLECT)
        dn=cv2.warpAffine(f,np.float32([[1,0,-t[0]*d*1.5+n[0]*d*.5],[0,1,-t[1]*d*1.5+n[1]*d*.5]]),(W,H),borderMode=cv2.BORDER_REFLECT)
        g=blend(fill(WHITE),fill(BLUE),np.clip((np.abs(sd)-d*.18),0,1)*min(q/2,1)); 
        mu=np.clip(-sd-d*.5,0,1); md=np.clip(sd-d*.5,0,1); f=blend(blend(g,up,mu),dn,md)
        if q==0: f=blend(255-f,fill(WHITE),np.clip(26-np.abs(sd),0,1))
    v=hit(i-4,26) if i>=4 else hit(i,14); return finish(f,i,shake=v*(i!=4),ca=3+v*.5)
# 7 ---------------------------------------------------------------- echo wall
def s_aqui(i):
    f=shot('60',13.92,i,.6); b=cam(duo(f,(0,0,20),(30,40,255),1.8),1.1+.03*i); b=zoomblur(b,.25*hit(i))
    for r in range(5):
        o=outline('AQUÍ  AQUÍ  AQUÍ  AQUÍ',WHITE,230,t=5) if r%2 else word('AQUÍ  AQUÍ  AQUÍ  AQUÍ',WHITE,230,plain=True,half=False,cuts=8)
        b=put(b,o,lambda t,r=r:dict(x=960+(-1)**r*(t*46-200),y=20+r*262,sc=1.,rz=-8),i,4,op=.9 if r%2 else .22)
    s=word('¡AQUÍ!',RED,520,seed=14); b=put(b,s,lambda t:dict(x=960,y=560,sc=slam(t,6.,1.12,d=3),rz=-8+hit(t,20)),i,6,shadow=26)
    return finish(b,i,shake=hit(i,36),flash=hit(i-2,.4,1.) if i>=2 else 0,ca=3+hit(i,18))
# 8 ---------------------------------------------------------------- collision
def s_pelea(i):
    f=grade(cam(shot('07',3.42,i,.9),1.1+.01*i),1.15,1.3); 
    b=zoomblur(f,.05+(hit(i-4,.35) if i>=4 else 0)); b=blend(b,fill(WHITE),speedlines(40+i//2,n=110,r0=.7)*.6)
    c=out_expo(0); e=clamp(i/4)
    A=word('SE',BLUE,470,seed=31); B=word('PELEA',RED,470,seed=32)
    def pa(t,sgn,home): 
        q=clamp(t/4)**2.4; v=max(t-4,0); return dict(x=lerp(home+sgn*1500,home,q)+sgn*46*np.exp(-v*.5)*np.sin(v*1.3),y=575-sgn*(-22),sc=1.12*(1+.006*v),rz=-6+sgn*5*np.exp(-v*.4))
    b=put(b,A,lambda t:pa(t,-1,390),i,6,shadow=20); b=put(b,B,lambda t:pa(t,1,1230),i,6,shadow=20)
    if i>=4:
        q=i-4
        if q<5: b=blend(b,fill(WHITE),burst(7+q,690,560,90+q*20,(430+q*140),26)*hit(q,1,.55)); b=blend(b,fill(WHITE),ring(690,560,140+q*210,34/(1+q*.5))*.9)
        if q>7: b=glitch(b,q,70,10)
    v=hit(i-4,52) if i>=4 else 5; return finish(b,i,shake=v,flash=hit(i-4,.9,1.3) if i>=4 else 0,ca=3+v*.45)
# 9 ----------------------------------------------------------------
def s_fuego(i):
    f=grade(cam(shot('26',5.72,i,1.1),1.04+.015*i,0,70),1.2,1.35,1.1); org=np.clip((f[...,2]-f[...,0]-55)/50,0,1)*np.clip((YY-440)/110,0,1); org=cv2.GaussianBlur(org.astype(np.float32),(0,0),2)
    b=zoomblur(f,.2*hit(i)); s=word('FUEGO',YEL,seed=41); k=fit(s,1280)
    sp=s.astype(np.float32).copy(); g=np.linspace(0,1,s.shape[0])[:,None]; y=(sp[...,1]>120)&(sp[...,0]<90); sp[...,1]=np.where(y,sp[...,1]*(1-.75*g),sp[...,1])
    b=put(b,sp,lambda t:dict(x=960,y=lerp(1300,315,out_back(t/4,1.4)),sc=k*1.0,rz=-5,rx=-10),i,6)
    b=blend(b,f*1.08,org*.96)
    r=np.random.default_rng(4)
    for j in range(90):
        x=r.uniform(0,W)+np.sin(i*.5+j)*14; yy=(r.uniform(0,H*1.3)-i*r.uniform(25,60))%(H*1.2); cv2.circle(b,(int(x),int(yy)),int(r.integers(2,6)),(60,170,255),-1,cv2.LINE_AA)
    return finish(b,i,shake=hit(i,22),ca=3+hit(i,10))
# 10 --------------------------------------------------------------- shatter
def _vor(n=70):
    r=np.random.default_rng(6); p=np.c_[r.normal(960,480,n),r.normal(560,260,n)]; best=np.full((H,W),1e12,np.float32); lab=np.zeros((H,W),np.uint8)
    for j,(x,y) in enumerate(p.astype(np.float32)):
        d=(XX-x)**2+(YY-y)**2; k=d<best; best[k]=d[k]; lab[k]=j
    return p,lab
VOR=None
def s_hielo(i):
    global VOR
    b=grade(cam(shot('06',.72,i,1.2),1.1+.02*i),1.25,1.3,1.15,(255,235,215)); b=zoomblur(b,.2*hit(i))
    s=word('HIELO',CYA,seed=51); k=fit(s,1620); q=max(i-4,0)
    L=layer(s,[dict(x=960,y=560,sc=k*slam(i+j*.12,.4,d=2.5),rz=-6) for j in range(5)])
    if i<4: b=over(b,L)
    else:
        if VOR is None: VOR=_vor()
        p,lab=VOR; r=np.random.default_rng(9)
        for j in range(len(p)):
            m=lab==j
            if L[...,3][m].max(initial=0)<10: continue
            dx,dy=p[j]-[960,560]; v=r.uniform(.05,.16); a=r.uniform(-16,16)*q; sc=1+.05*q*r.uniform(0,1.6)
            M=cv2.getRotationMatrix2D((float(p[j][0]),float(p[j][1])),a,sc); M[:,2]+=(dx*v*q,dy*v*q+2.4*q*q)
            y0,y1=np.where(m.any(1))[0][[0,-1]]; x0,x1=np.where(m.any(0))[0][[0,-1]]
            P=np.zeros((H,W,4),np.float32); P[y0:y1+1,x0:x1+1]=(L*m[...,None])[y0:y1+1,x0:x1+1]; b=over(b,cv2.warpAffine(P,M,(W,H)))
        e=cv2.Canny((lab*3).astype(np.uint8),1,2).astype(np.float32)/255
        if q<2: b=blend(b,fill(WHITE),cv2.dilate(e,np.ones((3,3)))*(1-q*.4))
    v=hit(q,30) if i>=4 else hit(i,18); return finish(b,i,shake=v,flash=hit(q,.5,1.2) if i>=4 else 0,ca=3+v*.4)
# 11 ---------------------------------------------------------------
BOLT=cv2.imread(f'{HERE}/layers/bolt.png',-1)
def s_rayo(i):
    b=grade(cam(shot('47',5.85,i,1.3),1.12+.015*i,0,60),1.25,1.3); b=zoomblur(b,.18*hit(i))
    if i in(0,1,5): b=duo(b,BLACK,WHITE,3.5) if i!=1 else 255-duo(b,BLACK,WHITE,3.5)
    b=put(b,BOLT,lambda t:dict(x=960,y=lerp(-300,520,out_expo(t/2)),sc=.95,rz=-58,sy=1.5),i,3,op=1 if i in(0,1,2,4,5) else .55)
    s=word('RAYO',WHITE if i%3 else BLUE,560,seed=61); jx,jy=rnd(i,3).normal(0,14*hit(i,1,.15),2)
    b=put(b,s,lambda t:dict(x=960+jx,y=745+jy,sc=1.0*slam(t,2.4,d=2),rz=-7,skx=.12*np.sin(t*2.4)*hit(t)),i,4,shadow=20)
    if i in(1,5): b=255-b
    return finish(b,i,shake=hit(i,34,.3),ca=4+hit(i,20))
# 12 ---------------------------------------------------------------
def s_puno(i):
    f=grade(cam(shot('42',.42,i,1.),1.05+.5*in_expo(1-i/7) ,r=hit(i,-10)),1.3,1.3,1.35); b=zoomblur(f,.45*hit(i))
    b=blend(b,fill(RED),speedlines(70+i//2,cx=880,cy=500,n=120,r0=.75)*.9)
    s=word('PUÑO',RED,600,seed=71); b=put(b,s,lambda t:dict(x=960,y=715,sc=slam(t,9.,.98,d=2.6),rz=-6),i,7,shadow=28)
    b=bulge(b,.75*np.exp(-abs(i-2)*.35)*(1 if i<5 else np.cos((i-5)*1.6)*.7),960,560,1000)
    if 1<i<6: b=blend(b,fill(WHITE),ring(960,560,200+(i-2)*260,30)*.8)
    return finish(b,i,shake=hit(i-2,56) if i>=2 else 4,flash=hit(i-2,.7,1.4) if i>=2 else 0,ca=4+hit(i,22))
# 13-15 ------------------------------------------------------------- slot roll
def s_sin(i,n):
    w=['REGLAS','ÁRBITRO','PIEDAD'][n]; col=[RED,BLUE,RED][n]
    if n==0: f=shot('49',1.42,i,1.3)
    elif n==1: f=shot('47',4.5,i,1.)
    else: f=shot('31',6.12,i)
    z=1.06+.015*i; b=cam(grade(f,1.2,1.25,1.15),z,r=(-1)**n*(2-.25*i)); b=bgcut(b,i,np.pi/2,240)
    if n==2: b=blend(cam(duo(f,(10,0,40),(40,40,255),1.7),z),fill(BLACK),halftone(f*1.5,None,14)*.6); b=cam(b,1.,440)
    si=word('SIN',WHITE,330,seed=81); s=word(w,col,440,seed=82+n); k=fit(s,1500 if n<2 else 1160,560)
    b=put(b,si,lambda t:dict(x=400,y=230,sc=(slam(t,4.) if n==0 else 1+hit(t,.22))*1.0,rz=-7),i,shadow=14)
    b=put(b,s,lambda t:dict(x=1010 if n<2 else 615,y=lerp(-420,720 if n<2 else 610,out_back(t/4,1.3)),sc=k,rz=-6,rx=lerp(80,0,out_expo(t/4))),i,6,shadow=20)
    if n==2:
        m=matte('31',6.12,i); mm=cam(m,z,440,r=(2-.25*i),border=cv2.BORDER_CONSTANT); ff=cam(grade(f,1.25,1.25,1.2),z,440,r=(2-.25*i))
        b=blend(b,fill(CREAM),np.clip(cv2.dilate(mm,np.ones((15,15)))*1.3-.15,0,1)); b=blend(b,ff,np.clip(mm*1.3-.1,0,1))
    return finish(b,i,shake=hit(i,26),flash=hit(i,.3,1.3),ca=3+hit(i,16))
# 16-18 ------------------------------------------------------------- manga panels
PAN=[([(-60,-40),(760,-40),(560,1120),(-60,1120)],('57',2.55),'TODOS',RED,(345,560)),
     ([(790,-40),(1370,-40),(1170,1120),(590,1120)],('23',6.45),'CONTRA',WHITE,(985,560)),
     ([(1400,-40),(1980,-40),(1980,1120),(1200,1120)],('15',7.75),'TODOS',BLUE,(1590,560))]
def s_todos(i):
    b=blend(fill(BLACK),fill((60,50,50)),speedlines(i//2,n=150,r0=.2)*.6)
    for j,(poly,(c,t0),w,col,(cx,cy)) in enumerate(PAN):
        q=i-9*j
        if q<0: continue
        e=out_back((q+.7)/5,1.2); dy=(1-e)*(1250 if j%2 else -1250); m=np.zeros((H,W),np.uint8); P=np.array(poly,float)+[0,dy]
        cv2.fillPoly(m,[P.astype(np.int32)],255,cv2.LINE_AA); m=m/255.
        f=grade(shot(c,t0,i-9*j,1.,30),1.2,1.3,1.1); f=cam(f,1.0+.008*q,cx-960+{0:80,1:0,2:-120}[j],dy)
        ed=cv2.dilate(m.astype(np.float32),np.ones((17,17))); b=blend(b,fill(CREAM),ed); b=blend(b,f,m)
    for j,(poly,(c,t0),w,col,(cx,cy)) in enumerate(PAN):
        if i<9*j: continue
        s=word(w,col,400,seed=91+j); 
        b=put(b,s,lambda t,j=j:dict(x=cx,y=cy+[210,-60,210][j]*0+[-150,130,-150][j]+0,sc=fit(s,[500,540,500][j])*slam(t-9*j,5.,1.12,d=3),rz=[-10,-10,-10][j]),i,5,shadow=16)
    q=i%9; b=cam(b,1+hit(q,.07)); return finish(b,i,shake=hit(q,30),flash=hit(q,.3,1.3),ca=3+hit(q,14))
# 19 ---------------------------------------------------------------
def s_istmo(i):
    f=shot('14',12.75,i); m=matte('14',12.75,i); z=1.06+.014*i; b=bgcut(cam(grade(f,1.15,1.35),z,430),i,0,200)
    a=word('UN',WHITE,330,seed=101); s=word('ISTMO',BLUE,seed=102); k=fit(s,985)
    b=put(b,s,lambda t:dict(x=530+lerp(-1700,0,out_expo((t-.8)/4)),y=620,sc=k,rz=-6),i,6,shadow=16)
    b=put(b,a,lambda t:dict(x=330+lerp(-1700,0,out_expo(t/4)),y=235,sc=1.,rz=-6),i,6,shadow=14)
    b=blend(b,cam(grade(f,1.2,1.3,1.08),z,430),np.clip(cam(m,z,430,border=cv2.BORDER_CONSTANT)*1.3-.1,0,1)); return finish(b,i,shake=hit(i,14),flash=hit(i,.3,1.4),ca=3+hit(i,18))
# 20 --------------------------------------------------------------- machine gun
MG=[('07',3.3),('43',3.2),('05',5.3),('58',2.8),('23',2.6),('33',3.6),('49',1.75),('06',4.1),('57',5.6),('13',6.8),('34',4.0),('55',2.3),('14',2.0),('26',2.4),('38',3.2),('07',4.0),('43',3.32),('23',6.8)]
def s_mil(i):
    c,t=MG[i]; b=grade(cam(shot(c,t,0,1,1),1.15+(i%2)*.12,r=(-1)**i*4),1.3,1.35,1.15)
    if i%6==5: b=255-b
    b=zoomblur(b,.09)
    r=np.random.default_rng(12)
    for j in range(0,i+1):
        col=[RED,WHITE,BLUE][j%3]; x,y,rz,sc=r.uniform(330,1590),r.uniform(150,930),r.uniform(-22,14),r.uniform(.5,.85)
        if j<i-7: continue
        s=word('GOLPE' if j%2 else '¡PAH!',col,330,seed=110+j%4,cuts=9); b=put(b,s,lambda t:dict(x=x,y=y,sc=sc*slam(t-j,2.2,d=2),rz=rz),i,2,shadow=12)
    s=word('MIL GOLPES',WHITE if i%2 else YEL,seed=121); k=fit(s,1500); b=put(b,s,lambda t:dict(x=960,y=560,sc=k*(slam(t,4)+.012*t),rz=-6+(-1)**i*1.2),i,4,shadow=24)
    return finish(b,i,shake=20,ca=8,flash=.12*(i%2))
# 21-23 -------------------------------------------------------------
def s_num(i,n):
    d='321'[n]; bg,ink=[(RED,(0,0,120)),(BLUE,(110,10,0)),(WHITE,(170,160,155))][n]; c,t=[('58',1.2),('15',8.4),('47',10.05)][n]
    b=fill(bg); b=blend(b,fill(ink),speedlines(130+n*5+i//2,n=170,r0=.25,wmax=.02)); 
    a=i/9*360; an=(np.degrees(np.arctan2(XX-960,-(YY-540)))%360); b=blend(b,fill(ink),(an<a)*.45)
    b=blend(b,fill(BLACK if n==2 else WHITE),ring(960,540,470,7)*.8); b=blend(b,fill(BLACK if n==2 else WHITE),ring(960,540,500,3)*.8)
    s=word(d,WHITE,1050,seed=140+n,plain=False,half=False,cuts=20); f=grade(cam(shot(c,t,i),1.05),1.25,1.35,1.2)
    P=lambda t:dict(x=960,y=540,sc=.98*slam(t,4.5,d=3)*(1+.01*t),rz=-7+hit(t,15),ry=hit(t,40))
    b=put(b,s,P,i,6,shadow=30); L=layer(s,[P(i)]); g=(L[...,:3].min(2)>150)*(L[...,3]>250); g=cv2.erode(g.astype(np.float32),np.ones((9,9)))
    lab=cv2.GaussianBlur(g,(0,0),1); b=blend(b,f,lab*(i>=1))
    return finish(b,i,shake=hit(i,34),flash=hit(i,.55,1.2),ca=3+hit(i,14))
# 24 ----------------------------------------------------------------
def s_kanji(i):
    if i>=6:
        b=fill((0,0,0)); 
        if i==6: b=blend(b,fill(WHITE),np.clip(5-np.abs(YY-540),0,1)*(np.abs(XX-960)<700))
        if i==7: b=blend(b,fill(WHITE),np.clip(9-np.hypot(XX-960,YY-540),0,1))
        return b.astype(np.uint8)
    f=shot('07',4.02,0,1,1) if i<3 else shot('33',3.0,0,1,1); b=duo(cam(f,1.1+.04*i),BLACK,WHITE,4.); 
    if i%2: b=255-b
    s=word('死闘',RED,760,DELA,seed=151,shear=.12,cuts=30); b=put(b,s,lambda t:dict(x=960,y=540,sc=slam(t,3.,1.02,d=2)*fit(s,1550),rz=-6),i,4)
    return finish(b,i,shake=24,ca=10,flash=hit(i,.4))
# 25-30 LOGO --------------------------------------------------------
META=json.load(open(f'{HERE}/layers/meta.json')); LW,LH=META['size']; LET={k:cv2.imread(f'{HERE}/layers/{k}.png',-1) for k in META if k!='size'}; FULL=cv2.imread(f'{HERE}/layers/full.png',-1)
LS=.41; LX,LY=960,492
LSC=[(-9,1.62,205),(17,1.24,335),(26,1.,492)]
def lcam(t):
    z,y=LSC[0][1:]
    for a,Z,Y in LSC[1:]:
        e=out_expo((t-a+.6)/5); z=lerp(z,Z,e); y=lerp(y,Y,e)
    return z,y
ORDER=[('s1',0)]+[(f'p{j}',1+j*1.45) for j in range(10)]+[('s2',16)]+[(f'd{j}',18+j*1.3) for j in range(5)]+[(f'm{j}',27+j*1.3) for j in range(5)]
def half(sp): return cv2.resize(sp,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)
LETH={k:half(v) for k,v in LET.items()}; FULLH=half(FULL); BOLTH=half(BOLT)
def logobg(i):
    seq=[('58',.9,0,27),('07',3.2,27,36),('57',2.2,36,64),('26',5.4,64,86),('58',1.0,86,108)]
    for c,t,a,z in seq:
        if a<=i<z: f=shot(c,t,i-a,.8,30); q=(i-a)/(z-a)
    f=cam(f,1.1+.08*q); sd=np.clip(((YY-540)+(XX-960)*.33+(6*i-300)*.12)/3,0,1)[...,None]
    b=duo(f,(26,4,0),(255,95,20),1.5)*(1-sd)+duo(f,(4,0,24),(35,40,255),1.5)*sd; b=cv2.GaussianBlur(b*.62,(0,0),1.6)
    b=blend(b,fill(CREAM),np.clip(4-np.abs(((YY-540)+(XX-960)*.33+(6*i-300)*.12)),0,1)*.7)
    glow=np.exp(-(((XX-960)/900)**2+((YY-520)/480)**2)*1.3)[...,None]*(30 if i<36 else 70); b=b+glow*np.array([.93,.98,1.],np.float32)
    b=blend(b,fill((0,0,0)),halftone(np.clip(lum(f)[...,None]*np.ones(3,np.float32)*1.5,0,255),None,15,gain=1.)*.6)
    return b
HANDLE='@panamanian_deathmatch'; HW=0; _HS=None
def handle():
    """letras del @ por separado, a doble tamaño, tipografía limpia (se tiene que leer): crema, 'deathmatch' en rojo"""
    global _HS,HW
    if _HS is None:
        ft=ImageFont.truetype('fonts/Anton-Regular.ttf',168); tr=9; xs=[]; x=0
        for ch in HANDLE: w=70 if ch=='_' else ft.getlength(ch); xs.append((x,w)); x+=w+tr
        HW=(x-tr)/2; _HS=[]
        for j,(ch,(x,w)) in enumerate(zip(HANDLE,xs)):
            im=Image.new('RGBA',(int(w)+40,300),(0,0,0,0)); d=ImageDraw.Draw(im); col=(255,60,50,255) if ch=='@' or j>HANDLE.index('_') else (250,246,236,255)
            if ch=='_': d.rectangle([20,214,20+w,232],fill=col)
            else: d.text((20,20),ch,font=ft,fill=col)
            A=np.array(im); _HS.append((A[...,[2,1,0,3]],(x+w/2)/2-HW/2))
    return _HS
def s_logo(i):
    b=logobg(i); sl=speedlines(200+i//3,cx=LX,cy=LY,n=140,r0=.8); b=blend(b,fill(WHITE),sl*(.35 if i<36 else .16+hit(i-36,.6,.2)))
    sh=0;fl=0;ca=2
    if i<37:
        for k,t0 in ORDER:
            if i<t0-.6: continue
            sp=LETH[k]; x0,y0,x1,y1=META[k]; cx,cy=((x0+x1)/2-LW/2)*LS+LX,((y0+y1)/2-LH/2)*LS+LY; r=rnd(k); big=k[0] in 'dm'
            ax,ay,ar=r.uniform(-500,500),r.uniform(-300,300),r.uniform(-50,50)
            def P(t,cx=cx,cy=cy,t0=t0):
                e=out_expo((t-t0+.6)/(3.2)); z=lerp(7 if big else 5,1,e); cz,fy=lcam(t); oy=lerp(540,LY,clamp((t-26)/3)); return dict(x=960+(lerp(cx+ax,cx,e)-960)*cz,y=oy+(lerp(cy+ay,cy,e)-fy)*cz,sc=LS*2*z*cz,rz=ar*(1-e))
            b=put(b,sp,P,i,4,op=clamp((i-t0+1)/1.2),shadow=10 if big else 0)
            if i>=t0+1: v=hit(i-t0-1,30 if big else 12,.7); sh=max(sh,v)
        for a in (18,27):
            if a<=i<a+6: q=i-a; b=blend(b,fill(WHITE),ring(LX,LY+(60 if a==18 else 190),150+q*230,26)*.55)
        ca=2+sh*.4
        if i>=33: # bolt charges
            q=(i-33+1)/4; b=put(b,BOLTH,lambda t:dict(x=lerp(-1400,LX,out_expo(q)),y=lerp(LY+330,LY,out_expo(q)),sc=LS*2),i,3)
    else:
        q=i-37
        p=1+hit(q,.32,.5)+.0011*q
        for a,amp in ((54,.07),(72,.13)):
            if i>=a: p+=hit(i-a,amp,.4)
        if q<14: b=blend(b,fill(WHITE),burst(300+q//2,LX,LY,330+q*30,950+q*60,30)*hit(q,1.,.22))
        if q<8: b=blend(b,fill(WHITE),ring(LX,LY,300+q*190,40/(1+q*.3))*.9)
        if i>=72 and i<80: b=blend(b,fill(RED if i%2 else BLUE),burst(320+i//2,LX,LY,560,1250,34)*hit(i-72,.95,.3)); 
        r=np.random.default_rng(77)          # debris
        for j in range(70):
            a=r.uniform(0,2*np.pi); v=r.uniform(26,80); d=v*q**.72*3+150; x,y=LX+np.cos(a)*d*1.3,LY+np.sin(a)*d+.35*q*q; sz=r.uniform(6,24)*max(1-q/46,0); rr=r.uniform(0,6)+q*r.uniform(-.5,.5); c=[RED,BLUE,WHITE,CREAM][j%4]
            if sz>1: cv2.fillPoly(b,[np.array([[x+np.cos(rr+u)*sz*w,y+np.sin(rr+u)*sz*w] for u,w in ((0,1.6),(2.2,.8),(4.1,1.))]).astype(np.int32)],c,cv2.LINE_AA)
        wob=2.2*np.exp(-q*.12)*np.sin(q*.9)
        up=(lambda t:out_back((t-71)/6,1.3) if t>71 else 0.)
        P=lambda t:dict(x=LX,y=LY-62*up(t),sc=LS*2*(p)*(1-.115*up(t)),rz=wob*.5,ry=3.5*np.sin((q-10)*.045),rx=2*np.sin(q*.05))
        b=put(b,FULLH,P,i,1,shadow=22)
        for a in (45,84):                  # shine sweep, clipped to the logo
            if a<=i<a+13:
                L=layer(FULLH,[P(i)]); u=(XX+YY*.45); c0=lerp(-300,2700,(i-a)/12); band=np.exp(-((u-c0)/75)**2)+.5*np.exp(-((u-c0+170)/28)**2); b=b+(band*L[...,3]/255*(L[...,:3].max(2)>60)*190)[...,None]
        if i>=54:
            s=word('LA SAGA',WHITE,150,seed=160,cuts=12,plate=10,rim=5,track=16); b=put(b,s,lambda t:dict(x=1590+20*up(t),y=962-190*up(t),sc=.86*slam(t-54,5.,d=3)*(1-.2*up(t)),rz=-6),i,4,shadow=10)
        if i>=72:                          # @ de la saga: barra roja/azul que barre + letras en ráfaga
            hs=handle(); hw=HW*1.0; e=out_expo((i-72+.8)/5); cy=972; x0=960-hw/2-70; x1=x0+(hw+140)*e; sk=26
            bar=np.zeros((H,W),np.uint8); cv2.fillPoly(bar,[np.array([[x0+sk,cy-62],[x1+sk,cy-62],[x1-sk,cy+62],[x0-sk,cy+62]]).astype(np.int32)],255,cv2.LINE_AA); bar=bar.astype(np.float32)/255
            rim=cv2.dilate(bar,np.ones((13,13))); b=blend(b,fill(CREAM),rim); b=blend(b,fill((14,10,10)),cv2.dilate(bar,np.ones((3,3))))
            tick=np.clip(1-np.abs(XX-(x0+38)+(YY-cy)*sk/62)/16,0,1)*bar; tick2=np.clip(1-np.abs(XX-(x0+66)+(YY-cy)*sk/62)/9,0,1)*bar; b=blend(b,fill(RED),np.clip(tick*4,0,1)); b=blend(b,fill(BLUE),np.clip(tick2*4,0,1))
            for j,(im,cx) in enumerate(hs):
                t0=73+j*.24
                if i<t0-.5: continue
                b=put(b,im,lambda t,cx=cx,t0=t0:dict(x=960+30+cx,y=cy+(1-out_expo((t-t0+.6)/3))*90*(-1)**j,sc=.5*(1+1.6*(1-out_expo((t-t0+.6)/3)))),i,3,op=clamp((i-t0+1)/1.2))
            if 90<=i<104: c=lerp(x0-100,x1+100,(i-90)/12); b=b+(np.exp(-((XX+YY*.4-cy*.4-c)/45)**2)*bar*150)[...,None]
        sh=max(hit(q,60,.33),hit(i-54,20) if i>=54 else 0,hit(i-72,34) if i>=72 else 0); fl=max(hit(q,1.,.75),hit(i-72,.45,1.) if i>=72 else 0); ca=2+sh*.4
        if i in (53,54,71,72,73): b=glitch(b,i,90,16)
    o=finish(b,i,shake=sh,flash=fl,ca=ca)
    if i>=105: o=(o*(1-(i-104)*.0)).astype(np.uint8)
    return o
TL=[(0,1,s_quien),(1,1,s_cae),(2,2,s_primero),(4,2,s_panama),(6,1,s_nadie),(7,1,s_discute),(8,1,s_aqui),(9,2,s_pelea),(11,1,s_fuego),(12,1,s_hielo),(13,1,s_rayo),(14,1,s_puno),
 (15,1,lambda i:s_sin(i,0)),(16,1,lambda i:s_sin(i,1)),(17,1,lambda i:s_sin(i,2)),(18,3,s_todos),(21,1,s_istmo),(22,2,s_mil),(24,1,lambda i:s_num(i,0)),(25,1,lambda i:s_num(i,1)),(26,1,lambda i:s_num(i,2)),(27,1,s_kanji),(28,12,s_logo)]
OUT='/tmp/w/fr'
def render(f):
    b=f/BEAT
    for a,n,fn in TL:
        if a<=b<a+n:
            im=fn(f-a*BEAT); cv2.imwrite(f'{OUT}/{f:04d}.png',im,[cv2.IMWRITE_PNG_COMPRESSION,1]); return f
def chunk(fs): 
    for f in fs: render(f)
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    if len(sys.argv)>1: fs=[int(x) for a in sys.argv[1].split(',') for x in (range(int(a.split('-')[0]),int(a.split('-')[1])+1) if '-' in a else [a])]
    else: fs=list(range(360))
    n=max(1,min(9,len(fs)//4)); ch=[fs[i:i+n] for i in range(0,len(fs),n)]
    with ProcessPoolExecutor(4) as e: list(e.map(chunk,ch))
