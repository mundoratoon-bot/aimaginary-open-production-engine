// Escenas: cada función dibuja en un lienzo de 1920×1080 a partir del pulso b. Sin estado: mismo b, misma imagen.
const X=1920,Y=1080,cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,u)=>a+(b-a)*u;
const ease={expo:u=>u>=1?1:u<=0?0:1-2**(-10*u),back:u=>{u=cl(u);const c=1.9;return 1+(c+1)*(u-1)**3+c*(u-1)**2},inOut:u=>{u=cl(u);return u<.5?4*u**3:1-(-2*u+2)**3/2},sine:u=>.5-.5*Math.cos(Math.PI*cl(u))};
const rnd=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const A=[];let NF=1;const cache=new Map();
const memo=(k,f)=>{if(!cache.has(k)){if(cache.size>90)cache.delete(cache.keys().next().value);cache.set(k,f())}return cache.get(k)};
const Z=1000;
const fr=b=>NF===1?0:Math.floor(((b/8)%1+1)%1*NF)%NF;                 // el actor da un ciclo cada 8 pulsos
const paso=(b,n=4)=>Math.floor(b*n)/n;                                 // animación "a saltos" para el papel
const px=(i,fn,key)=>memo(key+i,()=>{const c=cv(Z,Z),g=c.getContext('2d');g.drawImage(A[i],0,0,Z,Z);const d=g.getImageData(0,0,Z,Z);fn(d.data);g.putImageData(d,0,0);return c});
const lum=(d,k)=>(d[k]*.3+d[k+1]*.59+d[k+2]*.11)/255;
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const tintas=(i,cols,cor=[],con=1.25)=>px(i,d=>{const C=cols.map(hex),n=C.length;for(let k=0;k<d.length;k+=4){if(!d[k+3])continue;let l=cl((lum(d,k)-.5)*con+.5);
  let c;if(cor.length){let q=0;while(q<cor.length&&l>cor[q])q++;c=C[q]}else{const p=l*(n-1),a=Math.min(n-2,p|0),u=p-a;c=C[a].map((v,j)=>mix(v,C[a+1][j],u))}d[k]=c[0];d[k+1]=c[1];d[k+2]=c[2]}},'t'+cols+cor+con);
const silueta=(i,col)=>memo('s'+col+i,()=>{const c=cv(Z,Z),g=c.getContext('2d');g.drawImage(A[i],0,0,Z,Z);g.globalCompositeOperation='source-in';g.fillStyle=col;g.fillRect(0,0,Z,Z);return c});
const borde=(i,r,col='#fff')=>memo('b'+r+col+i,()=>{const c=cv(Z+200,Z+200),g=c.getContext('2d'),s=silueta(i,col);for(let a=0;a<48;a++)g.drawImage(s,100+Math.cos(a/48*6.2832)*r,100+Math.sin(a/48*6.2832)*r);g.drawImage(s,100,100);return c});
const rasgado=(i,r)=>memo('r'+r+i,()=>{const c=cv(Z+200,Z+200),g=c.getContext('2d'),s=borde(i,r,'#f6f1e6').getContext('2d').getImageData(0,0,Z+200,Z+200),o=g.createImageData(Z+200,Z+200),W=Z+200,
  n=(x,y,f)=>{const a=x/f,b=y/f,i=a|0,j=b|0,u=a-i,v=b-j,q=(p,z)=>rnd(p*17.3+z*91.7+f);return mix(mix(q(i,j),q(i+1,j),u),mix(q(i,j+1),q(i+1,j+1),u),v)-.5};
  for(let y=0;y<W;y++)for(let x=0;x<W;x++){const dx=(n(x,y,46)*52+n(x,y,9)*17)|0,dy=(n(y+400,x,46)*52+n(y,x,9)*17)|0,k=(cl(y+dy,0,W-1)*W+cl(x+dx,0,W-1))*4,m=(y*W+x)*4,p=n(x,y,3)*14;for(let q=0;q<3;q++)o.data[m+q]=s.data[k+q]+p;o.data[m+3]=s.data[k+3]>90?255:0}
  g.putImageData(o,0,0);return c});
