(()=>{
const V=(a,b,k=1)=>a.map((q,i)=>q+b[i]*k),L=(a,b,f)=>a+(b-a)*f,LV=(a,b,f)=>a.map((q,i)=>L(q,b[i],f)),C=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),SM=(a,b,x)=>{x=C((x-a)/(b-a));return x*x*(3-2*x)};
const H=(a,b=0)=>{const s=Math.sin(a*127.1+b*311.7+7.7)*43758.5453;return s-Math.floor(s)},N=(x,s=0)=>{const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return L(H(i,s),H(i+1,s),u)*2-1};
const cat=(P,u)=>{const n=P.length-1;u=C(u,0,n-1e-6);const i=u|0,f=u-i,a=P[Math.max(0,i-1)],b=P[i],c=P[i+1],d=P[Math.min(n,i+2)];return b.map((_,k)=>.5*(2*b[k]+(c[k]-a[k])*f+(2*a[k]-5*b[k]+4*c[k]-d[k])*f*f+(3*b[k]-a[k]-3*c[k]+d[k])*f*f*f))};
const yaw=(x,z)=>Math.atan2(-z,x);
const road=(q,o,y=0)=>[q.x+q.tz*o,q.y+y,q.z-q.tx*o]; // o>0 = left of travel (seaward on the Malecon)
const shake=(t,a,s)=>[N(t*9,s)*a+N(t*21,s+1)*a*.4,N(t*8,s+2)*a+N(t*23,s+3)*a*.4,N(t*9.5,s+4)*a];
// emitters
function trail(fx,pos,t,{t0=-9,life=2,rate=30,s0=.5,s1=5,c=[.10,.095,.09],a=.8,k=0,wind=[-3,1.6,1],j=.3,sd=0}){for(let i=Math.ceil(Math.max(t0,t-life)*rate);i<=t*rate;i++){const te=i/rate,g=(t-te)/life,e=t-te,p=pos(te),r=[H(i,sd)-.5,H(i,sd+1)-.5,H(i,sd+2)-.5];fx.push({k,p:p.map((q,n)=>q+wind[n]*e+r[n]*(j+s1*.35*g)),s:L(s0,s1,Math.sqrt(g)),r:i*2.4+e*(r[0]*2),a:a*Math.min(1,g*8)*(1-g)**(k?.7:1.3),c,sd:H(i,sd+3)});}}
function puff(fx,p,t,t0,{n=6,life=1.1,s=1.4,c=[.55,.48,.38],a=.85,sd=0,up=1.2,v=1.6}={}){const e=t-t0;if(e<0||e>life)return;const g=e/life;for(let i=0;i<n;i++)fx.push({k:0,p:[p[0]+(H(i,sd)-.5)*v*2*Math.sqrt(g),p[1]+(H(i,sd+1)*.8)*up*Math.sqrt(g)*2,p[2]+(H(i,sd+2)-.5)*v*2*Math.sqrt(g)],s:s*(.3+Math.sqrt(g))*(.6+H(i,sd+3)*.7),r:i*2+g,a:a*(1-g)**1.5,c,sd:H(i,sd+4)});}
function sparks(fx,p,t,t0,{n=14,life=.45,v=9,sd=0,dir=[0,1,0],c=[1.2,.62,.2]}={}){const e=t-t0;if(e<0||e>life)return;for(let i=0;i<n;i++){const w=[(H(i,sd)-.5)*v+dir[0]*v*.6,H(i,sd+1)*v*.7+dir[1]*v*.3,(H(i,sd+2)-.5)*v+dir[2]*v*.6];const q=[p[0]+w[0]*e,p[1]+w[1]*e-4.9*e*e,p[2]+w[2]*e];if(q[1]<p[1]-3)continue;fx.push({k:3,p:q,s:.022,a:1-e/life,c,v:[w[0]*.035,(w[1]-9.8*e)*.035,w[2]*.035]});}}
function boom(fx,p,t,t0,S=1,sd=0){const e=t-t0;if(e<0||e>5)return;if(e<.9)for(let i=0;i<16;i++){const g=e/.9;fx.push({k:1,p:[p[0]+(H(i,sd)-.5)*7*S*Math.sqrt(g),p[1]+H(i,sd+1)*7*S*Math.sqrt(g)+.4,p[2]+(H(i,sd+2)-.5)*7*S*Math.sqrt(g)],s:S*(1+2.6*Math.sqrt(g))*(.6+.6*H(i,sd+3)),r:i+g*2,a:(1-g)**.6,c:[1,1,1],sd:H(i,sd+5)});}
 for(let i=0;i<22;i++){const e2=e-i*.05;if(e2<0)continue;const g=C(e2/4);fx.push({k:0,p:[p[0]+(H(i,sd+7)-.5)*6*S*Math.sqrt(g)*2-e2*1.5,p[1]+1+H(i,sd+8)*4*S+e2*3.4,p[2]+(H(i,sd+9)-.5)*6*S*Math.sqrt(g)*2],s:S*(1.2+5*Math.sqrt(g)),r:i+e2*.4,a:.85*C(e2*5)*(1-g),c:[.055,.05,.048],sd:H(i,sd+10)});}
 if(e<.12)fx.push({k:2,p:V(p,[0,1.2,0]),s:11*S,a:1,r:sd,sd:.3});sparks(fx,V(p,[0,1,0]),t,t0,{n:40,life:1.1,v:26*S,sd});}
function tracer(fx,a,b,t,t0,sd=0,sp=190){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d),e=(t-t0)*sp;if(e<0||e>l)return;const u=d.map(q=>q/l);fx.push({k:3,p:V(a,u,e),s:.035+.00025*l,a:1,c:[1.5,.75,.25],v:u.map(q=>q*4.5)});}
// automatic fire: returns recoil; f=figure, tgt=[x,y,z], bursts
function fire(fx,f,tgt,t,{rate=11,on=()=>true,sd=0,spread=.6,hit=1,hc}={}){const m=muzzle(f);for(let i=Math.ceil((t-1.2)*rate);i<=t*rate;i++){const te=i/rate+H(i,sd)*.02;if(!on(te))continue;const b=[0,1,2].map(n=>tgt[n]+(H(i,sd+n+1)-.5)*spread*2),e=t-te;if(e>=0&&e<.05){fx.push({k:2,p:m,s:.30+H(i,sd)*.18,r:H(i,sd+5)*6,a:1,sd:H(i,sd+6)});fx.push({k:1,p:m,s:.20,r:i,a:.9,sd:H(i)});}if(i%2==0)tracer(fx,m,b,t,te,i);if(i%3==0&&e>=0&&e<.8)fx.push({k:0,p:V(m,[0,.5*e,0]),s:.12+.5*e,r:i,a:.28*(1-e/.8),c:[.5,.48,.45],sd:H(i)});if(hit){const l=Math.hypot(b[0]-m[0],b[1]-m[1],b[2]-m[2])/190;puff(fx,b,t,te+l,{n:3,life:.7,s:.7,sd:i,v:.7,c:hc||[.55,.48,.38]});sparks(fx,b,t,te+l,{n:7,life:.3,v:7,sd:i});}}
 return on(t)?((t*rate)%1<.4?1:0):0;}
