# python3 mixfinal.py A|B silent.mp4 out.mp4 : take sound + library sound, cut like the picture
import subprocess,sys,numpy as np
SR=48000;V,I,O=sys.argv[1:4]
def ld(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-vn','-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True).stdout,'<f4').reshape(-1,2).astype(float)
fr=lambda n:int(n*SR/24)
lib=ld('sfx/mix.wav');T=[ld(f'real/s{i}_hw480.mp4') for i in(1,2,3,4,5)];T=[t*10**(-20/20)/np.sqrt((t**2).mean()) for t in T]
LEN=[141,141,141,116,141];ST=[66,20,18,48,30];H=43;LS=68
N=H+680+66+(5*LS+24 if V=='B' else 0);mix=np.zeros((fr(N)+SR,2))
def put(a,at,g=0,fi=.02,fo=.05):
    a=a.copy()*10**(g/20);i,o=int(fi*SR),int(fo*SR);a[:i]*=np.linspace(0,1,i)[:,None];a[-o:]*=np.linspace(1,0,o)[:,None];s=fr(at);a=a[:len(mix)-s];mix[s:s+len(a)]+=a
def seg(src,s,a,n,base): # frames of the 3D shot, trims shot 4
    p=lambda x,y:src[base+fr(x):base+fr(y)]
    if s!=3 or a+n<=107:return p(a,a+n)
    k=107-a;x,y=p(a,107+3).copy(),p(132-3,132+n-k).copy();c=min(fr(6),len(x),len(y));w=np.linspace(0,1,c)[:,None];return np.vstack([x[:-c],x[-c:]*(1-w)+y[:c]*w,y[c:]])
def both(s,a,n,at,gl,gt,fo=.05):
    put(seg(lib,s,a,n,fr(s*144)),at,gl,.02,fo)
    if gt is not None:put(seg(T[s],s,a,n,0),at,gt,.02,fo)
hit,rise=ld('sfx/hit.mp3'),ld('sfx/fly.mp3');hit/=abs(hit).max();rise/=abs(rise).max();k=int(abs(hit).mean(1).argmax());hs=hit[max(0,k-1000):k+int(2.6*SR)]
both(3,58,H,0,-1,-4);put(hs[:int(1.2*SR)],24,-9,.001,.5);t=H
if V=='B':
    for s in range(5):both(s,ST[s],LS,t,-4,None);put(hs[:int(.6*SR)],t,-14,.001,.3);t+=LS
    put(hs,t,-3,.001,1.5);t+=24
for s in range(5):both(s,0,LEN[s],t,-2,-1,.05 if s<4 else .2);t+=LEN[s]
put(hs,t,-3,.001,1.6);put(T[4][-int(2.6*SR):],t,-6,.05,2.2)
mix=np.tanh(mix[:fr(N)]*.95)/.95;mix[-fr(10):]*=np.linspace(1,0,fr(10))[:,None]
def run(af,*x):return subprocess.run(['ffmpeg','-y','-hide_banner','-nostats','-f','f32le','-ac','2','-ar',str(SR),'-i','-','-af',af,*x],input=mix.astype('<f4').tobytes(),capture_output=True)
e=run('ebur128','-f','null','-').stderr.decode();L=float(e.rsplit('I:',1)[1].split()[0]);g=-14-L
assert run(f'volume={g}dB,alimiter=limit=0.80:level=false','-ar','48000',f'sfx/final{V}.wav').returncode==0
subprocess.run(['ffmpeg','-y','-v','error','-i',I,'-i',f'sfx/final{V}.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','256k','-movflags','+faststart',O],check=True)
