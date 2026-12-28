"""Mezcla de 15 s: música de la serie cuadrada a 160 BPM + SFX sincronizados a cada golpe (frames a 24 fps)."""
import subprocess,glob,sys,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,sosfiltfilt,fftconvolve
SR=48000; N=15*SR; F=SR//24; R=np.random.default_rng(7); VG=.66
def load(p): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac','2','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,2).astype(np.float64)
T=lambda d:np.arange(int(d*SR))/SR
def filt(x,lo=None,hi=None):
    if lo: x=sosfilt(butter(2,lo,'high',fs=SR,output='sos'),x,axis=0)
    if hi: x=sosfilt(butter(2,hi,'low',fs=SR,output='sos'),x,axis=0)
    return x
norm=lambda x:x/(np.abs(x).max()+1e-9)
noise=lambda d:R.standard_normal(int(d*SR))
def st(x,w=.3,pan=0):
    """mono -> estéreo con anchura por retardo corto y paneo"""
    if x.ndim==1:
        d=int(.011*SR); y=np.r_[np.zeros(d),x[:-d]] if len(x)>d else x; x=np.stack([x+w*y,x-w*y],1)
    return x*np.array([np.cos((pan+1)*np.pi/4),np.sin((pan+1)*np.pi/4)])*1.414
def sweep(f0,f1,d,k=5):
    t=T(d); f=f1+(f0-f1)*np.exp(-t*k*4); return np.sin(2*np.pi*np.cumsum(f)/SR)
def impact(d=.55,f0=170,f1=42,crack=1.):
    t=T(d); s=np.tanh(2.2*sweep(f0,f1,d)*np.exp(-t*7)); b=filt(noise(d),180,2600)*np.exp(-t*28)*.55; c=filt(noise(d),2500,None)*np.exp(-t*70)*.5*crack
    return norm(s+b+c)
def whoosh(d=.3,lo=500,hi=5000,peak=.8):
    n=noise(d); t=np.linspace(0,1,len(n)); a=filt(n,lo,hi/2.5); b=filt(n,hi/2,hi*1.6); e=np.where(t<peak,(t/peak)**2.6,((1-t)/(1-peak))**1.5); return norm((a*(1-t)+b*t)*e)
def slash(d=.5):
    t=T(d); m=sum(np.sin(2*np.pi*f*t+i)*np.exp(-t*(7+i)) for i,f in enumerate((2917,4133,5381,6947,8423)))*.18; return norm(filt(noise(d),3000,12000)*np.exp(-t*24)+m)
def clash(d=.7):
    t=T(d); m=sum(np.sin(2*np.pi*f*t)*np.exp(-t*(4+i*.7)) for i,f in enumerate((523,871,1349,2213,3301,4787,6120)))*.3; return norm(m+filt(noise(d),1500,9000)*np.exp(-t*30))
def glass(d=.8):
    o=filt(noise(d),3500)*np.exp(-T(d)*26)*.8
    for _ in range(46):
        a=int(R.uniform(0,.4)**1.4*SR); l=R.uniform(.04,.2); t=T(l); g=np.sin(2*np.pi*R.uniform(2600,11000)*t)*np.exp(-t*R.uniform(20,55))*R.uniform(.1,.5); o[a:a+len(g)]+=g[:len(o)-a]
    return norm(o)
def thunder(d=.9):
    t=T(d); c=filt(noise(d),900)*np.exp(-t*20); r=filt(noise(d),35,240)*np.exp(-t*4.5)*3; z=np.sign(np.sin(2*np.pi*97*t))*filt(noise(d),2000)*np.exp(-t*9)*.5; return norm(c*1.4+r+z)
def fire(d=.42):
    t=np.linspace(0,1,int(d*SR)); return norm(filt(noise(d),90,1700)*np.minimum(t*9,1)*(1-t)**1.3*(1+.5*np.interp(t,np.linspace(0,1,40),R.uniform(-1,1,40))))
def gong(d=1.3):
    t=T(d); return norm(sum(np.sin(2*np.pi*f*t*(1+.0008*np.sin(9*t)))*np.exp(-t*k)*a for f,k,a in ((58,2,1.4),(116,3,.8),(173,3.4,.7),(261,4,.5),(409,5,.4),(655,6,.3),(1010,9,.2)))+filt(noise(d),200,3000)*np.exp(-t*25)*.5)
def riser(d):
    t=np.linspace(0,1,int(d*SR)); f=180*2**(t*3.2); s=np.sin(2*np.pi*np.cumsum(f)/SR); return norm((s*.35+filt(noise(d),900,9000)*.6)*t**2.4)
