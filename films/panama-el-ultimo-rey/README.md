# EL ÚLTIMO REY — Ciudad de Panamá reconstruida en código

Corto 3D de 62 s, 16:9, de día. Un dron, "Tucán", busca por radio el último Diablo Rojo.
Estado: v1, muestra de seis planos. Falta aprobar el guion; vídeo y voces sin generar.

## v2 — reel para ganar seguidores (55 s, 16:9, 1080p, 24 fps)
Voz: clon JUANCA de ElevenLabs (eleven_v4, una sola toma por texto). Sustituye el guion de radio de la v1.

| Tiempo | Plano | Voz |
|---|---|---|
| 0–11 | Bahía: la ciudad se vuelve líneas de código y se levanta otra vez | Esto NO lo grabó ningún dron. Es Ciudad de Panamá, hecha entera con código. Más de 62.000 edificios, sacados de mapas reales. |
| 11–18 | El Tornillo, Cinta Costera | El Tornillo. La Cinta Costera. |
| 18–24 | Casco Antiguo y sol | El Casco Antiguo. Hasta el sol está donde toca, a las 8:40 de la mañana. |
| 24–34 | Vista general: el color se va en onda | Y como es código, puedo hacer lo que me dé la gana. Por ejemplo, quitarle el color a la ciudad ENTERA. |
| 34–38 | Puente de las Américas | Menos a él. El último Diablo Rojo. |
| 38–46 | Junto al bus | Un tráiler, un comercial, un edificio que todavía no existe… todo esto se puede hacer desde tu casa. |
| 46–55 | Vuelve el color | ¿Quieres hacer cosas así? SÍGUEME, y te paso la guía de cómo hacerlo. |

`timeline.js` cámaras, subtítulos y ondas · `film/hud.js` HUD y título · `render.js` fotogramas · `mix.py` mezcla · `audio_v2/` audios originales.
El fragmento de código que se escribe en pantalla es ilustrativo, no una copia literal del motor.

Dos cierres: solo voz (`timeline.js`) y con avatar (`FILM=timeline_avatar.js node render_av.js 1920 out/final_av 1 0 <tiempos desde 46.33>` y `panel.py`, que coloca el clip del avatar). `pill.py` añade «Comenta 3D».
`entrega/`: guía en PDF para los seguidores y textos para publicar. Los MP4 y el clip del avatar no se guardan aquí.

## Reproducir

    pip install duckdb overturemaps shapely pillow numpy scipy mapbox_earcut
    npm i three @fontsource/ibm-plex-mono @fontsource/bangers @fontsource/lobster
    mkdir -p osm out
    for t in building building_part segment water land_use infrastructure land; do python3 dl.py x $t; done
    python3 prep.py
    # copiar three.module.js, three.core.js y los .woff2 de las fuentes a film/
    node srv.js & node shot.js 1920 shots.js

Película v2: `node srv.js &`, luego `node render.js 1920 out/final 2 0` y `... 2 1` en paralelo; `python3 mix.py` (audios en `aud/`); unir con ffmpeg a 24 fps.

## Datos

Mapa: © OpenStreetMap contributors, Overture Maps Foundation (edificios también de Google Open
Buildings y Microsoft ML Buildings). Relieve: Terrain Tiles (AWS Open Data).

De los 62.028 edificios, 323 tienen altura medida, 25.502 se calculan por número de pisos y
36.203 son alturas estimadas (sobre todo casas bajas). Las fachadas son procedurales. Tornillo,
JW Marriott, Catedral, puente y bus están modelados a mano y son aproximados.
