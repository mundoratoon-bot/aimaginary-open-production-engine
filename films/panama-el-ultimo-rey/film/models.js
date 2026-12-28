import * as THREE from './three.module.js';
// tiny mesh builder: positions, normals, colours, uvs
export class MB{constructor(){this.p=[];this.n=[];this.c=[];this.u=[];}
 tri(a,b,c,col,ua=[0,0],ub=[0,0],uc=[0,0]){const n=new THREE.Vector3().crossVectors(new THREE.Vector3(...b).sub(new THREE.Vector3(...a)),new THREE.Vector3(...c).sub(new THREE.Vector3(...a))).normalize();
  this.p.push(...a,...b,...c);for(let i=0;i<3;i++){this.n.push(n.x,n.y,n.z);this.c.push(...col)}this.u.push(...ua,...ub,...uc);}
 quad(a,b,c,d,col,U=[[0,0],[1,0],[1,1],[0,1]]){this.tri(a,b,c,col,U[0],U[1],U[2]);this.tri(a,c,d,col,U[0],U[2],U[3]);}
 box(x,y,z,w,h,d,col,ry=0){const c=Math.cos(ry),s=Math.sin(ry),q=(a,b,e)=>[x+a*w/2*c+e*d/2*s,y+b*h/2,z-a*w/2*s+e*d/2*c];const f=[[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],[[1,-1,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1]],[[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]];for(const k of f)this.quad(...k.map(v=>q(...v)),col);}
 beam(a,b,t,col,t2=t){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=B.clone().sub(A).normalize();let s=new THREE.Vector3(0,1,0).cross(d);if(s.length()<.01)s.set(1,0,0);s.normalize();const u=d.clone().cross(s);const c=(P,i,j)=>P.clone().addScaledVector(s,i*t/2).addScaledVector(u,j*t2/2).toArray();const o=[[-1,-1],[1,-1],[1,1],[-1,1]];for(let k=0;k<4;k++){const m=o[k],n=o[(k+1)%4];this.quad(c(A,...m),c(A,...n),c(B,...n),c(B,...m),col);}}
 cyl(x,y,z,r,w,col,ax='z',N=20,r2=r){for(let i=0;i<N;i++){const a=i/N*6.2832,b=(i+1)/N*6.2832;const P=(t,s,R)=>ax=='z'?[x+Math.cos(t)*R,y+Math.sin(t)*R,z+s*w/2]:ax=='y'?[x+Math.cos(t)*R,y+s*w/2,z-Math.sin(t)*R]:[x+s*w/2,y+Math.cos(t)*R,z+Math.sin(t)*R];this.quad(P(a,-1,r),P(b,-1,r),P(b,1,r2),P(a,1,r2),col);for(const s of[-1,1]){const R=s>0?r2:r;const c0=P(0,s,0),q=P(a,s,R),w2=P(b,s,R);this.tri(c0,s>0?q:w2,s>0?w2:q,col);}}}
 geo(){const g=new THREE.BufferGeometry();const f=(k,a,n)=>g.setAttribute(k,new THREE.Float32BufferAttribute(a,n));f('position',this.p,3);f('normal',this.n,3);f('color',this.c,3);f('uv',this.u,2);return g;}}
// F&F Tower "El Tornillo": 52 floors, 243 m in the map data; the upper floors each rotate
export function tornillo(cx,cz,base,foot){const m=new MB();const dx=foot[1][0]-foot[0][0],dn=foot[1][1]-foot[0][1];const w=Math.hypot(dx,dn);const a0=Math.atan2(dn,dx);const S=33/2,H=226/52;
 const ring=(y,a,s)=>[0,1,2,3].map(i=>{const t=a+Math.PI/4+i*Math.PI/2;return[cx+Math.cos(t)*s*1.414,y,cz-Math.sin(t)*s*1.414]});
 const G=[.075,.27,.24],C=[.72,.76,.74];
 for(let f=0;f<52;f++){const y=base+f*H;const tw=Math.max(0,f-12)*9*Math.PI/180;const s=f<12?S:S*(1-.10*Math.max(0,(f-44)/8));const r=ring(y,a0+tw,s),q=ring(y+H*.86,a0+tw,s);
  for(let i=0;i<4;i++){const j=(i+1)%4;m.quad(r[i],r[j],q[j],q[i],G,[[0,f+.14],[12,f+.14],[12,f+.98],[0,f+.98]]);}
  const e=ring(y+H*.86,a0+tw,s*1.05),e2=ring(y+H,a0+tw,s*1.05);for(let i=0;i<4;i++){const j=(i+1)%4;m.quad(e[i],e[j],e2[j],e2[i],C,[[.5,.05],[.5,.05],[.5,.06],[.5,.06]]);}
  m.quad(e2[0],e2[1],e2[2],e2[3],C,[[.5,.05],[.5,.05],[.5,.05],[.5,.05]]);m.quad(e[3],e[2],e[1],e[0],C,[[.5,.05],[.5,.05],[.5,.05],[.5,.05]]);}
 const top=ring(base+226,a0+40*9*Math.PI/180,S*.5);m.quad(...top,C);for(let i=0;i<4;i++)m.beam(top[i],[cx,base+243,cz],1.1,C);m.beam([cx,base+238,cz],[cx,base+247,cz],.6,C);return m.geo();}
// JW Marriott (ex Trump Ocean Club): sail silhouette
export function jw(cx,cz,base){const m=new MB();const G=[.10,.20,.27],C=[.86,.86,.84];const N=70,H=284/70;const half=y=>{const t=y/284;return 34*Math.sqrt(Math.max(0,1-Math.pow(t,2.6)))+1.5;};
 const ax=[.80,0,-.6],pn=[.6,0,.80];// long axis, normal
 const P=(a,b,y)=>[cx+ax[0]*a+pn[0]*b,base+y,cz+ax[2]*a+pn[2]*b];
 for(let f=0;f<N;f++){const y=f*H,h0=half(y),h1=half(y+H);const K=10;for(const s of[-1,1])for(let k=0;k<K;k++){const a=-1+2*k/K,b=-1+2*(k+1)/K;const bow=q=>s*(6+7*(1-q*q));const A=P(a*h0,bow(a),y),B=P(b*h0,bow(b),y),D=P(b*h1,bow(b),y+H),E=P(a*h1,bow(a),y+H);const U=[[k*1.,f],[k+1,f],[k+1,f+1],[k,f+1]];s>0?m.quad(A,B,D,E,G,U):m.quad(B,A,E,D,G,U);}
  for(const s of[-1,1]){const A=P(s*h0,-6,y),B=P(s*h0,6,y),D=P(s*h1,6,y+H),E=P(s*h1,-6,y+H);const u=[[.5,.05],[.5,.05],[.5,.06],[.5,.06]];m.quad(A,B,D,E,C,u);m.beam(P(s*(h0+.6),-7,y),P(s*(h1+.6),-7,y+H),1.6,C);m.beam(P(s*(h0+.6),7,y),P(s*(h1+.6),7,y+H),1.6,C);}}
 m.beam(P(0,0,280),P(0,0,300),1.2,C);m.box(cx,base+20,cz,96,40,62,C,.05);return m.geo();}
// Metropolitan cathedral, Plaza Mayor: two white towers, mother-of-pearl spires, stone façade
export function catedral(x,z,base,ry){const m=new MB();const W=[.86,.83,.76],S=[.50,.42,.33],R=[.50,.22,.14],N=[.78,.76,.74];
 m.box(0,8,-26,27,16,52,W);m.quad([-14,16,0],[14,16,0],[0,22,0],[0,22,0],S);m.quad([-14,16,0],[0,22,0],[0,22,-52],[-14,16,-52],R);m.quad([0,22,0],[14,16,0],[14,16,-52],[0,22,-52],R);
 m.box(0,9.5,.6,20,19,1.6,S);m.box(0,21,.6,12,5,1.5,S);m.tri([-7,23.5,1.3],[7,23.5,1.3],[0,27.5,1.3],S);
 for(const a of[-7,0,7]){m.box(a,4,1.5,3.6,8,.3,[.13,.07,.04]);m.cyl(a,8,1.5,1.8,.3,[.13,.07,.04]);m.box(a,14,1.5,2.2,3.6,.3,[.07,.07,.08]);}for(const a of[-10,-3.6,3.6,10]){m.cyl(a,7.5,1.8,.6,15,[.62,.54,.43],'y',12);}
 for(const s of[-1,1]){const X=s*16.5;m.box(X,12,-2,9,24,9,W);m.box(X,24.4,-2,10,.9,10,N);m.box(X,29,-2,7.6,8.6,7.6,W);m.box(X,33.6,-2,8.6,.8,8.6,N);for(const f of[0,1]){m.box(X,28.6,-2,f?7.8:2.4,5,f?2.4:7.8,[.08,.07,.07]);m.box(X,18.5,-2,f?9.2:1.8,3.4,f?1.8:9.2,[.09,.08,.07]);m.box(X,9.5,-2,f?9.2:1.8,3.4,f?1.8:9.2,[.09,.08,.07]);}
  m.cyl(X,35.6,-2,3.4,3.4,W,'y',8,3.2);m.cyl(X,41.4,-2,3.5,8.4,N,'y',8,.25);m.beam([X,45,-2],[X,48,-2],.22,[.2,.2,.2]);m.beam([X-.7,47,-2],[X+.7,47,-2],.2,[.2,.2,.2]);}
 const g=m.geo();g.rotateY(ry);g.translate(x,base,z);return g;}
export function busTex(){const c=document.createElement('canvas');c.width=2048;c.height=1024;const g=c.getContext('2d');
 // side panel 0..640, front 640..1024 left, back right
 let q=g.createLinearGradient(0,0,2048,0);q.addColorStop(0,'#e01019');q.addColorStop(.55,'#d00a14');q.addColorStop(1,'#ff5a00');g.fillStyle=q;g.fillRect(0,0,2048,640);
 // flames from the front wheel back
 const fl=(col,amp,yo)=>{g.fillStyle=col;g.beginPath();g.moveTo(0,640);g.lineTo(0,300+yo);for(let i=0;i<9;i++){const x=i*150;g.bezierCurveTo(x+60,300+yo-amp*.3,x+110,430+yo,x+70,470+yo);g.bezierCurveTo(x+150,470+yo,x+130,380+yo-amp*.2,x+190,330+yo+i*18);}g.lineTo(1650,640);g.fill();};
 fl('#ffd400',150,0);fl('#ff7a00',120,55);fl('#fff3b0',60,130);
 g.fillStyle='#0b3fd1';g.fillRect(0,585,2048,55);g.fillStyle='#fff';for(let i=0;i<48;i++){g.save();g.translate(i*44+16,612);g.rotate(.78);g.fillRect(-11,-11,22,22);g.restore();}
 // pollera-like mandala
 for(const[x,y,r]of[[1560,455,125],[1850,455,90]]){for(let k=5;k>0;k--){g.fillStyle=['#fff','#12b5a5','#ffd400','#0b3fd1','#fff'][k-1];for(let i=0;i<16;i++){g.save();g.translate(x,y);g.rotate(i*Math.PI/8);g.beginPath();g.ellipse(0,-r*k/6,r*.11*k/2.4,r*k/9,0,0,7);g.fill();g.restore();}}g.fillStyle='#e01019';g.beginPath();g.arc(x,y,r*.2,0,7);g.fill();}
 g.textAlign='center';g.lineJoin='round';const tx=(s,x,y,f,fi,st,w)=>{g.font=f;g.lineWidth=w;g.strokeStyle=st;g.strokeText(s,x,y);g.fillStyle=fi;g.fillText(s,x,y);};
 tx('El Último Rey',900,520,'190px Lobster','#fff','#111',26);
 // windows band
 g.fillStyle='#10151b';for(let i=0;i<11;i++)g.fillRect(60+i*180,70,150,150);q=g.createLinearGradient(0,70,0,220);q.addColorStop(0,'rgba(170,215,255,.55)');q.addColorStop(1,'rgba(120,160,200,.05)');g.fillStyle=q;for(let i=0;i<11;i++)g.fillRect(60+i*180,70,150,150);
 g.fillStyle='#ffd400';g.fillRect(0,18,2048,22);g.fillStyle='#12b5a5';g.fillRect(0,240,2048,14);
 // front
 g.fillStyle='#d00a14';g.fillRect(0,640,700,384);g.fillStyle='#10151b';g.fillRect(50,735,285,130);g.fillRect(365,735,285,130);g.fillStyle='rgba(170,215,255,.35)';g.fillRect(50,735,285,60);g.fillRect(365,735,285,60);g.fillStyle='#0a0a0a';g.fillRect(90,655,520,66);tx('PANAMÁ',350,712,'62px Bangers','#ffd400','#000',4);tx('¡ PA\' LANTE !',350,960,'88px Bangers','#ffd400','#111',14);
 // back
 q=g.createLinearGradient(720,640,720,1024);q.addColorStop(0,'#ff7a00');q.addColorStop(.6,'#e01019');q.addColorStop(1,'#4a0d6b');g.fillStyle=q;g.fillRect(720,640,700,384);g.fillStyle='#ffd400';g.beginPath();g.arc(1070,800,92,0,7);g.fill();g.fillStyle='#0c2340';g.beginPath();g.moveTo(720,900);for(let i=0;i<=20;i++){g.lineTo(720+i*35,890-[0,20,70,40,95,60,120,70,50,140,90,60,110,40,80,30,65,20,40,10,0][i]);}g.lineTo(1420,1024);g.lineTo(720,1024);g.fill();tx('SI ME VES PASAR… SALUDA',1070,985,'56px Bangers','#fff','#111',10);g.fillStyle='#10151b';g.fillRect(780,655,250,86);g.fillRect(1110,655,250,86);
 // chrome / white
 g.fillStyle='#fff';g.fillRect(1500,700,500,300);
 const t=new THREE.CanvasTexture(c);t.anisotropy=8;return t;}
// Blue Bird-style school bus turned Diablo Rojo. +x is forward.
export function bus(){const m=new MB();const w=[1,1,1];const WH=[.80,.85],uv=(x0,y0,x1,y1)=>[[x0/2048,1-y1/1024],[x1/2048,1-y1/1024],[x1/2048,1-y0/1024],[x0/2048,1-y0/1024]];const pl=(b)=>{const s=m.u.length;b();for(let i=s;i<m.u.length;i+=2){m.u[i]=.85;m.u[i+1]=.17;}};
 const L=9.6,W=2.44,x0=-L/2-.6,x1=L/2-1.0,y0=.75,y1=3.05,z=W/2;
 m.quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],w,uv(0,0,2048,640));m.quad([x1,y0,-z],[x0,y0,-z],[x0,y1,-z],[x1,y1,-z],w,uv(0,0,2048,640));
 m.quad([x1,y0,z],[x1,y0,-z],[x1,y1,-z],[x1,y1,z],w,uv(0,640,700,1024));m.quad([x0,y0,-z],[x0,y0,z],[x0,y1,z],[x0,y1,-z],w,uv(720,640,1420,1024));
 pl(()=>{const N=10;for(let i=0;i<N;i++){const a=i/N*Math.PI,b=(i+1)/N*Math.PI;const f=t=>[Math.cos(t)*z,y1+Math.sin(t)*.32];const[A,B]=f(a),[C,D]=f(b);m.quad([x0,B,A],[x1,B,A],[x1,D,C],[x0,D,C],[.95,.93,.88]);m.tri([x1,y1,0],[x1,B,A],[x1,D,C],[.75,.05,.06]);m.tri([x0,y1,0],[x0,D,C],[x0,B,A],[.75,.05,.06]);}
 // hood
 const r=[.68,.03,.05];m.box(x1+.75,1.25,0,1.5,1.0,2.0,r);m.quad([x1,2.0,1],[x1+1.5,1.75,1],[x1+1.5,1.75,-1],[x1,2.0,-1],r);m.quad([x1,1.7,1],[x1+1.5,1.7,1],[x1+1.5,1.75,1],[x1,2,1],r);m.quad([x1+1.5,1.7,-1],[x1,1.7,-1],[x1,2,-1],[x1+1.5,1.75,-1],r);
 const ch=[.92,.92,.95],k=[.02,.02,.02];m.box(x1+1.53,1.3,0,.08,.62,1.25,ch);for(let i=-4;i<5;i++)m.box(x1+1.58,1.3,i*.13,.04,.52,.05,k);for(const s of[-1,1]){m.cyl(x1+1.55,1.35,s*.82,.17,.12,[1.6,1.5,1.2],'x',14);m.box(x1+.75,1.0,s*1.08,1.25,.18,.34,[1,.62,.02]);}
 m.box(x1+1.68,.72,0,.22,.3,2.5,ch);m.box(x0-.1,.72,0,.2,.28,2.5,ch);
 for(const x of[x1+.75,x0+2.1])for(const s of[-1,1]){m.cyl(x,.5,s*1.08,.5,.3,k,'z',22);m.cyl(x,.5,s*1.1,.27,.32,ch,'z',14);}
 m.box((x0+x1)/2,.6,0,L-2,.3,1.9,k);
 for(const s of[-1,1]){for(const yy of[1.02,2.02])m.box((x0+x1)/2,yy,s*(z+.025),L-.1,.055,.05,ch);for(const x of[x1+.75,x0+2.1]){for(let i=0;i<10;i++){const a=i/10*Math.PI,b=(i+1)/10*Math.PI;m.beam([x+Math.cos(a)*.64,.52+Math.sin(a)*.64,s*1.24],[x+Math.cos(b)*.64,.52+Math.sin(b)*.64,s*1.24],.09,ch,.1);}for(let i=0;i<8;i++){const a=i*.785;m.cyl(x+Math.cos(a)*.17,.5+Math.sin(a)*.17,s*1.27,.028,.05,k,'z',6);}m.box(x-.72,.42,s*1.05,.04,.5,.42,[.7,.05,.04]);}m.beam([x0+.3,y1+.42,s*.75],[x1-2.4,y1+.42,s*.75],.05,ch);for(let i=0;i<5;i++)m.beam([x0+.3+i*1.55,y1+.18,s*.75],[x0+.3+i*1.55,y1+.42,s*.75],.04,ch);m.beam([x1+1.35,1.72,s*.7],[x1+1.2,4.3,s*.95],.025,ch);m.box(x1+1.2,4.25,s*.95,.35,.22,.02,s>0?[.8,.05,.08]:[.1,.2,.8]);}
 for(let i=0;i<5;i++)m.beam([x0+.3+i*1.55,y1+.42,-.75],[x0+.3+i*1.55,y1+.42,.75],.035,ch);m.box(x1+.75,1.80,0,1.3,.03,.10,ch);m.cyl(x1+1.4,1.88,0,.09,.22,ch,'y',10,.02);
 // twin chrome stacks, roof visor, horns, mirrors, roof lights
 for(const s of[-1,1]){m.cyl(x0-.12,2.5,s*1.0,.09,3.4,ch,'y',12);m.beam([x1+.2,2.2,s*1.2],[x1+.75,2.35,s*1.62],.05,ch);m.box(x1+.78,2.35,s*1.66,.08,.5,.28,k);m.cyl(x1-1.6,3.5,s*.55,.09,1.1,ch,'x',12,.2);}
 m.box(x1+.2,3.02,0,.5,.06,2.4,[1,.75,.02]);for(let i=-3;i<4;i++)m.box(x1-.1,3.44,i*.3,.14,.12,.16,i%2?[2.2,1.2,.1]:[2.0,.1,.08]);
 for(const s of[-1,1])for(let i=0;i<26;i++)m.box(x0+.2+i*.33,.72,s*(z+.02),.12,.10,.05,[[1.8,.2,.1],[.1,1.2,.5],[.15,.4,2.]][i%3]);});
 return m.geo();}
