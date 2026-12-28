// 02 CONSTRUCTOR — plató: ciclorama, baldosas, marca, bobinas, focos y letrero. En el claquetazo una onda cambia el color.
export function crear(THREE, kit, { scene, eventos }) {
  const { tramo, ease, muelle, mezclar } = kit, C = c => new THREE.Color(c), CLAC = eventos.find(e => e.tipo === 'claquetazo').t;
  scene.background = C('#050a10');
  const add = (o, x = 0, y = 0, z = 0, padre = scene) => { o.position.set(x, y, z); padre.add(o); return o; };
  const malla = (g, m, x, y, z, padre, sombra = true) => { const o = add(new THREE.Mesh(g, m), x, y, z, padre); o.castShadow = sombra; o.receiveShadow = true; return o; };
  const mat = (color, r = .5, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: r, ...extra });

  // Ciclorama con la onda de color en el shader
  const onda = { uR: { value: 0 }, uB: { value: C('#ff5a36') }, uL: { value: C('#ffd36b') } }, perfil = [];
  for (let i = 0; i <= 20; i++) perfil.push([14 - i, 0]); for (let i = 1; i <= 16; i++) { const a = i / 16 * Math.PI / 2; perfil.push([-6 - 3.5 * Math.sin(a), 3.5 - 3.5 * Math.cos(a)]); } perfil.push([-9.5, 16]);
  const v = [], idx = []; perfil.forEach(([z, y]) => v.push(-26, y, z, 26, y, z)); for (let i = 0; i < perfil.length - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); cg.setIndex(idx); cg.computeVertexNormals();
  const cm = mat('#123a4a', .42, { side: THREE.DoubleSide });
  cm.onBeforeCompile = s => {
    Object.assign(s.uniforms, onda);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;uniform float uR;uniform vec3 uB,uL;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat dM=length(vMundo);float kM=smoothstep(0.,.25,uR-dM);diffuseColor.rgb=mix(diffuseColor.rgb,uB,kM);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat bM=smoothstep(.55,0.,abs(uR-dM))*step(.01,uR);totalEmissiveRadiance+=uL*bM*1.6;');
  };
  malla(cg, cm, 0, 0, 0, scene, false);

  // Baldosas que se encienden con cada pisada y marca de cinta en el suelo
  const pis = eventos.filter(e => e.tipo === 'pisada').map(e => {
    const m = new THREE.MeshPhysicalMaterial({ color: '#0d2a36', roughness: .25, emissive: '#35e0d0', emissiveIntensity: 0 }); malla(new THREE.RoundedBoxGeometry(.6, .02, .7, 3, .009), m, e.x, -.004, e.z + .09, scene, false); return { m, t: e.t };
  });
  const cinta = mat('#ffc629', .6); for (const s of [1, -1]) { const o = malla(new THREE.BoxGeometry(.9, .008, .09), cinta, 0, .008, .1, scene, false); o.rotation.y = s * Math.PI / 4; }

  // Bobinas de película
  const forma = new THREE.Shape().absarc(0, 0, 1, 0, Math.PI * 2); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; forma.holes.push(new THREE.Path().absarc(Math.cos(a) * .6, Math.sin(a) * .6, .24, 0, Math.PI * 2, true)); } forma.holes.push(new THREE.Path().absarc(0, 0, .1, 0, Math.PI * 2, true));
  const tapa = new THREE.ExtrudeGeometry(forma, { depth: .05, bevelSize: .015, bevelThickness: .015, curveSegments: 40 }), acero = mat('#aeb8c6', .25, { metalness: 1 }), pelicula = mat('#191015', .3, { clearcoat: 1 });
  const bobina = (r, x, y, z, rx, ry, rz) => { const g = add(new THREE.Group(), x, y, z); g.rotation.set(rx, ry, rz); g.scale.setScalar(r); malla(tapa, acero, 0, 0, .16, g); malla(tapa, acero, 0, 0, -.21, g); malla(new THREE.CylinderGeometry(.84, .84, .32, 48), pelicula, 0, 0, 0, g).rotation.x = Math.PI / 2; return g; };
  bobina(.95, -4.3, .2, -2.9, -Math.PI / 2, 0, .4); bobina(.8, -4.2, .56, -2.8, -Math.PI / 2, 0, 1.2); const rueda = bobina(1.05, -3.7, 1.02, -4.6, -.12, .5, 0); bobina(.9, 4.6, .89, -4.4, -.15, -.6, .3);

  // Cajas de material y focos con trípode
  const madera = mat('#d9824b', .6), negro = mat('#14161d', .45, { clearcoat: .5 });
  malla(new THREE.RoundedBoxGeometry(1.3, .8, 1, 4, .06), madera, 4.1, .4, -2.6).rotation.y = -.35; malla(new THREE.RoundedBoxGeometry(.9, .55, .8, 4, .06), mat('#2ab7a9', .5), 4.05, 1.08, -2.6).rotation.y = .2;
  const focos = [[-3.1, 3.1, -1.6, .75], [3.2, 3.3, -1.4, -.75]].map(([x, y, z, ry]) => {
    const g = add(new THREE.Group(), x, 0, z); malla(new THREE.CylinderGeometry(.035, .035, y, 12), negro, 0, y / 2, 0, g);
    for (let k = 0; k < 3; k++) { const a = k / 3 * 6.283, p = malla(new THREE.CylinderGeometry(.03, .03, 1.1, 10), negro, 0, .5, 0, g); kit.tender(THREE, p, new THREE.Vector3(0, .95, 0), new THREE.Vector3(Math.cos(a) * .6, .03, Math.sin(a) * .6)); p.scale.y /= 1.1; }
    const h = add(new THREE.Group(), 0, y, 0, g); h.rotation.set(.45, ry, 0, 'YXZ'); malla(new THREE.CylinderGeometry(.36, .3, .6, 32), negro, 0, 0, 0, h).rotation.x = Math.PI / 2;
    const lente = new THREE.MeshBasicMaterial({ color: '#222' }); malla(new THREE.CircleGeometry(.31, 40), lente, 0, 0, .306, h, false);
    for (const [px, py, rx, rry] of [[0, .4, -.5, 0], [0, -.4, .5, 0], [.4, 0, 0, .5], [-.4, 0, 0, -.5]]) malla(new THREE.BoxGeometry(px ? .02 : .6, px ? .6 : .02, .4), negro, px * 1.08, py * 1.08, .46, h).rotation.set(rx, rry, 0);
    return lente;
  });

  // Letrero de bombillas
  const cartel = (() => { const c = document.createElement('canvas'); c.width = 1400; c.height = 420; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1400, 420); g.fillStyle = '#fff'; g.font = '285px Anton'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('¡ACCIÓN!', 700, 250); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; })();
  const letrero = add(new THREE.Group(), 0, 4.85, -6.6); malla(new THREE.RoundedBoxGeometry(7.4, 2.35, .4, 5, .16), mat('#241019', .4, { clearcoat: .6 }), 0, 0, 0, letrero);
  const lm = new THREE.MeshStandardMaterial({ color: '#160a10', emissive: '#ffe9b8', emissiveMap: cartel, emissiveIntensity: 0, roughness: .5 }); malla(new THREE.PlaneGeometry(6.3, 1.89), lm, 0, 0, .21, letrero, false);
  for (const x of [-2.6, 2.6]) malla(new THREE.CylinderGeometry(.03, .03, 9, 8), negro, x, 5.6, 0, letrero, false);
  const NB = 44, bomb = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 14, 10), new THREE.MeshBasicMaterial(), NB), M = new THREE.Matrix4(); letrero.add(bomb); bomb.frustumCulled = false;
  for (let i = 0; i < NB; i++) { const w = 7, h = 1.98, P = 2 * (w + h); let d = i / NB * P, x, y; if (d < w) [x, y] = [-w / 2 + d, h / 2]; else if ((d -= w) < h) [x, y] = [w / 2, h / 2 - d]; else if ((d -= h) < w) [x, y] = [w / 2 - d, -h / 2]; else [x, y] = [-w / 2, -h / 2 + d - w]; bomb.setMatrixAt(i, M.makeTranslation(x, y, .23)); }

  // Luces
  const spot = (c, x, y, z, ang, pen, sombra) => { const l = new THREE.SpotLight(c, 0, 0, ang, pen, 1.6); add(l, x, y, z); add(l.target, 0, 1, -1); if (sombra) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -.0004; l.shadow.normalBias = .02; l.shadow.radius = 5; l.shadow.camera.near = 2; l.shadow.camera.far = 24; } return l; };
  const cenital = spot('#ffe2b0', 0, 10, -1.4, .3, .55, true), clave = spot('#fff0dc', 4.5, 7.5, 7, .75, .8, true), relleno = spot('#8fd4ff', -7, 4, 6, .9, 1, false), contraI = spot('#28d8ff', -5, 4, -6, .8, .9, false), contraD = spot('#ff4f8b', 5, 4, -6, .8, .9, false);
  const ambiente = new THREE.HemisphereLight('#ffe9d6', '#ff7a4d', 0); scene.add(ambiente);

  // Confeti: balística con rozamiento, resuelta en función de t
  const NC = 260, r = kit.azar(41), conf = new THREE.InstancedMesh(new THREE.BoxGeometry(.11, .17, .008), new THREE.MeshStandardMaterial({ roughness: .4, side: THREE.DoubleSide }), NC), tonos = ['#ffc629', '#fff1dc', '#2ad4c4', '#ff8fb3', '#3f6bff'], pap = [];
  for (let i = 0; i < NC; i++) { const s = i % 2 ? 1 : -1; pap.push({ s, vx: -s * (.2 + 2.2 * r()), vy: 7 + 7 * r(), vz: -1.5 + 4.5 * r(), g: 6.28 * r(), w: 4 + 9 * r(), e: r(), z: -2.5 + 2 * r() }); conf.setColorAt(i, C(tonos[i % 5])); }
  conf.frustumCulled = false; scene.add(conf); const Q = new THREE.Quaternion(), E = new THREE.Euler(), p = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1), nada = new THREE.Vector3(1e-5, 1e-5, 1e-5), col = new THREE.Color();

  const api = { exposicion: 1, bloom: .3, actualizar(t) {
    const d = t - CLAC, on = d >= 0 ? 1 : 0, k = ease.sale(tramo(d, 0, .35)), golpe = d >= 0 ? Math.exp(-d * 9) : 0, enc = tramo(t, 0, .25);
    onda.uR.value = d > 0 ? 26 * tramo(d, 0, .6) ** 1.4 : 0;
    scene.environmentIntensity = mezclar(.12, .26, k); scene.background.set(k > .5 ? '#ff5a36' : '#050a10');
    cenital.intensity = 330 * enc * (1 - .6 * k); clave.intensity = mezclar(24, 92, k); relleno.intensity = mezclar(8, 18, k); contraI.intensity = mezclar(20, 40, k); contraD.intensity = mezclar(16, 40, k); ambiente.intensity = .5 * k;
    cenital.target.position.set(0, 0, mezclar(-3, 0, ease.suave(tramo(t, 1.6, 4))));
    cenital.position.z = cenital.target.position.z + .8;
    pis.forEach(b => { b.m.emissiveIntensity = t < b.t ? 0 : 2.6 * Math.exp(-(t - b.t) * 2.2) + .35; });
    focos.forEach(f => f.color.set(on ? '#fff0cf' : '#1c222b').multiplyScalar(on ? 2.2 + 3 * golpe : 1));
    const parpa = d < 0 ? 0 : d < .3 ? (Math.floor(d * 30) % 3 ? 1 : .15) : 1; lm.emissiveIntensity = 1.7 * parpa;
    for (let i = 0; i < NB; i++) { const f = on ? (Math.floor(i / 2 - d * 8 + 400) % 3 === 0 ? 2.4 : .7) * parpa : .05; bomb.setColorAt(i, col.set('#ffd27a').multiplyScalar(f)); } bomb.instanceColor.needsUpdate = true;
    rueda.rotation.z = .3 * t + 2 * k;
    pap.forEach((c, i) => {
      const s = d - .02 - c.e * .12; if (s <= 0) { conf.setMatrixAt(i, M.compose(p.set(0, -5, 0), Q, nada)); return; }
      const roz = 1.9, f = (1 - Math.exp(-roz * s)) / roz, vt = 2.1; p.set(c.s * 4.6 + c.vx * f * 1.6 + .15 * Math.sin(s * 5 + c.g), 1 + (c.vy + vt) * f - vt * s * .9, c.z + c.vz * f);
      const suelo = p.y < .03; if (suelo) p.y = .012 + .012 * c.e; E.set(suelo ? Math.PI / 2 : c.g + c.w * s, suelo ? 0 : c.w * .6 * s, c.g); conf.setMatrixAt(i, M.compose(p, Q.setFromEuler(E), uno));
    }); conf.instanceMatrix.needsUpdate = true;
    api.exposicion = 1 + .5 * golpe; api.bloom = mezclar(.12, .075, k) + .15 * golpe;
  } };
  return api;
}
