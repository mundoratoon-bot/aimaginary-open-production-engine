// Realistic finish for a three.js (WebGLRenderer) scene, one function per step.
// Tested with three 0.187.0. Units are metres, Y is up.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { LUTPass } from 'three/addons/postprocessing/LUTPass.js';
import { Sky } from 'three/addons/objects/Sky.js';

const DEG = Math.PI / 180;

/** Small seeded random generator, so every render of a scene is identical. */
export function random(seed = 1) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- 1. HDRI sky

/** Direction towards the brightest spot of an equirectangular HDR image. */
export function findSun(texture) {
  const { data, width, height } = texture.image;
  const channels = data.length / (width * height);
  const read = data instanceof Uint16Array ? (i) => THREE.DataUtils.fromHalfFloat(data[i]) : (i) => data[i];
  const lum = new Float32Array(width * height);
  let max = 0;
  for (let i = 0; i < lum.length; i++) {
    const k = i * channels;
    lum[i] = 0.2126 * read(k) + 0.7152 * read(k + 1) + 0.0722 * read(k + 2);
    if (lum[i] > max) max = lum[i];
  }
  const sum = new THREE.Vector3();
  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    const lat = ((texture.flipY ? 1 - v : v) - 0.5) * Math.PI;
    for (let x = 0; x < width; x++) {
      const l = lum[y * width + x];
      if (l < max * 0.6) continue;
      const lon = ((x + 0.5) / width - 0.5) * 2 * Math.PI;
      const w = l * Math.cos(lat);
      sum.x += w * Math.cos(lat) * Math.cos(lon);
      sum.y += w * Math.sin(lat);
      sum.z += w * Math.cos(lat) * Math.sin(lon);
    }
  }
  return sum.normalize();
}

/**
 * Sky, ambient light and sun from one HDR image.
 * azimuth: degrees to turn the sky around Y. minElevation: lifts the light (not
 * the sky) when the sun of the photo is too low to be useful.
 */
