# MALECÓN 6:40

Escena de acción de 30 s en La Habana, hecha primero en 3D con código (16:9, 24 fps) para usarla después como referencia de vídeo realista. Ficción: avión sin bandera ni insignias, bandos inventados, sin sangre.

| Plano | Tiempo | Qué pasa |
|---|---|---|
| 1 | 0–6 s | El avión entra desde el mar con un motor en llamas |
| 2 | 6–12 s | El descapotable derrapa por el Prado bajo los disparos |
| 3 | 12–18 s | Tiroteo en los soportales; el avión pasa y toca tierra en el Malecón |
| 4 | 18–24 s | Desde la bodega: el coche salta a la rampa en marcha |
| 5 | 24–30 s | Despegue y giro junto al faro del Morro |

## Qué es real y qué es inventado
- Calles, plantas de edificios, costa y nombres: Overture Maps, versión 2026-12-16.0 (incluye © colaboradores de OpenStreetMap, ODbL). Relieve: Terrain Tiles de AWS.
- De 79.768 edificios solo 306 traen altura y 1.839 número de plantas; la altura del resto está **estimada**.
- Hechos a mano y aproximados: cúpula del Capitolio, faro del Morro, soportales, muro, avión, coches y figuras. El terreno junto al Malecón está aplanado.

## Cómo se ejecuta
`d.py <capa>` descarga cada capa en `osm/`, `prep.py` crea `film/data/`, `srv.js` sirve la carpeta y `render.js <ancho> <carpeta> <procesos> <n>` saca los fotogramas de `hav_film.js`. Faltan aquí `three.module.js`, `three.core.js` (r188) y las fuentes, que se copian de una instalación de three.js y de `films/panama-el-ultimo-rey`. `prompts/` guarda las instrucciones para el vídeo realista; `mixhav.py` mezcla el sonido (los archivos de sonido no se incluyen).

## Del código al resultado

1. Cada plano de 6 s se exporta a 1280x720 y se pasa a Happy Wan en modo `video_edit`, a 480p, con el texto de `prompts/`.
2. `norm.py` limpia y une las tomas: recorta bandas negras, quita los fogonazos en estrella y acorta el plano 4.
3. `render_wire.js` saca la malla de alambre real de la escena (los fotogramas listados en `need.json`).
4. `make.sh real.mp4 etiqueta` monta las dos versiones con `edit.py` y `mixfinal.py`: **A**, pantalla partida; **B**, cómo se hizo y resultado completo.

Las tomas, los sonidos, las fuentes y los vídeos no se guardan aquí.

Acabado: las tomas unidas se reescalan una sola vez a 1080p con Topaz, y antes de `make.sh` se les da definición y grano: `ffmpeg -i R1080.mp4 -vf "unsharp=5:5:0.55:3:3:0,noise=c0s=5:c0f=t" -crf 12 RF.mp4`.
