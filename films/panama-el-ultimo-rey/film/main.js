import * as THREE from './three.module.js';
import * as G from './glsl.js'; import * as M from './models.js'; import{hud2}from'./hud.js';
const Wd=+(new URLSearchParams(location.search).get('w')||1600),Ht=Math.round(Wd*9/16);
const bin=async(f,T)=>new T(await(await fetch('data/'+f)).arrayBuffer()),js=async f=>(await fetch('data/'+f)).json();
const V3=(...a)=>new THREE.Vector3(...a);
const[bv,bi,bm,rv,ri,terr,paths,bl,foot,ext]=await Promise.all([bin('bv.bin',Float32Array),bin('bi.bin',Uint32Array),js('bm.json'),bin('rv.bin',Float32Array),bin('ri.bin',Uint32Array),bin('terrain.bin',Float32Array),js('paths.json'),js('bridge.json'),js('foot.json'),js('ext.json')]);const roof=await bin('roof.bin',Float32Array);
await Promise.all(['700 20px Plex','500 20px Plex','20px Bangers','20px Lobster'].map(f=>document.fonts.load(f)));
const R=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});R.setSize(Wd,Ht,false);R.outputColorSpace=THREE.LinearSRGBColorSpace;R.autoClear=false;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,16/9,.5,40000);
const T=ext.T,hAt=(x,z)=>{const u=(x-ext.X0)/(ext.X1-ext.X0)*(T-1),v=(ext.N1+z)/(ext.N1-ext.N0)*(T-1);const i=Math.max(0,Math.min(T-2,u|0)),j=Math.max(0,Math.min(T-2,v|0)),f=u-i,g=v-j;const t=(a,b)=>terr[b*T+a];return(t(i,j)*(1-f)+t(i+1,j)*f)*(1-g)+(t(i,j+1)*(1-f)+t(i+1,j+1)*f)*g;};
// real sun position: Panama City, 28 Dec, 08:40 local -> az 122°, el 27.5°
const az=122*Math.PI/180,el=27.5*Math.PI/180,sun=V3(Math.sin(az)*Math.cos(el),Math.sin(el),-Math.cos(az)*Math.cos(el));
const mask=await new THREE.TextureLoader().loadAsync('data/mask.png');mask.minFilter=THREE.LinearMipmapLinearFilter;mask.anisotropy=8;
const rt=(w,h,o={})=>new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,...o});
const shRT=[0,1].map(()=>{const r=new THREE.WebGLRenderTarget(4096,4096,{type:THREE.UnsignedByteType});r.depthTexture=new THREE.DepthTexture(4096,4096,THREE.UnsignedIntType);r.depthTexture.minFilter=r.depthTexture.magFilter=THREE.NearestFilter;return r;});
const reflRT=rt(Wd>>1,Ht>>1),mainRT=rt(Wd,Ht,{samples:4});mainRT.depthTexture=new THREE.DepthTexture(Wd,Ht,THREE.UnsignedIntType);
const skyRT=rt(4096,1024,{minFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping});
const U={uCam:{value:V3()},uSun:{value:sun},uTime:{value:0},uDrain:{value:0},uClipY:{value:-1e9},uSky:{value:skyRT.texture},uSh0:{value:shRT[0].depthTexture},uSh1:{value:shRT[1].depthTexture},uMask:{value:mask},uShM0:{value:new THREE.Matrix4()},uShM1:{value:new THREE.Matrix4()},uExt:{value:new THREE.Vector4(ext.X0,ext.X1,ext.N0,ext.N1)},uRefl:{value:null},uRes:{value:new THREE.Vector2(Wd,Ht)},uMirror:{value:0},uWv:{value:new THREE.Vector4(0,0,1e9,0)},uCd:{value:new THREE.Vector4(-1e9,-1e9,0,0)}};
const mat=(vs,fs,o={},u={})=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:vs,fragmentShader:G.COMMON+fs,uniforms:{...U,...u},side:THREE.DoubleSide,...o});
const post=(fs,u)=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,vertexShader:'out vec2 vUv2;void main(){vUv2=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:fs,uniforms:u,depthTest:false,depthWrite:false});
const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));quad.frustumCulled=false;const qs=new THREE.Scene();qs.add(quad);const blit=(m,t)=>{quad.material=m;R.setRenderTarget(t);R.render(qs,cam);};
blit(post(G.BAKE,{uSun:U.uSun}),skyRT);
// --- city
const bvb=new THREE.InterleavedBuffer(bv,7),mB=mat(G.VS('in vec4 aA; out vec4 vA;','vA=aA;w.y-=aA.y*(1.-gr(w.xz));'),G.BUILD);
for(const[v0,vn,i0,ic,mx]of bm){const g=new THREE.BufferGeometry();const ib=new THREE.InterleavedBuffer(bv.subarray(v0*7,(v0+vn)*7),7);g.setAttribute('position',new THREE.InterleavedBufferAttribute(ib,3,0));g.setAttribute('aA',new THREE.InterleavedBufferAttribute(ib,4,3));g.setIndex(new THREE.BufferAttribute(bi.subarray(i0,i0+ic),1));g.computeBoundingSphere();scene.add(new THREE.Mesh(g,mB));}
const mG=mat(G.VS(),G.GROUND);const C=64;for(let cj=0;cj<T-1;cj+=C)for(let ci=0;ci<T-1;ci+=C){const w=Math.min(C,T-1-ci),h=Math.min(C,T-1-cj),p=[],ix=[];let mx=0;for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){const y=terr[(cj+j)*T+ci+i];mx=Math.max(mx,y);p.push(ext.X0+(ci+i)/(T-1)*(ext.X1-ext.X0),y,-(ext.N1-(cj+j)/(T-1)*(ext.N1-ext.N0)));}
 if(mx<.02){const a=0,b=w,c=h*(w+1),d=c+w;ix.push(a,c,b,b,c,d);}else for(let j=0;j<h;j++)for(let i=0;i<w;i++){const a=j*(w+1)+i,c=a+w+1;ix.push(a,c,a+1,a+1,c,c+1);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);const m=new THREE.Mesh(g,mG);m.userData.ground=1;scene.add(m);}
