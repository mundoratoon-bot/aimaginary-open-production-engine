// Vehicles and people, all modelled in code. Vehicles face +x.
import * as THREE from 'three';
import { MB, bus, busTex } from './landmarks.js';
import { paint, V3 } from './city.js';

const K = [.025, .026, .03], CH = [.75, .76, .78], GL = [.035, .055, .07], HL = [1.5, 1.45, 1.25], TL = [.85, .03, .03];
// s: L length, W width, prof top outline of the body [x,y], cab [xb0,xb1,xt0,xt1,y0,y1], r wheel radius, ax axle positions
function carGeo(s, c, extra) {
  const m = new MB(), h = s.W / 2, yb = s.yb || .3, P = s.prof, b = .11, dk = c.map(v => v * .55);
  for (let i = 1; i < P.length; i++) { const [x0, y0] = P[i - 1], [x1, y1] = P[i];
    m.quad([x0, y0, h - b], [x1, y1, h - b], [x1, y1, b - h], [x0, y0, b - h], c);
    for (const q of [1, -1]) { const A = (x, y, z) => [x, y, z * q], f = (a, d, e, g, k) => q > 0 ? m.quad(a, d, e, g, k) : m.quad(d, a, g, e, k);
      f(A(x0, y0 - b, h), A(x1, y1 - b, h), A(x1, y1, h - b), A(x0, y0, h - b), c); f(A(x0, yb + .16, h), A(x1, yb + .16, h), A(x1, y1 - b, h), A(x0, y0 - b, h), c); f(A(x0, yb, h - .06), A(x1, yb, h - .06), A(x1, yb + .16, h), A(x0, yb + .16, h), dk); } }
  const a = P[0], z = P[P.length - 1]; m.quad([z[0], yb, h], [z[0], yb, -h], [z[0], z[1], b - h], [z[0], z[1], h - b], c); m.quad([a[0], yb, -h], [a[0], yb, h], [a[0], a[1], h - b], [a[0], a[1], b - h], c);
  const [b0, b1, t0, t1, y0, y1] = s.cab, w0 = h - .1, w1 = h - .26;
  m.quad([b1, y0, w0], [b1, y0, -w0], [t1, y1, -w1], [t1, y1, w1], GL); m.quad([b0, y0, -w0], [b0, y0, w0], [t0, y1, w1], [t0, y1, -w1], GL);
  m.quad([b0, y0, w0], [b1, y0, w0], [t1, y1, w1], [t0, y1, w1], GL); m.quad([b1, y0, -w0], [b0, y0, -w0], [t0, y1, -w1], [t1, y1, -w1], GL);
  m.quad([t0, y1 + .05, w1], [t1, y1 + .05, w1], [t1, y1 + .05, -w1], [t0, y1 + .05, -w1], c); m.box((t0 + t1) / 2, y1 + .02, 0, t1 - t0 + .04, .07, w1 * 2 + .05, c);
  for (const q of [1, -1]) { for (const [p, r] of [[b0, t0], [b1, t1]]) m.beam([p, y0, w0 * q], [r, y1, w1 * q], .09, c); const mx = (b0 + b1) / 2 - .1; m.beam([mx, y0, w0 * q], [mx, y1, w1 * q], .08, c); m.box(b1 - .25, y0 + .1, (h + .08) * q, .12, .13, .2, c); m.box(mx + .3, y0 - .22, (h + .005) * q, .16, .035, .03, CH);
    for (const x of s.ax) { m.cyl(x, s.r, (h - .1) * q, s.r, .26, K, 'z', 18); m.cyl(x, s.r, (h - .085) * q, s.r * .62, .27, CH, 'z', 10); m.cyl(x, s.r, (h - .08) * q, s.r * .2, .28, K, 'z', 8); for (let i = 0; i < 9; i++) { const u = i / 9 * Math.PI, v = (i + 1) / 9 * Math.PI, R = s.r + .07; m.beam([x + Math.cos(u) * R, s.r + Math.sin(u) * R, (h + .005) * q], [x + Math.cos(v) * R, s.r + Math.sin(v) * R, (h + .005) * q], .07, K, .05); } }
    m.box(z[0] - .01, z[1] - .2, (h - .3) * q, .06, .15, .38, HL); m.box(a[0] + .01, a[1] - .2, (h - .27) * q, .06, .14, .34, TL); }
  m.box(z[0] + .02, yb + .2, 0, .06, .2, s.W - .9, K); m.box(z[0] + .03, yb + .06, 0, .1, .12, s.W - .2, dk); m.box(a[0] - .03, yb + .1, 0, .1, .16, s.W - .2, dk); m.box(a[0] - .02, yb + .32, 0, .05, .14, .46, [.85, .85, .8]);
  extra && extra(m, h); return m.geo();
}
const S = {
  sedan: { W: 1.8, r: .33, ax: [1.35, -1.32], prof: [[-2.2, .86], [-2.1, .97], [-1.45, 1.0], [.95, .98], [1.9, .86], [2.2, .72]], cab: [-1.65, 1.15, -1.0, .4, .98, 1.44] },
  sport: { W: 1.94, r: .35, ax: [1.38, -1.32], yb: .2, prof: [[-2.2, .84], [-2.05, .93], [-1.3, .92], [.6, .84], [1.7, .70], [2.25, .50]], cab: [-1.35, 1.05, -.55, .15, .86, 1.2] },
  pickup: { W: 1.95, r: .42, ax: [1.62, -1.62], yb: .42, prof: [[-2.65, 1.1], [-2.6, 1.16], [1.15, 1.18], [2.3, 1.1], [2.6, .95]], cab: [-.75, 1.35, -.55, .7, 1.16, 1.78] },
  suv: { W: 1.92, r: .38, ax: [1.45, -1.42], yb: .36, prof: [[-2.3, 1.05], [-2.25, 1.1], [1.1, 1.12], [2.05, 1.02], [2.35, .85]], cab: [-2.2, 1.3, -1.9, .5, 1.1, 1.72] },
};
const stripe = (m, h, c, y = .78) => { for (const q of [1, -1]) m.box(-.1, y, (h + .006) * q, 3.4, .17, .012, c); };
const bed = m => { m.box(-1.75, 1.19, 0, 1.55, .02, 1.55, K); };
const T = (s, col, name, o = {}) => ({ s, col, name, max: 34, acc: 11, turn: 2.1, R: 1.05, half: 1.3, snd: 'car', ...o });
export const TYPES = {
  sedanR: T('sedan', [.55, .04, .04], 'El sedán del primo'), sedanB: T('sedan', [.04, .14, .38], 'El sedán del primo'), sedanW: T('sedan', [.82, .82, .80], 'El sedán de la oficina'), sedanG: T('sedan', [.05, .32, .26], 'El sedán de la abuela'),
  taxi: T('sedan', [.92, .60, .02], 'Taxi «No voy»', { max: 36, x: (m, h) => { m.box(-.3, 1.58, 0, .3, .16, .8, [1.1, 1.05, .9]); for (const q of [1, -1]) for (let i = 0; i < 22; i++) m.box(-1.75 + i * .16, .74 + (i % 2) * .08, (h + .006) * q, .16, .08, .012, K); } }),
  suvB: T('suv', [.05, .055, .065], 'La camioneta del diputado', { max: 37 }), suvT: T('suv', [.04, .40, .42], 'La camioneta de la playa'),
  pickR: T('pickup', [.62, .10, .03], 'El pickup del interior', { x: bed, max: 32 }), pickW: T('pickup', [.80, .79, .74], 'El pickup de la obra', { x: bed, max: 32 }),
  sportO: T('sport', [.95, .22, .01], 'El fierro de Punta Pacífica', { max: 50, acc: 19, turn: 2.35, x: (m, h) => { m.box(-2.05, 1.16, 0, .34, .05, 1.8, K); for (const q of [1, -1]) m.box(-2.02, 1.03, q * .7, .1, .22, .05, K); stripe(m, h, K, .4); } }),
  sportY: T('sport', [.95, .72, .02], 'El amarillo de la Calle 50', { max: 48, acc: 18, turn: 2.35 }),
  police: T('suv', [.88, .88, .87], 'Patrulla', { max: 39, acc: 15, turn: 2.4, x: (m, h) => { stripe(m, h, [.02, .10, .42], .82); m.box(1.35, 1.135, 0, 1.2, .03, 1.5, [.02, .10, .42]); m.box(-.5, 1.82, 0, .32, .1, 1.3, K); } }),
  diablo: T(null, null, 'DIABLO ROJO «El Último Rey»', { max: 38, acc: 11, turn: 1.55, R: 1.4, half: 4.2, snd: 'bus' }),
};
export const TRAFFIC = ['sedanR', 'sedanB', 'sedanW', 'sedanG', 'taxi', 'taxi', 'taxi', 'suvB', 'suvT', 'pickR', 'pickW', 'sportO', 'sportY'];

