# Studio: edición por código

Un solo archivo (`edit.json`) decide las escenas, las acciones, la cámara y los efectos de sonido.
De él salen el vídeo, la línea de tiempo, las capas, el registro y el código que se ven en pantalla.

- `escenas.js`: las 9 escenas (muro, clones, looks, brutal, suizo, pop, capas, puntos, cierre).
- `studio.html`: la interfaz, la cámara 3D y los cursores.
- `audio.py`: música original sintetizada a 128 bpm y efectos colocados según `edit.json`.
- `render.cjs`: fotogramas con Chromium y codificación con ffmpeg.

```
node render.cjs --still 2.5,18.8      # fotos de esos pulsos
node render.cjs --out salida.mp4      # vídeo completo
node render.cjs --actor carpeta       # otro actor
```

El actor es una carpeta con uno o más PNG cuadrados con transparencia (una foto recortada basta;
varios fotogramas dan movimiento). El actor de prueba, un astronauta 3D, se genera con
`tools/actor3d.cjs` (three.js; instrucciones en su cabecera).

Requisitos: Node, Playwright con Chromium, Python con numpy, ffmpeg. Fuentes OFL en `assets/fonts`.
"Agentes" es la etiqueta de cada tipo de acción en la interfaz, no procesos independientes.