for(const[x,z,w,h]of[[0,24000,60000,33900],[27000,1000,34220,14100]]){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h).rotateX(-Math.PI/2),mG);m.position.set(x,-.05,z+2500);m.userData.ground=1;scene.add(m);}
{const ib=new THREE.InterleavedBuffer(rv,7),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.InterleavedBufferAttribute(ib,3,0));g.setAttribute('aA',new THREE.InterleavedBufferAttribute(ib,4,3));g.setIndex(new THREE.BufferAttribute(ri,1));const m=new THREE.Mesh(g,mat(G.VS('in vec4 aA; out vec4 vA;','vA=aA;'),G.ROAD,{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));m.frustumCulled=false;m.userData.noshadow=1;scene.add(m);}
const wt=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);wt.needsUpdate=true;
const solid=(o={})=>mat(`${G.GROW} uniform float uClipY,uKeep; in vec3 color; out vec3 vW,vC,vN; out vec2 vUv2; void main(){ vec4 w=vec4(position,1.);vec3 n=normal; vC=color;
#ifdef USE_INSTANCING
 w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
#endif
#ifdef USE_INSTANCING_COLOR
 vC*=instanceColor;
#endif
 w=modelMatrix*w; if(uKeep<.5)w.y*=gr(w.xz); vN=mat3(modelMatrix)*n; vW=w.xyz; vUv2=uv; gl_Position=projectionMatrix*viewMatrix*w;}`,G.SOLID,{vertexColors:false},{uSpec:{value:.15},uKeep:{value:0},uFoliage:{value:0},uTexOn:{value:0},uTwist:{value:0},uTex:{value:wt},...Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{value:v}]))});
