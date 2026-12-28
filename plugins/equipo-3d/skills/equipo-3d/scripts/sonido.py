#!/usr/bin/env python3
"""beats.json → audio.wav (48 kHz estéreo), sintetizado con numpy: sin samples, sin licencias, sin créditos.
Uso: sonido.py PROYECTO · Tipos: ver SONIDOS. `t` es el instante del GOLPE; lo que va antes (caída, giro) termina en `t`."""
import json, sys, wave
from pathlib import Path
import numpy as np

SR = 48000
rng = np.random.default_rng(7)
T = lambda d: np.arange(int(d * SR)) / SR
nota = lambda n: 440 * 2 ** ((n - 69) / 12)
tono = lambda f: np.sin(2 * np.pi * np.cumsum(f) / SR)


def ruido(n, lo, hi):
    f = np.fft.rfftfreq(n, 1 / SR)
    e = np.fft.rfft(rng.standard_normal(n)) * (1 / (1 + (lo / np.maximum(f, 1)) ** 4)) * (1 / (1 + (f / hi) ** 4))
    x = np.fft.irfft(e, n)
    return x / (np.abs(x).max() + 1e-9)


def soplido(d, lo, hi):
    """Barrido que crece y acaba justo en el golpe."""
    t = T(d); k = t / d
    a, b = ruido(len(t), lo, hi * .4), ruido(len(t), lo * 2, hi)
    return (a * (1 - k) + b * k) * k ** 2.2 * np.minimum(1, (1 - k) * 12)


def impacto():
    t = T(.9)
    return tono(38 + 95 * np.exp(-t * 26)) * np.exp(-t * 6) + .5 * ruido(len(t), 80, 1500) * np.exp(-t * 32) + .22 * ruido(len(t), 1500, 9000) * np.exp(-t * 70)


def paso():
    t = T(.22)
    return .8 * tono(85 + 130 * np.exp(-t * 60)) * np.exp(-t * 26) + .4 * ruido(len(t), 700, 4200) * np.exp(-t * 75)


def salto():
    t = T(.34)
    return tono(190 + 620 * (t / .34) ** 1.6) * np.sin(np.pi * t / .34) ** .7 * .5


def carraca():
    out = np.zeros(int(.5 * SR))
    for i in range(9):
        c = T(.03); g = ruido(len(c), 1400 + 180 * i, 7000) * np.exp(-c * 190)
        a = int(i * .048 * SR); out[a:a + len(c)] += g * (.35 + .07 * i)
    return out


def claqueta():
    t = T(.7); x = np.zeros_like(t)
    for f, d, g in [(780, 42, 1), (1240, 50, .8), (2150, 62, .6), (3400, 80, .4)]:
        x += g * np.sin(2 * np.pi * f * t) * np.exp(-t * d)
    x += 1.6 * ruido(len(t), 900, 12000) * np.exp(-t * 95) + .25 * ruido(len(t), 500, 5000) * np.exp(-t * 9)
    return x / 2


def luces():
    t = T(1.3)
    return tono(50 + 34 * np.exp(-t * 5)) * np.exp(-t * 3.2) + .3 * sum(np.sin(2 * np.pi * f * t) for f in (100, 200, 301)) * np.exp(-t * 5) + .3 * ruido(len(t), 3000, 14000) * np.exp(-t * 4)


def confeti():
    out = np.zeros(int(1.5 * SR))
    for _ in range(60):
        c = T(.04); a = int(rng.random() ** 1.6 * 1.4 * SR)
        out[a:a + len(c)] += (ruido(len(c), 3500, 13000) * np.exp(-c * 170) * rng.uniform(.1, .35))[: len(out) - a]
    return out


def campana():
    t = T(1.1)
    return sum(g * np.sin(2 * np.pi * nota(n) * t) * np.exp(-t * d) for n, g, d in [(88, .5, 5), (95, .35, 6), (100, .2, 9)])


def blip():
    t = T(.09)
    return np.sin(2 * np.pi * (950 + 500 * t / .09) * t) * np.sin(np.pi * t / .09) * .6


# tipo: (función, el golpe va al final del sonido)
SONIDOS = {"caida": (lambda: soplido(.55, 200, 5000), 1), "giro": (lambda: soplido(.4, 500, 9000), 1), "impacto": (impacto, 0), "paso": (paso, 0),
           "salto": (salto, 0), "carraca": (carraca, 0), "claqueta": (claqueta, 0), "luces": (luces, 0), "confeti": (confeti, 0), "campana": (campana, 0), "blip": (blip, 0)}


