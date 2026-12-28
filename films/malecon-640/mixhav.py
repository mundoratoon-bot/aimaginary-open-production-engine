# mixes the library sounds under the 30 s cut: python3 mixhav.py in.mp4 out.mp4
import subprocess,sys,json
import numpy as np
SR=48000;N=30*SR;mix=np.zeros((N,2))
def load(n):
    r=subprocess.run(['ffmpeg','-v','error','-i',f'sfx/{n}.mp3','-f','f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True).stdout
    return np.frombuffer(r,'<f4').reshape(-1,2).astype(float)
def loud(a,w=.4):
    k=int(w*SR);e=np.convolve((a**2).mean(1),np.ones(k)/k,'same');return int(e.argmax())
# name, start, length, dB peak, source offset in s ('peak-x' puts the loudest point x s after start), fades
CUES=[('pass',0,6,-5,'peak-3.4',.4,.5),('mg',1.0,4.6,-15,0,.1,.4),
('car',6,6,-7,30,.05,.3),('skid',6.2,2.6,-8,3,.05,.4),('skid',9.6,2.2,-9,11,.05,.4),('mg',6.4,5.4,-11,3,.05,.3),('boom2',9.55,2.4,-5,'peak-.06',.0,.8),
('boots',12,2.5,-9,1,.03,.2),('rifle',12.3,3.3,-6,0,.02,.3),('mg',12.2,3.6,-13,6,.05,.3),('rifle',16.6,1.3,-9,7,.02,.3),('fly',13.2,4.8,-2,'peak-2.8',.8,.5),
('pass',18,6,-12,'peak-3',.1,.2),('car',18.4,4.2,-6,62,.2,.15),('mg',18.3,3.4,-13,1.5,.05,.3),('boom',21.0,3,-2,'peak-.05',0,1.2),('slam',20.78,1.4,-3,'peak-.06',0,.5),('skid',21.25,1.2,-7,16,.02,.3),
('fly',21.7,2.6,-11,'peak-1.3',.5,.3),('fly',24,6,-2.5,'peak-2.9',.1,1.0),('mg',24.1,2.6,-17,8,.05,.8),('hit',28.4,1.6,-5,'peak-.05',0,.9)]
C={}
for n,t,L,db,off,fi,fo in CUES:
    a=C.setdefault(n,load(n)) if n not in C else C[n]
    o=int(off*SR) if not isinstance(off,str) else loud(a,.05 if float(off.split('-')[1])<.2 else .4)-int(float(off.split('-')[1])*SR)
    pre=max(0,-o);o=max(0,o);s=a[o:o+int(L*SR)-pre].copy()
    if len(s)<SR*.2: s=a[:int(L*SR)].copy();pre=0
    s*=10**(db/20)/(np.abs(s).max()+1e-9)
    f=int(fi*SR);g=int(min(fo,len(s)/SR/2)*SR)
    if f: s[:f]*=np.linspace(0,1,f)[:,None]
    if g: s[-g:]*=np.linspace(1,0,g)[:,None]
    i=int(t*SR)+pre;s=s[:max(0,N-i)];mix[i:i+len(s)]+=s
mix=np.tanh(mix*.9)/.9;mix[-int(.4*SR):]*=np.linspace(1,0,int(.4*SR))[:,None]
p=subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ac','2','-ar',str(SR),'-i','-','-af','loudnorm=I=-14:TP=-1.5:LRA=11,volume=-1.8dB','-ar','48000','sfx/mix.wav'],input=mix.astype('<f4').tobytes());assert p.returncode==0
subprocess.run(['ffmpeg','-y','-v','error','-i',sys.argv[1],'-i','sfx/mix.wav','-c:v','copy','-c:a','aac','-b:a','256k','-shortest','-movflags','+faststart',sys.argv[2]],check=True)
