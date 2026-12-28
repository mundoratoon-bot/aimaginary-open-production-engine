# Avatar window in the HUD style: draws the avatar clip over the coded ending
import sys,os
from PIL import Image,ImageDraw
W,H=720,860;X,Y=100,110
T0=46.42  # clip start on the film timeline (voice is delayed inside the clip)
import numpy as np
MT,MC=np.load('avatar/map.npy'); CTA=46.7  # original voice time -> avatar clip time
def clip(t):
    u=t-CTA
    if u<0: return max(0,MC[0]+u)
    if u<=MT[-1]: return float(np.interp(u,MT,MC))
    e=MC[-1]+(u-MT[-1]); a,b=5.3,5.95   # after the line: breathe back and forth
    if e<=b: return e
    return b-(b-a)*(1-np.cos((e-b)*np.pi/1.6))/2
def ease(u): u=max(0,min(1,u)); return 1-(1-u)**4
def comp(bgp,t,out):
    bg=Image.open(bgp).convert('RGB')
    if bg.width!=1920: bg=bg.resize((1920,1080),Image.LANCZOS)
    n=max(1,min(145,int(round(clip(t)*24))+1)); im=Image.open(f'avatar/in/{n:03d}.png').convert('RGB')
    s=1.95; w,h=int(854*s),int(480*s); im=im.resize((w,h),Image.LANCZOS)
    cx=int(427*s); im=im.crop((cx-W//2,h-H-60,cx+W//2,h-60))
    k=ease((t-46.45)/.45)
    if k<=0: bg.save(out,quality=95,subsampling=0); return
    vh=max(2,int(H*k)); y=Y+(H-vh)//2
    bg.paste(im.crop((0,(H-vh)//2,W,(H-vh)//2+vh)),(X,y))
    d=ImageDraw.Draw(bg); d.rectangle((X,y,X+W-1,y+vh-1),outline=(235,240,245),width=2)
    L=46;o=12
    for sx,sy in((0,0),(1,0),(0,1),(1,1)):
        px=X-o if sx==0 else X+W-1+o; py=y-o if sy==0 else y+vh-1+o
        d.line((px,py,px+(L if sx==0 else -L),py),fill=(255,205,40),width=5)
        d.line((px,py,px,py+(L if sy==0 else -L)),fill=(255,205,40),width=5)
    bg.save(out,quality=95,subsampling=0)
if __name__=='__main__':
    src,dst=sys.argv[1:3];os.makedirs(dst,exist_ok=True)
    for f in sorted(os.listdir(src)): comp(f'{src}/{f}',int(f[:5])/24,f'{dst}/{f}')
