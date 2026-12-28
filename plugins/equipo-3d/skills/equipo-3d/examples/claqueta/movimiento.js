// 04 ANIMADOR — todo es función de t. 120 BPM: un beat cada 0,5 s.
import { curva, muelle, tramo, ease, limitar } from 'kit';
export const duracion = 8;
export const PISADAS = [{ t: 2, pie: 1, z: -2.25 }, { t: 2.5, pie: 0, z: -1.5 }, { t: 3, pie: 1, z: -.75 }, { t: 3.5, pie: 0, z: 0 }, { t: 4, pie: 1, z: 0 }];
export const eventos = [
  { t: .45, tipo: 'suelta' }, { t: 1, tipo: 'aterriza' }, ...PISADAS.map(p => ({ t: p.t, tipo: 'pisada', x: p.pie ? .36 : -.36, z: p.z })),
  { t: 4.4, tipo: 'despega' }, { t: 5, tipo: 'aterriza' }, { t: 5.4, tipo: 'abre' }, { t: 6, tipo: 'claquetazo' }, { t: 7, tipo: 'guino' },
];
const ALTO = .72, SW = .4, X = [-.36, .36];
const cuerpoZ = curva([[1.6, -3], [2, -2.62, 'entra'], [2.5, -1.88, 'lineal'], [3, -1.12, 'lineal'], [3.5, -.38, 'lineal'], [4, 0, 'sale']]);
const agacha = curva([[1, 0], [1.09, .3, 'sale'], [1.5, 0, 'rebasa'], [4, 0], [4.28, .3], [4.4, -.02, 'entra'], [5, 0], [5.09, .28, 'sale'], [5.42, 0, 'rebasa'], [5.86, .1], [6, .1], [6.14, -.03, 'sale'], [6.4, 0]]);
const aplasta = curva([[.6, -.1], [.98, -.14], [1.05, .24, 'sale'], [1.4, 0, 'rebasa'], [4, 0], [4.28, .13], [4.42, -.13, 'sale'], [4.7, 0], [4.98, -.09], [5.06, .22, 'sale'], [5.4, 0, 'rebasa'], [5.94, -.05], [6.03, .13, 'sale'], [6.3, 0, 'rebasa']]);
const pala = curva([[0, .75], [1, .85], [1.05, 0, 'entra'], [1.6, 0], [4.4, 0], [4.7, .32], [5, .3], [5.05, 0, 'entra'], [5.4, 0], [5.86, 1.02], [5.92, 1.06], [6, 0, 'entra']]);
const mirada = curva([[1.42, 0], [1.54, -.34, 'sale'], [1.68, -.34], [1.8, .34, 'ambos'], [1.92, .34], [2.1, 0]]);
const giro = curva([[4.36, 0], [5, Math.PI * 2, 'ambos']]);

function pie(i, t) {
  const p = [X[i], 0, -3]; let punta = 0;
  if (t < 1) { const pata = Math.sin(t * 24 + i * Math.PI) * (1 - tramo(t, .4, .6)); p[1] = caida(t) + .02 + .09 * (pata + 1) * (1 - tramo(t, .4, .6)); p[2] += .22 * pata; punta = .45 * tramo(1 - t, 0, .15); return { p, punta }; }
  for (const s of PISADAS.filter(s => s.pie === i)) {
    const k = tramo(t, s.t - SW, s.t); if (k <= 0) break;
    p[2] += (s.z - p[2]) * ease.suave(k); p[1] = Math.sin(Math.PI * k) * ALZA(s); punta = k < 1 ? .55 * ALZA(s) / .27 * (s.t === 4 ? .5 : 1) * Math.sin(Math.PI * Math.min(1, k * 1.7)) * (k < .59 ? 1 : 0) - .3 * Math.sin(Math.PI * tramo(k, .55, 1)) : 0;
  }
  const v = vuelo(t); if (v > 0) { const g = giro(t); p[0] = X[i] * Math.cos(g); p[2] = -X[i] * Math.sin(g); p[1] = v * .98 + .16 * Math.sin(Math.PI * tramo(t, 4.4, 5)); punta = .5 * Math.sin(Math.PI * tramo(t, 4.4, 5)); return { p, punta, giro: g }; }
  return { p, punta };
}
const ALZA = s => (s.t === 4 ? .16 : s.t === 2 ? .19 : .27);
const caida = t => 3.15 * (1 - tramo(t, .45, 1) ** 2); // cuelga del borde del cuadro y se suelta en 0,45
const vuelo = t => { const k = tramo(t, 4.4, 5); return 4 * 1.05 * k * (1 - k); };