const add=(g,m)=>{const o=new THREE.Mesh(g,m);scene.add(o);return o;};
const ff=foot['F&F Tower'][0],cen=f=>f.slice(0,-1).reduce((a,p)=>[a[0]+p[0]/(f.length-1),a[1]+p[1]/(f.length-1)],[0,0]);
const F=cen(ff),J=cen(foot['JW Marriott Panama'][0]);add(M.tornillo(F[0],-F[1],hAt(F[0],-F[1]),ff),solid({uTwist:1}));add(M.jw(J[0],-J[1],hAt(J[0],-J[1])),solid({uTwist:1}));
// bridge
const bp=[...bl[1]];const last=bl[0];const pts=[...bp];if(Math.hypot(pts[pts.length-1][0]-last[0][0],pts[pts.length-1][1]-last[0][1])<1)pts.push(...last.slice(1));else pts.push(...last.slice(0,-1).reverse());
const A=V3(pts[0][0],0,-pts[0][1]),B=V3(pts[pts.length-1][0],0,-pts[pts.length-1][1]);const BL=A.distanceTo(B),BD=B.clone().sub(A).normalize();const line=s=>[A.x+BD.x*s,A.z+BD.z*s,BD.x,BD.z];const BC=600;const br=M.bridge(line,BL,BC);add(br.geo,solid({uSpec:.05}));
const bus=add(M.bus(),solid({uTexOn:1,uKeep:1,uSpec:.55,uTex:M.busTex()}));
const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(4242);const O=new THREE.Object3D();
const mi=await(async()=>{const i=new Image();i.src='data/mask.png';await i.decode();const c=document.createElement('canvas');c.width=c.height=2048;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0,2048,2048);return g.getImageData(0,0,2048,2048).data;})();
const mAt=(x,z)=>{const u=(x-ext.X0)/(ext.X1-ext.X0)*2047|0,v=(ext.N1+z)/(ext.N1-ext.N0)*2047|0;const k=(v*2048+u)*4;return[mi[k]/255,mi[k+1]/255];};
// occupancy so trees never grow through buildings or roads
const occ=new Uint8Array(4400*4150);const oc=(x,z)=>((ext.N1+z)/4|0)*4400+((x-ext.X0)/4|0);for(let k=0;k<rv.length;k+=7)for(let d=0;d<=1;d+=.5)occ[oc(rv[k],rv[k+2])]=1;for(let k=0;k+7<bv.length;k+=7){const n=Math.min(8,1+Math.hypot(bv[k+7]-bv[k],bv[k+9]-bv[k+2])/4|0);if(n<8)for(let i=0;i<=n;i++)occ[oc(bv[k]+(bv[k+7]-bv[k])*i/n,bv[k+2]+(bv[k+9]-bv[k+2])*i/n)]=1;}
const TREES=[],PALMS=[];
for(let k=0;k<420000;k++){const x=ext.X0+rnd()*(ext.X1-ext.X0),z=-(ext.N0+rnd()*(ext.N1-ext.N0));const[w,g]=mAt(x,z);if(w>.03||occ[oc(x,z)])continue;if(g<.5&&rnd()>.16)continue;TREES.push([x,z,g>.5?3.2+rnd()*4.2:2.2+rnd()*2.2,rnd()]);}
for(const[c,n,p]of paths){if(!/Balboa|Cinta|Amador/.test(n))continue;for(let i=0;i+1<p.length;i++){const a=p[i],b=p[i+1],dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)||1;for(const s of[-1,1]){const x=a[0]-dz/l*s*10.5,z=a[2]+dx/l*s*10.5;if(mAt(x,z)[0]<.05&&!occ[oc(x,z)])PALMS.push([x,z,.85+rnd()*.5,rnd()]);}}}
const inst=(g,m,n)=>{const o=new THREE.InstancedMesh(g,m,n);o.frustumCulled=false;o.count=0;scene.add(o);o.setColorAt(0,new THREE.Color(1,1,1));return o;};
const iT=inst(M.tree(),solid({uFoliage:1,uSpec:0}),9000),iTl=inst((()=>{const g=new THREE.IcosahedronGeometry(1.35,1).scale(1,.8,1).translate(0,1,0);const n=g.attributes.position.count;g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(n*3).map((_,i)=>[.085,.145,.035][i%3]),3));return g;})(),solid({uFoliage:1,uSpec:0}),90000),iP=inst(M.palm(),solid({uFoliage:1,uSpec:.1}),3000),iC=inst(M.car(),solid({uSpec:.6}),6000),iY=inst(M.yacht(),solid({uSpec:.2}),160);
const place=(o,L,near,far,yf)=>{let n=0;const c=cam.position,col=new THREE.Color(),f=V3();cam.getWorldDirection(f);for(const t of L){const dx=t[0]-c.x,dz=t[1]-c.z,d=Math.hypot(dx,dz);if(d<near||d>=far||n>=o.instanceMatrix.count)continue;if(d>250&&(dx*f.x+dz*f.z)<d*.35)continue;O.position.set(t[0],yf?yf(t):hAt(t[0],t[1])-.2,t[1]);O.rotation.set(0,t[3]*6.28,0);O.scale.setScalar(t[2]);O.updateMatrix();o.setMatrixAt(n,O.matrix);const b=.75+t[3]*.5;o.setColorAt(n,col.setRGB(b*(1+.25*Math.sin(t[3]*50)),b,b*.9));n++;}o.count=n;o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true;};
const RFL=[];for(let i=0;i<roof.length;i+=5)RFL.push([roof[i],roof[i+2],roof[i+3],roof[i+4],roof[i+1]]);
const acG=(()=>{const m=new M.MB();m.box(0,.45,0,1.3,.9,1.0,[.62,.62,.60]);m.box(0,.93,0,.9,.08,.8,[.12,.12,.12]);m.cyl(1.5,.7,.6,.55,1.4,[.16,.24,.34],'y',10);return m.geo();})();const iR=inst(acG,solid({uSpec:.1}),14000);
const YA=[];for(let k=0;k<150;k++){const a=rnd()*6.28,r=Math.sqrt(rnd());YA.push(k<80?[250+Math.cos(a)*r*430,300+Math.sin(a)*r*330,1+rnd()*.7,rnd()]:[-900+Math.cos(a)*r*500,2350+Math.sin(a)*r*300,1+rnd()*.8,rnd()]);}
const SH=[[-4180,2690,0,0],[-1300,6200,1.9,1],[900,7600,2.2,2],[3400,6400,2.0,1],[5200,8600,2.3,0],[-2600,8200,1.8,2],[2300,9900,2.1,1]];const sm=solid({uSpec:.12});const ships=SH.map(([x,z,r,k],i)=>{const s=add(M.ship(k==1?200:290,k==1?30:40,k!=1,[[.05,.09,.16],[.22,.05,.04],[.03,.14,.12]][k]),sm);if(i)s.position.set(x,0,z);s.rotation.y=r;return s;});
{const c=line(BC);ships[0].position.set(c[0]+BD.z*330,0,c[1]-BD.x*330);ships[0].rotation.y=Math.atan2(-(-BD.x),BD.z);}
// traffic
const RP=paths.filter(p=>p[2].length>4).map(p=>{const L=[0];for(let i=1;i<p[2].length;i++)L.push(L[i-1]+Math.hypot(p[2][i][0]-p[2][i-1][0],p[2][i][2]-p[2][i-1][2]));return{c:p[0],p:p[2],L};});
{const pp=[],L=[];for(let s=4;s<BL;s+=20){pp.push(br.P(s,0,br.deck(s)));L.push(s-4);}RP.push({c:'bridge',p:pp,L});}
const CARS=[];for(const r of RP){const len=r.L[r.L.length-1],k=/motor|trunk|primary/.test(r.c)?26:48;for(let d=rnd()*k;d<len;d+=k*(.5+rnd())){const b=r.c=='bridge',o=b?-1*(rnd()<.5?2.1:5.9):rnd()<.5?-1.9:1.9;if(b&&o==2.1)continue;CARS.push([r,d,o,rnd(),b?9+rnd()*5:8+rnd()*7]);}}
const cc=[[.78,.78,.76],[.05,.05,.06],[.42,.43,.45],[.50,.05,.05],[.09,.15,.32],[.80,.52,.02],[.80,.52,.02]];
const traffic=(t,frozen)=>{let n=0;const c=cam.position,col=new THREE.Color();for(const[r,d0,o,q,v]of CARS){const e=r.p[0];if(Math.hypot(e[0]-c.x,e[2]-c.z)>3800)continue;const len=r.L[r.L.length-1],dr=Math.sign(o),d=((d0+dr*v*t)%len+len)%len;let i=0;while(i<r.L.length-2&&r.L[i+1]<d)i++;const a=r.p[i],b=r.p[i+1],f=(d-r.L[i])/((r.L[i+1]-r.L[i])||1),dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dz)||1;const x=a[0]+dx*f-dz/l*o,z=a[2]+dz*f+dx/l*o;if(Math.hypot(x-c.x,z-c.z)>3200||n>=5900)continue;O.position.set(x,a[1]+dy*f+.12,z);O.rotation.set(0,Math.atan2(-dz*dr,dx*dr),Math.atan2(dy*dr,l),'YXZ');O.scale.setScalar(1);if(q>.93)O.scale.set(1.5,1.7,1.25);O.updateMatrix();iC.setMatrixAt(n,O.matrix);iC.setColorAt(n++,col.setRGB(...cc[q*9973%7|0]));}
 iC.count=n;iC.instanceMatrix.needsUpdate=true;iC.instanceColor.needsUpdate=true;};