def click(p=1.): t=T(.11); return norm(np.sin(2*np.pi*(150+900*np.exp(-t*90))*p*t)*np.exp(-t*38)+filt(noise(.11),2500)*np.exp(-t*85)*.7)
def boom(d=1.9):
    t=T(d); return norm(np.tanh(3*sweep(120,31,d,2)*np.exp(-t*2.1))+filt(noise(d),60,900)*np.exp(-t*6)*.8+filt(noise(d),2000)*np.exp(-t*16)*.45)
def shine(d=.55):
    t=T(d); return norm(sum(np.sin(2*np.pi*f*t)*np.clip((t-i*.035)*60,0,1)*np.exp(-np.maximum(t-i*.035,0)*9) for i,f in enumerate((2093,2637,3136,4186,5274))))
fx=np.zeros((N+3*SR,2)); mu=np.zeros((N+3*SR,2)); duck=np.ones(N+3*SR)
def add(f,x,g=1.,pan=0,w=.3,dk=0.,end=False):
    x=st(np.asarray(x),w,pan)*g; a=int(f*F)-(len(x) if end else 0)
    if a<0: x=x[-a:]; a=0
    fx[a:a+len(x)]+=x[:len(fx)-a]
    if dk:
        a=int(f*F); n=int(.22*SR); e=1-dk*np.exp(-np.arange(n)/SR*14); duck[a:a+n]=np.minimum(duck[a:a+n],e)
real=[load('mus/sfx_f9790ca9.wav'),load('mus/sfx_5613838a.wav')]
def cut(x,t,d): 
    y=x[int(t*SR):int((t+d)*SR)].copy(); j=int(np.argmax(np.abs(y[:,0])>.35*np.abs(y).max())); y=y[max(0,j-120):]; y[-4800:]*=np.linspace(1,0,4800)[:,None]; return norm(y)
RB=[cut(real[0],.7,.8),cut(real[0],5.7,.8),cut(real[1],6.4,1.2),cut(real[1],10.7,1.0)]   # golpes de los SFX de la serie
# --- música: apertura (compás 0) hasta el corte a negro, y los 2 últimos compases del tema para el logo: su golpe final cae en el frame 324
m=load(glob.glob('mus/20261222_*.mp3')[0]); k=159.8/160; q=np.arange(int(len(m)*k)-2)/k; m=np.stack([np.interp(q,np.arange(len(m)),m[:,c]) for c in (0,1)],1)
P0=.02*k; bt=.375
A=m[int(P0*SR):][:int(10.375*SR)].copy(); A[-240:]*=np.linspace(1,0,240)[:,None]; A[:48]*=np.linspace(0,1,48)[:,None]; mu[:len(A)]+=A
B=m[int((P0+88*bt)*SR):][:len(mu)-int(10.5*SR)].copy(); B[:96]*=np.linspace(0,1,96)[:,None]; a=int(10.5*SR); mu[a:a+len(B)]+=B[:len(mu)-a]
# --- golpes tipográficos
H={0:1.,9:.75,18:.8,27:.55,36:.85,45:.6,54:.8,72:.85,81:.7,99:.7,135:.75,144:.75,153:.9,162:.75,171:.8,180:.9,189:.8}
for i,(f,g) in enumerate(H.items()):
    add(f,impact(f0=150+20*(i%3)),1.1*g,dk=.7); add(f,RB[i%2],.5*g,dk=0)
    if f: add(f,whoosh(.2+.05*(i%2)),.3,pan=(-.6,.6)[i%2],end=True)
