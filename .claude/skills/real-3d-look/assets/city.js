// A real city from build_city.py, finished with look.js.
// ?data=folder  &from=lon,lat,metres  &to=lon,lat,metres  &fov=35  &sun=azimuth,elevation (compass)
// &raw shows plain grey blocks, for a motion guide. window.view(from, to, fov) and window.renderAt(t) drive it from outside.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as look from './look.js';

const query = new URLSearchParams(location.search), W = innerWidth, H = innerHeight;
const list = (name, fallback) => (query.get(name) ?? fallback).split(',').map(Number);
const data = query.get('data') ?? 'city', raw = query.has('raw');
const [city, terrain, groundMap] = await Promise.all([
  fetch(`${data}/city.json`).then((r) => r.json()),
  fetch(`${data}/terrain.bin`).then((r) => r.arrayBuffer()).then((b) => new Float32Array(b)),
  new THREE.TextureLoader().loadAsync(`${data}/ground.jpg`),
]);
const [width, depth] = city.size, [nx, nz] = city.grid;
const at = ([lon, lat, y]) => new THREE.Vector3((lon - city.origin[0]) * city.metres[0], y, -(lat - city.origin[1]) * city.metres[1]);

const renderer = new THREE.WebGLRenderer({ preserveDrawingBuffer: true });
renderer.setSize(W, H); document.body.append(renderer.domElement);
renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, W / H, 4, 16000);

// ---- ground
{
  const geo = new THREE.PlaneGeometry(width, depth, nx - 1, nz - 1).rotateX(-Math.PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, terrain[i]);
  geo.computeVertexNormals();
  groundMap.colorSpace = THREE.SRGBColorSpace; groundMap.anisotropy = 8;
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial(raw ? { color: '#a8a8a8' } : { map: groundMap, roughness: 0.95 }));
  mesh.receiveShadow = true; scene.add(mesh);
}