export function palm(){const m=new MB();const t=[.30,.25,.19],g=[.10,.19,.045];let p=[0,0,0];for(let i=0;i<6;i++){const q=[Math.sin(i*.25)*.35,(i+1)*1.6,0];m.beam(p,q,.34-.03*i,t);p=q;}for(let i=0;i<15;i++){const a=i/15*6.283+(i%2)*.2,up=i%3*.35;let l=p;for(let k=1;k<6;k++){const r=k*.78,y=p[1]+up*k*.55+.9*Math.sin(k*.55)-k*k*.115;const q=[p[0]+Math.cos(a)*r,y,p[2]+Math.sin(a)*r];const wd=(k==5?.05:.52*Math.sin((k+.6)*.55)),wo=k==1?.15:.52*Math.sin((k-.4)*.55);const s=[-Math.sin(a),0,Math.cos(a)];for(const e of[-1,1]){m.quad(l,q,[q[0]+s[0]*wd*e,q[1]-.32*wd*2,q[2]+s[2]*wd*e],[l[0]+s[0]*wo*e,l[1]-.32*wo*2,l[2]+s[2]*wo*e],g);}l=q;}}return m.geo();}
export function tree(){const o=[];const g=new THREE.IcosahedronGeometry(1,2);const p=g.attributes.position,m=new MB();const B=[[0,1.5,0,1],[.75,1.15,.2,.68],[-.6,1.2,.5,.72],[-.1,1.25,-.75,.7]];for(const[bx,by,bz,s]of B)for(let i=0;i<p.count;i+=3){const v=[0,1,2].map(k=>{const x=p.getX(i+k),y=p.getY(i+k),z=p.getZ(i+k);const r=s*(1+.16*Math.sin(x*7+bx*9)*Math.sin(z*6+y*5));return[bx+x*r,by+y*r*.72,bz+z*r]});m.tri(...v,[.085,.145,.035]);}
 m.beam([0,0,0],[0,1.2,0],.18,[.2,.15,.1]);return m.geo();}