add(67,slash(),.75,pan=.2,dk=.4); add(63,impact(),.5)
add(85,clash(),.7,dk=.5); add(85,impact(),.8)
add(97,fire(.7),.7); add(108,impact(f0=230),.5); add(112,glass(),.85,dk=.5); add(112,impact(f0=260,crack=2),.5)
add(117,thunder(),1.,dk=.65); add(121,thunder(.4),.4,pan=-.4)
add(128,whoosh(.32,300,3500),.6,end=True); add(128,boom(1.),.95,dk=.7); add(128,RB[2],.6)
for j,f in enumerate(range(198,216)): add(f,impact(.16,200+R.uniform(-40,90),70,1.5),.36+.018*j,pan=R.uniform(-.7,.7),dk=.3 if j%3==0 else 0)
add(243,riser(27/24),.55,end=True)
for j,f in enumerate((216,225,234)): add(f,impact(.5,190+40*j,48),.85,dk=.6); add(f,clash(.4),.16+.05*j)
add(243,gong(.26)*np.r_[np.ones(int(.21*SR)),np.linspace(1,0,int(.26*SR)-int(.21*SR))],1.,dk=.6); add(243,impact(.25),.7)
# --- logo
for j in range(12): add(252+1.45*j,click(.8+.05*j),.5+.02*j,pan=-.7+1.4*j/11)
add(252,impact(),.8,dk=.5)
add(270,whoosh(.22),.4,end=True); add(270,impact(.7,180,38),1.,dk=.6); add(270,RB[0],.5)
add(279,whoosh(.2),.4,end=True); add(279,impact(.7,200,40),1.,dk=.6); add(279,RB[1],.5)
add(285,thunder(.5),.75,dk=.4); add(289,riser(.45),.35,end=True)
add(289,boom(2.1),1.25,dk=.8); add(289,RB[2],.75); add(289,thunder(1.1),.5); add(289,glass(.7),.2)
add(297,shine(),.13,pan=-.3); add(306,whoosh(.2),.35,end=True); add(306,impact(),.85,dk=.55); add(306,RB[3],.35)
for j in range(23): add(325+.24*j,click(1.6),.16,pan=-.6+1.2*j/22)      # tecleo del @
add(324,whoosh(.4,300,4000),.45,end=True); add(324,boom(1.45),1.2,dk=.5); add(324,RB[2],.6); add(324,gong(1.4),.4); add(336,shine(),.12,pan=.3)
# --- reverb corta en SFX, silencio seco antes del logo
ir=filt(noise(.9),300,6000)*np.exp(-T(.9)*6.5); ir2=filt(noise(.9),300,6000)*np.exp(-T(.9)*6.5); s=.09/np.sqrt((ir**2).sum())
wet=np.stack([fftconvolve(fx[:,0],ir*s*1.6),fftconvolve(fx[:,1],ir2*s*1.6)],1)[:len(fx)]
gate=np.ones(len(fx)); a,b=int(249.4*F),252*F; gate[a:b]=.02; gate[a-480:a]=np.linspace(1,.02,480)
# --- locución: manda ella; música y SFX se apartan (rápido) solo mientras habla
from scipy.ndimage import maximum_filter1d,uniform_filter1d
vo=sf.read('vo/voz.wav')[0]; vr=sf.read('vo/voz_rev.wav')[0]; env=uniform_filter1d(maximum_filter1d(np.abs(vo),int(.05*SR)),int(.03*SR)); env=np.clip(env/.25,0,1)
vs=np.stack([vo,vo],1)*VG+vr*VG*.8
mid=lambda x:sosfiltfilt(butter(1,[500,4500],'band',fs=SR,output='sos'),x,axis=0)       # el hueco se abre sobre todo en la zona de la voz
M=(mu*duck[:,None]*.62)[:N]; X=((fx+wet)*.62*gate[:,None])[:N]
bed=M*(1-.28*env)[:,None]+X*(1-.10*env)[:,None]; bed=bed-mid(bed)*(.38*env)[:,None]
g2=gate[:N].copy(); vs[:,:]*=np.maximum(g2,.0)[:,None]
out=(bed+vs)*.86
def limit(x,c=.84):
    from scipy.ndimage import minimum_filter1d,uniform_filter1d
    g=np.minimum(1,c/(np.abs(x).max(1)+1e-9)); w=int(.006*SR)|1; g=uniform_filter1d(minimum_filter1d(g,w),w); return x*g[:,None]
out=limit(np.tanh(out*.95)/.95*float(sys.argv[1]) if len(sys.argv)>1 else np.tanh(out*.95)/.95)
out[-3600:]*=np.linspace(1,0,3600)[:,None]
sf.write('audio_mix.wav',out,SR,subtype='PCM_24'); print('pico dBFS',20*np.log10(np.abs(out).max()))
for n,x in (('musica',(mu*duck[:,None])[:N]*.62),('sfx',((fx+wet)*gate[:,None])[:N]*.62)): print(n,[int(20*np.log10(np.sqrt((x[i*18000:(i+1)*18000]**2).mean())+1e-6)) for i in range(40)])
b=np.sqrt((sosfiltfilt(butter(2,[300,4000],'band',fs=SR,output='sos'),bed,axis=0)**2).mean(1)); v=np.sqrt((sosfiltfilt(butter(2,[300,4000],'band',fs=SR,output='sos'),vs,axis=0)**2).mean(1)); h=9000; print('voz-fondo dB (300-4k)',[int(20*np.log10(np.sqrt((v[i*h:(i+1)*h]**2).mean()/(b[i*h:(i+1)*h]**2).mean())+1e-3)) for i in range(80)])
