import cv2,numpy as np,json
from scipy import ndimage as nd
S=2;P=40
im=cv2.imread('logo_original.png')[:,:,:3]
z=np.load('/tmp/w/m.npz'); 
pad=lambda m,v=0:np.pad(m,((P,P),(P,P))+((0,0),)*(m.ndim-2),constant_values=v)
im=pad(im); M={k:pad(z[k]) for k in z}
H,W=im.shape[:2]
up=lambda m:cv2.GaussianBlur(cv2.resize(m.astype(np.float32),(W*S,H*S),interpolation=cv2.INTER_CUBIC),(0,0),1.0)
big=cv2.resize(im,(W*S,H*S),interpolation=cv2.INTER_LANCZOS4).astype(float)
CREAM=np.array([226,240,250.])
def sticker(m,out,fillbolt=None):
    d=nd.distance_transform_edt(m<.5); a=np.clip(out-d,0,1); k=np.clip(d-.3,0,1)[...,None]
    return np.dstack([big*(1-k)+CREAM*k,a*255]).clip(0,255).astype(np.uint8)
core=nd.binary_closing(M['top']|M['bot']|M['bolt'],iterations=2)
full=sticker(up(core),9*S); cv2.imwrite('layers/full.png',full)
tb=(M['top']|M['bot']); 
cv2.imwrite('layers/top.png',sticker(up(M['top']),7*S)); cv2.imwrite('layers/bot.png',sticker(up(M['bot']),7*S))
bo=up(nd.binary_opening(M['bolt'],iterations=1)); d=nd.distance_transform_edt(bo<.5)
bc=np.full(big.shape,255.); bc*= (1-np.clip(d-.3,0,1))[...,None]
cv2.imwrite('layers/bolt.png',np.dstack([bc,np.clip(10*S-d,0,1)*255]).astype(np.uint8))
b,g,r=[big[...,i] for i in range(3)]
t=up(M['top'])>.5; bt=up(M['bot'])>.5
mk={'red':(r>110)&(g<110)&(b<110)&t,'blue':(b>110)&(r<110)&(g<150)&(t|bt),'white':(np.minimum(np.minimum(r,g),b)>128)&nd.binary_erosion(t,iterations=7)}
comp={}
for n,m in mk.items():
    m=nd.binary_closing(m,iterations=2); l,_=nd.label(m); s=np.bincount(l.ravel()); s[0]=0
    comp[n]=[]
    for i in np.argsort(-s)[:16]:
        y,x=np.where(l==i); comp[n].append((x.mean(),s[i],y.mean(),l==i))
P2=P*S
let={}
W_=sorted([c for c in comp['white'] if c[1]>12000],key=lambda c:c[0]); print(len(W_))
R=sorted([c for c in comp['red'] if c[1]>50000],key=lambda c:c[0]); print(len(R))
B=sorted([c for c in comp['blue'] if c[1]>50000],key=lambda c:c[0]); print(len(B))
meta={}
def save(name,m,plate,region):
    # letter + its highlights/halftone on a black plate, clipped to the logo mass
    f=nd.binary_fill_holes(nd.binary_closing(m,iterations=8)) if name[0]!='s' else nd.binary_fill_holes(m)
    dd=nd.distance_transform_edt(~f)
    own=np.clip(1.5*S-dd,0,1)[...,None]
    c=big*own; a=np.clip(plate-dd,0,1); k=np.clip(dd-(plate-5*S),0,1)[...,None]
    c=c*(1-k)+CREAM*k
    y,x=np.where(a>0); x0,x1,y0,y1=x.min(),x.max()+1,y.min(),y.max()+1
    cv2.imwrite(f'layers/{name}.png',np.dstack([c,a*255])[y0:y1,x0:x1].clip(0,255).astype(np.uint8))
    meta[name]=[int(x0),int(y0),int(x1),int(y1)]
names=['s1']+[f'p{i}' for i in range(10)]+['s2']
for n,c in zip(names,W_): save(n,c[3],14*S,t)
for i,c in enumerate(R): save(f'd{i}',c[3],17*S,t)
for i,c in enumerate(B): save(f'm{i}',c[3],17*S,bt)
meta['size']=[W*S,H*S]; json.dump(meta,open('layers/meta.json','w'))
# check
chk=np.full((H*S,W*S,3),(90,140,60),float)
def ov(dst,s,x,y):
    h,w=s.shape[:2]; a=s[...,3:]/255.; dst[y:y+h,x:x+w]=dst[y:y+h,x:x+w]*(1-a)+s[...,:3]*a
c1=chk.copy(); ov(c1,full,0,0); c2=chk.copy()
for n,v in meta.items():
    if n!='size': ov(c2,cv2.imread(f'layers/{n}.png',-1),v[0],v[1])
ov(c2,cv2.imread('layers/bolt.png',-1),0,0)
cv2.imwrite('/tmp/w/chk.jpg',cv2.resize(np.hstack([c1,c2]),(2000,683),interpolation=cv2.INTER_AREA))