const trama=(i,cell=11,tinta='#15130f')=>memo('h'+cell+tinta+i,()=>{const c=cv(Z,Z),g=c.getContext('2d'),t=cv(Z,Z),q=t.getContext('2d');q.filter='grayscale(1) contrast(1.35) brightness(1.08)';q.drawImage(A[i],0,0,Z,Z);const d=q.getImageData(0,0,Z,Z).data;
  g.drawImage(silueta(i,'#f6f1e6'),0,0);g.globalCompositeOperation='source-atop';g.fillStyle=tinta;const co=Math.SQRT1_2;g.beginPath();
  for(let u=-Z;u<Z;u+=cell)for(let v=0;v<Z*1.5;v+=cell){const x=(v-u)*co,y=(v+u)*co;if(x<0||y<0||x>=Z||y>=Z)continue;const k=((y|0)*Z+(x|0))*4;if(!d[k+3])continue;const r=Math.sqrt(1-d[k]/255)*cell*.78;if(r>.6){g.moveTo(x+r,y);g.arc(x,y,r,0,7)}}g.fill();return c});
const pon=(g,im,x,h,o={})=>{const e=im.width/Z,s=h*e,pad=(im.width-Z)/2*h/Z;g.save();g.translate(x,(o.y??Y)+6);if(o.r)g.rotate(o.r);if(o.fx)g.scale(-1,1);if(o.a!=null)g.globalAlpha=o.a;if(o.sombra){g.shadowColor='rgba(0,0,0,.5)';g.shadowBlur=50;g.shadowOffsetX=18;g.shadowOffsetY=12}g.drawImage(im,-s/2,-h-pad,s,s);g.restore()};
const txt=(g,s,x,y,z,col,f='Anton',al='left')=>{g.font=`${f==='Anton'?400:f==='Mono'?500:800} ${z}px ${f}`;g.textAlign=al;g.fillStyle=col;g.fillText(s,x,y)};
const fondo=(g,c)=>{g.fillStyle=c;g.fillRect(-60,-60,X+120,Y+120)};
const H=1040;let EQ=[];

function filas(g,b){['HECHO CON CÓDIGO','AIMAGINARY','HECHO CON CÓDIGO'].forEach((s,k)=>{g.font='400 400px Anton';const w=g.measureText(s+' · ').width,dir=k%2?-1:1,o=(((b*150*dir)+k*430)%w+w)%w;for(let x=-w+o-w;x<X;x+=w)txt(g,s+' · ',x,352+k*362,400,k===1?'#fff':'#160a04')})}
function muro(g,b){fondo(g,'#ff6a13');filas(g,b);const i=fr(b),k=ease.back((b-2)/.35),z=H*(1+.05*Math.exp(-Math.max(0,b%1)*7));
  if(b>=2)pon(g,borde(i,11),960,z*mix(.96,1,k),{sombra:1});pon(g,A[i],960,z*(b>=2?mix(.96,1,k):1),{sombra:b<2})}
function clones(g,b){const q=g.createRadialGradient(960,560,80,960,560,1150);q.addColorStop(0,'#d8480a');q.addColorStop(1,'#120503');g.fillStyle=q;fondo(g,q);
  const i=fr(b),c=b>=7?['#25001a','#ff3d9a','#ffd0ea']:b>=6?['#101a00','#7fae00','#e6ff8a']:['#120400','#b8450c','#ffb27a'],j=ease.inOut((b-7.5)/.5);
  for(let n=4;n>=1;n--){const on=n<=2?b-4:b-5;if(on<0)continue;const u=ease.expo(on/.7)*(1-j);for(const s of[-1,1]){const l=Math.ceil(n/1);pon(g,tintas((i+NF-n*3)%NF,c),960+s*l*215*u,H*(1-l*.055))}}
  pon(g,borde(i,11),960,H,{sombra:1});pon(g,A[i],960,H)}
const LK=[['#dfe3e8',['#08090b','#7d858f','#ffffff']],['#0c1836',['#040816','#27427e','#cfe0ff']],['#b9f01a',['#0c1200','#4d6b00','#efffb0']],['#ff5fb0',['#2a0016','#c2186b','#ffe1f0']],['#ff7a1a',null],['#efe9da',['#2a2118','#a58f6d','#fffaf0']]];
function look(g,n,i,w,h){g.fillStyle=LK[n][0];g.fillRect(0,0,w,h);const im=LK[n][1]?tintas(i,LK[n][1]):A[i],z=Math.max(h*1.0,w*.98);g.drawImage(im,w/2-z/2,h-z+4,z,z)}
function looks(g,b){fondo(g,'#0b0b0c');const i=fr(b),w=X/3,h=Y/2,sel=b<11?Math.floor((b-8)*2)%6:4,zz=ease.inOut((b-11.35)/.65);
  g.save();const cx=w*1.5,cy=h*1.5,s=mix(1,3,zz);g.translate(mix(0,X/2,zz),mix(0,Y/2,zz));g.scale(s,s);g.translate(-mix(0,cx,zz),-mix(0,cy,zz));
  for(let n=0;n<6;n++){const u=ease.back((b-8-n*.08)/.3);if(u<=0)continue;g.save();g.translate((n%3+.5)*w,((n/3|0)+.5)*h);g.scale(u,u);g.beginPath();g.rect(-w/2+4,-h/2+4,w-8,h-8);g.clip();g.translate(-w/2,-h/2);look(g,n,i,w,h);
    if(b>=11&&n!==4){g.fillStyle='rgba(8,8,9,.72)';g.fillRect(0,0,w,h)}g.restore();
    if(n===sel&&b>8.4&&zz<.3){g.strokeStyle='#c6f432';g.lineWidth=14;g.strokeRect((n%3)*w+10,(n/3|0)*h+10,w-20,h-20)}}g.restore()}
