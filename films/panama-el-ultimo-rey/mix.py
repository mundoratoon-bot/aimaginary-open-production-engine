# Final mix. Times in film seconds. Everything is resampled to 48k stereo float.
import subprocess,numpy as np
from scipy.signal import butter,sosfilt
SR=48000;D=55.25;N=int(D*SR)
ld=lambda f:np.frombuffer(subprocess.run(f"ffmpeg -v error -i aud/{f}.mp3 -ac 2 -ar {SR} -f f32le -",shell=True,capture_output=True).stdout,'f4').reshape(-1,2).astype(float)
def cut(x,a,b,fi=.01,fo=.03):
    y=x[int(a*SR):int(b*SR)].copy();i=max(1,int(fi*SR));o=max(1,int(fo*SR));y[:i]*=np.linspace(0,1,i)[:,None];y[-o:]*=np.linspace(1,0,o)[:,None];return y
def put(bus,y,t,g=1):
    i=int(t*SR);y=y[:max(0,N-i)];bus[i:i+len(y)]+=y*g
filt=lambda x,f,k:sosfilt(butter(2,f,k,fs=SR,output='sos'),x,axis=0)
vo,mu,fx=[np.zeros((N,2)) for _ in range(3)]
voz,cta,m,horn,city,wind,dz,boom=map(ld,['voz','cta','music','horn','city','wind','diesel','boom'])
V=[(.10,2.45,.35-.05),(2.62,6.25,2.88-.06),(6.36,10.62,6.6),(10.75,11.75,11.3),(12.03,13.35,14.95),(13.46,14.93,18.18),(14.97,18.9,20.15),(18.97,22.62,24.5),(22.68,26.5,28.3),(26.72,27.9,34.35),(27.98,29.95,36.15),(30.0,36.7,39.7)]
def lev(y):
    q=np.abs(y).max(1);r=np.sqrt((y[q>.03]**2).mean());return y*(.13/r)**.8
for a,b,t in V: put(vo,lev(cut(voz,a,b,.012,.06)),t)
put(vo,lev(cut(cta,0,4.67,.005,.05)),46.7)
vo=filt(vo,75,'highpass'); vo/=np.sqrt((vo[np.abs(vo).max(1)>.03]**2).mean())/.13
c=np.abs(vo).max(1);env=np.sqrt(sosfilt(butter(1,12,fs=SR,output='sos'),c**2).clip(0));g=np.where(env>.16,(env/.16+1e-9)**-.42,1);vo*=g[:,None]
# music: 108 bpm -> bar 2.2222 s. build (6 bars + build again) lands on "ENTERA"; tamborito enters on the bus; next section lands on SIGUEME
bar=60/108*4
put(mu,cut(m,0,6*bar+.02,.3,.02),30.98-17.62-6*bar+.0,.9); put(mu,cut(m,0,17.62,.02,.02),30.98-17.62,.95)
put(mu,cut(m,17.60,26.52,.004,.02),48.55-8.92,1.0); put(mu,cut(m,26.52,26.52+2*bar,.004,.02),48.55,1.05); put(mu,cut(m,35.40,40.2,.02,1.2),48.55+2*bar-.05,1.05)
# effects
lp=lambda x,L:np.concatenate([x]*(int(L*SR/len(x))+1))
put(fx,cut(lp(wind,12),.2,11.2,.05,.5),0,.75); put(fx,cut(wind,2,6,.2,.4),11,.35); put(fx,cut(city,0.5,4.1,.05,.35),14.7,.95); put(fx,cut(city,5,8,.2,.6),17.9,.40)
put(fx,cut(wind,0.5,9.8,.4,.5),24.2,.4); put(fx,cut(boom,0,5,.005,.3),30.75,1.0)
bw=filt(lp(wind,24),900,'lowpass'); put(fx,cut(bw,0,22,.8,1.0),33.4,.35)
put(fx,cut(horn,.27,1.95,.005,.1),35.62,.34); put(fx,cut(horn,.27,2.4,.005,.2),37.85,1.0); put(fx,cut(horn,.27,2.4,.005,.2),52.0,.6)
r=np.random.default_rng(3);tt=np.arange(int(22*SR))/SR   # engine bed (from the diesel take), loops while the bus is on screen
seg=cut(dz,1.2,5.2,.25,.25);
for k in range(5): put(fx,seg,37.8+k*3.75,1.1)
def whoosh(t,L=1.1,g=.5,up=True):
    n=int(L*SR);x=r.normal(size=(n,2));u=np.linspace(0,1,n);e=(u**2.2 if up else (1-u)**1.8)*np.minimum(1,(1-u)*30)*np.minimum(1,u*60);lo=filt(x,500,'lowpass')*2.5;hi=filt(filt(x,900,'highpass'),6000,'lowpass');w=lo*(1-u)[:,None]+hi*u[:,None];put(fx,w*e[:,None],t-(L if up else 0),g*.55)
for t in[4.1,11,14.75,18.05,20.1,24.3,33.6,37.85,42.3]: whoosh(t,.55,.35)
whoosh(4.15,1.5,.6,False);whoosh(6.5,.8,.5);whoosh(48.55,.9,.7);whoosh(48.55,1.4,.5,False)
def tone(f0,f1,L,g,t,h=1):
    n=int(L*SR);u=np.arange(n)/SR;f=np.linspace(f0,f1,n);p=2*np.pi*np.cumsum(f)/SR;s=(np.sin(p)+.3*np.sin(2*p)*h)*np.exp(-u*(4/L))*np.minimum(1,u*400);put(fx,np.stack([s,s],1),t,g)
tone(90,38,1.2,.42,4.12);tone(70,36,1.6,.5,48.55);tone(75,36,1.4,.45,37.85)
for i in range(46): tone(1500+r.random()*1700,1400,.035,.035,4.25+i*.053,0)          # typing code
for i in range(40): tone(400+i*26,420+i*27,.06,.045,6.8+i*.075,1)                     # buildings popping up
for t in[34.32,34.45,20.75,20.88]: tone(1900,1900,.07,.07,t,0)                       # target lock
# duck music and fx under the voice
d=np.convolve(np.abs(vo[::48]).max(1),np.ones(140)/140,'same');d=np.clip(d/.035,0,1);d=np.interp(np.arange(N),np.arange(len(d))*48,d)[:,None]
mix=vo*1.0+mu*.56*(1-.80*d)+fx*.55*(1-.74*d)
f=np.ones(N);f[-int(.6*SR):]=np.linspace(1,0,int(.6*SR));mix*=f[:,None]
mix=np.tanh(mix*1.15)
mix.astype('f4').tofile('aud/mix.f32')
subprocess.run(f"ffmpeg -y -v error -f f32le -ar {SR} -ac 2 -i aud/mix.f32 -af loudnorm=I=-14:TP=-1.2:LRA=9 -ar {SR} aud/mix.wav",shell=True,check=True)
for n,b in[('voz',vo),('mus',mu),('fx',fx)]: print(n,round(np.abs(b).max(),2))
# voice-to-background ratio per line
bg=mu*.56*(1-.80*d)+fx*.55*(1-.74*d)
for a,b,t in V+[(0,4.6,46.7)]: s=slice(int(t*SR),int((t+b-a)*SR));print(t,round(20*np.log10(np.sqrt((vo[s]**2).mean())/np.sqrt((bg[s]**2).mean())),1),'dB')