// --- post
const BR=[1,2,3,4,5,6].map(k=>[rt(Wd>>k,Ht>>k),rt(Wd>>k,Ht>>k)]),aoRT=rt(Wd,Ht),aoB=rt(Wd,Ht);
const down=post('precision highp float;in vec2 vUv2;out vec4 o;uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec3 s=min(texture(t,vUv2+vec2(x,y)*px).rgb,vec3(30.));if(th>0.)s*=smoothstep(th,th*2.2,max(s.r,max(s.g,s.b)));c+=s;}o=vec4(c/9.,1.);}',{t:{value:null},px:{value:new THREE.Vector2()},th:{value:0}});
const blur=post('precision highp float;in vec2 vUv2;out vec4 o;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);c+=texture(t,vUv2+px*float(i)).rgb*g;w+=g;}o=vec4(c/w,1.);}',{t:{value:null},px:{value:new THREE.Vector2()}});
const ao=post(`precision highp float;in vec2 vUv2;out vec4 o;uniform sampler2D d;uniform mat4 iP,Pj;
vec3 vp(vec2 u){vec4 p=iP*vec4(vec3(u,texture(d,u).r)*2.-1.,1.);return p.xyz/p.w;}
void main(){vec3 p=vp(vUv2);if(-p.z>5000.){o=vec4(1.);return;}vec2 e=1./vec2(textureSize(d,0));vec3 dx1=vp(vUv2+vec2(e.x,0.))-p,dx2=p-vp(vUv2-vec2(e.x,0.)),dy1=vp(vUv2+vec2(0.,e.y))-p,dy2=p-vp(vUv2-vec2(0.,e.y));vec3 n=normalize(cross(abs(dx1.z)<abs(dx2.z)?dx1:dx2,abs(dy1.z)<abs(dy2.z)?dy1:dy2));
float s=0.;float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283;for(int k=0;k<3;k++){float R=k==0?.9:k==1?4.5:16.;float q=0.;float pr=R*Pj[1][1]/-p.z*.5;if(pr<.002){continue;}pr=min(pr,.22);for(int i=0;i<9;i++){float r=(float(i)+.6)/9.;float t=a+float(i)*2.4+float(k);vec2 u=vUv2+vec2(cos(t),sin(t))*r*pr*vec2(.5625,1.);vec3 v=vp(u)-p;float l=length(v)+1e-4;q+=max(dot(v/l,n)-.10,0.)*smoothstep(R*1.6,R*.5,l);}s+=q/9.*(k==0?.8:1.15);}
o=vec4(vec3(clamp(1.-s*1.05,.18,1.)),1.);}`,{d:{value:mainRT.depthTexture},iP:{value:cam.projectionMatrixInverse},Pj:{value:cam.projectionMatrix}});
const aoBlur=post(`precision highp float;in vec2 vUv2;out vec4 o;uniform sampler2D t,d;uniform vec2 nf;float L(vec2 u){float z=texture(d,u).r;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}void main(){vec2 e=1./vec2(textureSize(t,0));float z=L(vUv2),s=0.,w=0.;for(int x=-3;x<=3;x++)for(int y=-3;y<=3;y++){vec2 u=vUv2+vec2(x,y)*e;float g=exp(-abs(L(u)-z)/(z*.012));s+=texture(t,u).r*g;w+=g;}o=vec4(s/w);}`,{t:{value:aoRT.texture},d:{value:mainRT.depthTexture},nf:{value:new THREE.Vector2(.5,40000)}});
const comp=post(`precision highp float;in vec2 vUv2;out vec4 o;uniform sampler2D c,a,d,b0,b1,b2,b3,b4,b5;uniform float ex,ti,uD,mb;uniform mat4 iVP,pVP,bI;uniform vec3 bV;uniform vec2 nf;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 S(vec2 u){float z=texture(d,u).r;float l=nf.x*nf.y/(nf.y-z*(nf.y-nf.x));float q=mix(texture(a,u).r,1.,smoothstep(900.,4500.,l));return min(texture(c,u).rgb,vec3(14.))*mix(vec3(q),pow(vec3(q),vec3(.85,1.,1.12)),.6);}
void main(){vec2 u=vUv2;vec2 k=u-.5;float z=texture(d,u).r;vec4 w=iVP*vec4(vec3(u,z)*2.-1.,1.);w/=w.w;vec3 bl0=abs((bI*w).xyz-vec3(0.,2.1,0.));if(all(lessThan(bl0,vec3(6.6,2.2,2.0))))w.xyz-=bV;vec4 p=pVP*w;vec2 pu=p.xy/p.w*.5+.5;vec2 v=(u-pu)*mb;float vl=length(v);if(vl>.07)v*=.07/vl;vec3 col=vec3(0.);float j=h(gl_FragCoord.xy+ti)-.5;
 int N=vl*1600.>1.?14:1;for(int i=0;i<N;i++){vec2 q=u+(N>1?v*((float(i)+.5+j)/float(N)-.5):vec2(0.));vec2 ca=k*dot(k,k)*.0035;col+=vec3(S(q+ca).r,S(q).g,S(q-ca).b);}col/=float(N);
 vec3 bl=texture(b0,u).rgb*.22+texture(b1,u).rgb*.2+texture(b2,u).rgb*.18+texture(b3,u).rgb*.16+texture(b4,u).rgb*.13+texture(b5,u).rgb*.11;col+=bl*.55;
 col*=ex*.80;col*=1.-.42*smoothstep(.25,.95,length(k*vec2(1.25,1.)));col=aces(col*.92);float l=dot(col,vec3(.3,.59,.11));col=mix(col,col*col*(3.-2.*col),.42);col=mix(vec3(l),col,mix(1.16,1.0,uD));col+=mix(vec3(-.004,.006,.014),vec3(.012,.004,-.012),l);
 col=pow(max(col,0.),vec3(1./2.2));col+=(h(gl_FragCoord.xy+ti*91.)-.5)*.026;o=vec4(col,1.);}`,{c:{value:mainRT.texture},a:{value:aoB.texture},d:{value:mainRT.depthTexture},...Object.fromEntries(BR.map((b,i)=>['b'+i,{value:b[0].texture}])),ex:{value:1},ti:{value:0},uD:{value:0},mb:{value:0},bI:{value:new THREE.Matrix4().makeTranslation(0,1e7,0)},bV:{value:V3()},iVP:{value:new THREE.Matrix4()},pVP:{value:new THREE.Matrix4()},nf:{value:new THREE.Vector2(.5,40000)}});
