#!/usr/bin/env python3
"""Comprobaciones medibles del Inspector. Uso: inspeccionar.py PROYECTO
Lee revision/medidas.json (de `render.js --inspeccion`) y beats.json; escribe revision/automatico.json.
Sale con código 1 si hay fallos. No juzga la estética: eso lo hace el Inspector mirando la hoja."""
import json, math, sys
from pathlib import Path

SUELO_PIE = 0.02      # un pie por debajo de esta altura se considera apoyado
PATINA = 0.004        # desplazamiento máximo de un pie apoyado entre dos fotogramas
HUNDE = -0.03         # lo más bajo que puede estar el personaje
SALTO_CAM = 4.0       # un fotograma con esta velocidad de cámara respecto a sus vecinos es un tirón


def dist(a, b):
    return math.dist(a, b)


def revisar(d, beats):
    m, fps, fallos = d["medidas"], d["fps"], []

    def falla(t, agente, texto, valor=0):
        fallos.append({"t": round(t, 3), "agente": agente, "problema": texto, "valor": round(valor, 4)})

    for i, a in enumerate(m):
        if a["suelo"] < HUNDE:
            falla(a["t"], "animador", f"el personaje se hunde {-a['suelo']:.3f} en el suelo", -a["suelo"])
        x0, x1, y0, y1 = a["pantalla"]
        if not a.get("fuera") and (x1 < -1 or x0 > 1 or y1 < -1 or y0 > 1):
            falla(a["t"], "camara", "el personaje está fuera de cuadro")
        if i:
            b = m[i - 1]
            for k, (p, q) in enumerate(zip(b.get("pies") or [], a.get("pies") or [])):
                if p[1] < SUELO_PIE and q[1] < SUELO_PIE and dist((p[0], p[2]), (q[0], q[2])) > PATINA:
                    falla(a["t"], "animador", f"el pie {k} patina {dist((p[0], p[2]), (q[0], q[2])):.3f}")
    v = [0 if m[i]["corte"] else dist(m[i]["cam"], m[i - 1]["cam"]) + dist(m[i]["mira"], m[i - 1]["mira"]) for i in range(1, len(m))]
    for i in range(1, len(v) - 1):
        vecinos = max(v[i - 1], v[i + 1])
        if v[i] > 0.25 and v[i] > SALTO_CAM * max(vecinos, 0.02):
            falla(m[i + 1]["t"], "camara", f"tirón de cámara ({v[i]:.2f} en un fotograma)")
    golpes = beats.get("golpes", []) if beats else []
    if not golpes:
        falla(0, "sonido", "no hay golpes en beats.json")
    for e in d["eventos"]:
        if e.get("mudo"):
            continue
        cerca = min((abs(g["t"] - e["t"]) for g in golpes), default=9)
        if cerca > 0.5 / fps + 1e-6:
            falla(e["t"], "sonido", f"«{e['tipo']}» no tiene golpe a medio fotograma o menos (el más cercano, a {cerca * 1000:.0f} ms)")
    # agrupa fallos seguidos iguales para no repetir una línea por fotograma
    juntos = []
    for f in sorted(fallos, key=lambda f: (f["agente"], f["problema"].split(" ")[0:3], f["t"])):
        u = juntos[-1] if juntos else None
        if u and u["agente"] == f["agente"] and u["problema"].split()[:3] == f["problema"].split()[:3] and f["t"] - u["hasta"] < 2.5 / fps:
            u["hasta"] = f["t"]
            if f["valor"] > u["valor"]:  # se informa del peor fotograma del tramo
                u["valor"], u["problema"] = f["valor"], f["problema"]
        else:
            juntos.append({**f, "hasta": f["t"]})
    return sorted(juntos, key=lambda f: f["t"])


def main():
    p = Path(sys.argv[1])
    d = json.loads((p / "revision/medidas.json").read_text())
    b = p / "beats.json"
    fallos = revisar(d, json.loads(b.read_text()) if b.exists() else None)
    (p / "revision/automatico.json").write_text(json.dumps({"aprobado": not fallos, "fotogramas": len(d["medidas"]), "fallos": fallos}, ensure_ascii=False, indent=1))
    for f in fallos:
        print(f"✗ {f['t']:.2f}–{f['hasta']:.2f} s  [{f['agente']}] {f['problema']}")
    print("✓ sin fallos medibles" if not fallos else f"{len(fallos)} fallos", f"({len(d['medidas'])} fotogramas)")
    sys.exit(bool(fallos))


if __name__ == "__main__":
    main()
