// Builds the drivable city from data/city.json: land, sea, roads, buildings, plants, collision grid and road graph.
import * as THREE from 'three';
import * as L from './landmarks.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const rng = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(20261);
const pick = a => a[Math.floor(rng() * a.length)];

// ---------------------------------------------------------------- stolen colour
// Every material goes through paint(): the world is grey except inside the circles in uC (x, z, radius).
export const MAXC = 20;
export const U = {
  uC: { value: Array.from({ length: MAXC }, () => new THREE.Vector4(0, 0, -99, 0)) }, uN: { value: 0 },
  uTime: { value: 0 }, uAll: { value: 0 }, uSun: { value: V3(.62, .55, .56).normalize() },
};
const FIELD = `
uniform vec4 uC[${MAXC}]; uniform int uN; uniform float uTime; uniform float uAll; uniform vec3 uSun; varying vec3 vWP;
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 steal(vec3 c,float keep){
  float k=keep,edge=0.;
  if(keep<.5)for(int i=0;i<${MAXC};i++){ if(i>=uN)break; float d=distance(vWP.xz,uC[i].xy)+(ns(vWP.xz*.06)-.5)*22.;
    k=max(k,1.-smoothstep(uC[i].z-10.,uC[i].z+4.,d)); edge=max(edge,uC[i].w*exp(-pow((d-uC[i].z)/9.,2.))); }
  float l=dot(c,vec3(.3,.59,.11)); vec3 grey=vec3(l)*vec3(.86,.91,.98)*.92;
  vec3 vivid=max(vec3(0.),mix(vec3(l),c,1.32));
  return mix(grey,vivid,k)+edge*vec3(1.,.42,.05)*(.10+l*1.1);
}`;
export function paint(mat, { keep = 0, frag = '', head = '', vert = '', vhead = '', inst = false } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, { uKeep: mat.userData.keep || (mat.userData.keep = { value: keep }) });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; uniform float uTime; ${vhead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWP=(modelMatrix*q).xyz;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uKeep; ${FIELD} ${head}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${frag}`)
      .replace('#include <opaque_fragment>', `outgoingLight=steal(outgoingLight,uKeep);\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => frag + vert + head + vhead;
  return mat;
}
const lam = (o, p) => paint(new THREE.MeshLambertMaterial(o), p);

// ---------------------------------------------------------------- geometry helpers
class Buf { // growing indexed mesh
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.a = []; this.i = []; }
  v(x, y, z, nx, ny, nz, c, u = 0, w = 0, a = 0, b = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.u.push(u, w); this.a.push(a, b); return this.p.length / 3 - 1; }
  geo() {
    const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('uv', this.u, 2); f('aA', this.a, 2); g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
const pts = r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i] / 10, r[i + 1] / 10)); return o; };
function flatPoly(B, rings, y, col) {
  const R = rings.map(pts), all = R.flat(), T = THREE.ShapeUtils.triangulateShape(R[0], R.slice(1)), o = B.p.length / 3;
  for (const p of all) B.v(p.x, y, p.y, 0, 1, 0, col, p.x, p.y);
  for (const [a, b, c] of T) { const A = all[a], Bb = all[b], C = all[c]; const s = (Bb.x - A.x) * (C.y - A.y) - (Bb.y - A.y) * (C.x - A.x); s > 0 ? B.i.push(o + a, o + c, o + b) : B.i.push(o + a, o + b, o + c); }
}

