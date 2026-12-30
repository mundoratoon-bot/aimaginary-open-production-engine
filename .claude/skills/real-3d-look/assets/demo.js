// Test scene for look.js: two planted towers on a bay, in metres.
// ?steps=1,2,3 turns on those steps (default: all). ?t=seconds sets the time.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EXRLoader } from 'three/addons/loaders/EXRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as look from './look.js';

const query = new URLSearchParams(location.search);
const on = new Set((query.get('steps') ?? '1,2,3,4,5,6,7,8,9,10,12').split(',').map(Number));
const W = innerWidth, H = innerHeight, rnd = look.random(4);
const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
renderer.setSize(W, H);
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, W / H, 1, 6000);
const flying = query.has('fly');
const place = (t) => { // slow push-in
  camera.position.set(-70 + t * 3, 26 + t * 0.5, 235 - t * 5);
  camera.lookAt(6, 57, 0); camera.updateMatrixWorld();
};
place(0);

// Ground: a headland whose shore curves around the towers.
const groundAt = (x, z) => {
  const shore = 24 + 16 * Math.sin(x * 0.02 + 1) + 7 * Math.sin(x * 0.06) - Math.max(0, Math.abs(x) - 150) * 0.12;
  const inland = shore - z;
  return Math.max(-14, Math.min(3 + Math.max(0, inland - 60) * 0.02, inland * 0.22)) + (inland > 70 ? 5 * Math.sin(x * 0.012) * Math.sin(z * 0.013) : 0);
};
const flat = (color) => new THREE.MeshLambertMaterial({ color });
const pbr = (color, maps, extra = {}) => {
  if (!on.has(4)) return flat(color);
  const { normalMap, ...rest } = maps;
  return new THREE.MeshStandardMaterial({ ...rest, ...(on.has(5) && { normalMap }), ...extra });
};
const stone = look.surface(look.noiseField(512, { cells: 6, seed: 3 }), { dark: '#a59683', light: '#e6dccb', relief: 5, tileMetres: 2 });
const soil = look.surface(look.noiseField(512, { cells: 5, octaves: 6, seed: 9 }), { dark: '#2f3d1c', light: '#7c7d48', relief: 7, tileMetres: 14 });

const land = new THREE.PlaneGeometry(1600, 1100, 320, 220).rotateX(-Math.PI / 2).translate(0, 0, -480);
{
  const p = land.attributes.position, uv = land.attributes.uv;
  for (let i = 0; i < p.count; i++) { p.setY(i, groundAt(p.getX(i), p.getZ(i))); uv.setXY(i, p.getX(i), p.getZ(i)); }
  land.computeVertexNormals();
}
scene.add(new THREE.Mesh(land, pbr('#3aa335', soil)));

// Towers: stone slabs, glass panes one by one, one window in five lit.
const slabs = [], panes = [], lit = [];
function tower(cx, cz, height, base, bays) {
  const floors = Math.round(height / 4), y0 = groundAt(cx, cz);
  const radius = (k) => base * (0.78 + 0.55 * (k - 0.45) ** 2 * 2);
  for (let f = 0; f <= floors; f++) {
    const r = radius(f / floors), y = y0 + f * 4;
    const slab = new THREE.CylinderGeometry(r + 1.7, r + 1.5, 0.55, 40).translate(cx, y, cz);
    const p = slab.attributes.position, uv = slab.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + p.getZ(i), p.getY(i) + p.getZ(i)); // metres
    slabs.push(slab);
    if (f === floors) continue;
    const width = 2 * r * Math.tan(Math.PI / bays) * 0.95;
    for (let b = 0; b < bays; b++) {
      const a = (b / bays) * 2 * Math.PI;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
      if (on.has(9)) q.multiply(look.paneTilt(rnd));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(cx + Math.sin(a) * r, y + 2, cz + Math.cos(a) * r), q, new THREE.Vector3(width, 3.4, 1));
      (rnd() < 0.2 ? lit : panes).push(m);
    }
  }
}
tower(-21, -8, 132, 17, 30); tower(23, -8, 112, 17, 30);
slabs.push(new THREE.BoxGeometry(14, 1.2, 8).translate(1, 104, -8));
for (let i = 0; i < 16; i++) tower(-420 + i * 58 + rnd() * 20, -330 - rnd() * 330, 40 + rnd() * 75, 11 + rnd() * 6, 14);
scene.add(new THREE.Mesh(mergeGeometries(slabs.map((g) => g.index ? g : g)), pbr('#e8e2d6', stone)));
for (const [list, glow] of [[panes, 0], [lit, 1]]) {
  const mat = on.has(9) ? look.glassMaterial(undefined, glow ? { emissive: '#ffa24a', emissiveIntensity: 0.1 } : {})
    : flat('#5b6672');
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, list.length);
  list.forEach((m, i) => mesh.setMatrixAt(i, m)); scene.add(mesh);
}

