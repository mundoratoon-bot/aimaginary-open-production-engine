import * as T from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const W=1000,H=1000;
const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setSize(W,H);document.body.append(r.domElement);
r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.95;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
const s=new T.Scene(),c=new T.PerspectiveCamera(26,1,.1,50);c.position.set(0,.2,9.9);c.lookAt(0,-.28,0);
s.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.02).texture;s.environmentIntensity=.55;
const L=(col,i,x,y,z)=>{const l=new T.DirectionalLight(col,i);l.position.set(x,y,z);s.add(l);return l};
const k=L(0xffffff,2.6,-3,4,5);k.castShadow=true;k.shadow.mapSize.set(2048,2048);k.shadow.radius=6;k.shadow.bias=-.0005;k.shadow.normalBias=.03;
L(0xff7a2a,4,4,2,-3);L(0x4aa8ff,3,-5,1,-3);
const M=(o)=>new T.MeshPhysicalMaterial(o);
const white=M({color:0xe9e6df,roughness:.28,clearcoat:1,clearcoatRoughness:.12}),vis=M({color:0x14110d,metalness:1,roughness:.06,clearcoat:1,envMapIntensity:3}),
 suit=M({color:0xc22d04,roughness:.62,sheen:.25,sheenColor:0xff8a4a}),dark=M({color:0x17171b,roughness:.45}),met=M({color:0xbfc3c9,metalness:1,roughness:.22}),lime=M({color:0xc6f432,roughness:.4,emissive:0x7a9a10,emissiveIntensity:.6});
const add=(p,g,m,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;p.add(o);return o};
const body=new T.Group(),head=new T.Group();s.add(body);body.add(head);head.position.y=.62;
// cabeza
add(head,new T.SphereGeometry(1,96,64),white,0,0,0,1,1.05,1.04);
const ec=document.createElement('canvas');ec.width=1024;ec.height=512;{const g=ec.getContext('2d'),l=g.createLinearGradient(0,0,0,512);[[0,'#05030f'],[.3,'#2a0f4d'],[.42,'#c0265b'],[.5,'#ffb13d'],[.505,'#160a08'],[1,'#050304']].forEach(a=>l.addColorStop(...a));g.fillStyle=l;g.fillRect(0,0,1024,512);
 g.fillStyle='#fff3c4';g.beginPath();g.arc(700,205,34,0,7);g.arc(230,150,14,0,7);g.fill();g.fillStyle='#fff';g.fillRect(560,90,70,46);g.strokeStyle='#ff7a2a';g.lineWidth=2;for(let q=0;q<9;q++){g.globalAlpha=.7-q*.06;g.beginPath();g.moveTo(0,262+q*q*3.4);g.lineTo(1024,262+q*q*3.4);g.stroke()}}
const et=new T.CanvasTexture(ec);et.mapping=T.EquirectangularReflectionMapping;et.colorSpace=T.SRGBColorSpace;
vis.envMap=new T.PMREMGenerator(r).fromEquirectangular(et).texture;vis.envMapIntensity=1.5;vis.color.set(0x9a9088);
const se=(a,k)=>{const q=4,cu=Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**(2/q),su=Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**(2/q),ph=cu*1.02*k,th=1.54+su*.49*k;return[Math.sin(th)*Math.sin(ph),Math.cos(th),Math.sin(th)*Math.cos(ph)]};
{const P=[],N=[],I=[],A=128,K=32;for(let q=0;q<=K;q++)for(let i=0;i<=A;i++){const v=se(i/A*Math.PI*2,q/K);P.push(v[0]*1.035,v[1]*1.09,v[2]*1.09);N.push(...v)}
 for(let q=0;q<K;q++)for(let i=0;i<A;i++){const a=q*(A+1)+i,b=a+A+1;I.push(a,a+1,b,b,a+1,b+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setIndex(I);vis.side=T.DoubleSide;add(head,g,vis)}
// marco del visor siguiendo la esfera
const pts=[];for(let i=0;i<160;i++){const a=i/160*Math.PI*2,q=4,cu=Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**(2/q),su=Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**(2/q);
 const ph=cu*1.02,th=1.54+su*.49;pts.push(new T.Vector3(Math.sin(th)*Math.sin(ph)*1.035,Math.cos(th)*1.09,Math.sin(th)*Math.cos(ph)*1.09))}
add(head,new T.TubeGeometry(new T.CatmullRomCurve3(pts,true),240,.05,16,true),dark);
for(const d of[-1,1]){add(head,new T.CylinderGeometry(.3,.33,.2,48),dark,d*1.0,-.02,-.02,1,1,1,0,0,Math.PI/2);add(head,new T.CylinderGeometry(.17,.17,.26,48),lime,d*1.02,-.02,-.02,1,1,1,0,0,Math.PI/2)}
add(head,new RoundedBoxGeometry(.2,.1,1.2,6,.05),lime,0,1.02,-.08,1,1,1,.0);
add(head,new T.CylinderGeometry(.02,.02,.6,12),met,1.05,.48,-.1);add(head,new T.SphereGeometry(.06,24,16),lime,1.05,.8,-.1);
// cuerpo
add(body,new T.TorusGeometry(.7,.13,24,80),met,0,-.42,0,1,1,1,Math.PI/2);
add(body,new T.TorusGeometry(.78,.1,24,80),dark,0,-.58,0,1,1,1,Math.PI/2);
add(body,new T.SphereGeometry(1,64,48),suit,0,-1.75,-.05,1.5,1.22,.86);
for(const d of[-1,1]){add(body,new T.SphereGeometry(.62,48,32),suit,d*1.28,-1.28,-.02,1,.95,1);add(body,new T.CapsuleGeometry(.5,1.8,16,32),suit,d*1.55,-2.25,.02,1,1,1,0,0,d*.12);
 add(body,new T.TorusGeometry(.56,.045,16,64),white,d*1.42,-1.72,0,1,1,1,Math.PI/2,d*-.14);
 add(body,new RoundedBoxGeometry(.2,1.9,.1,6,.04),dark,d*.68,-1.62,.76,1,1,1,-.12,d*.2,0)}
add(body,new RoundedBoxGeometry(.98,.62,.24,8,.07),white,0,-1.62,.86);
add(body,new RoundedBoxGeometry(.5,.3,.06,6,.03),dark,-.16,-1.56,.99);
[[.26,-1.48],[.26,-1.66]].forEach(([x,y],i)=>add(body,new T.CylinderGeometry(.065,.065,.08,32),i?lime:suit,x,y,.99,1,1,1,Math.PI/2));
window.shot=u=>{const a=u*Math.PI*2;head.rotation.set(.04*Math.sin(a*2)-.02,-.62*Math.sin(a),.07*Math.sin(a+.6));head.position.y=.62+.012*Math.sin(a*2);body.rotation.y=-.16*Math.sin(a-.4);body.position.y=.015*Math.sin(a*2);r.render(s,c);return r.domElement.toDataURL('image/png')};
window.ok=1;