const burst=(p,d,o=0)=>t=>t>0&&((t+o)%p)<d;
// ---------- 1 : in from the sea
const D1=[.912,.410];
const p1=t=>{const s=74*t,y=6.6+1.5*Math.sin(t*1.1+.5)+N(t*1.3,3)*.5;return{p:[-1985+D1[0]*s,y,-770+D1[1]*s],yaw:yaw(...D1)+.03*N(t*.9,5),roll:-.10+.09*Math.sin(t*1.35)+.02*N(t*4,6),pitch:.035+.02*Math.sin(t*1.7),prop:t*47,ramp:-.42,gear:t>3.4?1:0}};
function s1(t){const pl=p1(t),fx=[],d=[D1[0],0,D1[1]],n=[D1[1],0,-D1[0]];const E=te=>local(p1(te),[.4,4.25,-4.7]);
 trail(fx,E,t,{t0:-3,life:2.4,rate:46,s0:.75,s1:6.5,wind:[-1.5,2.6,.5],a:.8,sd:1});trail(fx,te=>local(p1(te),[2.4,4.5,-4.7]),t,{t0:-1,life:.20,rate:120,s0:.75,s1:.55,k:1,wind:[8,1,4],a:1,sd:9,j:.35});
 for(const s of[-4.7,4.7])trail(fx,te=>{const q=local(p1(te),[-7,0,s*1.15]);q[1]=.3;return q},t,{t0:-2,life:1.3,rate:40,s0:.7,s1:3.4,c:[1.0,.98,.95],wind:[1,2.2,1],a:.5,sd:20+s});
 for(let i=0;i<34;i++){const t0=1.1+i*.15+H(i)*.1,g=[-1330+H(i,2)*330,5+H(i,3)*9,-128],q=p1(t0+1.1).p;tracer(fx,g,V(q,[(H(i,4)-.5)*22,(H(i,5)-.3)*12,(H(i,6)-.5)*22]),t,t0,i,430);const e=t-t0;if(e>0&&e<.06)fx.push({k:2,p:g,s:2.2,a:1,r:i,sd:.2});}
 for(let i=0;i<18;i++){const t0=1.6+i*.24,q=p1(t0+.5).p,w=[q[0]+(H(i,8)-.5)*34,.2,q[2]+(H(i,9)-.5)*26];puff(fx,w,t,t0,{n:5,life:.8,s:1.1,c:[1.1,1.08,1.05],up:3.2,v:.5,sd:i});}
 const b=L(33,19,SM(0,4.6,t)),o=L(-11,7,SM(.3,5.6,t)),h=L(1.2,7.5,SM(0,5.2,t));const p=V(V(V(pl.p,d,-b),n,o),shake(t,.16,1));p[1]=pl.p[1]+h+N(t*2,40)*.3-1.2;p[1]=Math.max(1.5,p[1]);
 return{p,t:V(V(pl.p,d,L(16,34,SM(1,6,t))),[0,L(3.4,4.6,SM(1,6,t)),0]),fov:L(40,54,SM(0,6,t)),roll:-.07*Math.sin(t*1.1),focus:pl.p,nearR:70,farR:2600,far:[-1100,0,-50],ex:1.0,mb:1.1,act:{plane:pl,fx}};}