export function car(){const m=new MB();const w=[1,1,1],k=[.03,.035,.045];m.box(0,.62,0,4.4,.62,1.8,w);const a=[[-1.5,.93],[1.0,.93],[.45,1.46],[-1.1,1.46]];for(const s of[-1,1]){const q=a.map(p=>[p[0],p[1],s*.8]);s>0?m.quad(...q,k):m.quad(q[1],q[0],q[3],q[2],k);}m.quad([1,.93,.8],[1,.93,-.8],[.45,1.46,-.8],[.45,1.46,.8],k);m.quad([-1.5,.93,-.8],[-1.5,.93,.8],[-1.1,1.46,.8],[-1.1,1.46,-.8],k);m.quad([-1.1,1.47,.8],[.45,1.47,.8],[.45,1.47,-.8],[-1.1,1.47,-.8],w);for(const x of[-1.35,1.35])for(const s of[-1,1])m.cyl(x,.34,s*.82,.34,.2,[.02,.02,.02],'z',10);for(const s of[-1,1]){m.box(2.2,.7,s*.62,.06,.16,.34,[1.3,1.25,1.1]);m.box(-2.2,.72,s*.62,.06,.16,.34,[.7,.02,.02]);}return m.geo();}
export function ship(L=290,B=40,cont=true,hull=[.05,.09,.16]){const m=new MB();const h=16;const P=(x,z,y)=>[x,y,z];const o=[[-L/2,-B/2],[L/2-45,-B/2],[L/2,0],[L/2-45,B/2],[-L/2,B/2]];for(let i=0;i<5;i++){const a=o[i],b=o[(i+1)%5];m.quad(P(b[0],b[1],-2),P(a[0],a[1],-2),P(a[0],a[1],3),P(b[0],b[1],3),[.35,.05,.04]);m.quad(P(b[0],b[1],3),P(a[0],a[1],3),P(a[0]*1.01,a[1],h),P(b[0]*1.01,b[1],h),hull);}m.quad(P(-L/2,B/2,h),P(L/2-45,B/2,h),P(L/2-45,-B/2,h),P(-L/2,-B/2,h),[.3,.12,.08]);m.tri(P(L/2-45,B/2,h),P(L/2,0,h),P(L/2-45,-B/2,h),[.3,.12,.08]);
 const cs=[[.55,.10,.07],[.08,.20,.42],[.60,.32,.06],[.10,.33,.25],[.62,.62,.60],[.42,.08,.12]];let r=5;const R=()=>(r=(r*16807)%2147483647)/2147483647;if(cont)for(let x=-L/2+58;x<L/2-52;x+=13.4)for(let z=-B/2+2;z<B/2-1;z+=2.6){const n=5+Math.floor(R()*3);for(let k=0;k<n;k++)m.box(x,h+2+k*2.6,z,12.2,2.5,2.45,cs[Math.floor(R()*6)]);}
 m.box(-L/2+36,h+17,0,13,34,B-4,[.82,.82,.80]);m.box(-L/2+36,h+35,0,12,3,B+4,[.75,.75,.74]);m.box(-L/2+18,h+14,0,12,28,12,hull);return m.geo();}
