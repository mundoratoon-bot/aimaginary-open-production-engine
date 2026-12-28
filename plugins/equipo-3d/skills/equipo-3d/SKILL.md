---
name: equipo-3d
description: Equipo de 6 agentes que crea cortos, intros, mascotas y comerciales animados en 3D POR CÓDIGO (Three.js), con sonido y sin gastar créditos. Diseñador → Constructor → Animador → Cámara → Sonido → Inspector; cada uno escribe un archivo y el Inspector mira 36 fotogramas y devuelve los malos a quien toque. Úsala al pedir un personaje o mascota 3D animado, un corto 3D por código, "los 6 agentes", "equipo 3D", una intro 3D de marca, o como previz 3D exacta (cámara y tiempos) para luego pasarla por un motor de vídeo con IA.
---

# Equipo 3D: seis agentes, un corto

Todo es función del tiempo `t`: el mismo proyecto da siempre el mismo vídeo, y se corrige una pieza sin tocar las demás.

| Orden | Agente | Escribe | Recibe |
|---|---|---|---|
| 1 | `equipo3d-disenador` | `personaje.js` | `brief.md` |
| 2 | `equipo3d-constructor` | `escena.js` | brief + personaje + lista de `eventos` acordada en el brief |
| 3 | `equipo3d-animador` | `movimiento.js` (con `eventos`) | personaje |
| 4 | `equipo3d-camara` | `camara.js` | movimiento + escena |
| 5 | `equipo3d-sonido` | `beats.json` → `audio.wav` | `eventos` |
| 6 | `equipo3d-inspector` | `revision/review.md` | todo |

El animador va antes que la cámara porque la cámara encuadra una acción que ya existe.

## Flujo
1. **Brief.** Carpeta de proyecto con `brief.md`: personaje, historia por tiempos, BPM, duración y formato (16:9 salvo que se pida otro). Personaje original o del usuario; nunca copiar el de otro creador. Fija ahí los eventos clave (`aterriza 1,0 s`…): son el contrato entre todos.
2. **Cadena.** Lanza cada agente en orden, pasándole la ruta absoluta del proyecto y la de esta skill. Si los agentes no están instalados o el usuario prefiere gastar menos, haz tú los roles 1–5 leyendo `equipo3d-*.md` (en `agents/` del plugin o en `~/.claude/agents/`) y lanza aparte solo al Inspector: necesita ojos que no hayan hecho el trabajo.
3. **Inspección.**
   ```
   node scripts/render.js PROYECTO --inspeccion
   python3 scripts/inspeccionar.py PROYECTO
   ```
   El Inspector lee ambos resultados, mira la hoja y escribe `review.md`.
4. **Devolución.** Cada fallo vuelve a su agente y se repite el paso 3. Máximo 3 rondas; si algo sigue mal, se entrega diciéndolo.
5. **Final.** `node scripts/render.js PROYECTO` → `final.mp4` 1920×1080 con sonido y desenfoque de movimiento. Mira 3 o 4 fotogramas del MP4 y comprueba que tiene pista de audio antes de entregar.

## Contrato entre archivos
```js
// personaje.js   mira a +Z, suelo en y=0
export function crear(THREE, kit) { return { raiz, poner(pose) } }
// escena.js      `exposicion` y `bloom` se leen en cada fotograma
export function crear(THREE, kit, { scene, renderer, eventos }) { return { exposicion, bloom, actualizar(t) } }
// movimiento.js  evento: { t, tipo, mudo? }
export const duracion, eventos; export function pose(t) { return { pos, pies: [{ p: [x, y, z] }], fuera?, ... } }
// camara.js      corte:true en el primer fotograma tras un corte
export function camara(t, { pose, relacion }) { return { pos, mira, fov, roll, corte } }
```
- `pies[].p[1] = 0` es pie apoyado: el Inspector mide con eso si patina.
- `fuera: true` = no está en cuadro a propósito.
- Importa `kit` para `curva`, `muelle`, `ease`, `articular`, `azar(semilla)`. Prohibido `Math.random()` y `Date`.
- `beats.json`: `{ bpm, duracion, musica: { desde, sube, fin, ganancia }, golpes: [{ t, tipo, ganancia, pan }] }`. `t` es el instante del golpe.

`examples/claqueta/` es un proyecto completo de 8 s: cópialo como punto de partida del código, no del personaje.

## Honestidad
- El acabado es de juguete 3D pulido, no fotorrealista. Para realismo, usa el render como vídeo de referencia en un motor de IA: eso gasta créditos y necesita la aprobación del usuario.
- El sonido es sintetizado. Con una biblioteca propia, `real-sfx` da más calidad.
- `inspeccionar.py` mide hundimientos, pies que patinan, encuadre, tirones de cámara y sincronía. No juzga si es bonito ni si tiene gracia.

## Requisitos
Node 18+, Playwright con Chromium, ffmpeg y Python 3 con numpy. Three.js r188 (MIT) y Anton (OFL) van incluidos en `assets/`.
