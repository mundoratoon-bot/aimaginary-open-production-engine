export const COMMON=`
precision highp float; precision highp sampler2D;
uniform vec3 uCam,uSun; uniform float uTime,uDrain,uClipY; uniform sampler2D uSky,uSh0,uSh1,uMask; uniform mat4 uShM0,uShM1; uniform vec4 uExt,uWv,uCd;
const float PI=3.14159265;
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec3 sky(vec3 d){d=normalize(d);float e=clamp(d.y,0.002,1.);return texture(uSky,vec2(atan(d.z,d.x)/(2.*PI)+.5,sqrt(e))).rgb;}
const vec3 SUNC=vec3(1.,.66,.36)*6.4;
float sh1(sampler2D t,vec3 p,float bias,float r){float s=0.;float ts=1./4096.;float a=h21(gl_FragCoord.xy)*6.28;
 for(int i=0;i<10;i++){float q=sqrt((float(i)+.5)/10.)*r;float an=a+float(i)*2.4;s+=step(p.z-bias,texture(t,p.xy+vec2(cos(an),sin(an))*q*ts).r);}return s/10.;}
float shadow(vec3 w,vec3 n){vec3 a=(uShM0*vec4(w+n*.25,1.)).xyz;
 if(all(greaterThan(a.xy,vec2(.01)))&&all(lessThan(a.xy,vec2(.99))))return sh1(uSh0,a,.0003,1.8);
 vec3 b=(uShM1*vec4(w+n*1.6,1.)).xyz; if(all(greaterThan(b.xy,vec2(.01)))&&all(lessThan(b.xy,vec2(.99))))return sh1(uSh1,b,.0005,1.3);return 1.;}
vec3 fog(vec3 c,vec3 w){vec3 v=w-uCam;float d=length(v);vec3 r=v/d;float hh=exp(-max(min(w.y,uCam.y),0.)/420.);
 float f=1.-exp(-d*.000062*(.30+.65*hh));vec3 fc=mix(vec3(.52,.55,.66),vec3(1.65,.92,.46),pow(max(dot(r,uSun),0.),4.)*.85)*1.02;
 return mix(c*exp(-d*vec3(.00001,.00002,.00004)),fc,f);}
vec3 amb(vec3 n){return mix(vec3(.36,.27,.20),vec3(.46,.56,.80),n.y*.5+.5)*.80;}
vec3 lit(vec3 al,vec3 n,float s){return al*(SUNC*max(dot(n,uSun),0.)*s+amb(n))*.42;}
// "sin color": the story's reveal. Everything but the bus loses its colour.
vec3 drain(vec3 c,vec3 w){if(uDrain<.001)return c;float d=length(w.xz-uWv.xy);float R=uWv.z;float w0=80.+R*.05;float i=1.-smoothstep(R-w0,R,d);float k=uWv.w>.5?1.-i:i;float l=dot(c,vec3(.25,.65,.10));
 vec3 q=mix(c,vec3(l)*vec3(.88,.94,1.)*.50,k*uDrain);float e=(d-R)/(w0*.55);return q+exp(-e*e)*(uWv.w>.5?vec3(1.5,.75,.14):vec3(.9,.95,1.1))*.55*step(R,40000.)*(.35+l);}
vec3 code(vec3 c,vec3 w,float ln,vec3 tint){if(uCd.z<.5)return c;float d=length(w.xz-uCam.xz);float a=1.-smoothstep(uCd.x-120.,uCd.x,d),b=1.-smoothstep(uCd.y-90.,uCd.y,d);float k=a*(1.-b);
 vec3 q=mix(c,vec3(.003,.012,.028)+tint*ln*1.5,k);float e1=(d-uCd.x)/(60.+uCd.x*.03),e2=(d-uCd.y)/(50.+uCd.y*.03);return q+(exp(-e1*e1)*step(uCd.x,20000.)*vec3(.12,.8,1.2)+exp(-e2*e2)*step(uCd.y,20000.)*vec3(1.2,.55,.12))*(.25+ln)*.9;}
const vec3 CY=vec3(.10,.78,1.05),AM=vec3(1.1,.55,.12);
`;
export const GROW=`uniform vec4 uCd; uniform vec3 uCam; float gr(vec2 p){if(uCd.z<.5)return 1.;float x=uCd.y-length(p-uCam.xz);if(x<-300.)return 1.;if(x<0.)return max(-x/300.,.02);float t=min(x/(500.+uCd.y*.12),1.)-1.;return max(1.+2.2*t*t*t+1.2*t*t,.02);}
`;
export const VS=(extra='',body='')=>`
${GROW} uniform float uClipY; out vec3 vW; ${extra}
void main(){ vec4 w=modelMatrix*vec4(position,1.); ${body}
 #ifdef USE_INSTANCING
  w=modelMatrix*instanceMatrix*vec4(position,1.);
 #endif
 vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const BUILD=`