const M = (keep, o = {}) => paint(new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, shininess: 70, specular: 0x4a4e55, ...o }), { keep, frag: `{vec3 V=normalize(vWP-cameraPosition);vec3 N=normalize(cross(dFdx(vWP),dFdy(vWP)));if(dot(N,V)>0.)N=-N;vec3 R=reflect(V,N);float g=1.-smoothstep(.05,.12,dot(diffuseColor.rgb,vec3(.33)));diffuseColor.rgb+=mix(vec3(.35,.42,.48),vec3(.5,.66,.85),clamp(R.y,0.,1.))*smoothstep(-.1,.5,R.y)*(.10+.30*g)*(1.+pow(1.-abs(dot(V,N)),3.)*2.);}` });
let mats, geos = {};
export function initActors() {
  const t = busTex(); t.colorSpace = THREE.SRGBColorSpace;
  mats = { world: M(0), keep: M(1), busW: M(1, { map: t }) };
  for (const [k, o] of Object.entries(TYPES)) geos[k] = o.s ? carGeo(S[o.s], o.col, o.x) : bus();
}
export function vehicleMesh(type, keep = false) { const m = new THREE.Mesh(geos[type], type === 'diablo' ? mats.busW : keep ? mats.keep : mats.world); m.castShadow = true; m.receiveShadow = true; m.rotation.order = 'YXZ'; return m; }
export const setKeep = (m, type, k) => { if (type !== 'diablo') m.material = k ? mats.keep : mats.world; };