function brutal(g,b){const s=paso(b,6),i=fr(s),jx=(rnd(s*9)-.5)*10,jy=(rnd(s*13)-.5)*8;fondo(g,'#efece6');
  g.fillStyle='#e0301e';g.fillRect(0,0,mix(0,560,ease.expo((b-12)/.5)),Y);g.fillStyle='#0b0b0b';g.fillRect(1500,0,420,190);[[1500,560,120],[250,200,150],[1720,420,54]].forEach(([x,y,r],k)=>{g.beginPath();g.arc(x+jx*k,y,r*ease.back((b-12-k*.1)/.4)||0,0,7);g.fill()});
  const z=1500*mix(1.1,1,ease.expo((b-12)/.8));pon(g,borde(i,7,'#080808'),1010+jx,z,{y:Y+330+jy,r:-.09});
  pon(g,tintas(i,['#080808','#f4f1ea'],[.47],1.5),1010+jx,z,{y:Y+330+jy,r:-.09});
  if(b>=13){g.save();g.translate(1890,1050);g.rotate(-Math.PI/2);g.font='400 100px Anton';const bz=1000/g.measureText('BRUTAL').width*100;txt(g,'BRUTAL',mix(-900,0,ease.expo((b-13)/.4)),0,bz,'#e0301e');g.restore()}
  g.fillStyle='rgba(0,0,0,.55)';for(let k=0;k<260;k++){const q=rnd(k+s*31)*3.2;g.fillRect(rnd(k*3+s)*X,rnd(k*7+s*2)*Y,q,q)}}
function suizo(g,b){const i=fr(b),u=ease.expo((b-14)/.7);fondo(g,'#f2e8d2');g.fillStyle='#b9301c';g.beginPath();g.moveTo(X,0);g.lineTo(X,Y);g.lineTo(X-1150*u,Y);g.lineTo(X-480*u,0);g.fill();g.fillStyle='#4b0f0b';g.beginPath();g.arc(1310,430,330*u,0,7);g.fill();
  pon(g,tintas(i,['#4b0f0b','#b9301c','#f2e8d2'],[.3,.56],1.25),1310,1180,{y:Y+90});
  g.strokeStyle='#120605';g.lineWidth=3;[480,960,1440].forEach(x=>{g.beginPath();g.moveTo(x,0);g.lineTo(x,Y*u);g.stroke()});g.beginPath();g.moveTo(0,300);g.lineTo(X*u,300);g.stroke();
  if(b>=15){const v=ease.expo((b-15)/.35);txt(g,'08',60-(1-v)*300,1000,560,'#120605','Inter')}
  txt(g,'Estudio de edición',62,120,64,'#120605','Inter');txt(g,'por código',62,196,64,'#b9301c','Inter');txt(g,'AIMAGINARY',62,268,30,'#120605','Inter')}