// ---- buildings: one mesh; `facade` = metres along the wall, metres up, kind, seed
function buildings() {
  const pos = [], nor = [], col = [], fac = [], idx = [];
  const walls = ['#e9e4da', '#dcd3c4', '#f1eee8', '#cfc6b8', '#d9c7ac', '#e6d2b8', '#c8cdd0', '#efe3cf'].map((c) => new THREE.Color(c));
  const lowWalls = [...walls, ...['#e2b98f', '#d99f7c', '#c9d2c0', '#e8d69a', '#b9c8cf'].map((c) => new THREE.Color(c))];
  const roofs = ['#a65f43', '#94928d', '#b4b1aa', '#8c5a45', '#7f8587', '#c4bfb5', '#9c4f3a'].map((c) => new THREE.Color(c));
  const v = (x, y, z, nx_, ny, nz_, c, u, h, k, s) => { pos.push(x, y, z); nor.push(nx_, ny, nz_); col.push(c.r, c.g, c.b); fac.push(u, h, k, s); };
  const solid = (ring, y0, y1, kind, seed, wall, roof, lift) => {
    const n = ring.length; let along = 0;
    for (let i = 0; i < n; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % n], len = Math.hypot(bx - ax, bz - az);
      if (len < 0.05) continue;
      const mx = (bz - az) / len, mz = -(bx - ax) / len, o = pos.length / 3; // outwards for a ring counter-clockwise in (x, z)
      for (const [x, z, y, u] of [[ax, az, y0, along], [bx, bz, y0, along + len], [bx, bz, y1, along + len], [ax, az, y1, along]])
        v(x, y, z, mx, 0, mz, wall, u, y - lift, kind, seed);
      idx.push(o, o + 2, o + 1, o, o + 3, o + 2); along += len;
    }
    const o = pos.length / 3, flat = ring.map(([x, z]) => new THREE.Vector2(x, z));
    ring.forEach(([x, z]) => v(x, y1, z, 0, 1, 0, roof, 0, 0, -1, seed));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, [])) idx.push(o + a, o + c, o + b);
  };
  for (const b of city.buildings) {
    const ring = []; for (let i = 0; i < b.p.length; i += 2) ring.push([b.p[i], b.p[i + 1]]);
    const tall = b.b - b.a > 30 || b.b > 40, rnd = look.random(b.s + 1);
    const kind = !tall ? 0 : rnd() < 0.45 ? 2 : 1; // 0 low, 1 balconies, 2 curtain wall
    const wall = (tall ? walls : lowWalls)[b.s % (tall ? walls : lowWalls).length];
    solid(ring, b.a > 0 ? b.y + b.a : b.y - 6, b.y + b.b, kind, b.s, wall, tall ? walls[(b.s + 3) % 7] : roofs[b.s % roofs.length], b.y);
    if (tall) { // plant room on the roof: invented, only breaks the flat top
      let cx = 0, cz = 0; ring.forEach(([x, z]) => { cx += x / ring.length; cz += z / ring.length; });
      solid(ring.map(([x, z]) => [cx + (x - cx) * 0.45, cz + (z - cz) * 0.45]), b.y + b.b, b.y + b.b + 4 + rnd() * 5, -1, b.s, wall, roofs[1], b.y);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('facade', new THREE.Float32BufferAttribute(fac, 4));
  geo.setIndex(idx);
  return geo;
}
const material = new THREE.MeshStandardMaterial({ vertexColors: !raw, color: raw ? '#d5d5d5' : '#fff', roughness: 0.85 });
if (!raw) material.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 facade; varying vec4 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = facade;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
    varying vec4 vF; float glassy = 0.0; vec2 paneBend = vec2(0.0);
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    // Share of a pixel covered by the band a..b of a repeating 0..1 pattern (box filter).
    float band(float x, float a, float b, float w) {
      w = max(w, 1e-4); float p = x - 0.5 * w, q = x + 0.5 * w, k = b - a;
      return clamp((floor(q) * k + clamp(fract(q) - a, 0.0, k) - floor(p) * k - clamp(fract(p) - a, 0.0, k)) / w, 0.0, 1.0);
    }`)
    .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
    if (vF.z > -0.5) {
      float r1 = hash(vec2(vF.w, 1.0)), r2 = hash(vec2(vF.w, 2.0));
      vec2 q = vec2(vF.x / (vF.z < 0.5 ? 3.2 : vF.z < 1.5 ? mix(3.0, 5.0, r1) : 1.5), vF.y / 3.3);
      vec2 w = fwidth(q);
      float g = vF.z < 0.5 ? band(q.x, 0.28, 0.68, w.x) * band(q.y, 0.34, 0.74, w.y)
              : vF.z < 1.5 ? band(q.x, 0.06, mix(0.84, 0.99, r2), w.x) * band(q.y, 0.24, 0.96, w.y)
              : band(q.x, 0.05, 1.0, w.x) * band(q.y, 0.12, 1.0, w.y);
      float near = 1.0 - smoothstep(0.3, 1.2, max(w.x, w.y)), h = hash(floor(q) + vF.w);
      vec3 tint = mix(vec3(0.10, 0.17, 0.20), vec3(0.20, 0.30, 0.36), r2);
      tint = mix(tint, vec3(0.46, 0.41, 0.34), near * step(0.82, h)); // curtains in one of five
      diffuseColor.rgb = mix(diffuseColor.rgb * mix(0.62, 0.86, hash(vec2(vF.w, 3.0))), tint, g);
      glassy = g; paneBend = (vec2(h, hash(floor(q) - vF.w)) - 0.5) * 0.02 * near * g;
    }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.08, glassy);')
    .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.8, glassy);')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + vec3(paneBend, 0.0));');
};
const blocks = new THREE.Mesh(buildings(), material);
blocks.castShadow = blocks.receiveShadow = true; scene.add(blocks);

// ---- trees: lumpy crowns, one draw call
{
  const crown = new THREE.IcosahedronGeometry(0.5, 2), p = crown.attributes.position, n = crown.attributes.normal, v = new THREE.Vector3();
  const lump = (d) => 0.8 + 0.14 * Math.sin(d.x * 7 + 1) * Math.sin(d.y * 8) + 0.13 * Math.sin(d.z * 11 + d.x * 5) + 0.07 * Math.sin(d.y * 19 + d.z * 13);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = lump(v) * 0.5; p.setXYZ(i, v.x * k * 1.15, v.y * k * 0.85 + 0.45, v.z * k * 1.15); }
  crown.computeVertexNormals(); n.needsUpdate = true;
  const mesh = new THREE.InstancedMesh(crown, new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95 }), city.trees.length), o = new THREE.Object3D(), c = new THREE.Color(), rnd = look.random(3);
  city.trees.forEach(([x, y, z, s], i) => {
    o.position.set(x, y, z); o.scale.set(s, s * (0.8 + rnd() * 0.5), s); o.rotation.y = rnd() * 6.283; o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, raw ? c.set('#7d7d7d') : c.setHSL(0.22 + rnd() * 0.08, 0.4, 0.055 + rnd() * 0.06));
  });
  mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
}

// ---- sky, sea and finish
const [sunAz, sunEl] = list('sun', '247,11');
let sun, direction, mirror = null, sea;
const lake = new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2);
if (raw) {
  scene.background = new THREE.Color('#c9c9c9'); scene.add(new THREE.HemisphereLight('#fff', '#999', 1.6));
  sun = new THREE.DirectionalLight('#fff', 1.1); sun.position.set(-1, 1, 0.5); scene.add(sun);
  sea = new THREE.Mesh(lake, new THREE.MeshBasicMaterial({ color: '#8f8f8f' }));
} else {
  ({ sun, direction } = look.codeSky(renderer, scene, { azimuth: 180 - sunAz, elevation: sunEl, clouds: 0.42, haze: 4, sunIntensity: 4.2, environmentIntensity: 0.45 }));
  const depths = new THREE.DataTexture(Float32Array.from(terrain, (h) => -h), nx, nz, THREE.RedFormat, THREE.FloatType); depths.needsUpdate = true;
  mirror = new look.PlanarMirror(0, W, H);
  sea = new THREE.Mesh(lake, look.waterMaterial({
    normals: look.normalTexture(look.noiseField(512, { cells: 18, waves: true, seed: 5 }), 14), sunDirection: direction,
    depthMap: depths, bounds: [-width / 2, -depth / 2, width, depth], mirror, waves: 0.2, bend: 0.05,
  }));
  mirror.hidden.push(sea);
}
scene.add(sea);

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
if (!raw) {
  const ao = look.ambientOcclusion(scene, camera, W, H, { radius: 7, intensity: 0.8 });
  composer.addPass(ao);
  composer.addPass(new look.VolumetricLight(camera, sun, ao.depthTexture, W, H, { density: Number(query.get('haze') ?? 0.00007), halfHeight: 220, maxDistance: 9000 }));
}
composer.addPass(new OutputPass());
if (!raw) for (const pass of look.colorGrade()) composer.addPass(pass);

/** Moves the camera; shadows are refitted `reach` metres around `to`. In a flight pass reach 0 after the first frame: refitting makes shadows crawl. */
window.view = (from, to, fov = 35, reach = Number(query.get('reach') ?? 900)) => {
  camera.position.copy(at(from)); camera.fov = fov; camera.updateProjectionMatrix();
  const target = at(to); camera.lookAt(target); camera.updateMatrixWorld();
  if (!raw && reach) {
    look.softShadows(renderer, sun, new THREE.Box3(new THREE.Vector3(target.x - reach, -2, target.z - reach), new THREE.Vector3(target.x + reach, 290, target.z + reach)), { normalBias: 0.6 });
    renderer.shadowMap.needsUpdate = true;
  }
};
window.renderAt = (t) => { if (!raw) sea.material.uniforms.time.value = t; mirror?.update(renderer, scene, camera); composer.render(); };
view(list('from', '-79.525,8.96,150'), list('to', '-79.522,8.976,60'), Number(query.get('fov') ?? 35));
renderAt(Number(query.get('t') ?? 3));
window.ready = true;