// ---------------------------------------------------------------- the city
export async function buildCity(scene, data, step) {
  const [X0, X1, Z0, Z1] = data.area, city = { X0, X1, Z0, Z1 };
  // the bandstand of the main square is drawn on the map as a building: keep the view of the cathedral open
  data.buildings = data.buildings.filter(([, , r]) => { let x = 0, z = 0; const n = r.length / 2; for (let i = 0; i < r.length; i += 2) { x += r[i] / 10 / n; z += r[i + 1] / 10 / n; } return Math.hypot(x + 521, z - 1497) > 24; });
  const mesh = (g, m, o = {}) => { const k = new THREE.Mesh(g, m); k.receiveShadow = true; Object.assign(k, o); scene.add(k); return k; };

  // collision grid: 0 ground, 1 building, 2 water, 3 road
  await step('Levantando el mapa');
  const CS = 2, GW = Math.ceil((X1 - X0) / CS), GH = Math.ceil((Z1 - Z0) / CS);
  const cv = document.createElement('canvas'); cv.width = GW; cv.height = GH;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.setTransform(1 / CS, 0, 0, 1 / CS, -X0 / CS, -Z0 / CS);
  g.fillStyle = 'rgb(0,0,255)'; g.fillRect(X0, Z0, X1 - X0, Z1 - Z0);
  const trace = rs => { g.beginPath(); for (const r of rs) { for (let i = 0; i < r.length; i += 2) g[i ? 'lineTo' : 'moveTo'](r[i] / 10, r[i + 1] / 10); g.closePath(); } };
  g.fillStyle = 'rgb(0,0,0)'; for (const l of data.land) { trace(l); g.fill('evenodd'); }
  g.fillStyle = 'rgb(255,0,0)'; for (const [, mh, r] of data.buildings) if (mh < 4) { trace([r]); g.fill(); }
  g.strokeStyle = 'rgb(0,255,0)'; g.lineJoin = g.lineCap = 'round';
  for (const [, w, , r] of data.roads) { g.lineWidth = Math.max(w - .2, 5.6); g.beginPath(); for (let i = 0; i < r.length; i += 2) g[i ? 'lineTo' : 'moveTo'](r[i] / 10, r[i + 1] / 10); g.stroke(); }
  const im = g.getImageData(0, 0, GW, GH).data, occ = new Uint8Array(GW * GH);
  for (let i = 0; i < occ.length; i++) { const r = im[i * 4], g = im[i * 4 + 1], b = im[i * 4 + 2]; occ[i] = g > 120 ? 3 : r > 127 ? 1 : b > 127 ? 2 : 0; } /* one channel per kind, so soft edges never read as another kind */
  const LM = [[-557, 1480, 17, 30], [1276, -1865, 19, 19], [2534, -1046, 40, 26]]; // hand-built landmarks also block
  for (const [x, z, a, b] of LM) for (let i = -a; i <= a; i += CS) for (let j = -b; j <= b; j += CS) { const k = ((z + j - Z0) / CS | 0) * GW + ((x + i - X0) / CS | 0); if (occ[k] !== 3) occ[k] = 1; }
  city.at = (x, z) => { const i = (x - X0) / CS | 0, j = (z - Z0) / CS | 0; return i < 1 || j < 1 || i >= GW - 1 || j >= GH - 1 ? 1 : occ[j * GW + i]; };
  city.findGround = (x, z, ok = v => v === 0 || v === 3) => { for (let r = 0; r < 160; r += 2) for (let a = 0; a < 6.28; a += .5) { const p = [x + Math.cos(a) * r, z + Math.sin(a) * r]; if (ok(city.at(...p)) && ok(city.at(p[0] + 2, p[1])) && ok(city.at(p[0] - 2, p[1])) && ok(city.at(p[0], p[1] + 2)) && ok(city.at(p[0], p[1] - 2))) return p; } return [x, z]; };

  // ground
  const ground = new Buf(), GC = [.40, .385, .355], GR = [.13, .235, .07];
  for (const l of data.land) flatPoly(ground, l, 0, GC);
  mesh(ground.geo(), lam({ vertexColors: true }, { frag: `diffuseColor.rgb*=.86+.22*ns(vWP.xz*.35)+.1*ns(vWP.xz*3.);{vec2 t=abs(fract(vWP.xz/1.6)-.5);diffuseColor.rgb*=1.-.13*step(.475,max(t.x,t.y))*(1.-smoothstep(25.,70.,distance(cameraPosition,vWP)));}` }));
  const park = new Buf(); for (const l of data.green) flatPoly(park, l, .035, GR);
  mesh(park.geo(), lam({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }, { frag: `diffuseColor.rgb*=.7+.45*ns(vWP.xz*.12)+.3*ns(vWP.xz*2.7);` }));
  // sea wall
  const wall = new Buf();
  for (const l of data.land) for (const r of l) { const P = pts(r); for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], d = a.distanceTo(b) || 1, nx = (b.y - a.y) / d, nz = -(b.x - a.x) / d, c = [.3, .28, .25]; const o = wall.v(a.x, .02, a.y, nx, 0, nz, c); wall.v(b.x, .02, b.y, nx, 0, nz, c); wall.v(b.x, -4, b.y, nx, 0, nz, c); wall.v(a.x, -4, a.y, nx, 0, nz, c); wall.i.push(o, o + 1, o + 2, o, o + 2, o + 3); } }
  mesh(wall.geo(), lam({ vertexColors: true, side: THREE.DoubleSide }));
  // land behind the play area
  const back = new Buf(); for (const [a, b, c, d] of [[X0 - 6000, Z0 - 7000, X1 + 5000, Z0], [X0 - 6000, Z0, X0, 900]]) { const o = back.v(a, -.1, b, 0, 1, 0, GR); back.v(c, -.1, b, 0, 1, 0, GR); back.v(c, -.1, d, 0, 1, 0, GR); back.v(a, -.1, d, 0, 1, 0, GR); back.i.push(o, o + 2, o + 1, o, o + 3, o + 2); }
  mesh(back.geo(), lam({ vertexColors: true }, { frag: `diffuseColor.rgb*=.6+.7*ns(vWP.xz*.01);` }));
  // Cerro Ancon and the hills to the north, as backdrop
  const hill = (x, z, r, h, k) => { const h0 = new THREE.PlaneGeometry(r * 2, r * 2, 36, 36).rotateX(-Math.PI / 2), p = h0.attributes.position; for (let i = 0; i < p.count; i++) { const d = Math.hypot(p.getX(i), p.getZ(i)) / r, n = Math.sin(p.getX(i) * .021 + k) * Math.cos(p.getZ(i) * .017 + k * 2); p.setY(i, Math.max(-3, h * (Math.exp(-d * d * 4.2) * (1 + .22 * n) - .03))); } h0.computeVertexNormals(); const m = mesh(h0, hillM); m.position.set(x, 0, z); };
  const hillM = lam({ color: new THREE.Color(.085, .17, .05) }, { frag: `diffuseColor.rgb*=.55+.8*ns(vWP.xz*.06)+.35*ns(vWP.xz*.21);` });
  hill(-2300, 1000, 640, 199, 1); for (let i = 0; i < 9; i++) hill(-2600 + i * 900, -5200 - (i * 733) % 1100, 1300, 190 + (i * 97) % 150, i);

  // sea
  city.sea = mesh(new THREE.PlaneGeometry(26000, 26000, 1, 1).rotateX(-Math.PI / 2), paint(new THREE.MeshBasicMaterial({ color: 0xffffff }), {
    frag: `{vec2 p=vWP.xz;float d=distance(cameraPosition,vWP),f=1./(1.+d*.006);vec2 e=vec2(.35,0.);
    #define W(q) (ns((q)*.16+uTime*.35)*1.3+ns((q)*.43-uTime*.5)*.6+ns((q)*1.3+uTime*.9)*.22*f)
    float a=W(p);vec3 n=normalize(vec3((a-W(p+e.xy))*(.55*f+.05)/.35,1.,(a-W(p+e.yx))*(.55*f+.05)/.35));vec3 v=normalize(cameraPosition-vWP);
    float fr=.03+.75*pow(1.-max(dot(n,v),0.),4.);vec3 r=reflect(-v,n);r.y=abs(r.y);
    vec3 sky=mix(vec3(.62,.76,.86),vec3(.16,.40,.72),pow(r.y,.5));vec3 deep=mix(vec3(.015,.20,.235),vec3(.02,.115,.19),smoothstep(60.,900.,d));
    diffuseColor.rgb=mix(deep,sky,fr)+vec3(1.,.88,.66)*pow(max(dot(r,uSun),0.),240.)*3.5+vec3(.05)*smoothstep(1.35,1.75,a)*f;}` }));
  city.sea.position.set(500, -1.7, 3000);

  // roads
  await step('Asfaltando las calles');
  const road = new Buf(), side = new Buf(), RC = [.085, .087, .094], SC = [.47, .455, .43];
  const ribbon = (B, P, w, y, c, major) => { let d = 0; const o = B.p.length / 3; for (let i = 0; i < P.length; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = a.distanceTo(b) || 1, nx = -(b.y - a.y) / l, nz = (b.x - a.x) / l; if (i) d += P[i].distanceTo(P[i - 1]); let k = 1; if (i && i < P.length - 1) { const s = P[i].clone().sub(P[i - 1]).normalize(); k = Math.min(1.6, 1 / Math.max(.6, s.x * nz - s.y * nx)); } for (const q of [-1, 1]) B.v(P[i].x + nx * w / 2 * q * k, y, P[i].y + nz * w / 2 * q * k, 0, 1, 0, c, q * w / 2, d, w, major); if (i) { const e = o + i * 2; B.i.push(e - 2, e - 1, e, e - 1, e + 1, e); } } };
  const disc = (B, x, z, r, y, c) => { const o = B.v(x, y, z, 0, 1, 0, c, 0, 0, 0, 0); for (let i = 0; i <= 14; i++) { const t = i / 14 * 6.2832; B.v(x + Math.cos(t) * r, y, z + Math.sin(t) * r, 0, 1, 0, c, 0, 0, 0, 0); if (i) B.i.push(o, o + i + 1, o + i); } };
  data.roads.forEach(([cl, w, , r], i) => { const P = pts(r), y = .07 + (9 - cl) * .006 + (i % 5) * .0008; ribbon(road, P, w, y, cl === 9 ? [.42, .30, .24] : RC, cl <= 4 ? 1 : cl === 7 || cl === 8 || cl === 9 ? 0 : .5); if (cl > 1 && cl < 8) ribbon(side, P, w + 5, .05, SC, 0); });
  const deg = new Map(), wide = new Map(); for (const [a, b, , w] of data.edges) for (const n of [a, b]) { deg.set(n, (deg.get(n) || 0) + 1); wide.set(n, Math.max(wide.get(n) || 0, w)); }
  for (const [n, k] of deg) { const [x, z] = data.nodes[n]; if (k > 2) disc(road, x, z, wide.get(n) * .62, .132, RC); if (k !== 2) disc(side, x, z, wide.get(n) * .5 + 2.4, .049, SC); }
  const off = k => ({ polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k * 3 });
  mesh(side.geo(), lam({ vertexColors: true, ...off(2) }, { frag: `{vec2 t=abs(fract(vWP.xz/1.2)-.5);diffuseColor.rgb*=.9+.16*ns(vWP.xz*1.2)-.12*step(.47,max(t.x,t.y))*(1.-smoothstep(20.,60.,distance(cameraPosition,vWP)));}` }));
  mesh(road.geo(), lam({ vertexColors: true, ...off(4) }, {
    vhead: 'attribute vec2 aA; varying vec2 vA,vR;', vert: 'vA=aA;vR=uv;', head: 'varying vec2 vA,vR;',
    frag: `{float a=abs(vR.x),h=vA.x*.5,n=ns(vWP.xz*.5)*.3+ns(vWP.xz*7.)*.22;diffuseColor.rgb*=.8+n;
    if(vA.x>0.){float aa=fwidth(vR.x)+.01,L=0.,Y=0.;
     if(vA.y>.4){L=max(L,1.-smoothstep(.07,.07+aa,abs(a-h+.35)));
      float q=vA.y>.9?h*.36:0.;float dash=step(fract(vR.y/9.),.42);L=max(L,(1.-smoothstep(.08,.08+aa,abs((vA.y>.9?a:vR.x)-q)))*dash*step(.1,vA.y-.45));
      if(vA.y<.9)Y=(1.-smoothstep(.08,.08+aa,a))*dash;}
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.77,.72),L*(.62+.3*n));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.55,.06),Y*(.7+.3*n));
     diffuseColor.rgb*=1.-.35*smoothstep(h-.35,h,a);}}` }));
  // viaduct decks over the water
  const deck = new Buf();
  for (const [, w, , r] of data.roads) { const P = pts(r); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = a.distanceTo(b), n = Math.max(1, Math.round(l / 24)); for (let k = 0; k < n; k++) { const A = a.clone().lerp(b, k / n), B2 = a.clone().lerp(b, (k + 1) / n), M = A.clone().lerp(B2, .5); if (city.at(M.x, M.y) !== 3) continue; const d = A.distanceTo(B2) || 1, nx = -(B2.y - A.y) / d, nz = (B2.x - A.x) / d; 
    for (const q of [-1, 1]) { if (city.at(M.x + nx * (w / 2 + 4) * q, M.y + nz * (w / 2 + 4) * q) !== 2) continue; /* rail only where the water is */ const e = q * (w / 2 + .3), c = [.62, .61, .58], S = (P, y, x) => [P.x + nx * x, y, P.y + nz * x]; const face = (p, s, t, u, N) => { const o = deck.v(...p, ...N, c); deck.v(...s, ...N, c); deck.v(...t, ...N, c); deck.v(...u, ...N, c); deck.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }; const N = [nx * q, 0, nz * q];
      face(S(A, -1.3, e), S(B2, -1.3, e), S(B2, .85, e), S(A, .85, e), N); face(S(A, .05, e - q * .3), S(B2, .05, e - q * .3), S(B2, .85, e - q * .3), S(A, .85, e - q * .3), [-N[0], 0, -N[2]]); face(S(A, .85, e), S(B2, .85, e), S(B2, .85, e - q * .3), S(A, .85, e - q * .3), [0, 1, 0]); } } } }
  mesh(deck.geo(), lam({ vertexColors: true, side: THREE.DoubleSide }), { castShadow: true });

  // buildings, in cells so the camera only draws what it sees
  await step('Levantando 9.148 edificios');
  const CELL = 420, cells = new Map(), casco = (x, z) => x > -900 && x < -120 && z > 1230 && z < 1880;
  const PAL = { casco: [[.86, .72, .50], [.80, .46, .33], [.90, .86, .76], [.52, .68, .70], [.86, .62, .60], [.70, .74, .52], [.93, .80, .42]], low: [[.80, .76, .68], [.72, .62, .50], [.62, .70, .68], [.84, .72, .62], [.86, .84, .80], [.66, .54, .46], [.76, .80, .72]], mid: [[.86, .84, .79], [.78, .70, .60], [.90, .88, .86], [.70, .72, .72], [.82, .66, .54], [.88, .80, .66]], tall: [[.90, .90, .88], [.74, .78, .80], [.60, .66, .70], [.86, .80, .72], [.94, .93, .90]] };
  const lids = [], roofs = [[.36, .35, .34], [.46, .44, .41], [.30, .31, .33]], tile = [[.50, .21, .12], [.42, .19, .12], [.55, .27, .16], [.44, .40, .36]];
  data.buildings.forEach(([h, mh, r], id) => {
    const P = pts(r), n = P.length; let cx = 0, cz = 0; for (const p of P) { cx += p.x / n; cz += p.y / n; }
    const key = (cx / CELL | 0) + 100 * (cz / CELL | 0) + 5000; if (!cells.has(key)) cells.set(key, new Buf()); const B = cells.get(key);
    const C = casco(cx, cz), kind = C ? 0 : h > 38 ? 3 : h > 13 ? 2 : 1, col = pick([PAL.casco, PAL.low, PAL.mid, PAL.tall][kind]).map(v => v * (.88 + rng() * .16)), seed = kind + rng() * .98;
    const extr = (Q, y0, y1, col, seed, top) => { let u = 0; for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length], l = a.distanceTo(b); if (l < .1) continue; const nx = (b.y - a.y) / l, nz = -(b.x - a.x) / l, bays = Math.max(1, Math.round(l / 3)) * 3, o = B.v(a.x, y0, a.y, nx, 0, nz, col, 0, y0, seed, y1); B.v(b.x, y0, b.y, nx, 0, nz, col, bays, y0, seed, y1); B.v(b.x, y1, b.y, nx, 0, nz, col, bays, y1, seed, y1); B.v(a.x, y1, a.y, nx, 0, nz, col, 0, y1, seed, y1); B.i.push(o, o + 2, o + 1, o, o + 3, o + 2); }
      const o = B.p.length / 3; for (const p of Q) B.v(p.x, y1, p.y, 0, 1, 0, top, p.x, p.y, -1, 0); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(Q, [])) { const s = (Q[b].x - Q[a].x) * (Q[c].y - Q[a].y) - (Q[b].y - Q[a].y) * (Q[c].x - Q[a].x); s > 0 ? B.i.push(o + a, o + c, o + b) : B.i.push(o + a, o + b, o + c); } };
    if (THREE.ShapeUtils.area(P) < 0) P.reverse();
    const hh = C ? Math.max(h, 6.5 + rng() * 4) : h;
    extr(P, mh, hh, col, seed, pick(kind < 2 ? tile : roofs));
    if (kind > 1) { extr(P.map(p => new THREE.Vector2(cx + (p.x - cx) * .42, cz + (p.y - cz) * .42)), hh, hh + (kind === 3 ? 5.5 : 2.6), [.6, .6, .59], -1, roofs[0]); }
    if (kind === 3 && h > 110 && rng() < .5) lids.push([cx, hh + 5, cz, 8 + rng() * 14]);
  });
  const bm = lam({ vertexColors: true }, {
    vhead: 'attribute vec2 aA; varying vec2 vR; varying vec2 vA; varying vec3 vNw;', vert: 'vA=aA;vR=uv;vNw=normal;', head: 'varying vec2 vA,vR;varying vec3 vNw;',
    frag: `if(vA.x>=0.){float kind=floor(vA.x),sd=fract(vA.x)*97.,H=kind<.5?3.9:3.35;float fl=floor(vR.y/H);vec2 b=vec2(fract(vR.x/3.),fract(vR.y/H));vec2 id=vec2(floor(vR.x/3.),fl);float r=h21(id+sd),far=smoothstep(180.,900.,distance(cameraPosition,vWP));
     vec3 V=normalize(vWP-cameraPosition),R=reflect(V,vNw);vec3 sky=mix(vec3(.52,.66,.75),vec3(.10,.27,.48),clamp(R.y*1.4+.15,0.,1.));sky*=.75+.5*ns(R.xz*4.+vWP.y*.03);
     vec3 wallc=diffuseColor.rgb*(.90+.14*ns(vec2(vR.x*.4,vR.y*.23)+sd));wallc*=1.-.22*exp(-vR.y*.5);
     vec3 glass=mix(vec3(.035,.05,.062),sky,.32+.5*pow(1.-abs(dot(V,vNw)),3.));float win=0.;vec3 c=wallc;
     if(kind>2.5){float style=h21(vec2(sd,3.));if(style<.45){win=step(.05,b.x)*step(.13,b.y);glass=mix(glass,vec3(.05,.17,.20)*(1.+r*.3),.35);c=mix(wallc*.8,glass,win);}
       else{win=step(.10,b.x)*step(b.x,.90)*step(.30,b.y)*step(b.y,.9);c=mix(wallc,glass,win);c=mix(c,wallc*1.12,step(b.y,.09));c*=1.-.45*step(.09,b.y)*step(b.y,.17);}}
     else if(kind>1.5){win=step(.2,b.x)*step(b.x,.8)*step(.32,b.y)*step(b.y,.84);c=mix(wallc,glass*.9,win);float bal=step(.5,h21(vec2(id.x,sd)));c=mix(c,wallc*1.14,bal*step(b.y,.3)*step(.06,b.x)*step(b.x,.94));c*=1.-.4*bal*step(.84,b.y);}
     else if(kind>.5){win=step(.24,b.x)*step(b.x,.76)*step(.36,b.y)*step(b.y,.78)*step(.25,r);c=mix(wallc,glass*.8,win);}
     else{win=step(.30,b.x)*step(b.x,.70)*step(.10,b.y)*step(b.y,.76);float fr=step(.24,b.x)*step(b.x,.76)*step(.05,b.y)*step(b.y,.82);vec3 sh=mix(vec3(.05,.20,.16),vec3(.25,.12,.05),step(.5,h21(vec2(sd,1.))));c=mix(wallc,vec3(.88,.86,.80),fr);c=mix(c,sh*(.8+.4*step(.5,fract(b.y*16.))),win);
       float bl=step(1.,fl)*step(b.y,.16);c=mix(c,vec3(.07,.07,.075),bl*step(.35,fract(vR.x*4.)));c=mix(c,vec3(.80,.77,.70),step(.96,b.y));}
     if(vR.y<3.4&&kind>.5&&kind<2.5){float s=h21(vec2(floor(vR.x/6.),sd));vec3 aw=s<.25?vec3(.75,.07,.06):s<.5?vec3(.05,.36,.42):s<.75?vec3(.88,.58,.05):vec3(.12,.24,.52);float bx=fract(vR.x/6.);
       if(s>.18){c=mix(wallc*.85,vec3(.045,.05,.055)+sky*.12,step(.06,bx)*step(bx,.94)*step(.25,vR.y)*step(vR.y,2.5));if(vR.y>2.5&&vR.y<3.2)c=mix(aw,vec3(.9,.88,.82),step(.5,fract(vR.x*1.1))*step(.6,s)*.85);}}
     float avg=kind>2.5?.62:kind>1.5?.36:.2;c=mix(c,mix(wallc,glass,avg),far*.75);
     c*=1.-.3*step(vA.y-.5,vR.y)*step(kind,2.5);diffuseColor.rgb=c;}
     else diffuseColor.rgb*=.8+.4*ns(vWP.xz*.5);` });
  for (const B of cells.values()) mesh(B.geo(), bm, { castShadow: true });
  // antennas on the towers
  { const o = new THREE.Object3D(), m = new THREE.InstancedMesh(new THREE.CylinderGeometry(.12, .5, 1, 5).translate(0, .5, 0), lam({ color: 0xd8d8d8 }), lids.length); lids.forEach(([x, y, z, h], i) => { o.position.set(x, y, z); o.scale.set(1, h, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; scene.add(m); }

  // hand-built landmarks
  const glassy = lam({ vertexColors: true, side: THREE.DoubleSide }, { frag: `{vec3 V=normalize(vWP-cameraPosition);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.6,.72),.16*step(diffuseColor.r,.2)*(.5+ns(vWP.xy*.05)));}` });
  const solid = lam({ vertexColors: true, side: THREE.DoubleSide }); city.solid = solid;
  mesh(L.tornillo(1276, -1865, 0, data.foot), glassy, { castShadow: true });
  mesh(L.jw(2534, -1046, 0), glassy, { castShadow: true });
  mesh(L.catedral(-557, 1480, 0, Math.PI / 2 + .08), solid, { castShadow: true });

  // plants: palms along the bay avenue, trees in the parks, street lamps
  await step('Sembrando palmeras');
  const palms = [], trees = [], lamps = [];
  for (const [cl, w, name, r] of data.roads) { const P = pts(r), bay = /Balboa|Cinta/.test(name); if (cl > 5) continue; let acc = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], l = a.distanceTo(b), nx = -(b.y - a.y) / l, nz = (b.x - a.x) / l; for (let d = 0; d < l; d += 2) { acc += 2; const x = a.x + (b.x - a.x) * d / l, z = a.y + (b.y - a.y) * d / l; if (bay && acc % 18 < 2) for (const q of [-1, 1]) { const t = w / 2 + 2.6, X = x + nx * t * q, Z = z + nz * t * q; if (city.at(X, Z) === 0) palms.push([X, Z, .85 + rng() * .4, rng() * 6.28]); } if (cl < 6 && acc % 36 < 2) { const q = (acc / 36 | 0) % 2 ? 1 : -1, t = w / 2 + 1.1, X = x + nx * t * q, Z = z + nz * t * q; if (city.at(X, Z) !== 1) lamps.push([X, Z, 1, Math.atan2(nz * q, -nx * q)]); } } } }
  const gp = document.createElement('canvas'); gp.width = GW / 2; gp.height = GH / 2; { const c = gp.getContext('2d', { willReadFrequently: true }); c.setTransform(.5 / CS, 0, 0, .5 / CS, -X0 / CS / 2, -Z0 / CS / 2); c.fillStyle = '#fff'; for (const l of data.green) { c.beginPath(); for (const r of l) { for (let i = 0; i < r.length; i += 2) c[i ? 'lineTo' : 'moveTo'](r[i] / 10, r[i + 1] / 10); c.closePath(); } c.fill('evenodd'); } const d = c.getImageData(0, 0, gp.width, gp.height).data; city.green = (x, z) => d[(((z - Z0) / CS / 2 | 0) * gp.width + ((x - X0) / CS / 2 | 0)) * 4 + 3] > 128; }
  for (let k = 0; k < 150000 && trees.length < 5200; k++) { const x = X0 + rng() * (X1 - X0), z = Z0 + rng() * (Z1 - Z0); if (city.at(x, z) !== 0 || city.at(x + 2.5, z) === 3 || city.at(x - 2.5, z) === 3 || city.at(x, z + 2.5) === 3 || city.at(x, z - 2.5) === 3) continue; const gr = city.green(x, z); if (!gr && rng() > .07) continue; trees.push([x, z, 2 + rng() * 2.6, rng() * 6.28]); }
  const tg = new Buf(), blob = (bx, by, bz, s, c) => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = s * (1 + .2 * Math.sin(x * 9 + bz * 7) * Math.cos(z * 8 + y * 5)); const sh = .62 + .38 * (y * .5 + .5); tg.i.push(tg.v(bx + x * k, by + y * k * .78, bz + z * k, x, y, z, c.map(v => v * sh))); } };
  blob(0, 1.75, 0, 1, [.13, .25, .055]); blob(.7, 1.35, .3, .7, [.16, .29, .06]); blob(-.62, 1.4, -.35, .74, [.11, .22, .05]); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, b = (i + 1) / 6 * 6.283, c = [.17, .12, .08], o = tg.v(Math.cos(a) * .1, 0, Math.sin(a) * .1, Math.cos(a), 0, Math.sin(a), c); tg.v(Math.cos(b) * .1, 0, Math.sin(b) * .1, Math.cos(b), 0, Math.sin(b), c); tg.v(Math.cos(b) * .07, 1.3, Math.sin(b) * .07, Math.cos(b), 0, Math.sin(b), c); tg.v(Math.cos(a) * .07, 1.3, Math.sin(a) * .07, Math.cos(a), 0, Math.sin(a), c); tg.i.push(o, o + 2, o + 1, o, o + 3, o + 2); }
  const lg = new L.MB(); lg.cyl(0, 3.8, 0, .09, 7.6, [.32, .33, .34], 'y', 6, .06); lg.beam([0, 7.5, 0], [1.9, 7.9, 0], .09, [.32, .33, .34]); lg.box(1.9, 7.88, 0, .7, .1, .26, [.8, .8, .76]);
  const sway = `{float k=max(0.,position.y-1.)*.022;transformed.x+=sin(uTime*1.3+instanceMatrix[3][0])*k*k*6.;transformed.z+=cos(uTime*1.1+instanceMatrix[3][2])*k*k*5.;}`;
  const near = (g, m, list, cap, dist) => { const o = new THREE.InstancedMesh(g, m, cap), T = new THREE.Object3D(); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.count = 0; scene.add(o); return (x, z) => { let n = 0; for (const t of list) { if (n >= cap) break; const dx = t[0] - x, dz = t[1] - z; if (dx * dx + dz * dz > dist * dist) continue; T.position.set(t[0], 0, t[1]); T.rotation.y = t[3]; T.scale.setScalar(t[2]); T.updateMatrix(); o.setMatrixAt(n++, T.matrix); } o.count = n; o.instanceMatrix.needsUpdate = true; }; };
  const leaf = lam({ vertexColors: true, side: THREE.DoubleSide }, { vert: sway }), pg = L.palm();
  const sets = [near(pg, leaf, palms, 330, 620), near(tg.geo(), leaf, trees, 1300, 640), near(lg.geo(), solid, lamps, 260, 330)];
  city.plants = (x, z) => sets.forEach(f => f(x, z)); city.lamps = lamps;

  // yachts in the bay
  { const yg = L.yacht(), o = new THREE.InstancedMesh(yg, lam({ vertexColors: true, side: THREE.DoubleSide }, { vert: `transformed.y+=sin(uTime*1.1+instanceMatrix[3][0])*.12;` }), 90), T = new THREE.Object3D(); let n = 0; for (let k = 0; k < 4000 && n < 90; k++) { const x = -350 + rng() * 2500, z = -700 + rng() * 2600; let ok = true; for (let a = 0; a < 6.3; a += .8) if (city.at(x + Math.cos(a) * 16, z + Math.sin(a) * 16) !== 2) ok = false; if (!ok) continue; T.position.set(x, -1.6, z); T.rotation.y = rng() * 6.28; T.scale.setScalar(1 + rng() * .7); T.updateMatrix(); o.setMatrixAt(n++, T.matrix); } o.count = n; o.frustumCulled = false; scene.add(o); }

  // sky
  city.sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 32, 20), paint(new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false }), {
    frag: `{vec3 d=normalize(vWP-cameraPosition);float y=max(d.y,0.);vec3 c=mix(vec3(.72,.82,.88),vec3(.10,.33,.70),pow(y,.52));vec2 p=d.xz/(y+.13)*1.25+uTime*.004;float n=ns(p)*.5+ns(p*2.1+3.)*.27+ns(p*4.3)*.14+ns(p*8.7)*.08;float k=smoothstep(.47,.78,n)*smoothstep(0.,.13,y);
     float s=max(dot(d,uSun),0.);vec3 cl=mix(vec3(.66,.70,.76),vec3(1.05,1.02,.97),smoothstep(.45,.95,n+.25*s));c=mix(c,cl,k*.92);c+=vec3(1.,.82,.55)*(pow(s,900.)*8.*(1.-k)+pow(s,14.)*.22);diffuseColor.rgb=c;}` }));
  city.sky.renderOrder = -1; city.sky.frustumCulled = false; city.skyKeep = { value: 0 }; city.sky.material.userData.keep = city.skyKeep; scene.add(city.sky);

  // road graph
  const E = [], adj = data.nodes.map(() => []);
  for (const [a, b, one, w, name, r] of data.edges) { const P = pts(r), D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + P[i].distanceTo(P[i - 1])); const e = { a, b, one, w, name, P, D, len: D[D.length - 1], id: E.length }; E.push(e); adj[a].push([e, 1]); if (!one) adj[b].push([e, -1]); }
  city.edges = E; city.adj = adj; city.nodes = data.nodes;
  // point at distance s along edge e travelling dir, in the right-hand lane
  city.along = (e, dir, s, o) => { const d = Math.max(0, Math.min(e.len, dir > 0 ? s : e.len - s)); let i = 1; while (i < e.D.length - 1 && e.D[i] < d) i++; const a = e.P[i - 1], b = e.P[i], l = (e.D[i] - e.D[i - 1]) || 1, t = (d - e.D[i - 1]) / l, tx = (b.x - a.x) / l * dir, tz = (b.y - a.y) / l * dir, k = o ?? (e.one ? 0 : e.w * .24); return [a.x + (b.x - a.x) * t - tz * k, a.y + (b.y - a.y) * t + tx * k, Math.atan2(-tz, tx)]; };
  city.nearEdge = (x, z) => { let best = null, bd = 1e9; for (const e of E) { const m = e.P[e.P.length >> 1]; if (Math.hypot(m.x - x, m.y - z) - e.len > bd) continue; for (let i = 1; i < e.P.length; i++) { const a = e.P[i - 1], b = e.P[i], dx = b.x - a.x, dz = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.y) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(a.x + dx * t - x, a.y + dz * t - z); if (d < bd) { bd = d; best = { e, s: e.D[i - 1] + t * Math.hypot(dx, dz), d, x: a.x + dx * t, z: a.y + dz * t }; } } } return best; };
  // A* over the road graph; returns world points. Ignoring one-way streets is allowed for police and for the map route.
  const both = data.nodes.map(() => []); for (const e of E) { both[e.a].push([e, 1]); both[e.b].push([e, -1]); }
  city.route = (x, z, tx, tz, h) => { // h: current heading; turning round costs extra, so the line does not flip behind you
    const S = city.nearEdge(x, z), T = city.nearEdge(tx, tz); if (!S || !T) return [];
    if (S.e === T.e) return [[S.x, S.z], [T.x, T.z], [tx, tz]];
    const N = data.nodes, H = n => Math.hypot(N[n][0] - T.x, N[n][1] - T.z), G = new Map(), from = new Map(), heap = [], done = new Set();
    const push = (n, g, f) => { if (g >= (G.get(n) ?? 1e9)) return; G.set(n, g); from.set(n, f); heap.push([g + H(n), n]); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t[1]; };
    const back = (n, d) => h === undefined ? 0 : (N[n][0] - x) * Math.cos(h) - (N[n][1] - z) * Math.sin(h) < -d * .2 ? 90 : 0; push(S.e.a, S.s + back(S.e.a, S.s), null); push(S.e.b, S.e.len - S.s + back(S.e.b, S.e.len - S.s), null); let end = -1;
    while (heap.length) { const n = pop(); if (done.has(n)) continue; done.add(n); if (n === T.e.a || n === T.e.b) { end = n; break; } for (const [e, d] of both[n]) push(d > 0 ? e.b : e.a, G.get(n) + e.len, [n, e, d]); }
    if (end < 0) return [[tx, tz]];
    const out = [[tx, tz], [T.x, T.z]]; for (let n = end; ;) { const f = from.get(n); if (!f) { out.push(N[n].slice()); break; } const [m, e, d] = f, P = e.P.map(p => [p.x, p.y]); if (d > 0) P.reverse(); out.push(...P); n = m; }
    out.push([S.x, S.z]); return out.reverse();
  };
  // minimap picture: whole area once, 1 px = 2 m
  { const c = document.createElement('canvas'); c.width = GW; c.height = GH; const m = c.getContext('2d'); m.setTransform(1 / CS, 0, 0, 1 / CS, -X0 / CS, -Z0 / CS); m.fillStyle = '#1b3a48'; m.fillRect(X0, Z0, X1 - X0, Z1 - Z0); const pl = rs => { m.beginPath(); for (const r of rs) { for (let i = 0; i < r.length; i += 2) m[i ? 'lineTo' : 'moveTo'](r[i] / 10, r[i + 1] / 10); m.closePath(); } }; m.fillStyle = '#2a2b2e'; for (const l of data.land) { pl(l); m.fill('evenodd'); } m.fillStyle = '#2f4a33'; for (const l of data.green) { pl(l); m.fill('evenodd'); } m.fillStyle = '#3b3d42'; for (const b of data.buildings) { pl([b[2]]); m.fill(); } m.lineCap = 'round'; for (const [cl, w, , r] of data.roads) { m.strokeStyle = cl < 4 ? '#d9d4c7' : '#8b8a86'; m.lineWidth = cl < 4 ? w + 2 : w; m.beginPath(); for (let i = 0; i < r.length; i += 2) m[i ? 'lineTo' : 'moveTo'](r[i] / 10, r[i + 1] / 10); m.stroke(); } city.map = c; city.mapScale = CS; }
  return city;
}
