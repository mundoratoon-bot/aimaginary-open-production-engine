"""Locución: corta la toma por frases, la encaja en la rejilla (inicio, hueco en s) y la procesa -> vo/voz.wav (seca+graves) y vo/voz_rev.wav (reverb del logo)"""
import subprocess,sys,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,fftconvolve
SR=48000
def rd(p,af='anull'): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-af',af,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,np.float32).astype(float)
# texto, corte en la toma, inicio en el vídeo, duración máxima, ganancia dB
L=[('quien cae primero',.0,1.36,.03,1.36,0),('en panama',1.45,2.38,1.5,.74,0),('nadie discute',2.40,3.66,2.25,.80,1),('aqui se pelea',3.70,4.95,3.03,1.08,1),
 ('fuego',5.05,5.72,4.13,.43,1),('hielo',5.82,6.45,4.51,.43,1),('rayo',6.57,7.27,4.89,.43,1),('puño',7.39,8.02,5.27,.42,1),
 ('sin reglas',8.09,9.06,5.65,.70,0),('sin piedad',9.06,10.03,6.33,.62,1),('todos contra todos',10.20,11.57,6.94,.98,0),('un istmo',11.70,12.45,7.92,.52,0),('mil golpes',12.52,13.52,8.42,.62,1),
 ('tres',13.68,14.24,9.02,.36,1),('dos',14.40,15.0,9.39,.36,1),('uno',15.21,15.84,9.76,.40,2),
 ('PANAMANIAN',16.0,17.025,10.52,.74,5.5),('DEATH',17.025,17.73,11.25,.46,6),('MATCH',17.76,18.62,11.66,.78,6.5),('la saga',18.80,19.88,12.76,.84,1),('siguenos',20.03,20.95,13.66,.80,1)]
N=15*SR; dry=np.zeros(N+SR); send=np.zeros(N+SR)
src=sys.argv[1] if len(sys.argv)>1 else 'vo/hugo_tomaA.mp3'; raw=rd(src)
def comp(x,th=.12,ra=4.,at=.002,re=.06):
    e=np.abs(x); g=np.zeros_like(e); s=0.; ca,cr=np.exp(-1/(at*SR)),np.exp(-1/(re*SR))
    for i,v in enumerate(e): s=(ca if v>s else cr)*s+(1-(ca if v>s else cr))*v; g[i]=s
    return x*np.where(g>th,(np.maximum(g,1e-6)/th)**(1/ra-1),1.)
for k,(t,a,b,at,du,g) in enumerate(L):
    x=raw[int(a*SR):int(b*SR)].copy(); e=np.abs(x)>.03*np.abs(x).max(); i0=max(0,int(np.argmax(e))-240); i1=len(x)-int(np.argmax(e[::-1])); x=x[i0:min(len(x),i1+960)]
    n=min(240,len(x)); x[:n]*=np.linspace(0,1,n); x[-960:]*=np.linspace(1,0,960)
    tp=max(1.,len(x)/SR/du); sf.write('/tmp/w/_s.wav',np.r_[x,np.zeros(4800)],SR); pit=2**((-3.5 if k<16 else -4.5 if k!=19 else -6)/12)
    m=rd('/tmp/w/_s.wav',f'rubberband=tempo={tp}:pitch={pit}:formant=shifted:pitchq=quality:transients=crisp'); lo=rd('/tmp/w/_s.wav',f'rubberband=tempo={tp}:pitch={pit/2}:formant=preserved')
    q=max(len(m),len(lo)); m=np.r_[m,np.zeros(q-len(m))]; lo=np.r_[lo,np.zeros(q-len(lo))]; m/=np.abs(m).max(); lo/=np.abs(lo).max()+1e-9
    lo=sosfilt(butter(2,[70,900],'band',fs=SR,output='sos'),lo); y=m+(.42 if k>=16 else .28)*lo
    y=sosfilt(butter(2,85,'high',fs=SR,output='sos'),y); y=y+.35*sosfilt(butter(1,[2200,6000],'band',fs=SR,output='sos'),y)
    y=np.tanh(1.9*comp(y)/.45)*.6; r=np.sqrt((y[np.abs(y)>.05]**2).mean()); y*=.2/r*10**(g/20); i=int(at*SR); y=y[:len(dry)-i]; dry[i:i+len(y)]+=y; send[i:i+len(y)]+=y*(1. if k>=16 else .22)
    print(f'{t:20s} {at:6.2f} -> {at+len(x)/SR/tp:6.2f}  x{tp:.2f}')
R=np.random.default_rng(3); T=np.arange(int(1.5*SR))/SR; W=[]
for c in (0,1):
    ir=sosfilt(butter(2,[250,5000],'band',fs=SR,output='sos'),R.standard_normal(len(T)))*np.exp(-T*4.2); ir[:int(.018*SR)]=0; ir/=np.sqrt((ir**2).sum()); W.append(fftconvolve(send,ir*.33)[:N])
sf.write('vo/voz.wav',dry[:N],SR,subtype='FLOAT'); sf.write('vo/voz_rev.wav',np.stack(W,1),SR,subtype='FLOAT')
