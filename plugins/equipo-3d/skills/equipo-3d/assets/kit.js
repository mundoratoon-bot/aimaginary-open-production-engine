// Utilidades compartidas. Todo es función pura del tiempo: nada de Math.random() ni Date.
export const limitar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mezclar = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
export const tramo = (t, a, b) => limitar((t - a) / (b - a));
export const ease = {
  lineal: k => k,
  suave: k => k * k * (3 - 2 * k),
  entra: k => k * k * k,
  sale: k => 1 - (1 - k) ** 3,
  ambos: k => (k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2),
  rebasa: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
  corte: k => (k >= 1 ? 1 : 0),
};
// curva([[0, valor], [1.5, valor, 'sale'], ...]): la suavidad es la del tramo que LLEGA a esa clave.
export const curva = claves => t => {
  if (t <= claves[0][0]) return claves[0][1];
  for (let i = 1; i < claves.length; i++) {
    const [tb, vb, e = 'suave'] = claves[i], [ta, va] = claves[i - 1];
    if (t < tb) return mezclar(va, vb, ease[e]((t - ta) / (tb - ta)));
  }
  return claves[claves.length - 1][1];
};
// Rebote amortiguado que arranca en t0 (0 antes): para squash, antenas y temblores de cámara.
export const muelle = (t, t0, amp = 1, frec = 3, amortigua = 6) =>
  t < t0 ? 0 : amp * Math.exp(-amortigua * (t - t0)) * Math.cos(2 * Math.PI * frec * (t - t0));
export const azar = semilla => { // mulberry32: mismo número siempre para la misma semilla
  let s = semilla >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
};
// Articulación de dos huesos: devuelve la rodilla/codo entre a y b, doblada hacia `polo`.
export function articular(THREE, a, b, l1, l2, polo) {
  const d = b.clone().sub(a), dist = Math.min(d.length(), (l1 + l2) * .9995), dir = d.normalize();
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const p = polo.clone().addScaledVector(dir, -polo.dot(dir)).normalize();
  return a.clone().addScaledVector(dir, x).addScaledVector(p, h);
}
// Coloca una malla de altura 1 (eje Y) entre dos puntos.
export function tender(THREE, malla, a, b) {
  const d = b.clone().sub(a), l = d.length();
  malla.position.copy(a).addScaledVector(d, .5); malla.scale.y = l;
  malla.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}