export function hdriSky(renderer, scene, texture, {
  azimuth = 0, color = '#ffd2a1', sunIntensity = 4, environmentIntensity = 0.8, minElevation = 12, exposure = 1,
} = {}) {
  texture.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(texture).texture;
  pmrem.dispose();
  scene.background = texture;
  scene.environment = environment;
  scene.environmentIntensity = environmentIntensity;
  const turn = azimuth * DEG;
  scene.backgroundRotation.set(0, turn, 0);
  scene.environmentRotation.set(0, turn, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;

  const direction = findSun(texture).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
  return { ...addSun(scene, direction, { color, sunIntensity, minElevation }), environment };
}

/** Sun light arriving from `direction`, never lower than minElevation degrees. */
function addSun(scene, direction, { color, sunIntensity, minElevation }) {
  const low = Math.sin(minElevation * DEG);
  if (direction.y < low) {
    const flat = Math.hypot(direction.x, direction.z) || 1;
    const k = Math.sqrt(1 - low * low) / flat;
    direction.set(direction.x * k, low, direction.z * k);
  }
  const sun = new THREE.DirectionalLight(color, sunIntensity);
  sun.position.copy(direction).multiplyScalar(100);
  scene.add(sun, sun.target);
  return { sun, direction };
}

/**
 * Same result as hdriSky() with no file: a computed daylight sky with clouds.
 * A photographed 4K HDRI still looks better; use this one when none is at hand.
 * azimuth: 0 puts the sun at +Z, 90 at +X. elevation: degrees above the horizon.
 */
export function codeSky(renderer, scene, {
  azimuth = 0, elevation = 14, color = '#ffd2a1', sunIntensity = 4, skyIntensity = 0.35, environmentIntensity = 0.4,
  clouds = 0.45, haze = 6, exposure = 1, size = 1024,
} = {}) {
  const direction = new THREE.Vector3().setFromSphericalCoords(1, (90 - elevation) * DEG, azimuth * DEG);
  const sky = new Sky(), world = new THREE.Scene(), u = sky.material.uniforms;
  sky.scale.setScalar(1000);
  u.sunPosition.value.copy(direction);
  u.turbidity.value = haze; u.rayleigh.value = 2; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.8;
  u.cloudCoverage.value = clouds; u.cloudDensity.value = 0.5; u.cloudElevation.value = 0.5;
  world.add(sky);
  const cube = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const tone = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  new THREE.CubeCamera(1, 5000, cube).update(renderer, world);
  u.showSunDisc.value = false; // the sun is a light already: do not count it twice
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(world, 0, 1, 5000).texture;
  pmrem.dispose(); sky.geometry.dispose(); sky.material.dispose();
  renderer.toneMapping = tone;
  scene.background = cube.texture;
  scene.backgroundIntensity = skyIntensity;
  scene.environment = environment;
  scene.environmentIntensity = environmentIntensity;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
  return { ...addSun(scene, direction, { color, sunIntensity, minElevation: 0 }), environment };
}

// ------------------------------------------------- 4 + 5. textures and normals

/**
 * Seamless procedural height field in 0..1. A stand-in for downloaded textures:
 * use CC0 photo textures (Poly Haven, ambientCG) when the network allows them.
 */
export function noiseField(size = 512, { cells = 8, octaves = 5, seed = 1, ridged = false, waves = false } = {}) {
  const out = new Float32Array(size * size);
  if (waves) {
    const rnd = random(seed);
    for (let n = 0; n < 40; n++) {
      const f = 1 + Math.floor(rnd() * cells), a = rnd() * 2 * Math.PI;
      const fx = Math.round(Math.cos(a) * f), fy = Math.round(Math.sin(a) * f), ph = rnd() * 6.283;
      const amp = 1 / (1 + Math.hypot(fx, fy));
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++)
        out[y * size + x] += amp * Math.sin(((fx * x + fy * y) / size) * 6.28319 + ph);
    }
  } else {
    let amp = 1;
    for (let o = 0, c = cells; o < octaves; o++, c *= 2, amp *= 0.5) {
      const rnd = random(seed + o * 101), grid = Float32Array.from({ length: c * c }, rnd);
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = (x / size) * c, v = (y / size) * c, i = Math.floor(u), j = Math.floor(v);
        const s = (t) => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j);
        const at = (p, q) => grid[(q % c) * c + (p % c)];
        const n = (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
        out[y * size + x] += amp * (ridged ? 1 - Math.abs(2 * n - 1) : n);
      }
    }
  }
  let lo = Infinity, hi = -Infinity;
  for (const v of out) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}

function dataTexture(bytes, size, colorSpace, tileMetres) {
  const t = new THREE.DataTexture(bytes, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.colorSpace = colorSpace;
  if (tileMetres) t.repeat.setScalar(1 / tileMetres); // for UVs written in metres
  t.needsUpdate = true;
  return t;
}

/** Normal map (OpenGL convention, +Y up) from a height field. */
export function normalTexture(field, strength = 4, tileMetres) {
  const size = Math.sqrt(field.length), px = new Uint8Array(size * size * 4), n = new THREE.Vector3();
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const at = (i, j) => field[((j + size) % size) * size + ((i + size) % size)];
    n.set((at(x - 1, y) - at(x + 1, y)) * strength, (at(x, y - 1) - at(x, y + 1)) * strength, 1).normalize();
    px.set([(n.x + 1) * 127.5, (n.y + 1) * 127.5, (n.z + 1) * 127.5, 255], (y * size + x) * 4);
  }
  return dataTexture(px, size, THREE.NoColorSpace, tileMetres);
}

/** Colour, roughness and normal maps from one height field. */
export function surface(field, { dark, light, roughness = [0.65, 0.95], relief = 4, tileMetres = 2 }) {
  const size = Math.sqrt(field.length), a = new THREE.Color(dark), b = new THREE.Color(light), c = new THREE.Color();
  const col = new Uint8Array(size * size * 4), rough = new Uint8Array(size * size * 4);
  for (let i = 0; i < field.length; i++) {
    c.copy(a).lerp(b, field[i]).convertLinearToSRGB();
    col.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4);
    const r = (roughness[1] + (roughness[0] - roughness[1]) * field[i]) * 255;
    rough.set([r, r, r, 255], i * 4);
  }
  return {
    map: dataTexture(col, size, THREE.SRGBColorSpace, tileMetres),
    roughnessMap: dataTexture(rough, size, THREE.NoColorSpace, tileMetres),
    normalMap: normalTexture(field, relief, tileMetres),
  };
}