// ---------- 2 : the Prado
const c2=t=>{const s=345+25*t+2*Math.sin(t),q=pra(s),w=2.6*Math.sin(t*1.5+.4),dr=.42*Math.sin(t*1.5+1.5)+.08*Math.sin(t*4);return{p:road(q,w,0),yaw:yaw(q.tx,q.tz)+dr,steer:-dr*1.15,spin:t*62,lean:dr*.10,ph:t*7,s,q,dr}};
const v2=(i,t)=>{const s=c2(t).s-[15,25,38][i]+[4,6,4][i]*SM(0,5,t)+Math.sin(t*1.3+i),q=pra(s),w=[-1.6,2.4,-.5][i]+1.2*Math.sin(t*1.2+i*2);return{p:road(q,w,0),yaw:yaw(q.tx,q.tz)+.10*Math.cos(t*1.2+i*2),steer:.05,spin:t*60,s,q}};
function s2(t){const c=c2(t),fx=[],suv=[0,1,2].map(i=>v2(i,t)),men=[],deb=[];
 for(const z of[-.86,.86])trail(fx,te=>local(c2(te),[-1.5,.12,z]),t,{t0:-1,life:1.25,rate:34,s0:.28,s1:2.4,c:[.80,.78,.75],a:.42*(.35+Math.abs(c.dr)*2.2),wind:[.4,.7,.2],sd:30+z*3});
 suv.forEach((v,i)=>{const side=i%2?.55:-.55,f={pose:'aim',c:{t:[.09,.09,.10],h:[.02,.02,.02],v:[.05,.055,.05]}};const w=local(v,[-.3,.62,side*.3]);f.x=w[0];f.y=w[1];f.z=w[2];const g=c.p,dx=g[0]-w[0],dz=g[2]-w[2];f.ry=yaw(dx,dz)+N(t*2,i)*.04;f.pitch=-.05;const on=burst(1.05,.62,i*.37);const tg=V(g,[(N(t*1.7,i+60))*3.2,.7+N(t*2.1,i+70)*1.2,N(t*1.9,i+80)*3]);f.rec=fire(fx,f,tg,t,{on,sd:i*50,rate:12,spread:.9});men.push(f);});
 for(let i=0;i<44;i++){const t0=.15+i*.135+H(i)*.08,q=pra(c2(t0).s+L(-9,9,H(i,3))),wall=9.6,p=road(q,-wall,1.4+H(i,2)*7);puff(fx,p,t,t0,{n:5,life:1.3,s:1.05,sd:i,c:[.66,.56,.42]});sparks(fx,p,t,t0,{n:9,sd:i,v:8,dir:[-q.tz,0,q.tx]});const e=t-t0;if(e>0&&e<1.5&&i%2==0)for(let k=0;k<7;k++){const w=[(H(i*9+k,1)-.5)*4+q.tz*(1.5+H(k,i)*3.4),H(i*9+k,2)*3,(H(i*9+k,3)-.5)*4-q.tx*(1.5+H(k,i)*3.4)];const y=p[1]+w[1]*e-4.9*e*e;if(y<q.y)continue;const s=.05+.14*H(i*9+k,4);deb.push([p[0]+w[0]*e,y,p[2]+w[2]*e,s,s*.6,s*.8,H(k,i+5)>.5?[.35,.42,.42]:[.5,.42,.32],e*9+k]);}}
 boom(fx,road(pra(c2(3.7).s-33),7,.4),t,3.55,1.25,5);
 const a=SM(0,6,t),ah=L(8.5,5.0,SM(0,2.6,t))+L(0,1.6,SM(3,6,t)),q=pra(c.s+ah),lat=L(3.6,-3.0,SM(.5,4.8,t));const p=V(road(q,lat+c.q.y*0,L(.42,1.15,SM(2,5.5,t))),shake(t,.05,9));
 const tg=V(LV(c.p,suv[0].p,.12),[0,L(.95,1.25,a),0]);return{p,t:tg,fov:L(47,54,a),roll:.09*Math.sin(t*1.3),focus:c.p,nearR:75,farR:1500,ex:1.75,near:.15,mb:.7,act:{chevy:c,suv,men,fx,debris:deb}};}
