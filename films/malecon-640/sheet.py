import sys
from PIL import Image
d,out,*fs=sys.argv[1:];W=960;im=Image.new('RGB',(W*2,540*((len(fs)+1)//2)))
for i,f in enumerate(fs): im.paste(Image.open(f'{d}/{int(round(float(f)*24)):05d}.jpg').resize((W,540)),((i%2)*W,i//2*540))
im.save(out,quality=88)