// ------------------------------------------------------------- 6. soft shadows

/** Sun shadows fitted to `box`, the part of the scene the camera sees. */
export function softShadows(renderer, sun, box, { mapSize = 4096, bias = -0.00025, normalBias = 0.05, radius = 2 } = {}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoftShadowMap was removed in three 0.186
  const centre = box.getCenter(new THREE.Vector3());
  const reach = box.getSize(new THREE.Vector3()).length() / 2;
  const dir = sun.position.clone().sub(sun.target.position).normalize();
  sun.target.position.copy(centre);
  sun.position.copy(centre).addScaledVector(dir, reach + 10);
  sun.updateMatrixWorld(); sun.target.updateMatrixWorld();

  const view = new THREE.Matrix4().lookAt(sun.position, centre, THREE.Object3D.DEFAULT_UP).setPosition(sun.position).invert();
  const fit = new THREE.Box3(), p = new THREE.Vector3();
  for (let i = 0; i < 8; i++)
    fit.expandByPoint(p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(view));
  Object.assign(sun.shadow.camera, { left: fit.min.x, right: fit.max.x, bottom: fit.min.y, top: fit.max.y, near: Math.max(0.5, -fit.max.z - 1), far: -fit.min.z + 1 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(mapSize);
  Object.assign(sun.shadow, { bias, normalBias, radius });
  sun.castShadow = true;
}

// ---------------------------------------------------------- 3. planar reflection

/** Renders the scene mirrored on the horizontal plane y = height. */
export class PlanarMirror {
  constructor(height = 0, width = 1280, pixelHeight = 720) {
    this.height = height;
    this.target = new THREE.WebGLRenderTarget(width, pixelHeight, { type: THREE.HalfFloatType, samples: 4 });
    this.matrix = new THREE.Matrix4();
    this.camera = new THREE.PerspectiveCamera();
    this.hidden = []; // objects left out of the mirror; always include the water itself
    this.clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -height + 0.02)];
  }

  update(renderer, scene, camera) {
    const h = this.height, m = this.camera;
    const flip = (v) => v.set(v.x, 2 * h - v.y, v.z);
    const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const look = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld).add(eye);
    const up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    m.position.copy(flip(eye));
    m.up.set(-up.x, up.y, -up.z);
    m.lookAt(flip(look));
    m.near = camera.near; m.far = camera.far;
    m.updateMatrixWorld();
    m.projectionMatrix.copy(camera.projectionMatrix);
    m.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);

    const shown = this.hidden.map((o) => o.visible), target = renderer.getRenderTarget(), planes = renderer.clippingPlanes;
    this.hidden.forEach((o) => { o.visible = false; });
    renderer.clippingPlanes = this.clip;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, m);
    renderer.setRenderTarget(target);
    renderer.clippingPlanes = planes;
    this.hidden.forEach((o, i) => { o.visible = shown[i]; });
  }
}

// -------------------------------------------------------------- 2. water shader

/**
 * Calm water: two scrolling normal maps, depth colour, Fresnel, sun glitter,
 * scene shadows and fog. Give it a PlanarMirror for real reflections; without
 * one it reflects a flat sky colour.
 * depthMap: red channel = water depth in metres over `bounds` (min x, min z, size x, size z).
 */