// ---------- 3 : under the arcades
const p3=t=>{const u=-188+45*t,q=mal(ARC+u),y=L(4.2,.35,SM(2.2,4.7,t))+.02;return{p:road(q,4,y),yaw:yaw(q.tx,q.tz),roll:.05*Math.sin(t*2.3)*(1-SM(4,4.7,t)),pitch:L(.05,.012,SM(4,5,t)),prop:t*41,ramp:L(-.42,.17,SM(4.0,5.8,t))}};
function s3(t){const fx=[],men=[],deb=[],F=arcF,Y=yaw(arcA[0][0],arcA[0][1]),out=Y+Math.PI/2; // out: facing the sea
 const pl=p3(t);const at3=(u,v,y=.17)=>F(u,y,v);const add=(u,v,o,tg,opt)=>{const w=at3(u,v,o.gy??.17);const f={x:w[0],y:w[1],z:w[2],ry:o.ry??out,pose:o.pose,pitch:o.pitch||0,ph:o.ph,gun:1,c:o.c};if(tg){const g=F(tg[0],tg[1],tg[2]);f.ry=yaw(g[0]-w[0],g[2]-w[2]);f.rec=fire(fx,f,g,t,opt);}men.push(f);return f;};
 const A1={t:[.34,.28,.19],p:[.10,.11,.14],h:[.03,.02,.02],v:[.13,.12,.08]},A2={t:[.28,.07,.05],p:[.12,.10,.08],h:[.05,.04,.03],sk:[.24,.14,.09]},A3={t:[.42,.40,.35],p:[.06,.07,.10],h:[.02,.02,.02],v:[.10,.11,.08],sk:[.46,.30,.21]},B={t:[.05,.05,.055],p:[.04,.04,.045],h:[.015,.015,.015],v:[.07,.075,.07],helm:[.05,.055,.05]};
 const ru=L(-13,-2.75,C(t/2.35)),run=t<2.35;if(run)add(ru,1.75+.35*Math.sin(t*1.3),{pose:'run',ry:Y,ph:t*11,c:A1});else add(-2.75,.95,{pose:t<3.0?'crouch':'aim',c:A1},[7.5,1.15,-7.0],{on:burst(.95,.55,.2),sd:300,rate:11});
 add(1.25,.92,{pose:'aim',c:A2},[8.5,1.1,-6.6],{on:burst(1.1,.7,.5),sd:320,rate:10});add(5.15,.95,{pose:'crouch',c:A3},[15,1.1,-6.4],{on:burst(1.25,.75,.1),sd:340,rate:12});add(-7.2,.95,{pose:'aim',c:A3},[7,1.2,-6.6],{on:burst(1.3,.7,.9),sd:350,rate:10});
 const su=[[8.2,-5.1,.12],[16.5,-5.4,-.18],[27,-5.0,.05]].map(([u,v,a])=>({p:F(u,0,v),yaw:Y+Math.PI+a,spin:0}));
 const duck=t>3.7;[[6.6,-6.9],[10.0,-6.8],[15.2,-7.1],[18.6,-7.0]].forEach(([u,v],i)=>add(u,v,{gy:0,pose:duck||(t*.7+i*.4)%1<.35?'crouch':'aim',c:B},[[-2.7,1.4,.3],[1.2,1.6,.3],[5.1,1.2,.2],[-7,1.6,.3]][i],{on:x=>!duck&&burst(1.0,.58,i*.31)(x),sd:400+i*20,rate:12,spread:.8,hc:[.62,.54,.42]}));
 for(let i=0;i<30;i++){const t0=.1+i*.16,u=Math.round((L(-10,8,H(i,1)))/4)*4,y=1.0+H(i,2)*2.8,p=F(u,y,-.36);puff(fx,p,t,t0,{n:5,life:1.5,s:.55,v:.5,sd:i*3,c:[.62,.55,.44],up:.4});sparks(fx,p,t,t0,{n:8,v:5,sd:i,life:.3});const e=t-t0;if(e>0&&e<.9)for(let k=0;k<6;k++){const w=[(H(i*7+k,1)-.5)*3,H(i*7+k,2)*2.4,(H(i*7+k,3)-.5)*3],yy=p[1]+w[1]*e-4.9*e*e;if(yy>F(0,.2,0)[1])deb.push([p[0]+w[0]*e,yy,p[2]+w[2]*e,.07,.05,.06,[.5,.44,.36],e*8]);}}
 for(let i=0;i<22;i++){const p=F(L(-16,14,H(i,20))+t*.35,.9+H(i,21)*3.2,L(.6,4,H(i,22)));fx.push({k:0,p,s:1.6+H(i,23)*1.6,r:i+t*.1,a:.13,c:[.72,.62,.48],sd:H(i,24)});}
 trail(fx,te=>local(p3(te),[.4,4.25,-4.7]),t,{t0:-1,life:1.8,rate:46,s0:.8,s1:6,wind:[-2,2.4,1],a:.8,sd:1});trail(fx,te=>local(p3(te),[2.3,4.5,-4.7]),t,{t0:-1,life:.2,rate:110,s0:.75,s1:.5,k:1,wind:[6,1,-4],a:1,sd:9,j:.35});
 for(const s of[-1.9,1.9])trail(fx,te=>local(p3(te),[-.8,.1,s]),t,{t0:4.6,life:1.5,rate:44,s0:.5,s1:3.2,c:[.82,.79,.75],a:.6,wind:[1,1,1],sd:60+s});
 const wash=SM(3.4,4.1,t);trail(fx,te=>{const q=local(p3(te),[-3,.2,6]);return q},t,{t0:2.6,life:1.3,rate:30,s0:.8,s1:4.2,c:[.60,.53,.42],a:.42*wash,wind:arcA[1].length?[arcA[1][0]*7,1,arcA[1][1]*7]:[0,0,0],sd:80});
 const cu=L(-15.8,-6.0,SM(-.4,2.9,t)),cv=L(2.75,2.3,SM(0,2.6,t))-3.2*SM(2.7,4.2,t),lk=SM(1.7,3.1,t),fw=SM(4.0,5.0,t);const p=V(F(cu,1.72+.05*Math.sin(t*13)*(t<2.4?1:.25),cv),shake(t,.03+.07*wash*(1-SM(4.6,6,t)),20));
 const tg=F(L(L(cu+9,cu+5,lk),cu+22,fw),L(1.55,L(2.2,3.0,fw),lk),L(L(.7,-7.0,lk),-14,fw));return{p,t:tg,fov:L(50,58,lk),roll:.05*Math.sin(t*2),focus:F(2,0,-6),nearR:60,farR:1500,ex:1.6,near:.12,mb:1.1,act:{plane:pl,suv:su,men,fx,debris:deb}};}