const dome=new THREE.Mesh(new THREE.SphereGeometry(30000,48,24),mat(G.VS(),G.DOME,{depthWrite:false}));dome.frustumCulled=false;dome.renderOrder=-1;scene.add(dome);
const depM=new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide});
const oc2=new THREE.OrthographicCamera(),bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);
function shadowPass(i,cen,r){const t=r*2/4096;oc2.left=oc2.bottom=-r;oc2.right=oc2.top=r;oc2.near=10;oc2.far=6000;oc2.up.set(0,1,0);const s=V3().crossVectors(oc2.up,sun).normalize(),u=V3().crossVectors(sun,s);const c=s.clone().multiplyScalar(Math.round(cen.dot(s)/t)*t).addScaledVector(u,Math.round(cen.dot(u)/t)*t).addScaledVector(sun,cen.dot(sun));oc2.position.copy(c).addScaledVector(sun,3000);oc2.lookAt(c);oc2.updateMatrixWorld();oc2.updateProjectionMatrix();
 scene.overrideMaterial=depM;scene.traverse(o=>{if(o.isMesh&&(o.userData.ground||o.userData.noshadow||o===dome)){o.userData.v=o.visible;o.visible=false;}});R.setRenderTarget(shRT[i]);R.clear();R.render(scene,oc2);scene.overrideMaterial=null;scene.traverse(o=>{if('v'in o.userData){o.visible=o.userData.v;delete o.userData.v;}});
 U['uShM'+i].value.copy(bias).multiply(oc2.projectionMatrix).multiply(oc2.matrixWorldInverse);}
