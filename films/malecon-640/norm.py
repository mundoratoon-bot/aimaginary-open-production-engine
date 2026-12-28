# cleans and joins the five takes: crops bars, removes star flashes, rescued shot 4
import subprocess,numpy as np,sys
W,H=854,480
def rd(f,vf='null'):
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-vf',vf+f',scale={W}:{H}:flags=lanczos','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True,check=True).stdout
    return np.frombuffer(r,'u1').reshape(-1,H,W,3).copy()
s1=rd('real/s1_hw480.mp4');s2=rd('real/s2_hw480.mp4','crop=756:424:49:27');s5=rd('real/s5_hw480.mp4','crop=782:440:36:29');s3=rd('real/s3_hw480.mp4')
x=np.linspace(0,1,W)
def fade(a,b): return np.clip((b-x)/(b-a),0,1)[None,:,None]
S=s3.astype(float)
for n,e in((48,.17),(50,.22),(52,.27),(59,.2),(72,.3),(74,.36),(76,.60)):
    m=fade(e,e+.05);S[n]=S[n]*(1-m)+(S[n-1]+S[n+1])/2*m
s3=S.round().astype('u1')
a=rd('real/s4_hw480.mp4').astype(float);k=8
s4=list(a[:103]);s4+=[a[103+i]*(1-(i+1)/9)+a[128+i]*((i+1)/9) for i in range(k)];s4+=list(a[136:141])
s4=np.round(np.stack(s4)).astype('u1')
A=[q[:141] for q in(s1,s2,s3,s4,s5)];print([len(q) for q in A])
p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r','24','-i','-','-c:v','libx264','-crf','10','-preset','medium','-pix_fmt','yuv420p','-movflags','+faststart','real/R480.mp4'],stdin=subprocess.PIPE)
for q in A:p.stdin.write(q.tobytes())
p.stdin.close();p.wait()
from PIL import Image
Image.fromarray(np.vstack([np.hstack([s3[i] for i in(48,50,59)]),np.hstack([s3[i] for i in(72,74,76)])])).save('real/st2.jpg')