export function waterMaterial({
  normals, sunDirection, sunColor = '#ffd2a1', shallow = '#2f7f80', deep = '#0b3440', sky = '#d9b48c',
  depthMap = null, bounds = [0, 0, 1, 1], deepAt = 12, mirror = null, bend = 0.02, waves = 0.12,
}) {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.lights, THREE.UniformsLib.fog, {
    time: { value: 0 }, shallow: { value: new THREE.Color(shallow) }, deep: { value: new THREE.Color(deep) },
    sky: { value: new THREE.Color(sky) }, sunColor: { value: new THREE.Color(sunColor) },
    bounds: { value: new THREE.Vector4(...bounds) }, deepAt: { value: deepAt }, bend: { value: bend }, waves: { value: waves },
  }]);
  // Assigned after merge(): merge clones values, and these must stay shared.
  Object.assign(uniforms, {
    normals: { value: normals }, depthMap: { value: depthMap }, sunDirection: { value: sunDirection },
    mirrorMap: { value: mirror?.target.texture ?? null }, mirrorMatrix: { value: mirror?.matrix ?? new THREE.Matrix4() },
  });
  return new THREE.ShaderMaterial({
    uniforms, lights: true, fog: true,
    defines: { ...(mirror && { MIRROR: 1 }), ...(depthMap && { DEPTH: 1 }) },
    vertexShader: /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      uniform mat4 mirrorMatrix;
      varying vec3 vWorld; varying vec4 vMirror;
      void main() {
        #include <beginnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        #include <project_vertex>
        vec4 worldPosition = modelMatrix * vec4(transformed, 1.0);
        vWorld = worldPosition.xyz; vMirror = mirrorMatrix * worldPosition;
        #include <shadowmap_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <packing>
      #include <fog_pars_fragment>
      #include <bsdfs>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      uniform float time, deepAt, bend, waves;
      uniform vec3 shallow, deep, sky, sunColor, sunDirection;
      uniform vec4 bounds;
      uniform sampler2D normals, depthMap, mirrorMap;
      varying vec3 vWorld; varying vec4 vMirror;
      void main() {
        vec2 p = vWorld.xz;
        // Tiles of 6 m and 25 m, turned against each other so no grid shows.
        vec2 q = mat2(0.83, 0.56, -0.56, 0.83) * p;
        vec2 slope = (texture2D(normals, p / 6.0 + vec2(time * 0.03 / 6.0, 0.0)).xy - 0.5) * 0.7
                   + (texture2D(normals, q / 25.0 - vec2(0.0, time * 0.05 / 25.0)).xy - 0.5) * 1.3;
        // Far away the tiles would line up as stripes: two wider swells take over, and all of it calms down.
        vec2 r = mat2(0.36, 0.93, -0.93, 0.36) * p;
        vec2 swell = (texture2D(normals, r / 143.0 + vec2(time * 0.0004)).xy - 0.5) + (texture2D(normals, q.yx / 611.0).xy - 0.5);
        float span = length(fwidth(p)), close = 1.0 / (1.0 + span * span * 1.5);
        slope = slope * close + swell * 0.6 / (1.0 + span * span * 0.004);
        vec3 view = normalize(cameraPosition - vWorld);
        slope *= waves;
        vec3 n = normalize(vec3(slope.x, 1.0, slope.y));
        float d = deepAt;
        #ifdef DEPTH
          d = max(texture2D(depthMap, (p - bounds.xy) / bounds.zw).r, 0.0);
        #endif
        vec3 body = mix(shallow, deep, 1.0 - exp(-3.0 * d / deepAt));
        float shade = mix(0.45, 1.0, getShadowMask());
        float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(n, view), 0.0), 5.0);
        vec3 mirrored = sky;
        #ifdef MIRROR
          vec2 uv = vMirror.xy / vMirror.w + slope * bend / max(waves, 1e-3);
          mirrored = texture2D(mirrorMap, clamp(uv, 0.001, 0.999)).rgb;
        #endif
        float glint = pow(max(dot(reflect(-view, n), normalize(sunDirection)), 0.0), 600.0) * 6.0;
        vec3 color = mix(body * 0.55 * shade, mirrored, fresnel) + sunColor * glint * getShadowMask();
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

// ---------------------------------------------------------------- 8. particles

/** Waterfall of GPU drops plus mist at its foot. Animate with .update(seconds). */
export function waterfall({ height = 120, width = 6, depth = 2, drops = 40000, mist = 1500, topSpeed = 25, tint = '#fff1df', seed = 7 } = {}) {
  const g = 9.8, rnd = random(seed), group = new THREE.Group(), time = { value: 0 };
  // Fall with drag: v = topSpeed * tanh(g t / topSpeed).
  const fallTime = (topSpeed / g) * Math.acosh(Math.exp((height * g) / (topSpeed * topSpeed)));
  const make = (count, order, vertex, fragment, uniforms) => {
    const quad = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index; geo.attributes.position = quad.attributes.position; geo.attributes.uv = quad.attributes.uv;
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, rnd), 4));
    geo.instanceCount = count;
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { time, tint: { value: new THREE.Color(tint) }, ...uniforms },
      vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, blending: THREE.NormalBlending,
    }));
    mesh.frustumCulled = false; mesh.renderOrder = order;
    group.add(mesh);
  };
  const tail = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
  make(drops, 2, /* glsl */`
    attribute vec4 seed; uniform float time, H, T, V; uniform vec2 area;
    varying vec2 vUv; varying float vA;
    float lcosh(float x) { return x + log(1.0 + exp(-2.0 * x)) - 0.693147; }
    void main() {
      float t = mod(time + seed.x * T, T);
      float y = H - V * V / 9.8 * lcosh(9.8 * t / V);
      float speed = V * tanh(9.8 * t / V);
      float spread = 1.0 + 0.35 * (1.0 - y / H);
      // Drops gather in strands, as real falls do.
      float strand = floor(seed.y * 22.0) / 21.0 + (seed.w - 0.5) * 0.07;
      vec3 c = vec3((strand - 0.5) * area.x * spread, y, (seed.z - 0.5) * area.y * spread);
      vec4 mv = modelViewMatrix * vec4(c, 1.0);
      mv.x += position.x * mix(0.10, 0.26, seed.w);
      mv.y += position.y * (0.25 + speed * 0.11);
      gl_Position = projectionMatrix * mv;
      vUv = uv; vA = smoothstep(0.0, 3.0, y) * 0.2;
    }`, /* glsl */`
    uniform vec3 tint; varying vec2 vUv; varying float vA;
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      gl_FragColor = vec4(tint, vA * max(1.0 - p.x * p.x, 0.0) * max(1.0 - p.y * p.y, 0.0));
      ${tail}
    }`, { H: { value: height }, T: { value: fallTime }, V: { value: topSpeed }, area: { value: new THREE.Vector2(width, depth) } });
  make(mist, 3, /* glsl */`
    attribute vec4 seed; uniform float time, W; varying vec2 vUv; varying float vA;
    void main() {
      float life = fract(time * 0.12 + seed.x), a = seed.y * 6.2832, r = W * (0.2 + life * (0.8 + seed.z));
      vec3 c = vec3(cos(a) * r, 1.0 + life * W * (0.4 + seed.w), sin(a) * r);
      vec4 mv = modelViewMatrix * vec4(c, 1.0);
      mv.xy += position.xy * W * (0.35 + 0.8 * life);
      gl_Position = projectionMatrix * mv;
      vUv = uv; vA = 0.05 * sin(3.14159 * life) * smoothstep(0.0, 2.0, c.y);
    }`, /* glsl */`
    uniform vec3 tint; varying vec2 vUv; varying float vA;
    void main() {
      float d = length(vUv * 2.0 - 1.0);
      gl_FragColor = vec4(tint, vA * pow(max(1.0 - d, 0.0), 1.5));
      ${tail}
    }`, { W: { value: width * 1.6 } });
  return Object.assign(group, { update: (seconds) => { time.value = seconds; } });
}