const mc=new THREE.PerspectiveCamera();
window.busAt=(s,lane=2.1)=>{const l=line(s),y=br.deck(s);bus.visible=true;bus.position.set(l[0]-l[3]*lane,y+.03,l[1]+l[2]*lane);bus.rotation.set(0,Math.atan2(-BD.z,BD.x),0);return bus.position.clone();};
window.catGo=(x,z,ry)=>{add(M.catedral(x,z,hAt(x,z),ry),solid({uSpec:.05}));};
window.hAt=hAt;function plazaGo(){const m=new M.MB(),c=[-515,1480],y=(x,z)=>hAt(x,z);const r=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(77);
 const ST=[.46,.42,.36],WD=[.28,.16,.08],IR=[.05,.09,.07];
 for(let i=0;i<14;i++)for(let j=0;j<14;j++){const x=c[0]-26+i*4,z=c[1]-26+j*4;m.box(x,y(x,z)+.10,z,3.94,.12,3.94,(i+j)%2?ST:[.40,.35,.29]);}
 for(const q of[-1,1])for(let i=0;i<5;i++){const x=c[0]-20+i*10,z=c[1]+q*8,h=y(x,z);m.box(x,h+.6,z,2.2,.09,.55,WD);m.box(x,h+1.0,z+q*.26,2.2,.5,.07,WD);for(const e of[-.9,.9])m.box(x+e,h+.35,z,.09,.6,.5,IR);const lx=x+5,h2=y(lx,z);m.cyl(lx,h2+2,z,.07,4,IR,'y',8);m.cyl(lx,h2+4.2,z,.24,.45,[1.5,1.4,1.1],'y',8);}
 for(let i=0;i<75;i++){const x=c[0]-25+r()*50,z=c[1]-24+r()*48,h=y(x,z)+.16,a=r()*6.28,s=.92+r()*.16;const sk=[[.36,.22,.14],[.20,.12,.08],[.55,.38,.27]][r()*3|0],sh=[[.75,.72,.66],[.55,.07,.06],[.07,.20,.42],[.72,.50,.08],[.08,.33,.28],[.12,.12,.13]][r()*6|0],pn=[[.06,.07,.12],[.25,.21,.16],[.10,.10,.10]][r()*3|0];const C=Math.cos(a),S=Math.sin(a),st=.16;
  for(const e of[-1,1]){m.beam([x-S*.1*e,h+.86*s,z-C*.1*e],[x-S*.1*e+C*st*e,h,z-C*.1*e-S*st*e],.14,pn);m.beam([x-S*.25*e,h+1.40*s,z-C*.25*e],[x-S*.27*e-C*st*e,h+.85*s,z-C*.27*e+S*st*e],.09,sk);}m.cyl(x,h+1.15*s,z,.17,.62*s,sh,'y',10,.21);m.cyl(x,h+1.60*s,z,.105,.24,sk,'y',10,.09);if(r()<.3)m.cyl(x,h+1.73*s,z,.26,.03,[.85,.8,.66],'y',12);}
 add(m.geo(),solid({uSpec:.03}));for(const q of[-1,1])for(let i=0;i<4;i++)TREES.push([c[0]-15+i*10,c[1]+q*19,2.1+r()*.6,r()]);}
