"""Pista original sintetizada + efectos colocados según edit.json. Escribe audio.wav y audio.json (niveles reales)."""
import json, sys, wave
import numpy as np
E=json.load(open('edit.json')); SR=44100; B=60/E['bpm']; N=int(E['pulsos']*B*SR); rng=np.random.default_rng(E['semilla'])
mus=np.zeros((N,2)); sfx=np.zeros((N,2)); duck=np.ones(N)
T=lambda d:np.arange(int(d*SR))/SR
def put(bus,b,x,g=1,pan=0):
    i=int(b*B*SR); 
    if i>=N: return
    x=x[:N-i]; bus[i:i+len(x),0]+=x*g*min(1,1-pan); bus[i:i+len(x),1]+=x*g*min(1,1+pan)
def filt(x,lo,hi):
    F=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); F*=1/(1+(lo/np.maximum(f,1))**6)**.5/(1+(f/hi)**6)**.5; return np.fft.irfft(F,len(x))
nz=lambda d:rng.standard_normal(int(d*SR))
def kick():
    t=T(.32); return np.tanh(2.2*np.sin(2*np.pi*(48*t+5.2*(1-np.exp(-t*34))))*np.exp(-t*9))*.9
def clap():
    t=T(.22); e=sum(np.where(t>d,np.exp(-(t-d)*(60 if d<.02 else 22)),0) for d in(0,.011,.022)); return filt(nz(.22),900,7000)*e*.35
def hat(d=.05): t=T(d); return filt(nz(d),7000,16000)*np.exp(-t*(3/d))*.35
def saw(f,t,det=.006): return sum(((t*f*(1+k*det)+p)%1)*2-1 for k,p in((-1,.1),(0,.4),(1,.8)))/3
def bass(f,d):
    t=T(d); x=saw(f,t)+.8*np.sin(2*np.pi*f*t); return np.tanh(filt(x,30,520)*1.8)*np.minimum(1,t*200)*np.exp(-t*3.2)*np.clip((d-t)*80,0,1)*.6
def stab(fs,d):
    t=T(d); return filt(sum(saw(f,t,.009) for f in fs),180,3600)*np.exp(-t*7)*np.minimum(1,t*300)*.22
m=lambda n:440*2**((n-69)/12)
roots=[33,33,36,31]  # La, La, Do, Sol
K,C,H,O=kick(),clap(),hat(),hat(.16)
for b in range(E['pulsos']):
    bar=b//4; r=roots[bar%4]; brk=20<=b<24; end=b>=33
    if not brk and not end:
        put(mus,b,K,.95); i=int(b*B*SR); n=int(.24*SR); duck[i:i+n]=np.minimum(duck[i:i+n],np.linspace(.25,1,n)[:len(duck[i:i+n])])
        if b%2 and b>=4: put(mus,b,C,.9)
    if b>=2 and not end:
        put(mus,b+.5,O if b>=8 and not brk else H,.6,.2)
        for q in(.25,.75): put(mus,b+q,H,.35 if b<8 else .5,-.25)
    if not end:
        pat=[0,.75,1.5,2.5,3.25] if not brk else [0]
        if b%4==0:
            for p in pat: put(mus,b+p,bass(m(r+(12 if p==2.5 else 0)),.42 if not brk else 1.7),.8)
            if b>=8:
                for p in([0,1.5,3] if not brk else [0,.75,1.5,2.25,3]): put(mus,b+p,stab([m(r+36),m(r+39 if r!=36 else r+40),m(r+43),m(r+46)],.45),1.1 if not brk else .8,.3*(-1)**int(p*2))
for q in np.arange(23,24,.125): put(mus,q,C,.25+.5*(q-23))
for q in np.arange(7,8,.25): put(mus,q,C,.3+.4*(q-7))
t=T(2.2); put(mus,33,filt(sum(saw(m(n),t,.008) for n in(33,57,60,64,71)),60,2600)*np.exp(-t*1.7)*.42,1)
# efectos
def sweep(d,f0,f1,up):
    x=nz(d); n=len(x); o=np.zeros(n); W=2048; w=np.hanning(W)
    for i in range(0,n-W,W//4):
        u=i/n; f=f0*(f1/f0)**u; o[i:i+W]+=filt(x[i:i+W]*w,f*.6,f*1.6)*w
    u=np.arange(n)/n; return o*(u**2.2 if up else np.sin(np.pi*u)**2)*.9
def fxs(k):
    if k=='clic': t=T(.05); return (np.sin(2*np.pi*2300*t)*np.exp(-t*190)+filt(nz(.05),3000,12000)*np.exp(-t*260)*.6)*.5,0
    if k=='golpe': t=T(.35); return np.tanh(3*np.sin(2*np.pi*(62*t+3*(1-np.exp(-t*40))))*np.exp(-t*13))*.6+filt(nz(.35),300,3000)*np.exp(-t*38)*.5,0
    if k=='impacto': t=T(1.3); return np.tanh(2.6*np.sin(2*np.pi*(38*t+6*(1-np.exp(-t*20))))*np.exp(-t*3.4))*.8+filt(nz(1.3),200,9000)*np.exp(-t*7)*.45,0
    if k=='barrido': return sweep(.42,500,5200,False)*1.3,.21
    if k=='subida': return sweep(.5*B,700,7000,True)*1.2,0
    if k=='papel': t=T(.14); return filt(nz(.14),1800,9000)*np.exp(-t*30)*(1+.8*np.sign(np.sin(2*np.pi*70*t)))*.45,0
    if k=='rasgado':
        t=T(.45); g=np.repeat(rng.random(60)**2,len(t)//60+1)[:len(t)]; return filt(nz(.45),1400,9500)*g*np.sin(np.pi*np.clip(t/.45,0,1))**.5*1.1,.12
for i,a in enumerate(E['acciones']):
    x,pre=fxs(a['sfx']); put(sfx,max(0,a['b']-pre/B),x,1,.25*(-1)**i)
for b in(6,22,29): put(sfx,b-0,sweep(2*B if b!=29 else B,300,6000,True),.55)
d=np.sqrt(duck)[:,None]; mix=mus*.62*(.55+.45*d)+sfx*.6
mix[-int(.35*SR):]*=np.linspace(1,0,int(.35*SR))[:,None]
mix=np.tanh(mix*1.15); mix*=.89/abs(mix).max()
w=wave.open('audio.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype('<i2').tobytes()); w.close()
mono=mix.mean(1); fps=60; F=int(N/SR*fps); spec=[]; ed=np.geomspace(45,12000,33)
for i in range(F):
    a=int(i/fps*SR); s=mono[max(0,a-1024):a+1024]; s=np.pad(s,(0,2048-len(s)))*np.hanning(2048); f=abs(np.fft.rfft(s)); fr=np.fft.rfftfreq(2048,1/SR)
    spec.append([float(f[(fr>=ed[j])&(fr<max(ed[j+1],ed[j]+22))].max(initial=0)*(1+j*.18)) for j in range(32)])
spec=np.array(spec); spec=np.log1p(spec); spec/=spec.max()
wavef=lambda x:[round(float(v),3) for v in (lambda q:q/max(q.max(),1e-9))(np.array([np.sqrt((c**2).mean()) for c in np.array_split(x.mean(1),420)]))]
json.dump({'fps':fps,'espectro':np.round(spec,3).tolist(),'musica':wavef(mus),'efectos':wavef(sfx)},open('audio.json','w'))
print('audio',N/SR,'s')
