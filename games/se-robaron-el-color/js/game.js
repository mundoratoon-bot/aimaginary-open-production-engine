// Se robaron el color: open-world game loop, vehicles, police, clues and film replay.
import * as THREE from 'three';
import { buildCity, U, MAXC, V3, rng } from './city.js';
import { initActors, vehicleMesh, setKeep, TYPES, TRAFFIC, hero, crowd, canMesh, clueMesh, puffs } from './actors.js';

const $ = i => document.getElementById(i), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), hyp = Math.hypot;
const qs = new URLSearchParams(location.search), touch = matchMedia('(pointer:coarse)').matches || qs.has('touch');
document.body.classList.toggle('touch', touch);
$('help').innerHTML = touch ? 'Palanca para moverte y manejar. Arrastra el resto de la pantalla para mirar.' : '<kbd>WASD</kbd> mover y manejar · <kbd>E</kbd> robar o bajar · <kbd>Mayús</kbd> correr · <kbd>Espacio</kbd> derrape · <kbd>H</kbd> pito · <kbd>C</kbd> cine · ratón para mirar';

// ---------------------------------------------------------------- story
const CLUES = [
  { n: 'Plaza de Francia', x: -229, z: 1785, r: 70, t: 'Empieza donde la ciudad vieja se acaba y mira al mar, junto a Las Bóvedas.' },
  { n: 'Plaza de la Independencia', x: -512, z: 1494, r: 90, t: 'Dos torres blancas vigilan la plaza donde Panamá se declaró país.' },
  { n: 'Mercado del Marisco', x: -800, z: 830, r: 110, t: 'Sigue el olor: aquí el ceviche se come en vaso y de pie.' },
  { n: 'Mirador del Pacífico', x: -415, z: 619, r: 110, t: 'Ponte de espaldas al tranque y de frente al Pacífico.' },
  { n: 'Parque Urracá', x: 213, z: -1033, r: 120, t: 'Un cacique que no se rindió tiene su parque entre las torres.' },
  { n: 'El Tornillo', x: 1243, z: -1894, r: 130, t: 'Busca la torre que no supo quedarse quieta. Está en la base.' },
];
const BUSAT = { n: '5 de Mayo', x: -1171, z: 610 }, END = { n: 'Cinta Costera', x: 26, z: -492 };
const CANS = [[-330, 1650], [-700, 1530], [-985, 1335], [-1040, 1030], [-760, 330], [-300, 480], [-560, -330], [100, -640], [470, -300], [760, -1230], [330, -1800], [1120, -1280], [1500, -900], [1700, -1900], [2100, -1300]];
const SAY = ['¡Ey, loco!', '¡Ayala vida!', '¡Chuleta!', '¿Qué es lo que es?', '¡Mira p\'alante, fren!', '¡Qué xopá con este man!'], DRV = ['¡Mi carro, fren!', '¡Oye, eso no es tuyo!', '¡Ayala bestia, mi carro!', '¡Le voy a decir a mi mamá!'];

// ---------------------------------------------------------------- renderer
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: qs.has('shot') });
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.02;
let pr = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2); if (qs.has('pr')) pr = +qs.get('pr');
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .25, 12000);
const FG = new THREE.Color(.60, .63, .66), FC = new THREE.Color(.58, .73, .84); scene.fog = new THREE.Fog(FG.clone(), 350, 5200);
const hemi = new THREE.HemisphereLight(0xcfe2f5, 0x8a7a62, 1.65), sun = new THREE.DirectionalLight(0xffedcf, 3.5); scene.add(hemi, sun, sun.target);
sun.castShadow = true; sun.shadow.mapSize.setScalar(touch ? 1024 : 2048); sun.shadow.bias = -.00012; sun.shadow.normalBias = .05;
const size = () => { R.setPixelRatio(pr); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();

// ---------------------------------------------------------------- input
const key = {}, inp = { x: 0, y: 0, run: 0, hand: 0, horn: 0 }; let use = false, look = { yaw: 0, pitch: .24, t: 0 };
const KEYS = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run', Space: 'hand', KeyH: 'horn' };
addEventListener('keydown', e => { const k = KEYS[e.code]; if (k) { key[k] = 1; if (st.on) e.preventDefault(); } if (e.repeat) return; if (e.code === 'KeyE' || e.code === 'KeyF') use = true; if (e.code === 'KeyC') replay(); if (e.code === 'Escape' || e.code === 'KeyP') pause(); });
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) key[k] = 0; }); addEventListener('blur', () => { for (const k in key) key[k] = 0; });
const stick = { id: null, x: 0, y: 0 }, drag = { id: null };
$('stick').style.pointerEvents = 'auto';
const mv = e => { const b = $('stick').getBoundingClientRect(), r = b.width / 2; let x = (e.clientX - b.left - r) / r, y = (e.clientY - b.top - r) / r; const l = hyp(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; $('stick').firstElementChild.style.transform = `translate(${x * r * .62}px,${y * r * .62}px)`; };
$('stick').addEventListener('pointerdown', e => { stick.id = e.pointerId; $('stick').setPointerCapture(e.pointerId); mv(e); }); $('stick').addEventListener('pointermove', e => e.pointerId === stick.id && mv(e));
for (const n of ['pointerup', 'pointercancel']) $('stick').addEventListener(n, () => { stick.id = null; stick.x = stick.y = 0; $('stick').firstElementChild.style.transform = ''; });
$('c').addEventListener('pointerdown', e => { drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; $('c').setPointerCapture(e.pointerId); });
$('c').addEventListener('pointermove', e => { if (e.pointerId !== drag.id) return; look.yaw -= (e.clientX - drag.x) * .0052; look.pitch = clamp(look.pitch + (e.clientY - drag.y) * .0036, -.12, 1.1); look.t = 2.2; drag.x = e.clientX; drag.y = e.clientY; });
for (const n of ['pointerup', 'pointercancel']) $('c').addEventListener(n, e => { if (e.pointerId === drag.id) drag.id = null; });
for (const b of document.querySelectorAll('#touch button')) { b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('dn'); if (b.dataset.k === 'use') use = true; else key[b.dataset.k] = 1; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => { b.classList.remove('dn'); if (b.dataset.k !== 'use') key[b.dataset.k] = 0; }); }
document.addEventListener('contextmenu', e => e.preventDefault());