// ---------------------------------------------------------------- the player: jointed figure
// smooth ellipsoid and tapered limb, so people read as people and not as boxes
function ell(m, x, y, z, rx, ry, rz, c, N = 12, K = 8) {
  const P = (i, j) => { const a = i / N * 6.2832, b = j / K * Math.PI; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; };
  for (let j = 0; j < K; j++) for (let i = 0; i < N; i++) for (const t of [[[i, j], [i + 1, j], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i, j + 1]]]) for (const q of t) { const n = P(...q); m.p.push(x + n[0] * rx, y + n[1] * ry, z + n[2] * rz); m.n.push(...n); m.c.push(...c); m.u.push(0, 0); }
}
function limb(m, y0, y1, r0, r1, c, x = 0, z = 0, sq = 1, N = 10) { // from top y0 to bottom y1
  const P = i => [Math.cos(i / N * 6.2832), Math.sin(i / N * 6.2832)]; for (let i = 0; i < N; i++) { const a = P(i), b = P(i + 1), V = [[a, y0, r0], [b, y0, r0], [b, y1, r1], [a, y0, r0], [b, y1, r1], [a, y1, r1]]; for (const [k, y, r] of V) { m.p.push(x + k[0] * r * sq, y, z + k[1] * r); m.n.push(k[0], 0, k[1]); m.c.push(...c); m.u.push(0, 0); } }
  ell(m, x, y0, z, r0 * sq, r0 * .8, r0, c, N, 6); ell(m, x, y1, z, r1 * sq, r1 * .8, r1, c, N, 6);
}
export function hero() {
  const g = new THREE.Group(), SK = [.40, .23, .13], SH = [.80, .07, .06], PN = [.05, .08, .16], HT = [.86, .77, .56], BK = [.025, .025, .028], Y = [.95, .68, .04];
  const mat = paint(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { keep: 1 });
  const part = (f, x, y, z, parent = g) => { const m = new MB(); f(m); const o = new THREE.Mesh(m.geo(), mat); o.castShadow = true; o.position.set(x, y, z); parent.add(o); return o; };
  const body = part(m => { limb(m, .50, .06, .205, .165, SH, 0, 0, .62, 14); ell(m, 0, .50, 0, .125, .10, .235, SH); limb(m, .05, -.02, .165, .165, BK, 0, 0, .64, 14); ell(m, 0, -.06, 0, .115, .11, .165, PN);
    for (const x of [-1, 1]) for (const [y, z] of [[.42, -.09], [.42, .09], [.22, -.07], [.22, .08], [.32, 0]]) { ell(m, x * (.112 + (y > .4 ? .008 : 0)), y, z, .018, .036, .036, Y, 7, 5); ell(m, x * .13, y, z, .008, .015, .015, [.05, .45, .42], 6, 4); } }, 0, .92, 0);
  const head = part(m => { limb(m, .1, -.02, .058, .068, SK); ell(m, .012, .19, 0, .108, .135, .094, SK, 14, 10); ell(m, .118, .175, 0, .022, .024, .02, SK, 8, 6); for (const q of [1, -1]) { ell(m, -.005, .185, q * .094, .02, .032, .014, SK, 7, 5); ell(m, .096, .205, q * .042, .02, .024, .034, BK, 8, 6); } ell(m, -.022, .235, 0, .108, .09, .1, BK, 12, 8); ell(m, .09, .112, 0, .035, .02, .045, BK, 8, 5);
    m.cyl(0, .285, 0, .27, .018, HT, 'y', 24, .26); m.cyl(0, .292, 0, .205, .02, BK, 'y', 24, .205); m.cyl(0, .296, 0, .175, .02, HT, 'y', 24, .175); limb(m, .375, .3, .098, .115, HT, 0, 0, 1.05, 16); m.cyl(0, .312, 0, .124, .034, BK, 'y', 18, .12); }, 0, 1.50, 0);
  const leg = z => { const t = part(m => limb(m, 0, -.42, .092, .068, PN), 0, .87, z), k = part(m => { limb(m, 0, -.37, .068, .05, PN); ell(m, .055, -.415, 0, .135, .05, .055, [.88, .88, .86]); m.box(.055, -.452, 0, .26, .025, .1, BK); }, 0, -.43, 0, t); t.k = k; return t; };
  const arm = z => { const t = part(m => { limb(m, 0, -.17, .068, .066, SH); limb(m, -.17, -.27, .045, .042, SK); }, 0, 1.42, z), k = part(m => { limb(m, 0, -.24, .042, .032, SK); ell(m, .005, -.30, 0, .034, .055, .028, SK, 8, 6); }, 0, -.27, 0, t); t.k = k; return t; };
  const L = leg(-.085), R = leg(.085), A = arm(-.262), B = arm(.262);
  g.pose = (ph, k) => { const on = k > .02 ? Math.min(1, k * 3) : 0, s = Math.sin(ph), a = (.42 + .5 * k) * on, br = Math.abs(Math.cos(ph)) * .055 * on; L.rotation.z = s * a; R.rotation.z = -s * a; L.k.rotation.z = -(.1 + .95 * Math.max(0, -Math.cos(ph)) * (.5 + k)) * on; R.k.rotation.z = -(.1 + .95 * Math.max(0, Math.cos(ph)) * (.5 + k)) * on; A.rotation.z = -s * a * .95; B.rotation.z = s * a * .95; A.rotation.x = .07; B.rotation.x = -.07; A.k.rotation.z = B.k.rotation.z = .16 + 1.25 * k * on; body.position.y = .92 + br; body.rotation.z = -.2 * k * on; body.rotation.y = s * .16 * on; for (const o of [L, R]) o.position.y = .87 + br; for (const o of [A, B]) { o.position.y = 1.42 + br; o.position.x = .1 * k * on; } head.position.set(.12 * k * on, 1.50 + br - .012 * k, 0); };
  g.pose(0, 0); return g;
}