// ---------- 4 : from the ramp
const S4=()=>window.S40||(window.S40=(()=>{let s=0;while(mal(s).x<-1120)s+=1;return s})());
const p4=t=>{const s=S4()+34*t+.4*t*t,q=mal(s);return{p:road(q,3.4,.015*Math.sin(t*20)+.02),yaw:yaw(q.tx,q.tz),pitch:.004*Math.sin(t*9),roll:.006*N(t*5,3),prop:t*43,ramp:.212,s}};
const x4=t=>cat([[-47],[-43],[-33],[-20],[-9.2],[-3.2],[.35],[.75],[.75]],t/6*8.6)[0];
const c4=t=>{const pl=p4(t),x=x4(t);let y,z=1.5*Math.sin(t*1.7+.6)*C((-x-9)/12)-.0,pt=0;const on=x+0;
 const ry=X=>X<-8.7?-.02:X<-4.3?L(.13,1.07,(X+8.7)/4.4):1.07;
 if(x<-12){const q=mal(pl.s+x);const w=road(q,3.4+z,0);const d=x4(t+.02)-x4(t-.02);return{p:w,yaw:yaw(q.tx,q.tz)+.10*Math.cos(t*1.7+.6)*C((-x-9)/12),spin:t*95,ph:t*8,steer:.05*Math.cos(t*1.7),x}}
 const f=ry(x+1.5),r=ry(x-1.45);y=(f*1.45+r*1.5)/2.95;pt=Math.atan2(f-r,2.95);const hop=.22*Math.sin(Math.PI*C((x+6)/5.2));const w=local(pl,[x,y+hop,z]);return{p:w,yaw:pl.yaw,pitch:pt+pl.pitch+hop*.12,spin:t*95-60*SM(4.2,5.3,t)*(t-4.2),ph:t*8,x}};