export function pose(t) {
  const baile = t > 6.4 ? tramo(t, 6.4, 6.6) : 0, fase = (t - 6) * Math.PI * 2, camina = tramo(t, 1.6, 1.9) * (1 - tramo(t, 3.7, 4.05)), paso = Math.sin((t - 2) * Math.PI * 2 + Math.PI / 2);
  const y = ALTO + (t < 1 ? caida(t) : 0) + vuelo(t) - agacha(t) + camina * .055 * (1 - Math.cos((t - 2) * 4 * Math.PI)) / 2 - baile * .07 * Math.abs(Math.cos(fase)) ** 3;
  const aire = Math.sin(Math.PI * tramo(t, 4.4, 5)), tada = ease.rebasa(tramo(t, 6, 6.28)), cae = 1 - tramo(t, 1, 1.12), carga = curva([[5.35, 0], [5.85, 1], [6, 1], [6.05, 0]])(t);
  const manos = [-1, 1].map((s, i) => {
    let x = 1.0, yy = .06, z = .08, r = 2.9;
    z += camina * s * -.36 * paso; yy += camina * .1 * Math.abs(paso);
    x += .42 * cae + .3 * aire + .08 * carga; yy += (.9 + .12 * Math.sin(t * 30 + i)) * cae + .5 * aire + .25 * carga; r -= 2.3 * cae + 1.4 * aire + .8 * carga;
    const agarre = Math.max(0, agacha(t)) / .3 * (t > 1 ? 1 : 0); z -= .3 * agarre * (t < 6 ? 1 : 0);
    x += .28 * tada; yy += (1.1 + baile * .1 * Math.sin(fase + i * Math.PI)) * tada; r -= 2.55 * tada;
    return { p: [s * x, yy, z], rot: [0, 0, -s * r + baile * .3 * Math.sin(fase * 2)] };
  });
  const mira = curva([[1.42, [0, -.6]], [1.5, [-1, .2], 'sale'], [1.68, [-1, .2]], [1.76, [1, .2], 'sale'], [1.92, [1, .2]], [2.02, [0, 0]], [4, [0, 0]], [4.2, [0, -.7]], [4.45, [0, .8]], [5, [0, -.5]], [5.35, [0, 0]], [5.7, [0, .9]], [5.98, [0, .9]], [6.05, [0, .2]]])(t);
  const parpadeos = [.3, 1.3, 3.25, 5.3], abre = Math.min(...parpadeos.map(b => limitar(Math.abs(t - b) / .07)), 1) * (t < 1 ? 1.25 : 1) * (1 + .25 * carga);
  return {
    pos: [baile * .05 * Math.sin(fase / 2), y, t < 1.6 ? -3 : cuerpoZ(t)], giro: giro(t) + mirada(t),
    balanceo: camina * -.075 * paso + baile * .1 * Math.sin(fase / 2) + (t < 1 ? .12 * Math.sin(t * 9) : 0), cabeceo: camina * .07 + .16 * Math.max(0, agacha(t)) - .1 * carga - .06 * tada * (1 - baile),
    aplasta: aplasta(t) + baile * .05 * Math.abs(Math.cos(fase)) ** 3,
    pala: Math.max(0, pala(t) + PISADAS.reduce((s, p) => s + Math.abs(muelle(t, p.t, .13, 2.5, 9)) * tramo(t, p.t, p.t + .05), 0) + baile * .2 * Math.abs(Math.sin(fase))),
    pies: [0, 1].map(i => pie(i, t)), manos,
    cara: { mira, abre, feliz: t >= 6.04 && !(t >= 6.95 && t < 7.4) ? 1 : 0, guino: t >= 6.95 && t < 7.4 ? 1 : -1, grito: Math.max(t < 1.05 ? 1 : 0, .7 * carga, t >= 6 && t < 6.7 ? 1 - tramo(t, 6.5, 6.7) : 0) },
  };
}