const cutouts = [];
// Trees: crossed leaf cards on a trunk, one instanced draw call each.
{
  const c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), g = c.getContext('2d');
  for (let i = 0; i < 190; i++) {
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 100, s = 90 + rnd() * 165;
    g.fillStyle = `rgb(${s * 0.78},${s},${s * 0.5})`;
    g.beginPath(); g.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 17, 7, rnd() * 3.14, 0, 6.283); g.fill();
  }
  const leaves = new THREE.CanvasTexture(c); leaves.colorSpace = THREE.SRGBColorSpace; leaves.anisotropy = 8;
  const cards = [];
  for (let i = 0; i < 70; i++) {
    const d = new THREE.Vector3(rnd() * 2 - 1, rnd() * 1.6 - 0.6, rnd() * 2 - 1).normalize().multiplyScalar(0.55 + rnd() * 0.45);
    const card = new THREE.PlaneGeometry(0.95, 0.95).rotateX(rnd() * 3).rotateY(rnd() * 6).translate(d.x * 0.8, 1.35 + d.y * 0.62, d.z * 0.8);
    const n = card.attributes.normal; // round normals: light the crown as one volume
    for (let k = 0; k < 4; k++) n.setXYZ(k, d.x, d.y + 0.35, d.z);
    cards.push(card);
  }
  const crown = mergeGeometries(cards), trunk = new THREE.CylinderGeometry(0.06, 0.11, 1.2, 7).translate(0, 0.55, 0);
  const spots = [];
  while (spots.length < 2600) {
    const near = spots.length < 700, x = (rnd() - 0.5) * (near ? 320 : 1200), z = 42 - rnd() * (near ? 190 : 640), y = groundAt(x, z);
    if (y > 0.9 && Math.hypot(x - 1, z - 4) > 14 && !(Math.abs(x) < 46 && z > -34 && z < 40)) spots.push([x, y, z, 5 + rnd() * 5]);
  }
  const alpha = { alphaMap: null, side: THREE.DoubleSide };
  const leaf = on.has(4) ? new THREE.MeshStandardMaterial({ map: leaves, alphaTest: 0.5, color: '#a9b584', roughness: 0.8, ...alpha })
    : Object.assign(flat('#2fae2a'), { map: null, side: THREE.DoubleSide });
  for (const [geo, mat] of [[crown, leaf], [trunk, pbr('#7a4a22', stone, { color: '#6b4c33' })]]) {
    const mesh = new THREE.InstancedMesh(geo, mat, spots.length), o = new THREE.Object3D(), turn = look.random(2);
    spots.forEach(([x, y, z, s], i) => {
      o.position.set(x, y - 0.3, z); o.scale.set(s, s * (0.85 + turn() * 0.4), s); o.rotation.y = turn() * 6.283; o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, new THREE.Color().setHSL(0.22 + turn() * 0.06, 0.25, 0.62 + turn() * 0.3));
    });
    if (!on.has(4)) mesh.instanceColor = null;
    if (geo === crown && on.has(4)) cutouts.push(mesh);
    scene.add(mesh);
  }
}
scene.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });

// 1. sky and sun
let sun, direction;
if (on.has(1)) {
  // ?sky=<module that exports an EXR url> uses a photographed sky instead of the computed one.
  if (query.has('sky')) {
    const { default: sky } = await import(query.get('sky'));
    const hdr = await new EXRLoader().loadAsync(sky);
    ({ sun, direction } = look.hdriSky(renderer, scene, hdr, { azimuth: Number(query.get('az') ?? 0), minElevation: 16 }));
  } else ({ sun, direction } = look.codeSky(renderer, scene, { azimuth: Number(query.get('az') ?? -78), elevation: 17 }));
} else {
  scene.background = new THREE.Color('#5d9be0');
  sun = new THREE.DirectionalLight('#ffffff', 2); sun.position.set(-60, 60, 80); direction = sun.position.clone().normalize();
  scene.add(sun, sun.target, new THREE.HemisphereLight('#ffffff', '#88aa88', 1.6));
}
if (on.has(6)) look.softShadows(renderer, sun, new THREE.Box3(new THREE.Vector3(-230, -2, -260), new THREE.Vector3(230, 140, 130)));

// 2 + 3. water
const lake = new THREE.PlaneGeometry(3000, 1400).rotateX(-Math.PI / 2).translate(0, 0, 100);
let mirror = null, water;
if (on.has(2)) {
  const n = 256, depth = new Float32Array(n * n), bounds = [-400, -200, 800, 500];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) depth[j * n + i] = -groundAt(bounds[0] + (i / n) * bounds[2], bounds[1] + (j / n) * bounds[3]);
  const depthMap = new THREE.DataTexture(depth, n, n, THREE.RedFormat, THREE.FloatType); depthMap.needsUpdate = true;
  if (on.has(3)) mirror = new look.PlanarMirror(0, W, H);
  const normals = look.normalTexture(look.noiseField(512, { cells: 18, waves: true, seed: 5 }), 14);
  water = new THREE.Mesh(lake, look.waterMaterial({ normals, sunDirection: direction, depthMap, bounds, mirror }));
  mirror?.hidden.push(water);
} else water = new THREE.Mesh(lake, flat('#1f7fd6'));
water.receiveShadow = true;
scene.add(water);

// 8. waterfall
let fall = null;
if (on.has(8)) { fall = look.waterfall({ height: 103, width: 7 }); fall.position.set(1, 0.5, -1); scene.add(fall); }

// Post: render, AO, air, tone mapping, grade.
const target = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
let ao = null;
if (on.has(7) || on.has(10)) {
  ao = look.ambientOcclusion(scene, camera, W, H, { ignore: fall ? [fall] : [], cutouts, intensity: on.has(7) ? 0.85 : 0 });
  if (query.has('ao')) ao.output = 4; // shows the AO alone
  composer.addPass(ao);
}
if (on.has(10)) composer.addPass(new look.VolumetricLight(camera, sun, ao.depthTexture, W, H, { density: 0.0004 }));
composer.addPass(new OutputPass());
if (on.has(12)) for (const pass of look.colorGrade()) composer.addPass(pass);

window.renderAt = (t) => {
  if (flying) place(t);
  if (on.has(2)) water.material.uniforms.time.value = t;
  fall?.update(t);
  mirror?.update(renderer, scene, camera);
  composer.render();
};
window.sunDirection = direction.toArray();
const start = Number(query.get('t') ?? 8);
renderAt(start); window.ready = true;
if (query.has('live')) renderer.setAnimationLoop((ms) => renderAt(start + ms / 1000));
