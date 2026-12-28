# python3 edit.py A|B real.mp4 out.mp4 [part nparts] | stills: python3 edit.py A real.mp4 dir s t t t
# A = split screen (code above, result below).  B = how it was made in code, then the result full screen.
import subprocess,sys,re,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
V,RP,OUT=sys.argv[1:4];FPS=24;W,H=1920,1080
LEN=[141,141,141,116,141];OFF=[0]+list(np.cumsum(LEN));NR=OFF[-1]
def cmap(s,i): # result frame -> frames of the 3D render (weights), same trims as the takes
    b=s*144
    if s!=3 or i<103: return[(b+i,1.)]
    if i<111: w=(i-102)/9;return[(b+i,1-w),(b+i+25,w)]
    return[(b+i+25,1.)]
CR=[None,(49/854,27/480,805/854,451/480),None,None,(36/854,29/480,818/854,469/480)]
def ld(d,s,i):
    o=0
    for f,w in cmap(s,i):o=o+w*np.asarray(Image.open(f'out/{d}/{f:05d}.jpg').convert('RGB'),float)
    im=Image.fromarray(np.uint8(np.clip(o,0,255)))
    if CR[s]:a,b,c,e=CR[s];im=im.resize((W,H),Image.LANCZOS,(a*W,b*H,c*W,e*H))
    return im