// ---------------------------------------------------------------- pedestrians: four instanced looks, limbs swing in the vertex shader
export function crowd(scene, n = 12) {
  const looks = [[[.36, .22, .14], [.85, .84, .80], [.10, .14, .26]], [[.22, .13, .08], [.90, .55, .05], [.05, .05, .06]], [[.58, .40, .28], [.10, .42, .45], [.55, .48, .36]], [[.30, .18, .11], [.72, .10, .30], [.72, .10, .30]]];
  const mat = paint(new THREE.MeshLambertMaterial({ vertexColors: true }), { vhead: 'attribute float aL;attribute vec2 aP;', vert: `{float s=sin(aP.x)*aP.y;if(aL!=0.){float two=step(1.5,abs(aL)),py=two>.5?1.42:.88,a=s*sign(aL)*(two>.5?-.6:.65);float y=transformed.y-py,x=transformed.x;transformed.x=x*cos(a)-y*sin(a);transformed.y=py+x*sin(a)+y*cos(a);}transformed.y+=abs(cos(aP.x))*.04*aP.y;}` });
  return looks.map(([sk, sh, pn], k) => {
    const m = new MB(), lim = [], tag = (l, f) => { const c = m.p.length / 3; f(); for (let i = c; i < m.p.length / 3; i++) lim.push(l); }, H = [.03, .025, .02];
    tag(0, () => { limb(m, 1.40, .98, .195, .16, sh, 0, 0, .62, 8); limb(m, 1.58, 1.48, .055, .06, sk, 0, 0, 1, 6); ell(m, .01, 1.69, 0, .105, .13, .092, sk, 8, 6); ell(m, -.02, 1.745, 0, .108, .09, .1, H, 8, 5); if (k === 3) { limb(m, .98, .62, .17, .26, pn, 0, 0, .9, 9); ell(m, -.07, 1.62, 0, .06, .2, .1, H, 7, 5); } if (k === 2) ell(m, -.17, 1.22, 0, .085, .21, .14, [.12, .25, .10], 8, 6); });
    for (const q of [1, -1]) { tag(q, () => { limb(m, .88, .1, .088, .05, k === 3 ? sk : pn, 0, q * .088, 1, 7); ell(m, .05, .05, q * .088, .125, .05, .052, [.05, .05, .05], 7, 5); }); tag(q * 2, () => { limb(m, 1.40, 1.2, .062, .055, sh, 0, q * .245, 1, 7); limb(m, 1.2, .88, .04, .032, sk, 0, q * .25, 1, 6); }); }
    const g = m.geo(); g.setAttribute('aL', new THREE.Float32BufferAttribute(lim, 1)); const p = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('aP', p);
    const o = new THREE.InstancedMesh(g, mat, n); o.frustumCulled = false; o.castShadow = true; scene.add(o); return { o, p, n };
  });
}