// ------------------------------------------------------------------- 9. glass

/** Window glass that reflects scene.environment. High metalness keeps the pane from turning milky in the sun. */
export const glassMaterial = (color = '#74898f', extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.05, metalness: 0.85, envMapIntensity: 1.1, ...extra });

/** Tiny random turn for one pane (up to 0.3 degrees), so reflections break between windows. */
export const paneTilt = (rnd, degrees = 0.3) =>
  new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() * 2 - 1) * degrees * DEG, (rnd() * 2 - 1) * degrees * DEG, 0));

// -------------------------------------------------------- 7. ambient occlusion

const CUTOUT_LAYER = 31;

/**
 * GTAO in metres. `ignore`: particles and other transparent objects, which
 * would otherwise be drawn as solid shapes in the depth pass.
 * `cutouts`: meshes whose texture has holes (leaves, fences). GTAOPass alone
 * treats each leaf card as a full rectangle and leaves dark blocks around trees.
 * GTAOPass darkens the whole image, sunlit walls too, so keep intensity moderate.
 */
export function ambientOcclusion(scene, camera, width, height, { radius = 2, samples = 16, intensity = 0.8, ignore = [], cutouts = [] } = {}) {
  const pass = new GTAOPass(scene, camera, width, height, undefined, { radius, samples, distanceExponent: 1, thickness: radius, scale: 1, screenSpaceRadius: false });
  pass.blendIntensity = intensity;
  // Writes "facing the camera" as the normal, only where the texture is opaque.
  const holes = cutouts.map((mesh) => {
    mesh.layers.enable(CUTOUT_LAYER);
    const { map, alphaMap, alphaTest, side } = mesh.material;
    const material = new THREE.MeshBasicMaterial({ map, alphaMap, alphaTest, side, fog: false });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4(0.5, 0.5, 1.0, 1.0);');
    };
    return material;
  });
  const render = pass.render;
  pass.render = function (renderer, ...args) {
    const out = [...ignore, ...cutouts], shown = out.map((o) => o.visible);
    const override = this._renderOverride;
    this._renderOverride = function (r, material, target, ...rest) {
      out.forEach((o) => { o.visible = false; });
      override.call(this, r, material, target, ...rest);
      out.forEach((o, i) => { o.visible = shown[i]; });
      if (!cutouts.length) return;
      const own = cutouts.map((o) => o.material), { background } = scene, { autoClear } = r, { mask } = camera.layers;
      cutouts.forEach((o, i) => { o.material = holes[i]; });
      scene.background = null; r.autoClear = false; camera.layers.set(CUTOUT_LAYER);
      r.setRenderTarget(target); r.render(scene, camera);
      scene.background = background; r.autoClear = autoClear; camera.layers.mask = mask;
      cutouts.forEach((o, i) => { o.material = own[i]; });
    };
    render.call(this, renderer, ...args);
    this._renderOverride = override;
  };
  return pass;
}

