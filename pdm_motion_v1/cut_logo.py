import cv2,numpy as np
from scipy import ndimage as nd
im=cv2.imread('logo_original.png')[:,:,:3]; H,W=im.shape[:2]; print(W,H)
b,g,r=[im[...,i].astype(int) for i in range(3)]
red=(r>120)&(g<90)&(b<90); blue=(b>120)&(r<90)&(g<130)
dark=(im.max(2)<45)
col=red|blue
# black mass touching the coloured letters
lab,n=nd.label(dark); ids=np.unique(lab[nd.binary_dilation(col,iterations=3)]); ids=ids[ids>0]
sz=nd.sum(dark,lab,ids); print(sorted(zip(sz,ids))[-6:])
core=np.isin(lab,ids)|col
core=nd.binary_fill_holes(nd.binary_closing(core,iterations=2))
l2,_=nd.label(core); s=np.bincount(l2.ravel()); s[0]=0; core=l2==s.argmax()
print('core touches border',core[0].any(),core[-1].any(),core[:,0].any(),core[:,-1].any(),core.mean())
cv2.imwrite('/tmp/w/core.png',(core*255).astype(np.uint8))
np.save('/tmp/w/core.npy',core)