const v4=(i,t)=>{const pl=p4(t),x=[-66,-78,-92][i]+[16,19,20][i]*SM(0,3,t)-[0,0,0][i]-(t>[9,3.0,9][i]?(t-3.0)**2*14:0)-SM(4.4,6,t)*22,q=mal(Math.max(0,pl.s+x)),w=[1.0,6.4,-2.5][i]+1.1*Math.sin(t*1.1+i*2);return{p:road(q,w,0),yaw:yaw(q.tx,q.tz)+.06*Math.cos(t*1.1+i*2)+(i==1?SM(3.0,3.8,t)*1.3:0),spin:t*80,x}};
function s4(t){const pl=p4(t),c=c4(t),fx=[],men=[],suv=[0,1,2].map(i=>v4(i,t));
 suv.forEach((v,i)=>{if(i==1&&t>3.0)return;const w=local(v,[-.3,.62,i%2?.3:-.3]),g=local(pl,[-6,2.2,0]);const f={x:w[0],y:w[1],z:w[2],pose:'aim',ry:yaw(g[0]-w[0],g[2]-w[2]),c:{t:[.09,.09,.10],v:[.05,.055,.05]}};const tg=V(c.p,[N(t*1.6,i)*3.6,.9+1.6*N(t*2,i+5)+.6,N(t*1.9,i+9)*3.6]);f.rec=fire(fx,f,tg,t,{on:burst(.9,.6,i*.3),sd:500+i*40,rate:12,spread:1.1});men.push(f);});
 for(const z of[-1.1,-.4,.5,1.15])for(let i=Math.ceil((t-.35)*60);i<=t*60;i++){const te=i/60;if(te>4.9)continue;const p=local(p4(te),[-8.72,.05,z]);sparks(fx,p,t,te,{n:2,life:.35,v:7,sd:i*3+z*10,dir:[-Math.cos(pl.yaw),.3,Math.sin(pl.yaw)]});}
 for(const z of[-.86,.86])trail(fx,te=>local(c4(te),[-1.5,.1,z]),t,{t0:-1,life:.9,rate:34,s0:.25,s1:1.9,c:[.75,.72,.68],a:t<4?.30:.2*(1-SM(4,4.6,t)),wind:[.4,.7,.2],sd:30+z*3});
 trail(fx,te=>local(p4(te),[-2,3.9,-6.4]),t,{t0:-3,life:1.7,rate:34,s0:1,s1:4.4,wind:[-1,2.2,0],a:.55,sd:1});for(const s of[-6.5,6.5])trail(fx,te=>local(p4(te),[-9,.2,s]),t,{t0:-2,life:1.1,rate:18,s0:.8,s1:3.6,c:[.62,.56,.47],wind:[0,1.2,0],a:.22,sd:90+s});
 boom(fx,V(v4(1,3.02).p,[0,.5,0]),t,3.02,1.5,8);if(t>3.0){for(let i=0;i<10;i++){const q=v4(1,t).p;fx.push({k:1,p:V(q,[(H(i)-.5)*2.6,1+H(i,2)*1.8,(H(i,3)-.5)*2]),s:1.1+H(i,5)*.6,r:i+t*3,a:.9,sd:H(i+Math.floor(t*12),4)});}}
 for(let i=0;i<16;i++){const t0=.4+i*.27,p=local(pl,[L(-4,5,H(i,1)),1.4+H(i,2)*1.7,(H(i,3)>.5?1:-1)*1.42]);sparks(fx,local(p4(t0),[L(-4,3,H(i,1)),1.4+H(i,2)*1.7,(H(i,3)>.5?1:-1)*1.40]).map((q,n)=>q+(pl.p[n]-p4(t0).p[n])),t,t0,{n:9,life:.28,v:5,sd:i});}
 const im=SM(4.35,4.5,t)*(1-SM(4.5,5.5,t)),k=local(pl,[L(-3.4,6.7,SM(2.3,4.75,t)),L(1.95,2.35,SM(2.6,5,t)),L(.62,-.35,SM(0,4.6,t))]);const p=V(k,shake(t,.025+.10*im,30));
 return{p,t:LV(local(pl,[-16,1.15,0]),V(c.p,[0,1.0,0]),.55+.25*SM(3,5,t)),fov:L(58,68,SM(3.2,4.7,t)),roll:.03*N(t*2.2,44)+.05*im*N(t*14,45),focus:local(pl,[-14,0,0]),nearR:60,farR:1500,ex:1.45,near:.08,mb:1.0,act:{plane:pl,chevy:c,suv,men,fx}};}
