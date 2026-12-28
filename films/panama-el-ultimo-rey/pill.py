# "COMENTA 3D" call to action over the ending
import sys,os
from PIL import Image,ImageDraw,ImageFont,ImageFilter
src,dst,cx=sys.argv[1],sys.argv[2],int(sys.argv[3]);T=50.35
os.makedirs(dst,exist_ok=True)
F=ImageFont.truetype('avatar/bangers-latin-400-normal.ttf',96);G=ImageFont.truetype('avatar/ibm-plex-mono-latin-700-normal.ttf',29)
W,H=700,206;K=Image.new('RGBA',(W,H));d=ImageDraw.Draw(K)
d.rounded_rectangle((4,4,W-5,H-5),30,fill=(8,14,26,232),outline=(255,205,40,255),width=5)
a,b='COMENTA ','3D';wa=d.textlength(a,F);wb=d.textlength(b,F);x=(W-wa-wb-28)/2
d.text((x,20),a,font=F,fill='white');d.rounded_rectangle((x+wa-4,24,x+wa+wb+28,130),16,fill=(255,205,40));d.text((x+wa+12,20),b,font=F,fill=(200,16,30))
s='y te mando la guía por mensaje';d.text(((W-d.textlength(s,G))/2,145),s,font=G,fill=(255,255,255))
for i in range(int(T*24)+1,1326):
    u=min(1,(i/24-T)/.42);k=1+2.2*(u-1)**3+1.2*(u-1)**2
    import math
    if u>=1:k=1+.018*math.sin((i/24-T-.42)*5)
    im=Image.open(f'{src}/{i:05d}.jpg').convert('RGB');P=K.resize((max(1,int(W*k)),max(1,int(H*k))),Image.LANCZOS)
    im.paste(P,(cx-P.width//2,925-P.height//2),P);im.save(f'{dst}/{i:05d}.jpg',quality=95,subsampling=0)