const estrella=(g,x,y,r,a,c,p=7)=>{g.save();g.translate(x,y);g.rotate(a);g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=14;g.shadowOffsetY=8;g.fillStyle=c;g.beginPath();for(let k=0;k<p*2;k++){const q=k/p/2*6.2832,R=k%2?r*.42:r*(.85+rnd(k+x)*.3);g.lineTo(Math.cos(q)*R,Math.sin(q)*R)}g.fill();g.restore()};
const tiza=(g,x0,y0,x1,y1,c,w,s)=>{const L=Math.hypot(x1-x0,y1-y0),n=L/5|0;g.fillStyle=c;for(let k=0;k<n;k++){const u=k/n,x=mix(x0,x1,u),y=mix(y0,y1,u);for(let q=0;q<4;q++){const e=k*4+q+s*97;if(rnd(e)<.22)continue;const r=w*(.2+rnd(e+.3)*.34);g.beginPath();g.arc(x+(rnd(e+.5)-.5)*w,y+(rnd(e+.7)-.5)*w,r,0,7);g.fill()}}};
function pop(g,b){const s=paso(b,5),i=fr(s);fondo(g,'#e9b43a');g.fillStyle='#46b3c4';for(let k=-2;k<16;k++){g.beginPath();for(let y=-20;y<=Y+20;y+=30)g.lineTo(k*150+Math.sin(y/210+s*.9)*46,y);for(let y=Y+20;y>=-20;y-=30)g.lineTo(k*150+75+Math.sin(y/210+s*.9)*46,y);g.fill()}
  const e=ease.back((b-16)/.45),col=b>=19;
  if(b>=17)[[300,280,150,.2,'#e2672d'],[1640,240,120,.6,'#e8467c'],[1690,800,170,.1,'#e2672d'],[230,830,120,.9,'#f6f1e6']].forEach((q,k)=>{const u=ease.back((b-17-k*.12)/.3);if(u>0)estrella(g,q[0],q[1],q[2]*u,q[3]+(rnd(s*3+k)-.5)*.14,q[4])});
  if(b>=18){const v=ease.expo((b-18)/.7);for(let k=0;k<26;k++){const a=k/26*6.2832+.06,r0=470+rnd(k)*90,r1=r0+(430+rnd(k+9)*420)*v,x=960,y=520;tiza(g,x+Math.cos(a)*r0,y+Math.sin(a)*r0*.85,x+Math.cos(a)*r1,y+Math.sin(a)*r1*.85,k%2?'#fffdf4':'#ffd21c',17,k+Math.floor(s*5)%3)}}
  const y=Y+(1-e)*900,r=(rnd(s*5)-.5)*.018;pon(g,rasgado(i,46),960,1000,{sombra:1,y,r});pon(g,col?A[i]:trama(i,11),960,1000,{y,r})}
function capas(g,b){const o=ease.back((b-20)/.9)*(1-ease.inOut((b-23.45)/.5)),i=fr(b);fondo(g,'#0d0c0c');g.fillStyle='rgba(255,140,60,.12)';for(let x=30;x<X;x+=60)for(let y=30;y<Y;y+=60){g.beginPath();g.arc(x,y,3,0,7);g.fill()}
  const L=[['fondo',q=>fondo(q,'#ff6a13')],['tipografía',q=>filas(q,b)],['borde',q=>pon(q,borde(i,11),960,H)],['actor',q=>pon(q,A[i],960,H)]];
  L.forEach(([n,f],k)=>{const d=(k-1.5)*o,s=mix(1,.56,o),sh=.3*o;g.save();g.translate(960+d*330,540+d*26+Math.sin(b*1.6+k)*8*o);g.transform(s*mix(1,.74,o),-sh*s*.8,0,s,0,0);g.save();if(o>.02){g.shadowColor='rgba(0,0,0,.7)';g.shadowBlur=60;g.shadowOffsetX=-30}
    g.beginPath();g.rect(-960,-540,X,Y);if(k===0){g.fillStyle='#ff6a13';g.fill()}g.restore();g.beginPath();g.rect(-960,-540,X,Y);g.save();g.clip();g.translate(-960,-540);if(k)f(g);g.restore();
    if(o>.02){g.globalAlpha=cl(o);g.lineWidth=7;g.strokeStyle=k===Math.floor((b-21)*2)%4?'#c6f432':'rgba(255,255,255,.4)';g.strokeRect(-960,-540,X,Y);g.fillStyle='#c6f432';g.fillRect(-960,556,330,84);txt(g,n,-936,614,54,'#0d0c0c','Inter')}g.restore()})}