// ---------- 5 : past the Morro
const K5=[[-112,8,-556],[-66,12,-648],[-24,18,-745],[10,26,-845],[36,35,-945],[53,45,-1045],[62,57,-1145]];
const p5=t=>{const u=t/6*4.95,a=cat(K5,u-.05),b=cat(K5,u+.05),d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],p=cat(K5,u);return{p,yaw:yaw(d[0],d[2]),pitch:Math.atan2(d[1],Math.hypot(d[0],d[2]))+.05,roll:-.13*Math.sin(t*.95+.3)+.02*N(t*3,2),prop:t*47,ramp:L(.1,-.5,SM(.3,3.2,t)),gear:t<2.2?1:0}};
function s5(t){const pl=p5(t),fx=[];trail(fx,te=>local(p5(te),[.4,4.25,-4.7]),t,{t0:-2,life:2.6,rate:46,s0:.8,s1:7,wind:[-2,2.4,1],a:.8,sd:1});trail(fx,te=>local(p5(te),[2.4,4.5,-4.7]),t,{t0:-1,life:.2,rate:110,s0:.7,s1:.5,k:1,wind:[0,1,-8],a:1,sd:9,j:.3});
 for(let i=0;i<26;i++){const t0=.1+i*.12,g=[-190+H(i,2)*60,5+H(i,3)*3,-430-H(i,4)*50],q=p5(t0+.6).p;tracer(fx,g,V(q,[(H(i,4)-.5)*26,(H(i,5)-.5)*16,(H(i,6)-.5)*26]),t,t0,i,430);}
 boom(fx,[-262,5,-372],t,-.4,2.2,3);
 const u=[Math.cos(pl.yaw),0,-Math.sin(pl.yaw)],w=[u[2],0,-u[0]];const ah=L(27,-27,SM(.6,5.2,t)),lf=L(5,20,SM(0,2.8,t))-L(0,24,SM(2.9,5.8,t)),up=L(-3.2,7,SM(.4,5,t));const p=V(V(V(pl.p,u,ah),w,lf),shake(t,.14,50));p[1]+=up;
 const tg=V(LV(pl.p,V(faroP,[0,14,0]),.20*SM(2.8,5.2,t)),[0,2.6,0]);return{p,t:tg,fov:L(46,56,SM(0,6,t)),roll:.05*Math.sin(t*.9),focus:pl.p,nearR:90,farR:1700,far:[20,0,-700],ex:1.12,mb:1.1,act:{plane:pl,fx}};}
const SH=[s1,s2,s3,s4,s5];const one=t=>{const i=C(Math.floor(t/6+1e-6),0,4),u=t-i*6;return[SH[i](u),i,u]};
window.at=t=>{const[s,i,u]=one(t);s.time=t+20;const q=SH[i](u-1/48);s.prev={p:q.p,t:q.t,act:q.act};s.prev.act.fx=s.prev.act.men=s.prev.act.debris=null;return s;};
})()