// ---------------------------------------------------------------- glowing things to find
export function canMesh() { const m = new MB(); m.cyl(0, .3, 0, .16, .5, [1, .16, .10], 'y', 14); m.cyl(0, .34, 0, .163, .16, [1, .82, .05], 'y', 14); m.cyl(0, .59, 0, .13, .09, [.8, .8, .82], 'y', 12, .06); m.cyl(0, .67, 0, .05, .08, [.05, .65, .62], 'y', 8); const o = new THREE.Mesh(m.geo(), mats.keep); o.castShadow = true; return o; }
export function clueMesh() {
  const g = new THREE.Group(), pts = []; for (let i = 0; i <= 18; i++) { const t = i / 18; pts.push(new THREE.Vector2(Math.sin(Math.PI * Math.pow(t, .72)) * .52 * (1 - t * .25), t * 1.6)); }
  const mk = (col, o = {}) => new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...o });
  const drop = new THREE.Mesh(new THREE.LatheGeometry(pts, 22), new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexShader: 'varying vec3 n,p;void main(){n=normalize(normalMatrix*normal);p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 n,p;uniform float t;void main(){float a=atan(p.z,p.x)+p.y*2.4+t;vec3 c=.55+.5*cos(a+vec3(0.,2.1,4.2));float f=pow(1.-abs(n.z),2.);gl_FragColor=vec4(c*(.75+.5*n.y)+f*.8,1.);}' }));
  drop.position.y = .7; const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 90, 20, 1, true).translate(0, 45, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 1 } }, vertexShader: 'varying vec2 u;varying vec3 n;void main(){u=uv;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying vec3 n;uniform float a;void main(){gl_FragColor=vec4(vec3(1.,.55,.12),pow(1.-u.y,1.6)*pow(abs(n.z),1.5)*.75*a);}' }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.9, 40).rotateX(-Math.PI / 2), mk(0xffb020, { side: THREE.DoubleSide })); ring.position.y = .2; g.add(drop, beam, ring);
  g.tick = (t, near) => { drop.rotation.y = t; drop.position.y = .75 + Math.sin(t * 2.2) * .14; drop.material.uniforms.t.value = t * 2; beam.material.uniforms.a.value = near; ring.scale.setScalar(1 + .25 * Math.sin(t * 3)); };
  return g;
}
export const puffs = (scene, n = 70) => { // tyre smoke and paint splashes
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c), L = [];
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.visible = false; s.life = 0; scene.add(s); L.push(s); } let k = 0;
  return { add(x, y, z, o = {}) { const s = L[k++ % n]; s.visible = true; s.position.set(x, y, z); s.life = s.max = o.life || .8; s.v = o.v || V3(0, .8, 0); s.sz = o.size || 1.2; s.gr = o.grow ?? 2.4; s.al = o.alpha || .35; s.g = o.g || 0; s.material.color.set(o.color || 0xcfd2d4); }, tick(dt) { for (const s of L) if (s.visible) { s.life -= dt; if (s.life <= 0) { s.visible = false; continue; } s.v.y -= s.g * dt; s.position.addScaledVector(s.v, dt); const q = s.life / s.max; s.material.opacity = q * s.al; s.scale.setScalar(s.sz + (1 - q) * s.gr); } } };
};