window.info={BL,BC,BD:BD.toArray(),A:A.toArray(),F,J,trees:TREES.length,palms:PALMS.length,cars:CARS.length};window.bridgeP=(s,o,y)=>br.P(s,o,br.deck(s)+y);
window.frame=(s)=>{ // s:{p,t,fov,time,prev:{p,t},focus,nearR,drain,ex,plane}
 cam.fov=s.fov;cam.near=s.near||.5;cam.updateProjectionMatrix();const set=(o)=>{cam.position.set(...o.p);cam.up.set(Math.sin(s.roll||0),Math.cos(s.roll||0),0);cam.lookAt(...o.t);cam.updateMatrixWorld();};
 const vp=()=>new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);if(s.prev){set(s.prev);comp.uniforms.pVP.value.copy(vp());}set(s);const cur=vp();if(!s.prev)comp.uniforms.pVP.value.copy(cur);comp.uniforms.iVP.value.copy(cur).invert();comp.uniforms.mb.value=s.prev?(s.mb??1):0;comp.uniforms.uD.value=s.uD||0;comp.uniforms.ex.value=s.ex||1;comp.uniforms.ti.value=s.time||0;comp.uniforms.nf.value.x=aoBlur.uniforms.nf.value.x=cam.near;
 U.uTime.value=s.time||0;U.uDrain.value=s.drain||0;dome.position.copy(cam.position);bus.visible=!!s.bus;if(s.bus){busAt(s.bus);bus.updateMatrixWorld();comp.uniforms.bI.value.copy(bus.matrixWorld).invert();const l0=line(s.busPrev??s.bus),l1=line(s.bus);comp.uniforms.bV.value.set(l1[0]-l0[0],br.deck(s.bus)-br.deck(s.busPrev??s.bus),l1[1]-l0[1]);}else comp.uniforms.bI.value.makeTranslation(0,1e7,0);U.uWv.value.set(...(s.wave||[0,0,1e9,0]));U.uCd.value.set(...(s.code||[-1e9,-1e9,0,0]));
 place(iT,TREES,0,650);place(iTl,TREES,650,9000);place(iP,PALMS,0,2200);place(iR,RFL,0,1500,t=>t[4]);place(iY,YA,0,9000,()=>0);traffic(s.time||0);
 const fc=V3(...(s.focus||s.t));shadowPass(0,fc,s.nearR||260);shadowPass(1,s.far?V3(...s.far):fc,s.farR||2400);
 U.uCam.value.copy(cam.position);
 if(s.water!==false){const h=0;mc.copy(cam);mc.matrixAutoUpdate=false;const m=new THREE.Matrix4().set(1,0,0,0,0,-1,0,2*h,0,0,1,0,0,0,0,1);mc.matrixWorld.multiplyMatrices(m,cam.matrixWorld);mc.matrixWorld.multiply(new THREE.Matrix4().makeScale(1,-1,1));mc.matrixWorldInverse.copy(mc.matrixWorld).invert();mc.matrixWorldAutoUpdate=false;mc.projectionMatrix.copy(cam.projectionMatrix);mc.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  const cp=cam.position.clone();cp.y=-cp.y;U.uCam.value.copy(cp);U.uClipY.value=.3;U.uMirror.value=1;dome.visible=false;R.setRenderTarget(reflRT);R.setClearColor(0,0);R.clear();R.render(scene,mc);dome.visible=true;U.uMirror.value=0;U.uClipY.value=-1e9;U.uCam.value.copy(cam.position);}
 U.uRefl.value=reflRT.texture;U.uRes.value.set(Wd,Ht);R.setRenderTarget(mainRT);R.setClearColor(0,1);R.clear();R.render(scene,cam);U.uRefl.value=null;
 blit(ao,aoRT);blit(aoBlur,aoB);let src=mainRT.texture;BR.forEach((b,i)=>{down.uniforms.t.value=src;down.uniforms.px.value.set(1/(Wd>>i),1/(Ht>>i));down.uniforms.th.value=i?0:1.9;blit(down,b[0]);src=b[0].texture;});for(const b of BR){for(const[x,y,i]of[[1,0,0],[0,1,1]]){blur.uniforms.t.value=b[i].texture;blur.uniforms.px.value.set(x/b[0].width,y/b[0].height);blit(blur,b[1-i]);}}
 blit(comp,null);const c=document.createElement('canvas');c.width=Wd;c.height=Ht;const g=c.getContext('2d');g.drawImage(R.domElement,0,0);if(s.hud)hud2(g,s,cam,Wd);return c.toDataURL('image/jpeg',.96);};
plazaGo();
window.ready=true;