function puntos(g,b){fondo(g,'#0b0706');const i=fr(b),c=20,W=X/c,Hh=Y/c;const t=memo('p'+i,()=>{const q=cv(W,Hh),k=q.getContext('2d');k.imageSmoothingQuality='high';k.drawImage(A[i],W/2-26,Hh-52,52,52);return q}),d=t.getContext('2d').getImageData(0,0,W,Hh).data,u=(b-24)/1.1;
  for(let y=0;y<Hh;y++)for(let x=0;x<W;x++){const k=(y*W+x)*4,a=d[k+3]/255,l=lum(d,k),n=rnd(x*3.1+y*77.7),s=ease.back((u-n*.5)*2),eq=EQ[Math.min(31,Math.abs(x-W/2+.5)/(W/2)*32|0)]||0,on=(Hh-y)<eq*Hh*.62;let r=2.1,col='rgba(255,140,60,.28)';
    if(a>.4){r=mix(2,cl(.25+l*1.1)*c*.56,cl(s,0,1.3));const w=cl(1.5-l*.3);col=`rgb(${cl(d[k]*w+40,0,255)|0},${cl(d[k+1]*w+22,0,255)|0},${cl(d[k+2]*w+14,0,255)|0})`}else if(on&&b>=24.4){r=c*.36;col=`hsl(${mix(16,42,1-y/Hh)},100%,${mix(48,68,1-y/Hh)}%)`}
    g.fillStyle=col;g.beginPath();g.arc(x*c+c/2,y*c+c/2,Math.max(.5,r),0,7);g.fill()}
  if(b<24.6){g.globalAlpha=1-cl((b-24)/.6);pon(g,A[i],960,H);g.globalAlpha=1}}
const mini=[[muro,3],[clones,5.6],[looks,9.8],[brutal,13.7],[suizo,15.7],[pop,18.7],[capas,21.8],[puntos,26.3]];
let tmp;function cierre(g,b){fondo(g,'#0b0b0c');tmp??=cv(X,Y);const w=X/4,h=Y/2,z=1+.05*(b-28)/8,osc=ease.expo((b-30)/.6);
  g.save();g.translate(960,540);g.scale(z,z);g.translate(-960,-540);
  mini.forEach(([f,m],n)=>{const u=ease.back((b-28-n*.12)/.32);if(u<=0)return;const q=memo('m'+n+'_'+Math.floor(b*4)%8,()=>{const T=cv(960,540),k=tmp.getContext('2d');k.save();f(k,m+(Math.floor(b*4)%8-4)*.06);k.restore();T.getContext('2d').drawImage(tmp,0,0,960,540);return T});
    const x=(n%4+.5)*w,y=540+((n/4|0)-.5)*h*1.0;g.save();g.translate(x,y);g.scale(u,u);const sw=540*(w-12)/(h-12),sx=cl([480,480,480,560,700,480,640,480][n]-sw/2,0,960-sw);g.drawImage(q,sx,0,sw,540,-w/2+6,-h/2+6,w-12,h-12);g.restore()});g.restore();
  if(osc>0){g.fillStyle=`rgba(8,8,9,${.8*osc})`;g.fillRect(0,0,X,Y);const p=(s,y,t,z,c)=>{const v=ease.expo((b-t)/.45);if(b<t)return;g.save();g.beginPath();g.rect(0,y-z*1.02,X,z*1.2);g.clip();txt(g,s,960,y+(1-v)*z*1.2,z,c,'Anton','center');g.restore()};
    if(b<32){p('1 ACTOR.',500,30,330,'#fff');p('8 ESTILOS.',850,31,330,'#c6f432')}else{p('AHORA,',470,32,300,'#fff');p('TU FOTO.',850,32.5,390,'#c6f432');g.globalAlpha=cl((b-33)*2);txt(g,'AIMAGINARY STUDIOS',960,985,44,'#fff','Inter','center');g.globalAlpha=1}}}
const FN=[muro,clones,looks,brutal,suizo,pop,capas,puntos,cierre];
function escena(g,E,b){let n=0;E.escenas.forEach((s,k)=>{if(b>=s.b)n=k});const s=E.escenas[n],u=ease.expo((b-s.b)/.42),k=s.entra;g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;
  const D=(m,q)=>{g.save();FN[m](g,q);g.restore()};
  if(u<.995&&n&&(k==='izquierda'||k==='arriba')){const dx=k==='izquierda'?X:0,dy=k==='arriba'?Y:0;g.save();g.translate(-dx*u,-dy*u);g.beginPath();g.rect(0,0,X,Y);g.clip();D(n-1,s.b-.02);g.restore();g.save();g.translate(dx*(1-u),dy*(1-u));g.beginPath();g.rect(0,0,X,Y);g.clip();D(n,b);g.restore()}
  else{const z=k==='zoom'?mix(1.35,1,u):1;g.save();g.translate(960,540);g.scale(z,z);g.translate(-960,-540);D(n,b);g.restore();if(k==='flash'&&n){g.fillStyle=`rgba(255,255,255,${.9*(1-cl((b-s.b)/.35))})`;g.fillRect(0,0,X,Y)}}
  return n}