// ---------------------------------------------------------------- sound: recorded files plus small synths
const A = { b: {}, on: false };
const FILES = ['boom', 'city', 'diesel', 'horn', 'music'], raw = {}; for (const f of FILES) raw[f] = fetch(`audio/${f}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
async function audio() {
  if (A.on) return A.c.resume(); A.on = true; const C = A.c = new (window.AudioContext || window.webkitAudioContext)(), out = A.out = C.createGain(); out.gain.value = .9; const cp = C.createDynamicsCompressor(); out.connect(cp).connect(C.destination); C.resume();
  const gain = v => { const g = C.createGain(); g.gain.value = v; g.connect(out); return g; };
  A.eng = gain(0); A.o1 = C.createOscillator(); A.o2 = C.createOscillator(); A.o1.type = 'sawtooth'; A.o2.type = 'square'; A.lp = C.createBiquadFilter(); A.lp.type = 'lowpass'; A.lp.frequency.value = 300; A.o1.connect(A.lp); A.o2.connect(A.lp); A.lp.connect(A.eng); A.o1.start(); A.o2.start();
  A.sir = gain(0); A.os = C.createOscillator(); A.os.type = 'triangle'; A.os.connect(A.sir); A.os.start();
  { const n = C.createBuffer(1, C.sampleRate, C.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; A.noise = n; const s = C.createBufferSource(); s.buffer = n; s.loop = true; const f = C.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 5; A.skid = gain(0); s.connect(f).connect(A.skid); s.start(); }
  for (const f of FILES) { const b = await raw[f]; if (!b) continue; try { A.b[f] = await C.decodeAudioData(b); } catch { continue; } if (f === 'city' || f === 'diesel' || f === 'music') { const s = C.createBufferSource(); s.buffer = A.b[f]; s.loop = true; A['g_' + f] = gain(0); A['s_' + f] = s; s.connect(A['g_' + f]); s.start(); } }
}
const play = (f, v = 1, rate = 1) => { if (!A.b[f]) return; const s = A.c.createBufferSource(), g = A.c.createGain(); s.buffer = A.b[f]; s.playbackRate.value = rate; g.gain.value = v; s.connect(g).connect(A.out); s.start(); };
const tone = (fs, d = .13, v = .16, type = 'triangle') => { if (!A.c) return; fs.forEach((f, i) => { const o = A.c.createOscillator(), g = A.c.createGain(), t = A.c.currentTime + i * d * .7; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d * 2.4); o.connect(g).connect(A.out); o.start(t); o.stop(t + d * 2.5); }); };
const thud = v => { if (!A.c) return; const s = A.c.createBufferSource(), g = A.c.createGain(), f = A.c.createBiquadFilter(), t = A.c.currentTime; s.buffer = A.noise; f.type = 'lowpass'; f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(90, t + .3); g.gain.setValueAtTime(Math.min(.9, v), t); g.gain.exponentialRampToValueAtTime(.001, t + .38); s.connect(f).connect(g).connect(A.out); s.start(t, Math.random() * .5, .4); };

// ---------------------------------------------------------------- state
const st = { on: false, mode: 'foot', t: 0, clue: 0, cans: new Set(), stolen: 0, busted: 0, heat: 0, seen: 0, hide: 0, arrest: 0, phase: 'menu', done: false, demo: true, hits: 0, clock: 0 };
const P = { x: -238, z: 1752, h: .9, v: 0, ph: 0, car: null, water: 0 }; let city, man, V = [], cops = [], peds = [], people, smoke, clue, beamEnd, canM = [], lights, vid = 0;
const save = () => { try { localStorage.setItem('color-pty-1', JSON.stringify({ clue: st.clue, cans: [...st.cans], t: st.t, stolen: st.stolen, busted: st.busted })); } catch { } }, load = () => { try { return JSON.parse(localStorage.getItem('color-pty-1')); } catch { return null; } };
const toast = (s, d = 2.6) => { $('toast').textContent = s; $('toast').style.opacity = 1; toast.t = d; }, big = (s, d = 1.8) => { $('big').textContent = s; $('big').classList.add('on'); big.t = d; };

// colour circles
let circ = []; const grow = (x, z, r, sp = 60) => { circ.push({ x, z, r: 0, R: r, sp }); if (circ.length > MAXC) circ.shift(); };
const colourAt = (x, z) => U.uAll.value || circ.some(c => hyp(c.x - x, c.z - z) < c.r) ? 1 : 0;
function circles(dt) { let grown = 0; circ.forEach((c, i) => { const a = c.R - c.r; c.r = Math.min(c.R, c.r + Math.max(c.sp * Math.min(1, a / 40 + .08), 2) * dt); U.uC.value[i].set(c.x, c.z, c.r, a > 1 ? 1 : 0); if (a > 1) grown++; }); U.uN.value = circ.length; const k = lerp(city.skyKeep.value, st.done ? 1 : colourAt(cam.position.x, cam.position.z) * .55 + st.clue * .05, 1 - Math.exp(-dt * .9)); city.skyKeep.value = k; scene.fog.color.lerpColors(FG, FC, k); return grown; }

// ---------------------------------------------------------------- vehicles
function spawn(type, x, z, h, ai) { const m = vehicleMesh(type), v = { id: ++vid, type, T: TYPES[type], m, x, z, h, vx: 0, vz: 0, ai, roll: 0, pitch: 0, y: 0, stuck: 0, age: 0, spin: 0 }; m.position.set(x, 0, z); m.rotation.y = h; scene.add(m); V.push(v); return v; }
const drop = v => { scene.remove(v.m); V.splice(V.indexOf(v), 1); const i = cops.indexOf(v); if (i >= 0) cops.splice(i, 1); };
const fwd = v => [Math.cos(v.h), -Math.sin(v.h)], speed = v => hyp(v.vx, v.vz);
function solid(v, px, pz) { // push a vehicle out of buildings and off the map edge; returns impact speed
  const [fx, fz] = fwd(v), L = v.T.half + 1, W = v.T.R - .1; let nx = 0, nz = 0, n = 0;
  for (const a of [-L, -L * .35, L * .35, L]) for (const b of [-W, W]) { const x = v.x + fx * a - fz * b, z = v.z + fz * a + fx * b; if (city.at(x, z) === 1) { nx += v.x - x; nz += v.z - z; n++; v.h += clamp(a * b * -.0016, -.01, .01) * 2; } }
  if (!n) return 0; let l = hyp(nx, nz); if (l < .01) { nx = px - v.x; nz = pz - v.z; l = hyp(nx, nz) || 1; } nx /= l; nz /= l;
  const vn = v.vx * nx + v.vz * nz; v.x = px + nx * .12; v.z = pz + nz * .12; if (vn < 0) { v.vx -= nx * vn * 1.25; v.vz -= nz * vn * 1.25; } v.vx *= .985; v.vz *= .985; return Math.max(0, -vn);
}
function drive(v, gas, steer, hand, dt, boost = 1) {
  const T = v.T, [fx, fz] = fwd(v), rx = -fz, rz = fx; let vf = v.vx * fx + v.vz * fz, vl = v.vx * rx + v.vz * rz; const wet = city.at(v.x, v.z) === 0 ? .72 : 1, max = T.max * wet * boost;
  if (gas > 0) vf += (vf < 0 ? 26 : T.acc * Math.max(0, 1 - vf / max)) * gas * dt; else if (gas < 0) vf += (vf > .6 ? 27 : T.acc * .6 * Math.max(0, 1 + vf / 11)) * gas * dt; vf *= Math.exp(-(Math.abs(gas) < .05 ? .75 : .06) * dt); if (vf > max) vf = lerp(vf, max, dt * 2);
  const yaw = -steer * T.turn * clamp(vf / 7, -1, 1) / (1 + Math.abs(vf) * .021) * (hand ? 1.45 : 1); v.h += yaw * dt; if (hand) vf *= Math.exp(-.55 * dt); vl *= Math.exp(-(hand ? 1.1 : T.snd === 'bus' ? 5 : 6.2) * dt);
  const [gx, gz] = fwd(v), sx = -gz, sz = gx; const nvx = gx * vf + sx * vl, nvz = gz * vf + sz * vl; v.vx = nvx; v.vz = nvz; v.slip = Math.abs(vl); v.vf = vf;
  const px = v.x, pz = v.z; v.x += v.vx * dt; v.z += v.vz * dt; const hit = solid(v, px, pz); v.roll = lerp(v.roll, clamp(yaw * vf * .0042, -.09, .09), dt * 8); v.pitch = lerp(v.pitch, clamp(-gas * .022 * (vf < max * .8 ? 1 : .2), -.03, .03), dt * 6); return hit;
}
const pose = v => { v.m.position.set(v.x, v.y, v.z); v.m.rotation.set(v.roll, v.h, v.pitch * -1); };
// steer a vehicle along a list of points
function follow(v, path, dt, top = 1, tol = 9) {
  while (path.length > 1 && hyp(path[0][0] - v.x, path[0][1] - v.z) < tol + speed(v) * .16) path.shift(); if (!path.length) return 0;
  const p = path[0], a = wrap(Math.atan2(-(p[1] - v.z), p[0] - v.x) - v.h), q = path[1] || p, b = Math.abs(wrap(Math.atan2(-(q[1] - p[1]), q[0] - p[0]) - v.h)); const want = clamp(1 - Math.abs(a) * .75 - (path[1] ? b * .28 : 0), .2, 1) * v.T.max * top;
  if (v.back > 0) { v.back -= dt; return drive(v, -1, a > 0 ? 1 : -1, 0, dt); } const s = v.vf || 0; if (Math.abs(s) < 1.2) v.stuck += dt; else v.stuck = Math.max(0, v.stuck - dt * 2); if (v.stuck > 1.1) { v.stuck = 0; v.back = 1.15; }
  return drive(v, s < want ? 1 : s > want + 3 ? -.8 : 0, clamp(-a * 2.4, -1, 1), Math.abs(a) > .9 && s > 11, dt);
}
function pairs() { // vehicle against vehicle: each is two circles
  for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) { const a = V[i], b = V[j]; const D = a.T.half + b.T.half + 2.8, dx0 = b.x - a.x, dz0 = b.z - a.z; if (dx0 * dx0 + dz0 * dz0 > D * D || a.ai === 'traffic' && b.ai === 'traffic') continue; const A = fwd(a), B = fwd(b);
    for (const p of [-1, 0, 1]) for (const q of [-1, 0, 1]) { const dx = b.x + B[0] * b.T.half * q - a.x - A[0] * a.T.half * p, dz = b.z + B[1] * b.T.half * q - a.z - A[1] * a.T.half * p, r = a.T.R + b.T.R, d = hyp(dx, dz) || .01; if (d >= r) continue; const nx = dx / d, nz = dz / d, o = (r - d) / 2; const ma = a.type === 'diablo' ? 5 : 1, mb = b.type === 'diablo' ? 5 : 1, w = mb / (ma + mb); a.x -= nx * o * 2 * w; a.z -= nz * o * 2 * w; b.x += nx * o * 2 * (1 - w); b.z += nz * o * 2 * (1 - w);
      const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rv < 0) { const J = -rv * 1.35; a.vx -= nx * J * w; a.vz -= nz * J * w; b.vx += nx * J * (1 - w); b.vz += nz * J * (1 - w); for (const [k, m, s] of [[a, p, -1], [b, q, 1]]) { if (k.ai === 'traffic') { k.ai = 'loose'; k.age = 0; } if (k.ai === 'loose') k.spin += clamp(m * s * -rv * .05 * (nx + nz > 0 ? 1 : -1), -2, 2); } const me = a === P.car || b === P.car; if (-rv > 4 && near(a, 90)) { if (me) crash(-rv, a === P.car ? b : a); for (let k = 0; k < 5; k++) smoke.add(a.x + A[0] * a.T.half * p + nx, .9, a.z + A[1] * a.T.half * p + nz, { v: V3((Math.random() - .5) * 7, 2 + Math.random() * 4, (Math.random() - .5) * 7), g: 12, size: .16, grow: 0, alpha: 1, color: 0xffc45a, life: .5 }); } } } }
}
let localE = [], leT = 0; const edgeNear = () => localE[Math.random() * localE.length | 0]; function locals(dt) { if ((leT -= dt) > 0) return; leT = .8; localE = city.edges.filter(e => { const m = e.P[e.P.length >> 1]; return hyp(m.x - P.x, m.y - P.z) < 290; }); }
const near = (o, d) => hyp(o.x - P.x, o.z - P.z) < d;
let shake = 0; function crash(v, o) { shake = Math.min(1, shake + v * .035); thud(v * .045); if (st.demo) return; if (o && o.ai === 'police') wanted(Math.max(st.heat, 2)); else if (o && v > 9) { st.hits++; if (st.hits % 3 === 0) wanted(st.heat + 1); } }

// traffic follows the real street graph in the right-hand lane
function traffic(dt) {
  const N = touch ? 26 : 38; let n = 0; for (const v of V) if (v.ai === 'traffic') n++;
  for (let k = 0; k < 4 && n < N && localE.length; k++) { const e = edgeNear(), m = e.P[e.P.length >> 1]; if (e.len < 14 || e.w < 5.9) continue; const d = hyp(m.x - P.x, m.y - P.z); if (d > 260 || d < (st.t < .5 ? 24 : 120)) continue; const dir = e.one || Math.random() < .5 ? 1 : -1, s = Math.random() * e.len, [x, z, h] = city.along(e, dir, s); if (V.some(v => hyp(v.x - x, v.z - z) < 13)) continue; const v = spawn(TRAFFIC[Math.random() * TRAFFIC.length | 0], x, z, h, 'traffic'); Object.assign(v, { e, dir, s, sp: 7, cruise: 7.5 + e.w * .45 + Math.random() * 3 }); n++; }
  for (const v of [...V]) {
    if (v === P.car || v.ai === 'police' || v.fix) continue; const d = hyp(v.x - P.x, v.z - P.z); if (d > 320 || v.ai !== 'traffic' && v.age > 25 && d > 70) { drop(v); continue; } v.age += dt;
    if (v.ai === 'traffic') {
      const [fx, fz] = fwd(v); let gap = 99; const chk = (x, z, r) => { const dx = x - v.x, dz = z - v.z, a = dx * fx + dz * fz, b = Math.abs(-dx * fz + dz * fx); if (a > 1 && a < 24 && b < r) gap = Math.min(gap, a); }; for (const o of V) if (o !== v) { if (v.wait > 7 && o.ai === 'traffic') continue; chk(o.x, o.z, 1.9); } if (st.mode === 'foot') chk(P.x, P.z, 1.5);
      const scare = P.car && inp.horn && d < 34; const want = scare ? v.cruise * 1.5 : clamp((gap - 6.5) / 11) * v.cruise; v.sp = lerp(v.sp, want, dt * (want < v.sp ? 4 : 1.1)); v.wait = v.sp < .6 ? (v.wait || 0) + dt : 0; v.s += v.sp * dt;
      if (v.s > v.e.len) { v.s -= v.e.len; const nn = v.dir > 0 ? v.e.b : v.e.a, c = city.adj[nn].filter(q => q[0] !== v.e && q[0].w > 5.5); if (!c.length) { drop(v); continue; } const w = c.map(q => { const a = city.along(q[0], q[1], 2)[2]; return Math.max(.05, Math.cos(wrap(a - v.h)) + .75) * q[0].w; }); let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0; while ((r -= w[i]) > 0 && i < c.length - 1) i++; [v.e, v.dir] = c[i]; v.cruise = 7.5 + v.e.w * .45 + Math.random() * 3; }
      const [tx, tz] = city.along(v.e, v.dir, v.s + 4.5, v.e.one ? (v.e.w > 9 ? 1.9 : 0) + (scare ? 1.6 : 0) : v.e.w * .24 + (scare ? 1.4 : 0)), a = Math.atan2(-(tz - v.z), tx - v.x), dd = hyp(tx - v.x, tz - v.z); if (v.sp > .2) v.h += wrap(a - v.h) * (1 - Math.exp(-dt * (2 + v.sp * .55))); const [gx, gz] = fwd(v), sp = v.sp * (dd > 7 ? 1.25 : dd < 3 ? .75 : 1); v.vx = gx * sp; v.vz = gz * sp; v.x += v.vx * dt; v.z += v.vz * dt; v.roll *= .9; v.pitch *= .9;
    } else { const s = speed(v); if (s > .05 || Math.abs(v.spin) > .02) { const px = v.x, pz = v.z, k = Math.exp(-2.1 * dt); v.vx *= k; v.vz *= k; v.spin *= Math.exp(-2.6 * dt); v.h += v.spin * dt; v.x += v.vx * dt; v.z += v.vz * dt; solid(v, px, pz); } if (city.at(v.x, v.z) === 2) v.y = Math.max(-6, v.y - dt * 2.2); }
    pose(v);
  }
}

// ---------------------------------------------------------------- police
const SIR = ['', 'Te reportaron. Piérdete de vista', 'Vienen con todo', 'Toda la ciudad te busca'];
function wanted(n) { n = clamp(n, 0, 3); if (n > st.heat) { toast(SIR[n]); tone([700, 520, 700], .12, .1, 'square'); } st.heat = n; st.hide = 0; }
function police(dt) {
  const want = st.demo ? 0 : [0, 1, 3, 5][st.heat]; police.cd = (police.cd || 0) - dt;
  if (cops.length < want && police.cd < 0) { for (let k = 0; k < 60 && localE.length; k++) { const e = edgeNear(), m = e.P[e.P.length >> 1], d = hyp(m.x - P.x, m.y - P.z); if (d < 95 || d > 210 || e.w < 5.9) continue; const [x, z, h] = city.along(e, 1, e.len / 2); if (V.some(v => hyp(v.x - x, v.z - z) < 9)) continue; const v = spawn('police', x, z, h, 'police'); setKeep(v.m, 'police', true); v.path = []; v.re = 0; cops.push(v); police.cd = 1.1; break; } }
  let seen = false, close = 1e9;
  for (const v of [...cops]) { const d = hyp(v.x - P.x, v.z - P.z); close = Math.min(close, d); if (d > 330 || !st.heat && d > 90) { drop(v); continue; }
    if (!st.heat) { drive(v, .2, 0, 0, dt); pose(v); continue; }
    let clear = d < 120; if (clear && d > 8) for (let i = 1; i < 12; i++) if (city.at(lerp(v.x, P.x, i / 12), lerp(v.z, P.z, i / 12)) === 1) { clear = false; break; } if (clear) seen = true;
    v.re -= dt; if (clear && d < 75) v.path = [[P.x + (P.car ? P.car.vx * .35 : 0), P.z + (P.car ? P.car.vz * .35 : 0)]]; else if (v.re < 0) { v.re = 1.3 + Math.random(); v.path = city.route(v.x, v.z, P.x, P.z, v.h); }
    if (d < 7 && !P.car) drive(v, speed(v) > 1 ? -1 : 0, 0, 1, dt); else follow(v, v.path, dt, d < 12 ? .75 : .82 + st.heat * .05, clear ? 2 : 9); pose(v); }
  if (st.heat) { st.hide = seen ? 0 : st.hide + dt; if (st.hide > (st.phase === 'final' ? 1e9 : 8 + st.heat * 2)) { st.heat = 0; st.hits = 0; big('Los perdiste'); tone([392, 523, 659]); } const slow = P.car ? speed(P.car) < 2.2 : P.v < 7; st.arrest = close < (P.car ? 7 : 5.5) && slow ? st.arrest + dt : Math.max(0, st.arrest - dt * 1.6); if (st.arrest > (P.car?.type === 'diablo' ? 4.2 : 2.6)) bust(); } else st.arrest = 0;
  $('sir').classList.toggle('lose', st.hide > 1.5); police.close = close; for (const [i, l] of lights.entries()) { const v = cops[i >> 1]; l.visible = !!v && st.heat > 0; if (v) { const b = (i & 1) ? .42 : -.42, [fx, fz] = fwd(v); l.position.set(v.x - fx * .5 - fz * b, 1.92, v.z - fz * .5 + fx * b); const on = Math.sin(st.clock * 17 + i * Math.PI + (i >> 1)) > 0; l.material.opacity = on ? 1 : .12; l.scale.setScalar(on ? 1.7 : .6); } }
}
function bust() { big('Te agarraron', 2.4); play('boom', .8); st.busted++; st.heat = st.arrest = st.hits = 0; for (const c of [...cops]) drop(c); if (P.car) { if (P.car.type === 'diablo') { const c = P.car; exit(); drop(c); putBus(); } else { const c = P.car; exit(); drop(c); } } const b = st.phase === 'final' ? BUSAT : CLUES[Math.max(0, st.clue - 1)], [x, z] = city.findGround(b.x + (b === BUSAT ? 45 : 9), b.z); P.x = x; P.z = z; P.v = 0; toast('Te soltaron en ' + b.n + '. Búscate otro carro.', 4); snapCam(); save(); }

// ---------------------------------------------------------------- on foot, stealing, leaving
let bus; const putBus = () => { const e = city.nearEdge(BUSAT.x, BUSAT.z), [x, z, h] = city.along(e.e, 1, clamp(e.s, 8, e.e.len - 8), 1.6); bus = spawn('diablo', x, z, h, 'parked'); bus.fix = true; pose(bus); };
function nearest() { let b = null, bd = 4.4; for (const v of V) { if (v.y < -.4) continue; const [fx, fz] = fwd(v), dx = P.x - v.x, dz = P.z - v.z, a = clamp(dx * fx + dz * fz, -v.T.half - .8, v.T.half + .8), d = hyp(dx - fx * a, dz - fz * a); if (d < bd) { bd = d; b = v; } } return b; }
function enter(v) {
  const was = v.ai; if (v.type === 'diablo' && !['final', 'free'].includes(st.phase)) return toast('Está cerrado. Primero consigue las seis pistas.');
  if (was === 'traffic') { const [fx, fz] = fwd(v), k = peds[0]; if (k) Object.assign(k, { x: v.x + fz * 1.9, z: v.z - fx * 1.9, flee: 5, dx: fz, dz: -fx }); toast(`${v.T.name}. «${DRV[Math.random() * DRV.length | 0]}»`, 3); if (st.stolen) wanted(Math.max(1, st.heat)); } else toast(v.T.name, 2.6);
  if (was === 'police') { cops.splice(cops.indexOf(v), 1); wanted(3); } if (v.type === 'diablo') { big('¡Pa\' lante!'); play('horn', .8); wanted(3); }
  v.ai = 'player'; v.fix = false; setKeep(v.m, v.type, true); P.car = v; st.mode = 'car'; st.stolen++; man.visible = false; v.vx *= .3; v.vz *= .3; look.yaw = v.h + Math.PI; brief(); tone([180, 120], .06, .2, 'square'); save();
}
function exit() { const v = P.car; if (!v) return; const [fx, fz] = fwd(v); let q = [v.x, v.z]; for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const X = v.x + fx * a * (v.T.half + 2.4) - fz * b * (v.T.R + .9), Z = v.z + fz * a * (v.T.half + 2.4) + fx * b * (v.T.R + .9), k = city.at(X, Z); if (k === 0 || k === 3) { q = [X, Z]; break; } } v.ai = 'loose'; v.age = 0; v.fix = v.type === 'diablo'; P.car = null; st.mode = 'foot'; P.x = q[0]; P.z = q[1]; P.v = 0; P.h = v.h; man.visible = true; if (!st.demo) brief(); }
function foot(dt) {
  const m = hyp(inp.x, inp.y); let tgt = 0; if (m > .12) { const a = look.yaw + Math.PI + Math.atan2(-inp.x, -inp.y); P.h += wrap(a - P.h) * (1 - Math.exp(-dt * 11)); tgt = Math.min(1, m) * (inp.run ? 8.4 : 4.3); } P.v = lerp(P.v, tgt, 1 - Math.exp(-dt * 9));
  const dx = Math.cos(P.h) * P.v * dt, dz = -Math.sin(P.h) * P.v * dt, ok = (x, z) => { for (const [a, b] of [[.45, 0], [-.45, 0], [0, .45], [0, -.45]]) if (city.at(x + a, z + b) === 1) return false; return true; }; if (ok(P.x + dx, P.z + dz)) { P.x += dx; P.z += dz; } else if (ok(P.x + dx, P.z)) P.x += dx; else if (ok(P.x, P.z + dz)) P.z += dz;
  for (const v of V) { const [fx, fz] = fwd(v), ax = P.x - v.x, az = P.z - v.z, a = clamp(ax * fx + az * fz, -v.T.half - .7, v.T.half + .7), ox = ax - fx * a, oz = az - fz * a, d = hyp(ox, oz) || .01, r = v.T.R + .3; if (d < r && v.y > -.5) { const X = P.x + ox / d * (r - d), Z = P.z + oz / d * (r - d); if (ok(X, Z)) { P.x = X; P.z = Z; } if (speed(v) > 7 && !P.fall) { P.fall = .9; thud(.5); shake = .5; toast('¡Cuidado con el tranque!'); } } }
  if (P.fall) { P.fall -= dt; P.v *= .8; if (P.fall <= 0) P.fall = 0; }
  P.ph += P.v * dt * 2.25; man.position.set(P.x, city.at(P.x, P.z) === 3 ? .13 : .06, P.z); man.rotation.set(0, P.h, P.fall ? -Math.min(1.35, P.fall * 2.6) : 0); man.pose(P.ph, clamp(P.v / 8.4)); splash(P.x, P.z);
}
function splash(x, z) { if (city.at(x, z) !== 2) { P.sx = x; P.sz = z; return; } for (let i = 0; i < 14; i++) smoke.add(x + Math.random() * 3 - 1.5, -1, z + Math.random() * 3 - 1.5, { v: V3((Math.random() - .5) * 6, 5 + Math.random() * 5, (Math.random() - .5) * 6), g: 14, size: .8, grow: 1, alpha: .8, color: 0xe6f4f8, life: 1 }); thud(.7); const c = P.car; if (c) { exit(); if (c.type === 'diablo') { drop(c); putBus(); } } const [X, Z] = city.findGround(P.sx, P.sz); P.x = X; P.z = Z; P.v = 0; big('¡Al agua!'); snapCam(); }

// ---------------------------------------------------------------- pedestrians
function walkers(dt) {
  for (const p of peds) { const d = hyp(p.x - P.x, p.z - P.z);
    if (!p.e || d > 120 && !(p.flee > 0)) { p.e = null; for (let k = 0; k < 6 && localE.length; k++) { const e = edgeNear(), m = e.P[e.P.length >> 1], q = hyp(m.x - P.x, m.y - P.z); if (e.len < 10 || e.w > 10.5 || q > 105 || q < (st.t < .5 ? 6 : 38)) continue; p.e = e; p.dir = Math.random() < .5 ? 1 : -1; p.s = Math.random() * e.len; p.o = e.w / 2 + 1.5; p.sp = 1 + Math.random() * .7; p.flee = 0; [p.x, p.z] = city.along(e, p.dir, p.s, p.o); if (city.at(p.x, p.z) === 1) p.e = null; break; } if (!p.e) { p.x = 1e5; continue; } }
    let sp = p.sp; if (p.flee > 0) { p.flee -= dt; sp = 6.2; const X = p.x + p.dx * sp * dt, Z = p.z + p.dz * sp * dt, k = city.at(X, Z); if (k !== 1 && k !== 2) { p.x = X; p.z = Z; } else { [p.dx, p.dz] = [-p.dz, p.dx]; } p.h = Math.atan2(-p.dz, p.dx); if (p.flee <= 0) p.e = null; }
    else { p.s += sp * dt; if (p.s > p.e.len) { const n = p.dir > 0 ? p.e.b : p.e.a, c = city.adj[n].filter(q => q[0].w < 10.5); if (!c.length) { p.dir *= -1; p.s = 0; } else { [p.e, p.dir] = c[Math.random() * c.length | 0]; p.s = 0; p.o = p.e.w / 2 + 1.5; } } let [x, z, h] = city.along(p.e, p.dir, p.s, p.o); if (city.at(x, z) === 1) [x, z] = city.along(p.e, p.dir, p.s, p.e.w / 2 - .3); const k = 1 - Math.exp(-dt * 3); p.x = lerp(p.x, x, k); p.z = lerp(p.z, z, k); p.h = h; }
    if (P.car && d < 14) { const c = P.car, s = speed(c); if (s > 5) { const dx = p.x - c.x, dz = p.z - c.z, a = (dx * c.vx + dz * c.vz) / s, b = (-dx * c.vz + dz * c.vx) / s; if (a > -3 && a < 4 + s * .55 && Math.abs(b) < 3.2) { const q = b > 0 ? 1 : -1; p.dx = -c.vz / s * q; p.dz = c.vx / s * q; if (!(p.flee > 0) && d < 11 && !st.demo) toast('«' + SAY[Math.random() * SAY.length | 0] + '»', 1.6); p.flee = Math.max(p.flee, 1.1); if (Math.abs(b) < 1.7 && a < 4) { p.x += p.dx * 9 * dt; p.z += p.dz * 9 * dt; } } } } p.ph = (p.ph || 0) + sp * dt * 3.1; p.amp = sp > 3 ? 1.3 : .75; }
  const T = walkers.o ||= new THREE.Object3D(); people.forEach((L, k) => { for (let i = 0; i < L.n; i++) { const p = peds[k * L.n + i]; T.position.set(p.x, .06, p.z); T.rotation.y = p.h || 0; T.updateMatrix(); L.o.setMatrixAt(i, T.matrix); L.p.setXY(i, p.ph || 0, p.amp || 0); } L.o.instanceMatrix.needsUpdate = L.p.needsUpdate = true; });
}

// ---------------------------------------------------------------- clues
const target = () => st.phase === 'final' ? P.car?.type === 'diablo' ? END : bus || BUSAT : CLUES[st.clue];
function placeClue() { const c = CLUES[st.clue]; if (!c) return clue.visible = false; const [x, z] = city.findGround(c.x, c.z); c.px = x; c.pz = z; clue.visible = true; clue.position.set(x, 0, z); const a = st.clue * 2.4, k = c.r * .45; c.zx = x + Math.cos(a) * k; c.zz = z + Math.sin(a) * k; placeClue.r = 0; brief(); }
function brief() { if (st.phase !== 'final' && !CLUES[st.clue]) return; const f = st.phase === 'final', b = P.car?.type === 'diablo'; $('ncount').textContent = f ? 'Última jugada' : `Pista ${st.clue + 1} de ${CLUES.length}`; $('riddle').textContent = !f ? CLUES[st.clue].t : b ? 'Llévalo por la Cinta Costera hasta los rascacielos. No frenes por nadie.' : 'Lo único que nunca perdió el color te espera en la 5 de Mayo. Róbatelo.'; }
function hunts(dt) {
  for (const [i, m] of canM.entries()) { if (!m.visible) continue; const D = hyp(m.position.x - P.x, m.position.z - P.z); m.rotation.y += dt * 2; m.position.y = .5 + Math.sin(st.clock * 2 + i) * .12; if (D < 3.2) { m.visible = false; st.cans.add(i); grow(m.position.x, m.position.z, 85, 70); paintSplash(m.position); tone([523, 784, 1046], .08); toast(`Lata de pintura ${st.cans.size} de ${CANS.length}`); save(); } }
  const c = target(); if (!c) return; const f = st.phase === 'final', tx = f ? c.x : c.px, tz = f ? c.z : c.pz, d = hyp(P.x - tx, P.z - tz), k = f ? clamp(1 - d / 1900) : clamp(1 - d / 420); $('heat').firstElementChild.style.clipPath = `inset(0 ${100 - k * 100}% 0 0)`; $('heatw').textContent = f ? `${Math.round(d)} m` : d < 22 ? '¡Te quemas!' : d < 75 ? 'Caliente' : d < 190 ? 'Tibio' : d < 420 ? 'Frío' : `Congelado, a ${(d / 1000).toFixed(1)} km`;
  if (!f) { clue.tick(st.clock, clamp((95 - d) / 40, 0, 1)); clue.visible = d < 110; if (d < (P.car ? 4.2 : 2.6)) found(); } else if (P.car?.type === 'diablo' && d < 26) finale();
}
const paintSplash = p => { for (let i = 0; i < 26; i++) smoke.add(p.x, 1.2, p.z, { v: V3((Math.random() - .5) * 13, 4 + Math.random() * 8, (Math.random() - .5) * 13), g: 15, size: .5, grow: .7, alpha: .95, color: [0xe01019, 0xffd400, 0x12b5a5, 0x0b3fd1, 0xff7a00][i % 5], life: 1.3 }); };
function found() { const c = CLUES[st.clue]; paintSplash(clue.position); grow(c.px, c.pz, 430, 90); st.clue++; play('boom', .9); tone([523, 659, 784, 1046], .12, .2); big(c.n, 2.3); shake = .5; if (st.clue >= CLUES.length) { st.phase = 'final'; clue.visible = false; brief(); } else placeClue(); save(); }
function finale() { st.phase = 'end'; st.done = true; st.heat = 0; circ = circ.slice(-MAXC + 1); grow(P.x, P.z, 9000, 230); play('boom', 1); play('horn', .7); tone([392, 523, 659, 784, 1046], .2, .22); big('¡Volvió el color!', 4); st.endT = 0; for (const c of [...cops]) { c.ai = 'loose'; cops.splice(cops.indexOf(c), 1); } save(); }

// ---------------------------------------------------------------- camera
const C = { p: V3(), t: V3(), fov: 62 }; let snap = true; const snapCam = () => { snap = true; };
function camera(dt) {
  const c = P.car, tx = P.x, tz = P.z, s = c ? speed(c) : P.v; look.t -= dt; if (c && look.t < 0 && s > 2) { const [fx, fz] = fwd(c), mvd = Math.atan2(-c.vz, c.vx), a = (c.vx * fx + c.vz * fz) > 1 ? c.h + clamp(wrap(mvd - c.h), -.7, .7) * .5 : c.h; look.yaw += wrap(a + Math.PI - look.yaw) * (1 - Math.exp(-dt * 3.4)); look.pitch = lerp(look.pitch, (c.type === 'diablo' ? .26 : .2) + (st.heat ? .1 : 0), dt * 2); } else if (!c && look.t < -1 && P.v > 2 && Math.abs(inp.x) > .15) look.yaw += wrap(P.h + Math.PI - look.yaw) * (1 - Math.exp(-dt * .8));
  if (st.phase === 'end') { st.endT += dt; look.yaw += dt * .16; look.pitch = lerp(look.pitch, .3, dt); } const big_ = c?.type === 'diablo', D = st.phase === 'end' ? 17 + Math.min(50, st.endT * 5) : c ? (big_ ? 13.5 : 7.4) + s * .045 : 4.3, H = c ? (big_ ? 2.6 : 1.3) : 1.62, cp = Math.cos(look.pitch), dx = Math.cos(look.yaw) * cp, dz = -Math.sin(look.yaw) * cp, dy = Math.sin(look.pitch);
  let r = D; if (st.phase !== 'end') for (let q = 1; q <= D; q += .5) if (city.at(tx + dx * (q + .7), tz + dz * (q + .7)) === 1 && H + dy * q < 9) { r = Math.max(1.5, q - .4); break; } C.r = snap ? r : r < C.r ? lerp(C.r, r, 1 - Math.exp(-dt * 14)) : lerp(C.r, r, 1 - Math.exp(-dt * 2.6)); const sho = c ? 0 : .42;
  const px = tx + dx * C.r + dz * -sho, py = Math.max(.45, H + dy * C.r + .1), pz = tz + dz * C.r + dx * sho; C.p.set(px, py, pz); C.t.set(tx - dx * 6 + dz * -sho, H - dy * 6 + (c ? .5 : .1), tz - dz * 6 + dx * sho); if (c) { C.t.y = H + .55; C.t.x = tx - dx * 4; C.t.z = tz - dz * 4; }
  shake = Math.max(0, shake - dt * 1.9); const k = shake * shake * .55 + clamp((s - 30) / 60) * .03, n = st.clock * 38; cam.position.copy(C.p); cam.position.x += Math.sin(n) * k; cam.position.y += Math.sin(n * 1.31 + 1) * k; cam.lookAt(C.t); C.fov = lerp(C.fov, 60 + (c ? clamp(s / 45) * 24 : inp.run ? 5 : 0), 1 - Math.exp(-dt * 4)); const wide = cam.aspect < 1 ? 14 : 0; cam.fov = C.fov + wide; cam.updateProjectionMatrix(); snap = false;
}

// ---------------------------------------------------------------- film replay: the last seconds, shot again with film cameras
const REC = []; let recT = 0, rp = null;
function record(dt) { recT += dt; if (recT < 1 / 20) return; recT = 0; REC.push({ t: st.clock, p: [P.x, P.z, P.h, P.car ? P.car.id : 0, P.ph, P.v], v: V.filter(v => near(v, 130)).map(v => [v.id, v.x, v.z, v.h, v.roll, v.pitch, v.type, v.ai === 'player' || v.ai === 'police' || v.type === 'diablo', v.y]) }); if (REC.length > 420) REC.shift(); }
function replay(fin) { if (rp || !st.on || REC.length < 60) return; const a = REC[0].t, b = REC[REC.length - 1].t; rp = { t: a, end: b, shot: -1, next: a, pool: new Map(), i: 0, fin }; for (const v of V) v.m.visible = false; document.body.classList.add('cine'); for (const l of lights) l.visible = false; clue.visible = false; }
function endReplay() { for (const m of rp.pool.values()) scene.remove(m); for (const v of V) v.m.visible = true; man.visible = !P.car; document.body.classList.remove('cine'); const f = rp.fin; rp = null; snapCam(); if (f) ending(); }
addEventListener('pointerdown', () => { if (rp && rp.t > REC[0].t + .6) rp.end = rp.t; }, true);
function filmStep(dt) {
  const S = rp.kind === 1 ? .55 : 1; rp.t += dt * S; if (rp.t >= rp.end) return endReplay(); while (rp.i < REC.length - 2 && REC[rp.i + 1].t < rp.t) rp.i++; const a = REC[rp.i], b = REC[rp.i + 1], k = clamp((rp.t - a.t) / (b.t - a.t || 1)), jump = hyp(b.p[0] - a.p[0], b.p[1] - a.p[1]) > 9, x = jump ? b.p[0] : lerp(a.p[0], b.p[0], k), z = jump ? b.p[1] : lerp(a.p[1], b.p[1], k), h = a.p[2] + wrap(b.p[2] - a.p[2]) * k, car = b.p[3];
  const B = new Map(b.v.map(v => [v[0], v])), seen = new Set(); let me = null; for (const v of a.v) { const w = B.get(v[0]) || v; let m = rp.pool.get(v[0]); if (!m) { m = vehicleMesh(v[6], v[7]); scene.add(m); rp.pool.set(v[0], m); } setKeep(m, v[6], w[7]); m.visible = true; seen.add(v[0]); m.position.set(lerp(v[1], w[1], k), v[8], lerp(v[2], w[2], k)); m.rotation.set(lerp(v[4], w[4], k), v[3] + wrap(w[3] - v[3]) * k, -lerp(v[5], w[5], k)); if (v[0] === car) me = m; } for (const [i, m] of rp.pool) if (!seen.has(i)) m.visible = false;
  man.visible = !car; if (!car) { man.position.set(x, .1, z); man.rotation.set(0, h, 0); man.pose(lerp(a.p[4], b.p[4], k), clamp(a.p[5] / 8.4)); } const H = me ? me.rotation.y : h, fx = Math.cos(H), fz = -Math.sin(H), rx = -fz, rz = fx, Q = car && me && a.v.find(v => v[0] === car)?.[6] === 'diablo' ? 1.9 : car ? 1 : .55;
  if (rp.t >= rp.next) { rp.shot++; rp.kind = car ? [3, 1, 0, 2, 4][rp.shot % 5] : [2, 1, 0][rp.shot % 3]; rp.next = rp.t + [3.2, 2.1, 3.4, 3, 3.2][rp.kind]; rp.t0 = rp.t; const F = REC[Math.min(REC.length - 1, rp.i + 22)]; let best = null; for (const s of [6, -6, 4.5, -4.5, 8, -8, 3]) { const d = Math.atan2(F.p[1] - z, F.p[0] - x), X = F.p[0] - Math.sin(d) * s, Z = F.p[1] + Math.cos(d) * s; if (city.at(X, Z) !== 1) { best = [X, Z]; break; } } rp.tri = best || [x + rx * 5, z + rz * 5]; rp.a = Math.random() * 6; }
  const u = rp.t - rp.t0; let p, t = V3(x, .9 * Math.min(1.6, Q + .2), z), f = 40; const offs = (a, b, y) => V3(x + fx * a + rx * b, y, z + fz * a + rz * b);
  if (rp.kind === 0) { p = offs(-6.5 * Q + u * 1.2, 2.6 * Q, .55 + u * .15); f = 58; } else if (rp.kind === 1) { p = V3(rp.tri[0], .75, rp.tri[1]); f = clamp(520 / (hyp(p.x - x, p.z - z) + 4), 20, 66); } else if (rp.kind === 2) { const A_ = rp.a + u * .42; p = V3(x + Math.cos(A_) * 15 * Q, 7 * Q + u, z + Math.sin(A_) * 15 * Q); f = 52; } else if (rp.kind === 3) { p = offs(4.8 * Q - u * .5, -2.3 * Q, .6); t = offs(-.6, 0, .85 * Q); f = 60; } else { p = V3(x + Math.cos(rp.a) * 46, 58, z + Math.sin(rp.a) * 46); f = 24; }
  for (let g = 0; g < 14 && p.y < 9 && city.at(p.x, p.z) === 1; g++) { p.x = lerp(p.x, x, .16); p.z = lerp(p.z, z, .16); p.y += .22; } cam.position.copy(p); cam.position.y += Math.sin(st.clock * 9) * .012; cam.lookAt(t); cam.fov = f + (cam.aspect < 1 ? 12 : 0); cam.updateProjectionMatrix(); rp.x = x; rp.z = z;
}

// ---------------------------------------------------------------- HUD
const mm = $('mm').getContext('2d'); let rt = [], rtT = 0;
function hud(dt) {
  hud.k = (hud.k || 0) + 1; for (const f of [toast, big]) if (f.t > 0 && (f.t -= dt) <= 0) f === toast ? $('toast').style.opacity = 0 : $('big').classList.remove('on');
  [...$('sir').children].forEach((e, i) => e.classList.toggle('on', i < st.heat)); $('bust').style.opacity = st.arrest > .25 ? 1 : 0; $('bust').firstElementChild.style.width = Math.min(1, st.arrest / (P.car?.type === 'diablo' ? 4.2 : 2.6)) * 100 + '%'; const s = P.car ? speed(P.car) : P.v; $('speed').firstElementChild.textContent = Math.round(s * 3.6); $('speed').lastElementChild.textContent = P.car ? P.car.T.name : ''; $('speed').hidden = !P.car; $('cans').textContent = `Latas ${st.cans.size}/${CANS.length}`;
  const v = P.car ? null : nearest(), can = !!v || P.car; $('act').hidden = !v; if (v) $('act').textContent = `E · ${v.type === 'diablo' && st.phase !== 'final' ? 'Cerrado' : v.ai === 'loose' || v.ai === 'parked' ? 'Subirte' : 'Robar'}: ${v.T.name}`; $('buse').classList.toggle('ok', can); $('buse').textContent = P.car ? 'Bajar' : 'Robar'; $('brun').textContent = P.car ? 'Turbo' : 'Correr';
  if (hud.k % 3) return; rtT -= dt * 3; const c = target(), f = st.phase === 'final'; if (c && rtT < 0) { rtT = 1; rt = city.route(P.x, P.z, f ? c.x : c.zx, f ? c.z : c.zz, P.car && speed(P.car) > 2 ? P.car.h : undefined); }
  const W = 300, z = P.car ? 1.15 : 1.9, S = city.mapScale, a = look.yaw + Math.PI; mm.save(); mm.fillStyle = '#1b3a48'; mm.fillRect(0, 0, W, W); mm.translate(W / 2, W / 2 + 26); mm.rotate(a - Math.PI / 2); mm.scale(z, z); mm.save(); mm.translate(-P.x, -P.z); mm.imageSmoothingEnabled = true; const vw = 190 / z + 30, sx = clamp((P.x - vw - city.X0) / S, 0, city.map.width - 1), sy = clamp((P.z - vw - city.Z0) / S, 0, city.map.height - 1), sw = Math.min(city.map.width - sx, vw * 2 / S), sh = Math.min(city.map.height - sy, vw * 2 / S); mm.drawImage(city.map, sx, sy, sw, sh, city.X0 + sx * S, city.Z0 + sy * S, sw * S, sh * S);
  if (c) { if (!f) { mm.fillStyle = 'rgba(255,212,0,.3)'; mm.beginPath(); mm.arc(c.zx, c.zz, c.r, 0, 7); mm.fill(); } if (hyp(P.x - (f ? c.x : c.zx), P.z - (f ? c.z : c.zz)) > (f ? 0 : c.r)) { mm.strokeStyle = '#ffd400'; mm.lineWidth = 5; mm.lineJoin = 'round'; mm.beginPath(); mm.moveTo(P.x, P.z); for (const p of rt) mm.lineTo(p[0], p[1]); mm.stroke(); } }
  const dot = (x, y, c, r) => { mm.fillStyle = c; mm.beginPath(); mm.arc(x, y, r / z, 0, 7); mm.fill(); }; for (const k of cops) dot(k.x, k.z, Math.sin(st.clock * 12) > 0 ? '#ff2a2a' : '#3b7bff', 8); for (const m of canM) if (m.visible && near(m.position, 260)) dot(m.position.x, m.position.z, '#12b5a5', 6); if (f && c) dot(c.x, c.z, '#e01019', 11); mm.restore(); mm.restore();
  mm.save(); mm.translate(W / 2, W / 2 + 26); mm.rotate(a - (P.car ? P.car.h : P.h)); mm.fillStyle = '#fff'; mm.strokeStyle = '#0c0d10'; mm.lineWidth = 3; mm.beginPath(); mm.moveTo(0, -15); mm.lineTo(10, 11); mm.lineTo(0, 5); mm.lineTo(-10, 11); mm.closePath(); mm.stroke(); mm.fill(); mm.restore();
}
function sound(dt) {
  if (!A.c || !A.eng) return; const T = A.c.currentTime, set = (g, v, k = .12) => g && g.gain.setTargetAtTime(v, T, k), c = P.car, s = c ? speed(c) : 0, live = st.on && !rp && !st.paused; const bu = c?.type === 'diablo', gear = s < 9 ? s / 9 : s < 20 ? (s - 9) / 13 : (s - 20) / 26, rpm = 48 + gear * 78 + (inp.y < -.1 ? 14 : 0);
  set(A.eng, live && c && !bu ? .05 + (inp.y < -.1 ? .035 : 0) : 0); A.o1.frequency.setTargetAtTime(rpm, T, .06); A.o2.frequency.setTargetAtTime(rpm * .502, T, .06); A.lp.frequency.setTargetAtTime(240 + s * 16 + (inp.y < -.1 ? 260 : 0), T, .1); set(A.g_diesel, live && bu ? .55 : 0); A.s_diesel?.playbackRate.setTargetAtTime(.8 + s * .022, T, .1);
  set(A.skid, live && c && (c.slip > 4) ? Math.min(.12, c.slip * .012) : 0, .05); set(A.g_city, live ? c ? .12 : .4 : .1, .4); set(A.g_music, c || rp || st.done ? .4 : .1, .7); A.os.frequency.setTargetAtTime(Math.sin(st.clock * 4.2) > 0 ? 960 : 700, T, .09); set(A.sir, live && st.heat ? clamp(1 - police.close / 190) * .055 : 0, .15);
}

// ---------------------------------------------------------------- main loop
function tick(dt) {
  st.t += dt; st.clock += dt; inp.x = clamp((key.r || 0) - (key.l || 0) + stick.x, -1, 1); inp.y = clamp((key.d || 0) - (key.u || 0) + stick.y, -1, 1); inp.run = key.run || (!P.car && hyp(stick.x, stick.y) > .93); inp.hand = key.hand; if (key.horn && !inp.horn && P.car) play('horn', P.car.type === 'diablo' ? .8 : .45, P.car.type === 'diablo' ? 1 : 1.35); inp.horn = key.horn;
  if (st.auto) st.auto(dt);
  if (use) { use = false; if (P.car) { if (st.phase !== 'end' && speed(P.car) < 9) exit(); else toast('Frena primero'); } else { const v = nearest(); if (v) enter(v); } }
  if (P.car) { const c = P.car; let hit = 0; if (st.demo) hit = follow(c, st.path, dt, .5); else if (st.phase === 'end') hit = drive(c, speed(c) > .5 ? -.6 : 0, 0, 0, dt); else { const thr = stick.id !== null ? (stick.y < .45 ? clamp(hyp(stick.x, stick.y) * 1.15) : -1) : -inp.y; hit = drive(c, thr, inp.x, inp.hand, dt, inp.run ? 1.28 : 1); if (inp.run && thr > 0) c.vx += fwd(c)[0] * 5 * dt, c.vz += fwd(c)[1] * 5 * dt; } if (hit > 3.5) crash(hit); P.x = c.x; P.z = c.z; if (c.slip > 4.5 && city.at(c.x, c.z) !== 2) { const [fx, fz] = fwd(c); for (const q of [-.8, .8]) smoke.add(c.x - fx * c.T.half - fz * q, .25, c.z - fz * c.T.half + fx * q, { alpha: .3 }); } pose(c); if (!st.demo) splash(P.x, P.z); } else foot(dt);
  locals(dt); traffic(dt); police(dt); pairs(); walkers(dt); if (!st.demo && st.phase !== 'end') hunts(dt); smoke.tick(dt); record(dt);
  if (st.phase === 'end' && st.endT > 15 && !st.endShown) { st.endShown = true; ending(); }
}
let last = 0, slow = 0, fast = 0, px = 1e9, pz = 1e9; const fps = { n: 0, t: 0, v: 0 };
function view(dt) {
  if (!rp) camera(dt); circles(dt); U.uTime.value = st.clock; city.sky.position.copy(cam.position); const x = rp ? rp.x ?? P.x : P.x, z = rp ? rp.z ?? P.z : P.z; if (hyp(x - px, z - pz) > 18) { px = x; pz = z; city.plants(x, z); }
  const r = st.phase === 'end' ? 170 : P.car || st.demo ? 95 : 58, S = sun.shadow.camera; if (S.right !== r) { S.left = S.bottom = -r; S.right = S.top = r; S.near = 1; S.far = 900; S.updateProjectionMatrix(); } const g = r * 2 / sun.shadow.mapSize.x * 4, d = V3().subVectors(C.t, cam.position).setY(0).normalize(), cx = Math.round((x + d.x * r * .45) / g) * g, cz = Math.round((z + d.z * r * .45) / g) * g; sun.target.position.set(cx, 0, cz); sun.position.set(cx, 0, cz).addScaledVector(U.uSun.value, 420); R.render(scene, cam);
}
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (qs.has('manual')) return; if (rp) { st.clock += dt; filmStep(dt); if (rp || !st.paused) view(dt); } else if (!st.paused) { const n = dt > .026 ? 2 : 1; for (let i = 0; i < n; i++) tick(dt / n); view(dt); if (st.on) hud(dt); } sound(dt);
  fps.n++; fps.t += dt; if (fps.t > 1) { fps.v = fps.n / fps.t; fps.n = fps.t = 0; if (!st.paused && !qs.has('pr')) { if (fps.v < 44) { slow++; fast = 0; } else { slow = 0; } if (slow > 2 && pr > .8) { pr = Math.max(.8, pr - .25); slow = 0; size(); } else if (slow > 5 && R.shadowMap.enabled && fps.v < 28) { R.shadowMap.enabled = false; sun.castShadow = false; slow = 0; } } }
}
const panel = (h, p, dl, a, fa, b, fb) => { const e = $('panel'); e.querySelector('h2').textContent = h; e.querySelector('p').textContent = p; e.querySelector('dl').replaceChildren(...dl.map(([k, v]) => { const d = document.createElement('div'), t = document.createElement('dt'), w = document.createElement('dd'); t.textContent = k; w.textContent = v; d.append(t, w); return d; })); $('p1').textContent = a; $('p2').textContent = b; $('p1').onclick = () => { e.hidden = true; fa(); }; $('p2').onclick = () => { e.hidden = true; fb(); }; e.hidden = false; };
const clockT = () => `${Math.floor(st.t / 60)}:${String(Math.floor(st.t % 60)).padStart(2, '0')}`;
function pause() { if (!st.on || rp || !$('panel').hidden) return; st.paused = true; panel('Pausa', 'La partida se guarda sola en este dispositivo.', [['Tiempo', clockT()], ['Pistas', `${st.clue}/6`], ['Latas', `${st.cans.size}/${CANS.length}`]], 'Seguir', () => { st.paused = false; }, 'Empezar de nuevo', () => { st.paused = false; begin(null); }); }
function ending() { panel('Volvió el color', 'Devolviste cada esquina a su sitio. La ciudad es tuya: sigue rodando o mira la fuga otra vez.', [['Tiempo', clockT()], ['Carros', st.stolen], ['Latas', `${st.cans.size}/${CANS.length}`], ['Te agarraron', st.busted]], 'Ver la repetición', () => replay(true), 'Seguir en la ciudad', () => { st.phase = 'free'; snapCam(); $('note').hidden = true; }); }
$('pause').onclick = pause; $('cine').onclick = () => { if (REC.length < 60) toast('Haz algo primero y luego lo ves en cine'); else replay(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (st.on && !st.done) pause(); A.c?.suspend(); } else A.c?.resume(); });

function begin(s) {
  leT = 0; toast('', .01); audio(); $('menu').hidden = true; $('hud').hidden = false; $('note').hidden = false; for (const v of [...V]) drop(v); cops = []; P.car = null; REC.length = 0; circ = []; U.uN.value = 0; for (const p of peds) p.e = null;
  Object.assign(st, { on: true, demo: false, mode: 'foot', t: 0, clue: 0, cans: new Set(), stolen: 0, busted: 0, heat: 0, hide: 0, arrest: 0, hits: 0, phase: 'hunt', done: false, endShown: false, endT: 0 }); if (s) { st.clue = Math.min(6, s.clue || 0); st.cans = new Set(s.cans || []); st.t = s.t || .6; st.stolen = s.stolen || 0; st.busted = s.busted || 0; }
  for (let i = 0; i < st.clue; i++) { const [x, z] = city.findGround(CLUES[i].x, CLUES[i].z); circ.push({ x, z, r: 429, R: 430, sp: 90 }); } canM.forEach((m, i) => { m.visible = !st.cans.has(i); if (!m.visible && circ.length < MAXC - 1) circ.push({ x: m.position.x, z: m.position.z, r: 84, R: 85, sp: 90 }); });
  const at = st.clue ? CLUES[st.clue - 1] : { x: -262, z: 1748 }, [x, z] = city.findGround(at.x, at.z); Object.assign(P, { x, z, h: -.8, v: 0, sx: x, sz: z, fall: 0 }); man.visible = true; look.yaw = P.h + Math.PI; look.pitch = .16; look.t = 0;
  if (st.clue >= 6) st.phase = 'final'; putBus(); for (const [i, t] of ['sportO', 'pickR', 'taxi'].entries()) { const e = city.nearEdge(x - 24 - i * 34, z - 18 - i * 22), q = city.along(e.e, 1, clamp(e.s, 3, e.e.len - 3), e.e.w / 2 - 1.2), v = spawn(t, q[0], q[1], q[2], 'parked'); v.age = -400; if (V.some(o => o !== v && hyp(o.x - v.x, o.z - v.z) < 6)) drop(v); }
  st.phase === 'final' ? brief() : placeClue(); snapCam(); px = 1e9; if (!s) { big('Todo gris', 2); setTimeout(() => toast('Tu primera pista está cerca. Sigue la columna de luz.', 4), 2200); }
}

(async () => {
  const step = async s => { $('load').lastElementChild.textContent = s; await new Promise(r => setTimeout(r, 16)); }; let bar = 0; const B = v => { bar = Math.max(bar, v); $('load').firstElementChild.style.width = bar * 100 + '%'; };
  try {
    const r = await fetch('data/city.json'); if (!r.ok) throw new Error('No se pudo leer el mapa'); const rd = r.body?.getReader(); let txt; if (rd) { const L = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; L.push(value); n += value.length; B(n / 1.3e6 * .5); await step(`Bajando el mapa, ${(n / 1e6).toFixed(1)} MB`); } txt = await new Blob(L).text(); } else txt = await r.text();
    await Promise.race([document.fonts.load('40px Lobster').then(() => document.fonts.load('40px Bangers')), new Promise(r => setTimeout(r, 2500))]).catch(() => { }); let i = 0; city = await buildCity(scene, JSON.parse(txt), async s => { B(.55 + .1 * i++); await step(s); }); initActors();
    man = hero(); scene.add(man); people = crowd(scene, touch ? 8 : 13); peds = people.flatMap(L => Array.from({ length: L.n }, () => ({ x: 1e5, z: 0 }))); smoke = puffs(scene); clue = clueMesh(); clue.visible = false; scene.add(clue); canM = CANS.map(([x, z]) => { const m = canMesh(), p = city.findGround(x, z); m.scale.setScalar(1.7); m.position.set(p[0], .5, p[1]); scene.add(m); return m; });
    lights = Array.from({ length: 10 }, (_, i) => { const s = new THREE.Sprite(smoke.add && new THREE.SpriteMaterial({ map: scene.children.find(o => o.isSprite).material.map, color: i & 1 ? 0x2a62ff : 0xff1515, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; scene.add(s); return s; });
    // the menu is the live game: a car cruising the bay avenue by itself, painting as it goes
    { const a = city.nearEdge(-560, 470), q = city.along(a.e, 1, a.s, 0); P.x = q[0]; P.z = q[1]; const v = spawn('sportO', q[0], q[1], q[2], 'player'); setKeep(v.m, v.type, true); P.car = v; man.visible = false; look.yaw = v.h + 2.6; look.pitch = .12; st.path = city.route(v.x, v.z, 1180, -930); grow(v.x + 120, v.z - 60, 260, 40); }
    B(1); $('load').hidden = true; $('go').hidden = false; const s = load(); if (s && s.clue > 0) $('cont').hidden = false; $('play').onclick = () => begin(null); $('cont').onclick = () => begin(load()); window.ready = true;
  } catch (e) { console.error(e); $('load').lastElementChild.textContent = 'No se pudo abrir la ciudad: ' + e.message; }
  requestAnimationFrame(loop);
})();
window.G = { st, P, V, get cops() { return cops; }, get city() { return city; }, get rp() { return rp; }, cam, look, key, CLUES, END, BUSAT, tick, view, hud, begin, enter, exit, wanted, follow, replay, filmStep, REC, fps, R, nearest, scene, grow, circles, press: () => { use = true; } };