in vec3 vW; in vec4 vA; out vec4 o;
vec3 pal(float s){ if(s<.14)return vec3(.80,.60,.32); if(s<.27)return vec3(.42,.66,.64); if(s<.38)return vec3(.80,.50,.44); if(s<.50)return vec3(.78,.73,.60); if(s<.60)return vec3(.50,.60,.74); if(s<.70)return vec3(.72,.70,.66); if(s<.80)return vec3(.82,.68,.42); if(s<.90)return vec3(.56,.68,.50); return vec3(.70,.38,.28);} vec3 palX(float s){ if(s<.30)return vec3(.80,.77,.71); if(s<.45)return vec3(.78,.68,.50); if(s<.58)return vec3(.70,.70,.69); if(s<.68)return vec3(.74,.50,.38); if(s<.78)return vec3(.56,.68,.68); if(s<.88)return vec3(.80,.72,.58); return vec3(.66,.42,.36);}
void main(){ if(vW.y<uClipY)discard;
 vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); vec3 V=normalize(uCam-vW); if(dot(n,V)<0.)n=-n; if(vA.x<-.5)n=vec3(0,1,0);
 float s=vA.z,H=vA.w,u=vA.x,v=vA.y; float s2=h11(s*91.7),s3=h11(s*37.1+2.); vec3 col; 
 float px=length(fwidth(vW.xyz));
 if(n.y>.7){ // roof
  vec3 a=H>22.?vec3(.52,.50,.47):(s2<.30?vec3(.40,.17,.11):s2<.62?vec3(.60,.60,.59):s2<.84?vec3(.38,.41,.43):vec3(.36,.23,.17));
  a*=.72+.5*fbm(vW.xz*.18+s*40.); if(H<22.&&s2<.62)a*=.92+.10*sin(vW.x*5.)*smoothstep(.5,.05,px);
  col=lit(a,vec3(0,1,0),shadow(vW,n));
 }else{
  n=normalize(vec3(n.x,0.,n.z)); vec3 T=vec3(n.z,0.,-n.x); float fh=H>25.?3.35:3.1; fh=H/max(1.,floor(H/fh+.35)); bool tower=H>32.;
  float sd=shadow(vW,n); vec3 base=tower?mix(vec3(.84,.82,.78),pal(s2),.25*step(.6,s3)):pal(s2)*(.85+.25*s3);
  float bay=tower?(3.2+2.*s3):3.0+s3; float style=.40+.60*h11(s*13.3); // <.38 curtain wall
  vec2 cell=vec2(u/bay,v/fh); vec2 id=floor(cell),f=fract(cell);
  float lod=smoothstep(fh*.75,fh*.12,px); vec3 glassT=style<.13?vec3(.10,.22,.26):style<.25?vec3(.08,.16,.27):vec3(.18,.15,.12);
  vec3 r0=reflect(-V,n);
  vec3 jit=vec3(h21(id+s*7.)-.5,h21(id.yx+s*9.)-.5,h21(id+3.)-.5)*.035; vec3 r=normalize(r0+jit); r.y=abs(r.y);
  float fr=.16+.84*pow(1.-max(dot(n,V),0.),4.);
  float city=smoothstep(.16,.02,r.y)*.6; vec3 env=mix(sky(r),vec3(.42,.44,.46),city);
  float roomlit=step(.93,h21(id+s*31.)); vec3 inner=mix(glassT*.35,vec3(.32,.28,.22),h21(id*1.7+s)*.35)+roomlit*vec3(.25,.18,.09);
  vec3 glass=inner*(.5+.8*sd)+env*(glassT*1.3+.14)*fr*2.1+SUNC*pow(max(dot(r,uSun),0.),900.)*8.*sd;
  if(tower&&style<.38){ // curtain wall
    float mul=max(smoothstep(.035,.02,abs(f.x-.5)-.47+.0),0.); float fx=smoothstep(.04+px/bay,.0,min(f.x,1.-f.x)); float fy=smoothstep(.16+px/fh,.10,f.y);
    vec3 fr1=lit(vec3(.55,.56,.57),n,sd); col=mix(glass,fr1,max(fx*.6,fy*.55)*lod); col=mix(mix(glass,fr1,.2),col,lod);
  }else if(tower){ // slab + recessed balcony, true parallax
    float dep=1.5; vec3 d=-V; float dn=max(dot(d,-n),.06); float t=dep/dn; vec2 hit=vec2(u,v)+vec2(dot(d,T),d.y)*t; float slab=.42/fh; float pier=.10+.12*s3;
    bool solid=f.y<slab||f.x<pier; bool blind=h11(id.x*3.1+s*17.)<.22; 
    vec3 wall=lit(base*(.94+.08*h21(id)),n,sd);
    vec3 rec; vec2 hc=floor(hit/vec2(bay,fh)),hf=fract(hit/vec2(bay,fh));
    if(hc.y>id.y) rec=base*amb(vec3(0,-1,0))*.30; else if(hc.y<id.y||hf.y<slab) rec=base*(amb(vec3(0,1,0))*.24+SUNC*.10*sd*step(0.,dot(n,uSun)));
    else if(hc.x!=id.x) rec=base*amb(n)*.26; else { float sunIn=step(hf.y,.62)*sd; rec=glass*(.55+.45*sunIn); if(hf.x<.18+pier||abs(hf.x-.6)<.012) rec=base*(amb(n)*.24+SUNC*.18*sunIn*max(dot(n,uSun),0.)); }
    float rail=step(f.y,slab+.30)*step(slab,f.y); if(s2>.5) rec=mix(rec,glass*1.15+.03,rail*.55); else rec=mix(rec,wall,rail*step(.55,fract(u*7.))*smoothstep(.12,.03,px));
    vec3 bw=(f.y>.35&&f.y<.82&&f.x>.3&&f.x<.8)?glass:wall;
    vec3 det=blind?bw:(solid?wall:rec); vec3 avg=mix(wall,glass*.6,.48); col=mix(avg,det,lod);
  }else{ // low-rise
    bool cas=vW.x>-1700.&&vW.x<700.&&vW.z>-700.&&vW.z<800.; vec3 al=base*(.80+.18*fbm(vec2(u,v)*.6+s*20.)); al*=1.-.25*smoothstep(1.4,0.,v)-.12*fbm(vec2(u*2.,v*.25)+s*9.); 
    float vac_=0.; vec3 wall=lit(al,n,sd); bool win=f.x>.28&&f.x<.72&&f.y>(mod(id.y,99.)<.5?.06:.28)&&f.y<.80&&H-v>.35; if(cas)win=f.x>.33&&f.x<.67&&f.y>.05&&f.y<.74+.09*sqrt(max(0.,1.-pow((f.x-.5)/.17,2.))); bool frm=!cas?(f.x>.23&&f.x<.77&&f.y>.22&&f.y<.86):(f.x>.28&&f.x<.72&&f.y<.76+.13*sqrt(max(0.,1.-pow((f.x-.5)/.22,2.)))); bool fort=vW.x>60.&&vW.x<330.&&vW.z<-590.;if(fort){win=false;frm=false;vec2 bk=vec2(u/1.1+.5*step(.5,fract(v/1.2)),v/.6);al=vec3(.56,.47,.34)*(.55+.6*fbm(vec2(u,v)*.35+3.))*(.88+.2*h21(floor(bk)));} if(cas)vac_=1.;
    float vac=max(vac_,step(.25,h21(id+s*5.))); vec3 w1=mix(al*.4,glass*.8,step(.4,s3)); if(s3<.4)w1=lit(mix(vec3(.10,.22,.17),vec3(.25,.14,.08),s2)*(.8+.3*step(.5,fract(v*9.))),n,sd);
    {float pe=fbm(vec2(u*.55,v*.42)+s*31.);wall=mix(wall,lit(vec3(.50,.45,.38)*(.7+.5*fbm(vec2(u,v)*3.)),n,sd),cas?smoothstep(.56,.62,pe)*.85:0.);wall*=cas?1.-.35*smoothstep(.45,.7,fbm(vec2(u*1.6,v*.18)+s*3.)):1.;} vec3 det=win&&vac>.5?w1:(frm&&vac>.5&&s3<.55?lit(vec3(.86,.84,.8),n,sd):wall); if(cas&&id.y>.5&&s2>.35){ float hb=v-id.y*fh; if(hb<.22)det=lit(al*.75,n,sd); else if(hb<1.1&&(abs(hb-1.05)<.05||fract(u*5.)<.22))det=lit(vec3(.10,.09,.08),n,sd); if(hb>fh-.75&&id.y<floor(H/fh)-.5)det*=.45; } if(fort)det=lit(al,n,sd);else if(cas&&id.y<.5&&H>6.){float hb=v; bool ar=f.x>.10&&f.x<.90&&hb<fh*.66+.9*sqrt(max(0.,1.-pow((f.x-.5)/.40,2.))); det=ar?al*(amb(vec3(0.,-.4,0.))*.10+.012)+step(.8,h21(id+s))*vec3(.05,.03,.012):lit(al*1.05,n,sd);} if(v>H-.5)det=lit(al*1.12,n,sd); col=mix(mix(wall,w1,.18),det,lod);
  }
  col*=mix(.62,1.,smoothstep(0.,min(H*.5,16.),v));
 }
 float cl=.10; if(n.y<.7){vec2 cc=abs(fract(vec2(vA.x/3.4,vA.y/3.35))-.5);float lp=length(fwidth(vW));float g1=max(smoothstep(.5-.03-lp*.25,.5,cc.x),smoothstep(.5-.03-lp*.25,.5,cc.y))*smoothstep(2.6,.3,lp);cl=.10+g1*.55+smoothstep(1.1+lp,.2,vA.w-vA.y)*.9;}else cl=.16;
 o=vec4(drain(code(fog(col,vW),vW,cl,CY),vW),1.); }`;
export const GROUND=`
in vec3 vW; out vec4 o; uniform sampler2D uRefl; uniform vec2 uRes; uniform float uMirror;
void main(){ if(uMirror>.5)discard;
 vec2 uv=vec2((vW.x-uExt.x)/(uExt.y-uExt.x),1.-(uExt.w+vW.z)/(uExt.w-uExt.z)); vec4 m=texture(uMask,uv);
 vec3 V=normalize(uCam-vW); float d=length(uCam-vW); float wn=(fbm(vW.xz*.07)-.5)*.35; float wat=smoothstep(.46,.54,m.r+wn*step(.05,m.r)*step(m.r,.95)); vec3 col;
 vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));if(n.y<0.)n=-n; float sd=shadow(vW,vec3(0,1,0));
 if(wat>.5){ vec2 p=vW.xz; float t=uTime; float fd=1./(1.+d*.0022); vec2 g=vec2(0.); float a=1.,fq=.035;
   for(int i=0;i<6;i++){ float an=float(i)*1.9+.6; vec2 dr=vec2(cos(an),sin(an)); float e=.35; vec2 q=p*fq+dr*t*(.22+.09*float(i)); float c=vn(q); g+=a*vec2(vn(q+vec2(e,0.))-c,vn(q+vec2(0.,e))-c)/e; fq*=2.1;a*=.72*mix(.75,1.,fd);} 
   vec3 N=normalize(vec3(-g.x*.065,1.,-g.y*.065)*vec3(mix(.55,1.,fd),1.,mix(.55,1.,fd))); vec3 r=reflect(-V,N); r.y=abs(r.y);
   float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.); fr=min(fr,.40); vec2 suv=gl_FragCoord.xy/uRes; vec4 rf=texture(uRefl,vec2(suv.x,suv.y)+N.xz*vec2(.16,.24)*min(1.,60./d+.12)); vec3 R=mix(sky(r),rf.rgb,rf.a);
   float sh=smoothstep(1.,.72,m.r); float murk=fbm(p*.0016+3.); vec3 body=mix(vec3(.006,.030,.048),vec3(.018,.055,.058),murk*.7)+sh*vec3(.035,.045,.025);
   col=body*(.7+.9*sd)+R*fr; float sp=pow(max(dot(r,uSun),0.),220.); col+=SUNC*sp*1.6*sd; col+=smoothstep(.72,.86,fbm(p*.35+g*2.))*sh*.12;
   col+=smoothstep(.40,.46,m.r)*smoothstep(.62,.5,m.r+wn)*.12;
 }else{ float nz=fbm(vW.xz*.05),nf=fbm(vW.xz*.9); vec3 gr=mix(vec3(.075,.135,.035),vec3(.17,.22,.07),nz)*(.6+.7*nf); vec3 ur=mix(vec3(.30,.285,.26),vec3(.21,.21,.21),nz)*(.75+.45*nf);
   float veg=smoothstep(.35,.65,m.g+ (nz-.55)*1.1); vec3 al=mix(ur,gr,veg); if(m.r>.12)al=mix(al,vec3(.33,.31,.28)*(.6+.8*nf),smoothstep(.12,.3,m.r)); col=lit(al,normalize(mix(n,vec3(0,1,0),.3)),sd); }
 vec2 gq=abs(fract(vW.xz/50.)-.5),gw=fwidth(vW.xz/50.);float gl=max(smoothstep(.5-gw.x*1.6,.5,gq.x),smoothstep(.5-gw.y*1.6,.5,gq.y))*smoothstep(.45,.05,max(gw.x,gw.y));
 o=vec4(drain(code(fog(col,vW),vW,.02+gl*(wat>.5?.28:.18),CY),vW),1.); }`;
export const ROAD=`
in vec3 vW; in vec4 vA; out vec4 o;
void main(){ if(vW.y<uClipY)discard; float x=vA.x*.5*vA.z; float w=vA.z; float y=vA.y; float px=max(length(fwidth(vW)),.001); float lod=smoothstep(1.2,.12,px);
 float nf=fbm(vW.xz*1.4),nz=fbm(vW.xz*.06); vec3 a=vec3(.125,.125,.13)*(.75+.35*nf+.3*nz); if(w<5.)a=vec3(.26,.25,.24)*(.7+.5*nf);
 if(w>=8.){ float lanes=floor(w/3.4+.4); float lw=w/lanes; float q=(vA.x*.5+.5)*lanes; float e=abs(q-floor(q+.5))*lw; bool in_=q>.5&&q<lanes-.5; float ln=smoothstep(.09+px*.5,.05,e)*step(fract(y/9.),.42)*(in_?1.:0.); ln=max(ln,smoothstep(.08+px*.5,.05,abs(abs(x)-(w*.5-.45)))); a=mix(a,vec3(.72,.71,.66),ln*lod*.85*(.6+.5*nf)); a*=1.-.16*lod*smoothstep(.5,.1,abs(abs(fract(q)-.5)-.24)); }
 vec3 n=vec3(0,1,0); float sd=shadow(vW,n); vec3 c=lit(a,n,sd); vec3 V=normalize(uCam-vW); c+=sky(reflect(-V,n))*pow(1.-max(V.y,0.),6.)*.10; o=vec4(drain(code(fog(c,vW),vW,.55,AM),vW),1.); }`;
// generic: vertex colour, optional texture, spec
export const SOLID=`
in vec3 vW; in vec3 vC; in vec2 vUv2; in vec3 vN; out vec4 o; uniform float uSpec,uKeep,uFoliage,uTexOn,uTwist; uniform sampler2D uTex;
void main(){ if(vW.y<uClipY)discard; vec3 n=normalize(vN); vec3 V=normalize(uCam-vW); if(dot(n,V)<0.)n=-n; vec3 a=vC; float sp=uSpec; float gl=0.;
 if(uFoliage>.5&&vC.g>vC.r*1.4){ if(vUv2.y>.12&&fract(vUv2.x*7.+vUv2.y*1.5)<.34)discard; vec3 q=vW*3.1; float e=.25; vec3 g=vec3(fbm(q.yz+e)-fbm(q.yz),fbm(q.xz+e)-fbm(q.xz),fbm(q.xy+e)-fbm(q.xy)); if(vUv2.x+vUv2.y<.001){ float k=smoothstep(900.,200.,length(uCam-vW)); if(dot(n,V)<(.18+.5*(vn(q.xy*1.7)+vn(q.yz*1.7)-.8))*k)discard; n=normalize(n+g*2.6*k);} }
 if(vUv2.x>50.&&uSpec>.2){vec2 pq=vUv2-100.;float px=length(fwidth(vW));vec2 pc=vec2(pq.x/1.35,pq.y/.98);vec2 pf=abs(fract(pc)-.5);float ln=max(smoothstep(.5-.012-px*.6,.5,pf.x),smoothstep(.5-.016-px*.6,.5,pf.y))*smoothstep(.14,.02,px);vec2 rq=abs(fract(vec2(pq.x*7.,pq.y*7.))-.5);float rv=smoothstep(.16,.05,length(rq))*step(.42,max(pf.x,pf.y))*smoothstep(.03,.008,px);a*=.86+.28*h21(floor(pc));a*=.86+.28*fbm(vec2(pq.x*.5,pq.y*2.2));a=mix(a,a*.35,ln*.8);a=mix(a,a*1.5,rv*.6);sp*=.55+.9*fbm(pq*2.);}
 if(uTexOn>.5){vec4 t=texture(uTex,vUv2);a*=t.rgb*t.rgb;}
 if(uTwist>.5){ float px=length(fwidth(vW)); vec2 c=vUv2; float f=fract(c.y),g=fract(c.x); float lod=smoothstep(2.4,.4,px); float fr=max(step(f,.13),smoothstep(.05,.02,min(g,1.-g))*.7); gl=1.-fr*lod-.25*(1.-lod); a=mix(vec3(.55,.60,.60),a,gl);}
 if(uFoliage>.5){a*=.45+.95*fbm(vW.xz*1.1+vW.y*.9);}
 if(uFoliage<.5&&uKeep<.5&&uTexOn<.5){vec2 gp=abs(n.y)>.6?vW.xz:vec2(vW.x+vW.z,vW.y);float f1=fbm(gp*1.7),f2=fbm(gp*vec2(3.,.5)+4.);a*=.72+.5*f1;a=mix(a,a*.45+vec3(.10,.095,.085),smoothstep(.55,.68,f2)*.6);}
 float sd=shadow(vW,n); vec3 c=lit(a,n,sd); if(uFoliage>.5)c+=a*SUNC*.10*sd*max(dot(-n,uSun)+.3,0.);
 vec3 r=reflect(-V,n);r.y=abs(r.y); float fr=.05+.95*pow(1.-max(dot(n,V),0.),5.); bool chr=uKeep>.5&&abs(vC.b-.95)<.004&&abs(vC.r-.92)<.004; if(chr){vec3 e=sky(r);float hz=smoothstep(-.02,.10,reflect(-V,n).y);c=mix(vec3(.05,.05,.055),e*.95,hz)*.9+c*.12+SUNC*pow(max(dot(reflect(-V,n),uSun),0.),220.)*5.*sd;sp=0.;}
 if(uTwist>.5){ c=mix(c,a*.25+mix(sky(r),vec3(.42,.46,.48),smoothstep(.12,0.,r.y)*.5)*(a*1.5+.12)*(.45+fr)*1.35,gl*.9); c+=SUNC*pow(max(dot(r,uSun),0.),300.)*5.*sd*gl; }
 else c+=(sky(r)*fr*1.1+SUNC*pow(max(dot(r,uSun),0.),90.)*sd*.7)*sp;
 vec3 q=fog(c,vW); if(uKeep<.5){float tl=uTwist>.5?.10+.8*(1.-gl):.08+.5*pow(1.-max(dot(n,V),0.),2.);q=drain(code(q,vW,tl,CY),vW);}else q=mix(q,c*.80,uDrain); o=vec4(q,1.); }`;
export const DOME=`in vec3 vW; out vec4 o; void main(){ vec3 d=normalize(vW-uCam); vec3 c=sky(d); c+=SUNC*(smoothstep(.99985,.99995,dot(d,uSun))*20.+pow(max(dot(d,uSun),0.),400.)*.8); vec3 w=uCam+d*mix(9000.,900.,clamp(d.y*1.6,0.,1.));vec2 sg=vec2(atan(d.z,d.x)*12./PI*3.,asin(clamp(d.y,-1.,1.))*24./PI*1.5);vec2 sa=abs(fract(sg)-.5),sw=fwidth(sg);float sl=max(smoothstep(.5-sw.x*1.3,.5,sa.x)*step(sw.x,.3),smoothstep(.5-sw.y*1.3,.5,sa.y));o=vec4(drain(code(c,w,.01+sl*.10,CY),w),0.); }`;
export const BAKE=`precision highp float; in vec2 vUv2; out vec4 o; uniform vec3 uSun;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fb(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.13+vec3(1.7,9.2,3.1);a*=.5;}return s;}
float den(vec3 p){float hh=(p.y-1100.)/1900.;if(hh<0.||hh>1.)return 0.;float cov=n3(vec3(p.xz*.00012,4.))*.6+n3(vec3(p.xz*.00031,8.))*.4;float b=fb(p*.00085);float sh=smoothstep(0.,.08,hh)*smoothstep(1.,.25,hh);return clamp((b*.75+cov*.62-.70)*sh*5.-(1.-sh)*.35,0.,1.);}
void main(){float az=(vUv2.x-.5)*6.2831853,e=vUv2.y*vUv2.y;vec3 d=vec3(cos(az)*sqrt(1.-e*e),e,sin(az)*sqrt(1.-e*e));
 float mu=max(dot(d,uSun),0.); vec3 c=mix(vec3(.62,.66,.78),vec3(.12,.24,.52),pow(e,.45))*1.0; float sd2=dot(normalize(d.xz),normalize(uSun.xz))*.5+.5; c=mix(c,mix(vec3(.72,.55,.58),vec3(1.7,.88,.36),pow(sd2,3.)),exp(-e*(7.-3.*sd2))*.85); c+=vec3(1.,.55,.22)*(pow(mu,6.)*.45+pow(mu,48.)*.9);
 float T=1.;vec3 S=vec3(0.); float t0=1100./max(e,.02),t1=3000./max(e,.02); if(t0<46000.){t1=min(t1,t0+16000.);float dt=(t1-t0)/72.;float t=t0+dt*h(vec3(gl_FragCoord.xy,1.));
  for(int i=0;i<72;i++){vec3 p=d*t;float q=den(p);if(q>.01){float l=0.;for(int j=1;j<6;j++)l+=den(p+uSun*float(j)*130.);float ls=exp(-l*.85);float hh=(p.y-1100.)/1900.;vec3 cc=vec3(1.,.66,.38)*2.5*ls*(1.-.6*exp(-q*6.))+mix(vec3(.50,.46,.56),vec3(.66,.70,.88),hh)*.62+vec3(1.,.8,.55)*pow(mu,10.)*ls*1.2;float a=1.-exp(-q*dt*.011);S+=T*a*cc;T*=1.-a;if(T<.02)break;}t+=dt;}
  float f=exp(-t0*.000045);S=mix((1.-T)*mix(vec3(.74,.62,.66),vec3(1.5,.90,.50),pow(sd2,3.)),S,f);} o=vec4(c*T+S,1.);}`;