def musica(m, dur):
    """Base original en La menor: `entrada` contenida hasta `sube`, completa después."""
    N = int(dur * SR); out = np.zeros((N, 2)); neg = 60 / m["bpm"]; sube = m.get("sube", 0); fin = m.get("fin", dur)

    def pon(x, t, g, pan=0):
        a = int(round(t * SR)); x = x[: max(0, N - a)]
        out[a:a + len(x)] += np.stack([x * g * (1 - max(0, pan)), x * g * (1 + min(0, pan))], 1)
    t1 = T(.4); bombo = tono(44 + 110 * np.exp(-t1 * 32)) * np.exp(-t1 * 9)
    t2 = T(.2); caja = ruido(len(t2), 900, 8000) * np.exp(-t2 * 24) + .5 * np.sin(2 * np.pi * 190 * t2) * np.exp(-t2 * 30)
    t3 = T(.05); hat = ruido(len(t3), 7000, 16000) * np.exp(-t3 * 90)
    acordes = [(45, 60, 64, 69), (41, 57, 60, 65), (48, 60, 64, 67), (43, 59, 62, 67)]

    def bajo(n, d):
        t = T(d); f = nota(n - 12); return np.tanh(1.6 * (np.sin(2 * np.pi * f * t) + .4 * np.sin(4 * np.pi * f * t))) * np.minimum(1, t * 200) * np.exp(-t * 5) * np.minimum(1, (d - t) * 60)

    def pulsado(n):
        t = T(.45); f = nota(n); return (np.sin(2 * np.pi * f * t + 1.6 * np.exp(-t * 9) * np.sin(4 * np.pi * f * t))) * np.exp(-t * 7) * np.minimum(1, t * 400)
    b, i = m.get("desde", 0), 0
    while b < fin - 1e-6:
        lleno = b >= sube - 1e-6; k = int(round((b - sube) / neg)); ac = acordes[(k // 2) % 4] if lleno else acordes[0]
        for j in range(2):
            if b + j * neg / 2 < fin: pon(bajo(ac[0] + (12 if lleno and j else 0), neg * .48), b + j * neg / 2, .30 if lleno else .2)
        if lleno:
            pon(bombo, b, .62); pon(hat, b + neg / 2, .16, .3)
            if k % 2: pon(caja, b, .26)
            for j in range(4): pon(pulsado(ac[1 + (j + k) % 3] + (12 if j == 3 else 0)), b + j * neg / 4, .13, .5 if j % 2 else -.5)
        else:
            pon(hat, b + neg / 2, .08, .3)
            pon(pulsado(ac[1 + i % 3]), b, .07, -.4)
        b += neg; i += 1
    return out


def main():
    p = Path(sys.argv[1]); d = json.loads((p / "beats.json").read_text()); N = int(d["duracion"] * SR); fx = np.zeros((N, 2))
    for g in d["golpes"]:
        if g["tipo"] not in SONIDOS: sys.exit(f"Tipo desconocido: {g['tipo']} (hay: {', '.join(SONIDOS)})")
        f, al_final = SONIDOS[g["tipo"]]; x = f() * g.get("ganancia", .7); a = int(round(g["t"] * SR)) - (len(x) if al_final else 0)
        if a < 0: x, a = x[-a:], 0
        x = x[: max(0, N - a)]; pan = g.get("pan", 0)
        fx[a:a + len(x)] += np.stack([x * (1 - max(0, pan)), x * (1 + min(0, pan))], 1)
    # reverberación corta de plató
    t = T(.7); ir = rng.standard_normal((len(t), 2)) * np.exp(-t * 9)[:, None]; ir /= np.sqrt((ir ** 2).sum(0)); L = N + len(t)
    rev = np.fft.irfft(np.fft.rfft(fx, L, axis=0) * np.fft.rfft(ir, L, axis=0), L, axis=0)[:N]
    mus = musica({"bpm": d["bpm"], **d["musica"]}, d["duracion"]) if d.get("musica") else np.zeros((N, 2))
    env = np.abs(fx).max(1); w = int(.03 * SR); env = np.convolve(env, np.ones(w) / w, "same")
    mix = np.tanh((fx + .16 * rev + mus * (1 - .45 * np.minimum(1, env * 2))[:, None] * d.get("musica", {}).get("ganancia", 1)) * .95)
    cola = min(N, int(.35 * SR)); mix[-cola:] *= np.linspace(1, 0, cola)[:, None] ** 1.2
    mix *= 10 ** (-1.5 / 20) / np.abs(mix).max()
    with wave.open(str(p / "audio.wav"), "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype("<i2").tobytes())
    print(f"✓ {p / 'audio.wav'} · {d['duracion']} s · {len(d['golpes'])} golpes")


if __name__ == "__main__":
    main()
