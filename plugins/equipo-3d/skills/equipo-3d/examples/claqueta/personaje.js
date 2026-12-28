// 01 DISEÑADOR — Claqueta. Mira a +Z. Suelo en y=0. `pos` es la base del cuerpo.
export function crear(THREE, kit) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z), raiz = new THREE.Group(), cuerpo = new THREE.Group(); raiz.add(cuerpo);
  const mat = (color, r = .35, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: r, clearcoat: .7, clearcoatRoughness: .25, ...extra });
  const carbon = mat('#20222c', .42), crema = mat('#fff1dc'), sol = mat('#ffc629', .3), goma = mat('#15161c', .7, { clearcoat: 0 }), metal = mat('#c9ced8', .22, { metalness: 1, clearcoat: 0 });
  const luz = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff3d6').multiplyScalar(1.25) });
  const pon = (padre, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = m !== luz; padre.add(o); return o; };
  const caja = (w, h, d, r = .06) => new THREE.RoundedBoxGeometry(w, h, d, 5, r);
  const W = 1.56, H = 1.1, D = .36;
  const lienzo = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

  // Cuerpo: pizarra con marco y datos de toma
  pon(cuerpo, caja(W, H, D, .11), carbon, 0, H / 2, 0);
  const pizarra = lienzo(1024, 700, (g, w, h) => {
    g.fillStyle = '#0c0d13'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#fff1dc'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(40, 520); g.lineTo(w - 40, 520); g.moveTo(400, 520); g.lineTo(400, h - 36); g.moveTo(690, 520); g.lineTo(690, h - 36); g.stroke();
    g.textAlign = 'center'; g.font = '30px Anton'; [['ESCENA', 220], ['TOMA', 545], ['ROLLO', 835]].forEach(([s, x]) => g.fillText(s, x, 562));
    g.font = '84px Anton'; [['01', 220], ['01', 545], ['3D', 835]].forEach(([s, x]) => g.fillText(s, x, 650));
  });
  const frente = pon(cuerpo, new THREE.PlaneGeometry(W - .2, H - .2), new THREE.MeshPhysicalMaterial({ map: pizarra, roughness: .25, clearcoat: .6 }), 0, H / 2, D / 2 + .003); frente.castShadow = false;

  // Palas a rayas: la de arriba gira sobre la bisagra izquierda
  const rayas = s => lienzo(1024, 160, (g, w, h) => {
    g.fillStyle = '#17181f'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff1dc';
    for (let x = -200; x < w + 200; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 128, 0); g.lineTo(x + 128 - s * 90, h); g.lineTo(x - s * 90, h); g.fill(); }
  });
  const pala = (padre, x, y, s) => {
    const m = new THREE.MeshPhysicalMaterial({ map: rayas(s), roughness: .35, clearcoat: .7 });
    pon(padre, caja(W + .04, .23, D + .03, .035), carbon, x, y, 0);
    for (const z of [1, -1]) { const p = pon(padre, new THREE.PlaneGeometry(W - .02, .19), m, x, y, z * (D / 2 + .019)); if (z < 0) p.rotation.y = Math.PI; p.castShadow = false; }
  };
  pala(cuerpo, 0, H + .1, 1);
  const bisagra = new THREE.Group(); bisagra.position.set(-W / 2 + .06, H + .22, 0); cuerpo.add(bisagra); pala(bisagra, W / 2 - .06, .12, -1);
  const eje = pon(cuerpo, new THREE.CylinderGeometry(.075, .075, D + .1, 24), metal, -W / 2 + .08, H + .22, 0); eje.rotation.x = Math.PI / 2;

  // Cara luminosa
  const cara = new THREE.Group(); cara.position.set(0, H * .64, D / 2 + .012); cuerpo.add(cara);
  const ojos = [-1, 1].map(s => {
    const g = new THREE.Group(); g.position.x = s * .29; cara.add(g);
    const redondo = pon(g, new THREE.CapsuleGeometry(.082, .11, 8, 24), luz); redondo.scale.z = .15;
    const feliz = pon(g, new THREE.TorusGeometry(.105, .034, 12, 32, Math.PI), luz, 0, -.05, 0); feliz.scale.z = .4;
    return { g, redondo, feliz };
  });
  const boca = pon(cara, new THREE.TorusGeometry(.085, .024, 12, 32, Math.PI), luz, 0, -.13, 0); boca.rotation.z = Math.PI; boca.scale.z = .4;
  const grito = pon(cara, new THREE.SphereGeometry(.09, 24, 16), luz, 0, -.17, 0); grito.scale.set(1, 1, .12);

  // Extremidades de goma con articulación
  const tubo = r => { const o = pon(raiz, new THREE.CylinderGeometry(r, r, 1, 20), goma); return o; }, bola = (r, m) => pon(raiz, new THREE.SphereGeometry(r, 24, 18), m);
  const piernas = [-1, 1].map(s => {
    const pie = new THREE.Group(); raiz.add(pie);
    pon(pie, caja(.4, .09, .66, .04), goma, 0, .045, .09); pon(pie, caja(.37, .2, .4, .09), sol, 0, .17, .19); pon(pie, caja(.33, .3, .3, .09), sol, 0, .22, -.05);
    const v = pon(pie, new THREE.TorusGeometry(.125, .045, 12, 28), crema, 0, .37, -.05); v.rotation.x = Math.PI / 2;
    return { s, pie, muslo: tubo(.075), tibia: tubo(.075), rodilla: bola(.09, goma), cadera: bola(.12, metal) };
  });
  const brazos = [-1, 1].map(s => {
    const mano = new THREE.Group(); raiz.add(mano);
    const palma = pon(mano, new THREE.SphereGeometry(.15, 28, 20), crema); palma.scale.set(1, 1.08, .8);
    for (let k = 0; k < 3; k++) { const d = pon(mano, new THREE.CapsuleGeometry(.05, .1, 6, 14), crema, (k - 1) * .092, .165, 0); d.rotation.z = -(k - 1) * .28; }
    const pulgar = pon(mano, new THREE.CapsuleGeometry(.05, .08, 6, 14), crema, -s * .15, .03, .04); pulgar.rotation.z = s * .9;
    const puno = pon(mano, new THREE.TorusGeometry(.085, .04, 12, 24), sol, 0, -.14, 0); puno.rotation.x = Math.PI / 2;
    return { s, mano, alto: tubo(.058), bajo: tubo(.058), codo: bola(.07, goma), hombro: bola(.1, metal) };
  });

  // pose: { pos, giro, balanceo, cabeceo, aplasta, pala, pies:[{p,giro,punta}], manos:[{p,rot}], cara:{mira,abre:[i,d],feliz,grito} }
  function poner(q) {
    const s = q.aplasta || 0; cuerpo.position.set(...q.pos); cuerpo.rotation.set(q.cabeceo || 0, q.giro || 0, q.balanceo || 0, 'YXZ'); cuerpo.scale.set(1 + s * .45, 1 - s, 1 + s * .45);
    bisagra.rotation.z = q.pala || 0; cuerpo.updateMatrixWorld(true);
    const adelante = V(0, 0, 1).applyQuaternion(cuerpo.quaternion);
    piernas.forEach((l, i) => {
      const f = q.pies[i]; l.pie.position.set(...f.p); l.pie.rotation.set(f.punta || 0, f.giro || 0, 0, 'YXZ'); l.pie.updateMatrixWorld(true);
      const a = cuerpo.localToWorld(V(l.s * .36, .02, 0)), b = l.pie.localToWorld(V(0, .36, -.05)), r = kit.articular(THREE, a, b, .27, .27, adelante);
      l.cadera.position.copy(a); l.rodilla.position.copy(r); kit.tender(THREE, l.muslo, a, r); kit.tender(THREE, l.tibia, r, b);
    });
    brazos.forEach((l, i) => {
      const h = q.manos[i], a = cuerpo.localToWorld(V(l.s * (W / 2 + .03), .62, 0)), b = cuerpo.localToWorld(V(...h.p));
      const largo = b.clone().sub(a); if (largo.length() > .83) b.copy(a).addScaledVector(largo.normalize(), .83);
      const c = kit.articular(THREE, a, b, .42, .42, V(l.s * .6, -.5, -.6).applyQuaternion(cuerpo.quaternion));
      l.hombro.position.copy(a); l.codo.position.copy(c); kit.tender(THREE, l.alto, a, c); kit.tender(THREE, l.bajo, c, b);
      l.mano.position.copy(b); l.mano.quaternion.copy(cuerpo.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...(h.rot || [0, 0, 0]))));
    });
    const c = q.cara, m = c.mira || [0, 0]; cara.position.x = m[0] * .1; cara.position.y = H * .64 + m[1] * .06;
    ojos.forEach((o, i) => { const f = c.feliz > .5 || c.guino === i; o.redondo.visible = !f; o.feliz.visible = f; o.redondo.scale.y = Math.max(.08, c.abre ?? 1); });
    grito.visible = (c.grito || 0) > .05; boca.visible = !grito.visible; grito.scale.set(.6 + .5 * (c.grito || 0), .4 + .8 * (c.grito || 0), .12); boca.scale.x = boca.scale.y = 1 + .5 * (c.feliz || 0);
  }
  return { raiz, poner };
}