export function yacht(){const m=new MB();const w=[.85,.85,.84];m.quad([-7,1.6,2],[4,1.6,2],[4,-.2,1.6],[-7,-.2,1.6].slice(),w);m.quad([4,1.6,-2],[-7,1.6,-2],[-7,-.2,-1.6],[4,-.2,-1.6],w);m.tri([4,1.6,2],[9,1.9,0],[4,-.2,1.6],w);m.tri([9,1.9,0],[4,1.6,-2],[4,-.2,-1.6],w);m.quad([-7,1.6,2],[-7,1.6,-2],[4,1.6,-2],[4,1.6,2],[.6,.5,.38]);m.tri([4,1.6,2],[4,1.6,-2],[9,1.9,0],[.6,.5,.38]);m.quad([-7,1.6,-2],[-7,1.6,2],[-7,-.2,1.6],[-7,-.2,-1.6],w);m.box(-1.5,2.3,0,6,1.4,2.8,w);m.box(-1.4,2.45,0,6.1,.6,2.9,[.04,.05,.07]);m.beam([1,2,0],[1,15,0],.16,[.7,.7,.7]);return m.geo();}
// Bridge of the Americas: tied arch, 344 m main span, 61 m clearance (published figures)
export function bridge(line,len,cx){const m=new MB();const S=[.40,.43,.45],D=[.42,.41,.39],R=[.115,.115,.12];const hw=8.2;// line(s)->[x,z,tx,tz]; deck height profile
 const deck=s=>{const d=Math.abs(s-cx);const k=Math.min(d/760,1);return 66-52*k*k*(3-2*k)*.98;};
 const P=(s,o,y)=>{const l=line(s);return[l[0]-l[3]*o,y,l[1]+l[2]*o]};
 const st=8;for(let s=0;s<len-st;s+=st){const y=deck(s),y2=deck(s+st);m.quad(P(s,hw,y),P(s+st,hw,y2),P(s+st,-hw,y2),P(s,-hw,y),R);m.quad(P(s,-hw,y-1.4),P(s+st,-hw,y2-1.4),P(s+st,hw,y2-1.4),P(s,hw,y-1.4),D);for(const e of[-1,1]){const a=P(s,e*hw,y-1.4),b=P(s+st,e*hw,y2-1.4),c=P(s+st,e*hw,y2+.35),d=P(s,e*hw,y+.35);e<0?m.quad(a,b,c,d,D):m.quad(b,a,d,c,D);m.beam(P(s,e*hw,y+1.15),P(s+st,e*hw,y2+1.15),.14,[.62,.63,.62]);m.beam(P(s,e*hw,y+.75),P(s+st,e*hw,y2+.75),.1,[.62,.63,.62]);m.beam(P(s,e*hw,y),P(s,e*hw,y+1.15),.14,[.62,.63,.62]);m.beam(P(s+4,e*hw,(y+y2)/2),P(s+4,e*hw,(y+y2)/2+1.15),.12,[.62,.63,.62]);}
  for(const o of[-.12,.12])m.quad(P(s,o+.06,y+.03),P(s+st,o+.06,y2+.03),P(s+st,o-.06,y2+.03),P(s,o-.06,y+.03),[.75,.55,.06]);for(const o of[-4,4])m.quad(P(s,o+.07,y+.03),P(s+3,o+.07,y+(y2-y)*3/8+.03),P(s+3,o-.07,y+(y2-y)*3/8+.03),P(s,o-.07,y+.03),[.7,.7,.66]);for(const o of[-7.6,7.6])m.quad(P(s,o+.07,y+.03),P(s+st,o+.07,y2+.03),P(s+st,o-.07,y2+.03),P(s,o-.07,y+.03),[.7,.7,.66]);}
 // arch truss: continues below the deck as cantilever trusses either side
 const half=172,wing=130;const lo=s=>{const d=(s-cx)/half;return Math.abs(d)<=1?deck(s)-1.5+ (1-d*d)*45-8*Math.abs(d)**3*1.6:deck(s)-1.8-24*Math.max(0,1-(Math.abs(s-cx)-half)/wing);};const up=s=>{const d=(s-cx)/half;return Math.abs(d)<=1?lo(s)+9+11*Math.pow(Math.abs(d),2.4):deck(s)-1.6;};
 const pn=14.333;for(const e of[-1,1]){const o=e*(hw+1.1);for(let s=cx-half-wing;s<cx+half+wing-1;s+=pn){const s2=Math.min(s+pn,cx+half+wing);const inA=Math.abs(s-cx)<=half+.5&&Math.abs(s2-cx)<=half+.5;m.beam(P(s,o,lo(s)),P(s2,o,lo(s2)),1.15,S,1.3);if(inA)m.beam(P(s,o,up(s)),P(s2,o,up(s2)),1.15,S,1.3);m.beam(P(s,o,lo(s)),P(s,o,up(s)),.5,S);const mid=s<cx;m.beam(P(mid?s:s2,o,lo(mid?s:s2)),P(mid?s2:s,o,up(mid?s2:s)),.55,S);if(inA&&lo(s)>deck(s)+1)m.beam(P(s,o,deck(s)),P(s,o,lo(s)),.28,S);}}
 for(let s=cx-half;s<cx+half+1;s+=pn){const y=up(s),yl=lo(s);if(y>deck(s)+6.5){m.beam(P(s,-hw-1.1,y),P(s,hw+1.1,y),.5,S);if(s+pn<=cx+half&&up(s+pn)>deck(s+pn)+6.5){m.beam(P(s,-hw-1.1,y),P(s+pn,hw+1.1,up(s+pn)),.35,S);m.beam(P(s,hw+1.1,y),P(s+pn,-hw-1.1,up(s+pn)),.35,S);}}if(yl>deck(s)+6.5)m.beam(P(s,-hw-1.1,yl),P(s,hw+1.1,yl),.45,S);}
 for(const s of[cx-half,cx+half]){for(const e of[-1,1])m.beam(P(s,e*9,-4),P(s,e*9,lo(s)),6,D,7);m.beam(P(s,-12,2),P(s,12,2),11,D,9);m.beam(P(s,-9,30),P(s,9,30),3,D);}
 for(let s=40;s<len;s+=58)if(Math.abs(s-cx)>half+wing-20){for(const e of[-1,1])m.beam(P(s,e*5.5,-4),P(s,e*5.5,deck(s)-1.2),1.9,D);m.beam(P(s,-8,deck(s)-2.2),P(s,8,deck(s)-2.2),1.8,D);}
 for(let s=20;s<len;s+=44)for(const e of[-1,1]){const y=deck(s);m.beam(P(s,e*hw,y),P(s,e*hw,y+9),.16,[.5,.5,.5]);m.beam(P(s,e*hw,y+9),P(s,e*(hw-2),y+9.3),.12,[.5,.5,.5]);}
 return{geo:m.geo(),deck,P};}