_rw,_rh=map(int,subprocess.run(['ffprobe','-v','error','-select_streams','v','-show_entries','stream=width,height','-of','csv=p=0',RP],capture_output=True,text=True).stdout.strip().split(','))
class Real: # sequential reader with random access by restart
    def __init__(s):s.p=None;s.n=-1;s.im=None
    def get(s,k):
        if s.im is not None and k==s.n:return s.im.copy()
        if s.p is None or k<s.n or k>s.n+40:
            if s.p:s.p.kill()
            s.p=subprocess.Popen(['ffmpeg','-v','error','-i',RP,'-vf',f'select=gte(n\\,{k})','-fps_mode','passthrough','-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE);s.n=k-1
        while s.n<k:b=s.p.stdout.read(_rw*_rh*3);s.n+=1
        s.im=Image.frombytes('RGB',(_rw,_rh),b)
        if(_rw,_rh)!=(W,H):s.im=s.im.resize((W,H),Image.LANCZOS)
        return s.im.copy()
R=Real()
F=lambda n,z:ImageFont.truetype(f'fonts/{n}.ttf',z)
CY,AM,WH=(143,230,255),(255,179,71),(255,255,255)
E=lambda x:1-(1-min(1,max(0,x)))**3
IO=lambda x:(lambda x:x*x*(3-2*x))(min(1,max(0,x)))
def text(im,xy,t,f,c,anchor='la',a=1.,sh=1):
    if a<=0:return
    l=Image.new('RGBA',im.size,(0,0,0,0));d=ImageDraw.Draw(l)
    if sh:d.text((xy[0],xy[1]+3),t,font=f,fill=(0,0,0,170),anchor=anchor);l=l.filter(ImageFilter.GaussianBlur(7));d=ImageDraw.Draw(l)
    d.text(xy,t,font=f,fill=c+(255,),anchor=anchor)
    if a<1:l.putalpha(l.getchannel('A').point(lambda v:int(v*a)))
    im.paste(l,(0,0),l)
def tag(im,x,y,t,c,a=1.):
    f=F('plexb',26);w=f.getlength(t);l=Image.new('RGBA',im.size,(0,0,0,0));d=ImageDraw.Draw(l)
    d.rectangle((x,y,x+w+52,y+46),fill=(5,11,18,205));d.rectangle((x,y,x+6,y+46),fill=c+(255,));d.text((x+28,y+23),t,font=f,fill=WH+(255,),anchor='lm')
    if a<1:l.putalpha(l.getchannel('A').point(lambda v:int(v*a)))
    im.paste(l,(0,0),l)
def wipe(a,b,x,c=CY): # b appears left to right
    x=int(W*x)
    if x<=0:return a
    if x>=W:return b
    a=a.copy();a.paste(b.crop((0,0,x,H)),(0,0));g=Image.new('RGBA',(W,H),(0,0,0,0));d=ImageDraw.Draw(g)
    for k,q in((26,40),(10,110),(2,255)):d.rectangle((x-k,0,x+k,H),fill=c+(q,))
    a.paste(g,(0,0),g);return a
def dark(im,k):return Image.eval(im,lambda v:int(v*k))
def endcard(u,bg): # u seconds
    im=dark(bg.filter(ImageFilter.GaussianBlur(14)),1-.68*E(u/.5));z=1+.02*u
    text(im,(W/2,H/2-30),'MALECÓN 6:40',F('anton',int(218*z)),WH,'mm',E((u-.15)/.35));text(im,(W/2,H/2+130),'Ficción · hecho con código e IA',F('plex',40),CY,'mm',E((u-.5)/.4));return im
SRC=open('hav_film.js').read()
def snip(s):
    m=re.search(r'function s%d\(t\)\{.*?(?=\n// -{5}|\n\}\)|\Z)'%(s+1),SRC,re.S).group(0);m=re.sub(r'\s*\n\s*',' ',m);return[m[i:i+72] for i in range(0,72*60,72) if m[i:i+72]]
SN=[snip(s) for s in range(5)]
def panel(im,s,u,a=1.):
    x,y,w,h=70,H-352,1140,282;l=Image.new('RGBA',im.size,(0,0,0,0));d=ImageDraw.Draw(l);d.rectangle((x,y,x+w,y+h),fill=(5,11,18,215),outline=CY+(90,),width=2)
    d.text((x+24,y+16),f'hav_film.js · s{s+1}(t)',font=F('plexb',22),fill=AM+(255,));n=int(u*260);f=F('plex',25);L=SN[s];r=n//72;top=max(0,r-6)
    for k in range(top,min(r+1,len(L))):d.text((x+24,y+56+(k-top)*30),L[k] if k<r else L[k][:n%72]+'█',font=f,fill=(214,238,246,255))
    if a<1:l.putalpha(l.getchannel('A').point(lambda v:int(v*a)))
    im.paste(l,(0,0),l)
# vertical framing of the split bands per shot: start, end (0..542)
VY=[(80,430),(330,330),(250,330),(330,300),(60,330)]
def where(k):
    s=max(i for i in range(5) if OFF[i]<=k);return s,k-OFF[s]
def codeframe(s,i,t0,t1): # wire first, render wiped over it
    u=i/FPS
    if u<=t0:return ld('wire',s,i)
    if u>=t1:return ld('v2',s,i)
    return wipe(ld('wire',s,i),ld('v2',s,i),IO((u-t0)/(t1-t0)))
def hook(k): # car leaps into the hold: wire, render and result in one move
    i=58+k;u=k/FPS;im=codeframe(3,i,.35,.75) if u<.8 else ld('v2',3,i)
    if u>.8:im=wipe(im,R.get(OFF[3]+i),IO((u-.8)/.45),AM)
    text(im,(W/2,H-150),'ESTO EMPEZÓ EN CÓDIGO' if u<1.02 else 'Y ACABÓ ASÍ',F('anton',118),WH,'mm');return im
NH=43
def fA(n):
    if n<NH:return hook(n)
    k=n-NH
    if k<NR:
        s,i=where(k);u=i/FPS;f=i/LEN[s];y0=int(VY[s][0]+(VY[s][1]-VY[s][0])*IO(f));r=R.get(k);o=IO((k-(NR-62))/20) if s==4 else 0
        if o>=1:return r
        im=Image.new('RGB',(W,H));div=int(540*(1-o));c=codeframe(s,i,.85,1.35);y1=int(y0*(1-o))
        im.paste(c.crop((0,y0,W,y0+div)),(0,0));im.paste(r.crop((0,y1,W,y1+H-div)),(0,div));d=ImageDraw.Draw(im);d.rectangle((0,div-3,W,div+2),fill=WH)
        if div>90:tag(im,48,28 if div>500 else div-512,'HECHO EN CÓDIGO',CY);tag(im,48,div+28,'RESULTADO FINAL',AM)
        return im
    return endcard((k-NR)/FPS,R.get(NR-1))
NA=NH+NR+66
STEP=[('01','LA HABANA REAL','79.768 edificios · Overture y OpenStreetMap'),('02','EL COCHE Y LA CALLE','modelados en código, sin plantillas'),('03','EL TIROTEO','figuras, disparos y polvo por fórmula'),('04','LA CÁMARA','dentro del avión en marcha'),('05','LUZ, MAR Y FUEGO','todo calculado fotograma a fotograma')]
STEP[1]=('02','EL COCHE Y LA CALLE','modelados con código');ST=[66,20,18,48,30];LS=68 # where each step starts, frames each
def fB(n):
    if n<NH:return hook(n)
    k=n-NH
    if k<5*LS:
        s=k//LS;j=k%LS;u=j/FPS;im=codeframe(s,ST[s]+j,1.0+ST[s]/FPS,1.5+ST[s]/FPS);a,b,c=STEP[s];q=E(u/.3)
        panel(im,s,u);text(im,(70-60*(1-q),70),a,F('anton',92),AM,a=q);text(im,(185-60*(1-q),70),b,F('anton',92),WH,a=q);tag(im,72,196,c,CY,E((u-.2)/.3));return im
    k-=5*LS
    if k<24:
        im=dark(ld('v2',0,0).filter(ImageFilter.GaussianBlur(18)),.35);z=1+.05*k/24;text(im,(W/2,H/2),'Y ASÍ QUEDÓ',F('anton',int(230*z)),WH,'mm',E(k/5));return im
    k-=24
    if k<NR:
        im=R.get(k)
        if k<60:tag(im,48,H-96,'RESULTADO FINAL · CÓDIGO + IA',AM,min(1,(60-k)/10))
        return im
    return endcard((k-NR)/FPS,R.get(NR-1))
NB=NH+5*LS+24+NR+66
fn,N={'A':(fA,NA),'B':(fB,NB)}[V]
if __name__=='__main__':
    if len(sys.argv)>4 and sys.argv[4]=='s':
        for t in sys.argv[5:]:fn(int(float(t)*FPS)).save(f'{OUT}/{V}_{float(t):05.1f}.jpg',quality=88)
        sys.exit()
    a,b=(int(sys.argv[4]),int(sys.argv[5])) if len(sys.argv)>5 else(0,1);r=range(N*a//b,N*(a+1)//b)
    p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-crf','15','-preset','fast','-pix_fmt','yuv420p',OUT],stdin=subprocess.PIPE)
    for n in r:p.stdin.write(fn(n).tobytes())
    p.stdin.close();p.wait();print(V,a,len(r),N)