// --------------------------------------------------------- 10. volumetric light

/** Sunlit air, marched at half resolution against the sun's shadow map. Needs softShadows(). */
export class VolumetricLight extends Pass {
  constructor(camera, sun, depthTexture, width, height, { density = 0.0012, halfHeight = 60, g = 0.7, steps = 24, maxDistance = 1500, color = '#ffcf9a', strength = 1 } = {}) {
    super();
    Object.assign(this, { camera, sun });
    this.half = new THREE.WebGLRenderTarget(width >> 1, height >> 1, { type: THREE.HalfFloatType, depthBuffer: false });
    const base = { depthMap: { value: depthTexture }, near: { value: 0 }, far: { value: 0 } };
    const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    this.march = new THREE.ShaderMaterial({
      vertexShader, depthTest: false, depthWrite: false, defines: { STEPS: steps },
      uniforms: {
        ...base, shadowMap: { value: null }, shadowMatrix: { value: sun.shadow.matrix }, inverse: { value: new THREE.Matrix4() },
        eye: { value: new THREE.Vector3() }, sunDir: { value: new THREE.Vector3() }, color: { value: new THREE.Color(color) },
        density: { value: density }, halfHeight: { value: halfHeight }, g: { value: g }, maxDistance: { value: maxDistance }, strength: { value: strength },
      },
      fragmentShader: /* glsl */`
        precision highp sampler2DShadow;
        uniform sampler2D depthMap; uniform sampler2DShadow shadowMap;
        uniform mat4 shadowMatrix, inverse; uniform vec3 eye, sunDir, color;
        uniform float density, halfHeight, g, maxDistance, strength; varying vec2 vUv;
        void main() {
          vec4 w = inverse * vec4(vec3(vUv, texture2D(depthMap, vUv).r) * 2.0 - 1.0, 1.0);
          vec3 ray = w.xyz / w.w - eye; float len = min(length(ray), maxDistance); ray = normalize(ray);
          float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float c = dot(ray, sunDir);
          float phase = (1.0 - g * g) / (12.56637 * pow(1.0 + g * g - 2.0 * g * c, 1.5)) + 0.04;
          float stride = len / float(STEPS), through = 1.0, light = 0.0;
          for (int i = 0; i < STEPS; i++) {
            vec3 p = eye + ray * stride * (float(i) + jitter);
            float k = density * exp2(-max(p.y, 0.0) / halfHeight) * stride;
            vec4 s = shadowMatrix * vec4(p, 1.0); s.xyz /= s.w;
            bool inside = all(greaterThan(s.xyz, vec3(0.0))) && all(lessThan(s.xyz, vec3(1.0)));
            float lit = inside ? texture(shadowMap, s.xyz) : 1.0;
            light += through * (1.0 - exp(-k)) * (0.12 + lit);
            through *= exp(-k);
          }
          gl_FragColor = vec4(color * light * phase * 12.56637 * strength, through);
        }`,
    });
    this.join = new THREE.ShaderMaterial({
      vertexShader, depthTest: false, depthWrite: false,
      uniforms: { ...base, scene: { value: null }, air: { value: this.half.texture }, texel: { value: new THREE.Vector2(2 / width, 2 / height) } },
      fragmentShader: /* glsl */`
        uniform sampler2D scene, air, depthMap; uniform vec2 texel; uniform float near, far; varying vec2 vUv;
        float dist(vec2 uv) { float z = texture2D(depthMap, uv).r * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
        void main() {
          float d = dist(vUv), total = 0.0; vec4 sum = vec4(0.0);
          for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
            vec2 uv = vUv + vec2(x, y) * texel;
            float w = exp(-abs(dist(uv) - d) / (0.05 * d + 0.5));
            sum += texture2D(air, uv) * w; total += w;
          }
          sum /= max(total, 1e-4);
          gl_FragColor = vec4(texture2D(scene, vUv).rgb * sum.a + sum.rgb, 1.0);
        }`,
    });
    this.quad = new FullScreenQuad();
  }

