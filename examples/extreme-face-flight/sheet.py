import json,sys
from PIL import Image,ImageDraw,ImageFont
ts=[float(x) for x in sys.argv[2].split(',')];c=int(sys.argv[3]);H=json.load(open('out/path.json'))['H']
w,h=480,270;f=ImageFont.load_default(20);r=-(-len(ts)//c);S=Image.new('RGB',(c*w,r*(h+30)),(20,20,20));d=ImageDraw.Draw(S)
for i,t in enumerate(ts):
  n=min(int(round(t*24)),671);x,y=i%c*w,i//c*(h+30);S.paste(Image.open(f'fr/{n+1:04d}.png').convert('RGB').resize((w,h)),(x,y))
  k=H[n];l='dentro de la pupila' if k is None else (f'{k:.1f} cm' if t<22.9 else f'{k*10:.2f} mm')
  d.text((x+8,y+h+3),f'{t:g} s   altura {l}',fill=(245,212,80),font=f)
S.save(sys.argv[1])
