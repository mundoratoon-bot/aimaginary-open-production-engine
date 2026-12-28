import cv2,numpy as np,json
from scipy import ndimage as nd
S=2
im=cv2.imread('logo_original.png')[:,:,:3]; H,W=im.shape[:2]
b,g,r=[im[...,i].astype(int) for i in range(3)]
col=((r>120)&(g<90)&(b<90))|((b>120)&(r<90)&(g<130)); dark=im.max(2)<45
lab,n=nd.label(dark); ids=np.unique(lab[nd.binary_dilation(col,iterations=3)]); ids=ids[ids>0]
core=nd.binary_fill_holes(nd.binary_closing(np.isin(lab,ids)|col,iterations=2))
l2,_=nd.label(core); s=np.bincount(l2.ravel()); s[0]=0; o=np.argsort(-s)
top=l2==o[0]; bot=l2==o[1]; print(s[o[:5]])
# bolt: bright pixels lying between the two masses
Y=np.arange(H)[:,None]
tb=np.array([np.where(top[:,x])[0].max() if top[:,x].any() else -1 for x in range(W)])
bt=np.array([np.where(bot[:,x])[0].min() if bot[:,x].any() else H*2 for x in range(W)])
between=(Y>tb[None]-60)&(Y<bt[None]+90)&~top&~bot
br=(im.min(2)>205)&between
# colour neutrality separates bolt white from cream outline
sat=(im.max(2).astype(int)-im.min(2))
lb,_=nd.label(br); sb=np.bincount(lb.ravel()); sb[0]=0
for i in np.argsort(-sb)[:6]:
    y,x=np.where(lb==i); print(i,sb[i],x.min(),y.min(),x.max(),y.max(),sat[lb==i].mean())
dbg=np.zeros((H,W,3),np.uint8); dbg[top]=(0,0,120); dbg[bot]=(120,0,0); dbg[lb==sb.argmax()]=(255,255,255)
cv2.imwrite('/tmp/w/dbg.png',dbg)
np.savez('/tmp/w/m.npz',top=top,bot=bot,bolt=lb==sb.argmax())