  setSize(w, h) { this.half.setSize(w >> 1, h >> 1); this.join.uniforms.texel.value.set(2 / w, 2 / h); }

  render(renderer, writeBuffer, readBuffer) {
    const u = this.march.uniforms, cam = this.camera;
    u.near.value = cam.near; u.far.value = cam.far; // shared with the join pass
    u.shadowMap.value = this.sun.shadow.map.depthTexture;
    u.inverse.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse);
    u.eye.value.setFromMatrixPosition(cam.matrixWorld);
    u.sunDir.value.copy(this.sun.position).sub(this.sun.target.position).normalize();
    this.quad.material = this.march;
    renderer.setRenderTarget(this.half); this.quad.render(renderer);
    this.join.uniforms.scene.value = readBuffer.texture;
    this.quad.material = this.join;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer);
  }

  dispose() { this.half.dispose(); this.march.dispose(); this.join.dispose(); this.quad.dispose(); }
}

// -------------------------------------------------------------- 12. colour grade

/** 3D LUT from a function (r, g, b) => [r, g, b] on display values 0..1. */
export function makeLut(grade, size = 33) {
  const data = new Uint8Array(size ** 3 * 4);
  let i = 0;
  for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
    for (const v of grade(r / (size - 1), g / (size - 1), b / (size - 1))) data[i++] = Math.max(0, Math.min(1, v)) * 255;
    data[i++] = 255;
  }
  const t = new THREE.Data3DTexture(data, size, size, size);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** Warm highlights, slightly cool shadows, deep natural greens. Neutral white stays white. */
export function sunsetGrade(r, g, b) {
  const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const curve = (v) => { const x = Math.max(0, (v - 0.03) / 0.97); return x + 0.32 * (x * x * (3 - 2 * x) - x); };
  const shadow = (1 - l) ** 3, warm = 4 * l * (1 - l) * l; // zero at black and at white
  const green = Math.max(0, g - Math.max(r, b));
  return [curve(r) - 0.02 * shadow + 0.035 * warm, curve(g) - green * 0.12 + 0.004 * warm, curve(b) + 0.015 * shadow - 0.035 * warm - green * 0.05];
}

/** Passes to add after OutputPass: LUT, then vignette and fine grain. */
export function colorGrade({ lut = makeLut(sunsetGrade), intensity = 0.6, vignette = 0.18, grain = 0.018 } = {}) {
  const lens = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 }, vignette: { value: vignette }, grain: { value: grain } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse; uniform float time, vignette, grain; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        c *= 1.0 - vignette * smoothstep(0.35, 0.85, length(vUv - 0.5) * 1.15);
        float n = fract(sin(dot(gl_FragCoord.xy + fract(time) * 91.7, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        gl_FragColor = vec4(c + n * grain, 1.0);
      }`,
  });
  return [new LUTPass({ lut, intensity }), lens];
}
